import {
	binaryOf,
	type ILexer,
	type IPdfDict,
	isDict,
	isName,
	isRef,
	readToken,
	readValue,
	skipWhite,
	type TPdf,
} from "./pdfValues";
/**
 * A PDF file put together piece by piece.
 * It knows nothing of drawings.
 * `doc/pdf/pdfArtwork.ts` writes those into it.
 */

/** An object's number in the file: what other objects name it by. */
export type TPdfRef = number;

export const refText = (ref: TPdfRef) => `${ref} 0 R`;

/** A number as a PDF has it, in as few letters as it takes: no "0" before the point, no "-0". */
export const pdfNumber = (value: number, decimals: number) => {
	const power = 10 ** decimals;
	// `+ 0` turns -0 into 0, and what isn't a number at all would break the whole file.
	const text = String(Number.isFinite(value) ? Math.round(value * power) / power + 0 : 0);

	return text.startsWith("0.")
		? text.slice(1)
		: text.startsWith("-0.")
			? `-${text.slice(2)}`
			: text;
};

/** Words in a PDF: as letters where they're plain, else as the two-byte ones every reader knows. */
export const pdfText = (text: string) => {
	if (/^[\x20-\x7e]*$/.test(text)) {
		return `(${text.replace(/[\\()]/g, (char) => `\\${char}`)})`;
	}

	let hex = "FEFF";

	for (let i = 0; i < text.length; i++) {
		hex += text.charCodeAt(i).toString(16).padStart(4, "0");
	}

	return `<${hex}>`;
};

const pdfDate = (date: Date) => `(D:${date.toISOString().replace(/\D/g, "").slice(0, 14)}Z)`;

const encoder = new TextEncoder();

/** Packed as every PDF reader unpacks it ("FlateDecode"). */
export const deflated = async (bytes: Uint8Array): Promise<Uint8Array> => {
	const packed = new Blob([bytes as Uint8Array<ArrayBuffer>])
		.stream()
		.pipeThrough(new CompressionStream("deflate"));

	return new Uint8Array(await new Response(packed).arrayBuffer());
};

/** How many small objects share a stream: enough to pack well, few enough to find one quickly. */
const OBJECTS_PER_STREAM = 200;

/** What says which version of the format it is, then four bytes that tell it isn't plain text. */
const HEADER = Uint8Array.from([
	...encoder.encode("%PDF-1.7\n%"),
	0xe2,
	0xe3,
	0xcf,
	0xd3,
	...encoder.encode("\n"),
]);

interface IStream {
	entries: string;
	bytes: Uint8Array;
}

interface IPdfInfo {
	title: string;
	creator: string;
	madeAt: Date;
}

export class PdfFile {
	/** By number, from 1: a small object's text, a stream, or nothing yet for one only promised. */
	private readonly objects: (string | IStream | null)[] = [];
	private readonly byText = new Map<string, TPdfRef>();

	/** A number for an object that others have to name before it's made. */
	reserve(): TPdfRef {
		this.objects.push(null);

		return this.objects.length;
	}

	put(ref: TPdfRef, text: string) {
		this.objects[ref - 1] = text;
	}

	add(text: string): TPdfRef {
		const known = this.byText.get(text);

		if (known) {
			return known;
		}

		const ref = this.reserve();
		this.put(ref, text);
		this.byText.set(text, ref);

		return ref;
	}

	/** A stream, packed. `entries` is what its dictionary says besides how long it is. */
	async addStream(entries: string, content: string | Uint8Array, ref = this.reserve()) {
		const bytes = await deflated(typeof content === "string" ? encoder.encode(content) : content);
		this.objects[ref - 1] = { entries: `${entries}/Filter/FlateDecode`, bytes };

		return ref;
	}

	/** The whole file, as the pieces it's made of. `root` is its catalog. */
	async finish(root: TPdfRef, info: IPdfInfo): Promise<Uint8Array[]> {
		const infoRef = this.add(
			`<</Title${pdfText(info.title)}/Creator${pdfText(info.creator)}/Producer${pdfText(info.creator)}/CreationDate${pdfDate(info.madeAt)}>>`,
		);
		const small = this.objects.flatMap((object, i) =>
			typeof object === "string" ? [{ ref: i + 1, text: object }] : [],
		);
		const packedIn = new Map<TPdfRef, { stream: TPdfRef; index: number }>();

		for (let at = 0; at < small.length; at += OBJECTS_PER_STREAM) {
			const some = small.slice(at, at + OBJECTS_PER_STREAM);
			let length = 0;
			const heads = some.map(({ ref, text }) => {
				const head = `${ref} ${length}`;
				length += encoder.encode(text).length + 1;

				return head;
			});
			const first = `${heads.join(" ")}\n`;
			const stream = await this.addStream(
				`/Type/ObjStm/N ${some.length}/First ${first.length}`,
				`${first}${some.map(({ text }) => text).join("\n")}`,
			);
			some.forEach(({ ref }, index) => {
				packedIn.set(ref, { stream, index });
			});
		}

		const parts: Uint8Array[] = [HEADER];
		let length = HEADER.length;
		const write = (part: string | Uint8Array) => {
			const bytes = typeof part === "string" ? encoder.encode(part) : part;
			parts.push(bytes);
			length += bytes.length;
		};
		const starts = new Map<TPdfRef, number>();
		const writeStream = (ref: TPdfRef, { entries, bytes }: IStream) => {
			starts.set(ref, length);
			write(`${ref} 0 obj\n<<${entries}/Length ${bytes.length}>>\nstream\n`);
			write(bytes);
			write("\nendstream\nendobj\n");
		};
		this.objects.forEach((object, i) => {
			if (object !== null && typeof object !== "string") {
				writeStream(i + 1, object);
			}
		});
		const listRef = this.reserve();
		starts.set(listRef, length);
		const rows = new Uint8Array((listRef + 1) * 7);
		const row = (ref: number, kind: number, place: number, index: number) => {
			new DataView(rows.buffer).setUint32(ref * 7 + 1, place);
			rows[ref * 7] = kind;
			rows[ref * 7 + 5] = index >> 8;
			rows[ref * 7 + 6] = index & 0xff;
		};
		row(0, 0, 0, 0xffff);

		for (let ref = 1; ref <= listRef; ref++) {
			const packed = packedIn.get(ref);
			const start = starts.get(ref);

			if (packed) {
				row(ref, 2, packed.stream, packed.index);
			} else if (start !== undefined) {
				row(ref, 1, start, 0);
			}
		}

		const list = await deflated(rows);
		const listAt = length;
		const id = `<${fingerprintOf(parts)}>`;
		write(
			`${listRef} 0 obj\n<</Type/XRef/Size ${listRef + 1}/W[1 4 2]/Root ${refText(root)}/Info ${refText(infoRef)}/ID[${id}${id}]/Filter/FlateDecode/Length ${list.length}>>\nstream\n`,
		);
		write(list);
		write(`\nendstream\nendobj\nstartxref\n${listAt}\n%%EOF\n`);

		return parts;
	}
}

/** Sixteen bytes that go by what's in the file, so two different ones aren't taken for each other. */
const fingerprintOf = (parts: Uint8Array[]) => {
	const state = Uint32Array.from([2166136261, 3335557567, 1540483477, 374761393]);

	for (const part of parts) {
		const step = Math.max(Math.floor(part.length / 4096), 1);

		for (let i = 0; i < part.length; i += step) {
			state[i % 4] = Math.imul(state[i % 4] ^ part[i], 16777619) ^ part.length;
		}
	}

	return Array.from(state, (word) => word.toString(16).padStart(8, "0")).join("");
};

export interface IPdfFile {
	objects: Map<number, TPdf>;
}

export const resolve = (file: IPdfFile, value: TPdf | undefined, depth = 0): TPdf => {
	if (isRef(value) && depth < 32) {
		return resolve(file, file.objects.get(value.num) ?? null, depth + 1);
	}

	return value ?? null;
};

export const entryOf = (file: IPdfFile, dict: TPdf | undefined, key: string): TPdf =>
	isDict(dict) ? resolve(file, dict.entries.get(key)) : null;

export const numberOf = (value: TPdf, fallback: number) =>
	typeof value === "number" ? value : fallback;

/** Every object in the file, found by reading it from start to end (no cross-reference table needed). */
export const objectsOf = (bytes: Uint8Array, text: string): Map<number, TPdf> => {
	const objects = new Map<number, TPdf>();
	const header = /(\d+)\s+(\d+)\s+obj\b/g;

	for (let match = header.exec(text); match; match = header.exec(text)) {
		const lexer: ILexer = { text, at: header.lastIndex };
		const value = readValue(lexer);
		skipWhite(lexer);

		if (isDict(value) && text.startsWith("stream", lexer.at)) {
			let start = lexer.at + 6;

			if (text[start] === "\r") {
				start++;
			}

			if (text[start] === "\n") {
				start++;
			}

			const length = value.entries.get("Length");
			let end = typeof length === "number" ? start + length : -1;

			if (end < 0 || !/^\s*endstream/.test(text.slice(end, end + 32))) {
				end = text.indexOf("endstream", start);

				if (end < 0) {
					end = text.length;
				}

				// The line break before "endstream" isn't part of the data.
				while (end > start && (text[end - 1] === "\n" || text[end - 1] === "\r")) {
					end--;
				}
			}

			value.stream = bytes.subarray(start, end);
			header.lastIndex = end;
		} else {
			header.lastIndex = lexer.at;
		}

		objects.set(Number(match[1]), value);
	}

	return objects;
};

const inflate = async (bytes: Uint8Array): Promise<Uint8Array> => {
	const stream = new Blob([bytes as BlobPart])
		.stream()
		.pipeThrough(new DecompressionStream("deflate"));
	const reader = stream.getReader();
	const parts: Uint8Array[] = [];
	let total = 0;

	try {
		for (;;) {
			const { done, value } = await reader.read();

			if (done) {
				break;
			}

			parts.push(value);
			total += value.length;
		}
	} catch {
		// Bytes past the end of the packed data: what came before them is kept.
	}

	const whole = new Uint8Array(total);
	let at = 0;

	for (const part of parts) {
		whole.set(part, at);
		at += part.length;
	}

	return whole;
};

const ascii85 = (bytes: Uint8Array) => {
	const text = binaryOf(bytes).replace(/\s/g, "").replace(/^<~/, "").replace(/~>.*$/, "");
	const out: number[] = [];
	let group: number[] = [];

	for (const char of text) {
		if (char === "z" && group.length === 0) {
			out.push(0, 0, 0, 0);
			continue;
		}

		group.push(char.charCodeAt(0) - 33);

		if (group.length === 5) {
			const value = group.reduce((sum, digit) => sum * 85 + digit, 0);
			out.push((value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255);
			group = [];
		}
	}

	if (group.length > 1) {
		const count = group.length - 1;

		while (group.length < 5) {
			group.push(84);
		}

		const value = group.reduce((sum, digit) => sum * 85 + digit, 0);
		out.push(...[(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255].slice(0, count));
	}

	return Uint8Array.from(out);
};

const asciiHex = (bytes: Uint8Array) => {
	const hex = binaryOf(bytes)
		.replace(/>.*$/s, "")
		.replace(/[^0-9a-fA-F]/g, "");
	const out = new Uint8Array(Math.ceil(hex.length / 2));

	for (let i = 0; i < out.length; i++) {
		out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2).padEnd(2, "0"), 16);
	}

	return out;
};

/** A stream's bytes with its filters undone, or null when one of them can't be. */
export const streamBytes = async (file: IPdfFile, dict: IPdfDict): Promise<Uint8Array | null> => {
	let bytes = dict.stream ?? new Uint8Array();
	const filter = resolve(file, dict.entries.get("Filter"));
	const filters = (Array.isArray(filter) ? filter : [filter]).map((each) => resolve(file, each));

	for (const each of filters) {
		if (!isName(each)) {
			continue;
		}

		switch (each.value) {
			case "FlateDecode":
			case "Fl":
				bytes = await inflate(bytes);
				break;
			case "ASCII85Decode":
			case "A85":
				bytes = ascii85(bytes);
				break;
			case "ASCIIHexDecode":
			case "AHx":
				bytes = asciiHex(bytes);
				break;
			default:
				return null;
		}
	}

	return bytes;
};

/** Objects packed inside object streams, added where the file doesn't hold them directly. */
export const unpackObjectStreams = async (file: IPdfFile) => {
	for (const value of [...file.objects.values()]) {
		const type = entryOf(file, value, "Type");

		if (!isDict(value) || !isName(type) || type.value !== "ObjStm") {
			continue;
		}

		const bytes = await streamBytes(file, value);

		if (!bytes) {
			continue;
		}

		const text = binaryOf(bytes);
		const count = numberOf(entryOf(file, value, "N"), 0);
		const first = numberOf(entryOf(file, value, "First"), 0);
		const lexer: ILexer = { text, at: 0 };
		const places: [number, number][] = [];

		for (let i = 0; i < count; i++) {
			const num = readToken(lexer);
			const offset = readToken(lexer);

			if (num?.type === "number" && offset?.type === "number") {
				places.push([num.value, offset.value]);
			}
		}

		for (const [num, offset] of places) {
			if (!file.objects.has(num)) {
				file.objects.set(num, readValue({ text, at: first + offset }));
			}
		}
	}
};

export const firstPageOf = (file: IPdfFile): IPdfDict | null => {
	const typeOf = (value: TPdf) => {
		const type = entryOf(file, value, "Type");

		return isName(type) ? type.value : "";
	};
	const catalogs = [...file.objects.values()].filter((value) => typeOf(value) === "Catalog");
	const inherited = new Map<string, TPdf>();
	let node = entryOf(file, catalogs[catalogs.length - 1] ?? null, "Pages");

	for (let depth = 0; depth < 32 && isDict(node); depth++) {
		if (typeOf(node) === "Page") {
			const entries = new Map(inherited);

			for (const [key, value] of node.entries) {
				entries.set(key, value);
			}

			return { kind: "dict", entries };
		}

		for (const key of ["Resources", "MediaBox", "CropBox"]) {
			const value = node.entries.get(key);

			if (value !== undefined) {
				inherited.set(key, value);
			}
		}

		const kids = entryOf(file, node, "Kids");
		node = Array.isArray(kids) ? resolve(file, kids[0]) : null;
	}

	// No page tree to follow: the first page object found.
	const page = [...file.objects.values()].find((value) => typeOf(value) === "Page");

	return isDict(page) ? page : null;
};
