import { mixColors, parseColor, toHex } from "#/lib/color";
import { degToRad, seededRandom, TAU, type TVec } from "#/lib/math";

import { makeEdge, makeGroup, makePoint, newShape } from "./makers";
import {
	areaOf,
	backdropOf,
	backOf,
	circlesOf,
	type IPatternMade,
	markColorsOf,
	markOutline,
	middleOf,
	NO_STROKE,
	noiseField,
	outlinesParts,
	QUARTER,
	rampOf,
	regularOutline,
	simplified,
	smoothLineParts,
	type TPatternOptions,
	withGapsEmpty,
	withinBox,
} from "./patternParts";
import type { TEdge, TGroup, TPaint, TPoint, TShape, TStroke } from "./schema";
import { surfaceKeyOf } from "./topology";

/**
 * The patterns that aren't a mesh of cells: plaid, contour maps, arches, fish scales,
 * confetti, Truchet tiles and lines that flow. Each is a group of shapes over a backdrop of
 * the first colour, the rest of the colours drawn on it.
 */

/**
 * Points and edges gathered from several makers into one shape's: points in the same place
 * made one, and edges between the same points the same way made one, so marks that touch
 * share their sides instead of lying on top of each other.
 */
const handleKeyOf = (handle: TEdge["handleA"]) => (handle ? `${handle[0]},${handle[1]}` : "-");

const gathered = (parts: { points: TPoint[]; edges: TEdge[] }[], joinsShared = false) => {
	const byPlace = new Map<string, TPoint>();
	const same = new Map<string, string>();
	for (const point of parts.flatMap((part) => part.points)) {
		const key = `${Math.round(point.x * 100)},${Math.round(point.y * 100)}`;
		const known = byPlace.get(key);
		if (known) {
			same.set(point.id, known.id);
		} else {
			byPlace.set(key, point);
		}
	}
	const edges = new Map<string, TEdge>();
	// With `joinsShared`, a straight side two pieces both have lies inside them once joined:
	// it's left out, so they're one outline and draw as one, with no seam between them.
	const shared = new Set<string>();
	for (const edge of parts.flatMap((part) => part.edges)) {
		const [a, b] = [same.get(edge.a) ?? edge.a, same.get(edge.b) ?? edge.b];
		const isStraight = !edge.handleA && !edge.handleB;
		const key = isStraight
			? [a, b].sort().join("+")
			: `${a}+${b}+${handleKeyOf(edge.handleA)}+${handleKeyOf(edge.handleB)}`;
		if (a !== b && edges.has(key) && isStraight && joinsShared) {
			shared.add(key);
		} else if (a !== b && !edges.has(key)) {
			edges.set(key, { ...edge, a, b });
		}
	}
	const kept = [...edges.entries()].filter(([key]) => !shared.has(key)).map(([, edge]) => edge);
	const used = new Set(kept.flatMap((edge) => [edge.a, edge.b]));
	return { points: [...byPlace.values()].filter((point) => used.has(point.id)), edges: kept };
};

/** The colours laid as a gradient along an angle, for a stroke; one colour is a plain one. */
const strokePaintOf = (colors: string[], angle: number): TStroke["paint"] =>
	colors.length === 1
		? { kind: "solid", color: colors[0] }
		: {
				kind: "linear",
				stops: colors.map((color, i) => ({ offset: i / (colors.length - 1), color })),
				gradientAngle: angle,
				span: "shape",
			};

/**
 * The paint of lines a pattern draws of its own: its Line color when one is chosen, else the
 * kind's own colours for them (Auto).
 */
export const ownLinePaint = (
	options: Pick<TPatternOptions, "lineColor">,
	auto: TStroke["paint"],
): TStroke["paint"] => (options.lineColor ? { kind: "solid", color: options.lineColor } : auto);

/** A paint made more see-through by `opacity`, every colour in it alike. */
const fadedPaint = (paint: TStroke["paint"], opacity: number): TStroke["paint"] => {
	if (opacity >= 1) {
		return paint;
	}
	const faded = (color: string) => {
		const rgba = parseColor(color);
		return toHex({ ...rgba, a: rgba.a * Math.max(opacity, 0) });
	};
	return paint.kind === "solid"
		? { ...paint, color: faded(paint.color) }
		: { ...paint, stops: paint.stops.map((stop) => ({ ...stop, color: faded(stop.color) })) };
};

/** A line of the pattern's own line width, style and opacity, in a paint. */
export const patternStrokeOf = (
	options: Pick<TPatternOptions, "lineWidth" | "lineStyle"> &
		Partial<
			Pick<
				TPatternOptions,
				"lineOpacity" | "lineEnds" | "lineGapScale" | "lineDashScale" | "lineDashOffset"
			>
		>,
	paint: TStroke["paint"],
	widthProfile: TStroke["widthProfile"] = [],
): TStroke => {
	const width = options.lineWidth;
	// Each style's own spacing, grown with the width, then by the pattern's gap and dash length.
	const gap = options.lineGapScale ?? 1;
	const length = options.lineDashScale ?? 1;
	const dashes = {
		solid: { cap: "round", dashLength: 0, dashGap: 0 },
		dashed: { cap: "butt", dashLength: width * 4 * length, dashGap: width * 3 * gap },
		// A dash too short to see, with round ends: a row of dots.
		dotted: { cap: "round", dashLength: 0.01, dashGap: width * 2.5 * gap },
	}[options.lineStyle] as Pick<TStroke, "cap" | "dashLength" | "dashGap">;
	// Ends chosen apply to lines and dashes; a dot is a round end, so dots keep it.
	const ends = options.lineEnds ?? "auto";
	if (ends !== "auto" && options.lineStyle !== "dotted") {
		dashes.cap = ends === "flat" ? "butt" : ends;
	}
	return {
		enabled: true,
		paint: fadedPaint(paint, options.lineOpacity ?? 1),
		width,
		join: "round",
		// Marching: a whole dash and gap on per 1, along the way the line runs.
		dashOffset: options.lineDashOffset
			? -options.lineDashOffset * (dashes.dashLength + dashes.dashGap)
			: 0,
		trimStart: 0,
		trimEnd: 1,
		widthProfile,
		...dashes,
	};
};

/** What a line set to one side of its edge is drawn as: shapes under the area, over it, and groups. */
export interface IPlacedLine {
	under: TShape[];
	over: TShape[];
	groups: TGroup[];
}

/**
 * A line that runs along the edge of `area`, put where `position` says: centred on the edge as
 * it's given; outside, twice as wide and under the area, which covers its inner half; inside,
 * twice as wide over the area, in a clipped group whose mask is the area, so only its inner
 * half shows. Its dashes keep their lengths. Every kind's lines are placed by this one.
 */
export const placedLine = (
	area: TShape,
	line: TShape,
	position: TPatternOptions["linePosition"],
): IPlacedLine => {
	if (position === "center") {
		return { under: [], over: [line], groups: [] };
	}
	const wide = { ...line, stroke: { ...line.stroke, width: line.stroke.width * 2 } };
	if (position === "outside") {
		return { under: [wide], over: [], groups: [] };
	}
	const group = makeGroup(`${line.name} inside`, { parentId: line.groupId, isClipped: true });
	const mask: TShape = {
		...area,
		id: `${line.id}-edge`,
		name: "Line edge",
		groupId: group.id,
		fill: null,
		stroke: { ...area.stroke, enabled: false },
		glow: { ...area.glow, enabled: false },
		effects: [],
	};
	return { under: [], over: [mask, { ...wide, groupId: group.id }], groups: [group] };
};

/** A shape of lines only: nothing filled, drawn by a stroke. */
const linesShape = (
	name: string,
	groupId: string,
	parts: { points: TPoint[]; edges: TEdge[] },
	stroke: TStroke,
	options: TPatternOptions,
) =>
	newShape({
		name,
		groupId,
		...parts,
		origin: middleOf(options.box),
		fill: null,
		stroke,
	} as Partial<TShape>);

/**
 * Stripes across and down in see-through colours, so where they cross is a third colour: a
 * gingham check of even stripes, or a tartan of stripes of many widths in a repeat that
 * mirrors itself.
 */
export const plaidIn = (options: TPatternOptions): IPatternMade => {
	const { box, size, stray, colors, variant } = options;
	const random = seededRandom(options.seed);
	const group = makeGroup("Plaid");
	const marks = markColorsOf(colors);
	const unit = Math.max(size, 3);
	// The repeat: each stripe a width and a colour, the same down as across.
	const sett: { width: number; color: number }[] =
		variant === "tartan"
			? (() => {
					const half = Array.from({ length: 3 + Math.floor(random() * 3) }, (_, i) => ({
						width: unit * (0.2 + random() * (0.6 + stray * 1.6)),
						color: i % marks.length,
					}));
					const gaps = half.flatMap((stripe) => [
						stripe,
						{ width: unit * (0.3 + random() * 0.9), color: -1 },
					]);
					return [...gaps, ...[...gaps].reverse()];
				})()
			: [
					{ width: unit, color: 0 },
					{ width: unit, color: -1 },
				];
	const repeat = sett.reduce((sum, stripe) => sum + stripe.width, 0);
	const opacity = variant === "tartan" ? 0.6 : 0.5;
	const shapes: TShape[] = [backdropOf(options, group.id)];
	for (const isAcross of [true, false]) {
		const [from, to] = isAcross ? [box.minY, box.maxY] : [box.minX, box.maxX];
		const byColor = new Map<number, TVec[][]>();
		for (let start = from; start < to; start += repeat) {
			let at = start;
			for (const stripe of sett) {
				const end = Math.min(at + stripe.width, to);
				if (stripe.color >= 0 && end - at > 0.2) {
					const outline: TVec[] = isAcross
						? [
								[box.minX, at],
								[box.maxX, at],
								[box.maxX, end],
								[box.minX, end],
							]
						: [
								[at, box.minY],
								[end, box.minY],
								[end, box.maxY],
								[at, box.maxY],
							];
					byColor.set(stripe.color, [...(byColor.get(stripe.color) ?? []), outline]);
				}
				at += stripe.width;
				if (at >= to) {
					break;
				}
			}
		}
		for (const [color, outlines] of byColor) {
			const { points, edges } = outlinesParts(outlines);
			shapes.push(
				newShape({
					name: `${isAcross ? "Across" : "Down"} ${color + 1}`,
					groupId: group.id,
					points,
					edges,
					origin: middleOf(box),
					fill: { kind: "solid", color: marks[color % marks.length] },
					stroke: NO_STROKE,
					opacity,
				} as Partial<TShape>),
			);
		}
	}
	return { shapes, groups: [group] };
};

/** The places where a field crosses a level, worked out over a grid of samples. */
export interface IContourGrid {
	columns: number;
	rows: number;
	/** Each sample's value, by row then column, `columns + 1` to a row. */
	values: Float64Array;
	at: (column: number, row: number) => TVec;
}

/**
 * Lines where a grid of samples crosses a level, joined end to end: closed loops, or lines
 * that run off the grid's sides. Where four corners disagree two ways, the middle decides.
 */
export const contourLines = (grid: IContourGrid, level: number) => {
	const { columns, rows, values } = grid;
	const valueAt = (c: number, r: number) => values[r * (columns + 1) + c];
	// A crossing is named by the grid side it's on, so the two cells beside it find the same one.
	const crossing = new Map<string, TVec>();
	const crossingOn = (key: string, c1: number, r1: number, c2: number, r2: number) => {
		let known = crossing.get(key);
		if (!known) {
			const [v1, v2] = [valueAt(c1, r1), valueAt(c2, r2)];
			const t = Math.min(Math.max((level - v1) / (v2 - v1 || 1e-9), 0), 1);
			const [a, b] = [grid.at(c1, r1), grid.at(c2, r2)];
			known = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
			crossing.set(key, known);
		}
		return key;
	};
	const links = new Map<string, string[]>();
	const link = (a: string, b: string) => {
		links.set(a, [...(links.get(a) ?? []), b]);
		links.set(b, [...(links.get(b) ?? []), a]);
	};
	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < columns; c++) {
			const [tl, tr, br, bl] = [
				valueAt(c, r),
				valueAt(c + 1, r),
				valueAt(c + 1, r + 1),
				valueAt(c, r + 1),
			];
			const index =
				(tl >= level ? 8 : 0) |
				(tr >= level ? 4 : 0) |
				(br >= level ? 2 : 0) |
				(bl >= level ? 1 : 0);
			if (index === 0 || index === 15) {
				continue;
			}
			const top = () => crossingOn(`h${c},${r}`, c, r, c + 1, r);
			const bottom = () => crossingOn(`h${c},${r + 1}`, c, r + 1, c + 1, r + 1);
			const left = () => crossingOn(`v${c},${r}`, c, r, c, r + 1);
			const right = () => crossingOn(`v${c + 1},${r}`, c + 1, r, c + 1, r + 1);
			const isMiddleHigh = (tl + tr + br + bl) / 4 >= level;
			switch (index) {
				case 1:
				case 14:
					link(left(), bottom());
					break;
				case 2:
				case 13:
					link(bottom(), right());
					break;
				case 3:
				case 12:
					link(left(), right());
					break;
				case 4:
				case 11:
					link(top(), right());
					break;
				case 6:
				case 9:
					link(top(), bottom());
					break;
				case 7:
				case 8:
					link(left(), top());
					break;
				case 5:
					if (isMiddleHigh) {
						link(left(), top());
						link(bottom(), right());
					} else {
						link(top(), right());
						link(left(), bottom());
					}
					break;
				case 10:
					if (isMiddleHigh) {
						link(top(), right());
						link(left(), bottom());
					} else {
						link(left(), top());
						link(bottom(), right());
					}
					break;
			}
		}
	}
	// Walked from the ends of open lines first, then round what's left, which is loops.
	const done = new Set<string>();
	const lines: { spots: TVec[]; isClosed: boolean }[] = [];
	const walk = (start: string) => {
		const keys = [start];
		done.add(start);
		let at = start;
		for (;;) {
			const next = (links.get(at) ?? []).find((key) => !done.has(key));
			if (!next) {
				break;
			}
			done.add(next);
			keys.push(next);
			at = next;
		}
		const isClosed = keys.length > 2 && (links.get(at) ?? []).includes(start);
		lines.push({ spots: keys.map((key) => crossing.get(key) as TVec), isClosed });
	};
	for (const [key, linked] of links) {
		if (linked.length === 1 && !done.has(key)) {
			walk(key);
		}
	}
	for (const key of links.keys()) {
		if (!done.has(key)) {
			walk(key);
		}
	}
	return lines;
};

/** Whether a place is inside an outline of corners. */
export const isInsideOutline = (outline: TVec[], [x, y]: TVec) => {
	let inside = false;
	for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
		const [xi, yi] = outline[i];
		const [xj, yj] = outline[j];
		if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
			inside = !inside;
		}
	}
	return inside;
};

/**
 * A map's contours over hills made of noise: the contour lines alone, every fifth heavier;
 * or the land at each height a band of its own colour, the highest the last, with its contour
 * lines drawn over the bands when they're on (`hasLines`), each a darker shade of its band
 * unless a Line color is chosen. `height` is the relief: rolling hills when low, steep peaks
 * over wide valleys when high. Map (its contour lines always, its Line color for the outlines
 * round each band) and Outlined (no contour lines) draw as links from before Bands had them.
 */
export const contoursIn = (options: TPatternOptions): IPatternMade => {
	const { box, size, stray, colors, variant } = options;
	const group = makeGroup("Contours");
	const levels = Math.min(Math.max(Math.round(options.count), 1), 40);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const field = noiseField(
		options.seed,
		Math.max(size, 4) * 4,
		stray,
		options.fieldShift,
		options.fieldShiftReach,
	);
	const step = Math.max(Math.min(size / 5, 12), Math.sqrt((width * height) / 16000), 1.5);
	const isBands = variant !== "lines";
	// Bands draws its contour lines when they're on; an old link's Map always did.
	const hasContourLines = (variant === "bands" && options.hasLines) || variant === "map";
	// An old Map's Line color was for the outlines round its bands, not for its contour lines.
	const contourLineColor = variant === "bands" ? options.lineColor : null;
	const relief = 0.6 + options.height * 1.6;
	// Spacing leaves that share of the lowest land flat, with no lines on it, so the hills
	// stand apart over open ground.
	const lowland = Math.min(options.cellGap, 0.4);
	// Bands are closed round the box's edge: the samples a step outside it count as lowest.
	const pad = isBands ? 1 : 0;
	const columns = Math.max(Math.ceil(width / step), 1) + pad * 2;
	const rows = Math.max(Math.ceil(height / step), 1) + pad * 2;
	const placeOf = (c: number, r: number): TVec => [
		box.minX + ((c - pad) * width) / (columns - pad * 2),
		box.minY + ((r - pad) * height) / (rows - pad * 2),
	];
	const values = new Float64Array((columns + 1) * (rows + 1));
	let [low, high] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
	for (let r = 0; r <= rows; r++) {
		for (let c = 0; c <= columns; c++) {
			const isOutside = c < pad || r < pad || c > columns - pad || r > rows - pad;
			const value = isOutside ? Number.NaN : field(...placeOf(c, r));
			values[r * (columns + 1) + c] = value;
			if (!isOutside) {
				low = Math.min(low, value);
				high = Math.max(high, value);
			}
		}
	}
	// The heights are spread over what the field reaches here, so every level shows.
	for (let i = 0; i < values.length; i++) {
		values[i] = Number.isNaN(values[i])
			? -1
			: Math.max(((values[i] - low) / (high - low || 1)) ** relief - lowland, 0) / (1 - lowland);
	}
	const clamped = ([x, y]: TVec): TVec => [
		Math.min(Math.max(x, box.minX), box.maxX),
		Math.min(Math.max(y, box.minY), box.maxY),
	];
	const isOnEdge = ([x, y]: TVec) =>
		Math.abs(x - box.minX) < 0.01 ||
		Math.abs(x - box.maxX) < 0.01 ||
		Math.abs(y - box.minY) < 0.01 ||
		Math.abs(y - box.maxY) < 0.01;
	const grid: IContourGrid = { columns, rows, values, at: placeOf };
	const shapes: TShape[] = [backdropOf(options, group.id)];
	// A map's contour lines go over all its bands, so none is covered by the band above.
	const mapLines: TShape[] = [];
	const placedGroups: TGroup[] = [];
	const marks = markColorsOf(colors);
	// Every so many contours, one is drawn heavier, as a map's index contours are.
	const every = options.heavyLineEvery;
	const widthOf = (level: number) =>
		every > 0 && (level + 1) % every === 0 && levels >= every
			? options.lineWidth * 2.2
			: options.lineWidth;
	for (let level = 0; level < levels; level++) {
		const height01 = (level + 1) / (levels + 1);
		const lines = contourLines(grid, height01)
			.map(({ spots, isClosed }) => ({
				spots: simplified(spots.map(clamped), step * 0.12),
				isClosed,
			}))
			.filter(({ spots, isClosed }) => spots.length >= (isClosed ? 3 : 2))
			.filter(({ spots, isClosed }) => !isClosed || areaOf(spots) > step * step * 4);
		if (lines.length === 0) {
			continue;
		}
		const partsOf = () =>
			lines.map(({ spots, isClosed }) => {
				const made = smoothLineParts(spots, isClosed);
				const byId = new Map(made.points.map((point) => [point.id, point]));
				// Along the box's edge a line stays straight, so nothing bulges past it.
				for (const edge of made.edges) {
					const a = byId.get(edge.a) as TPoint;
					const b = byId.get(edge.b) as TPoint;
					if (isOnEdge([a.x, a.y])) {
						edge.handleA = null;
					}
					if (isOnEdge([b.x, b.y])) {
						edge.handleB = null;
					}
				}
				return made;
			});
		const parts = partsOf();
		if (!isBands) {
			shapes.push(
				linesShape(
					`Contour ${level + 1}`,
					group.id,
					gathered(parts),
					patternStrokeOf(
						{ ...options, lineWidth: widthOf(level) },
						ownLinePaint(options, {
							kind: "solid",
							color: rampOf(marks, levels === 1 ? 1 : level / (levels - 1)),
						}),
					),
					options,
				),
			);
			continue;
		}
		// What's inside an even number of loops is a hollow in the land at this height: kept empty.
		const surfaces: Record<string, TPaint | null> = {};
		lines.forEach(({ spots }, i) => {
			const around = lines.filter(
				(other, j) => j !== i && isInsideOutline(other.spots, spots[0]),
			).length;
			if (around % 2 === 1) {
				surfaces[surfaceKeyOf(parts[i].edges.map((edge) => edge.id))] = null;
			}
		});
		const color = rampOf(colors, (level + 1) / levels);
		const band = newShape({
			name: `Height ${level + 1}`,
			groupId: group.id,
			...gathered(parts),
			origin: middleOf(box),
			fill: { kind: "solid", color },
			surfaces,
			stroke: NO_STROKE,
		} as Partial<TShape>);
		const bandAt = shapes.length;
		shapes.push(band);
		if (hasContourLines) {
			// The same lines again, a darker shade of the band; not along the box's edge,
			// where the band is closed round.
			const outline = gathered(partsOf());
			const places = new Map(outline.points.map((point) => [point.id, [point.x, point.y] as TVec]));
			for (const edge of outline.edges) {
				const [a, b] = [places.get(edge.a), places.get(edge.b)];
				edge.isHidden = Boolean(a && b && isOnEdge(a) && isOnEdge(b));
			}
			const isIndex = widthOf(level) !== options.lineWidth;
			const line = linesShape(
				`Contour ${level + 1}`,
				group.id,
				outline,
				patternStrokeOf(
					{ ...options, lineWidth: widthOf(level) },
					ownLinePaint(
						{ lineColor: contourLineColor },
						{ kind: "solid", color: mixColors(color, "#000000", isIndex ? 0.5 : 0.32) },
					),
				),
				options,
			);
			// Centred, they all go over every band; to a side, each goes by its own band, uphill
			// (inside) or downhill (outside). An old Map keeps its lines centred.
			if (variant !== "bands" || options.linePosition === "center") {
				mapLines.push(line);
			} else {
				const placed = placedLine(band, line, options.linePosition);
				shapes.splice(bandAt, 0, ...placed.under);
				shapes.push(...placed.over);
				placedGroups.push(...placed.groups);
			}
		}
	}
	return { shapes: [...shapes, ...mapLines], groups: [group, ...placedGroups] };
};

/** A quarter of an ellipse round a middle, from one angle to the next a quarter turn on. */
const quarterArc = (middle: TVec, rx: number, ry: number, from: number) => {
	const to = from + Math.PI / 2;
	const placeAt = (angle: number): TVec => [
		middle[0] + Math.cos(angle) * rx,
		middle[1] + Math.sin(angle) * ry,
	];
	const leanAt = (angle: number): TVec => [
		-Math.sin(angle) * rx * QUARTER + 0,
		Math.cos(angle) * ry * QUARTER,
	];
	const [out, into] = [leanAt(from), leanAt(to)];
	return {
		from: placeAt(from),
		to: placeAt(to),
		handleA: out,
		handleB: backOf(into),
	};
};

/**
 * A grid of arches: in each cell, bands of colour round a corner, rainbows standing on the
 * cell's floor, or rings round its middle.
 */
export const archesIn = (options: TPatternOptions): IPatternMade => {
	const { box, size, stray, colors, variant } = options;
	const random = seededRandom(options.seed);
	const group = makeGroup("Arches");
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const side = Math.max(size, Math.sqrt((width * height) / 900), 4);
	const columns = Math.max(Math.round(width / side), 1);
	// A rainbow is a half-circle, as tall as half its width: its rows are that tall, so it
	// fills its cell instead of being stretched up into a half-oval.
	// Stretch (the height setting) makes them taller or flatter: 50% is round, 100% twice as
	// tall, 0% half as tall.
	const stretch = 2 ** ((options.height - 0.5) * 2);
	const rowHeight = (variant === "rainbows" ? width / columns / 2 : side) * stretch;
	const rows = Math.max(Math.round(height / rowHeight), 1);
	const [across, down] = [width / columns, height / rows];
	const bands = Math.min(Math.max(Math.round(options.count), 1), 10);
	const marks = markColorsOf(colors);
	// How far the outermost band reaches into its cell: all but a hair of the way, so it all
	// but meets its neighbours' at the corners, and less leaves room between them. Meeting
	// them exactly, a curve's own small error crosses the next one and leaves a hairline.
	const reach = Math.min(1 - options.cellGap, 0.998);
	// Each band's shapes, by colour, the outermost band first.
	const byBand = Array.from(
		{ length: bands },
		() => new Map<string, { points: TPoint[]; edges: TEdge[] }[]>(),
	);
	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			const [x0, y0] = [box.minX + column * across, box.minY + row * down];
			const turnOf = random() < stray ? Math.floor(random() * 4) : (row + column) % 4;
			const first = Math.floor(random() * marks.length);
			for (let band = 0; band < bands; band++) {
				const share = reach * (1 - band / bands);
				const color = marks[(first + band) % marks.length];
				let made: { points: TPoint[]; edges: TEdge[] };
				if (variant === "rings") {
					made = circlesOf([
						{
							at: [x0 + across / 2, y0 + down / 2],
							radius: (across / 2) * share,
							radiusY: (down / 2) * share,
						},
					]);
				} else if (variant === "rainbows") {
					const middle: TVec = [x0 + across / 2, y0 + down];
					const radius = Math.min(across / 2, down / stretch) * share;
					const [rx, ry] = [radius, radius * stretch];
					const leftHalf = quarterArc(middle, rx, ry, Math.PI);
					const rightHalf = quarterArc(middle, rx, ry, Math.PI * 1.5);
					const points = [
						makePoint(leftHalf.from),
						makePoint(leftHalf.to),
						makePoint(rightHalf.to),
					];
					made = {
						points,
						edges: [
							makeEdge(points[0].id, points[1].id, leftHalf.handleA, leftHalf.handleB),
							makeEdge(points[1].id, points[2].id, rightHalf.handleA, rightHalf.handleB),
							makeEdge(points[2].id, points[0].id),
						],
					};
				} else {
					const corners: TVec[] = [
						[x0, y0],
						[x0 + across, y0],
						[x0 + across, y0 + down],
						[x0, y0 + down],
					];
					const corner = corners[turnOf];
					// The quarter that faces into the cell from its corner.
					const from = [0, Math.PI / 2, Math.PI, Math.PI * 1.5][turnOf];
					const arc = quarterArc(corner, across * share, down * share, from);
					const points = [makePoint(corner), makePoint(arc.from), makePoint(arc.to)];
					made = {
						points,
						edges: [
							makeEdge(points[0].id, points[1].id),
							makeEdge(points[1].id, points[2].id, arc.handleA, arc.handleB),
							makeEdge(points[2].id, points[0].id),
						],
					};
				}
				const known = byBand[band].get(color);
				if (known) {
					known.push(made);
				} else {
					byBand[band].set(color, [made]);
				}
			}
		}
	}
	const shapes: TShape[] = [backdropOf(options, group.id)];
	byBand.forEach((byColor, band) => {
		for (const [color, parts] of byColor) {
			const outline = gathered(parts, true);
			shapes.push(
				newShape({
					name: `Arch ${band + 1}`,
					groupId: group.id,
					...outline,
					origin: middleOf(box),
					fill: { kind: "solid", color },
					stroke: NO_STROKE,
				} as Partial<TShape>),
			);
		}
	});
	return { shapes, groups: [group] };
};

/**
 * Fish scales, each a fan of rings, in rows that each overlap the one above: the wave
 * pattern drawn in rings, or each scale one flat colour.
 */
export const scalesIn = (options: TPatternOptions): IPatternMade => {
	const { box, size, colors, variant } = options;
	const group = makeGroup("Scales");
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const radius = Math.max(size, Math.sqrt((width * height) / 700), 3);
	const rings = variant === "flat" ? 1 : Math.min(Math.max(Math.round(options.count), 1), 8);
	const shapes: TShape[] = [backdropOf(options, group.id)];
	const isWhole = ([x, y]: TVec, reach: number) =>
		x - reach >= box.minX &&
		x + reach <= box.maxX &&
		y - reach >= box.minY &&
		y + reach <= box.maxY;
	for (let row = 0; box.minY + (row - 1) * (radius / 2) < box.maxY; row++) {
		const y = box.minY + row * (radius / 2);
		const shift = row % 2 === 0 ? 0 : radius;
		for (let ring = 0; ring < rings; ring++) {
			const reach = radius * (1 - ring / rings) * (rings === 1 ? 0.96 : 1);
			const curved: { at: TVec; radius: number }[] = [];
			const cut: TVec[][] = [];
			for (let x = box.minX - radius * 2 + shift; x < box.maxX + radius; x += radius * 2) {
				const at: TVec = [x, y];
				if (isWhole(at, reach)) {
					curved.push({ at, radius: reach });
				} else {
					// Cut by the box: drawn of short straight sides instead of curves.
					const kept = withinBox(regularOutline(at, reach, 40, 0), box);
					if (kept.length >= 3 && areaOf(kept) > 0.5) {
						cut.push(kept);
					}
				}
			}
			if (curved.length + cut.length === 0) {
				continue;
			}
			const color =
				variant === "flat"
					? colors[(row % Math.max(colors.length - 1, 1)) + (colors.length > 1 ? 1 : 0)]
					: colors[(ring + 1) % colors.length];
			shapes.push(
				newShape({
					name: `Scales ${row + 1}`,
					groupId: group.id,
					...gathered([circlesOf(curved), outlinesParts(cut)]),
					origin: middleOf(box),
					fill: { kind: "solid", color },
					stroke: NO_STROKE,
				} as Partial<TShape>),
			);
		}
	}
	return { shapes, groups: [group] };
};

/** Marks of an outline (or a mix of them) strewn about without touching, turned every way. */
export const confettiIn = (options: TPatternOptions): IPatternMade => {
	const { box, size, stray, colors, markShape } = options;
	const random = seededRandom(options.seed);
	const group = makeGroup("Confetti");
	const wanted = Math.min(Math.max(Math.round(options.count), 1), 800);
	const marks = markColorsOf(colors);
	const placed: { at: TVec; radius: number; turn: number; pick: number; color: number }[] = [];
	for (let tries = 0; placed.length < wanted && tries < wanted * 30; tries++) {
		const radius = Math.max((size / 2) * (1 + (random() - 0.5) * 1.2 * stray), 1);
		const at: TVec = [
			box.minX + radius * 1.3 + random() * Math.max(box.maxX - box.minX - radius * 2.6, 0),
			box.minY + radius * 1.3 + random() * Math.max(box.maxY - box.minY - radius * 2.6, 0),
		];
		const [turn, pick, color] = [random() * TAU, random(), Math.floor(random() * marks.length)];
		if (
			placed.every(
				(other) =>
					Math.hypot(at[0] - other.at[0], at[1] - other.at[1]) > (radius + other.radius) * 1.3,
			)
		) {
			placed.push({ at, radius, turn, pick, color });
		}
	}
	const shapes = marks.flatMap((color, which) => {
		const mine = placed.filter((mark) => mark.color === which);
		const circles: { at: TVec; radius: number }[] = [];
		const outlines: TVec[][] = [];
		for (const { at, radius, turn, pick } of mine) {
			const outline = markOutline(markShape, at, radius, turn, pick);
			if (outline) {
				outlines.push(outline);
			} else {
				circles.push({ at, radius });
			}
		}
		if (circles.length + outlines.length === 0) {
			return [];
		}
		return [
			newShape({
				name: `Confetti ${which + 1}`,
				groupId: group.id,
				...gathered([circlesOf(circles), outlinesParts(outlines)]),
				origin: middleOf(box),
				fill: { kind: "solid", color },
				stroke: NO_STROKE,
			} as Partial<TShape>),
		];
	});
	return { shapes: [backdropOf(options, group.id), ...shapes], groups: [group] };
};

/**
 * Truchet tiles: squares each holding two quarter arcs (or a diagonal, or a half filled) at
 * one of two turns, which join from tile to tile into winding lines. Orderly, the turns
 * alternate into rings; irregular, they wander.
 */
export const truchetIn = (options: TPatternOptions): IPatternMade => {
	const { box, size, stray, colors, variant, angle } = options;
	const random = seededRandom(options.seed);
	const group = makeGroup("Truchet");
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const side = Math.max(size, Math.sqrt((width * height) / 2500), 3);
	const columns = Math.max(Math.round(width / side), 1);
	const rows = Math.max(Math.round(height / side), 1);
	const [across, down] = [width / columns, height / rows];
	const marks = markColorsOf(colors);
	const points = new Map<string, TPoint>();
	const pointAt = (at: TVec) => {
		const key = `${Math.round(at[0] * 100)},${Math.round(at[1] * 100)}`;
		let known = points.get(key);
		if (!known) {
			known = makePoint(at);
			points.set(key, known);
		}
		return known;
	};
	const edges: TEdge[] = [];
	const halves: TVec[][][] = marks.map(() => []);
	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			const [x0, y0] = [box.minX + column * across, box.minY + row * down];
			const [x1, y1] = [x0 + across, y0 + down];
			const turn = random() < stray ? Math.floor(random() * 4) : (row + column) % 2 === 0 ? 0 : 1;
			if (variant === "triangles") {
				const corners: TVec[] = [
					[x0, y0],
					[x1, y0],
					[x1, y1],
					[x0, y1],
				];
				const half = [0, 1, 2].map((k) => corners[(turn + k) % 4]);
				halves[Math.floor(random() * marks.length)].push(half);
				continue;
			}
			const isFlipped = turn % 2 === 1;
			if (variant === "lines") {
				const [from, to] = isFlipped
					? [pointAt([x1, y0]), pointAt([x0, y1])]
					: [pointAt([x0, y0]), pointAt([x1, y1])];
				edges.push(makeEdge(from.id, to.id));
				continue;
			}
			const [rx, ry] = [across / 2, down / 2];
			const arcs = isFlipped
				? [quarterArc([x1, y0], rx, ry, Math.PI / 2), quarterArc([x0, y1], rx, ry, Math.PI * 1.5)]
				: [quarterArc([x0, y0], rx, ry, 0), quarterArc([x1, y1], rx, ry, Math.PI)];
			for (const arc of arcs) {
				edges.push(makeEdge(pointAt(arc.from).id, pointAt(arc.to).id, arc.handleA, arc.handleB));
			}
		}
	}
	const shapes: TShape[] = [backdropOf(options, group.id)];
	if (variant === "triangles") {
		halves.forEach((outlines, which) => {
			if (outlines.length > 0) {
				const { points: corners, edges: sides, edgesOfCells } = outlinesParts(outlines);
				const shape = newShape({
					name: `Truchet ${which + 1}`,
					groupId: group.id,
					points: corners,
					edges: sides,
					origin: middleOf(box),
					fill: { kind: "solid", color: marks[which] },
					stroke: NO_STROKE,
				} as Partial<TShape>);
				shapes.push(withGapsEmpty(shape, edgesOfCells));
			}
		});
		return { shapes, groups: [group] };
	}
	shapes.push(
		linesShape(
			"Truchet",
			group.id,
			{ points: [...points.values()], edges },
			patternStrokeOf(options, ownLinePaint(options, strokePaintOf(marks, angle))),
			options,
		),
	);
	return { shapes, groups: [group] };
};

/**
 * Lines that flow side by side through a field of turns, kept about as far apart as `size`
 * all along: straight as the angle when even, swirling as they get irregular.
 */
export const flowIn = (options: TPatternOptions): IPatternMade => {
	const { box, size, stray, colors, variant, angle } = options;
	const random = seededRandom(options.seed);
	const group = makeGroup("Flow");
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const apart = Math.max(size, Math.sqrt((width * height) / 1800), 4);
	// The lines are laid out on the land at rest, and a drifting one only bends them (below), so
	// as it moves no line drops out, comes back or takes another's color, and at a whole turn
	// it's the very picture at rest again.
	const turnIn = (field: (x: number, y: number) => number) => (x: number, y: number) =>
		base + (field(x, y) - 0.5) * swirl;
	const base = degToRad(angle);
	const swirl = TAU * (0.15 + stray * 1.6);
	const turnAt = turnIn(noiseField(options.seed + 11, apart * 7, 0.3));
	const drift = options.fieldShift - Math.round(options.fieldShift);
	const driftedTurnAt =
		drift === 0
			? null
			: turnIn(noiseField(options.seed + 11, apart * 7, 0.3, drift, options.fieldShiftReach));
	const step = apart * 0.3;
	// Where every line's points are, in squares of `apart`, so nearness is asked of a few.
	const taken = new Map<string, { at: TVec; line: number }[]>();
	const cellOf = (x: number, y: number) => `${Math.floor(x / apart)},${Math.floor(y / apart)}`;
	const isClear = ([x, y]: TVec, line: number, closest: number) => {
		const [cx, cy] = [Math.floor(x / apart), Math.floor(y / apart)];
		for (let dx = -1; dx <= 1; dx++) {
			for (let dy = -1; dy <= 1; dy++) {
				for (const other of taken.get(`${cx + dx},${cy + dy}`) ?? []) {
					if (other.line !== line && Math.hypot(other.at[0] - x, other.at[1] - y) < closest) {
						return false;
					}
				}
			}
		}
		return true;
	};
	const isInside = ([x, y]: TVec) =>
		x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY;
	const most = Math.ceil((Math.max(width, height) * 2) / step);
	// Half a step to see which way, then the whole step that way.
	const stepFrom = (at: TVec, way: 1 | -1, turnOf: (x: number, y: number) => number): TVec => {
		const turn = turnOf(...at);
		const half: TVec = [
			at[0] + Math.cos(turn) * step * 0.5 * way,
			at[1] + Math.sin(turn) * step * 0.5 * way,
		];
		const turnThere = turnOf(...half);
		return [at[0] + Math.cos(turnThere) * step * way, at[1] + Math.sin(turnThere) * step * way];
	};
	const trace = (from: TVec, line: number, way: 1 | -1) => {
		const spots: TVec[] = [];
		let at = from;
		for (let i = 0; i < most; i++) {
			const next = stepFrom(at, way, turnAt);
			if (!isInside(next) || !isClear(next, line, apart * 0.5)) {
				break;
			}
			// A line that curls back onto itself stops before it crosses.
			const isOwnNear = spots
				.slice(0, -4)
				.some((spot) => Math.hypot(spot[0] - next[0], spot[1] - next[1]) < apart * 0.5);
			if (isOwnNear) {
				break;
			}
			spots.push(next);
			at = next;
		}
		return spots;
	};
	const lines: TVec[][] = [];
	// Where each line starts, and how many steps it takes back and on from there.
	const laid: { start: TVec; back: number; on: number }[] = [];
	// Starts on a shuffled grid, each only where no line passes near.
	const starts: TVec[] = [];
	for (let y = box.minY + apart / 2; y < box.maxY; y += apart) {
		for (let x = box.minX + apart / 2; x < box.maxX; x += apart) {
			starts.push([x + (random() - 0.5) * apart * 0.8, y + (random() - 0.5) * apart * 0.8]);
		}
	}
	for (let i = starts.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[starts[i], starts[j]] = [starts[j], starts[i]];
	}
	for (const start of starts) {
		if (!isInside(start) || !isClear(start, -1, apart * 0.9)) {
			continue;
		}
		const line = lines.length;
		const back = trace(start, line, -1);
		const on = trace(start, line, 1);
		const spots = [...back.reverse(), start, ...on];
		if (spots.length < 5) {
			continue;
		}
		lines.push(spots);
		laid.push({ start, back: back.length, on: on.length });
		for (const at of spots) {
			const key = cellOf(...at);
			taken.set(key, [...(taken.get(key) ?? []), { at, line }]);
		}
	}
	const marks = markColorsOf(colors);
	const byColor = marks.map(() => [] as { points: TPoint[]; edges: TEdge[] }[]);
	// Drifting, each line is traced again from where it starts, as many steps each way, through
	// the moved land, stopping only at the box's edge.
	const retrace = (
		from: TVec,
		count: number,
		way: 1 | -1,
		turnOf: (x: number, y: number) => number,
	) => {
		const spots: TVec[] = [];
		let at = from;
		for (let i = 0; i < count; i++) {
			const next = stepFrom(at, way, turnOf);
			if (!isInside(next)) {
				break;
			}
			spots.push(next);
			at = next;
		}
		return spots;
	};
	const shown = driftedTurnAt
		? laid.map(({ start, back, on }) => [
				...retrace(start, back, -1, driftedTurnAt).reverse(),
				start,
				...retrace(start, on, 1, driftedTurnAt),
			])
		: lines;
	for (const spots of shown) {
		// Each line takes its color in turn even when drifting has left it too short to draw, so
		// the others keep theirs.
		const which = Math.floor(random() * marks.length);
		if (spots.length > 1) {
			byColor[which].push(smoothLineParts(simplified(spots, step * 0.08), false));
		}
	}
	const taper: TStroke["widthProfile"] =
		variant === "tapered"
			? [
					[0, 0],
					[0.5, 1],
					[1, 0],
				]
			: [];
	const shapes: TShape[] = [backdropOf(options, group.id)];
	byColor.forEach((parts, which) => {
		if (parts.length > 0) {
			shapes.push(
				linesShape(
					`Flow ${which + 1}`,
					group.id,
					gathered(parts),
					patternStrokeOf(
						options,
						ownLinePaint(options, { kind: "solid", color: marks[which] }),
						taper,
					),
					options,
				),
			);
		}
	});
	return { shapes, groups: [group] };
};
