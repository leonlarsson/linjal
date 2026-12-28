import { type IBounds, mod } from "#/lib/math";

import { CHARACTER_WIDTH } from "../text/characters";

import { type ASCII_SETS } from "./finishSchema";

/**
 * What a page typed in characters is made with, whether it's a scene (`doc/patterns/ascii/ascii.ts`) or a
 * picture made over in them (`doc/finishes/finishAscii.ts`): the sets, their cells and what each place throws.
 */

type TCharacterSet = (typeof ASCII_SETS)[number];

/** How a page is set: its characters and how far apart they are. */
interface ISetting {
	characters: TCharacterSet;
	letterSpacing: number;
	lineSpacing: number;
}

/** Never more than this many places: smaller characters come out larger instead. */
const MOST_PLACES = 26000;

/** Each set from least ink to most. Blank isn't in them: a place that's dark enough is left empty. */
export const CHARACTER_SETS: Record<TCharacterSet, string[]> = {
	classic: [".", ":", "-", "=", "+", "*", "o", "x", "#", "%", "@"],
	code: [".", ";", "/", "<", "{", "$", "&", "#", "@"],
	dots: ["·", "•", "●", "⬤"],
	blocks: ["░", "▒", "▓", "█"],
	binary: ["1", "0"],
	numbers: ["1", "7", "4", "2", "3", "5", "6", "9", "0", "8"],
	letters: ["i", "l", "r", "c", "v", "n", "a", "k", "S", "G", "R", "N", "W"],
	slashes: ["·", "-", "/", "╱", "x", "X", "▒"],
	brackets: ["'", "(", ")", "[", "]", "{", "}", "8"],
	arrows: ["·", "-", "→", "↓", "←", "↑"],
	cards: ["·", "♦", "♣", "♥", "♠"],
	stars: ["·", "+", "*", "✦", "★"],
};

/** The sets by name, for what they're picked by. */
export const CHARACTER_SET_NAMES: { value: TCharacterSet; label: string }[] = [
	{ value: "classic", label: "Classic" },
	{ value: "code", label: "Code" },
	{ value: "dots", label: "Dots" },
	{ value: "blocks", label: "Blocks" },
	{ value: "binary", label: "Binary" },
	{ value: "numbers", label: "Numbers" },
	{ value: "letters", label: "Letters" },
	{ value: "slashes", label: "Slashes" },
	{ value: "brackets", label: "Brackets" },
	{ value: "arrows", label: "Arrows" },
	{ value: "cards", label: "Card suits" },
	{ value: "stars", label: "Stars" },
];

/** The four ways an edge can lie, as characters. */
export const LEANS = ["|", "/", "-", "\\"];

/** Which of them lies along an edge, which is across the way it gets brighter. */
export const leanOf = (gx: number, gy: number) =>
	(Math.round((Math.atan2(gy, gx) / Math.PI) * 4 + 8) % 4) as 0 | 1 | 2 | 3;

/** How wide and tall a character's cell is, for a character 1 tall. Blocks have to touch. */
export const characterCell = ({ characters, letterSpacing, lineSpacing }: ISetting) => [
	CHARACTER_WIDTH * letterSpacing,
	lineSpacing * (characters === "blocks" ? 1 : 0.95),
];

/** The smallest a character gets in a box. */
export const finestTyped = (box: IBounds, setting: ISetting) => {
	const [wide, tall] = characterCell(setting);

	return Math.sqrt(((box.maxX - box.minX) * (box.maxY - box.minY)) / (MOST_PLACES * wide * tall));
};

/** Each place throws for itself, so a setting turned changes no other's throw. */
export const throwsAt = (column: number, row: number, seed: number) => {
	let h = Math.imul(column * 7919 + row * 104729 + seed * 31 + 1, 2654435761) >>> 0;

	return () => {
		h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
		h = (h ^ (h >>> 13)) >>> 0;

		return h / 4294967296;
	};
};

/**
 * Which character a place would take, from 0 to 1, at one of `beats` a turn. They change at a pace
 * of their own: every few beats, each at another one.
 */
export const restlessAt = (picked: number, often: number, beat: number, beats: number) => {
	const every = 2 + Math.floor(often * 5);
	const turnsOver =
		beats > 0 ? Math.floor(mod(beat + Math.floor(picked * every), beats) / every) : 0;

	return beat === 0 ? picked : mod(picked + turnsOver * 0.618034, 1);
};
