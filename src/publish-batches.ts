import type { PublishParams } from "./models";

const TARGET_BYTES = 9 * 1024 * 1024;
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_MESSAGES = 9000;
const MAX_ATTEMPTS_AFTER_413 = 32;

export type PublishHistory = { queuedAt: number } | { rejectedAt: number };
export type PublishState = "pending" | "accepted" | PublishHistory;

export class PublishSizeError extends Error {
	readonly status = 413;
}

function utf8Bytes(json: string): number {
	let bytes = json.length;
	for (let i = 0; i < json.length; ++i) {
		const code = json.charCodeAt(i);
		if (code < 128) continue;
		if (code < 2048) {
			bytes++;
		} else if (code >= 0xd800 && code <= 0xdbff && (json.charCodeAt(i + 1) & 0xfc00) === 0xdc00) {
			bytes += 2;
			i++;
		} else {
			bytes += 2;
		}
	}
	return bytes;
}

function encodeEvent(event: object) {
	try {
		const json = JSON.stringify(event);
		return { json, bytes: utf8Bytes(json) };
	} catch (error) {
		return { error: error || new Error("Cannot serialize publish event") };
	}
}

type AttributeValue = { json: string; error?: unknown };
export type FinalizeAttributes = Array<{ source: unknown; encoded: AttributeValue }>;

export class PublishSnapshots {
	private readonly events = new WeakMap<object, ReturnType<typeof encodeEvent>>();
	private readonly encoding = new Map<unknown, AttributeValue>();

	private captureValue(value: unknown): AttributeValue {
		const active = this.encoding.get(value);
		if (active) return active;
		const encoded: AttributeValue = { json: "" };
		this.encoding.set(value, encoded);
		try {
			encoded.json = JSON.stringify({ value }).slice(1, -1);
		} catch (error) {
			encoded.error = error || new Error("Cannot serialize publish metadata");
		} finally {
			this.encoding.delete(value);
		}
		return encoded;
	}

	capture(request: PublishParams, finalizedAttributes?: FinalizeAttributes) {
		const { exposures = [], goals = [], attributes, ...metadata } = request;
		for (const event of exposures) this.events.set(event, encodeEvent(event));
		for (const event of goals) this.events.set(event, encodeEvent(event));
		const prefix = JSON.stringify(metadata).slice(0, -1);
		const fields = attributes?.map(({ name, value, setAt }, index) => {
			const previous = finalizedAttributes?.[index];
			const encoded = previous && previous.source === value ? previous.encoded : this.captureValue(value);
			if (finalizedAttributes) finalizedAttributes[index] = { source: value, encoded };
			return { name, value: encoded, setAt };
		});
		return {
			events: this.events,
			get envelope() {
				if (!fields) return prefix;
				const items = fields.map(({ name, value, setAt }) => {
					if ("error" in value) throw value.error;
					const property = value.json ? value.json + "," : "";
					return '{"name":' + JSON.stringify(name) + "," + property + '"setAt":' + JSON.stringify(setAt) + "}";
				});
				return prefix + ',"attributes":[' + items.join(",") + "]";
			},
		};
	}
}

export async function publishBatches(
	request: PublishParams,
	states: PublishState[],
	sequence: number,
	send: (payload: string, bytes: number) => Promise<unknown>,
	accepted: (batch: PublishParams) => void,
	snapshot = new PublishSnapshots().capture(request),
): Promise<void> {
	const { exposures = [], goals = [], ...metadata } = request;
	const limit = Math.floor(MAX_MESSAGES / Math.max(1, request.units.length));
	const { envelope, events } = snapshot;
	const overhead = utf8Bytes(envelope) + 1;
	if (!limit || overhead >= MAX_BYTES) throw new PublishSizeError("Publish metadata exceeds the collector limit");

	const fresh: number[] = [];
	const waiting: { index: number; sequence: number }[] = [];
	const deferred: { index: number; sequence: number }[] = [];
	states.forEach((state, index) => {
		if (state === "pending") fresh.push(index);
		else if (state !== "accepted") {
			if ("rejectedAt" in state) deferred.push({ index, sequence: state.rejectedAt });
			else waiting.push({ index, sequence: state.queuedAt });
		}
	});
	const pending = waiting.length
		? waiting.sort((a, b) => a.sequence - b.sequence).map((event) => event.index).concat(fresh)
		: fresh;
	let batchLimit = limit;
	let failure: unknown;
	let rejected = 0;
	let remoteFailure: PublishSizeError | undefined;
	let attemptsLeft = MAX_ATTEMPTS_AFTER_413;
	const encoded = states.map((state, index) => {
		if (state === "accepted") return undefined;
		const exposure = index < exposures.length;
		const event = exposure ? exposures[index]! : goals[index - exposures.length]!;
		const item = events.get(event)!;
		if ("error" in item) {
			failure = item.error;
			return undefined;
		}
		const keyBytes = (exposure ? ',"exposures":[]' : ',"goals":[]').length;
		if (overhead + keyBytes + item.bytes <= MAX_BYTES) return { ...item, keyBytes };
		failure = new PublishSizeError("Publish event exceeds the collector size limit");
		return undefined;
	});

	const retries = deferred.filter(({ index }) => encoded[index]).sort((a, b) => a.sequence - b.sequence);
	const oldest = retries[0];
	const overdue = pending.length && oldest && oldest.sequence < sequence - 1 ? [retries.shift()!.index] : [];

	for (const group of [overdue, pending, retries.map((event) => event.index)]) {
		let start = 0;
		while (start < group.length) {
			let end = start;
			let bytes = overhead;
			const exposureJson: string[] = [];
			const goalJson: string[] = [];
			const batch: PublishParams = { ...metadata };
			const indices: number[] = [];

			while (end < group.length && indices.length < batchLimit) {
				const index = group[end]!;
				const exposure = index < exposures.length;
				const items = exposure ? exposureJson : goalJson;
				const item = encoded[index];
				if (!item) {
					end++;
					continue;
				}
				const separator = items.length ? 1 : item.keyBytes;
				const nextBytes = bytes + separator + item.bytes;
				if (indices.length && nextBytes > TARGET_BYTES) break;
				bytes = nextBytes;
				items.push(item.json);
				indices.push(index);
				if (exposure) {
					if (!batch.exposures) batch.exposures = [];
					batch.exposures.push(exposures[index]!);
				} else {
					if (!batch.goals) batch.goals = [];
					batch.goals.push(goals[index - exposures.length]!);
				}
				end++;
				if (bytes >= TARGET_BYTES) break;
			}

			if (!indices.length) break;
			if (remoteFailure && attemptsLeft-- === 0) throw remoteFailure;
			let payload = envelope;
			if (exposureJson.length) payload += ',"exposures":[' + exposureJson.join(",") + "]";
			if (goalJson.length) payload += ',"goals":[' + goalJson.join(",") + "]";
			try {
				await send(payload + "}", bytes);
			} catch (error) {
				if (!(error instanceof PublishSizeError)) throw error;
				remoteFailure = error;
				if (indices.length > 1) {
					batchLimit = Math.ceil(indices.length / 2);
					continue;
				}
				encoded[indices[0]!] = undefined;
				states[indices[0]!] = { rejectedAt: sequence };
				failure = error;
				if (group !== overdue && ++rejected >= 2) throw error;
				start = end;
				continue;
			}

			for (const index of indices) {
				encoded[index] = undefined;
				events.delete(index < exposures.length ? exposures[index]! : goals[index - exposures.length]!);
				states[index] = "accepted";
			}
			accepted(batch);
			batchLimit = Math.min(limit, batchLimit * 2);
			rejected = 0;
			start = end;
		}
	}
	if (failure) throw failure;
}
