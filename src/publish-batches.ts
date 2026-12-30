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

export async function publishBatches(
	request: PublishParams,
	states: PublishState[],
	sequence: number,
	send: (payload: string, bytes: number) => Promise<unknown>,
	accepted: (batch: PublishParams) => void,
): Promise<void> {
	const { exposures = [], goals = [], ...metadata } = request;
	const limit = Math.floor(MAX_MESSAGES / Math.max(1, request.units.length));
	const envelope = JSON.stringify(metadata).slice(0, -1);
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
	const retries = deferred.sort((a, b) => a.sequence - b.sequence).map((event) => event.index);
	const oldest = deferred[0];
	const overdue = pending.length && oldest && oldest.sequence < sequence - 1 ? retries.splice(0, 1) : [];

	let batchLimit = limit;
	let failure: unknown;
	let rejected = 0;
	let remoteFailure: PublishSizeError | undefined;
	let attemptsLeft = MAX_ATTEMPTS_AFTER_413;
	const encoded = states.map((state, index) => {
		if (state === "accepted") return undefined;
		const exposure = index < exposures.length;
		try {
			const json = JSON.stringify(exposure ? exposures[index] : goals[index - exposures.length]);
			const bytes = utf8Bytes(json);
			const key = exposure ? ',"exposures":[]' : ',"goals":[]';
			if (overhead + key.length + bytes <= MAX_BYTES) return { json, bytes, keyBytes: key.length };
			failure = new PublishSizeError("Publish event exceeds the collector size limit");
		} catch (error) {
			failure = error || new Error("Cannot serialize publish event");
		}
		return undefined;
	});

	for (const group of [overdue, pending, retries]) {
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
				if (exposure) (batch.exposures ??= []).push(exposures[index]!);
				else (batch.goals ??= []).push(goals[index - exposures.length]!);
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
