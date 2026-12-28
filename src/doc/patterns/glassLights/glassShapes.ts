import { GLASS_SHAPES } from "#/doc/patterns/glassLights/glassLightSchema";
import { mod, seededRandom, TAU } from "#/lib/math";

import { throwOfId } from "../shared/parts";

/**
 * The outlines a piece of Glass lights can have. Each is how far out its rim is, by the way from its
 * middle, since its light is worked out so too: a new one is one more line in `OUTLINES`.
 */

export type TGlassShape = (typeof GLASS_SHAPES)[number];

export const GLASS_SHAPE_NAMES: Record<TGlassShape, string> = {
	bubble: "Bubble",
	triangle: "Triangle",
	square: "Square",
	star: "Star",
	flower: "Flower",
	heart: "Heart",
	drop: "Drop",
	blob: "Blob",
};

export const GLASS_SHAPE_OPTIONS = GLASS_SHAPES.map((value) => ({
	value,
	label: GLASS_SHAPE_NAMES[value],
}));

/** How many places on the way round an outline is worked out at. */
const PLACES = 720;

const UP = -TAU / 4;

/** Straight sides between corners that far out in turn, the first of them pointing up. */
const straight = (sides: number, corners: number[]) => (way: number) => {
	const slice = TAU / sides;
	const at = mod(way - UP, TAU);
	const side = Math.floor(at / slice);
	const from = at - side * slice;
	const [a, b] = [corners[side % corners.length], corners[(side + 1) % corners.length]];

	return (a * b * Math.sin(slice)) / (a * Math.sin(from) + b * Math.sin(slice - from));
};

/** An outline drawn as a line round the middle, met on the way out from it. */
const traced = (pointAt: (t: number) => [x: number, y: number]) => {
	const points = Array.from({ length: PLACES * 2 }, (_, i) => {
		const [x, y] = pointAt((i / (PLACES * 2)) * TAU);

		return { way: mod(Math.atan2(y, x), TAU), out: Math.hypot(x, y) };
	}).sort((a, b) => a.way - b.way);

	return (way: number) => {
		const at = mod(way, TAU);
		const next = points.findIndex((point) => point.way > at);
		const b = points[next === -1 ? 0 : next];
		const a = points.at(next === -1 ? -1 : next - 1) ?? b;
		const between = mod(b.way - a.way, TAU);

		return between === 0 ? b.out : a.out + ((b.out - a.out) * mod(at - a.way, TAU)) / between;
	};
};

/** Each outline, and how round its corners are, in degrees of the way round. */
const OUTLINES: Record<TGlassShape, { outAt: (way: number) => number; round: number }> = {
	bubble: { outAt: () => 1, round: 0 },
	triangle: { outAt: straight(3, [1]), round: 11 },
	square: { outAt: (way) => straight(4, [1])(way + TAU / 8), round: 9 },
	star: { outAt: straight(10, [1, 0.52]), round: 7 },
	flower: {
		outAt: (way) => 0.62 + 0.38 * Math.sqrt(Math.abs(Math.cos((way - UP) * 3))),
		round: 4,
	},
	heart: {
		outAt: traced((t) => [
			16 * Math.sin(t) ** 3,
			-(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) - 1,
		]),
		round: 11,
	},
	drop: {
		outAt: traced((t) => [Math.sin(t) * Math.sin(t / 2) ** 1.5 * 1.05, -Math.cos(t) * 1.25 - 0.3]),
		round: 3,
	},
	blob: {
		outAt: (way) =>
			1 +
			0.13 * Math.cos(way * 2 + 0.8) +
			0.1 * Math.cos(way * 3 + 2.1) +
			0.05 * Math.cos(way * 5 + 4),
		round: 0,
	},
};

/** An outline at every place, its corners rounded, and as large to look at as a round one. */
const workedOut = (shape: TGlassShape) => {
	const { outAt, round } = OUTLINES[shape];
	const sharp = Array.from({ length: PLACES }, (_, i) => outAt((i / PLACES) * TAU));
	const reach = Math.ceil((round * PLACES) / 360);
	const weights = Array.from(
		{ length: reach * 2 + 1 },
		(_, i) => 1 + Math.cos(((i - reach) / (reach + 1)) * Math.PI),
	);
	const all = weights.reduce((sum, weight) => sum + weight, 0);
	const soft = sharp.map(
		(_, i) =>
			weights.reduce((sum, weight, k) => sum + weight * sharp[mod(i + k - reach, PLACES)], 0) / all,
	);
	const area = soft.reduce((sum, out) => sum + out * out, 0) / PLACES;

	return Float64Array.from([...soft, soft[0]], (out) => out / Math.sqrt(area));
};

const kept = new Map<TGlassShape, Float64Array>();

/** How far out the rim of a shape is that way round, a round one's being 1. */
export const outlineOf = (shape: TGlassShape) => {
	const places = kept.get(shape) ?? workedOut(shape);
	kept.set(shape, places);

	return (way: number) => {
		const place = mod(way / TAU, 1) * PLACES;
		const before = Math.floor(place);

		return places[before] + (places[before + 1] - places[before]) * (place - before);
	};
};

/**
 * Where on the way round an outline needs its points, that many: as many for how far it goes as for
 * how much it bends, so that a tip has plenty and a straight side few.
 */
export const pointWaysOf = (shape: TGlassShape, count: number) => {
	const outAt = outlineOf(shape);
	const points = Array.from({ length: PLACES + 2 }, (_, i): [x: number, y: number] => {
		const way = (i / PLACES) * TAU;

		return [Math.cos(way) * outAt(way), Math.sin(way) * outAt(way)];
	});
	const steps = points.slice(1).map(([x, y], i) => [x - points[i][0], y - points[i][1]]);
	const gone = steps.slice(0, PLACES).map(([x, y]) => Math.hypot(x, y));
	const bends = steps.slice(0, PLACES).map(([x, y], i) => {
		const [nextX, nextY] = steps[i + 1];

		return Math.abs(Math.atan2(x * nextY - y * nextX, x * nextX + y * nextY));
	});
	const [allGone, allBends] = [gone, bends].map((all) => all.reduce((sum, one) => sum + one, 0));
	const ways: number[] = [];
	let sum = 0;

	for (let i = 0; i < PLACES; i++) {
		const more = (gone[i] / allGone + bends[i] / allBends) / 2;

		while (ways.length < count && ways.length / count < sum + more) {
			ways.push(((i + (ways.length / count - sum) / more) / PLACES) * TAU);
		}

		sum += more;
	}

	return ways;
};

/** Which shape a piece has: its own, else the pattern's; when that's mixed, one thrown for it. */
export const glassShapeOf = (
	piece: { id: string; shape: TGlassShape | "auto" },
	{ shape, seed }: { shape: TGlassShape | "mixed"; seed: number },
): TGlassShape => {
	if (piece.shape !== "auto") {
		return piece.shape;
	}

	return shape === "mixed"
		? GLASS_SHAPES[
				Math.floor(
					seededRandom(throwOfId(piece.id) * 7919 + seed * 131 + 29)() * GLASS_SHAPES.length,
				)
			]
		: shape;
};
