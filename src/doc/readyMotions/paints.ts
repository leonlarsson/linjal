import { mixColors, shade, splitAlpha, withAlpha } from "#/lib/color";
import { applyMatrix, type IBounds, invert, lerp, type TVec } from "#/lib/math";

import { surfaceProperty } from "../animatable";
import { localBoundsOf, matrixOfShape } from "../displayList";
import { hasStops, mainColorOf } from "../paint";
import type { TPaint, TShape, TStrokePaint } from "../schema";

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
const litColor = (color: string, by: number) => {
	const { alpha } = splitAlpha(color);
	return withAlpha(mixColors(withAlpha(color, 1), "#ffffff", Math.min(by, 0.95)), alpha);
};

/** A paint with so much light on every colour in it. */
const litPaint = (paint: TPaint, by: number): TPaint =>
	hasStops(paint)
		? { ...paint, stops: paint.stops.map((stop) => ({ ...stop, color: litColor(stop.color, by) })) }
		: "color" in paint
			? ({ ...paint, color: litColor(paint.color, by) } as TPaint)
			: paint;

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

/** A linear paint whose colours lie along a stretch of the page, as a shape has it. */
const paintAlong = (
	shape: TShape,
	front: IFront,
	at: number,
	stops: { offset: number; color: string }[],
): TPaint => {
	const box = localBoundsOf(shape);
	const back = invert(matrixOfShape(shape));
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

/** Where along a front's way a shape begins and ends. */
const stretchOf = (shape: TShape, way: TVec): [number, number] => {
	const box = localBoundsOf(shape);
	const matrix = matrixOfShape(shape);
	const along = [
		[box.minX, box.minY],
		[box.maxX, box.minY],
		[box.maxX, box.maxY],
		[box.minX, box.maxY],
	].map((corner) => {
		const [x, y] = applyMatrix(matrix, corner as TVec);
		return x * way[0] + y * way[1];
	});
	return [Math.min(...along), Math.max(...along)];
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
	const [near, far] = stretchOf(shape, front.way);
	const share = (along: number) =>
		Math.min(Math.max((along - front.from) / (front.to - front.from), 0), 1);
	const [from, to] = [
		at + span * lerp(0.1, 0.9, share(near - front.band)),
		at + span * lerp(0.1, 0.9, share(far)),
	];
	const [before, after] = goesOut ? [1, 0] : [0, 1];
	return [
		{ at: from, value: before ? paint : fadedPaint(paint, 0), ease: "easeInOut" },
		{ at: to, value: after ? paint : fadedPaint(paint, 0) },
	];
};

/** Lightness past which a colour has no room to be lit: it's dimmed round the light instead. */
const LIGHT = 0.86;

/** A glint of light passing over a paint with a front, and the paint as it was before and after. */
export const glintedPaint = (
	shape: TShape,
	paint: TPaint,
	front: IFront,
	{ at, span, strength }: { at: number; span: number; strength: number },
	lightness: (color: string) => number,
): TPaintKeys => {
	if (paint.kind !== "solid") {
		const [near, far] = stretchOf(shape, front.way);
		const share = (along: number) =>
			Math.min(Math.max((along - front.from) / (front.to - front.from), 0), 1);
		const from = at + span * share(near - front.band * 0.7);
		const to = at + span * share(far);
		// No band of light can cross a gradient, so all of it lifts a little as the light goes by;
		// one that's pale already has nothing to show for it.
		return lightness(mainColorOf(paint)) > 0.8
			? []
			: [
					{ at: from, value: paint, ease: "easeInOut" },
					{ at: (from + to) / 2, value: litPaint(paint, 0.12 * strength), ease: "easeInOut" },
					{ at: Math.max(to, from + 0.05), value: paint },
				];
	}
	const { color } = paint;
	const light = lightness(color);
	const stops =
		light > LIGHT
			? [
					{ offset: 0, color },
					{ offset: 0.3, color: shade(color, -0.16 * strength) },
					{ offset: 0.5, color: shade(color, 0.1) },
					{ offset: 0.7, color: shade(color, -0.16 * strength) },
					{ offset: 1, color },
				]
			: [
					{ offset: 0, color },
					{ offset: 0.34, color: litColor(color, 0.12 * strength) },
					{ offset: 0.45, color: litColor(color, 0.72 * strength) },
					{ offset: 0.6, color: litColor(color, 0.72 * strength) },
					{ offset: 0.7, color: litColor(color, 0.12 * strength) },
					{ offset: 1, color },
				];
	return [
		{ at, value: paint, ease: "hold" },
		{ at: at + 0.001, value: paintAlong(shape, front, front.from, stops), ease: "linear" },
		{ at: at + span, value: paintAlong(shape, front, front.to, stops), ease: "hold" },
		{ at: at + span + 0.001, value: paint },
	];
};

/** A glint by itself, to pass over a shape on a see-through copy: for one whose own paints can't carry it. */
export const glintOver = (
	shape: TShape,
	front: IFront,
	{ at, span, strength }: { at: number; span: number; strength: number },
): TPaintKeys => {
	const light = (alpha: number) => withAlpha("#ffffff", Math.min(alpha * strength, 0.9));
	const stops = [
		{ offset: 0, color: light(0) },
		{ offset: 0.34, color: light(0.08) },
		{ offset: 0.45, color: light(0.42) },
		{ offset: 0.6, color: light(0.42) },
		{ offset: 0.7, color: light(0.08) },
		{ offset: 1, color: light(0) },
	];
	return [
		{ at, value: paintAlong(shape, front, front.from, stops), ease: "linear" },
		{ at: at + span, value: paintAlong(shape, front, front.to, stops) },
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
