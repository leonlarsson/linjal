import { rotateHue } from "#/lib/color";
import { centerOf, clamp, degToRad, type IBounds, lerp, mod, TAU, type TVec } from "#/lib/math";

import { polygonPath, type TPath } from "../geometry/path";
import type { IPixelPicture } from "../pixels/draw";
import { type TGradientStop, type TPaint, type TPaintSpan } from "../schema/paint";

import { colorAtOffset } from "./gradientStops";
import type { ISpeckLook } from "./specks";

/** A paint worked out for one place: a colour, or a gradient with its real coordinates. */
export type TResolvedPaint =
	| { kind: "solid"; color: string }
	| { kind: "linear"; x1: number; y1: number; x2: number; y2: number; stops: TGradientStop[] }
	| { kind: "radial"; cx: number; cy: number; r: number; stops: TGradientStop[] }
	| {
			kind: "conic";
			cx: number;
			cy: number;
			/** Where its first colour lies, in radians. */
			angle: number;
			/** How far from its middle it has to reach to cover what it's laid across. */
			far: number;
			stops: TGradientStop[];
	  }
	| {
			kind: "grain";
			color: string;
			backgroundColor: string | null;
			/** One speck's size on the page: the tile is drawn this many times its own size. */
			size: number;
			strength: number;
			seed: number;
	  }
	| ISpecksPaint
	| IPixelsPaint;

/**
 * Specks from a tile (`doc/look/specks.ts`): only finishes draw with them, so no document holds one.
 * `size` is one place's size on the page, and `x` and `y` how far the whole tile is moved there.
 */
export interface ISpecksPaint extends ISpeckLook {
	kind: "specks";
	size: number;
	x: number;
	y: number;
}

/** A pixel picture laid across a box: only a shape's `pixels` gives one, so no document holds one. */
export interface IPixelsPaint {
	kind: "pixels";
	picture: IPixelPicture;
	x: number;
	y: number;
	width: number;
	height: number;
	/** Whether what it fills is that very box, so nothing of it is cut away. */
	isWhole: boolean;
}

/** The paints that are gradients: colors at stops, laid along a line, out from a middle or round one. */
export type TGradientPaint = Extract<TPaint, { kind: "linear" | "radial" | "conic" }>;

export const isGradient = (paint: TPaint | null | undefined): paint is TGradientPaint =>
	!!paint && (paint.kind === "linear" || paint.kind === "radial" || paint.kind === "conic");

/** The edge gradient: colors run in from the outline (`edgePieces()`). */
export type TEdgePaint = Extract<TPaint, { kind: "edge" }>;

/**
 * The paints that have stops: the gradients and the edge gradient. The edge gradient isn't one
 * of the gradients, as it isn't laid across a box: no handles on the canvas, no flat colour
 * per surface.
 */
export type TStopsPaint = TGradientPaint | TEdgePaint;

export const hasStops = (paint: TPaint | null | undefined): paint is TStopsPaint =>
	isGradient(paint) || paint?.kind === "edge";

export const tint = (color: string, hueShift: number) =>
	hueShift === 0 ? color : rotateHue(color, hueShift);

const tintStops = (stops: TGradientStop[], hueShift: number) =>
	hueShift === 0 ? stops : stops.map((stop) => ({ ...stop, color: tint(stop.color, hueShift) }));

/** The colour at a gradient's end: an edge gradient's across the inside. */
const lastStopColor = (stops: TGradientStop[]) =>
	[...stops].sort((a, b) => a.offset - b.offset).at(-1)?.color ?? "#000000";

/**
 * What a paint is laid across: a surface by itself or the whole shape. A colour and grain
 * don't depend on a box, so they're the same either way and are drawn as one across the shape.
 */
export const spanOfPaint = (paint: TPaint): TPaintSpan => ("span" in paint ? paint.span : "shape");

/** A colour, or a gradient laid across `box`. Patterns give their main colour (see `patternOf`). */
export const resolvePaint = (paint: TPaint, box: IBounds, hueShift: number): TResolvedPaint => {
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const [cx, cy] = centerOf(box);

	switch (paint.kind) {
		case "linear": {
			if (paint.gradientLine) {
				const [[x1, y1], [x2, y2]] = paint.gradientLine;

				return {
					kind: "linear",
					x1: box.minX + width * x1,
					y1: box.minY + height * y1,
					x2: box.minX + width * x2,
					y2: box.minY + height * y2,
					stops: tintStops(paint.stops, hueShift),
				};
			}

			const angle = degToRad(paint.gradientAngle);
			const dx = Math.cos(angle);
			const dy = Math.sin(angle);
			// Far enough each way that the box's corners get the first and last colours.
			const reach = (Math.abs(dx) * width + Math.abs(dy) * height) / 2;

			return {
				kind: "linear",
				x1: cx - dx * reach,
				y1: cy - dy * reach,
				x2: cx + dx * reach,
				y2: cy + dy * reach,
				stops: tintStops(paint.stops, hueShift),
			};
		}
		case "radial":
			return {
				kind: "radial",
				cx: box.minX + width * paint.gradientCenter[0],
				cy: box.minY + height * paint.gradientCenter[1],
				r: Math.max(Math.max(width, height) * paint.gradientRadius, 0.01),
				stops: tintStops(paint.stops, hueShift),
			};
		case "conic": {
			if (paint.gradientTurns !== 0) {
				// A spiral is drawn in pieces (`spiralPieces`), not as one paint: where one colour is wanted, its middle one.
				return { kind: "solid", color: tint(colorAtOffset(paint.stops, 0.5), hueShift) };
			}

			const conic = conicOf(paint, box);

			return {
				kind: "conic",
				cx: conic.cx,
				cy: conic.cy,
				angle: conic.angle,
				far: farFrom(conic.cx, conic.cy, box),
				stops: tintStops(paint.stops, hueShift),
			};
		}
		case "edge":
			// Drawn in pieces (`edgePieces`): where one colour is wanted, the one across its inside.
			return { kind: "solid", color: tint(lastStopColor(paint.stops), hueShift) };
		case "grain":
			return {
				kind: "grain",
				color: tint(paint.color, hueShift),
				backgroundColor: paint.backgroundColor ? tint(paint.backgroundColor, hueShift) : null,
				size: paint.grainSize,
				strength: paint.grainStrength,
				seed: paint.grainSeed,
			};
		default:
			return { kind: "solid", color: tint(paint.color, hueShift) };
	}
};

/**
 * The line a gradient runs along in `box`: from its first colour to its last. For a radial one,
 * from its middle straight out to its edge.
 */
export const gradientAxisOf = (paint: TGradientPaint, box: IBounds): [TVec, TVec] => {
	if (paint.kind === "conic") {
		const { cx, cy, r, angle } = conicOf(paint, box);

		return [
			[cx, cy],
			[cx + Math.cos(angle) * r, cy + Math.sin(angle) * r],
		];
	}

	const resolved = resolvePaint(paint, box, 0);

	if (resolved.kind === "linear") {
		return [
			[resolved.x1, resolved.y1],
			[resolved.x2, resolved.y2],
		];
	}

	if (resolved.kind === "radial") {
		return [
			[resolved.cx, resolved.cy],
			[resolved.cx + resolved.r, resolved.cy],
		];
	}

	return [centerOf(box), centerOf(box)];
};

/**
 * How far along its stops a gradient is at a place, from 0 to 1, when it's laid across `box`.
 * The one answer every gradient gives, whichever way it runs: what draws a surface flat and
 * what cuts a conic into pieces both ask it.
 */
export const shareOfGradientAt = (paint: TGradientPaint, box: IBounds, at: TVec): number => {
	if (paint.kind === "conic") {
		return shareOfSpiralAt(conicOf(paint, box), at[0], at[1]);
	}

	const resolved = resolvePaint(paint, box, 0);

	if (resolved.kind === "linear") {
		const dx = resolved.x2 - resolved.x1;
		const dy = resolved.y2 - resolved.y1;
		const along =
			((at[0] - resolved.x1) * dx + (at[1] - resolved.y1) * dy) / (dx * dx + dy * dy || 1);

		return Math.min(Math.max(along, 0), 1);
	}

	if (resolved.kind === "radial") {
		return Math.min(Math.hypot(at[0] - resolved.cx, at[1] - resolved.cy) / resolved.r, 1);
	}

	return 0;
};

/**
 * A gradient's colour at a place. `stray` moves it along the stops from where it lies (a
 * surface's own variation): round and round on a spiral, no further than its ends on the others
 * (on a plain conic one too, or surfaces beside its seam would land on its far side).
 */
export const colorOfGradientAt = (
	paint: TGradientPaint,
	box: IBounds,
	at: TVec,
	hueShift = 0,
	stray = 0,
) => {
	const share = shareOfGradientAt(paint, box, at) + stray;
	const offset =
		paint.kind === "conic" && paint.gradientTurns !== 0
			? mod(share, 1)
			: Math.min(Math.max(share, 0), 1);

	return tint(colorAtOffset(paint.stops, offset), hueShift);
};

/** A conic gradient where it lies in `box`: its middle, the way its first colour points, its reach. */
export const conicOf = (paint: Extract<TPaint, { kind: "conic" }>, box: IBounds) => {
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;

	return {
		cx: box.minX + width * paint.gradientCenter[0],
		cy: box.minY + height * paint.gradientCenter[1],
		r: Math.max(Math.max(width, height) * paint.gradientRadius, 0.01),
		angle: degToRad(paint.gradientAngle),
		turns: paint.gradientTurns,
	};
};

/** How many wedges a conic gradient is cut into where nothing draws one whole (SVG). */
const WEDGES = 360;

/** And for a line, which shows only a sliver of each: enough that each is a few px long on it. */
export const wedgesOfLine = (
	path: TPath,
	{ cx, cy }: Extract<TResolvedPaint, { kind: "conic" }>,
) => {
	const [first] = path;
	const out = first?.[0] === "M" ? Math.hypot(first[1] - cx, first[2] - cy) : 0;

	return Math.round(clamp((out * TAU) / 5, 48, WEDGES));
};

/** A spiral's wedges each carry a gradient of their own, so there are fewer of them. */
const SPIRAL_WEDGES = 240;

/** The most stops a wedge of a spiral is given along its length. */
const MOST_SPIRAL_STOPS = 400;

/** From a spot to the farthest corner of a box, and a little past it. */
const farFrom = (cx: number, cy: number, box: IBounds) =>
	Math.max(
		Math.hypot(box.minX - cx, box.minY - cy),
		Math.hypot(box.maxX - cx, box.minY - cy),
		Math.hypot(box.maxX - cx, box.maxY - cy),
		Math.hypot(box.minX - cx, box.maxY - cy),
		0.01,
	) * 1.02;

/** A wedge round a middle, from its point out past `far`. `overlap` widens it under the next one. */
const wedgePath = (
	cx: number,
	cy: number,
	far: number,
	from: number,
	step: number,
	overlap: number,
): TPath => {
	// A wedge's outer corners lie outside the circle that its flat side would otherwise cut.
	const out = far / Math.cos(step / 2);
	const to = from + step * overlap;

	return [
		["M", cx, cy],
		["L", cx + Math.cos(from) * out, cy + Math.sin(from) * out],
		["L", cx + Math.cos(to) * out, cy + Math.sin(to) * out],
		["Z"],
	];
};

/**
 * A conic gradient as wedges of one colour each, for what can't draw one whole. They don't
 * overlap, so whoever draws them must draw them without smoothing their edges, or a
 * hairline shows between each pair.
 */
export const conicWedges = (paint: Extract<TResolvedPaint, { kind: "conic" }>, count = WEDGES) => {
	const step = TAU / count;

	return Array.from({ length: count }, (_, wedge) => ({
		path: wedgePath(paint.cx, paint.cy, paint.far, paint.angle + wedge * step, step, 1),
		color: colorAtOffset(paint.stops, (wedge + 0.5) / count),
	}));
};

/**
 * How far along its stops a spiral is at a place, from 0 to 1: round its middle, and
 * further round the further out.
 */
export const shareOfSpiralAt = (
	spiral: { cx: number; cy: number; angle: number; turns: number; r: number },
	x: number,
	y: number,
) => {
	const round = (Math.atan2(y - spiral.cy, x - spiral.cx) - spiral.angle) / TAU;

	return mod(round + (spiral.turns * Math.hypot(x - spiral.cx, y - spiral.cy)) / spiral.r, 1);
};

const isSeeThrough = (color: string) => color.length === 9 && color.slice(7).toLowerCase() !== "ff";

/**
 * A spiral as pieces to draw clipped to what it fills: wedges round its middle that reach
 * past `box`, each a gradient out from the middle that starts a little further round than
 * the last. Nothing draws a spiral, so it's built from what the canvas and SVG both have.
 */
export const spiralPieces = (
	paint: Extract<TPaint, { kind: "conic" }>,
	box: IBounds,
	hueShift: number,
): { path: TPath; paint: TResolvedPaint }[] => {
	const { cx, cy, r, angle, turns } = conicOf(paint, box);
	const far = farFrom(cx, cy, box);
	const wedges = SPIRAL_WEDGES;
	const step = TAU / wedges;
	// Each reaches a little under the next, which covers the hairline between two of them;
	// not where a colour is see-through, since there the overlap would show twice as strong.
	const overlap = paint.stops.some((stop) => isSeeThrough(stop.color)) ? 1 : 1.35;
	// How far the colours have gone round by the time they're `far` out.
	const roundAtFar = (turns * far) / r;
	const sorted = [...paint.stops].sort((one, other) => one.offset - other.offset);

	return Array.from({ length: wedges }, (_, wedge) => {
		const path = wedgePath(cx, cy, far, angle + wedge * step, step, overlap);
		const round = (wedge + 0.5) / wedges;
		// Out along a wedge the colours run through the stops at an even pace, over and over:
		// a gradient out from the middle with each stop wherever the wedge comes to it.
		const stops: TGradientStop[] = [];
		const add = (offset: number, share: number) =>
			stops.push({
				offset: Math.min(Math.max(offset, 0), 1),
				color: tint(colorAtOffset(paint.stops, share), hueShift),
			});
		const forward = roundAtFar > 0;
		const [low, high] = forward ? [round, round + roundAtFar] : [round + roundAtFar, round];
		const passed: { share: number; at: number }[] = [];

		for (
			let whole = Math.floor(low);
			whole <= Math.floor(high) && passed.length < MOST_SPIRAL_STOPS;
			whole++
		) {
			for (const stop of sorted) {
				const share = whole + stop.offset;

				if (share > low && share < high) {
					passed.push({ share, at: stop.offset });
				}
			}
		}

		if (!forward) {
			passed.reverse();
		}

		add(0, mod(round, 1));

		for (const { share, at } of passed) {
			add((share - round) / roundAtFar, at);
		}

		add(1, mod(round + roundAtFar, 1));

		return { path, paint: { kind: "radial", cx, cy, r: far, stops } };
	});
};

/** A pattern, as paths to draw clipped to what it fills. */
export interface IPattern {
	backgroundColor: string | null;
	color: string;
	path: TPath;
	/** Set when the path is lines to stroke; otherwise it's shapes to fill. */
	lineWidth: number | null;
}

const MAX_PER_AXIS = 260;

/** The dots or lines of a pattern paint, laid across `box`; null for paints that aren't patterns. */
export const patternOf = (paint: TPaint, box: IBounds, hueShift: number): IPattern | null => {
	if (paint.kind !== "dots" && paint.kind !== "hatch") {
		return null;
	}

	const center = centerOf(box);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const reach = Math.hypot(width, height) / 2;
	const path: TPath = [];
	const common = {
		backgroundColor: paint.backgroundColor ? tint(paint.backgroundColor, hueShift) : null,
		color: tint(paint.color, hueShift),
	};

	if (paint.kind === "dots") {
		const spacing = Math.max(paint.dotSpacing, (reach * 2) / MAX_PER_AXIS);
		const grid = degToRad(paint.gridAngle);
		const cos = Math.cos(grid);
		const sin = Math.sin(grid);
		const fade = degToRad(paint.fadeAngle);
		const fadeX = Math.cos(fade);
		const fadeY = Math.sin(fade);
		const fadeReach = (Math.abs(fadeX) * width + Math.abs(fadeY) * height) / 2 || 1;
		const count = Math.ceil(reach / spacing) + 1;

		for (let i = -count; i <= count; i++) {
			for (let j = -count; j <= count; j++) {
				const x = center[0] + (i * cos - j * sin) * spacing;
				const y = center[1] + (i * sin + j * cos) * spacing;

				if (
					x < box.minX - spacing ||
					x > box.maxX + spacing ||
					y < box.minY - spacing ||
					y > box.maxY + spacing
				) {
					continue;
				}

				const along = ((x - center[0]) * fadeX + (y - center[1]) * fadeY) / fadeReach;
				const share = lerp(
					paint.dotSizeShare,
					paint.dotSizeShareAtEnd,
					Math.min(Math.max((along + 1) / 2, 0), 1),
				);
				const radius = (share * spacing) / 2;

				if (radius > 0.04) {
					path.push(["O", x, y, radius]);
				}
			}
		}

		return { ...common, path, lineWidth: null };
	}

	const spacing = Math.max(paint.lineSpacing, (reach * 2) / (MAX_PER_AXIS * 2));
	const count = Math.ceil(reach / spacing) + 1;
	const families = paint.isCrossed ? [paint.hatchAngle, paint.hatchAngle + 90] : [paint.hatchAngle];

	for (const degrees of families) {
		const angle = degToRad(degrees);
		const along: TVec = [Math.cos(angle), Math.sin(angle)];
		const across: TVec = [-along[1], along[0]];

		for (let i = -count; i <= count; i++) {
			const x = center[0] + across[0] * i * spacing;
			const y = center[1] + across[1] * i * spacing;
			path.push(["M", x - along[0] * reach, y - along[1] * reach]);
			path.push(["L", x + along[0] * reach, y + along[1] * reach]);
		}
	}

	return { ...common, path, lineWidth: paint.lineWidth };
};

/** One colour that stands for a paint: for a swatch, a dot, a glow. */
export const mainColorOf = (paint: TPaint): string => {
	if (hasStops(paint)) {
		return paint.stops[0]?.color ?? "#000000";
	}

	return paint.color;
};

/** A paint as a CSS background, for swatches in the panels. */
export const paintToCss = (paint: TPaint | null): string => {
	if (!paint) {
		return "transparent";
	}

	const stops = (list: TGradientStop[]) =>
		[...list]
			.sort((a, b) => a.offset - b.offset)
			.map((stop) => `${stop.color} ${Math.round(stop.offset * 100)}%`)
			.join(", ");

	switch (paint.kind) {
		case "solid":
			return paint.color;
		case "linear":
			return `linear-gradient(${paint.gradientAngle + 90}deg, ${stops(paint.stops)})`;
		case "radial":
			return `radial-gradient(circle at ${paint.gradientCenter[0] * 100}% ${paint.gradientCenter[1] * 100}%, ${stops(paint.stops)})`;
		case "conic":
			// CSS turns from straight up; this one from pointing right.
			return `conic-gradient(from ${paint.gradientAngle + 90}deg at ${paint.gradientCenter[0] * 100}% ${paint.gradientCenter[1] * 100}%, ${stops(paint.stops)})`;
		case "edge":
			// Its first colour at the swatch's sides, in to the last at its middle.
			return `radial-gradient(closest-side, ${stops(paint.stops.map((stop) => ({ ...stop, offset: 1 - stop.offset })))})`;
		case "dots":
			return `radial-gradient(circle, ${paint.color} 38%, ${paint.backgroundColor ?? "transparent"} 42%) 0 0 / 6px 6px`;
		case "hatch":
			return `repeating-linear-gradient(${paint.hatchAngle + 90}deg, ${paint.color} 0 1px, ${paint.backgroundColor ?? "transparent"} 1px 4px)`;
		case "grain":
			return `radial-gradient(circle at 30% 40%, ${paint.color} 0 1px, transparent 1.5px) 0 0 / 5px 5px, radial-gradient(circle at 70% 75%, ${paint.color} 0 0.8px, transparent 1.2px) 0 0 / 7px 7px, ${paint.backgroundColor ?? "transparent"}`;
	}
};

/** Sides closer to straight on than this are one side: a curve's many short pieces stay as they are. */
const STRAIGHT_ENOUGH = 0.9999;
/** How far a corner's mitre may reach, in reaches: past it a sharp corner is cut short. */
const MITRE_LIMIT = 4;
/** How far each piece reaches past its neighbours along the side, over the hairline between them. */
const PIECE_OVERLAP = 0.75;

/** A loop's corners, without a last one that repeats the first or ones that lie on a straight side. */
const cornersOf = (loop: TVec[]): TVec[] => {
	const points = loop.filter(
		(point, i) =>
			i === 0 || Math.hypot(point[0] - loop[i - 1][0], point[1] - loop[i - 1][1]) > 1e-6,
	);

	if (
		points.length > 1 &&
		Math.hypot(points[0][0] - points.at(-1)![0], points[0][1] - points.at(-1)![1]) <= 1e-6
	) {
		points.pop();
	}

	return points.filter((point, i) => {
		const before = points[(i - 1 + points.length) % points.length];
		const after = points[(i + 1) % points.length];
		const a = [point[0] - before[0], point[1] - before[1]];
		const b = [after[0] - point[0], after[1] - point[1]];
		const lengths = Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1]);

		return lengths === 0 || (a[0] * b[0] + a[1] * b[1]) / lengths < STRAIGHT_ENOUGH;
	});
};

/**
 * An edge gradient on one surface, as what to draw clipped to that surface: its last colour
 * across the whole of it, then a piece for each side of its outline (and of its holes' unless
 * `runsFromHoles` is off), each a linear gradient running in from that side, mitred to the
 * sides next to it, so every side has the same colors and they meet on the corners' diagonals.
 * `polygons` are the surface's outline and its holes, flattened; `isInside` says whether a
 * place is in the surface, which is how each side knows which way is in.
 */
export const edgePieces = (
	paint: TEdgePaint,
	polygons: TVec[][],
	isInside: (point: TVec) => boolean,
	hueShift: number,
): { base: string; basePath: TPath | null; pieces: { path: TPath; paint: TResolvedPaint }[] } => {
	const reach = paint.edgeReach;
	const stops = tintStops(paint.stops, hueShift);
	const base = tint(lastStopColor(paint.stops), hueShift);
	const see = paint.stops.some((stop) => isSeeThrough(stop.color));
	const pieces: { path: TPath; paint: TResolvedPaint }[] = [];
	const loops = paint.runsFromHoles ? polygons : polygons.slice(0, 1);
	// The pieces go no deeper than the middle of the surface, where the colours from opposite
	// sides meet at the same depth; the colours still run as far as `reach` would take them.
	const depth = Math.min(reach, deepestIn(polygons, loops, isInside, reach));
	// Where a colour is see-through, the last colour goes only where no piece reaches, inside the
	// mitres' ends, or it would show through the pieces; otherwise across the whole surface.
	const basePath: TPath | null = see
		? polygons.slice(loops.length).flatMap((loop) => polygonPath(loop))
		: null;

	for (const loop of loops) {
		const corners = cornersOf(loop);
		const count = corners.length;

		if (count < 3) {
			continue;
		}

		// Each side's way in: one of its two normals, whichever a step from its middle lands inside.
		const inward = corners.map((from, i): TVec | null => {
			const to = corners[(i + 1) % count];
			const length = Math.hypot(to[0] - from[0], to[1] - from[1]);

			if (length === 0) {
				return null;
			}

			const normal: TVec = [-(to[1] - from[1]) / length, (to[0] - from[0]) / length];
			const step = Math.min(0.01, length / 100);
			const middle: TVec = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];

			return isInside([middle[0] + normal[0] * step, middle[1] + normal[1] * step])
				? normal
				: [-normal[0], -normal[1]];
		});
		// Where each corner's mitre ends, `depth` in from both its sides.
		const inner = corners.map((corner, i): TVec => {
			const before = inward[(i - 1 + count) % count];
			const after = inward[i];

			if (!before || !after) {
				const one = before ?? after ?? [0, 0];

				return [corner[0] + one[0] * depth, corner[1] + one[1] * depth];
			}

			const sum: TVec = [before[0] + after[0], before[1] + after[1]];
			const size = Math.hypot(sum[0], sum[1]);

			if (size < 1e-9) {
				return [corner[0] + after[0] * depth, corner[1] + after[1] * depth];
			}

			const along: TVec = [sum[0] / size, sum[1] / size];
			const cos = along[0] * after[0] + along[1] * after[1];
			const length = Math.min(depth / Math.max(cos, 1e-9), depth * MITRE_LIMIT);

			return [corner[0] + along[0] * length, corner[1] + along[1] * length];
		});
		basePath?.push(...polygonPath(inner));

		for (let i = 0; i < count; i++) {
			const normal = inward[i];

			if (!normal) {
				continue;
			}

			const from = corners[i];
			const to = corners[(i + 1) % count];
			let fromIn = inner[i];
			let toIn = inner[(i + 1) % count];
			// A side shorter than its mitres are deep: they cross before the depth, and the piece
			// is the triangle up to where they do.
			const across = (point: TVec, base: TVec) =>
				(point[0] - base[0]) * along0(from, to)[0] + (point[1] - base[1]) * along0(from, to)[1];
			const closing = across(fromIn, from) - across(toIn, to);
			const sideLength = Math.hypot(to[0] - from[0], to[1] - from[1]);

			if (closing > sideLength) {
				const share = sideLength / closing;
				const meet: TVec = [
					from[0] + (fromIn[0] - from[0]) * share,
					from[1] + (fromIn[1] - from[1]) * share,
				];
				fromIn = meet;
				toIn = meet;
			}

			// A little past both its ends, under the next piece, so no hairline shows between them;
			// not where a colour is see-through, where the overlap would show twice as strong.
			const pad = see ? 0 : PIECE_OVERLAP;
			const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
			const along: TVec = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
			const out = (point: TVec, sign: number): TVec => [
				point[0] + along[0] * pad * sign - normal[0] * pad,
				point[1] + along[1] * pad * sign - normal[1] * pad,
			];
			pieces.push({
				path: [
					["M", ...out(from, -1)],
					["L", ...out(to, 1)],
					["L", toIn[0] + along[0] * pad, toIn[1] + along[1] * pad],
					["L", fromIn[0] - along[0] * pad, fromIn[1] - along[1] * pad],
					["Z"],
				],
				paint: {
					kind: "linear",
					x1: from[0],
					y1: from[1],
					x2: from[0] + normal[0] * reach,
					y2: from[1] + normal[1] * reach,
					stops,
				},
			});
		}
	}

	return { base, basePath, pieces };
};

/** The way from one corner to the next, a unit long. */
const along0 = (from: TVec, to: TVec): TVec => {
	const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;

	return [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
};

/** How many places across and down `deepestIn()` looks at. */
const DEPTH_SAMPLES = 16;

/**
 * About how far from its nearest edge the deepest place in a surface is (among the edges of
 * `loops`), looked for on a grid over it. Only asked when that could be less than `reach`: a
 * surface wider than twice the reach every way has room for it.
 */
const deepestIn = (
	polygons: TVec[][],
	loops: TVec[][],
	isInside: (point: TVec) => boolean,
	reach: number,
) => {
	const xs = polygons[0].map((point) => point[0]);
	const ys = polygons[0].map((point) => point[1]);
	const [minX, maxX, minY, maxY] = [
		Math.min(...xs),
		Math.max(...xs),
		Math.min(...ys),
		Math.max(...ys),
	];

	if (Math.min(maxX - minX, maxY - minY) > reach * 2 && loops.length === 1) {
		return reach;
	}

	const toSide = (p: TVec, a: TVec, b: TVec) => {
		const dx = b[0] - a[0];
		const dy = b[1] - a[1];
		const t = Math.min(
			Math.max(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0),
			1,
		);

		return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
	};
	const nearestAt = (p: TVec) => {
		let nearest = Number.POSITIVE_INFINITY;

		for (const loop of loops) {
			for (let k = 0; k < loop.length; k++) {
				nearest = Math.min(nearest, toSide(p, loop[k], loop[(k + 1) % loop.length]));
			}
		}

		return nearest;
	};
	let deepest = 0;
	let best: TVec | null = null;

	for (let i = 0; i < DEPTH_SAMPLES; i++) {
		for (let j = 0; j < DEPTH_SAMPLES; j++) {
			const p: TVec = [
				minX + ((i + 0.5) / DEPTH_SAMPLES) * (maxX - minX),
				minY + ((j + 0.5) / DEPTH_SAMPLES) * (maxY - minY),
			];

			if (!isInside(p)) {
				continue;
			}

			const nearest = nearestAt(p);

			if (nearest > deepest) {
				deepest = nearest;
				best = p;
			}
		}
	}

	if (!best) {
		return reach;
	}

	// Then closer in, by steps that halve: the grid can miss the deepest place by half a step.
	let step = Math.max(maxX - minX, maxY - minY) / DEPTH_SAMPLES / 2;

	for (let round = 0; round < 8; round++, step /= 2) {
		for (const [dx, dy] of NEIGHBOURS) {
			const p: TVec = [best[0] + dx * step, best[1] + dy * step];
			const nearest = isInside(p) ? nearestAt(p) : 0;

			if (nearest > deepest) {
				deepest = nearest;
				best = p;
			}
		}
	}

	return deepest;
};

const NEIGHBOURS: TVec[] = [
	[1, 0],
	[-1, 0],
	[0, 1],
	[0, -1],
	[1, 1],
	[1, -1],
	[-1, 1],
	[-1, -1],
];
