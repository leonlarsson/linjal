import { IDENTITY, isIdentity, multiply, scaleOf, type TMatrix, thousandths } from "#/lib/math";

import { type IPen, markPath, type TPath, walkPath } from "../geometry/path";

import { colorSpaceOf, GRAY, hexOf, rgbIn, type TColorSpace, type TRgb } from "./pdfColors";
import {
	entryOf,
	type IPdfFile,
	numberOf,
	pdfNumber,
	refText,
	resolve,
	streamBytes,
	type TPdfRef,
} from "./pdfFile";
import {
	binaryOf,
	type ILexer,
	isDict,
	isName,
	readToken,
	readValue,
	type TPdf,
} from "./pdfValues";

/**
 * What's drawn on a PDF's page, or in a drawing a page uses, as the operators that draw it.
 * It remembers what it last said.
 * So nothing is said twice, and which other objects it names, which a PDF wants listed.
 */

/** How far out a circle's handles are for four curves to go round it: off by a 4,000th at most. */
const ROUND = 0.55228475;

const circleWith = (pen: Pick<IPen, "move" | "curve" | "close">) => {
	return (x: number, y: number, r: number) => {
		const h = r * ROUND;
		pen.move(x + r, y);
		pen.curve(x + r, y + h, x + h, y + r, x, y + r);
		pen.curve(x - h, y + r, x - r, y + h, x - r, y);
		pen.curve(x - r, y - h, x - h, y - r, x, y - r);
		pen.curve(x + h, y - r, x + r, y - h, x + r, y);
		pen.close();
	};
};

const NAMES = {
	ExtGState: "G",
	Pattern: "P",
	Shading: "S",
	XObject: "X",
} as const;

type TNamed = keyof typeof NAMES;

/** What an operator set and is still so, until it's set again or what was saved comes back. */
interface ISaid {
	matrix: TMatrix;
	decimals: number;
	operators: Record<string, string>;
}

export class PdfContent {
	private readonly parts: string[] = [];
	private readonly named: Record<TNamed, Set<TPdfRef>> = {
		ExtGState: new Set(),
		Pattern: new Set(),
		Shading: new Set(),
		XObject: new Set(),
	};
	private readonly circles = new Map<number, string>();
	private readonly saved: ISaid[] = [];
	private said: ISaid;
	private readonly baseDecimals: number;

	/** `decimals` is how finely a place on the page is told where nothing scales it. */
	constructor(decimals: number) {
		this.baseDecimals = decimals;
		this.said = { matrix: IDENTITY, decimals, operators: {} };
	}

	get matrix() {
		return this.said.matrix;
	}

	get isEmpty() {
		return this.parts.length === 0;
	}

	get text() {
		return this.parts.join("");
	}

	readonly n = (value: number) => pdfNumber(value, this.said.decimals);

	write(text: string) {
		this.parts.push(`${text}\n`);
	}

	/** Says something that stays so (`kind` is what about), unless that's how it already is. */
	set(kind: string, text: string) {
		if (this.said.operators[kind] !== text) {
			this.said.operators = { ...this.said.operators, [kind]: text };
			this.write(text);
		}
	}

	hasSaid(kind: string) {
		return kind in this.said.operators;
	}

	nameOf(kind: TNamed, ref: TPdfRef) {
		this.named[kind].add(ref);

		return `/${NAMES[kind]}${ref}`;
	}

	/**
	 * What it draws with, listed: the objects it names, and what its colors are measured in.
	 * `inks` are color spaces of its own besides, by name.
	 */
	resources(colorSpace: TPdfRef, inks = "") {
		const lists = (Object.keys(NAMES) as TNamed[])
			.filter((kind) => this.named[kind].size > 0)
			.map(
				(kind) =>
					`/${kind}<<${[...this.named[kind]].map((ref) => `/${NAMES[kind]}${ref} ${refText(ref)}`).join("")}>>`,
			);

		return `<</ColorSpace<</DefaultRGB ${refText(colorSpace)}${inks}>>${lists.join("")}>>`;
	}

	save() {
		this.saved.push(this.said);
		this.said = { ...this.said };
		this.write("q");
	}

	restore() {
		const said = this.saved.pop();

		if (said) {
			this.said = said;
			this.write("Q");
		}
	}

	/** Everything after this is drawn through `matrix`, until what was saved comes back. */
	concat(matrix: TMatrix) {
		if (isIdentity(matrix)) {
			return;
		}

		const [a, b, c, d, e, f] = matrix;
		this.write(
			`${[a, b, c, d].map((part) => pdfNumber(part, 6)).join(" ")} ${pdfNumber(e, this.said.decimals + 1)} ${pdfNumber(f, this.said.decimals + 1)} cm`,
		);
		const whole = multiply(this.said.matrix, matrix);
		const finer = Math.ceil(Math.log10(Math.max(scaleOf(whole), 1e-4)) - 1e-6);
		this.said.matrix = whole;
		this.said.decimals = Math.min(Math.max(this.baseDecimals + finer, 0), 7);
	}

	private readonly pen: IPen = (() => {
		const move = (x: number, y: number) => {
			this.parts.push(`${this.n(x)} ${this.n(y)} m\n`);
		};
		const curve = (x1: number, y1: number, x2: number, y2: number, x: number, y: number) => {
			const { n } = this;
			this.parts.push(`${n(x1)} ${n(y1)} ${n(x2)} ${n(y2)} ${n(x)} ${n(y)} c\n`);
		};
		const close = () => {
			this.parts.push("h\n");
		};

		return {
			move,
			line: (x, y) => {
				this.parts.push(`${this.n(x)} ${this.n(y)} l\n`);
			},
			curve,
			close,
			circle: circleWith({ move, curve, close }),
			rect: (x, y, width, height) => {
				const { n } = this;
				this.parts.push(`${n(x)} ${n(y)} ${n(width)} ${n(height)} re\n`);
			},
			pill: (x, y, width, height) => {
				this.path(markPath("pill", x, y, width, height));
			},
			row: (from, to, y) => {
				const { n } = this;
				this.parts.push(`${n(from)} ${n(y)} m\n${n(to)} ${n(y)} l\n`);
			},
		};
	})();

	path(path: TPath) {
		walkPath(path, this.pen);
	}

	circle(r: number) {
		let text = this.circles.get(r);

		if (!text) {
			const said = this.said;
			this.said = { ...said, decimals: 5 };
			const start = this.parts.length;
			this.pen.circle(0, 0, r);
			text = this.parts.splice(start).join("");
			this.said = said;
			this.circles.set(r, text);
		}

		this.parts.push(text);
	}

	/** Only what's inside the path is drawn after this, until what was saved comes back. */
	clip(path: TPath) {
		if (path.length === 0) {
			// Nothing to be inside of: a clip of no path at all would let everything show.
			this.write("0 0 0 0 re");
		}

		this.path(path);
		this.write("W* n");
	}
}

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

export interface IDrawing {
	file: IPdfFile;
	page: TMatrix;
	paths: string[];
	skippedCount: number;
}

export const drawContent = async (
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
				drawing.skippedCount++;

				for (let inner = readToken(lexer); inner; inner = readToken(lexer)) {
					if (inner.type === "word" && inner.value === "ET") {
						break;
					}
				}

				break;
			}
			case "BI": {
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
