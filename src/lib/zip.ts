import { crc32 } from "./crc32";

/** What a ZIP file's parts begin with, and that its names are UTF-8. */
const FILE = 0x04034b50;
const ENTRY = 0x02014b50;
const END = 0x06054b50;
const VERSION = 20;
const NAMES_ARE_UTF8 = 0x0800;

/** Numbers as a ZIP file has them: 2 or 4 bytes each, the low one first. */
const packed = (...parts: [value: number, size: 2 | 4][]) => {
	const bytes = new Uint8Array(parts.reduce((sum, [, size]) => sum + size, 0));
	const view = new DataView(bytes.buffer);
	let at = 0;

	for (const [value, size] of parts) {
		if (size === 2) {
			view.setUint16(at, value, true);
		} else {
			view.setUint32(at, value, true);
		}

		at += size;
	}

	return bytes;
};

/** The day and time as a ZIP file has them: to two seconds, from 1980. */
const stampOf = (date: Date): [value: number, size: 2][] => [
	[(date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1), 2],
	[
		(Math.max(date.getFullYear() - 1980, 0) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
		2,
	],
];

export interface IZippedFile {
	name: string;
	blob: Blob;
}

/** Files as one ZIP, each kept as it is: pictures don't get smaller by being packed again. */
export const zipOf = async (files: IZippedFile[], date = new Date()) => {
	const parts: BlobPart[] = [];
	const entries: BlobPart[] = [];
	let at = 0;
	let entriesSize = 0;

	for (const { name, blob } of files) {
		const bytes = new Uint8Array(await blob.arrayBuffer());
		const title = new TextEncoder().encode(name);
		const facts: Parameters<typeof packed> = [
			[VERSION, 2],
			[NAMES_ARE_UTF8, 2],
			[0, 2],
			...stampOf(date),
			[crc32(bytes), 4],
			[bytes.length, 4],
			[bytes.length, 4],
			[title.length, 2],
			[0, 2],
		];
		const head = packed([FILE, 4], ...facts);
		const entry = packed(
			[ENTRY, 4],
			[VERSION, 2],
			...facts,
			[0, 2],
			[0, 2],
			[0, 2],
			[0, 4],
			[at, 4],
		);
		parts.push(head, title, bytes);
		entries.push(entry, title);
		at += head.length + title.length + bytes.length;
		entriesSize += entry.length + title.length;
	}

	const end = packed(
		[END, 4],
		[0, 2],
		[0, 2],
		[files.length, 2],
		[files.length, 2],
		[entriesSize, 4],
		[at, 4],
		[0, 2],
	);

	return new Blob([...parts, ...entries, end], { type: "application/zip" });
};
