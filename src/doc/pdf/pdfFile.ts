/**
 * A PDF file put together piece by piece: numbered objects that name each other, the streams
 * packed with what the platform has (`CompressionStream`), the small ones packed together many to
 * a stream. It knows nothing of drawings; `doc/pdf/pdfArtwork.ts` writes those into it.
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
	/** What its dictionary says besides its length. */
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

	/** A small object; one that says the same as an earlier one is that one. */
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
		// The small ones go together into streams, which says each one's number and where it starts.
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
		// Where everything is: a kind, then a place (in the file, or a stream and a place in it).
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
		// Every byte of a small piece, some of a large one: enough to tell two drawings apart.
		const step = Math.max(Math.floor(part.length / 4096), 1);

		for (let i = 0; i < part.length; i += step) {
			state[i % 4] = Math.imul(state[i % 4] ^ part[i], 16777619) ^ part.length;
		}
	}

	return Array.from(state, (word) => word.toString(16).padStart(8, "0")).join("");
};
