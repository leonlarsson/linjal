import type { TPath, TSegment } from "../geometry/path";

import { CHARACTER_OUTLINES } from "./characterOutlines";
import { LETTER_OUTLINES } from "./letterOutlines";

/** The baked outlines are this many units to the em. */
const BAKED_EM = 100;

const polygonPath = (points: number[][]): TPath => [
	...points.map(([x, y], i): TSegment => [i === 0 ? "M" : "L", x, y]),
	["Z"],
];

/** A baked outline as a path in its own cell: moves, lines and curves, all of them whole. */
const pathOf = (d: string): TPath =>
	[...d.matchAll(/([MLCZ])([^MLCZ]*)/g)].map(([, letter, numbers]): TSegment => {
		const [a, b, c, e, f, g] = numbers.split(" ").map((one) => Number(one) / BAKED_EM);

		return letter === "Z"
			? ["Z"]
			: letter === "C"
				? ["C", a, b, c, e, f, g]
				: [letter as "M" | "L", a, b];
	});

/** How wide a character's cell is for every px it's tall. */
export const CHARACTER_WIDTH = 0.6;

/** Half a cell's width and height, in a character's own units: a cell is 1 tall. */
const [HALF, TALL] = [CHARACTER_WIDTH / 2, 0.5];

const boxOf = (left: number, top: number, right: number, bottom: number) =>
	polygonPath([
		[left, top],
		[right, top],
		[right, bottom],
		[left, bottom],
	]);

/** Bits of a cell side by side, some of them inked: how a shaded block is made. */
const shadeOf = (isInked: (column: number, row: number) => boolean) =>
	Array.from({ length: 60 }, (_, i) => {
		const [column, row] = [i % 6, Math.floor(i / 6)];
		const [x, y] = [column * 0.1 - HALF, row * 0.1 - TALL];

		return isInked(column, row) ? boxOf(x, y, x + 0.1, y + 0.1) : [];
	}).flat();

const starOf = (points: number, far: number, near: number) =>
	polygonPath(
		Array.from({ length: points * 2 }, (_, i) => {
			const angle = (Math.PI * i) / points - Math.PI / 2;
			const out = i % 2 === 0 ? far : near;

			return [Math.cos(angle) * out, Math.sin(angle) * out];
		}),
	);

const arrowOf = (turn: number): TPath => {
	const outline = [
		[0.27, 0],
		[0.05, -0.2],
		[0.05, -0.055],
		[-0.27, -0.055],
		[-0.27, 0.055],
		[0.05, 0.055],
		[0.05, 0.2],
	];
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];

	return polygonPath(outline.map(([x, y]) => [x * cos - y * sin, x * sin + y * cos]));
};

const HEART: TPath = [
	["M", 0, 0.27],
	["C", -0.34, 0.03, -0.32, -0.25, -0.15, -0.25],
	["C", -0.06, -0.25, -0.01, -0.19, 0, -0.13],
	["C", 0.01, -0.19, 0.06, -0.25, 0.15, -0.25],
	["C", 0.32, -0.25, 0.34, 0.03, 0, 0.27],
	["Z"],
];

/** Drawn here, since the typewriter font has only what's on a keyboard. */
const DRAWN: Record<string, TPath> = {
	"·": [["O", 0, 0, 0.07]],
	"•": [["O", 0, 0, 0.14]],
	"●": [["O", 0, 0, 0.22]],
	"⬤": [["O", 0, 0, 0.3]],
	"░": shadeOf((column, row) => row % 2 === 0 && (column + row) % 4 === 0),
	"▒": shadeOf((column, row) => (column + row) % 2 === 0),
	"▓": shadeOf((column, row) => row % 2 === 0 || (column + row) % 2 === 0),
	...Object.fromEntries(
		[..."▁▂▃▄▅▆▇█"].map((one, i) => [one, boxOf(-HALF, TALL - (i + 1) / 8, HALF, TALL)]),
	),
	"╱": polygonPath([
		[HALF - 0.05, -TALL],
		[HALF + 0.05, -TALL],
		[0.05 - HALF, TALL],
		[-0.05 - HALF, TALL],
	]),
	"╲": polygonPath([
		[-HALF - 0.05, -TALL],
		[0.05 - HALF, -TALL],
		[HALF + 0.05, TALL],
		[HALF - 0.05, TALL],
	]),
	"─": boxOf(-HALF, -0.045, HALF, 0.045),
	"│": boxOf(-0.045, -TALL, 0.045, TALL),
	"→": arrowOf(0),
	"↓": arrowOf(Math.PI / 2),
	"←": arrowOf(Math.PI),
	"↑": arrowOf(-Math.PI / 2),
	"✦": starOf(4, 0.3, 0.09),
	"★": starOf(5, 0.31, 0.135),
	"♥": HEART,
	"♦": polygonPath([
		[0, -0.33],
		[0.24, 0],
		[0, 0.33],
		[-0.24, 0],
	]),
	"♠": [
		["M", 0, -0.32],
		["C", 0.1, -0.16, 0.29, -0.07, 0.29, 0.08],
		["C", 0.29, 0.22, 0.1, 0.22, 0.045, 0.12],
		["L", 0.1, 0.32],
		["L", -0.1, 0.32],
		["L", -0.045, 0.12],
		["C", -0.1, 0.22, -0.29, 0.22, -0.29, 0.08],
		["C", -0.29, -0.07, -0.1, -0.16, 0, -0.32],
		["Z"],
	],
	"♣": [
		["O", 0, -0.18, 0.135],
		["O", -0.15, 0.05, 0.135],
		["O", 0.15, 0.05, 0.135],
		...polygonPath([
			[-0.03, -0.1],
			[0.03, -0.1],
			[0.1, 0.32],
			[-0.1, 0.32],
		]),
	],
};

/** What stands for a character there's no outline of: an empty box, as a font has it. */
const MISSING: TPath = [
	...boxOf(-0.2, -0.36, 0.2, 0.36),
	...polygonPath([
		[-0.14, -0.3],
		[-0.14, 0.3],
		[0.14, 0.3],
		[0.14, -0.3],
	]),
];

const read = new Map<string, TPath>();

/** Bold characters are told from the others by this in front of them. */
const BOLD = "b";

/** Whether there's an outline of a character: everything on a keyboard, and what's drawn here. */
export const hasOutline = (character: string) =>
	Object.hasOwn(DRAWN, character) || Object.hasOwn(CHARACTER_OUTLINES.regular, character);

/** The faces letters are set in besides the typewriter's, each told by a letter of its own. */
export type TLetterFace = keyof typeof LETTER_OUTLINES;

const FACES: Record<string, TLetterFace> = { p: "plain", s: "serif", i: "italic" };

/** The name of a character's outline among a drawing's marks (`TMarkOutline`). */
export const characterMark = (character: string, isBold = false, face?: TLetterFace) =>
	`char ${face && Object.hasOwn(LETTER_OUTLINES[face], character) ? face[0] : isBold ? BOLD : "r"}${character}` as const;

/** How wide a letter is set, for every px it's tall: the typewriter's are all alike. */
export const letterWidth = (character: string, face?: TLetterFace) =>
	character === " "
		? face
			? 0.26
			: CHARACTER_WIDTH
		: face && Object.hasOwn(LETTER_OUTLINES[face], character)
			? LETTER_OUTLINES[face][character].wide / BAKED_EM
			: CHARACTER_WIDTH;

/** A character's outline round the middle of its cell, 1 tall, by the name of its mark. */
export const characterPath = (mark: string): TPath => {
	const known = read.get(mark);

	if (known) {
		return known;
	}

	const [weight, character] = [mark[5], mark.slice(6)];
	const baked = CHARACTER_OUTLINES[weight === BOLD ? "bold" : "regular"];
	const face = FACES[weight];
	const path = face
		? pathOf(LETTER_OUTLINES[face][character].d)
		: Object.hasOwn(DRAWN, character)
			? DRAWN[character]
			: Object.hasOwn(baked, character)
				? pathOf(baked[character].d)
				: MISSING;
	read.set(mark, path);

	return path;
};
