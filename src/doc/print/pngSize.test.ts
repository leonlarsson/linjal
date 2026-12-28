import { describe, expect, it } from "vitest";

import { pngChunk, pngOf } from "../look/grain";

import { withPixelsPerInch } from "./pngSize";

/** A file's chunks after its signature, each with its type and what it holds. */
const chunksOf = (png: Uint8Array) => {
	const view = new DataView(png.buffer, png.byteOffset);
	const chunks: { type: string; data: Uint8Array; whole: Uint8Array }[] = [];

	for (let at = 8; at < png.length; ) {
		const length = view.getUint32(at);
		chunks.push({
			type: String.fromCharCode(...png.subarray(at + 4, at + 8)),
			data: png.slice(at + 8, at + 8 + length),
			whole: png.slice(at, at + 12 + length),
		});
		at += 12 + length;
	}

	return chunks;
};

const joined = (parts: Uint8Array[]) => new Uint8Array(parts.flatMap((part) => [...part]));

const picture = () => pngOf(new Uint8ClampedArray(3 * 2 * 4).fill(200), 3, 2);

describe("withPixelsPerInch", () => {
	it("says the resolution between the header and the pixels, and changes nothing else", () => {
		const before = chunksOf(picture());
		const after = chunksOf(joined(withPixelsPerInch(picture(), 300)));
		expect(after.map(({ type }) => type)).toEqual(["IHDR", "pHYs", "IDAT", "IEND"]);
		expect(after.filter(({ type }) => type !== "pHYs")).toEqual(before);
		const { data, whole } = after[1];
		const view = new DataView(data.buffer);
		// 300 to an inch, in pixels to a metre, the same both ways.
		expect([view.getUint32(0), view.getUint32(4), data[8]]).toEqual([11811, 11811, 1]);
		expect(whole).toEqual(pngChunk("pHYs", data));
	});

	it("takes the place of a resolution the file already has", () => {
		const once = joined(withPixelsPerInch(picture(), 72));
		const twice = joined(withPixelsPerInch(once, 150));
		expect(twice).toEqual(joined(withPixelsPerInch(picture(), 150)));
	});
});
