import { contrastOf, lightnessOf, mixColors, shade } from "#/lib/color";
import { boundsOf, centerOf, clamp, degToRad, type IBounds, mod, TAU, type TVec } from "#/lib/math";

import type { TCurve } from "./bezier";
import { makeGroup, newShape, rectShape } from "./makers";
import type { IPatternMade, TPatternOptions } from "./patternParts";
import { type IWrap, waysToShown } from "./patternWrap";
import {
	type TEdge,
	TextSchema,
	type TFontId,
	type TGroup,
	type TPatternWord,
	type TPoint,
	type TShape,
	type TText,
	type TWordOutline,
} from "./schema";
import {
	filledShapeFromPathData,
	type ISubpath,
	networkOfSubpaths,
	parsePathData,
} from "./svgPath";

/**
 * Words on a pattern: in its letters the pattern, behind them the same one in quiet tones (or a
 * color, or another pattern), and round them outlines. It's all shares of the pattern's box, so a
 * word fits a phone and a banner alike, and what's drawn is real text and the pattern's own groups,
 * so both stay live in the editor.
 */

/** A text's letters as a font sets them. */
export interface IWordLetters {
	/** The font they're set in: another than asked for where that one hasn't all of them. */
	fontId: TFontId;
	/** Each letter's outline as path data, none touching another. */
	outlines: string[];
	/** On a line: the run's width and where each letter stands in it (`onPath.letters`). */
	run?: { width: number; letters: [number, number][] };
	/** Characters no font here has. */
	missing: string[];
}

/** Sets a text in its font; null while the font isn't read. */
export type TLetterSetter = (text: TText) => IWordLetters | null;

/** Fonts aren't the document's business: whoever has them says how letters are set. */
const letterSetter = { set: (() => null) as TLetterSetter };

export const setLetterSetter = (set: TLetterSetter) => {
	letterSetter.set = set;
	drawnTexts.clear();
};

/** Letters as a shape holds them, and the box round what they draw. */
interface IDrawnText {
	fontId: TFontId;
	points: TPoint[];
	edges: TEdge[];
	surfaces: TShape["surfaces"];
	run?: IWordLetters["run"];
	missing: string[];
	ink: IBounds;
	outlines: string[];
}

/** Texts lately drawn, by how they're set: a loop's frames set the same words over and over. */
const drawnTexts = new Map<string, IDrawnText>();
const MOST_DRAWN = 240;

/** The box round what letters draw, which their font's own box is taller than. */
const inkOf = (outlines: string[]): IBounds =>
	boundsOf(
		outlines
			.flatMap(parsePathData)
			.flatMap((subpath): TVec[] => [
				subpath.start,
				...subpath.pieces.flatMap((piece) => [
					piece.to,
					piece.c1 ?? piece.to,
					piece.c2 ?? piece.to,
				]),
			]),
	);

/** The size words are set at to be measured and kept: they're drawn as many times as large as asked. */
const SET_AT = 100;

type TSetting = Pick<TPatternWord, "fontId" | "letterSpacing" | "align"> & {
	lineHeight: number;
	onPath?: TText["onPath"];
};

const textOf = (content: string, setting: TSetting, size: number): TText =>
	TextSchema.parse({
		content,
		fontId: setting.fontId,
		size: clamp(size, 1, 4000),
		letterSpacing: clamp(setting.letterSpacing, -1, 4),
		lineHeight: clamp(setting.lineHeight, 0.1, 10),
		align: setting.align,
		onPath: setting.onPath ?? null,
	});

/** The letters of a text drawn, or null while its font isn't read. */
const drawText = (text: TText): IDrawnText | null => {
	const key = JSON.stringify([
		text.content,
		text.fontId,
		text.size,
		text.letterSpacing,
		text.lineHeight,
		text.align,
		text.onPath?.curves,
	]);
	const known = drawnTexts.get(key);
	if (known) {
		return known;
	}
	const set = letterSetter.set(text);
	if (!set) {
		return null;
	}
	// Each letter is read by itself: they don't touch, and which parts of hundreds of letters lie
	// inside which takes seconds to find all at once.
	const parts = set.outlines.flatMap(
		(outline) => filledShapeFromPathData(outline, "", { kind: "solid", color: "#000000" }) ?? [],
	);
	const drawn: IDrawnText = {
		...set,
		points: parts.flatMap((part) => part.points),
		edges: parts.flatMap((part) => part.edges),
		surfaces: Object.assign({}, ...parts.map((part) => part.surfaces)),
		ink: inkOf(set.outlines),
	};
	if (drawnTexts.size >= MOST_DRAWN) {
		drawnTexts.delete(drawnTexts.keys().next().value as string);
	}
	drawnTexts.set(key, drawn);
	return drawn;
};

const scaledVec = ([x, y]: TVec, by: TVec): TVec => [x * by[0], y * by[1]];

/** Letters drawn so many times as large as they were set, each way. */
const scaledLetters = (
	{ points, edges }: Pick<IDrawnText, "points" | "edges">,
	by: TVec,
): Pick<TShape, "points" | "edges"> => ({
	points: points.map((point) => ({ ...point, x: point.x * by[0], y: point.y * by[1] })),
	edges: edges.map((edge) => ({
		...edge,
		handleA: edge.handleA && scaledVec(edge.handleA, by),
		handleB: edge.handleB && scaledVec(edge.handleB, by),
	})),
});

/** A word as it's drawn. Greek capitals go without the accents its small letters have. */
export const capitalsOf = (text: string) =>
	text
		.toUpperCase()
		.normalize("NFD")
		.replace(/(\p{Script=Greek})\u0301/gu, "$1")
		.normalize("NFC");

/** What goes with a letter without being one: joiners and the signs that pick how an emoji looks. */
const UNSEEN = /[\p{Cf}\p{Variation_Selector}]/gu;

/** What of a word is drawn: its lines, without spaces to spare. */
export const drawnTextOf = ({ text, isCapitals }: Pick<TPatternWord, "text" | "isCapitals">) =>
	(isCapitals ? capitalsOf(text) : text)
		.normalize("NFC")
		.replace(UNSEEN, "")
		.split("\n")
		.map((line) => line.replace(/\s+/g, " ").trim())
		.join("\n")
		.replace(/^\n+|\n+$/g, "");

/** Whether a word goes over and over, so there's something for its Shift to move. */
export const goesOn = (word: TPatternWord) => word.layout !== "once" || word.outlinesRepeat;

export const hasWords = ({ words }: Pick<TPatternOptions, "words">) =>
	words.some((word) => drawnTextOf(word) !== "");

/** Words put on so many lines, each as near as long as the others as their order lets them be. */
const brokenInto = (words: string[], count: number): string[] => {
	const share = words.join(" ").length / count;
	const lines: string[][] = [];
	let length = 0;
	for (const word of words) {
		// The line this word's middle is on, had the words been cut into even lengths.
		const at = Math.min(Math.floor((length + word.length / 2) / share), count - 1);
		lines[at] = [...(lines[at] ?? []), word];
		length += word.length + 1;
	}
	return lines.flatMap((line) => (line ? [line.join(" ")] : []));
};

/**
 * How far apart lines are set so that no letter touches one in another line, as a multiple of
 * their size: an accent under a letter would take a piece out of both.
 */
const leastLineHeight = (content: string, setting: TSetting) => {
	const drawn = drawText(textOf(content.replaceAll("\n", " "), setting, SET_AT));
	return drawn ? (drawn.ink.maxY - drawn.ink.minY) / SET_AT + 0.1 : 1.15;
};

/** A text on the page: what's set, how many times as large it's drawn, and where. */
interface IPlacedText {
	text: TText;
	drawn: IDrawnText;
	/** Its middle on the page, and how many times as tall as it's set it's drawn. */
	at: TVec;
	stretch: number;
	rotation: number;
}

/** The most a word's height takes of its box, as a share: more where it's a letter or two. */
const heightShareOf = (letterCount: number, isTall: boolean) => {
	const extra = Math.max(3 - letterCount, 0);
	return isTall ? 0.36 + 0.1 * extra : 0.68 + 0.07 * extra;
};

/** The most a font's em box is taller than a room: capitals fill it well before. */
const TALLEST_EM = 1.5;

const sizeOfBox = ({ minX, minY, maxX, maxY }: IBounds): TVec => [maxX - minX, maxY - minY];

const placeOf = ({ x, y }: Pick<TPatternWord, "x" | "y">, box: IBounds): TVec => [
	box.minX + (box.maxX - box.minX) * x,
	box.minY + (box.maxY - box.minY) * y,
];

/**
 * A word as large as its size says: its longest line across that share of the box, or as high as
 * looks well. Without line breaks of its own it's broken where that makes the letters largest, and
 * where there's still room it's stretched as many times as tall as it may be.
 */
const setOnce = (word: TPatternWord, box: IBounds): IPlacedText | null => {
	const [width, height] = sizeOfBox(box);
	const typed = drawnTextOf(word);
	const setting = { fontId: word.fontId, letterSpacing: word.letterSpacing, align: word.align };
	const lineHeight =
		leastLineHeight(typed, { ...setting, lineHeight: 1 }) * Math.max(word.lineSpacing, 0.1);
	const parts = typed.split(" ");
	const ways = typed.includes("\n")
		? [typed]
		: word.lineCount > 0
			? [brokenInto(parts, word.lineCount).join("\n")]
			: [...new Set(parts.map((_, index) => brokenInto(parts, index + 1).join("\n")))];
	const letterCount = [...typed.replace(/\s/g, "")].length;
	const room: TVec = [
		width * word.size,
		height * word.size * heightShareOf(letterCount, height > width * 1.4),
	];
	let best: { content: string; size: number; stretch: number; area: number } | null = null;
	for (const content of ways) {
		const drawn = drawText(textOf(content, { ...setting, lineHeight }, SET_AT));
		if (!drawn) {
			return null;
		}
		if (drawn.points.length === 0) {
			continue;
		}
		const [inkWidth, inkHeight] = sizeOfBox(drawn.ink);
		// A dot or a dash alone would be made as large as a word is.
		const size = Math.min(
			SET_AT * Math.min(room[0] / inkWidth, room[1] / inkHeight),
			room[1] * TALLEST_EM,
		);
		const stretch = Math.min(room[1] / ((inkHeight * size) / SET_AT), word.stretch);
		const area = size * size * stretch;
		if (!best || area > best.area * 1.02) {
			best = { content, size, stretch, area };
		}
	}
	if (!best) {
		return null;
	}
	const text = textOf(best.content, { ...setting, lineHeight }, Math.max(best.size, 1));
	const drawn = drawText({ ...text, size: SET_AT });
	return (
		drawn && {
			text: { ...text, fontId: drawn.fontId },
			drawn,
			at: placeOf(word, box),
			stretch: best.stretch,
			rotation: word.rotation,
		}
	);
};

/** Letters of words that go on all over the box are this share of its short side, at size 1. */
const REPEATED_SIZE = 0.21;

/** Longer words are repeated smaller, so they're still read whole. */
const repeatedSizeOf = ({ size }: TPatternWord, content: string, box: IBounds) =>
	Math.max(
		Math.min(...sizeOfBox(box)) *
			REPEATED_SIZE *
			size *
			Math.min(1, 9 / Math.max(content.length, 1)) ** 0.4,
		4,
	);

/** Words over and over never come in more letters than this: past it they're drawn larger. */
const MOST_LETTERS = 1500;

const widthOfText = (content: string, setting: TSetting) => {
	const drawn = drawText(textOf(content, setting, SET_AT));
	return drawn ? (drawn.ink.maxX - drawn.ink.minX) / SET_AT : 0;
};

/** One line of a word that's repeated: what's typed on several, on one. */
const inOneLine = (word: TPatternWord) => drawnTextOf(word).replaceAll("\n", " ");

/**
 * Rows of a word from edge to edge at its angle. One text for them all when a pattern goes through
 * their letters; with colors, one each, every other going back as they move.
 */
const setInRows = (word: TPatternWord, box: IBounds): IPlacedText[] => {
	const [width, height] = sizeOfBox(box);
	const content = inOneLine(word);
	const plain = {
		fontId: word.fontId,
		letterSpacing: word.letterSpacing,
		align: "center" as const,
		lineHeight: 1,
	};
	const one = drawText(textOf(content, plain, SET_AT));
	if (!one || one.points.length === 0) {
		return [];
	}
	const period = widthOfText(`${content} ${content}`, plain) - widthOfText(content, plain);
	// Never closer than rows of small letters are: a dash alone would be in thousands of them.
	const step = Math.max((one.ink.maxY - one.ink.minY) / SET_AT, 0.6) * 1.13 * word.lineSpacing;
	const turn = degToRad(word.rotation);
	const [cos, sin] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
	const across = width * cos + height * sin;
	const down = height * cos + width * sin;
	const least = Math.sqrt((across * down * content.length) / (period * step * MOST_LETTERS));
	const size = Math.max(repeatedSizeOf(word, content, box), least);
	// An odd number of them, so its place is the middle of the middle one's row. Enough to go on
	// covering the box while they move by a word either way, and wherever its place is.
	const [awayX, awayY] = [Math.abs(word.x - 0.5) * width, Math.abs(word.y - 0.5) * height];
	const rowCount = 2 * Math.ceil((down / 2 + awayX * sin + awayY * cos) / (step * size) + 0.5) + 1;
	const wordCount =
		2 * Math.ceil((across / 2 + awayX * cos + awayY * sin) / (period * size) + 1) + 1;
	const at = placeOf(word, box);
	const along = mod(word.shift, 1) * period * size;
	const placed = (row: string, down: number, moved: number): IPlacedText | null => {
		const drawn = drawText(textOf(row, { ...plain, lineHeight: step }, SET_AT));
		return (
			drawn && {
				text: { ...textOf(row, { ...plain, lineHeight: step }, size), fontId: drawn.fontId },
				drawn,
				at: [
					at[0] + Math.cos(turn) * moved - Math.sin(turn) * down,
					at[1] + Math.sin(turn) * moved + Math.cos(turn) * down,
				],
				stretch: 1,
				rotation: word.rotation,
			}
		);
	};
	const rowOf = (row: number) =>
		Array(wordCount - (row % 2))
			.fill(content)
			.join(" ");
	if (word.fill === "pattern") {
		const rows = Array.from({ length: rowCount }, (_, row) => rowOf(row)).join("\n");
		const whole = placed(rows, 0, along);
		return whole ? [whole] : [];
	}
	return Array.from({ length: rowCount }, (_, row) =>
		placed(rowOf(row), (row - (rowCount - 1) / 2) * step * size, row % 2 === 0 ? along : -along),
	).flatMap((row) => row ?? []);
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

/** Rings of a word round its place, every other going back as they turn. */
const setInRings = (word: TPatternWord, box: IBounds): IPlacedText[] => {
	const content = inOneLine(word);
	const plain = {
		fontId: word.fontId,
		letterSpacing: 0,
		align: "center" as const,
		lineHeight: 1,
	};
	const one = drawText(textOf(content, plain, SET_AT));
	const capital = drawText(textOf("H", plain, SET_AT));
	if (!one || !capital || one.points.length === 0) {
		return [];
	}
	const size = repeatedSizeOf(word, content, box);
	const capitalHeight = (capital.ink.maxY - capital.ink.minY) / SET_AT;
	// Accents reach towards the next ring, so rings of letters with them lie a little further apart.
	const taller = (one.ink.maxY - one.ink.minY) / SET_AT / capitalHeight;
	const step = (size / 0.86) * Math.max(taller / 1.15, 1) * word.lineSpacing;
	const period =
		(widthOfText(content + BETWEEN_WORDS + content, plain) - widthOfText(content, plain)) * size;
	const at = placeOf(word, box);
	const far = Math.max(
		...[box.minX, box.maxX].flatMap((x) =>
			[box.minY, box.maxY].map((y) => Math.hypot(x - at[0], y - at[1])),
		),
	);
	const sinks = (capitalHeight * size) / 2;
	// Rings as far apart as takes so many more words exactly, where that's near what looks well:
	// then no ring has to spread its letters to come round.
	const more = Math.max(Math.round((TAU * step) / period), 1);
	const evenStep = (more * period) / TAU;
	const isEven = evenStep > step * 0.92 && evenStep < step * 1.3;
	const apart = isEven ? evenStep : step;
	// The first ring goes round whole words exactly, so the middle is as large as they are.
	const first = (Math.max(Math.ceil((step * 1.5 - sinks) / (period / TAU)), 1) * period) / TAU;
	const count = Math.min(Math.ceil((far - first) / apart) + 1, 40);
	return Array.from({ length: Math.max(count, 0) }, (_, index) => {
		const radius = first + apart * index;
		const length = TAU * radius;
		const wordCount = Math.max(Math.floor(length / period + 0.001), 1);
		const letterSpacing =
			(length / wordCount - period) / size / [...content, ...BETWEEN_WORDS].length;
		const text = textOf(
			(content + BETWEEN_WORDS).repeat(wordCount),
			{
				...plain,
				letterSpacing: Math.min(letterSpacing, 4),
				onPath: {
					lineId: null,
					curves: circleOf(radius),
					isClosed: true,
					offset: 0,
					width: 0,
					letters: [],
				},
			},
			size,
		);
		const drawn = drawText(text);
		// Each starts a golden angle on from the one inside it, so no two words line up.
		const turned = (360 * mod(word.shift, 1) * (index % 2 === 0 ? 1 : -1)) / wordCount;
		return drawn
			? [
					{
						text: {
							...text,
							fontId: drawn.fontId,
							onPath: text.onPath && { ...text.onPath, ...drawn.run },
						},
						drawn,
						at,
						stretch: 1,
						rotation: ((word.rotation + index * 137.5 + turned + 180) % 360) - 180,
					},
				]
			: [];
	}).flat();
};

const placedTextsOf = (word: TPatternWord, box: IBounds): IPlacedText[] => {
	if (word.layout === "rows") {
		return setInRows(word, box);
	}
	if (word.layout === "rings") {
		return setInRings(word, box);
	}
	const once = setOnce(word, box);
	return once ? [once] : [];
};

/** How many times as large as it was set a placed text is drawn. One on a line was set as large as it is. */
const scaleOfText = ({ text }: Pick<IPlacedText, "text">) => (text.onPath ? 1 : text.size / SET_AT);

/** The middle of a placed text in its own space: what's put at its place, and turned about. */
const middleOfText = (placed: IPlacedText): TVec => {
	const scale = scaleOfText(placed);
	const [x, y] = placed.text.onPath ? [0, 0] : centerOf(placed.drawn.ink);
	return [x * scale, y * scale];
};

/** The box round a placed text on the page, as if it weren't turned. */
const boxOfText = (placed: IPlacedText): IBounds => {
	const scale = scaleOfText(placed);
	const [width, height] = sizeOfBox(placed.drawn.ink);
	const [x, y] = [(width * scale) / 2, (height * scale * placed.stretch) / 2];
	const [atX, atY] = placed.at;
	return { minX: atX - x, minY: atY - y, maxX: atX + x, maxY: atY + y };
};

/** Where a word is in a pattern's box, for a handle on it: its box as if it weren't turned. */
export const boxOfWord = (word: TPatternWord, box: IBounds): IBounds | null => {
	const [placed] = word.layout === "once" ? placedTextsOf(word, box) : [];
	return placed ? boxOfText(placed) : null;
};

/** A placed text and its copies on a tile that repeats, wherever one reaches into what's shown. */
const copiesOf = (placed: IPlacedText, reach: number, wrap: IWrap): IPlacedText[] => {
	const [width, height] = sizeOfBox(boxOfText(placed));
	const turn = degToRad(placed.rotation);
	const [cos, sin] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
	const [across, down] = [(width * cos + height * sin) / 2, (height * cos + width * sin) / 2];
	const [x, y] = placed.at;
	const bounds = { minX: x - across, minY: y - down, maxX: x + across, maxY: y + down };
	return waysToShown(wrap, bounds, reach).map(([dx, dy]) => ({
		...placed,
		at: [x + dx, y + dy],
	}));
};

/** The characters of a word no font here has, each once. */
export const missingLettersOf = (word: TPatternWord): string[] => [
	...new Set(drawText(textOf(inOneLine(word), { ...word, lineHeight: 1 }, SET_AT))?.missing ?? []),
];

// The colors ---------------------------------------------------------------------------------

/** What letters this large need to be read, by WCAG. */
export const LEAST_CONTRAST = 3;

const worstOf = (some: string[], others: string[]) =>
	Math.min(...some.flatMap((one) => others.map((other) => contrastOf(one, other))));

/** Every color some shade into one another by: themselves, and what's between two beside each other. */
const withMixes = (colors: string[]) =>
	colors.flatMap((color, index) => {
		const next = colors[(index + 1) % colors.length];
		return next === color
			? [color]
			: [color, ...[0.25, 0.5, 0.75].map((share) => mixColors(color, next, share))];
	});

/** The colors a pattern draws with these for its own: its kind may shade them. */
const shownBy = ({ kind, coloring, shadeStrength }: TPatternOptions, colors: string[]) => {
	if (coloring === "facets") {
		return [-0.5, -0.25, 0, 0.25, 0.5].map((amount) => shade(colors[0], amount));
	}
	const mixes = withMixes(colors);
	return kind === "cubes" && shadeStrength > 0
		? mixes.flatMap((color) => [
				color,
				shade(color, 0.2 * shadeStrength),
				shade(color, -0.2 * shadeStrength),
			])
		: mixes;
};

/** A little more than the least, so what the eye is given isn't on the edge of what it needs. */
const ENOUGH = LEAST_CONTRAST * 1.1;

/** One color as three that go together, all standing out from `from`, for a pattern to be drawn in. */
const variedFrom = (color: string, from: string): string[] => {
	const isLight = lightnessOf(color) > lightnessOf(from);
	const away = mixColors(color, isLight ? "#ffffff" : "#000000", 0.45);
	const back = [0.35, 0.25, 0.15]
		.map((share) => mixColors(color, from, share))
		.find((one) => contrastOf(one, from) >= ENOUGH);
	return [color, away, back ?? mixColors(color, away, 0.5)];
};

export interface IWordTones {
	/** What the words lie on. */
	ground: string;
	/** What the pattern in the letters is drawn in. */
	loud: string[];
	/** What the same pattern is drawn in behind them: near one another, so nothing there reads as a letter. */
	quiet: string[];
}

/**
 * The colors a pattern's words go by. As everywhere, its first is the background and the rest are
 * drawn on it: here they're in the letters. The ground is taken darker, or lighter, until
 * they stand out from it, as far as that helps.
 */
export const wordTonesOf = (options: TPatternOptions): IWordTones => {
	const { colors, wordGround } = options;
	const [first] = colors;
	const rest = colors.slice(1);
	const loud =
		rest.length > 1
			? rest
			: variedFrom(rest[0] ?? (lightnessOf(first) > 0.6 ? "#1a1a24" : "#f4f4f8"), first);
	const shown = shownBy(options, loud);
	let ground = wordGround.color ?? first;
	if (!wordGround.color && worstOf(shown, [first]) < ENOUGH) {
		const steps = ["#000000", "#ffffff"].flatMap((end) =>
			[0.2, 0.4, 0.6, 0.75, 0.88].map((share) => ({ share, color: mixColors(first, end, share) })),
		);
		const found = steps
			.filter(({ color }) => worstOf(shown, [color]) >= ENOUGH)
			.sort((one, other) => one.share - other.share)[0];
		ground = found?.color ?? first;
	}
	const tonesTo = (reach: number) => [
		ground,
		mixColors(ground, loud[0], reach / 2),
		mixColors(ground, loud[0], reach),
	];
	let reach = 0.4;
	const most = Math.min(ENOUGH, worstOf(shown, [ground]) * 0.92);
	while (worstOf(tonesTo(reach), shown) < most && reach > 0.03) {
		reach *= 0.85;
	}
	return { ground, loud, quiet: tonesTo(reach) };
};

/** A line put round letters for them to be read, as a share of their size. */
const EDGE = 0.032;
const WIDE_EDGE = 0.07;

/**
 * The colors to put round letters, from them out, so they can be told from what's behind them:
 * none where they can already. One is enough that stands out from all that's in them, or from all
 * that's behind them; where no color does either, a light one and a dark one do together.
 */
export const edgesBetween = (letters: string[], behind: string[], wanted: string[]): string[] => {
	if (worstOf(letters, behind) >= LEAST_CONTRAST) {
		return [];
	}
	const candidates = [...wanted, "#0b0b10", "#ffffff"];
	const one =
		candidates.find((color) => worstOf([color], letters) >= LEAST_CONTRAST) ??
		candidates.find((color) => worstOf([color], behind) >= LEAST_CONTRAST);
	return one ? [one] : ["#0b0b10", "#ffffff"];
};

/** The outline of its place, from the letters out, when it's left to choose: ground and loud in turn. */
export const autoOutlineColor = ({ ground, loud }: IWordTones, index: number) =>
	index % 2 === 0 ? ground : loud[((index - 1) / 2) % loud.length];

/** The color a word is, when that's left to choose: the pattern's that stands out most from its ground. */
export const autoWordColor = ({ ground, loud }: IWordTones) =>
	[...loud].sort((one, other) => contrastOf(other, ground) - contrastOf(one, ground))[0];

// The shapes ---------------------------------------------------------------------------------

/** The widest line a shape can have, which bands reaching across a picture are wider than. */
const MOST_WIDTH = 200;

/** A dot, beside its letter: one that's no taller than this share of the letters' size. */
const DOT = 0.3;

/** A loop as a line to each of its curves. */
const openedLoop = ({ start, pieces }: ISubpath): ISubpath[] => {
	let at = start;
	return [...pieces, { to: start, c1: null, c2: null }].flatMap((piece) => {
		const from = at;
		at = piece.to;
		const isNothing = !piece.c1 && Math.hypot(at[0] - from[0], at[1] - from[1]) < 1e-6;
		return isNothing ? [] : [{ start: from, pieces: [piece], isClosed: false }];
	});
};

const openedTexts = new WeakMap<IDrawnText, Pick<IDrawnText, "points" | "edges">>();

/**
 * Letters for a line that's wider than their small loops are: a counter, the ring of an Å, a dot.
 * Browsers leave a hole in the middle of a small loop with a wide line round it. Each of its
 * curves a line of its own, with round ends, covers the same and leaves none.
 */
const lettersForWideLine = (drawn: IDrawnText, size: number) => {
	const known = openedTexts.get(drawn);
	if (known) {
		return known;
	}
	const subpaths = drawn.outlines.flatMap((outline) => {
		const loops = parsePathData(outline).map((loop) => {
			const { minY, maxY } = boundsOf([loop.start, ...loop.pieces.map(({ to }) => to)]);
			return { loop, height: maxY - minY };
		});
		const tallest = Math.max(...loops.map(({ height }) => height));
		return loops.flatMap(({ loop, height }) =>
			height < tallest || height < size * DOT ? openedLoop(loop) : [loop],
		);
	});
	const opened = networkOfSubpaths(subpaths, { closesOpenSubpaths: false });
	openedTexts.set(drawn, opened);
	return opened;
};

const noStroke = (shape: TShape): TShape => ({
	...shape,
	fill: null,
	stroke: { ...shape.stroke, enabled: false },
});

const textShape = (placed: IPlacedText, name: string, wordId: string): TShape => {
	const { text, drawn, at, stretch, rotation } = placed;
	const scale = scaleOfText(placed);
	const middle = middleOfText(placed);
	return noStroke(
		newShape({
			name,
			text: { ...text, wordId },
			...scaledLetters(drawn, [scale, scale]),
			surfaces: drawn.surfaces,
			origin: middle,
			transform: {
				x: at[0] - middle[0],
				y: at[1] - middle[1],
				rotation,
				scaleX: 1,
				scaleY: stretch,
			},
		}),
	);
};

/**
 * A line round placed letters reaching so far out from them. It isn't text: it's made again with
 * the word, and drawn as tall as the word is, so it's as wide above the letters as beside them.
 */
const lineShape = (placed: IPlacedText, name: string, color: string, reach: number): TShape => {
	const { text, drawn, at, stretch, rotation } = placed;
	const scale = scaleOfText(placed);
	// A shape's line only goes so wide, so for a wider one the shape itself is drawn larger.
	const larger = Math.max((reach * 2) / MOST_WIDTH, 1);
	const isWide = reach > text.size * 0.03;
	const letters = isWide ? lettersForWideLine(drawn, text.onPath ? text.size : SET_AT) : drawn;
	const middle = middleOfText(placed);
	const origin: TVec = [middle[0] / larger, (middle[1] * stretch) / larger];
	const shape = newShape({
		name,
		...scaledLetters(letters, [scale / larger, (scale * stretch) / larger]),
		origin,
		transform: {
			x: at[0] - origin[0],
			y: at[1] - origin[1],
			rotation,
			scaleX: larger,
			scaleY: larger,
		},
	});
	return {
		...shape,
		fill: null,
		stroke: {
			...shape.stroke,
			enabled: true,
			width: Math.min((reach * 2) / larger, MOST_WIDTH),
			paint: { kind: "solid", color },
			join: "round",
			cap: "round",
		},
	};
};

/** Outlines that go on over and over come to no more than this many. */
const MOST_BANDS = 70;

/** How far out the box's farthest corner is from a word's own box. */
const farthestFrom = (inner: IBounds, box: IBounds) =>
	Math.hypot(
		Math.max(inner.minX - box.minX, box.maxX - inner.maxX, 0),
		Math.max(inner.minY - box.minY, box.maxY - inner.maxY, 0),
	);

interface ILine {
	color: string;
	/** As a share of the letters' size. */
	width: number;
}

/** What's round a placed text, the farthest out first, each drawn over the one before. */
const linesRound = (
	placed: IPlacedText,
	edges: ILine[],
	outlines: ILine[],
	box: IBounds,
	{ outlinesRepeat, shift, layout }: TPatternWord,
): TShape[] => {
	const { size } = placed.text;
	const inside = edges.reduce((sum, { width }) => sum + width * size, 0);
	const run = outlines.reduce((sum, { width }) => sum + width * size, 0);
	const lines: TShape[] = [];
	const add = (name: string, color: string, reach: number) =>
		lines.push(lineShape(placed, name, color, reach));
	if (outlinesRepeat && layout === "once" && run > 0) {
		// By a whole turn each has taken the place of the one a run further out, so it never seems to
		// start over; those still under the letters wait their turn.
		const gone = (mod(shift, 1) - 1) * run;
		const far = farthestFrom(boxOfText(placed), box) + run;
		const runs = Math.min(
			Math.ceil(far / run) + 1,
			Math.max(Math.floor(MOST_BANDS / outlines.length), 2),
		);
		let reach = gone;
		for (let turn = 0; turn < runs; turn++) {
			for (const { color, width } of outlines) {
				reach += width * size;
				if (reach > 0) {
					add(`Outline ${lines.length + 1}`, color, inside + reach);
				}
			}
		}
		// Whatever color comes out from under them, what the letters lie on is the first one.
		add("Collar", outlines[0].color, inside + outlines[0].width * size * 0.5);
	}
	let reach = 0;
	edges.forEach(({ color, width }, index) => {
		reach += width * size;
		add(`Edge ${index + 1}`, color, reach);
	});
	if (!outlinesRepeat || layout !== "once") {
		outlines.forEach(({ color, width }, index) => {
			reach += width * size;
			add(`Outline ${index + 1}`, color, reach);
		});
	}
	return lines
		.map((shape) => ({ shape, reach: shape.stroke.width * shape.transform.scaleX }))
		.sort((one, other) => other.reach - one.reach)
		.map(({ shape }) => shape);
};

type TMaker = (options: TPatternOptions, shown?: IBounds) => IPatternMade;

/** A plain pattern's settings with nothing of its own round it or on it, to be part of one with words. */
const asPart = (options: TPatternOptions, colors: string[], shares: number[] = []) => ({
	...options,
	colors,
	colorShares: shares,
	margin: 0,
	marginPaint: null,
	borders: [],
	clipsToMargin: false,
	words: [],
});

/** The colors behind the words, as `wordGround` says, and the pattern drawn in them, if any. */
const groundOf = (options: TPatternOptions, tones: IWordTones) => {
	const { wordGround } = options;
	const colors = wordGround.colors.length > 0 ? wordGround.colors : tones.quiet;
	switch (wordGround.kind) {
		case "color":
			return { shown: [tones.ground], options: null };
		case "pattern":
			return {
				shown: shownBy(options, options.colors),
				options: asPart(options, options.colors, options.colorShares),
			};
		case "another": {
			const { another } = wordGround;
			const { repeats, repeatLayout } = options;
			const part = another
				? asPart({ ...options, ...another, repeats, repeatLayout }, colors)
				: asPart(options, colors);
			return { shown: shownBy(part, colors), options: part };
		}
		default:
			return { shown: shownBy(options, colors), options: asPart(options, colors) };
	}
};

/**
 * A pattern with words on it, in the box inside its margin: what's behind them, then for each word
 * a group of its outlines and its letters, which mask the pattern when that's what they're filled
 * with. Null while a font isn't read. `make` makes a plain pattern. On a tile that repeats
 * (`wrap`), a word that reaches over an edge comes in again at the other.
 */
export const withWordsMade = (
	options: TPatternOptions,
	make: TMaker,
	wrap?: IWrap,
): IPatternMade | null => {
	const { box, words } = options;
	const shown = wrap?.shown ?? box;
	const tones = wordTonesOf(options);
	const top = makeGroup("Words", {});
	const shapes: TShape[] = [];
	const groups: TGroup[] = [top];
	const addPattern = (made: IPatternMade, name: string, parentId: string) => {
		const [outermost, ...inner] = made.groups;
		if (outermost) {
			groups.push({ ...outermost, pattern: null, parentId, name }, ...inner);
			shapes.push(...made.shapes);
		}
	};
	const ground = groundOf(options, tones);
	const base = rectShape(shown.minX, shown.minY, ...sizeOfBox(shown), { name: "Ground" });
	shapes.push({
		...noStroke(base),
		fill: { kind: "solid", color: ground.shown[0] },
		groupId: top.id,
	});
	if (ground.options) {
		addPattern(make(ground.options, wrap?.shown), "Behind", top.id);
	}
	const shares = options.colorShares.slice(1);
	const inLetters = asPart(options, tones.loud, tones.loud.length === shares.length ? shares : []);
	const loud = shownBy(inLetters, tones.loud);
	let isWaiting = false;
	for (const word of words) {
		const typed = drawnTextOf(word);
		if (typed === "") {
			continue;
		}
		const inTile = placedTextsOf(word, box);
		if (inTile.length === 0) {
			isWaiting ||= drawText(textOf(inOneLine(word), { ...word, lineHeight: 1 }, SET_AT)) === null;
			continue;
		}
		const name = inOneLine(word);
		const isFilled = word.fill === "pattern" && word.layout !== "rings";
		const color = word.color ?? autoWordColor(tones);
		// Rows and rings take the pattern's colors in turn, unless they're given one.
		const inks = word.layout === "once" || word.color ? [color] : tones.loud;
		const outlines = word.outlines.map((outline: TWordOutline, index) => ({
			color: outline.color ?? autoOutlineColor(tones, index),
			width: outline.width,
		}));
		const edges = word.keepsReadable
			? edgesBetween(
					isFilled ? loud : inks,
					outlines.length > 0 ? [outlines[0].color] : ground.shown,
					[tones.ground, ...tones.loud],
				).map((edge) => ({
					color: edge,
					width: ground.shown.length > 1 && outlines.length === 0 ? WIDE_EDGE : EDGE,
				}))
			: [];
		const reach = [...edges, ...outlines].reduce((sum, { width }) => sum + width, 0);
		const placed = wrap
			? inTile.flatMap((one) => copiesOf(one, reach * one.text.size, wrap))
			: inTile;
		const group = makeGroup(name, { parentId: top.id });
		groups.push(group);
		const lines = placed.flatMap((one) => linesRound(one, edges, outlines, box, word));
		shapes.push(...lines.map((shape) => ({ ...shape, groupId: group.id })));
		if (!isFilled) {
			placed.forEach((one, index) => {
				shapes.push({
					...textShape(one, placed.length > 1 ? `${name} ${index + 1}` : name, word.id),
					fill: { kind: "solid", color: inks[index % inks.length] },
					groupId: group.id,
				});
			});
			continue;
		}
		for (const one of placed) {
			const clip = makeGroup("In the letters", { parentId: group.id, isClipped: true });
			groups.push(clip);
			shapes.push({
				...textShape(one, name, word.id),
				// Out of sight under the pattern. A mask with no fill would let its letters' holes through.
				fill: { kind: "solid", color: tones.loud[0] },
				groupId: clip.id,
			});
			addPattern(make(inLetters, wrap?.shown), "Pattern", clip.id);
		}
	}
	return isWaiting ? null : { shapes, groups };
};
