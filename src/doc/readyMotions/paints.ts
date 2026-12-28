import { lightnessOf, mixColors, shade, splitAlpha, withAlpha } from "#/lib/color";
import { applyMatrix, type IBounds, invert, lerp, multiply, scaleOf, type TVec } from "#/lib/math";

import { surfaceProperty } from "../animation/animatable";
import { symmetryMatrices } from "../display/posed";
import { localBoundsOf } from "../display/reach";
import { curveOfEdge, pointOnCurve } from "../geometry/bezier";
import { hasStops, mainColorOf } from "../look/paint";
import { type TEaseCurve } from "../schema/animation";
import { type TPaint, type TStrokePaint } from "../schema/paint";
import { type TShape } from "../schema/shape";

import { placeOnPage } from "./parts";
import type { IMotionKey } from "./timing";

/** What light and wipes do to a drawing's own colours, whichever paint they're in. */

/** One paint of a shape that keyframes can drive, by its property. */
interface IPaintSlot {
	property: string;
	paint: TPaint;
}

/** Every paint a shape shows: its fill, each surface with a fill of its own, its stroke. */
export const paintsOf = (shape: TShape): IPaintSlot[] => [
	...(shape.fill ? [{ property: "fill", paint: shape.fill }] : []),
	...Object.entries(shape.surfaces).flatMap(([key, paint]) =>
		paint ? [{ property: surfaceProperty(key), paint }] : [],
	),
	...(shape.stroke.enabled && shape.stroke.width > 0
		? [{ property: "stroke.paint", paint: shape.stroke.paint as TPaint }]
		: []),
];

/** More paints than this in one shape (a mesh of triangles) aren't keyframed one by one: it moves as a whole. */
const MOST_PAINTS = 48;

export const isMesh = (shape: TShape) => paintsOf(shape).length > MOST_PAINTS;

/** Whether all a shape shows is in its paints, so they're enough to make it come and go. */
export const isAllPaint = (shape: TShape) =>
	!isMesh(shape) &&
	!shape.facets.enabled &&
	!shape.dots.enabled &&
	!shape.stamps.enabled &&
	!shape.glow.enabled &&
	shape.edges.every((edge) => edge.color === null);

/** A shape's outline to lay light over it with: nothing of its own shows, and it's no text or linked copy. */
export const bareCopyOf = (shape: TShape): TShape => ({
	...shape,
	fill: null,
	surfaces: {},
	facets: { ...shape.facets, enabled: false },
	dots: { ...shape.dots, enabled: false },
	stamps: { ...shape.stamps, enabled: false },
	glow: { ...shape.glow, enabled: false },
	text: null,
	linkId: null,
	follow: shape.follow && { ...shape.follow, trail: { ...shape.follow.trail, enabled: false } },
});

/** A paint with every colour in it as see-through as `share` says: 0 is nothing, 1 as it was. */
export const fadedPaint = (paint: TPaint, share: number): TPaint => {
	const faded = (color: string) => withAlpha(color, splitAlpha(color).alpha * share);

	if (hasStops(paint)) {
		return { ...paint, stops: paint.stops.map((stop) => ({ ...stop, color: faded(stop.color) })) };
	}

	if ("backgroundColor" in paint) {
		return {
			...paint,
			color: faded(paint.color),
			backgroundColor: paint.backgroundColor && faded(paint.backgroundColor),
		};
	}

	return { ...paint, color: faded(paint.color) } as TPaint;
};

/** A colour with so much white light on it. */
export const litColor = (color: string, by: number) => {
	const { alpha } = splitAlpha(color);

	return withAlpha(mixColors(withAlpha(color, 1), "#ffffff", Math.min(by, 0.95)), alpha);
};

/** A straight front that crosses the page: which way it goes, and how far along that way it is. */
export interface IFront {
	/** One px along the way it goes. */
	way: TVec;
	/** From where it begins (its far side) to where it's gone by (its near side), along that way. */
	from: number;
	to: number;
	/** How wide it is, from where it starts to show to where it's through. */
	band: number;
}

/** The front that passes over a box in a direction, in degrees. */
export const frontOver = (box: IBounds, angle: number, band: number): IFront => {
	const way: TVec = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
	const reaches = [
		[box.minX, box.minY],
		[box.maxX, box.minY],
		[box.maxX, box.maxY],
		[box.minX, box.maxY],
	].map(([x, y]) => x * way[0] + y * way[1]);

	return { way, band, from: Math.min(...reaches) - band, to: Math.max(...reaches) };
};

/** The front that passes over shapes in a direction: it starts right at the first of them, not at the corner of a box. */
export const frontAcross = (shapes: TShape[], angle: number, band: number): IFront => {
	const front = frontOver({ minX: 0, minY: 0, maxX: 0, maxY: 0 }, angle, band);
	const all = shapes.map((shape) => stretchOf(shape, front.way));

	return all.length === 0
		? front
		: {
				...front,
				from: Math.min(...all.map(([near]) => near)) - band,
				to: Math.max(...all.map(([, far]) => far)),
			};
};

/** A linear paint whose colours lie along a stretch of the page, as a shape has it. */
const paintAlong = (
	shape: TShape,
	front: IFront,
	at: number,
	stops: { offset: number; color: string }[],
): TPaint => {
	const box = localBoundsOf(shape);
	const back = invert(placeOnPage(shape));
	const shareAt = (along: number): TVec => {
		const [x, y] = applyMatrix(back, [front.way[0] * along, front.way[1] * along]);

		return [
			(x - box.minX) / (box.maxX - box.minX || 1),
			(y - box.minY) / (box.maxY - box.minY || 1),
		];
	};

	return {
		kind: "linear",
		stops,
		gradientAngle: 0,
		gradientLine: [shareAt(at), shareAt(at + front.band)],
		span: "shape",
		perSurface: null,
	};
};

/** When a front reaches a shape and when it has left it, as shares of the time it takes to cross. */
export const passingOf = (shape: TShape, front: IFront): [number, number] => {
	const [near, far] = stretchOf(shape, front.way);
	const share = (along: number) =>
		Math.min(Math.max((along - front.from) / (front.to - front.from), 0), 1);

	return [share(near - front.band), share(far)];
};

/** Where along a front's way a shape begins and ends: a circle no sooner than it's there, whatever its box. */
const stretchOf = (shape: TShape, way: TVec): [number, number] => {
	// Each copy a mirror or a turn makes of it counts too.
	const matrices = symmetryMatrices(shape).map((copy) => multiply(placeOnPage(shape), copy));
	let [near, far] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
	const take = (spot: TVec) => {
		for (const matrix of matrices) {
			const [x, y] = applyMatrix(matrix, spot);
			const along = x * way[0] + y * way[1];
			near = Math.min(near, along);
			far = Math.max(far, along);
		}
	};
	const points = new Map(shape.points.map((point) => [point.id, point]));

	for (const edge of shape.edges) {
		const [a, b] = [points.get(edge.a), points.get(edge.b)];

		if (!a || !b) {
			continue;
		}

		const curve = curveOfEdge(edge, [a.x, a.y], [b.x, b.y]);
		const steps = edge.handleA || edge.handleB ? 6 : 1;

		for (let i = 0; i <= steps; i++) {
			take(pointOnCurve(curve, i / steps));
		}
	}

	if (near > far) {
		const { minX, minY, maxX, maxY } = localBoundsOf(shape);
		take([minX, minY]);
		take([maxX, minY]);
		take([maxX, maxY]);
		take([minX, maxY]);
	}

	const line =
		shape.stroke.enabled && !shape.dots.enabled
			? (shape.stroke.width / 2) * scaleOf(placeOnPage(shape))
			: 0;

	return [near - line, far + line];
};

type TPaintKeys = IMotionKey<TPaint | TStrokePaint>[];

/**
 * A paint uncovered by a front as it passes (or covered, going out). What's one colour has a
 * soft edge that lies the same way across everything; what's a gradient already fades as the
 * front goes over it.
 */
export const wipedPaint = (
	shape: TShape,
	paint: TPaint,
	front: IFront,
	{
		at,
		span,
		ease,
		goesOut,
	}: { at: number; span: number; ease: IMotionKey["ease"]; goesOut: boolean },
): TPaintKeys => {
	if (paint.kind === "solid") {
		const clear = fadedPaint(paint, 0) as typeof paint;
		const stops = goesOut
			? [
					{ offset: 0, color: clear.color },
					{ offset: 1, color: paint.color },
				]
			: [
					{ offset: 0, color: paint.color },
					{ offset: 1, color: clear.color },
				];
		const first = { at, value: paintAlong(shape, front, front.from, stops), ease };
		const last = { at: at + span, value: paintAlong(shape, front, front.to, stops) };

		return goesOut
			? [{ at, value: paint, ease: "hold" }, { ...first, at: at + 0.001 }, last]
			: [first, { ...last, ease: "hold" }, { at: at + span + 0.001, value: paint }];
	}

	const [from, to] = passingOf(shape, front).map((share) => at + span * lerp(0.1, 0.9, share));
	const [before, after] = goesOut ? [1, 0] : [0, 1];

	return [
		{ at: from, value: before ? paint : fadedPaint(paint, 0), ease: "easeInOut" },
		{ at: to, value: after ? paint : fadedPaint(paint, 0) },
	];
};

/** Lightness past which a colour has no room to be lit: it's shaded on both sides of the light. */
const PALE = 0.925;

/**
 * A glint across its band, from the side it leaves behind to the side it comes with: a thin
 * streak that follows a broad one, each with a clean edge, as light slides over something
 * polished. How much of the light there is at each place, and how much shade on what's pale.
 */
const GLINT = [
	{ offset: 0, light: 0, shade: 0 },
	{ offset: 0.1, light: 0, shade: 0.55 },
	{ offset: 0.14, light: 0.52, shade: 0 },
	{ offset: 0.2, light: 0.52, shade: 0 },
	{ offset: 0.24, light: 0.08, shade: 1 },
	{ offset: 0.36, light: 0.08, shade: 1 },
	{ offset: 0.42, light: 0.76, shade: 0 },
	{ offset: 0.66, light: 0.76, shade: 0 },
	{ offset: 0.74, light: 0.1, shade: 1 },
	{ offset: 1, light: 0, shade: 0 },
];

/** How a glint's front moves on: it slides in, crosses and is gone, never quite evenly. */
const GLINT_EASE: TEaseCurve = [0.32, 0.22, 0.56, 0.92];

/**
 * One band of light over everything: the same place on the page and the same moment whichever
 * shape it's crossing. A plain colour is lit itself; anything else gets the light on a see-through
 * copy laid over it (`overlay`), which comes to the same colours. What's pale and has nothing
 * under it to catch the light (`shades`) shows it by the shade beside it.
 */
export const glintedPaint = (
	shape: TShape,
	paint: TPaint,
	front: IFront,
	{
		at,
		span,
		strength,
		overlay,
		shades,
	}: { at: number; span: number; strength: number; overlay: boolean; shades: boolean },
): TPaintKeys => {
	const color = mainColorOf(paint);
	const solid = withAlpha(color, 1);
	const isPale = shades && lightnessOf(solid) > PALE;
	const dark = shade(solid, -0.42);
	const stops = GLINT.map(({ offset, light, shade: dim }) => {
		const lit = Math.min(light * strength, 0.95);
		const dimmed = isPale ? Math.min(dim * 0.62 * strength, 0.9) : 0;

		return {
			offset,
			color: overlay
				? dimmed > lit
					? withAlpha(dark, dimmed)
					: withAlpha("#ffffff", lit)
				: dimmed > lit
					? withAlpha(mixColors(solid, dark, dimmed), splitAlpha(color).alpha)
					: litColor(color, lit),
		};
	});
	const first = { value: paintAlong(shape, front, front.from, stops), ease: GLINT_EASE };
	const last = { at: at + span, value: paintAlong(shape, front, front.to, stops) };

	return overlay
		? [{ at, ...first }, last]
		: [
				{ at, value: paint, ease: "hold" },
				{ at: at + 0.001, ...first },
				{ ...last, ease: "hold" },
				{ at: at + span + 0.001, value: paint },
			];
};

/** A fill that rises in a shape like water, its surface soft, or sinks again. */
export const floodedPaint = (
	shape: TShape,
	paint: TPaint,
	box: IBounds,
	turn: { at: number; span: number; goesOut: boolean; ease: IMotionKey["ease"] },
): TPaintKeys =>
	paint.kind === "solid"
		? wipedPaint(
				shape,
				paint,
				frontOver(box, turn.goesOut ? 90 : -90, Math.max((box.maxY - box.minY) * 0.06, 1)),
				turn,
			)
		: [
				{
					at: turn.at,
					value: turn.goesOut ? paint : fadedPaint(paint, 0),
					ease: "easeInOut",
				},
				{ at: turn.at + turn.span, value: turn.goesOut ? fadedPaint(paint, 0) : paint },
			];
