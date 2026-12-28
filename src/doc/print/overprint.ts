import { z } from "zod";

import { lightnessOf } from "#/lib/color";
import { applyToDirection, clamp, degToRad, multiply, rotation, scaling } from "#/lib/math";

import { LARGEST_SIDE } from "../artboard";
import { FinishesSchema } from "../finishes/finishSchema";
import { makeGroup, newDocOf, rectShape } from "../makers";
import { carriedPattern } from "../patterns/carry";
import { makePattern } from "../patterns/makePattern";
import { PatternSchema } from "../patterns/patternSchema";
import { cropOf } from "../patterns/shared/crop";
import { BackgroundSchema, type TDoc, type TGroup } from "../schema";
import { type TShape } from "../schema/shape";
import { ColorSchema } from "../schema/values";

/**
 * An overprint: a few patterns printed over each other on one sheet, each in an ink of its own
 * that lets what's under it through, so there are more colors on the sheet than there are inks.
 *
 * It's drawn as a document like any other: a group for each ink, which is still a pattern made from
 * its settings, turned into that one ink (`doc/finishes/finishInk.ts`) and blended with what's under it.
 */

/** The most inks a print can hold; the page offers `INKS_OFFERED`. */
export const MOST_INKS = 8;
export const INKS_OFFERED = 4;

/** The most frames a print can hold; the page offers one. */
export const MOST_FRAMES = 4;

/** How far an ink can be slid, in sheets, and how it can be sized. */
export const FARTHEST = 0.95;
export const INK_SCALES = { min: 0.2, max: 4 };

/** How far past the sheet's edge the middle of a plate gets, as a share of its size there. */
const PAST_EDGE = 0.2;

/** An ink no further out than where some of it is still on the paper: a small one, less far. */
export const heldOnSheet = <T extends { x: number; y: number; scale: number }>(ink: T): T => {
	const far = Math.min(0.5 + ink.scale * PAST_EDGE, FARTHEST);

	return { ...ink, x: clamp(ink.x, -far, far), y: clamp(ink.y, -far, far) };
};

/** How many times as long as wide a sheet can be, or as wide as long: past that it's a strip. */
export const MOST_SHEET_RATIO = 4;

const PatternSettingsSchema = PatternSchema.omit({ box: true });

/** One ink: the pattern on its plate, its color, and how the plate lies on the sheet. */
export const OverprintInkSchema = z.object({
	id: z.string().regex(/^[\w-]{1,24}$/),
	pattern: PatternSettingsSchema,
	color: ColorSchema.default("#e4452f"),
	/** How much of it there is where there's most: less lets more of what's under it through. */
	strength: z.number().min(0).max(1).default(1),
	/** Which parts of the pattern take the ink (`FinishSchema`'s own choice for one ink). */
	prints: z.enum(["auto", "dark", "light"]).default("auto"),
	/** How far the plate is slid from its place, as shares of the sheet's width and height. */
	x: z.number().min(-FARTHEST).max(FARTHEST).default(0),
	y: z.number().min(-FARTHEST).max(FARTHEST).default(0),
	/** How it's turned round its middle, in degrees, and how large it is there. */
	turn: z.number().min(-360).max(360).default(0),
	scale: z.number().min(INK_SCALES.min).max(INK_SCALES.max).default(1),
	/** Whether it stops at the margin, where that's not as the sheet has it (null). */
	clipsToMargin: z.boolean().nullable().default(null),
});
export type TOverprintInk = z.output<typeof OverprintInkSchema>;

export const OverprintPaperSchema = z.object({
	color: ColorSchema.default("#f7f2e7"),
});

/** How wide a frame can be, as a share of the sheet's shorter side. */
export const WIDEST_FRAME = 0.15;

/** One frame round the sheet. */
export const OverprintFrameSchema = z.object({
	id: z.string().regex(/^[\w-]{1,24}$/),
	color: ColorSchema.default("#1b1a18"),
	/** How wide it is all round, as a share of the sheet's shorter side. */
	width: z.number().min(0.005).max(WIDEST_FRAME).default(0.025),
});
export type TOverprintFrame = z.output<typeof OverprintFrameSchema>;

/** The frame a print hangs in while it has none of its own, and what its first one starts as. */
export const FIRST_FRAME = OverprintFrameSchema.parse({ id: "frame-1" });

export const OverprintSchema = z
	.object({
		/** In the order they're printed, the first straight on the paper. */
		inks: z
			.array(OverprintInkSchema)
			.max(MOST_INKS)
			.refine(
				(inks) => new Set(inks.map(({ id }) => id)).size === inks.length,
				"Each needs an id of its own",
			)
			.default([]),
		paper: OverprintPaperSchema.prefault({}),
		/** How uneven the ink lies, from 0 for perfectly flat: pinholes where the paper shows. */
		texture: z.number().min(0).max(1).default(0.35),
		/** How wide the paper's bare edge is, as a share of its shorter side. */
		margin: z.number().min(0).max(0.4).default(0.075),
		/** Whether the inks stop there, but for one that says otherwise; off, they run out to the edge. */
		clipsToMargin: z.boolean().default(true),
		/**
		 * The frames it's saved in, from the sheet outward, each round the last: outside the sheet,
		 * which stays the size it is. With none, only the wall it hangs on frames it.
		 */
		frames: z.array(OverprintFrameSchema).max(MOST_FRAMES).default([]),
		width: z.number().int().min(16).max(LARGEST_SIDE).default(1200),
		height: z.number().int().min(16).max(LARGEST_SIDE).default(1600),
	})
	.refine(
		({ width, height }) => Math.max(width / height, height / width) <= MOST_SHEET_RATIO,
		`Up to ${MOST_SHEET_RATIO} times as long as it's wide`,
	);
export type TOverprint = z.output<typeof OverprintSchema>;

/** Paper darker than this is printed on with inks that light it up, where pale paper is darkened. */
const DARK_PAPER = 0.5;
export const isDarkPaper = (color: string) => lightnessOf(color) < DARK_PAPER;

/** How an ink mixes with what's under it, and the color that leaves that as it is. */
export const pressOf = (paperColor: string) =>
	isDarkPaper(paperColor)
		? { blend: "screen" as const, clear: "#000000" }
		: { blend: "multiply" as const, clear: "#ffffff" };

/** Where the plate's place on the sheet is: its middle, and how it's turned and sized round that. */
export const placeOfInk = (
	{ x, y, turn, scale }: Pick<TOverprintInk, "x" | "y" | "turn" | "scale">,
	{ width, height }: Pick<TOverprint, "width" | "height">,
) => {
	const matrix = multiply(rotation(degToRad(turn)), scaling(scale, scale));
	const [cx, cy] = applyToDirection(matrix, [width / 2, height / 2]);

	return {
		matrix,
		by: [width / 2 + x * width - cx, height / 2 + y * height - cy] as [number, number],
	};
};

/** The bare edge in px: never so much that nothing's left to print on. */
export const marginOf = ({
	margin,
	width,
	height,
}: Pick<TOverprint, "margin" | "width" | "height">) => Math.round(margin * Math.min(width, height));

/** Its frames in px, from the sheet outward: how far out of the sheet each starts and ends. */
export const framesRound = ({
	frames,
	width,
	height,
}: Pick<TOverprint, "frames" | "width" | "height">) => {
	const room = Math.floor((LARGEST_SIDE - Math.max(width, height)) / 2);
	let to = 0;

	return frames.map(({ id, color, width: share }) => {
		const from = to;
		to = Math.min(from + Math.max(Math.round(share * Math.min(width, height)), 1), room);

		return { id, color, from, to };
	});
};

/** How large it's saved: the sheet, and what's round it. */
export const savedSizeOf = (print: Pick<TOverprint, "frames" | "width" | "height">) => {
	const out = framesRound(print).at(-1)?.to ?? 0;

	return { width: print.width + out * 2, height: print.height + out * 2 };
};

const isBare = (color: string) => lightnessOf(color) > 0.9;

/** Whether a pattern is a disc or rings in the middle of bare paper, which no margin cuts. */
const liesFree = ({ pattern, prints }: Pick<TOverprintInk, "pattern" | "prints">) =>
	pattern.kind === "rings" &&
	prints === "dark" &&
	isBare(pattern.colors[0] ?? "") &&
	cropOf(pattern) === null &&
	pattern.center.every((share) => share === 0.5);

/**
 * The margin an ink's plate leaves bare, as a share like the sheet's. One that isn't cut off there
 * is made for the whole sheet, so a tiling or lines go on to the edge; what lies free inside the
 * margin stays as large as it is.
 */
export const marginOfPlate = (
	ink: Pick<TOverprintInk, "pattern" | "prints" | "clipsToMargin">,
	print: Pick<TOverprint, "margin" | "clipsToMargin">,
) => ((ink.clipsToMargin ?? print.clipsToMargin) || liesFree(ink) ? print.margin : 0);

/** Each ink's own unevenness, wherever it is in the order. */
const seedOfInk = (id: string) =>
	[...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7);

/** The settings a plate is made from: the pattern's own, across the plate, with nothing round it. */
export const plateOf = (
	ink: TOverprintInk,
	print: Pick<TOverprint, "paper" | "margin" | "clipsToMargin" | "width" | "height" | "texture">,
) => {
	const { width, height, texture, paper } = print;
	const { clear } = pressOf(paper.color);
	const margin = marginOf({ width, height, margin: marginOfPlate(ink, print) });
	// A pattern is only cut off at a margin, so one without has it just outside the sheet.
	const past = margin > 0 ? 0 : 1;

	return {
		...ink.pattern,
		repeats: false,
		margin: margin + past,
		clipsToMargin: true,
		marginPaint: null,
		borders: [],
		finishes: FinishesSchema.parse([
			{
				id: "ink",
				kind: "ink",
				color: ink.color,
				paperColor: clear,
				strength: ink.strength,
				prints: ink.prints,
			},
			...(texture > 0
				? [
						{
							id: "texture",
							kind: "wear",
							amount: texture * 0.3,
							size: 3.5,
							patchiness: 0.45,
							edges: 0.1,
							color: clear,
							seed: seedOfInk(ink.id),
						},
					]
				: []),
		]),
		box: { minX: -past, minY: -past, maxX: width + past, maxY: height + past },
	};
};

/** An ink as a pattern in a group of its own, where it lies on the sheet. */
const inkOnSheet = (ink: TOverprintInk, print: TOverprint, sheetAt: number) => {
	const { by } = placeOfInk(ink, print);
	const made = carriedPattern(
		makePattern(plateOf(ink, print)),
		{ rotation: ink.turn, scaleX: ink.scale, scaleY: ink.scale },
		[by[0] + sheetAt, by[1] + sheetAt],
	);
	// The same pattern may be on two plates, and its shapes are named by its settings alone.
	const own = (id: string) => `${ink.id}-${id}`;

	return {
		shapes: made.shapes.map(
			(shape): TShape => ({
				...shape,
				id: own(shape.id),
				groupId: shape.groupId && own(shape.groupId),
			}),
		),
		groups: made.groups.map(
			(group): TGroup => ({
				...group,
				id: own(group.id),
				parentId: group.parentId && own(group.parentId),
				...(group.parentId === null && { blend: pressOf(print.paper.color).blend }),
			}),
		),
	};
};

/** What a plate's picture goes by: all but the ink that's in it and where it lies. Its margin is its own. */
export type TPlate = Pick<TOverprintInk, "id" | "pattern" | "prints"> &
	Pick<TOverprint, "margin" | "width" | "height" | "texture">;

export const plateAlone = (
	ink: TOverprintInk,
	print: Pick<TOverprint, "margin" | "clipsToMargin" | "width" | "height" | "texture">,
): TPlate => {
	const { id, pattern, prints } = ink;
	const { width, height, texture } = print;

	return { id, pattern, prints, margin: marginOfPlate(ink, print), width, height, texture };
};

/** A plate by itself where it belongs, printed in black on white: the darker, the more ink. */
export const docOfPlate = ({ id, pattern, prints, ...sheet }: TPlate): TDoc => {
	const paper = { color: "#ffffff" };
	const ink = OverprintInkSchema.parse({ id, pattern, prints, color: "#000000" });

	return newDocOf({
		width: sheet.width,
		height: sheet.height,
		background: BackgroundSchema.parse(paper),
		...makePattern(plateOf(ink, { ...sheet, paper, clipsToMargin: true })),
	});
};

/** A frame round the sheet, a line as wide as it is, its corners square. */
const frameShape = (
	{ width, height }: Pick<TOverprint, "width" | "height">,
	color: string,
	[from, to]: [number, number],
	sheetAt: number,
): TShape => {
	const middle = (from + to) / 2;
	const at = sheetAt - middle;
	const line = rectShape(at, at, width + middle * 2, height + middle * 2, {
		name: "Frame",
		fill: null,
	});

	return {
		...line,
		stroke: { ...line.stroke, paint: { kind: "solid", color }, width: to - from, join: "miter" },
	};
};

/**
 * The print as a document: its paper is the background, and each ink a pattern that can be changed,
 * all in one group cut off by the sheet. A slid plate reaches past it, bare paper and all. `framed`,
 * it's as it's saved: as large as its frames make it, and they're over its edge, each a shape.
 */
export const docOfOverprint = (print: TOverprint, { framed = false } = {}): TDoc => {
	const { width, height } = print;
	const frames = framed ? framesRound(print) : [];
	const sheetAt = frames.at(-1)?.to ?? 0;
	const sheet = makeGroup("Print", { isClipped: true });
	const edge = rectShape(sheetAt, sheetAt, width, height, {
		name: "Sheet",
		groupId: sheet.id,
		isLocked: true,
	});
	const inks = print.inks.map((ink) => inkOnSheet(ink, print, sheetAt));

	return newDocOf({
		name: "Overprint",
		width: width + sheetAt * 2,
		height: height + sheetAt * 2,
		background: BackgroundSchema.parse({ color: print.paper.color }),
		shapes: [
			{ ...edge, fill: null, stroke: { ...edge.stroke, enabled: false } },
			...inks.flatMap(({ shapes }) => shapes),
			...frames.map(({ color, from, to }) => frameShape(print, color, [from, to], sheetAt)),
		],
		groups: [
			sheet,
			...inks
				.flatMap(({ groups }) => groups)
				.map((group) => ({ ...group, parentId: group.parentId ?? sheet.id })),
		],
	});
};
