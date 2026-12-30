import type { PublishParams } from "./models";

const TARGET_BYTES = 9 * 1024 * 1024;
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_MESSAGES = 9000;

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
	send: (payload: string, bytes: number) => Promise<unknown>,
	accepted: (batch: PublishParams, start: number, end: number) => void,
): Promise<void> {
	const { exposures = [], goals = [], ...metadata } = request;
	const total = exposures.length + goals.length;
	const limit = Math.floor(MAX_MESSAGES / Math.max(1, request.units.length));
	const envelope = JSON.stringify(metadata).slice(0, -1);
	const overhead = utf8Bytes(envelope) + 1;
	if (!limit || overhead >= MAX_BYTES) throw new PublishSizeError("Publish metadata exceeds the collector limit");

	let batchLimit = limit;
	let failure: PublishSizeError | undefined;
	let rejected = 0;
	let start = 0;
	while (start < total) {
		let end = start;
		let bytes = overhead;
		const exposureJson: string[] = [];
		const goalJson: string[] = [];
		while (end < total && end - start < batchLimit) {
			const exposure = end < exposures.length;
			const items = exposure ? exposureJson : goalJson;
			const json = JSON.stringify(exposure ? exposures[end] : goals[end - exposures.length]);
			const separator = items.length ? 1 : (exposure ? ',"exposures":[]' : ',"goals":[]').length;
			const nextBytes = bytes + separator + utf8Bytes(json);
			if (end > start && nextBytes > TARGET_BYTES) break;
			bytes = nextBytes;
			items.push(json);
			end++;
			if (bytes >= TARGET_BYTES) break;
		}

		if (bytes > MAX_BYTES) {
			failure = new PublishSizeError("Publish event exceeds the collector size limit");
			start = end;
			continue;
		}

		let payload = envelope;
		const batch: PublishParams = { ...metadata };
		if (exposureJson.length) {
			payload += ',"exposures":[' + exposureJson.join(",") + "]";
			batch.exposures = exposures.slice(start, end);
		}
		if (goalJson.length) {
			payload += ',"goals":[' + goalJson.join(",") + "]";
			batch.goals = goals.slice(Math.max(0, start - exposures.length), end - exposures.length);
		}
		try {
			await send(payload + "}", bytes);
		} catch (error) {
			if (!(error instanceof PublishSizeError)) throw error;
			if (end - start > 1) {
				batchLimit = Math.ceil((end - start) / 2);
				continue;
			}
			failure = error;
			if (++rejected >= 2) throw error;
			start = end;
			continue;
		}

		accepted(batch, start, end);
		if (rejected) batchLimit = limit;
		rejected = 0;
		start = end;
	}
	if (failure) throw failure;
}
