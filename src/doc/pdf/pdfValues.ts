/**
 * Artwork from a PDF page, as SVG.
 * The paths a page draws, with their fills and lines, so the SVG importer can turn them into shapes.
 * An .ai file saved the usual way carries its artwork as a PDF too, so it comes in the same way.
 */

export type TPdf = number | boolean | null | IPdfName | IPdfString | IPdfRef | IPdfDict | TPdf[];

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

export interface IPdfDict {
	kind: "dict";
	entries: Map<string, TPdf>;
	/** A stream's bytes as stored (still encoded), when the dictionary heads a stream. */
	stream?: Uint8Array;
}

export const isName = (value: TPdf | undefined): value is IPdfName =>
	typeof value === "object" && value !== null && !Array.isArray(value) && value.kind === "name";

export const isDict = (value: TPdf | undefined): value is IPdfDict =>
	typeof value === "object" && value !== null && !Array.isArray(value) && value.kind === "dict";

export const isRef = (value: TPdf | undefined): value is IPdfRef =>
	typeof value === "object" && value !== null && !Array.isArray(value) && value.kind === "ref";

/** The bytes as a string of one character per byte, so positions in it are positions in them. */
export const binaryOf = (bytes: Uint8Array) => {
	let text = "";

	for (let at = 0; at < bytes.length; at += 8192) {
		text += String.fromCharCode(...bytes.subarray(at, at + 8192));
	}

	return text;
};

export const bytesOf = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0) & 0xff);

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

export interface ILexer {
	text: string;
	at: number;
}

export const skipWhite = (lexer: ILexer) => {
	const { text } = lexer;

	while (lexer.at < text.length) {
		const code = text.charCodeAt(lexer.at);

		if (isWhite(code)) {
			lexer.at++;
		} else if (code === 37) {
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

export const readToken = (lexer: ILexer): TToken | null => {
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
export const readValue = (lexer: ILexer, first: TToken | null = readToken(lexer)): TPdf => {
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
