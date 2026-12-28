import { withAlpha } from "#/lib/color";
import {
	applyMatrix,
	around,
	boundsOf,
	clamp,
	degToRad,
	type IBounds,
	IDENTITY,
	invert,
	lerp,
	mod,
	multiply,
	rotation,
	scaleOf,
	seededRandom,
	type TMatrix,
	type TVec,
} from "#/lib/math";

import { type IDrawGroup, type IDrawLayer } from "../display/drawList";
import { transformPath } from "../geometry/path";

import { boxPath, filled, type IFinishSheet, laid, sheetCut } from "./finishParts";
import { type TFinish } from "./finishSchema";

/**
 * Ribbed glass in front of a picture: each rib bends what's behind it. Ribs are the same all along
 * their length, so what glass does is told by where its ribs lie across it and what one of them does
 * (`IGlassPane`). Whatever draws the picture draws it once and then only looks it up again, place by
 * place (`render/canvas/glassShader.ts`) or strip by strip (`glassPasses()`), so a heavy pattern costs no
 * more behind glass than bare.
 */

type TGlass = Extract<TFinish, { kind: "glass" }>;

/** Glass that a group is drawn behind (`IDrawLayer.glass`). */
export interface IGlassPane {
	/** From the glass's own space, in which `x` runs across the ribs, to the document's. */
	matrix: TMatrix;
	/** All that lies behind it, in that space, and from where to where across there's glass. */
	bounds: IBounds;
	start: number;
	end: number;
	/** Where the ribs meet, across all of `bounds`. */
	edges: number[];
	shape: TGlass["shape"];
	/** How far red, green and blue are bent. */
	bends: [number, number, number];
	shine: number;
	shade: number;
	/** How far the glass blurs what's behind it, in the document's px (what a glow's radius is). */
	blur: number;
	/** How far from its own place anything is seen, at most, in the document's px. */
	reach: number;
	/** The picture's own box and what takes it to the document: past its edges it's seen mirrored. */
	box: IBounds;
	boxMatrix: TMatrix;
	/** Whether the picture hides all that's behind it. */
	isSolid: boolean;
}

/** One strip of the glass, from `start` to `end` across it, and where it shows the picture from. */
export interface IGlassStrip {
	start: number;
	end: number;
	/** What's seen at its two ends; the other way round where the glass turns the picture over. */
	seenStart: number;
	seenEnd: number;
}

export type TGlassLight = "all" | "red" | "green" | "blue";

/** How far a rib shows the picture from, to each side of its middle, in rib widths. */
const RIB_SEES = 2.4;
/** How far away from where it is a rib shows anything, at most, in rib widths and bent as usual. */
const SEEN_AWAY: Record<TGlass["shape"], number> = { round: 1.95, wave: 0.8, flat: 1.2 };
/** How much further one color is bent than the next where they're parted as far as they go. */
const MOST_PARTED = 0.2;
/** Ribs whose widths differ go by as many widths as this, and then by the same again. */
const UNEVEN_RIBS = 13;

/** Where on the picture a place in a rib shows, from its middle in rib widths; `u` runs from -1 to 1. */
const SEEN: Record<TGlass["shape"], (u: number) => number> = {
	round: (u) => Math.sin((u * Math.PI) / 2) * RIB_SEES,
	// Rolls on from one rib to the next without an edge.
	wave: (u) => u / 2 + Math.sin(u * Math.PI) * 0.8,
	flat: (u) => u * RIB_SEES * 0.7,
};

/** Into how many strips a rib is cut: as many as its curve needs, and flat glass has no curve. */
const stripsIn = ({ shape, edges, blur }: IGlassPane) => {
	const width = (edges[edges.length - 1] - edges[0]) / (edges.length - 1);

	return shape === "flat" ? 1 : clamp(Math.ceil(width / Math.max(blur, 4)), 5, 14);
};

/** Where ribs end across `from` to `to`, the first and last past it. */
const edgesOf = ({ size, unevenness, shift, seed }: TGlass, unit: number, bounds: IBounds) => {
	const random = seededRandom(seed * 7919 + 11);
	const dealt = Array.from({ length: UNEVEN_RIBS }, () => (random() - 0.5) * 1.5 * unevenness);
	const mean = dealt.reduce((sum, one) => sum + one, 0) / UNEVEN_RIBS;
	const width = size * unit;
	const places = [0];

	for (const own of dealt) {
		places.push(places[places.length - 1] + (1 + own - mean) * width);
	}

	const around = places[UNEVEN_RIBS];
	const placeOf = (rib: number) =>
		places[mod(rib, UNEVEN_RIBS)] + Math.floor(rib / UNEVEN_RIBS) * around;
	// Each edge goes to where the next one was, so a whole turn is where it started, uneven or not.
	const part = mod(shift, 1);
	const middle = (bounds.minX + bounds.maxX) / 2 - width / 2;
	const edgeOf = (rib: number) => middle + lerp(placeOf(rib), placeOf(rib + 1), part);
	let first = 0;

	while (edgeOf(first) > bounds.minX) {
		first -= 1;
	}

	while (edgeOf(first + 1) <= bounds.minX) {
		first += 1;
	}

	const edges = [edgeOf(first)];

	for (let rib = first + 1; edges[edges.length - 1] < bounds.maxX; rib++) {
		edges.push(edgeOf(rib));
	}

	return edges;
};

/** The part of strips from `start` to `end`, those that lie across an end cut there. */
const within = (strips: IGlassStrip[], start: number, end: number) =>
	strips.flatMap((strip): IGlassStrip[] => {
		const [from, to] = [Math.max(strip.start, start), Math.min(strip.end, end)];

		if (to <= from) {
			return [];
		}

		const seenAt = (x: number) =>
			lerp(strip.seenStart, strip.seenEnd, (x - strip.start) / (strip.end - strip.start));

		return [{ start: from, end: to, seenStart: seenAt(from), seenEnd: seenAt(to) }];
	});

/** The box around `box` in the space `matrix` comes from. */
const boundsIn = ({ minX, minY, maxX, maxY }: IBounds, matrix: TMatrix) => {
	const into = invert(matrix);
	const corners: TVec[] = [
		[minX, minY],
		[maxX, minY],
		[maxX, maxY],
		[minX, maxY],
	];

	return boundsOf(corners.map((corner) => applyMatrix(into, corner)));
};

const isParted = ({ bends: [red, , blue] }: IGlassPane) => red !== blue;

/**
 * The strips glass is, next to each other from where it starts to where it ends, for each light
 * there is: what draws glass that can only copy, turn and stretch.
 */
export const glassPasses = (pane: IGlassPane): { light: TGlassLight; strips: IGlassStrip[] }[] => {
	const { edges, shape, start, end } = pane;
	const count = stripsIn(pane);
	const across = Array.from({ length: count + 1 }, (_, i) => (i / count) * 2 - 1);
	const seenAt = across.map(SEEN[shape]);
	const stripsAt = (bend: number) =>
		within(
			edges.slice(1).flatMap((to, rib) => {
				const from = edges[rib];
				const [width, center] = [to - from, (from + to) / 2];
				const spots = across.map((u, i) => ({
					at: center + (u * width) / 2,
					seen: center + lerp(u / 2, seenAt[i], bend) * width,
				}));

				return spots.slice(1).map((spot, i) => ({
					start: spots[i].at,
					end: spot.at,
					seenStart: spots[i].seen,
					seenEnd: spot.seen,
				}));
			}),
			start,
			end,
		);
	const [red, green, blue] = pane.bends;

	return isParted(pane)
		? [
				{ light: "red", strips: stripsAt(red) },
				{ light: "green", strips: stripsAt(green) },
				{ light: "blue", strips: stripsAt(blue) },
			]
		: [{ light: "all", strips: stripsAt(green) }];
};

/** What's beside the glass, from one place across to another: the picture as it is. */
export const clearOf = ({ bounds, start, end }: IGlassPane): [number, number][] =>
	(
		[
			[bounds.minX, start],
			[end, bounds.maxX],
		] as [number, number][]
	).filter(([from, to]) => to - from > 1e-6);

/** Every way over the picture's sides and corners, in the document's space: what's seen past them. */
export const mirrorsOf = ({ box, boxMatrix }: IGlassPane): TMatrix[] => {
	const back = invert(boxMatrix);
	const across: TMatrix[] = [
		IDENTITY,
		[-1, 0, 0, 1, box.minX * 2, 0],
		[-1, 0, 0, 1, box.maxX * 2, 0],
	];
	const down: TMatrix[] = [
		IDENTITY,
		[1, 0, 0, -1, 0, box.minY * 2],
		[1, 0, 0, -1, 0, box.maxY * 2],
	];

	return across
		.flatMap((one) => down.map((other) => multiply(one, other)))
		.slice(1)
		.map((mirror) => multiply(boxMatrix, multiply(mirror, back)));
};

/** What light does on a rib: bright down one side of it, dark where two meet. */
const SHINE_AT = -0.35;
const shineAt = (u: number) => Math.exp(-(((u - SHINE_AT) / 0.24) ** 2));
const shadeAt = (u: number) => Math.abs(u) ** 7;
/** Where in a rib a gradient says its color: closer where that changes most. */
const SHINE_STOPS = [-1, -0.8, -0.65, -0.52, -0.42, -0.35, -0.28, -0.18, -0.05, 0.12, 1];
const SHADE_STOPS = [-1, -0.94, -0.86, -0.76, -0.62, -0.4, 0.4, 0.62, 0.76, 0.86, 0.94, 1];

/** What the shade between ribs is colored. */
export const SHADE_COLOR = "#0a0812";

/** The light on glass as shapes that lie over it, for what has no other way to draw it. */
export const lightOnGlass = ({
	matrix,
	bounds,
	start,
	end,
	edges,
	shine,
	shade,
	box,
	boxMatrix,
}: IGlassPane): IDrawGroup[] => {
	const clips = [transformPath(boxPath(box), boxMatrix)];
	// A group to a rib: one shape alone is blended straight onto the picture, quicker than many that
	// have to be drawn together first.
	const drawn = (
		blend: "overlay" | "multiply",
		tone: string,
		stops: number[],
		alphaAt: (u: number) => number,
	) => {
		const alphas = stops.map((u) => ({
			offset: (u + 1) / 2,
			color: withAlpha(tone, clamp(alphaAt(u), 0, 1)),
		}));

		return edges.slice(1).flatMap((to, i): IDrawGroup[] => {
			const from = edges[i];
			const [minX, maxX] = [Math.max(from, start), Math.min(to, end)];

			if (maxX <= minX) {
				return [];
			}

			const paint = {
				kind: "linear" as const,
				x1: from,
				y1: 0,
				x2: to,
				y2: 0,
				stops: alphas,
			};

			return [
				{
					shapeId: `${blend}-${i}`,
					opacity: 1,
					blend,
					glow: null,
					clips,
					items: [{ ...filled(boxPath({ ...bounds, minX, maxX }), paint), matrix }],
				},
			];
		});
	};

	return [
		...(shade > 0 ? drawn("multiply", SHADE_COLOR, SHADE_STOPS, (u) => shadeAt(u) * shade) : []),
		...(shine > 0 ? drawn("overlay", "#ffffff", SHINE_STOPS, (u) => shineAt(u) * shine) : []),
	];
};

/** A picture with a pane of glass in front of it. */
export const behindGlass = (
	groups: IDrawGroup[],
	finish: TGlass,
	sheet: IFinishSheet,
): IDrawGroup[] => {
	const { box, unit, matrix } = sheet;
	const { bend, softness, parting, shape, turn, shine, shade, paneStart, paneEnd } = finish;
	const middle: TVec = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	const turned = around(middle, rotation(degToRad(turn)));
	const bounds = boundsIn(box, turned);
	const [start, end] = [paneStart, paneEnd]
		.sort((one, other) => one - other)
		.map((share) => lerp(bounds.minX, bounds.maxX, share));

	if (end - start < 1e-6) {
		return groups;
	}

	const edges = edgesOf(finish, unit, bounds);
	const widest = edges.slice(1).reduce((most, to, i) => Math.max(most, to - edges[i]), 0);
	const parted = parting * MOST_PARTED;
	const scale = scaleOf(matrix);
	const depth = sheet.layers.length;
	const layer: IDrawLayer = {
		id: `${sheet.id}:${finish.id}`,
		opacity: 1,
		blend: "normal",
		clips: sheetCut(sheet),
		glass: {
			matrix: multiply(matrix, turned),
			bounds,
			start,
			end,
			edges,
			shape,
			bends: [bend * (1 - parted), bend, bend * (1 + parted)],
			shine,
			shade,
			blur: softness * unit * scale * 2,
			reach: Math.abs(bend) * (1 + parted) * SEEN_AWAY[shape] * widest * scale,
			box,
			boxMatrix: matrix,
			isSolid: !!sheet.ground,
		},
	};
	// Colors parted are put together by adding them, which takes something solid behind the picture.
	const ground = sheet.ground
		? [
				laid(sheet, `${finish.id}-ground`, [filled(boxPath(box), sheet.ground)], {
					layers: [layer],
				}),
			]
		: [];

	return [
		...ground,
		...groups.map((group) => ({
			...group,
			layers: [
				...(group.layers ?? []).slice(0, depth),
				layer,
				...(group.layers ?? []).slice(depth),
			],
		})),
	];
};
