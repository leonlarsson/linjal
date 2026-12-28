import {
	applyMatrix,
	boundsOf,
	clamp,
	type IBounds,
	IDENTITY,
	multiply,
	type TMatrix,
	type TVec,
} from "#/lib/math";

import { type IDrawGroup, type IDrawItem, type IDrawLayer } from "../display/drawList";
import { rectPath, type TPath, transformPath } from "../geometry/path";
import type { TResolvedPaint } from "../look/paint";
import type { TSpeckTile } from "../look/specks";
import { noiseField } from "../patterns/shared/parts";
import { type TBlend } from "../schema/look";
import { type TGradientStop } from "../schema/paint";

import { areaOver, fieldOver } from "./finishField";
import type { IInkReading } from "./finishInk";

/**
 * What finishes are drawn with (`doc/finishes/index.ts`): the sheet a finish is laid on, and the draw
 * groups it's made of.
 */

/** The picture a finish is laid over: where it is, and what a finish has to know of it. */
export interface IFinishSheet {
	/** Names what's drawn for it, and the shape it's drawn with. */
	id: string;
	/** What's finished, in the sheet's own space: nothing of a finish shows outside it. */
	box: IBounds;
	/** One finish unit in that space (`unitOf()`). */
	unit: number;
	/** From the sheet's own space to the document's. */
	matrix: TMatrix;
	/** The picture's own colors, its ground first. */
	colors: string[];
	/** What shows where nothing of the picture is: the document's own color, or null for none. */
	ground: string | null;
	/** What the picture is judged by for its one ink when it moves: as it is at rest. */
	atRest?: IInkReading;
	/** The groups drawn as one that the picture is in, and what masks it. */
	layers: IDrawLayer[];
	clips?: TPath[];
}

/**
 * How long one unit is in a picture of this size: of 1440 to the side of a square as large. At
 * 1920 by 1080 it's a pixel.
 */
export const unitOf = ({ minX, minY, maxX, maxY }: IBounds) =>
	Math.sqrt(Math.max((maxX - minX) * (maxY - minY), 1)) / 1440;

export const boxPath = ({ minX, minY, maxX, maxY }: IBounds): TPath =>
	rectPath(minX, minY, maxX - minX, maxY - minY);

/** What a layer of a finish is cut off by: the sheet's box, on the page. */
export const sheetCut = ({ box, matrix }: IFinishSheet): TPath[] => [
	transformPath(boxPath(box), matrix),
];

/** The sheet's box, on the page. */
export const boundsOnPage = ({ box, matrix }: IFinishSheet): IBounds =>
	boundsOf(
		[
			[box.minX, box.minY] as TVec,
			[box.maxX, box.minY] as TVec,
			[box.maxX, box.maxY] as TVec,
			[box.minX, box.maxY] as TVec,
		].map((corner) => applyMatrix(matrix, corner)),
	);

/** The box with so much more of it all round. */
export const grownBox = (box: IBounds, by: number): IBounds => ({
	minX: box.minX - by,
	minY: box.minY - by,
	maxX: box.maxX + by,
	maxY: box.maxY + by,
});

export const filled = (
	path: TPath,
	paint: TResolvedPaint | string,
	isNonzero = false,
): IDrawItem => ({
	path,
	matrix: IDENTITY,
	fill: {
		paint: typeof paint === "string" ? { kind: "solid", color: paint } : paint,
		hasSeam: false,
		...(isNonzero && { isNonzero }),
	},
});

interface ILaid {
	blend?: TBlend;
	opacity?: number;
	/** Layers of the finish's own, inside the picture's. */
	layers?: IDrawLayer[];
}

/** A draw group of a finish's own: `items` are in the sheet's space, and cut off by its box. */
export const laid = (
	sheet: IFinishSheet,
	name: string,
	items: IDrawItem[],
	{ blend = "normal", opacity = 1, layers = [] }: ILaid = {},
): IDrawGroup => {
	const all = [...sheet.layers, ...layers];

	return {
		shapeId: `${sheet.id}:${name}`,
		drawnWithId: sheet.id,
		opacity,
		blend,
		glow: null,
		...(all.length > 0 && { layers: all }),
		...(sheet.clips && { clips: sheet.clips }),
		items: items.map((item) => ({ ...item, matrix: multiply(sheet.matrix, item.matrix) })),
	};
};

/** From 0 below `from` to 1 above `to`, soft at both ends. */
export const smoothstep = (from: number, to: number, value: number) => {
	const t = clamp((value - from) / (to - from), 0, 1);

	return t * t * (3 - 2 * t);
};

/** Stops that ease from one end to the other, so a gradient has no edge to be seen. */
export const easedStops = (colorAt: (share: number) => string, count = 12): TGradientStop[] =>
	Array.from({ length: count + 1 }, (_, i) => ({ offset: i / count, color: colorAt(i / count) }));

interface IStrewn {
	tile: TSpeckTile;
	seed: number;
	color: string;
	/** How large one place of the tile is, in the sheet's space. */
	size: number;
	/** How far apart the picture is looked at, and in how many depths it's drawn. */
	step: number;
	depths: number;
	/** How far apart the edges of its depths wander, where it's a shade and would show them. */
	wanders?: number;
	/** How much of the picture is covered in a place, from 0 to 1. */
	coverAt: (x: number, y: number) => number;
}

/**
 * Specks strewn as thickly as asked for in each place. It's areas laid one inside the other, each
 * with specks that cover a little more, so they thicken without an edge to be seen.
 */
export const strewn = (
	{ box }: IFinishSheet,
	{ tile, seed, color, size, step, depths, wanders, coverAt }: IStrewn,
): IDrawItem[] => {
	// Closer together where it's thin: there one speck more or less is what shows an edge.
	const shareOf = (depth: number) => (depth / depths) ** 1.6;
	// Where a shade changes evenly, its depths would show as rings: each edge wanders by a depth.
	const wander = noiseField(seed + 901, wanders ?? 0, 0.9);
	const field = fieldOver(grownBox(box, step), step, (x, y) => {
		const cover = coverAt(x, y);

		return wanders && cover > 0
			? shareOf(Math.max(cover ** (1 / 1.6) * depths + (wander(x, y) - 0.5) * 3, 0))
			: cover;
	});
	const cut = boxPath(box);

	return Array.from({ length: depths }, (_, i): IDrawItem => {
		return {
			...filled(areaOver(field, shareOf(i + 0.4)), {
				kind: "specks",
				tile,
				seed,
				color,
				cover: shareOf(i + 0.7),
				isSoft: false,
				size,
				x: box.minX,
				y: box.minY,
			}),
			clip: cut,
		};
	}).filter(({ path }) => path.length > 0);
};
