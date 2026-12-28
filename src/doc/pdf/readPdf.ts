import { thousandths } from "#/lib/math";

/**
 * Artwork from a PDF page, as SVG: the paths a page draws, with their fills and lines, so the
 * SVG importer can turn them into shapes. An .ai file saved the usual way carries its artwork
 * as a PDF too, so it comes in the same way.
 *
 * It reads what drawings are made of: paths, colours (grey, RGB, CMYK, the colour spaces built
 * on them, spot colours), line widths, caps, joins and dashes, opacity, transforms and the
 * drawings a page reuses (form XObjects). Text, pictures and smooth shadings are left out and
 * counted, as the SVG importer does with what it can't hold. Clipping is not applied.
 */

type TPdf = number | boolean | null | IPdfName | IPdfString | IPdfRef | IPdfDict | TPdf[];

interface IPdfName {
	kind: "name";
	value: string;
}
interface IPdfString {
	kind: "string";
	value: string;
}
interface IPdfRef {
	kind: "ref";
	num: number;
}
interface IPdfDict {
	kind: "dict";
	entries: Map<string, TPdf>;
	/** A stream's bytes as stored (still encoded), when the dictionary heads a stream. */
	stream?: Uint8Array;
}

/** The SVG a page makes, how large the page is, and how many things were left out. */
export interface IPdfArtwork {
	svg: string;
	width: number;
	height: number;
	skippedCount: number;
}

type TMatrix = [number, number, number, number, number, number];
type TRgb = [number, number, number];

const isName = (value: TPdf | undefined): value is IPdfName =>
	typeof value === "object" && value !== null && !Array.isArray(value) && value.kind === "name";
const isDict = (value: TPdf | undefined): value is IPdfDict =>
	typeof value === "object" && value !== null && !Array.isArray(value) && value.kind === "dict";
const isRef = (value: TPdf | undefined): value is IPdfRef =>
	typeof value === "object" && value !== null && !Array.isArray(value) && value.kind === "ref";

/** The bytes as a string of one character per byte, so positions in it are positions in them. */
const binaryOf = (bytes: Uint8Array) => {
	let text = "";

	for (let at = 0; at < bytes.length; at += 8192) {
		text += String.fromCharCode(...bytes.subarray(at, at + 8192));
	}

	return text;
};

const bytesOf = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0) & 0xff);

// Reading tokens --------------------------------------------------------------------------

const isWhite = (code: number) =>
	code === 32 || code === 10 || code === 13 || code === 9 || code === 12 || code === 0;
const DELIMITERS = new Set("()<>[]{}/%");

type TToken =
	| { type: "number"; value: number }
	| { type: "name"; value: string }
	| { type: "string"; value: string }
	| { type: "word"; value: string }
	| { type: "["; value: "[" }
	| { type: "]"; value: "]" }
	| { type: "<<"; value: "<<" }
	| { type: ">>"; value: ">>" };

interface ILexer {
	text: string;
	at: number;
}

const skipWhite = (lexer: ILexer) => {
	const { text } = lexer;

	while (lexer.at < text.length) {
		const code = text.charCodeAt(lexer.at);

		if (isWhite(code)) {
			lexer.at++;
		} else if (code === 37) {
			// A comment, to the end of its line.
			while (lexer.at < text.length && text[lexer.at] !== "\n" && text[lexer.at] !== "\r") {
				lexer.at++;
			}
		} else {
			return;
		}
	}
};

const ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f" };

const readLiteralString = (lexer: ILexer) => {
	const { text } = lexer;
	let depth = 1;
	let value = "";
	lexer.at++;

	while (lexer.at < text.length) {
		const char = text[lexer.at++];

		if (char === "\\") {
			const next = text[lexer.at++] ?? "";

			if (next in ESCAPES) {
				value += ESCAPES[next];
			} else if (/[0-7]/.test(next)) {
				let octal = next;

				while (octal.length < 3 && /[0-7]/.test(text[lexer.at] ?? "")) {
					octal += text[lexer.at++];
				}

				value += String.fromCharCode(Number.parseInt(octal, 8) & 0xff);
			} else if (next === "\r" || next === "\n") {
				if (next === "\r" && text[lexer.at] === "\n") {
					lexer.at++;
				}
			} else {
				value += next;
			}
		} else if (char === "(") {
			depth++;
			value += char;
		} else if (char === ")") {
			depth--;

			if (depth === 0) {
				return value;
			}

			value += char;
		} else {
			value += char;
		}
	}

	return value;
};

const readToken = (lexer: ILexer): TToken | null => {
	skipWhite(lexer);
	const { text } = lexer;

	if (lexer.at >= text.length) {
		return null;
	}

	const char = text[lexer.at];

	if (char === "[" || char === "]") {
		lexer.at++;

		return char === "[" ? { type: "[", value: "[" } : { type: "]", value: "]" };
	}

	if (char === "<") {
		if (text[lexer.at + 1] === "<") {
			lexer.at += 2;

			return { type: "<<", value: "<<" };
		}

		const end = text.indexOf(">", lexer.at);
		const hex = text.slice(lexer.at + 1, end < 0 ? text.length : end).replace(/[^0-9a-fA-F]/g, "");
		lexer.at = end < 0 ? text.length : end + 1;
		let value = "";

		for (let i = 0; i < hex.length; i += 2) {
			value += String.fromCharCode(Number.parseInt(hex.slice(i, i + 2).padEnd(2, "0"), 16));
		}

		return { type: "string", value };
	}

	if (char === ">") {
		lexer.at += text[lexer.at + 1] === ">" ? 2 : 1;

		return { type: ">>", value: ">>" };
	}

	if (char === "(") {
		return { type: "string", value: readLiteralString(lexer) };
	}

	const start = char === "/" ? lexer.at + 1 : lexer.at;
	let end = start;

	while (end < text.length && !isWhite(text.charCodeAt(end)) && !DELIMITERS.has(text[end])) {
		end++;
	}

	if (end === lexer.at) {
		// A delimiter that starts nothing ("{", "}" or ")"): pass over it.
		lexer.at++;

		return { type: "word", value: char };
	}

	lexer.at = end;
	const word = text.slice(start, end);

	if (char === "/") {
		return {
			type: "name",
			value: word.replace(/#([0-9a-fA-F]{2})/g, (_, hex: string) =>
				String.fromCharCode(Number.parseInt(hex, 16)),
			),
		};
	}

	if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) {
		return { type: "number", value: Number.parseFloat(word) };
	}

	return { type: "word", value: word };
};

/** A value from the file: what follows `at`, with `12 0 R` read as a reference. */
const readValue = (lexer: ILexer, first: TToken | null = readToken(lexer)): TPdf => {
	if (!first) {
		return null;
	}

	switch (first.type) {
		case "number": {
			// Perhaps a reference: a number, another, then R.
			const back = lexer.at;
			const second = readToken(lexer);

			if (second?.type === "number") {
				const third = readToken(lexer);

				if (third?.type === "word" && third.value === "R") {
					return { kind: "ref", num: first.value };
				}
			}

			lexer.at = back;

			return first.value;
		}
		case "name":
			return { kind: "name", value: first.value };
		case "string":
			return { kind: "string", value: first.value };
		case "[": {
			const items: TPdf[] = [];

			for (;;) {
				const token = readToken(lexer);

				if (!token || token.type === "]") {
					return items;
				}

				items.push(readValue(lexer, token));
			}
		}
		case "<<": {
			const entries = new Map<string, TPdf>();

			for (;;) {
				const token = readToken(lexer);

				if (!token || token.type === ">>") {
					return { kind: "dict", entries };
				}

				if (token.type === "name") {
					entries.set(token.value, readValue(lexer));
				}
			}
		}
		case "word":
			if (first.value === "true" || first.value === "false") {
				return first.value === "true";
			}

			return null;
		default:
			return null;
	}
};

// The file's objects ---------------------------------------------------------------------

interface IPdfFile {
	objects: Map<number, TPdf>;
}

const resolve = (file: IPdfFile, value: TPdf | undefined, depth = 0): TPdf => {
	if (isRef(value) && depth < 32) {
		return resolve(file, file.objects.get(value.num) ?? null, depth + 1);
	}

	return value ?? null;
};

const entryOf = (file: IPdfFile, dict: TPdf | undefined, key: string): TPdf =>
	isDict(dict) ? resolve(file, dict.entries.get(key)) : null;

const numberOf = (value: TPdf, fallback: number) => (typeof value === "number" ? value : fallback);

/** Every object in the file, found by reading it from start to end (no cross-reference table needed). */
const objectsOf = (bytes: Uint8Array, text: string): Map<number, TPdf> => {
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

// Unpacking streams ----------------------------------------------------------------------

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
const streamBytes = async (file: IPdfFile, dict: IPdfDict): Promise<Uint8Array | null> => {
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
const unpackObjectStreams = async (file: IPdfFile) => {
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

// Colours ---------------------------------------------------------------------------------

type TColorSpace =
	| { kind: "gray" | "rgb" | "cmyk" | "lab" | "pattern" }
	| { kind: "tint"; alternate: TColorSpace; tintOf: (inputs: number[]) => number[]; count: number }
	| { kind: "indexed"; base: TColorSpace; table: Uint8Array; high: number };

const GRAY: TColorSpace = { kind: "gray" };

const cmykToRgb = ([c, m, y, k]: number[]): TRgb => [
	(1 - c) * (1 - k),
	(1 - m) * (1 - k),
	(1 - y) * (1 - k),
];

const labToRgb = ([l, a, b]: number[]): TRgb => {
	const fy = (l + 16) / 116;
	const f = (t: number) => (t > 6 / 29 ? t ** 3 : 3 * (6 / 29) ** 2 * (t - 4 / 29));
	const [x, y, z] = [0.9505 * f(fy + a / 500), f(fy), 1.089 * f(fy - b / 200)];
	const gamma = (value: number) =>
		value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;

	return [
		gamma(3.2406 * x - 1.5372 * y - 0.4986 * z),
		gamma(-0.9689 * x + 1.8758 * y + 0.0415 * z),
		gamma(0.0557 * x - 0.204 * y + 1.057 * z),
	];
};

const componentsOf = (space: TColorSpace): number => {
	switch (space.kind) {
		case "gray":
		case "indexed":
			return 1;
		case "rgb":
		case "lab":
			return 3;
		case "cmyk":
			return 4;
		case "tint":
			return space.count;
		default:
			return 0;
	}
};

const rgbIn = (space: TColorSpace, values: number[]): TRgb => {
	switch (space.kind) {
		case "gray":
			return [values[0] ?? 0, values[0] ?? 0, values[0] ?? 0];
		case "rgb":
			return [values[0] ?? 0, values[1] ?? 0, values[2] ?? 0];
		case "cmyk":
			return cmykToRgb([values[0] ?? 0, values[1] ?? 0, values[2] ?? 0, values[3] ?? 1]);
		case "lab":
			return labToRgb([values[0] ?? 0, values[1] ?? 0, values[2] ?? 0]);
		case "tint":
			return rgbIn(space.alternate, space.tintOf(values));
		case "indexed": {
			const size = componentsOf(space.base);
			const at = Math.min(Math.max(Math.round(values[0] ?? 0), 0), space.high) * size;

			return rgbIn(
				space.base,
				[...space.table.subarray(at, at + size)].map((byte) => byte / 255),
			);
		}
		default:
			// A pattern: a mid grey stands in for it.
			return [0.5, 0.5, 0.5];
	}
};

/** A function from a tint to the alternate space's components (an exponential one is read; others go grey). */
const tintFunctionOf = (
	file: IPdfFile,
	value: TPdf,
	outputs: number,
): ((inputs: number[]) => number[]) => {
	const fn = resolve(file, value);

	if (isDict(fn) && numberOf(entryOf(file, fn, "FunctionType"), -1) === 2) {
		const c0 = entryOf(file, fn, "C0");
		const c1 = entryOf(file, fn, "C1");
		const from = Array.isArray(c0) ? c0.map((n) => numberOf(n, 0)) : [0];
		const to = Array.isArray(c1) ? c1.map((n) => numberOf(n, 1)) : [1];
		const exponent = numberOf(entryOf(file, fn, "N"), 1);

		return ([t = 1]) => from.map((start, i) => start + t ** exponent * ((to[i] ?? 1) - start));
	}

	// Unknown: the more ink, the darker, in whatever the alternate space is.
	return ([t = 1]) =>
		outputs === 4 ? [0, 0, 0, t] : outputs === 3 ? [1 - t, 1 - t, 1 - t] : [1 - t];
};

const colorSpaceOf = (file: IPdfFile, value: TPdf, resources: TPdf, depth = 0): TColorSpace => {
	const space = resolve(file, value);

	if (depth > 8) {
		return GRAY;
	}

	if (isName(space)) {
		switch (space.value) {
			case "DeviceGray":
			case "G":
			case "CalGray":
				return GRAY;
			case "DeviceRGB":
			case "RGB":
			case "CalRGB":
				return { kind: "rgb" };
			case "DeviceCMYK":
			case "CMYK":
				return { kind: "cmyk" };
			case "Pattern":
				return { kind: "pattern" };
			default: {
				// A name of the page's own colour spaces.
				const named = entryOf(file, entryOf(file, resources, "ColorSpace"), space.value);

				return named === null ? GRAY : colorSpaceOf(file, named, resources, depth + 1);
			}
		}
	}

	if (!Array.isArray(space) || !isName(space[0])) {
		return GRAY;
	}

	const family = space[0].value;

	switch (family) {
		case "ICCBased": {
			const profile = resolve(file, space[1]);
			const count = numberOf(entryOf(file, profile, "N"), 3);

			return count === 1 ? GRAY : count === 4 ? { kind: "cmyk" } : { kind: "rgb" };
		}
		case "CalRGB":
			return { kind: "rgb" };
		case "CalGray":
			return GRAY;
		case "Lab":
			return { kind: "lab" };
		case "Pattern":
			return { kind: "pattern" };
		case "Separation":
		case "DeviceN": {
			const names = resolve(file, space[1]);
			const alternate = colorSpaceOf(file, space[2], resources, depth + 1);

			return {
				kind: "tint",
				alternate,
				count: Array.isArray(names) ? names.length : 1,
				tintOf: tintFunctionOf(file, space[3], componentsOf(alternate)),
			};
		}
		case "Indexed":
		case "I": {
			const base = colorSpaceOf(file, space[1], resources, depth + 1);
			const lookup = resolve(file, space[3]);
			const table =
				lookup !== null &&
				typeof lookup === "object" &&
				!Array.isArray(lookup) &&
				lookup.kind === "string"
					? bytesOf(lookup.value)
					: new Uint8Array();

			return { kind: "indexed", base, table, high: numberOf(resolve(file, space[2]), 0) };
		}
		default:
			return GRAY;
	}
};

const hexOf = ([r, g, b]: TRgb) =>
	`#${[r, g, b]
		.map((part) =>
			Math.round(Math.min(Math.max(part, 0), 1) * 255)
				.toString(16)
				.padStart(2, "0"),
		)
		.join("")}`;

// Drawing the page ------------------------------------------------------------------------

interface IGraphicsState {
	matrix: TMatrix;
	fillSpace: TColorSpace;
	strokeSpace: TColorSpace;
	fill: TRgb;
	stroke: TRgb;
	fillAlpha: number;
	strokeAlpha: number;
	lineWidth: number;
	cap: number;
	join: number;
	miterLimit: number;
	dash: number[];
	dashOffset: number;
}

/** `first` applied, then `second`, in the PDF's way of writing matrices. */
const times = (first: TMatrix, second: TMatrix): TMatrix => [
	first[0] * second[0] + first[1] * second[2],
	first[0] * second[1] + first[1] * second[3],
	first[2] * second[0] + first[3] * second[2],
	first[2] * second[1] + first[3] * second[3],
	first[4] * second[0] + first[5] * second[2] + second[4],
	first[4] * second[1] + first[5] * second[3] + second[5],
];

const CAPS = ["butt", "round", "square"];
const JOINS = ["miter", "round", "bevel"];

interface IDrawing {
	file: IPdfFile;
	/** From the page's space to the SVG's: the page box's corner to the origin, y downward. */
	page: TMatrix;
	paths: string[];
	skippedCount: number;
}

const drawContent = async (
	drawing: IDrawing,
	content: string,
	resources: TPdf,
	start: IGraphicsState,
	depth: number,
) => {
	const { file } = drawing;
	const lexer: ILexer = { text: content, at: 0 };
	const stack: IGraphicsState[] = [];
	let state: IGraphicsState = { ...start, dash: [...start.dash] };
	let operands: TPdf[] = [];
	let path: string[] = [];
	let current: [number, number] = [0, 0];
	let isClipping = false;

	const place = (x: number, y: number): [number, number] => {
		const m = times(state.matrix, drawing.page);

		return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
	};
	const scale = () => {
		const m = times(state.matrix, drawing.page);

		return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
	};
	const numbers = () => operands.map((value) => numberOf(value, 0));
	const paint = (fills: boolean, strokes: boolean, isEvenOdd: boolean) => {
		if (path.length > 0 && (fills || strokes)) {
			const attributes = [`d="${path.join(" ")}"`];

			if (fills) {
				attributes.push(`fill="${hexOf(state.fill)}"`);

				if (isEvenOdd) {
					attributes.push(`fill-rule="evenodd"`);
				}

				if (state.fillAlpha < 1) {
					attributes.push(`fill-opacity="${thousandths(state.fillAlpha)}"`);
				}
			} else {
				attributes.push(`fill="none"`);
			}

			if (strokes) {
				const factor = scale();
				attributes.push(
					`stroke="${hexOf(state.stroke)}"`,
					// A width of 0 is the thinnest line the device can draw.
					`stroke-width="${thousandths(Math.max(state.lineWidth * factor, 0.25))}"`,
					`stroke-linecap="${CAPS[state.cap] ?? "butt"}"`,
					`stroke-linejoin="${JOINS[state.join] ?? "miter"}"`,
					`stroke-miterlimit="${thousandths(state.miterLimit)}"`,
				);

				if (state.dash.length > 0 && state.dash.some((part) => part > 0)) {
					attributes.push(
						`stroke-dasharray="${state.dash.map((part) => thousandths(part * factor)).join(" ")}"`,
						`stroke-dashoffset="${thousandths(state.dashOffset * factor)}"`,
					);
				}

				if (state.strokeAlpha < 1) {
					attributes.push(`stroke-opacity="${thousandths(state.strokeAlpha)}"`);
				}
			}

			drawing.paths.push(`<path ${attributes.join(" ")}/>`);
		}

		path = [];
		isClipping = false;
	};
	const setColor = (isStroke: boolean) => {
		const values = operands.filter((value): value is number => typeof value === "number");
		const space = isStroke ? state.strokeSpace : state.fillSpace;
		const rgb = rgbIn(space, values);

		if (isStroke) {
			state.stroke = rgb;
		} else {
			state.fill = rgb;
		}
	};
	const applyGraphicsState = (name: TPdf) => {
		if (!isName(name)) {
			return;
		}

		const settings = entryOf(file, entryOf(file, resources, "ExtGState"), name.value);

		if (!isDict(settings)) {
			return;
		}

		const fillAlpha = entryOf(file, settings, "ca");
		const strokeAlpha = entryOf(file, settings, "CA");
		const width = entryOf(file, settings, "LW");
		const cap = entryOf(file, settings, "LC");
		const join = entryOf(file, settings, "LJ");

		if (typeof fillAlpha === "number") {
			state.fillAlpha = fillAlpha;
		}

		if (typeof strokeAlpha === "number") {
			state.strokeAlpha = strokeAlpha;
		}

		if (typeof width === "number") {
			state.lineWidth = width;
		}

		if (typeof cap === "number") {
			state.cap = cap;
		}

		if (typeof join === "number") {
			state.join = join;
		}
	};
	const drawObject = async (name: TPdf) => {
		if (!isName(name)) {
			return;
		}

		const object = entryOf(file, entryOf(file, resources, "XObject"), name.value);
		const subtype = entryOf(file, object, "Subtype");

		if (!isDict(object) || !isName(subtype)) {
			return;
		}

		if (subtype.value !== "Form" || depth > 12) {
			drawing.skippedCount++;

			return;
		}

		const bytes = await streamBytes(file, object);

		if (!bytes) {
			drawing.skippedCount++;

			return;
		}

		const matrix = entryOf(file, object, "Matrix");
		const own =
			Array.isArray(matrix) && matrix.length === 6
				? (matrix.map((n) => numberOf(resolve(file, n), 0)) as TMatrix)
				: null;
		await drawContent(
			drawing,
			binaryOf(bytes),
			entryOf(file, object, "Resources") ?? resources,
			{ ...state, matrix: own ? times(own, state.matrix) : state.matrix },
			depth + 1,
		);
	};

	for (let token = readToken(lexer); token; token = readToken(lexer)) {
		if (token.type !== "word") {
			operands.push(readValue(lexer, token));
			continue;
		}

		const n = numbers();

		switch (token.value) {
			// The graphics state.
			case "q":
				stack.push({ ...state, dash: [...state.dash] });
				break;
			case "Q":
				state = stack.pop() ?? state;
				break;
			case "cm":
				if (n.length === 6) {
					state.matrix = times(n as TMatrix, state.matrix);
				}

				break;
			case "w":
				state.lineWidth = n[0] ?? 1;
				break;
			case "J":
				state.cap = n[0] ?? 0;
				break;
			case "j":
				state.join = n[0] ?? 0;
				break;
			case "M":
				state.miterLimit = n[0] ?? 10;
				break;
			case "d": {
				const pattern = operands[0];
				state.dash = Array.isArray(pattern) ? pattern.map((part) => numberOf(part, 0)) : [];
				state.dashOffset = numberOf(operands[1] ?? 0, 0);
				break;
			}
			case "gs":
				applyGraphicsState(operands[0]);
				break;
			// Paths.
			case "m": {
				const [x, y] = place(n[0] ?? 0, n[1] ?? 0);
				path.push(`M${thousandths(x)} ${thousandths(y)}`);
				current = [x, y];
				break;
			}
			case "l": {
				const [x, y] = place(n[0] ?? 0, n[1] ?? 0);
				path.push(`L${thousandths(x)} ${thousandths(y)}`);
				current = [x, y];
				break;
			}
			case "c":
			case "v":
			case "y": {
				const corners =
					token.value === "c"
						? [n[0], n[1], n[2], n[3], n[4], n[5]]
						: token.value === "v"
							? [Number.NaN, Number.NaN, n[0], n[1], n[2], n[3]]
							: [n[0], n[1], n[2], n[3], n[2], n[3]];
				const first = token.value === "v" ? current : place(corners[0] ?? 0, corners[1] ?? 0);
				const second = place(corners[2] ?? 0, corners[3] ?? 0);
				const end = place(corners[4] ?? 0, corners[5] ?? 0);
				path.push(
					`C${thousandths(first[0])} ${thousandths(first[1])} ${thousandths(second[0])} ${thousandths(second[1])} ${thousandths(end[0])} ${thousandths(end[1])}`,
				);
				current = end;
				break;
			}
			case "h":
				path.push("Z");
				break;
			case "re": {
				const [x, y, w, h] = [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, n[3] ?? 0];
				const corners = [place(x, y), place(x + w, y), place(x + w, y + h), place(x, y + h)];
				path.push(
					`M${corners.map(([px, py]) => `${thousandths(px)} ${thousandths(py)}`).join(" L")} Z`,
				);
				current = corners[0];
				break;
			}
			// Painting.
			case "f":
			case "F":
				paint(true, false, false);
				break;
			case "f*":
				paint(true, false, true);
				break;
			case "S":
				paint(false, true, false);
				break;
			case "s":
				path.push("Z");
				paint(false, true, false);
				break;
			case "B":
				paint(true, true, false);
				break;
			case "B*":
				paint(true, true, true);
				break;
			case "b":
				path.push("Z");
				paint(true, true, false);
				break;
			case "b*":
				path.push("Z");
				paint(true, true, true);
				break;
			case "n":
				// A path only there to clip (W n), or to be thrown away.
				path = [];
				isClipping = false;
				break;
			case "W":
			case "W*":
				isClipping = true;
				break;
			// Colours.
			case "g":
				state.fillSpace = GRAY;
				setColor(false);
				break;
			case "G":
				state.strokeSpace = GRAY;
				setColor(true);
				break;
			case "rg":
				state.fillSpace = { kind: "rgb" };
				setColor(false);
				break;
			case "RG":
				state.strokeSpace = { kind: "rgb" };
				setColor(true);
				break;
			case "k":
				state.fillSpace = { kind: "cmyk" };
				setColor(false);
				break;
			case "K":
				state.strokeSpace = { kind: "cmyk" };
				setColor(true);
				break;
			case "cs":
				state.fillSpace = colorSpaceOf(file, operands[0] ?? null, resources);
				state.fill = rgbIn(state.fillSpace, state.fillSpace.kind === "cmyk" ? [0, 0, 0, 1] : [0]);
				break;
			case "CS":
				state.strokeSpace = colorSpaceOf(file, operands[0] ?? null, resources);
				state.stroke = rgbIn(
					state.strokeSpace,
					state.strokeSpace.kind === "cmyk" ? [0, 0, 0, 1] : [0],
				);
				break;
			case "sc":
			case "scn":
				setColor(false);
				break;
			case "SC":
			case "SCN":
				setColor(true);
				break;
			// What isn't drawn as paths: reused drawings are, the rest is counted.
			case "Do":
				await drawObject(operands[0] ?? null);
				break;
			case "BT": {
				// Text, to its end.
				drawing.skippedCount++;

				for (let inner = readToken(lexer); inner; inner = readToken(lexer)) {
					if (inner.type === "word" && inner.value === "ET") {
						break;
					}
				}

				break;
			}
			case "BI": {
				// A picture inside the content: passed over to its end.
				drawing.skippedCount++;
				const end = content.slice(lexer.at).search(/\sEI(\s|$)/);
				lexer.at = end < 0 ? content.length : lexer.at + end + 3;
				break;
			}
			case "sh":
				drawing.skippedCount++;
				break;
		}

		operands = [];
	}

	// A clip left without its "n" draws nothing.
	if (isClipping) {
		path = [];
	}
};

/** The first page of the page tree, with what it takes from the pages around it. */
const firstPageOf = (file: IPdfFile): IPdfDict | null => {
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

/** Whether these bytes are a PDF (as an .ai file saved the usual way is). */
export const isPdf = (bytes: Uint8Array) => binaryOf(bytes.subarray(0, 1024)).includes("%PDF-");

/** The first page's artwork as SVG, or null when the file can't be read as a PDF. */
export const pdfToSvg = async (bytes: Uint8Array): Promise<IPdfArtwork | null> => {
	if (!isPdf(bytes)) {
		return null;
	}

	const text = binaryOf(bytes);
	const file: IPdfFile = { objects: objectsOf(bytes, text) };
	await unpackObjectStreams(file);
	const page = firstPageOf(file);

	if (!page) {
		return null;
	}

	const box = entryOf(file, page, "CropBox") ?? entryOf(file, page, "MediaBox");
	const [x0, y0, x1, y1] =
		Array.isArray(box) && box.length === 4
			? box.map((n) => numberOf(resolve(file, n), 0))
			: [0, 0, 612, 792];
	const left = Math.min(x0, x1);
	const top = Math.max(y0, y1);
	const width = Math.abs(x1 - x0);
	const height = Math.abs(y1 - y0);
	const drawing: IDrawing = { file, page: [1, 0, 0, -1, -left, top], paths: [], skippedCount: 0 };
	const contents = entryOf(file, page, "Contents");
	const parts = (Array.isArray(contents) ? contents : [contents]).map((part) =>
		resolve(file, part),
	);
	let content = "";

	for (const part of parts) {
		if (isDict(part)) {
			const bytes = await streamBytes(file, part);

			if (bytes) {
				content += `${binaryOf(bytes)}\n`;
			}
		}
	}

	await drawContent(
		drawing,
		content,
		entryOf(file, page, "Resources"),
		{
			matrix: [1, 0, 0, 1, 0, 0],
			fillSpace: GRAY,
			strokeSpace: GRAY,
			fill: [0, 0, 0],
			stroke: [0, 0, 0],
			fillAlpha: 1,
			strokeAlpha: 1,
			lineWidth: 1,
			cap: 0,
			join: 0,
			miterLimit: 10,
			dash: [],
			dashOffset: 0,
		},
		0,
	);
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${thousandths(width)}" height="${thousandths(height)}" viewBox="0 0 ${thousandths(width)} ${thousandths(height)}">${drawing.paths.join("")}</svg>`;

	return { svg, width, height, skippedCount: drawing.skippedCount };
};
