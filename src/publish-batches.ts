import type { PublishParams } from "./models";

const TARGET_BYTES = 9 * 1024 * 1024;
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_MESSAGES = 9000;
const MAX_ATTEMPTS_AFTER_413 = 32;

export type PublishState = "pending" | "accepted" | number;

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
	send: (payload: string, bytes: number) => Promise<unknown>,
	accepted: (batch: PublishParams) => void,
): Promise<void> {
	const { exposures = [], goals = [], ...metadata } = request;
	const limit = Math.floor(MAX_MESSAGES / Math.max(1, request.units.length));
	const envelope = JSON.stringify(metadata).slice(0, -1);
	const overhead = utf8Bytes(envelope) + 1;
	if (!limit || overhead >= MAX_BYTES) throw new PublishSizeError("Publish metadata exceeds the collector limit");

	const pending: number[] = [];
	const deferred: { index: number; order: number }[] = [];
	let retryOrder = 0;
	states.forEach((state, index) => {
		if (typeof state === "number") {
			deferred.push({ index, order: state });
			retryOrder = Math.max(retryOrder, state);
		} else {
			pending.push(index);
		}
	});
	deferred.sort((a, b) => a.order - b.order);

	let batchLimit = limit;
	let failure: unknown;
	let rejected = 0;
	let remoteFailure: PublishSizeError | undefined;
	let attemptsLeft = MAX_ATTEMPTS_AFTER_413;

	for (const group of [pending, deferred.map((event) => event.index)]) {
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
				let json: string;
				try {
					json = JSON.stringify(exposure ? exposures[index] : goals[index - exposures.length]);
				} catch (error) {
					failure = error || new Error("Cannot serialize publish event");
					end++;
					continue;
				}
				const separator = items.length ? 1 : (exposure ? ',"exposures":[]' : ',"goals":[]').length;
				const nextBytes = bytes + separator + utf8Bytes(json);
				if (indices.length && nextBytes > TARGET_BYTES) break;
				if (nextBytes > MAX_BYTES) {
					failure = new PublishSizeError("Publish event exceeds the collector size limit");
					end++;
					continue;
				}
				bytes = nextBytes;
				items.push(json);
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
				states[indices[0]!] = ++retryOrder;
				failure = error;
				if (++rejected >= 2) throw error;
				start = end;
				continue;
			}

			for (const index of indices) states[index] = "accepted";
			accepted(batch);
			batchLimit = Math.min(limit, batchLimit * 2);
			rejected = 0;
			start = end;
		}
	}
	if (failure) throw failure;
}
