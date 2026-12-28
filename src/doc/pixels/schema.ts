import { z } from "zod";

import { newId } from "../ids";

import {
	type IPixelPalette,
	MATERIALS,
	PIXEL_PALETTES,
	rampOfHexes,
	rampsOf,
	SHADES,
	type TColor,
} from "./ramps";
import { PaintRowsSchema } from "./written";

/**
 * A pixel picture: what a shape holds in `pixels`, as a text holds its words in `text`. It's laid
 * across the box of the shape's points, so how large a pixel is on the page is that box over how many
 * there are, and moving, resizing and scaling the shape need nothing from here. What there could be
 * several of is a list from the start (layers, frames, lights, palettes, colors), each with an id of
 * its own. What a later version adds (a kind of layer, a kind of light, a setting) is read past here
 * and written back as it came, so a picture never loses anything by being opened in an older tab.
 */

/** The largest picture: more pixels than this and a stroke can't keep up on a phone. */
export const MOST_PIXELS_ACROSS = 1024;

/** How many numbers a look has when none is left out. */
export const PIXEL_LOOK_LENGTH = 5;

const HexSchema = z.string().regex(/^#[0-9a-f]{6}$/i);
const IdSchema = z.string().min(1).max(64);
const PlaceSchema = z.number().min(-8192).max(8192);

/** A color of one's own: its shades from dark to light. */
export const OwnColorSchema = z.looseObject({
	id: IdSchema,
	name: z.string().max(80).default(""),
	shades: z.array(HexSchema).min(1).max(32),
});
export type TOwnColor = z.output<typeof OwnColorSchema>;

/** A palette of one's own: colors every material shares, and what one of them has for itself. */
export const OwnPaletteSchema = z.looseObject({
	id: IdSchema,
	name: z.string().max(80).default(""),
	shades: z.array(HexSchema).min(1).max(256),
	byColor: z.record(z.string(), z.array(HexSchema).min(1).max(32)).default({}),
});
export type TOwnPalette = z.output<typeof OwnPaletteSchema>;

export const PixelLightSchema = z.looseObject({
	id: IdSchema,
	/** `sun` lights everything from far off; `lamp` lights what's near it. A kind added later waits here. */
	kind: z.string().max(24).default("sun"),
	x: PlaceSchema,
	y: PlaceSchema,
	/** How far a lamp reaches, in px. */
	reach: z.number().min(1).max(1024).default(40),
	/** How strong it is: 1 is the usual. */
	strength: z.number().min(0).max(4).default(1),
	isHidden: z.boolean().default(false),
});
export type TPixelLight = z.output<typeof PixelLightSchema>;

export const PixelFrameSchema = z.looseObject({
	id: IdSchema,
	/** How long it shows. */
	seconds: z.number().min(0.01).max(60).default(0.125),
});
export type TPixelFrame = z.output<typeof PixelFrameSchema>;

/** Some of the frames with a name of their own, "Walk", to play and export alone: a run of them (`clips.ts`). */
export const FrameClipSchema = z.looseObject({
	id: IdSchema,
	name: z.string().max(80).default("Animation"),
	frameIds: z.array(IdSchema).max(1024),
});
export type TFrameClip = z.output<typeof FrameClipSchema>;

/**
 * A box of painted pixels. `looks` are the different ones there are in it: what each is of (a place
 * in `colors`), how light it is in eighths of a shade, which way it faces in eighths to the
 * right and down, and 1 where the light doesn't change it; zeros at the end are left out. `pixels`
 * is base64 of whole numbers, seven bits to a byte with the lowest first and the eighth bit on
 * wherever more follow. Row by row from the top left, each number is four times a thing plus what
 * kind it is: 0 for one pixel of a look (its place counted from 1; 0 is an empty pixel), 1 for the
 * same with the next number saying how many more pixels are alike, 2 for so many pixels the same as
 * those that begin as far back as the next number says (which may reach into the ones it writes, so a
 * pattern goes on). 3 is spare; one that can't be read leaves the rest of the box empty.
 */
export const PaintBoxSchema = z.looseObject({
	x: PlaceSchema.int(),
	y: PlaceSchema.int(),
	width: z.number().int().min(1).max(MOST_PIXELS_ACROSS),
	height: z.number().int().min(1).max(MOST_PIXELS_ACROSS),
	/** The colors by their ids, so one added to the app later never moves another. */
	colors: z.array(z.string().max(64)).max(4096),
	looks: z.array(z.array(z.number()).max(16)),
	pixels: z.string(),
});
export type TPaintBox = z.output<typeof PaintBoxSchema>;

/** A sheet's paint: boxes, or some of them written as rows of characters, which are packed as they're read. */
const PaintSchema = z
	.array(z.union([PaintRowsSchema, PaintBoxSchema]))
	.default([])
	.transform((boxes): TPaintBox[] => boxes.flat())
	.pipe(z.array(PaintBoxSchema));

const layerShape = {
	id: IdSchema,
	name: z.string().max(80).default(""),
	isHidden: z.boolean().default(false),
	isLocked: z.boolean().default(false),
	/** It shows only where the layer below has something: shading that never runs outside its shape. */
	clipsToBelow: z.boolean().default(false),
};

/**
 * A layer painted by hand: a sheet per frame. A frame without one shows the last that has. A sheet's
 * paint is boxes, so a stroke writes only those it touched and the rest are the ones there were.
 */
const PaintLayerSchema = z.looseObject({
	...layerShape,
	kind: z.literal("paint"),
	/** Its empty pixels stay empty: the tools change only what's painted there already. */
	keepsEmpty: z.boolean().default(false),
	sheets: z.array(z.looseObject({ frameId: IdSchema, paint: PaintSchema })).default([]),
});
export type TPaintLayer = z.output<typeof PaintLayerSchema>;

const RotationSchema = z.number().min(-360).max(360);

/** Paint on a block: a sheet measured from the block's foot, and how the block was when it was painted. */
const OwnPaintSchema = z.looseObject({
	id: IdSchema,
	left: PlaceSchema.int(),
	top: PlaceSchema.int(),
	width: z.number().int().min(1).max(MOST_PIXELS_ACROSS),
	height: z.number().int().min(1).max(MOST_PIXELS_ACROSS),
	/** Once the block has another size or side, its paint takes them too. */
	size: z.number().min(0.25).max(4).default(1),
	isFlipped: z.boolean().default(false),
	rotation: RotationSchema.optional(),
	paint: PaintSchema,
});

/** How the light a block brings differs from its own (`blockLight.ts`). */
const BlockLightSchema = z.looseObject({
	shines: z.boolean().default(true),
	/** Times what it is by itself. */
	strength: z.number().min(0).max(4).default(1),
	reach: z.number().min(0.1).max(8).default(1),
});

/** What can differ of a block from one frame to another (`blockFrames.ts`). */
const blockLook = {
	/** Its version's id: "70s". */
	version: z.string().max(64).default("plain"),
	/** Where the middle of its foot is, in pixels of the picture. */
	x: PlaceSchema,
	y: PlaceSchema,
	/** Which throw of its recipe it is: two of a kind with seeds of their own aren't alike. */
	seed: z.number().int().min(0).max(0x7fffffff).default(1),
	/** How large it is: 1 is as it was drawn. */
	size: z.number().min(0.25).max(4).default(1),
	/** Turned to face the other way. */
	isFlipped: z.boolean().default(false),
	/** Turned round its foot, in degrees clockwise, after it's flipped; not there while it stands straight. */
	rotation: RotationSchema.optional(),
	/** Its settings, by their ids: those that were changed. */
	sets: z.record(z.string().max(64), z.unknown()).default({}),
	/** Whether it holds still, for one that sways or flickers from frame to frame by itself. */
	isStill: z.boolean().optional(),
	/** For one that lights what's round it; not there while that's as it is by itself. */
	light: BlockLightSchema.optional(),
};

/** How a block is from a frame on. */
const BlockPoseSchema = z.looseObject({
	frameId: IdSchema,
	...blockLook,
	/** It's a step between two changes that was worked out, so it's worked out again when they change. */
	isBetween: z.literal(true).optional(),
});
export type TBlockPose = z.output<typeof BlockPoseSchema>;

/**
 * A block standing in the picture (`block.ts`): which one, in which version, and where, never its
 * pixels. Only what was changed about it is kept, so a block that's drawn better later is better here too.
 */
export const PlacedBlockSchema = z.looseObject({
	id: IdSchema,
	/** The block's id: "kitchen-sink". */
	block: z.string().min(1).max(64),
	...blockLook,
	/** What's painted on it by hand (`ownPaint.ts`), over it from first to last; not there when nothing is. */
	paints: z.array(OwnPaintSchema).max(64).optional(),
	/** How it is from other frames on, in their order; not there for one that's the same in all of them. */
	inFrames: z.array(BlockPoseSchema).max(1024).optional(),
});
export type TPlacedBlock = z.output<typeof PlacedBlockSchema>;

/** A layer of blocks, the first furthest back. */
const BlockLayerSchema = z.looseObject({
	...layerShape,
	kind: z.literal("blocks"),
	blocks: z.array(PlacedBlockSchema).max(4096).default([]),
});
export type TBlockLayer = z.output<typeof BlockLayerSchema>;

/** A kind of layer this version doesn't know: it's kept as it is, and not drawn. */
const LaterLayerSchema = z.looseObject({
	...layerShape,
	kind: z
		.string()
		.max(24)
		// Given up there, so what's said to be wrong with a painted layer is what's wrong with its paint.
		.refine((kind) => kind !== "paint" && kind !== "blocks", { abort: true }),
});

export const PixelsSchema = z.looseObject({
	/** In pixels of the picture. */
	width: z.number().int().min(1).max(MOST_PIXELS_ACROSS),
	height: z.number().int().min(1).max(MOST_PIXELS_ACROSS),
	/** One of the app's palettes, or one of `palettes`. */
	paletteId: z.string().max(64).default("morning"),
	palettes: z.array(OwnPaletteSchema).max(64).default([]),
	colors: z.array(OwnColorSchema).max(512).default([]),
	lights: z.array(PixelLightSchema).max(64).default([]),
	/** How light it is all round, 0 at night and 1 at noon. */
	daylight: z.number().min(0).max(1).default(0.9),
	/** One after another in time (`frames.ts`); a still picture has one. */
	frames: z.array(PixelFrameSchema).min(1).max(1024),
	clips: z.array(FrameClipSchema).max(256).default([]),
	layers: z.array(z.union([PaintLayerSchema, BlockLayerSchema, LaterLayerSchema])).max(256),
});
export type TPixels = z.output<typeof PixelsSchema>;
export type TPixelLayer = TPixels["layers"][number];

export const isPaintLayer = (layer: TPixelLayer): layer is TPaintLayer => layer.kind === "paint";
export const isBlockLayer = (layer: TPixelLayer): layer is TBlockLayer => layer.kind === "blocks";

/** Whether there's a block in it anywhere. */
export const hasBlocks = ({ layers }: TPixels) =>
	layers.some((layer) => isBlockLayer(layer) && layer.blocks.length > 0);

const colorIds = new WeakMap<TPixels, readonly string[]>();

/**
 * A picture's colors in the order paint counts them: the app's, then its own, then any it's painted
 * with that this version doesn't know (they come out gray, and are kept).
 */
export const colorIdsOf = (pixels: TPixels): readonly string[] => {
	let ids = colorIds.get(pixels);

	if (!ids) {
		const found = new Set<string>([...MATERIALS, ...pixels.colors.map(({ id }) => id)]);

		for (const layer of pixels.layers) {
			const painted = isPaintLayer(layer)
				? layer.sheets
				: isBlockLayer(layer)
					? layer.blocks.flatMap(({ paints = [] }) => paints)
					: [];

			for (const { paint } of painted) {
				for (const id of paint.flatMap(({ colors }) => colors)) {
					found.add(id);
				}
			}
		}

		ids = [...found];
		colorIds.set(pixels, ids);
	}

	return ids;
};

export const newPaintLayer = (name: string, frameId: string): TPaintLayer => ({
	id: newId(),
	name,
	kind: "paint",
	isHidden: false,
	isLocked: false,
	clipsToBelow: false,
	keepsEmpty: false,
	sheets: [{ frameId, paint: [] }],
});

export const newBlockLayer = (name: string): TBlockLayer => ({
	id: newId(),
	name,
	kind: "blocks",
	isHidden: false,
	isLocked: false,
	clipsToBelow: false,
	blocks: [],
});

/** An empty picture: one frame, one layer, and a sun high at the right. */
export const newPixels = (width: number, height: number): TPixels => {
	const frame = { id: newId(), seconds: 0.125 };

	return {
		width,
		height,
		paletteId: "morning",
		palettes: [],
		colors: [],
		lights: [
			PixelLightSchema.parse({
				id: newId(),
				x: Math.round(width * 0.82),
				y: Math.round(height * 0.14),
			}),
		],
		daylight: 0.9,
		frames: [frame],
		clips: [],
		layers: [newPaintLayer("Layer 1", frame.id)],
	};
};

/** What a layer shows in a frame: its own sheet there, else the last before it. */
export const sheetAt = (pixels: TPixels, layer: TPaintLayer, frameId: string) => {
	const upTo = pixels.frames.findIndex(({ id }) => id === frameId);

	for (let i = upTo; i >= 0; i--) {
		const sheet = layer.sheets.find((one) => one.frameId === pixels.frames[i]?.id);

		if (sheet) {
			return sheet;
		}
	}

	return null;
};

export const paletteOf = ({
	paletteId,
	palettes,
}: Pick<TPixels, "paletteId" | "palettes">): IPixelPalette | TOwnPalette =>
	palettes.find(({ id }) => id === paletteId) ??
	PIXEL_PALETTES.find(({ id }) => id === paletteId) ??
	(PIXEL_PALETTES[0] as IPixelPalette);

/** Whether a picture can be drawn in a palette by that name: one of the app's or of its own. */
export const isPaletteOf = ({ palettes }: Pick<TPixels, "palettes">, paletteId: string) =>
	[...palettes, ...PIXEL_PALETTES].some(({ id }) => id === paletteId);

/** Shades of a color this version doesn't know. */
const UNKNOWN_COLOR = ["#26262a", "#6f6f78", "#c9c9d1"];

/** Every color of a picture in its palette, each its shades from dark to light, in `colorIdsOf`'s order. */
export const colorsOf = (pixels: TPixels) => {
	const palette = paletteOf(pixels);
	const shared = "shades" in palette ? rampOfHexes(palette.shades) : null;
	const ramps: (readonly TColor[])[] =
		"shades" in palette && shared
			? MATERIALS.map((id) => (palette.byColor[id] ? rampOfHexes(palette.byColor[id]) : shared))
			: [...rampsOf(palette as IPixelPalette)];

	return colorIdsOf(pixels).map(
		(id, i) =>
			ramps[i] ??
			rampOfHexes(pixels.colors.find((color) => color.id === id)?.shades ?? UNKNOWN_COLOR),
	);
};

/** How much of a lamp's own color what it lights takes. */
const WARMTH = 0.42;

/**
 * The same as one row of red, green and blue, as pixels are colored from it: every color's shades, then
 * all of them again as a lamp has them. A palette that's a handful of colors stays those, lit or not.
 */
export const tableOf = (pixels: TPixels) => {
	const ramps = colorsOf(pixels).map((ramp) =>
		Array.from({ length: SHADES }, (_, i): TColor => ramp[i] ?? [0, 0, 0]),
	);
	const palette = paletteOf(pixels);
	const isHandful = "shades" in palette || Array.isArray(palette.ramps);
	const lamp = ramps[MATERIALS.indexOf("light")];
	const inLamplight = ramps.map((ramp, at) =>
		isHandful || at >= MATERIALS.length
			? ramp
			: ramp.map((color, i) =>
					color.map((part, k) =>
						Math.round(part + ((lamp?.[Math.max(i - 1, 0)]?.[k] ?? part) - part) * WARMTH),
					),
				),
	);

	return Uint8Array.from([...ramps, ...inLamplight].flat(2));
};
