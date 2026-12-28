import { IDENTITY, isIdentity, multiply, scaleOf, type TMatrix } from "#/lib/math";

import { type IPen, markPath, type TPath, walkPath } from "../geometry/path";

import { pdfNumber, refText, type TPdfRef } from "./pdfFile";

/**
 * What's drawn on a PDF's page, or in a drawing a page uses, as the operators that draw it. It
 * remembers what it last said (the color, the line's width, how see-through), so nothing is said
 * twice, and which other objects it names, which a PDF wants listed.
 */

/** How far out a circle's handles are for four curves to go round it: off by a 4,000th at most. */
const ROUND = 0.55228475;

/** The four curves round a circle, by its middle and radius, from its right side. */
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

/** The kinds of object a drawing can name, and the letter each one's name starts with. */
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

	/** From where it's drawing now to where the drawing began. */
	get matrix() {
		return this.said.matrix;
	}

	get isEmpty() {
		return this.parts.length === 0;
	}

	get text() {
		return this.parts.join("");
	}

	/** A length or a place, as finely as shows at the size things are drawn at here. */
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

	/** The name of another object, which is then one of those this drawing uses. */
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

	/** A circle round where it's drawing, told finely enough to be drawn far larger. */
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
