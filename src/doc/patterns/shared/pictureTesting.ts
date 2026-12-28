import { newEffect } from "#/doc/animation/effects";
import { repairDoc } from "#/doc/checking/repair";
import { type IDisplayList, type IDrawGroup, type IDrawItem } from "#/doc/display/drawList";
import { flattenCurve, nearestOnSegment } from "#/doc/geometry/bezier";
import { type TPath, type TSegment, transformPath } from "#/doc/geometry/path";
import type { TResolvedPaint } from "#/doc/look/paint";
import { ellipseShape, makeGroup, newDoc, newShape, polylineShape, rectShape } from "#/doc/makers";
import { DOCUMENT_ID, DocSchema, type TDoc } from "#/doc/schema";
import { type TKeyValue, type TTrack } from "#/doc/schema/animation";
import { PaintSchema, type TPaint } from "#/doc/schema/paint";
import { applyMatrix, boundsOf, distance, type IBounds, type TVec } from "#/lib/math";

/** For tests alone: what a picture should be once it's scaled or moved, and where two differ. */

/** A picture moved across the page, its size and background left as they are. */
export const shifted = (list: IDisplayList, [dx, dy]: TVec): IDisplayList => ({
	...list,
	groups: list.groups.map((group) => ({
		...group,
		...(group.clips && {
			clips: group.clips.map((clip) => transformPath(clip, [1, 0, 0, 1, dx, dy])),
		}),
		items: group.items.map((item) => {
			const [a, b, c, d, e, f] = item.matrix;

			return { ...item, matrix: [a, b, c, d, e + dx, f + dy] };
		}),
	})),
});

/** A picture's paths, widths and glows made `by` times as large: what scaling should draw. */
export const enlarged = (list: IDisplayList, by: number): IDisplayList => {
	const path = (one: TPath): TPath =>
		one.map((segment): TSegment => {
			if (segment[0] === "D") {
				const [, outline, size, spots, height] = segment;
				const places = spots.map((value) => value * by);

				return height === undefined
					? ["D", outline, size * by, places]
					: ["D", outline, size * by, places, height * by];
			}

			if (segment[0] === "R") {
				return ["R", segment[1].map((value) => value * by), segment[2]];
			}

			return segment.map((value) =>
				typeof value === "number" ? value * by : value,
			) as unknown as TSegment;
		});
	const paint = (one: TResolvedPaint): TResolvedPaint =>
		Object.fromEntries(
			Object.entries(one).map(([key, value]) => [
				key,
				["x1", "y1", "x2", "y2", "cx", "cy", "r", "far", "size"].includes(key)
					? (value as number) * by
					: value,
			]),
		) as TResolvedPaint;
	const item = (one: IDrawItem): IDrawItem => ({
		...one,
		path: path(one.path),
		matrix: one.matrix.map((value, i) => (i > 3 ? value * by : value)) as IDrawItem["matrix"],
		...(one.fill && { fill: { ...one.fill, paint: paint(one.fill.paint) } }),
		...(one.stroke && {
			stroke: {
				...one.stroke,
				paint: paint(one.stroke.paint),
				width: one.stroke.width * by,
				dash: one.stroke.dash && [one.stroke.dash[0] * by, one.stroke.dash[1] * by],
				dashOffset: one.stroke.dashOffset * by,
			},
		}),
		...(one.clip && { clip: path(one.clip) }),
	});
	const group = (one: IDrawGroup): IDrawGroup => ({
		...one,
		glow: one.glow && { ...one.glow, radius: one.glow.radius * by },
		...(one.clips && { clips: one.clips.map(path) }),
		items: one.items.map(item),
	});

	return {
		width: list.width * by,
		height: list.height * by,
		backdrop: list.backdrop.map(item),
		groups: list.groups.map(group),
	};
};

/**
 * Whether two values are colors too close to tell apart: one worked out from places (a facet's,
 * by how far its light is) can round to the next step when those places are a hair off, and by a
 * few when one of the places a spotlight's cone is asked at lies right on its edge.
 */
const isSameColor = (a: unknown, b: unknown) => {
	const channelsOf = (value: unknown) =>
		typeof value === "string" && /^#([0-9a-f]{2}){3,4}$/i.test(value)
			? (value.slice(1).match(/../g) ?? []).map((pair) => Number.parseInt(pair, 16))
			: [];
	const [ours, theirs] = [channelsOf(a), channelsOf(b)];

	return (
		ours.length > 0 &&
		ours.length === theirs.length &&
		ours.every((channel, i) => Math.abs(channel - theirs[i]) <= 4)
	);
};

/** Where two values first differ, in words, or null when they're the same within `within`. */
export const difference = (
	a: unknown,
	b: unknown,
	within: number,
	at = "",
	/** Where outlines can be seen; past a mask, how much of them is drawn goes by the size. */
	seen: IBounds | null = null,
): string | null => {
	if (typeof a === "number" && typeof b === "number") {
		return Math.abs(a - b) <= within + Math.abs(a) * 1e-5 ? null : `${at}: ${a} is not ${b}`;
	}

	if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
		return a === b || isSameColor(a, b) ? null : `${at}: ${String(a)} is not ${String(b)}`;
	}

	const keys = Object.keys(a);

	if (keys.length !== Object.keys(b).length) {
		// A curve is cut into more pieces the longer it is: the outline is the same, not its parts.
		return Array.isArray(a) && Array.isArray(b) && isPath(a) && isPath(b)
			? strayOf(a, b, at, seen)
			: `${at}: ${keys.length} parts, not ${Object.keys(b).length}`;
	}

	for (const key of keys) {
		const found = difference(
			(a as Record<string, unknown>)[key],
			(b as Record<string, unknown>)[key],
			within,
			`${at}.${key}`,
			seen,
		);

		if (found) {
			return found;
		}
	}

	return null;
};

const isPath = (value: unknown[]): value is TPath => Array.isArray(value[0]) && value[0][0] === "M";

/** A path's straight pieces, its curves cut finely. */
const piecesOf = (path: TPath): [TVec, TVec][] => {
	const pieces: [TVec, TVec][] = [];
	let from: TVec = [0, 0];
	let start: TVec = from;
	const to = (next: TVec) => {
		pieces.push([from, next]);
		from = next;
	};

	for (const segment of path) {
		if (segment[0] === "M") {
			from = [segment[1], segment[2]];
			start = from;
		} else if (segment[0] === "L") {
			to([segment[1], segment[2]]);
		} else if (segment[0] === "C") {
			const [, x1, y1, x2, y2, x, y] = segment;

			for (const spot of flattenCurve([from, [x1, y1], [x2, y2], [x, y]], 12).slice(1)) {
				to(spot);
			}
		} else if (segment[0] === "Z") {
			to(start);
		}
	}

	return pieces;
};

/** How far one outline can leave another by a finer cut alone. */
const MOST_STRAY = 0.6;

/** How far the outline whose pieces these are is from each of some spots, at the most. */
const farthestFrom = (pieces: [TVec, TVec][], spots: TVec[]) => {
	// Looked up by squares of the page, each piece in every one it's near, since a picture made
	// of lines has outlines of many thousand pieces.
	const side = 8;
	const near = new Map<string, [TVec, TVec][]>();

	for (const piece of pieces) {
		const { minX, minY, maxX, maxY } = boundsOf(piece);
		const [right, bottom] = [maxX + MOST_STRAY, maxY + MOST_STRAY].map((end) =>
			Math.floor(end / side),
		);

		for (let i = Math.floor((minX - MOST_STRAY) / side); i <= right; i++) {
			for (let j = Math.floor((minY - MOST_STRAY) / side); j <= bottom; j++) {
				const key = `${i},${j}`;
				const known = near.get(key);

				if (known) {
					known.push(piece);
				} else {
					near.set(key, [piece]);
				}
			}
		}
	}

	const awayFrom = (some: [TVec, TVec][], spot: TVec) =>
		some.reduce(
			(least, [p, q]) => Math.min(least, distance(nearestOnSegment(p, q, spot).point, spot)),
			Number.POSITIVE_INFINITY,
		);

	return spots.reduce((most, spot) => {
		const here = near.get(`${Math.floor(spot[0] / side)},${Math.floor(spot[1] / side)}`) ?? [];
		const away = awayFrom(here, spot);

		// None in its square is close enough: how far it is, is asked of them all.
		return Math.max(most, away < MOST_STRAY ? away : awayFrom(pieces, spot));
	}, 0);
};

/** Says so when either outline leaves the other by more than a finer cut can account for. */
const strayOf = (a: TPath, b: TPath, at: string, seen: IBounds | null): string | null => {
	const [ours, theirs] = [piecesOf(a), piecesOf(b)];
	const isSeen = ([x, y]: TVec) =>
		!seen || (x >= seen.minX && x <= seen.maxX && y >= seen.minY && y <= seen.maxY);
	const stray = Math.max(
		farthestFrom(theirs, ours.map(([spot]) => spot).filter(isSeen)),
		farthestFrom(ours, theirs.map(([spot]) => spot).filter(isSeen)),
	);

	return stray < MOST_STRAY ? null : `${at}: the outlines are ${stray.toFixed(2)} apart`;
};

/**
 * What's drawn in pieces, as many as its size asks for (a trail's bands, an edge gradient, a
 * spiral, a halftone's smallest dots). They're held to covering the same box here; that they
 * look the same is checked in pixels, in e2e/artboard.spec.ts.
 */
const isDrawnInPieces = (group: IDrawGroup) =>
	group.drawnWithId !== undefined || group.items.some((item) => item.clip);

export const boxOf = (group: IDrawGroup): number[] => {
	const spots = group.items.flatMap((item) =>
		(item.clip ?? item.path).flatMap((segment) =>
			segment[0] === "M" || segment[0] === "L"
				? [applyMatrix(item.matrix, [segment[1], segment[2]])]
				: [],
		),
	);
	const { minX, minY, maxX, maxY } = boundsOf(spots);

	return spots.length > 0 ? [minX, minY, maxX, maxY] : [];
};

/** The box a masked group shows in, or null for one with no mask. */
const seenOf = ({ clips }: IDrawGroup): IBounds | null => {
	const [first, ...rest] = (clips ?? []).map((clip) =>
		boundsOf(piecesOf(clip).map(([spot]) => spot)),
	);

	return first
		? rest.reduce(
				(box, next) => ({
					minX: Math.max(box.minX, next.minX),
					minY: Math.max(box.minY, next.minY),
					maxX: Math.min(box.maxX, next.maxX),
					maxY: Math.min(box.maxY, next.maxY),
				}),
				first,
			)
		: null;
};

/** Where two pictures first differ, in words, or null when they're the same. */
export const pictureDifference = (
	a: IDisplayList,
	b: IDisplayList,
	within: number,
	at: string,
	/** How far apart the boxes round what's drawn in pieces may be. */
	piecesWithin = 2,
) => {
	if (Math.abs(a.width - b.width) > 0.5 || Math.abs(a.height - b.height) > 0.5) {
		return `${at}: ${b.width} × ${b.height}`;
	}

	if (a.groups.length !== b.groups.length) {
		return `${at}: ${b.groups.length} groups, not ${a.groups.length}`;
	}

	for (const [i, group] of a.groups.entries()) {
		const where = `${at}, group ${i} (${group.shapeId})`;
		const found =
			difference(group, b.groups[i], within, where, seenOf(group)) &&
			(isDrawnInPieces(group)
				? difference(boxOf(group), boxOf(b.groups[i]), piecesWithin, where)
				: difference(group, b.groups[i], within, where, seenOf(group)));

		if (found) {
			return found;
		}
	}

	return difference(a.backdrop.slice(1), b.backdrop.slice(1), within, `${at}, the background`);
};

export const track = (
	shapeId: string,
	property: string,
	from: TKeyValue,
	to: TKeyValue,
): TTrack => ({
	id: `${shapeId}:${property}`,
	shapeId,
	property,
	keys: [
		{ id: `${shapeId}:${property}:a`, time: 0, value: from, ease: "linear" },
		{ id: `${shapeId}:${property}:b`, time: 3, value: to, ease: "easeInOut" },
	],
});

const PAINTS: TPaint[] = [
	PaintSchema.parse({ kind: "dots", color: "#ffffff", dotSpacing: 7 }),
	PaintSchema.parse({
		kind: "hatch",
		color: "#ffffff",
		lineSpacing: 9,
		lineWidth: 2,
		isCrossed: true,
	}),
	PaintSchema.parse({ kind: "grain", color: "#ffffff", grainSize: 1.5 }),
	PaintSchema.parse({
		kind: "edge",
		edgeReach: 12,
		stops: [
			{ offset: 0, color: "#ff0000" },
			{ offset: 1, color: "#0000ff" },
		],
	}),
	PaintSchema.parse({
		kind: "conic",
		gradientTurns: 2,
		stops: [
			{ offset: 0, color: "#ff0000" },
			{ offset: 1, color: "#0000ff" },
		],
	}),
];

/** A document with something of nearly everything that has a size, still and moving. */
export const everything = (): TDoc => {
	const line = polylineShape(
		[
			[100, 300],
			[250, 180],
			[420, 330],
			[600, 200],
		],
		false,
	);
	line.id = "line";
	line.stroke = { ...line.stroke, width: 5, dashLength: 14, dashGap: 6, dashOffset: 3 };
	line.effects = [
		{ ...newEffect("flow"), id: "flow" },
		{ ...newEffect("wave"), id: "wave" },
	];
	const profiled = polylineShape(
		[
			[80, 420],
			[300, 380],
			[520, 440],
		],
		false,
	);
	profiled.id = "profiled";
	profiled.stroke = {
		...profiled.stroke,
		width: 18,
		widthProfile: [
			[0, 0],
			[0.5, 1],
			[1, 0.2],
		],
	};
	const stamped = polylineShape(
		[
			[60, 60],
			[300, 90],
			[700, 70],
		],
		false,
	);
	stamped.id = "stamped";
	stamped.stamps = {
		...stamped.stamps,
		enabled: true,
		sourceId: "box",
		spacing: 37,
		offset: 8,
		scatter: 11,
		flowLaps: 1,
	};
	const box = { ...rectShape(200, 200, 100, 60), id: "box" };
	box.cornerRadius = 14;
	box.points[0].cornerRadius = 5;
	box.glow = { ...box.glow, enabled: true, radius: 22 };
	box.transform = { x: 40, y: -30, rotation: 20, scaleX: 1.5, scaleY: 0.7 };
	box.effects = [
		{ ...newEffect("float"), id: "float" },
		{ ...newEffect("wiggle"), id: "wiggle" },
		{ ...newEffect("sway"), id: "sway" },
	];
	const rider = { ...ellipseShape(15, 15, 15, 15), id: "rider" };
	rider.follow = DocSchema.shape.shapes.unwrap().element.shape.follow.parse({
		lineId: "line",
		offset: [6, -9],
		trail: { enabled: true, length: 120, width: 9 },
	});
	const lamp = { ...ellipseShape(520, 60, 20, 20), id: "lamp" };
	lamp.light = {
		...lamp.light,
		reach: 260,
		cone: { ...lamp.light.cone, enabled: true, beam: 0.6 },
	};
	const lit = { ...rectShape(400, 100, 300, 300), id: "lit" };
	lit.fill = { kind: "solid", color: "#4080c0" };
	lit.facets = { ...lit.facets, enabled: true, lightIds: ["lamp"], lightReach: 300 };
	const dots = {
		...newShape(),
		id: "dots",
		points: [
			{ id: "d1", x: 20, y: 30, isDot: true, cornerRadius: null },
			{ id: "d2", x: 60, y: 90, isDot: true, cornerRadius: null },
		],
	};
	dots.dots = { ...dots.dots, enabled: true, size: 9 };
	dots.symmetry = { ...dots.symmetry, kind: "radial", copyCount: 5 };
	const painted = PAINTS.map((fill, i) => {
		const shape = {
			...rectShape(40 + i * 140, 460, 110, 100),
			id: `painted-${fill.kind}`,
		};
		shape.fill = fill;

		return shape;
	});
	const group = makeGroup("Pair", { id: "pair" });
	group.transform = { x: 12, y: 7, rotation: 8, scaleX: 1.1, scaleY: 1.1 };
	group.effects = [{ ...newEffect("float"), id: "gfloat" }];
	dots.groupId = "pair";
	lit.groupId = "pair";
	const doc = newDoc({
		width: 800,
		height: 600,
		shapes: [line, profiled, box, stamped, rider, lamp, dots, lit, ...painted],
		groups: [group],
	});
	doc.background = { ...doc.background, pattern: "hexagons", patternSize: 33 };
	doc.animation.duration = 4;
	doc.animation.tracks = [
		track("line", "stroke.width", 5, 11),
		track("line", "stroke.dashLength", 14, 25),
		track("line", `pt:${line.points[1].id}`, [250, 180], [270, 90]),
		track("line", "effects.wave.amount", 6, 18),
		track("line", "effects.flow.amount", 1, 3),
		track("box", "transform.x", 40, 140),
		track("box", "transform.scaleX", 1.5, 0.8),
		track("box", "origin", box.origin, [210, 210]),
		track("box", "glow.radius", 22, 45),
		track("box", "cornerRadius", 14, 3),
		track("box", "effects.sway.amount", 8, 30),
		track("rider", "follow.offset", [6, -9], [0, 20]),
		track("rider", "follow.trail.width", 9, 20),
		track("stamped", "stamps.offset", 8, 30),
		track("lamp", "light.reach", 260, 500),
		track("painted-dots", "fill", PAINTS[0], { ...PAINTS[0], dotSpacing: 15 } as TPaint),
		track("pair", "transform.y", 7, 60),
		track(DOCUMENT_ID, "background.patternSize", 33, 60),
	];

	return repairDoc(doc) as TDoc;
};
