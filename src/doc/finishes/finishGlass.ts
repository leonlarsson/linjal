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

import type { IDrawGroup, IDrawLayer } from "../display/drawList";
import { transformPath } from "../geometry/path";

import { boxPath, filled, type IFinishSheet, laid, sheetCut } from "./finishParts";
import type { TFinish } from "./finishSchema";
import { CUTS, type IGlassCut, MOST_MOVED } from "./glass/glassCuts";
import { type IRibWay, MOST_SWING, SEEN, SEEN_AWAY, shadeAt, shineAt } from "./glass/ribs";

/**
 * Glass in front of a picture. In ribbed glass each rib bends what's behind it.
 * Ribs are the same all along their length.
 * So what glass does is told by where its ribs lie across it and what one of them does (`IGlassPane`).
 */

type TGlass = Extract<TFinish, { kind: "glass" }>;

/** Glass that a group is drawn behind (`IDrawLayer.glass`). */
/** What glass has that plain ribs haven't. */
export interface IGlassMore {
	/** The middle of the picture, in the glass's own space. */
	origin: TVec;
	/** Which way its ribs run. */
	way: IRibWay;
	/** What it's cut into instead of ribs, each piece so wide and high in px. */
	cut: (IGlassCut & { cell: TVec }) | null;
	/** How far frost scatters what's behind it, and how large a speck of it is. */
	frost: number;
	/** How much its specks glint, from 0 to 1. */
	frostLight: number;
	frostSize: number;
}

export interface IGlassPane {
	/** From the glass's own space, in which `x` runs across the ribs, to the document's. */
	matrix: TMatrix;
	bounds: IBounds;
	start: number;
	end: number;
	/** Where the ribs meet, across all of `bounds`. */
	edges: number[];
	shape: TGlass["shape"];
	/** What makes it other than plain ribs from side to side, which strips of the picture can show. */
	more?: IGlassMore;
	bends: [number, number, number];
	shine: number;
	shade: number;
	/** How far the glass blurs what's behind it, in the document's px (what a glow's radius is). */
	blur: number;
	/** How far from its own place anything is seen, at most, in the document's px. */
	reach: number;
	box: IBounds;
	boxMatrix: TMatrix;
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

/** How much further one color is bent than the next where they're parted as far as they go. */
const MOST_PARTED = 0.2;
const UNEVEN_RIBS = 13;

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

/** Where rings end from the middle out; the first is a disc, as far out on its other side. */
const ringEdgesOf = (finish: TGlass, unit: number, furthest: number) => {
	const width = finish.size * unit;
	const edges = edgesOf(finish, unit, { minX: 0, maxX: furthest * 2 + width, minY: 0, maxY: 0 });
	// They're laid from the middle of what they cover, so they're moved back to start at its edge.
	const back = furthest;
	const out = edges.map((edge) => edge - back).filter((edge) => edge > width * 1e-6);

	return [-out[0], ...out];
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

/** How far the roughest frost scatters what's behind it, in px. */
const FROST_FAR = 70;

const isParted = ({ bends: [red, , blue] }: IGlassPane) => red !== blue;

/** The strips glass is, next to each other from where it starts to where it ends. */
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

	const isRings = finish.glass === "rings" && finish.rings.length > 0;
	const cutGlass = finish.glass === "ribbed" || finish.glass === "rings" ? null : finish.glass;
	const width = finish.size * unit;
	const reachOfSwing = finish.glass === "ribbed" ? finish.swing * width : 0;
	const into = invert(turned);
	const rings = isRings
		? finish.rings.map(({ x, y }) =>
				applyMatrix(into, [lerp(box.minX, box.maxX, x), lerp(box.minY, box.maxY, y)]),
			)
		: [];
	const furthest = Math.max(
		...rings.map(([x, y]) =>
			Math.hypot(
				Math.max(x - bounds.minX, bounds.maxX - x),
				Math.max(y - bounds.minY, bounds.maxY - y),
			),
		),
		0,
	);
	const edges = isRings
		? ringEdgesOf(finish, unit, furthest)
		: edgesOf(finish, unit, {
				...bounds,
				minX: bounds.minX - reachOfSwing * MOST_SWING,
				maxX: bounds.maxX + reachOfSwing * MOST_SWING,
			});
	const cutBy = cutGlass && CUTS[cutGlass];
	const cell: TVec = cutBy
		? [width * cutBy.width, width * cutBy.width * cutBy.tallness * finish.stretch]
		: [width, width];
	const frost = cutGlass === "frosted" ? lerp(0.25, 1, finish.frost) : finish.frost;
	const isPlain = !cutGlass && !isRings && reachOfSwing === 0 && frost === 0;
	const lightTurn = degToRad(finish.lightAngle - turn);
	const more: IGlassMore = {
		origin: middle,
		way: { reach: reachOfSwing, long: finish.swingLength * width, rings },
		cut: cutGlass && {
			glass: cutGlass,
			cell,
			seed: finish.seed,
			phase: mod(finish.shift, 1),
			variety: finish.variety,
			edgeWidth: finish.edgeWidth,
			rowShift: finish.rowShift,
			pointedness: finish.pointedness,
			facetCount: Math.round(finish.facetCount),
			rainAmount: finish.rainAmount,
			wind: finish.wind,
			light: [Math.cos(lightTurn), Math.sin(lightTurn)],
		},
		frost: frost * unit * FROST_FAR,
		frostLight: frost,
		frostSize: unit * (cutGlass === "frosted" ? finish.size / 28 : 2),
	};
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
			...(isPlain ? {} : { more }),
			bends: [bend * (1 - parted), bend, bend * (1 + parted)],
			shine,
			shade,
			blur: softness * unit * scale * 2 * (cutBy?.blur ?? 1),
			reach:
				(Math.abs(bend) *
					(1 + parted) *
					(cutGlass ? MOST_MOVED[cutGlass] * Math.max(...cell) : SEEN_AWAY[shape] * widest) +
					(frost * unit * FROST_FAR) / 2) *
				scale,
			box,
			boxMatrix: matrix,
			isSolid: !!sheet.ground,
		},
	};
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
