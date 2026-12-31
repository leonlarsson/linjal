import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";

import { zipOf } from "./zip";

describe("a ZIP file", () => {
	it("holds each file as it is, where its list says", async () => {
		const files = [
			{ name: "one.txt", text: "hello" },
			{ name: "två-é.txt", text: "a longer one, twice over" },
		];
		const zip = await zipOf(
			files.map(({ name, text }) => ({ name, blob: new Blob([text]) })),
			new Date(2026, 11, 31, 7, 30),
		);
		const bytes = Buffer.from(await zip.arrayBuffer());
		const end = bytes.length - 22;
		expect(bytes.readUInt32LE(end)).toBe(0x06054b50);
		expect(bytes.readUInt16LE(end + 10)).toBe(2);
		let entry = bytes.readUInt32LE(end + 16);

		for (const { name, text } of files) {
			const [crc, size, titleSize] = [
				bytes.readUInt32LE(entry + 16),
				bytes.readUInt32LE(entry + 20),
				bytes.readUInt16LE(entry + 28),
			];
			expect(bytes.toString("utf8", entry + 46, entry + 46 + titleSize)).toBe(name);
			expect(crc).toBe(crc32(text));
			const at = bytes.readUInt32LE(entry + 42) + 30 + titleSize;
			expect(bytes.toString("utf8", at, at + size)).toBe(text);
			entry += 46 + titleSize;
		}

		expect(entry).toBe(end);
	});
});
