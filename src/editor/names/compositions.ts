import type { TCurve } from "#/doc/bezier";
import { DEFAULT_PATTERN } from "#/doc/patterns";
import type { IBounds, TVec } from "#/lib/math";

import { olderToNow } from "../patternLink";
import type { TPatternSettings } from "../patterns";

import type { INamePattern, INameText, INameTrack, INameWords, TNameLayer } from "./doc";
import { fitLetters, type INameFont, setLetters, setOnCircle } from "./letters";
import type { INameTones } from "./palettes";
import { cookPattern, evenly, NAME_LOOP, NAMES_AS_OF, pickOf, type TRecipeId } from "./recipes";

/** What a picture is composed from. */
export interface IComposing {
	/** The word as it's drawn. */
	word: string;
	font: INameFont;
	width: number;
	height: number;
	tones: INameTones;
	recipe: TRecipeId;
	seed: number;
	/** Random numbers for one part of the picture, the same ones each time, whatever the others take. */
	throwsFor: (part: string) => () => number;
}

export interface IComposed {
	layers: TNameLayer[];
	/** Where the word is, which is always to be seen; null when it's everywhere. */
	wordBox: IBounds | null;
	/** The moments the word reads best at, where it doesn't read as well at any. */
	clearest?: number[];
}

const middleOf = ({ width, height }: IComposing): TVec => [width / 2, height / 2];

/** The picture's short side as a share of 1080, which lengths are given for. */
const unitOf = ({ width, height }: IComposing) => Math.min(width, height) / 1080;

const patternLayer = (
	composing: IComposing,
	name: string,
	colors: string[],
	inside: INamePattern["inside"] = null,
	goesBack = false,
): INamePattern => {
	const { width, height, recipe, seed, throwsFor } = composing;
	return {
		kind: "pattern",
		name,
		inside,
		...cookPattern(
			recipe,
			{ width, height, unit: unitOf(composing), random: throwsFor("pattern") },
			{ colors, seed, goesBack },
		),
	};
};

const words = (letters: INameText, name: string, rest: Partial<INameWords>): INameWords => ({
	kind: "text",
	name,
	letters,
	color: null,
	line: null,
	motion: [],
	groupName: null,
	...rest,
});

/** The word as large as it goes with room round it, stretched up where the picture is tall. */
const largeLetters = (composing: IComposing, widthShare: number) => {
	const { font, word, width, height } = composing;
	const isTall = height > width * 1.4;
	const isNarrow = font.id === "anton";
	// A letter or two would come out small beside a longer word, so they're let grow higher.
	const extra = Math.max(3 - [...word].length, 0);
	const heightShare = isTall ? 0.29 + 0.09 * extra : 0.56 + 0.06 * extra;
	return fitLetters(
		font,
		word,
		middleOf(composing),
		{ width: width * widthShare, height: height * heightShare },
		{
			letterSpacing: isNarrow ? 0.025 : 0,
			mostStretch: isNarrow ? (isTall ? 2.8 : 1.5) : isTall ? 1.7 : 1.3,
		},
	);
};

type TLargeLetters = ReturnType<typeof largeLetters>;

const boxOf = ({ ink, at, scale }: TLargeLetters): IBounds => {
	const [x, y] = [((ink.maxX - ink.minX) * scale[0]) / 2, ((ink.maxY - ink.minY) * scale[1]) / 2];
	return { minX: at[0] - x, minY: at[1] - y, maxX: at[0] + x, maxY: at[1] + y };
};

/** One pattern across the picture: in quiet tones, and in loud ones where the letters are. */
export const composeFilled = (composing: IComposing): IComposed => {
	const letters = largeLetters(composing, 0.84);
	return {
		layers: [
			patternLayer(composing, "Behind", composing.tones.quiet, null, true),
			patternLayer(composing, "In the letters", composing.tones.loud, { letters, motion: [] }),
		],
		wordBox: boxOf(letters),
	};
};

/**
 * How many times as large bands are drawn as they're set, at most: a line is at most 200 wide in
 * its shape's own space, and these reach across the picture. A text is set at least 1 large.
 */
const BAND_SCALE = 40;

/** Letters to draw bands round, and how many times as large those are drawn as they're set. */
interface IBandLetters {
	letters: INameText;
	scale: number;
}

const forBands = (font: INameFont, { text, at, scale }: INameText): IBandLetters => {
	const larger = Math.min(BAND_SCALE, text.size);
	return {
		letters: setLetters(font, text.content, at, {
			size: text.size / larger,
			letterSpacing: text.letterSpacing,
			lineHeight: text.lineHeight,
			scale: [scale[0] * larger, scale[1] * larger],
		}),
		scale: larger,
	};
};

/** The width of a line that reaches so far out from letters set for bands. */
const lineReaching = ({ scale }: IBandLetters, reach: number) => (Math.max(reach, 0) * 2) / scale;

/**
 * A band round the letters, whose reach is asked for at each share of the loop. `isNear`: one of
 * those seen in the middle of the letters' small loops, where none nearer covers it.
 */
const bandLayer = (
	set: IBandLetters,
	{ name, color, isNear }: { name: string; color: string; isNear: boolean },
	reachAt: (share: number) => number,
	steps: number,
): INameWords =>
	words(set.letters, name, {
		line: { color, width: lineReaching(set, reachAt(0)), coversLoops: isNear },
		motion: [
			{
				property: "stroke.width",
				keys: Array.from({ length: steps + 1 }, (_, step) => ({
					time: (NAME_LOOP * step) / steps,
					value: lineReaching(set, reachAt(step / steps)),
					ease: "linear" as const,
				})),
			},
		],
		groupName: "Bands",
	});

/** How many bands it takes, from the letters out, for one to cover their loops to the middle. */
const NEAR_BANDS = 4;

/** Bands of color that run out from the letters' own outline over the whole picture. */
export const composeEcho = (composing: IComposing): IComposed => {
	const { width, tones, font, word, throwsFor } = composing;
	const letters = largeLetters(composing, 0.7);
	const random = throwsFor("bands");
	const step = (38 + random() * 24) * unitOf(composing);
	const [a, b, c] = tones.loud;
	const [x, , z] = tones.quiet;
	const ramp = pickOf(random, [
		[x, a, x, b, x, c],
		[x, a, b, c, b, a],
		[x, z, a, x, z, b],
		[x, b, x, a, x, c],
	]);
	const box = boxOf(letters);
	const far = Math.hypot(width / 2, box.minY);
	const count = Math.ceil(far / step) + ramp.length;
	const set = forBands(font, letters);
	const bands = Array.from({ length: count }, (_, index) => {
		// From the farthest in, each over the one before. By the end of the loop each is where the
		// one a whole ramp of colors further out was as it began, so it never seems to start over.
		const place = count - index;
		return bandLayer(
			set,
			{
				name: `Band ${place}`,
				color: ramp[(place - 1) % ramp.length],
				// The first out are a ramp's worth, and then those until one is wider than any loop.
				isNear: place <= ramp.length + NEAR_BANDS,
			},
			(share) => (place - ramp.length * (1 - share)) * step,
			ramp.length,
		);
	});
	// Whatever color comes out from under them, what the letters lie on is the quiet one.
	const collar = words(set.letters, "Collar", {
		line: { color: x, width: lineReaching(set, step * 0.42), coversLoops: true },
		groupName: "Bands",
	});
	// Each time a band is out whole, another is about to follow it: the word has the most room
	// round it when the one that's out is as quiet as the collar.
	const clearest = ramp.flatMap((_, passed) =>
		tones.quiet.includes(ramp[(ramp.length - passed) % ramp.length])
			? [(NAME_LOOP * passed) / ramp.length]
			: [],
	);
	return { layers: [...bands, collar, words(letters, word, { color: c })], wordBox: box, clearest };
};

/** A pattern all round, held off the letters by bands that follow their outline. */
const composeHeld = (composing: IComposing, isLoud: boolean): IComposed => {
	const { tones, font, word, throwsFor } = composing;
	const letters = largeLetters(composing, 0.72);
	const step = (20 + throwsFor("bands")() * 16) * unitOf(composing);
	const [a, b, c] = tones.loud;
	const [x] = tones.quiet;
	const colors = isLoud ? [x, b, x, c, x] : [x, a, x, c, x];
	const set = forBands(font, letters);
	const bands = colors.map((color, index) =>
		bandLayer(
			set,
			{ name: `Band ${index + 1}`, color, isNear: true },
			// They swell one after another, as a ripple does.
			(share) => (index + 1.2 + 0.32 * Math.sin(Math.PI * 2 * share - index * 0.9)) * step,
			16,
		),
	);
	return {
		layers: [
			patternLayer(composing, "Around", isLoud ? tones.loud : tones.quiet),
			...bands.reverse(),
			words(letters, word, { color: c }),
		],
		wordBox: boxOf(letters),
	};
};

export const composeLoud = (composing: IComposing) => composeHeld(composing, true);

export const composeQuiet = (composing: IComposing) => composeHeld(composing, false);

/** How rows of the word go across the whole picture at an angle. */
const rowsAcross = (composing: IComposing, rotation: number, lineShare: number) => {
	const { font, word, width, height, throwsFor } = composing;
	const at = middleOf(composing);
	const letterSpacing = 0.02;
	// Smaller for a long word, so it's still read whole.
	const least = (150 + throwsFor("rows")() * 110) * unitOf(composing);
	const size = least * Math.min(1, 9 / Math.max(word.length, 1)) ** 0.35;
	const widthOf = (content: string) => {
		const { ink } = setLetters(font, content, at, { size, letterSpacing });
		return ink.maxX - ink.minX;
	};
	const { ink } = setLetters(font, word, at, { size, letterSpacing });
	const turn = (Math.abs(rotation) * Math.PI) / 180;
	const [across, down] = [
		width * Math.cos(turn) + height * Math.sin(turn),
		height * Math.cos(turn) + width * Math.sin(turn),
	];
	const period = widthOf(`${word} ${word}`) - widthOf(word);
	// Never closer than rows of small letters are: a dash alone would be in thousands of them.
	const step = Math.max(ink.maxY - ink.minY, size * 0.6) * lineShare;
	return {
		size,
		letterSpacing,
		/** From one word to the next, and from one row to the next. */
		period,
		step,
		rowCount: Math.ceil(down / step) + 1,
		/** Enough to go on covering the picture while they move by a word either way. */
		wordCount: Math.ceil(across / period) + 2,
	};
};

/** Letters moved by so much along the way they lie, over the loop. */
const movedAlong = ({ at, middle, rotation }: INameText, by: number): INameTrack[] => {
	const turn = (rotation * Math.PI) / 180;
	const [x, y] = [at[0] - middle[0], at[1] - middle[1]];
	return [
		evenly("transform.x", x, x + Math.cos(turn) * by),
		evenly("transform.y", y, y + Math.sin(turn) * by),
	];
};

const repeated = (word: string, count: number) => Array(count).fill(word).join(" ");

/** Rows of the word from edge to edge, one loud pattern showing through them all. */
export const composeRows = (composing: IComposing): IComposed => {
	const { font, word, tones, throwsFor } = composing;
	const rotation = pickOf(throwsFor("angle"), [0, -18, -30, 12]);
	const { size, letterSpacing, period, step, rowCount, wordCount } = rowsAcross(
		composing,
		rotation,
		1.13,
	);
	const content = Array.from({ length: rowCount }, (_, row) =>
		repeated(word, wordCount - (row % 2)),
	).join("\n");
	const letters = setLetters(font, content, middleOf(composing), {
		size,
		letterSpacing,
		lineHeight: step / size,
		rotation,
	});
	const inside = { letters, motion: movedAlong(letters, period) };
	return { layers: [patternLayer(composing, "In the letters", tones.loud, inside)], wordBox: null };
};

const plainPattern = (
	name: string,
	settings: Partial<TPatternSettings> & Pick<TPatternSettings, "kind">,
	box: IBounds,
): INamePattern => ({
	kind: "pattern",
	name,
	settings: olderToNow(NAMES_AS_OF, {
		...DEFAULT_PATTERN,
		stray: 0,
		...settings,
	}) as TPatternSettings,
	box,
	motion: [],
	groupMotion: [],
	inside: null,
});

/** Stripes that each carry a row of the word, loud on quiet and quiet on loud, every other going back. */
export const composeRibbons = (composing: IComposing): IComposed => {
	const { font, word, tones, throwsFor, width, height } = composing;
	const rotation = pickOf(throwsFor("angle"), [0, -12, -20, 15]);
	const { size, letterSpacing, period, step, rowCount, wordCount } = rowsAcross(
		composing,
		rotation,
		1.34,
	);
	const [x] = tones.quiet;
	const [a, b, c] = tones.loud;
	const grounds = [x, a, x, b, x, c];
	const inks = [b, x, c, x, a, x];
	const turn = (rotation * Math.PI) / 180;
	const lean = Math.abs(Math.sin(turn)) + Math.abs(Math.cos(turn));
	const [middleX, middleY] = middleOf(composing);
	// Stripes are laid from a box's corner on, so in a square box exactly as many rows from corner
	// to corner, each stripe lies under its row.
	const count = Math.max(rowCount, Math.ceil((Math.max(width, height) * lean) / step)) + 2;
	const side = (count * step) / lean / 2;
	const stripes = plainPattern(
		"Stripes",
		{ kind: "stripes", size: step, angle: rotation, coloring: "tiled", colors: grounds },
		{
			minX: middleX - side,
			minY: middleY - side,
			maxX: middleX + side,
			maxY: middleY + side,
		},
	);
	const content = repeated(word, wordCount);
	const rows = Array.from({ length: count }, (_, row) => {
		const down = (row - (count - 1) / 2) * step;
		const at: TVec = [middleX - Math.sin(turn) * down, middleY + Math.cos(turn) * down];
		const letters = setLetters(font, content, at, { size, letterSpacing, rotation });
		return words(letters, `${word} ${row + 1}`, {
			color: inks[row % inks.length],
			motion: movedAlong(letters, row % 2 === 0 ? period : -period),
			groupName: "Rows",
		});
	});
	return { layers: [stripes, ...rows], wordBox: null };
};

/** How far a quarter circle's handles are from its ends, for a radius of 1. */
const ROUND = 0.5522847498;

const circleOf = (radius: number): TCurve[] => {
	const r = radius;
	const k = radius * ROUND;
	const [left, top, right, bottom]: TVec[] = [
		[-r, 0],
		[0, -r],
		[r, 0],
		[0, r],
	];
	return [
		[left, [-r, -k], [-k, -r], top],
		[top, [k, -r], [r, -k], right],
		[right, [r, k], [k, r], bottom],
		[bottom, [-k, r], [-r, k], left],
	];
};

const BETWEEN_WORDS = " • ";

/** Rings of the word round one middle, every other going back. */
export const composeRings = (composing: IComposing): IComposed => {
	const { font, word, tones, width, height, throwsFor } = composing;
	const at = middleOf(composing);
	const unit = unitOf(composing);
	const random = throwsFor("rings");
	const step = (130 + random() * 70) * unit * Math.min(1, 9 / Math.max(word.length, 1)) ** 0.5;
	const { ink } = setLetters(font, word, at, { size: 100 });
	const { ink: capital } = setLetters(font, "H", at, { size: 100 });
	// Accents reach towards the next ring, so letters with them are set a little smaller.
	const taller = (ink.maxY - ink.minY) / (capital.maxY - capital.minY);
	const size = (step * 0.86) / Math.max(taller / 1.15, 1);
	const widthOf = (content: string) => {
		const { ink } = setLetters(font, content, at, { size });
		return ink.maxX - ink.minX;
	};
	const period = widthOf(word + BETWEEN_WORDS + word) - widthOf(word);
	// The middle is as large as the first ring the word goes round.
	const first = Math.max(Math.ceil(period / (Math.PI * 2 * step) + 0.86), 2);
	const count = Math.ceil(Math.hypot(width, height) / 2 / step) + 1;
	const reach = (count * step) / Math.SQRT2;
	const [x, , z] = tones.quiet;
	const rings = plainPattern(
		"Rings",
		{
			kind: "rings",
			count,
			markShape: "circle",
			center: [0.5, 0.5],
			// From the outermost in; what's inside the first ring of words is one round.
			colors: Array.from({ length: count }, (_, index) => {
				const ring = Math.max(count - index, first - 1);
				return ring % 2 === 0 ? x : z;
			}),
		},
		{ minX: at[0] - reach, minY: at[1] - reach, maxX: at[0] + reach, maxY: at[1] + reach },
	);
	const sinks = (((capital.maxY - capital.minY) / 100) * size) / 2;
	const rows = Array.from({ length: Math.max(count - first + 1, 0) }, (_, index) => {
		const ring = index + first;
		const radius = step * (ring - 0.5) - sinks;
		const length = Math.PI * 2 * radius;
		const wordCount = Math.max(Math.floor(length / period), 1);
		const letterSpacing = (length / wordCount - period) / size / [...word, ...BETWEEN_WORDS].length;
		const rotation = Math.floor(random() * 360);
		const letters = setOnCircle(font, (word + BETWEEN_WORDS).repeat(wordCount), at, {
			size,
			letterSpacing,
			curves: circleOf(radius),
			rotation,
		});
		const turn = (ring % 2 === 0 ? 360 : -360) / wordCount;
		return words(letters, `${word} ${index + 1}`, {
			color: tones.loud[ring % tones.loud.length],
			motion: [evenly("transform.rotation", rotation, rotation + turn)],
			groupName: "Rows",
		});
	});
	return { layers: [rings, ...rows], wordBox: null };
};

/** A word whose letters no font here has: its pattern, by itself. */
export const composeAlone = (composing: Omit<IComposing, "font" | "word">): IComposed => ({
	layers: [patternLayer({ ...composing, word: "" } as IComposing, "Pattern", composing.tones.loud)],
	wordBox: null,
});
