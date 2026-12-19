import { hsvToRgb, mixColors, toHex } from "#/lib/color";
import { degToRad, type IBounds, seededRandom, TAU, type TVec } from "#/lib/math";

import { membersOf } from "./groups";
import { makeEdge, makeGroup, makePoint, newShape, rectShape } from "./makers";
import {
	FacetsSchema,
	type TDoc,
	type TEdge,
	type TGroup,
	type TPaint,
	type TPattern,
	type TPoint,
	type TShape,
} from "./schema";
import { freshTopologyOf } from "./topology";

/**
 * Patterns made from settings: a mesh of cells, bands stacked back to front, or shapes
 * strewn about, filling a box. What comes out is ordinary shapes (points, edges, a surface
 * per cell), so it takes facets, lights, fills and keyframes like anything drawn by hand.
 */

export type TPatternKind = TPattern["kind"];

/** How a mesh's cells get their colours. */
export type TPatternColoring = TPattern["coloring"];

/** A setting a kind of pattern goes by; the others don't change it. */
export type TPatternSetting = "size" | "stray" | "count" | "height" | "angle" | "coloring";

export interface IPatternKind {
	id: TPatternKind;
	name: string;
	/** A mesh is one shape with a surface per cell; layers and strewn shapes are several, in a group. */
	family: "mesh" | "layers" | "strewn";
	uses: TPatternSetting[];
	/** What `count` counts, for the kinds that use it. */
	countName?: string;
}

export const PATTERN_KINDS: IPatternKind[] = [
	{ id: "triangles", name: "Triangles", family: "mesh", uses: ["size", "stray", "coloring"] },
	{ id: "shards", name: "Shards", family: "mesh", uses: ["size", "stray", "coloring"] },
	{ id: "splinters", name: "Splinters", family: "mesh", uses: ["size", "stray", "coloring"] },
	{ id: "squares", name: "Squares", family: "mesh", uses: ["size", "stray", "coloring"] },
	{ id: "hexagons", name: "Hexagons", family: "mesh", uses: ["size", "coloring"] },
	{
		id: "stripes",
		name: "Stripes",
		family: "mesh",
		uses: ["size", "stray", "angle", "coloring"],
	},
	{
		id: "rays",
		name: "Rays",
		family: "mesh",
		uses: ["count", "stray", "coloring"],
		countName: "Rays",
	},
	{
		id: "waves",
		name: "Waves",
		family: "layers",
		uses: ["count", "size", "height"],
		countName: "Layers",
	},
	{
		id: "peaks",
		name: "Peaks",
		family: "layers",
		uses: ["count", "size", "height"],
		countName: "Layers",
	},
	{
		id: "steps",
		name: "Steps",
		family: "layers",
		uses: ["count", "size", "height"],
		countName: "Layers",
	},
	{
		id: "bubbles",
		name: "Bubbles",
		family: "strewn",
		uses: ["count", "size"],
		countName: "Bubbles",
	},
	{
		id: "rings",
		name: "Rings",
		family: "layers",
		uses: ["count", "stray"],
		countName: "Rings",
	},
	{ id: "dots", name: "Dots", family: "strewn", uses: ["size", "stray", "angle"] },
	{
		id: "blobs",
		name: "Blobs",
		family: "strewn",
		uses: ["count", "size", "stray"],
		countName: "Blobs",
	},
	{
		id: "wash",
		name: "Color wash",
		family: "layers",
		uses: ["count", "size"],
		countName: "Patches",
	},
];

export type TPatternOptions = TPattern;

export const DEFAULT_PATTERN: Omit<TPatternOptions, "box"> = {
	kind: "triangles",
	size: 40,
	stray: 0.5,
	count: 5,
	height: 0.5,
	angle: 45,
	coloring: "gradient",
	gradientShape: "linear",
	hasLines: false,
	lineWidth: 1,
	lineColor: null,
	lineStyle: "solid",
	colors: ["#1d1b4b", "#7a3cff", "#ff3d81", "#ffc53d"],
	margin: 0,
	seed: 1,
};

/** Sets of colours that go together, dark first: what a random pattern is coloured from. */
export const PATTERN_COLOR_SETS: { name: string; colors: string[] }[] = [
	{ name: "Dusk", colors: ["#1d1b4b", "#7a3cff", "#ff3d81", "#ffc53d"] },
	{ name: "Woodland", colors: ["#3a3240", "#4e4f30", "#7d7d2f", "#a0977b"] },
	{ name: "Deep sea", colors: ["#04162e", "#0b4f8a", "#19b3c4", "#b8f5e0"] },
	{ name: "Ember", colors: ["#1f0a0a", "#8a1c1c", "#f25c1f", "#ffd36b"] },
	{ name: "Forest", colors: ["#0b1f17", "#1f6b47", "#7fc96b", "#f2f0c4"] },
	{ name: "Candy", colors: ["#2b1055", "#d53f8c", "#ff9ec4", "#fff1b8"] },
	{ name: "Ice", colors: ["#0a1128", "#274690", "#8fb8ed", "#f1f7ff"] },
	{ name: "Neon", colors: ["#0a0a14", "#00e5ff", "#ff2bd6", "#f9f871"] },
	{ name: "Clay", colors: ["#2d1e17", "#a4553b", "#e0a76f", "#f6e7cf"] },
	{ name: "Ink", colors: ["#101014", "#3a3a46", "#9a9aa8", "#f2f2f5"] },
	{ name: "Orchard", colors: ["#1b2a1f", "#d1495b", "#edae49", "#66a182"] },
	{ name: "Plum", colors: ["#1a0b2e", "#5b2a86", "#c964cf", "#ffd6f5"] },
];

/**
 * Four colours made up from a seed that go together, dark first: one hue for the dark base,
 * and from there round the wheel by even steps (a near neighbour, or far across) while each
 * is lighter than the last and the last is pale.
 */
export const randomColors = (seed: number): string[] => {
	const random = seededRandom(seed * 40503 + 7);
	const hue = random() * 360;
	// Small steps keep to one family of colour; a large one reaches across the wheel.
	const step =
		(random() < 0.6 ? 20 + random() * 35 : 70 + random() * 60) * (random() < 0.5 ? 1 : -1);
	const looks = [
		{ s: 0.7 + random() * 0.25, v: 0.16 + random() * 0.12 },
		{ s: 0.7 + random() * 0.25, v: 0.55 + random() * 0.25 },
		{ s: 0.6 + random() * 0.35, v: 0.9 + random() * 0.1 },
		{ s: 0.15 + random() * 0.3, v: 0.96 + random() * 0.04 },
	];
	return looks.map(({ s, v }, index) =>
		toHex(hsvToRgb({ h: (((hue + step * index) % 360) + 360) % 360, s, v })),
	);
};

/**
 * A whole pattern at random: its kind, its colours and every setting, each within what
 * tends to look good. The same seed is the same pattern.
 */
export const randomPattern = (seed: number): Omit<TPatternOptions, "box"> => {
	const random = seededRandom(seed * 2654435761 + 17);
	const pick = <T>(from: readonly T[]) => from[Math.floor(random() * from.length)];
	const between = (low: number, high: number) => Math.round(low + random() * (high - low));
	const kind = pick(PATTERN_KINDS);
	const set = pick(PATTERN_COLOR_SETS).colors;
	// Sometimes the other way round, light first, and sometimes fewer of them.
	const ordered = random() < 0.25 ? [...set].reverse() : set;
	const colors = random() < 0.25 ? [ordered[0], ordered[2], ordered[3]] : ordered;
	const counts: Partial<Record<TPatternKind, [number, number]>> = {
		rays: [8, 36],
		bubbles: [20, 140],
		rings: [4, 14],
		blobs: [3, 9],
		wash: [3, 8],
	};
	const [fewest, most] = counts[kind.id] ?? [3, 8];
	const sizes: Partial<Record<TPatternKind, [number, number]>> = {
		bubbles: [8, 28],
		dots: [12, 36],
		blobs: [50, 140],
		wash: [50, 120],
		splinters: [60, 160],
		waves: [40, 140],
		peaks: [40, 140],
		steps: [30, 100],
	};
	const [smallest, largest] = sizes[kind.id] ?? [24, 90];
	const hasLines = kind.family === "mesh" && random() < 0.35;
	return {
		kind: kind.id,
		size: between(smallest, largest),
		stray: Math.round(random() * 100) / 100,
		count: between(fewest, most),
		height: Math.round((0.2 + random() * 0.7) * 100) / 100,
		angle: between(-12, 12) * 15,
		coloring: pick(["gradient", "gradient", "palette", "facets"] as const),
		gradientShape: pick(["linear", "linear", "radial", "conic", "spiral"] as const),
		hasLines,
		lineWidth: pick([1, 1, 1.5, 2, 3]),
		lineColor: null,
		lineStyle: pick(["solid", "solid", "dashed", "dotted"] as const),
		colors,
		margin: 0,
		seed: between(1, 9999),
	};
};

/** No more cells than this, however small they're asked for: past it a shape is too heavy to work on. */
const MOST_CELLS = 4000;

/** The colour a share of the way along the colours, from the first at 0 to the last at 1. */
const rampOf = (colors: string[], share: number) => {
	if (colors.length === 1) {
		return colors[0];
	}
	const at = Math.min(Math.max(share, 0), 1) * (colors.length - 1);
	const from = Math.min(Math.floor(at), colors.length - 2);
	return mixColors(colors[from], colors[from + 1], at - from);
};

const NO_STROKE = { enabled: false } as const;

/** The colour of a mesh's lines: the one chosen, or a darker shade of the first colour. */
export const patternLineColor = (options: Pick<TPatternOptions, "lineColor" | "colors">) =>
	options.lineColor ?? mixColors(options.colors[0], "#000000", 0.55);

/** The stroke that draws the lines between a mesh's cells. */
const lineStrokeOf = (options: TPatternOptions) => {
	const width = options.lineWidth;
	const dashes = {
		solid: { cap: "round", dashLength: 0, dashGap: 0 },
		dashed: { cap: "butt", dashLength: width * 4, dashGap: width * 3 },
		// A dash too short to see, with round ends: a row of dots.
		dotted: { cap: "round", dashLength: 0.01, dashGap: width * 2.5 },
	}[options.lineStyle];
	return {
		enabled: true,
		paint: { kind: "solid", color: patternLineColor(options) },
		width,
		...dashes,
	};
};

/**
 * One shape from cells given as outlines: corners that coincide become one point and sides
 * that coincide one edge, so neighbours share them and each cell is a surface.
 */
const meshShape = (name: string, cells: TVec[][], options: TPatternOptions): TShape => {
	const { box, colors, coloring, hasLines } = options;
	const points = new Map<string, TPoint>();
	const edges = new Map<string, TEdge>();
	const pointAt = (at: TVec) => {
		const key = `${Math.round(at[0] * 100)},${Math.round(at[1] * 100)}`;
		const known = points.get(key);
		if (known) {
			return known;
		}
		const made = makePoint(at);
		points.set(key, made);
		return made;
	};
	for (const cell of cells) {
		const corners = cell.map(pointAt);
		corners.forEach((a, i) => {
			const b = corners[(i + 1) % corners.length];
			if (a.id === b.id) {
				return;
			}
			const key = a.id < b.id ? `${a.id}+${b.id}` : `${b.id}+${a.id}`;
			if (!edges.has(key)) {
				edges.set(key, makeEdge(a.id, b.id));
			}
		});
	}
	const base = colors[0];
	const shape = newShape({
		name,
		points: [...points.values()],
		edges: [...edges.values()],
		origin: [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2],
		fill: { kind: "solid", color: base },
		stroke: hasLines ? lineStrokeOf(options) : NO_STROKE,
	} as Partial<TShape>);
	if (coloring === "facets") {
		shape.facets = FacetsSchema.parse({ enabled: true, lightAngle: -60, contrast: 0.5 });
		return shape;
	}
	if (coloring === "gradient") {
		// The shape's own fill, flat on each surface: it stays a gradient to change afterwards.
		shape.fill = gradientOf(options);
		return shape;
	}
	// Mixed: each cell is dealt one of the colours.
	const random = seededRandom(options.seed * 7919 + 13);
	for (const surface of freshTopologyOf(shape).surfaces) {
		shape.surfaces[surface.key] = {
			kind: "solid",
			color: colors[Math.floor(random() * colors.length)],
		};
	}
	return shape;
};

/** How far each cell of a mesh strays along its gradient, so neighbours differ a little. */
const CELL_VARIATION = 0.16;

/**
 * The gradient a mesh's colours are laid by, as a fill: the colours at even stops, along
 * the angle, out from the middle, round it, or round and outward at once.
 */
const gradientOf = (options: TPatternOptions): TPaint => {
	const { box, colors } = options;
	const evenly = (list: string[]) =>
		(list.length === 1 ? [list[0], list[0]] : list).map((color, i, all) => ({
			offset: i / (all.length - 1),
			color,
		}));
	const common = { span: "shape", perSurface: { variation: CELL_VARIATION } } as const;
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	// Out to the corners, as a share of the longer side.
	const toCorners = Math.hypot(width, height) / 2 / Math.max(width, height);
	switch (options.gradientShape) {
		case "radial":
			return {
				kind: "radial",
				stops: evenly(colors),
				gradientCenter: [0.5, 0.5],
				gradientRadius: toCorners,
				...common,
			};
		case "conic":
			return {
				kind: "conic",
				stops: evenly(colors),
				gradientCenter: [0.5, 0.5],
				gradientAngle: options.angle,
				gradientTurns: 0,
				gradientRadius: toCorners,
				...common,
			};
		case "spiral":
			return {
				kind: "conic",
				// There and back through the colours, so the coil has no seam.
				stops: evenly([...colors, ...colors.slice(0, -1).reverse()]),
				gradientCenter: [0.5, 0.5],
				gradientAngle: options.angle,
				gradientTurns: 2,
				gradientRadius: toCorners,
				...common,
			};
		default:
			return {
				kind: "linear",
				stops: evenly(colors),
				// Stripes run along the angle, so their colours run across it.
				gradientAngle: options.angle + (options.kind === "stripes" ? 90 : 0),
				...common,
			};
	}
};

/** What's left of an outline on the side of a line that `normal` points away from. */
const cutBy = (outline: TVec[], on: TVec, normal: TVec): TVec[] => {
	const sideOf = (at: TVec) => (at[0] - on[0]) * normal[0] + (at[1] - on[1]) * normal[1];
	const kept: TVec[] = [];
	outline.forEach((a, i) => {
		const b = outline[(i + 1) % outline.length];
		const [sideA, sideB] = [sideOf(a), sideOf(b)];
		if (sideA <= 0) {
			kept.push(a);
		}
		if (sideA < 0 !== sideB < 0 && sideA !== 0 && sideB !== 0) {
			const t = sideA / (sideA - sideB);
			kept.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
		}
	});
	return kept;
};

const cornersOf = (box: IBounds): TVec[] => [
	[box.minX, box.minY],
	[box.maxX, box.minY],
	[box.maxX, box.maxY],
	[box.minX, box.maxY],
];

/** What's left of an outline inside a box. */
const withinBox = (outline: TVec[], box: IBounds) => {
	let kept = cutBy(outline, [box.minX, 0], [-1, 0]);
	kept = cutBy(kept, [box.maxX, 0], [1, 0]);
	kept = cutBy(kept, [0, box.minY], [0, -1]);
	return cutBy(kept, [0, box.maxY], [0, 1]);
};

const areaOf = (outline: TVec[]) => {
	let twice = 0;
	outline.forEach((a, i) => {
		const b = outline[(i + 1) % outline.length];
		twice += a[0] * b[1] - b[0] * a[1];
	});
	return Math.abs(twice) / 2;
};

/** The size to go by so that no more than `MOST_CELLS` cells of it fit the box. */
const sizeFor = (box: IBounds, size: number, cellsPerSquare = 1) => {
	const area = (box.maxX - box.minX) * (box.maxY - box.minY);
	return Math.max(size, Math.sqrt((area * cellsPerSquare) / MOST_CELLS), 2);
};

/** Triangles between two rows of points that each run from left to right. */
const stripOf = (upper: TVec[], lower: TVec[]) => {
	const triangles: TVec[][] = [];
	let i = 0;
	let j = 0;
	while (i < upper.length - 1 || j < lower.length - 1) {
		// On along whichever row's next point comes first.
		const takesUpper =
			j >= lower.length - 1 || (i < upper.length - 1 && upper[i + 1][0] <= lower[j + 1][0]);
		if (takesUpper) {
			triangles.push([upper[i], upper[i + 1], lower[j]]);
			i++;
		} else {
			triangles.push([upper[i], lower[j + 1], lower[j]]);
			j++;
		}
	}
	return triangles;
};

const trianglesIn = ({ box, size, stray, seed }: TPatternOptions) => {
	const random = seededRandom(seed);
	const side = sizeFor(box, size, 2.3);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const columns = Math.max(Math.round(width / side), 1);
	const rows = Math.max(Math.round(height / ((side * Math.sqrt(3)) / 2)), 1);
	const reach = (Math.min(width / columns, height / rows) * stray * 0.42) / 1;
	const grid: TVec[][] = [];
	for (let row = 0; row <= rows; row++) {
		// Every other row is half a cell along, with a point at each end of the box as well.
		const xs =
			row % 2 === 0
				? Array.from({ length: columns + 1 }, (_, c) => (c * width) / columns)
				: [0, ...Array.from({ length: columns }, (_, c) => ((c + 0.5) * width) / columns), width];
		const isEdgeRow = row === 0 || row === rows;
		grid.push(
			xs.map((x, c): TVec => {
				const isEnd = c === 0 || c === xs.length - 1;
				// Points on the box's own edge stay on it.
				return [
					box.minX + x + (isEnd ? 0 : (random() - 0.5) * 2 * reach),
					box.minY + (row * height) / rows + (isEdgeRow ? 0 : (random() - 0.5) * 2 * reach),
				];
			}),
		);
	}
	const cells: TVec[][] = [];
	for (let row = 0; row < rows; row++) {
		cells.push(...stripOf(grid[row], grid[row + 1]));
	}
	return cells;
};

const squaresIn = ({ box, size, stray, seed }: TPatternOptions) => {
	const random = seededRandom(seed);
	const side = sizeFor(box, size);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const columns = Math.max(Math.round(width / side), 1);
	const rows = Math.max(Math.round(height / side), 1);
	const reach = Math.min(width / columns, height / rows) * stray * 0.4;
	const grid: TVec[][] = [];
	for (let row = 0; row <= rows; row++) {
		grid.push(
			Array.from({ length: columns + 1 }, (_, column): TVec => {
				const onSide = column === 0 || column === columns;
				const onEnd = row === 0 || row === rows;
				return [
					box.minX + (column * width) / columns + (onSide ? 0 : (random() - 0.5) * 2 * reach),
					box.minY + (row * height) / rows + (onEnd ? 0 : (random() - 0.5) * 2 * reach),
				];
			}),
		);
	}
	const cells: TVec[][] = [];
	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			cells.push([
				grid[row][column],
				grid[row][column + 1],
				grid[row + 1][column + 1],
				grid[row + 1][column],
			]);
		}
	}
	return cells;
};

const hexagonsIn = ({ box, size }: TPatternOptions) => {
	// `size` is a hexagon from flat side to flat side.
	const across = sizeFor(box, size, 1.2);
	const radius = across / Math.sqrt(3);
	const cells: TVec[][] = [];
	for (let row = 0; box.minY + row * radius * 1.5 - radius < box.maxY; row++) {
		const shift = row % 2 === 0 ? 0 : across / 2;
		for (let column = 0; box.minX + column * across + shift - across / 2 < box.maxX; column++) {
			const middle: TVec = [box.minX + column * across + shift, box.minY + row * radius * 1.5];
			const outline = Array.from({ length: 6 }, (_, corner): TVec => {
				const angle = (TAU * (corner + 0.5)) / 6;
				return [middle[0] + Math.cos(angle) * radius, middle[1] + Math.sin(angle) * radius];
			});
			const kept = withinBox(outline, box);
			if (kept.length >= 3 && areaOf(kept) > 0.5) {
				cells.push(kept);
			}
		}
	}
	return cells;
};

const stripesIn = ({ box, size, stray, angle, seed }: TPatternOptions) => {
	const random = seededRandom(seed);
	const turn = degToRad(angle);
	// Stripes run along the angle; they follow one another across it.
	const across: TVec = [-Math.sin(turn), Math.cos(turn)];
	const spans = cornersOf(box).map((corner) => corner[0] * across[0] + corner[1] * across[1]);
	const [low, high] = [Math.min(...spans), Math.max(...spans)];
	const width = Math.max(size, (high - low) / 600, 2);
	const cells: TVec[][] = [];
	let from = low;
	while (from < high - 1e-6) {
		const to = Math.min(from + width * (1 + (random() - 0.5) * 1.6 * stray), high);
		const strip = cutBy(
			cutBy(cornersOf(box), [across[0] * to, across[1] * to], across),
			[across[0] * from, across[1] * from],
			[-across[0], -across[1]],
		);
		if (strip.length >= 3 && areaOf(strip) > 0.5) {
			cells.push(strip);
		}
		from = to;
	}
	return cells;
};

const raysIn = ({ box, count, stray, seed }: TPatternOptions) => {
	const random = seededRandom(seed);
	const rays = Math.min(Math.max(Math.round(count), 3), 360);
	const middle: TVec = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	const step = TAU / rays;
	const turns = Array.from(
		{ length: rays },
		(_, i) => i * step + (random() - 0.5) * step * 0.8 * stray,
	);
	return turns.flatMap((from, i) => {
		const to = i === rays - 1 ? turns[0] + TAU : turns[i + 1];
		// Between two lines through the middle: the box cut by each.
		const wedge = cutBy(cutBy(cornersOf(box), middle, [Math.sin(from), -Math.cos(from)]), middle, [
			-Math.sin(to),
			Math.cos(to),
		]);
		return wedge.length >= 3 && areaOf(wedge) > 0.5 ? [wedge] : [];
	});
};

/** Triangles joining strewn points so that none is long and thin where a rounder one would do. */
const joined = (spots: TVec[]): TVec[][] => {
	const xs = spots.map((spot) => spot[0]);
	const ys = spots.map((spot) => spot[1]);
	const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1);
	const middle: TVec = [
		(Math.max(...xs) + Math.min(...xs)) / 2,
		(Math.max(...ys) + Math.min(...ys)) / 2,
	];
	// One triangle round everything to begin with; what touches it is taken out at the end.
	const all: TVec[] = [
		...spots,
		[middle[0] - span * 20, middle[1] - span],
		[middle[0], middle[1] + span * 20],
		[middle[0] + span * 20, middle[1] - span],
	];
	interface ITriangle {
		corners: [number, number, number];
		x: number;
		y: number;
		reach: number;
	}
	const triangleOf = (a: number, b: number, c: number): ITriangle | null => {
		const [[ax, ay], [bx, by], [cx, cy]] = [all[a], all[b], all[c]];
		const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
		if (Math.abs(d) < 1e-9) {
			return null;
		}
		const x =
			((ax * ax + ay * ay) * (by - cy) +
				(bx * bx + by * by) * (cy - ay) +
				(cx * cx + cy * cy) * (ay - by)) /
			d;
		const y =
			((ax * ax + ay * ay) * (cx - bx) +
				(bx * bx + by * by) * (ax - cx) +
				(cx * cx + cy * cy) * (bx - ax)) /
			d;
		return { corners: [a, b, c], x, y, reach: (ax - x) ** 2 + (ay - y) ** 2 };
	};
	const first = triangleOf(spots.length, spots.length + 1, spots.length + 2);
	let triangles: ITriangle[] = first ? [first] : [];
	spots.forEach(([x, y], spot) => {
		// Every triangle whose circle holds the new point goes; the hole is joined to the point.
		const sides = new Map<string, [number, number]>();
		const kept: ITriangle[] = [];
		for (const triangle of triangles) {
			if ((x - triangle.x) ** 2 + (y - triangle.y) ** 2 >= triangle.reach) {
				kept.push(triangle);
				continue;
			}
			const [a, b, c] = triangle.corners;
			for (const [from, to] of [
				[a, b],
				[b, c],
				[c, a],
			]) {
				const key = from < to ? `${from}+${to}` : `${to}+${from}`;
				// A side two of them share is inside the hole.
				if (sides.has(key)) {
					sides.delete(key);
				} else {
					sides.set(key, [from, to]);
				}
			}
		}
		for (const [from, to] of sides.values()) {
			const made = triangleOf(from, to, spot);
			if (made) {
				kept.push(made);
			}
		}
		triangles = kept;
	});
	return triangles
		.filter((triangle) => triangle.corners.every((corner) => corner < spots.length))
		.map((triangle) => triangle.corners.map((corner) => all[corner]));
};

/** The least a shard's height is, as a share of its longest side: thinner reads as a splinter. */
const THINNEST_SHARD = 0.22;

const shardsIn = ({ box, size, stray, seed }: TPatternOptions) => {
	const random = seededRandom(seed);
	// Joining is slow for a great many points, so fewer here than in the even meshes.
	const side = Math.max(sizeFor(box, size, 2), sizeFor(box, 2, 2) * 1.6);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const columns = Math.max(Math.round(width / side), 1);
	const rows = Math.max(Math.round(height / side), 1);
	const spots: TVec[] = [];
	/** Whether each point is on the box's edge, where it stays. */
	const fixed: boolean[] = [];
	// Never quite even: points in a row all on one circle can't be joined one right way.
	const reach = 0.12 + stray * 0.42;
	const cell = Math.min(width / columns, height / rows);
	// Points that land close together, or close to an edge, make slivers: a point is thrown
	// again until it keeps this far from the ones before it and from the box's edges.
	const apart = cell * 0.5;
	const fromEdge = cell * 0.4;
	const isInside = ([x, y]: TVec) =>
		x - box.minX >= fromEdge &&
		box.maxX - x >= fromEdge &&
		y - box.minY >= fromEdge &&
		box.maxY - y >= fromEdge;
	// The ones before it that can be near are the last of its own row and the row above.
	const isApart = ([x, y]: TVec) =>
		spots.slice(-(columns + 3)).every((spot) => Math.hypot(spot[0] - x, spot[1] - y) >= apart);
	for (let row = 0; row <= rows; row++) {
		for (let column = 0; column <= columns; column++) {
			const onSide = column === 0 || column === columns;
			const onEnd = row === 0 || row === rows;
			const thrown = (): TVec => [
				box.minX + ((column + (onSide ? 0 : (random() - 0.5) * 2 * reach)) * width) / columns,
				box.minY + ((row + (onEnd ? 0 : (random() - 0.5) * 2 * reach)) * height) / rows,
			];
			let spot = thrown();
			// A point on the box's edge slides along it, so it only has the others to keep from.
			const isClear = (one: TVec) => isApart(one) && (onSide || onEnd || isInside(one));
			for (let tries = 0; tries < 16 && !isClear(spot); tries++) {
				spot = thrown();
			}
			spots.push(spot);
			fixed.push(onSide || onEnd);
		}
	}
	// What's still a sliver after joining has a point all but on the side across from it:
	// that point is moved off the side, and the points are joined again.
	let triangles = joined(spots);
	for (let pass = 0; pass < 4; pass++) {
		let moved = false;
		for (const triangle of triangles) {
			const lengths = triangle.map((corner, at) =>
				Math.hypot(corner[0] - triangle[(at + 1) % 3][0], corner[1] - triangle[(at + 1) % 3][1]),
			);
			const longest = lengths.indexOf(Math.max(...lengths));
			const from = triangle[longest];
			const to = triangle[(longest + 1) % 3];
			const tip = triangle[(longest + 2) % 3];
			const along: TVec = [
				(to[0] - from[0]) / lengths[longest],
				(to[1] - from[1]) / lengths[longest],
			];
			const off = (tip[0] - from[0]) * -along[1] + (tip[1] - from[1]) * along[0];
			const wanted = lengths[longest] * THINNEST_SHARD;
			const index = spots.findIndex((spot) => spot[0] === tip[0] && spot[1] === tip[1]);
			if (Math.abs(off) >= wanted || index < 0 || fixed[index]) {
				continue;
			}
			const push = (wanted - Math.abs(off)) * (off < 0 ? -1 : 1) * 1.1;
			const next: TVec = [tip[0] - along[1] * push, tip[1] + along[0] * push];
			if (isInside(next)) {
				spots[index] = next;
				moved = true;
			}
		}
		if (!moved) {
			break;
		}
		triangles = joined(spots);
	}
	return triangles.filter((triangle) => areaOf(triangle) > 0.01);
};

/** How many shards a splinter is made of, at the fewest and the most. */
const SPLINTER_SHARDS = { fewest: 2, most: 7 };

/**
 * Large angular pieces with many corners, some of them bent inward: shards joined a few at
 * a time into one outline each, so hardly any is a triangle.
 */
const splintersIn = (options: TPatternOptions): TVec[][] => {
	// A splinter is several shards, so the shards under it are that much smaller.
	const shards = shardsIn({ ...options, size: options.size * 0.5 });
	const random = seededRandom(options.seed * 31 + 7);
	const keyOf = (spot: TVec) => `${spot[0]},${spot[1]}`;
	const sideOf = (from: TVec, to: TVec) => [keyOf(from), keyOf(to)].sort().join("|");
	const sidesOf = (shard: TVec[]) =>
		shard.map((corner, at) => sideOf(corner, shard[(at + 1) % shard.length]));
	// Which shards lie on each side: two for a side inside the box, one for a side on its edge.
	const across = new Map<string, number[]>();
	shards.forEach((shard, index) => {
		for (const side of sidesOf(shard)) {
			across.set(side, [...(across.get(side) ?? []), index]);
		}
	});
	/** The outline round some shards as one loop of corners, or null when they don't make one. */
	const outlineOf = (members: number[]): TVec[] | null => {
		const counts = new Map<string, number>();
		for (const index of members) {
			for (const side of sidesOf(shards[index])) {
				counts.set(side, (counts.get(side) ?? 0) + 1);
			}
		}
		// The sides on the outside, each as its shard walks it, by the corner it starts from.
		const next = new Map<string, TVec[]>();
		let outer = 0;
		for (const index of members) {
			const shard = shards[index];
			shard.forEach((from, at) => {
				const to = shard[(at + 1) % shard.length];
				if (counts.get(sideOf(from, to)) === 1) {
					next.set(keyOf(from), [...(next.get(keyOf(from)) ?? []), to]);
					outer++;
				}
			});
		}
		// A corner the outline passes twice means it pinches or has a hole: not one loop.
		if ([...next.values()].some((ways) => ways.length !== 1)) {
			return null;
		}
		const start = shards[members[0]].find((corner) => next.has(keyOf(corner)));
		if (!start) {
			return null;
		}
		const loop: TVec[] = [start];
		let at = next.get(keyOf(start))?.[0];
		while (at && keyOf(at) !== keyOf(start) && loop.length <= outer) {
			loop.push(at);
			at = next.get(keyOf(at))?.[0];
		}
		return loop.length === outer ? loop : null;
	};
	const taken = new Set<number>();
	const splinters: TVec[][] = [];
	const order = shards.map((_, index) => index).sort(() => random() - 0.5);
	for (const first of order) {
		if (taken.has(first)) {
			continue;
		}
		taken.add(first);
		const members = [first];
		let outline: TVec[] = shards[first];
		const wanted =
			SPLINTER_SHARDS.fewest +
			Math.floor(random() * (SPLINTER_SHARDS.most - SPLINTER_SHARDS.fewest + 1));
		while (members.length < wanted) {
			const beside = [
				...new Set(
					members.flatMap((index) =>
						sidesOf(shards[index]).flatMap((side) => across.get(side) ?? []),
					),
				),
			].filter((index) => !taken.has(index));
			if (beside.length === 0) {
				break;
			}
			const added = beside[Math.floor(random() * beside.length)];
			const grown = outlineOf([...members, added]);
			if (!grown) {
				break;
			}
			members.push(added);
			taken.add(added);
			outline = grown;
		}
		splinters.push(outline);
	}
	return splinters;
};

const MESHES: Partial<Record<TPatternKind, (options: TPatternOptions) => TVec[][]>> = {
	triangles: trianglesIn,
	shards: shardsIn,
	splinters: splintersIn,
	squares: squaresIn,
	hexagons: hexagonsIn,
	stripes: stripesIn,
	rays: raysIn,
};

/** Bands across the box, each from its own line down to the bottom, the nearest last. */
const layersIn = (options: TPatternOptions): { shapes: TShape[]; groups: TGroup[] } => {
	const { box, kind, colors, height } = options;
	const random = seededRandom(options.seed);
	const layers = Math.min(Math.max(Math.round(options.count), 1), 24);
	const width = box.maxX - box.minX;
	const tall = box.maxY - box.minY;
	const bends = Math.min(Math.max(Math.round(width / Math.max(options.size, 4)), 1), 200);
	const name = PATTERN_KINDS.find((one) => one.id === kind)?.name ?? "Layers";
	const group = makeGroup(name);
	const backdrop = rectShape(box.minX, box.minY, width, tall, {
		name: "Backdrop",
		groupId: group.id,
		fill: { kind: "solid", color: rampOf(colors, 0) },
		stroke: NO_STROKE,
	} as Partial<TShape>);
	const shapes = Array.from({ length: layers }, (_, layer) => {
		const level = box.minY + (tall * (layer + 0.9)) / (layers + 0.9);
		const swing = (tall / (layers + 1)) * height * 0.95;
		const heights = Array.from({ length: bends + 1 }, () => level + (random() - 0.5) * 2 * swing);
		const xs = Array.from({ length: bends + 1 }, (_, bend) => {
			const isEnd = bend === 0 || bend === bends;
			// Peaks don't stand at even distances.
			const drift = kind === "peaks" && !isEnd ? (random() - 0.5) * 0.7 : 0;
			return box.minX + ((bend + drift) * width) / bends;
		});
		const line: TVec[] =
			kind === "steps"
				? xs.slice(0, -1).flatMap((x, bend): TVec[] => [
						[x, heights[bend]],
						[xs[bend + 1], heights[bend]],
					])
				: xs.map((x, bend): TVec => [x, heights[bend]]);
		const points = [
			...line.map((at) => makePoint(at)),
			makePoint([box.maxX, box.maxY]),
			makePoint([box.minX, box.maxY]),
		];
		const edges = points.map((point, i) => {
			const next = points[(i + 1) % points.length];
			if (kind !== "waves" || i >= line.length - 1) {
				return makeEdge(point.id, next.id);
			}
			// A smooth line through the bends: each handle a third of the way along the line
			// between the bend's neighbours.
			const lean = (at: number): TVec => {
				const before = line[Math.max(at - 1, 0)];
				const after = line[Math.min(at + 1, line.length - 1)];
				return [(after[0] - before[0]) / 6, (after[1] - before[1]) / 6];
			};
			const [out, into] = [lean(i), lean(i + 1)];
			return makeEdge(point.id, next.id, out, [-into[0], -into[1]]);
		});
		return newShape({
			name: `${name} ${layer + 1}`,
			groupId: group.id,
			points,
			edges,
			origin: [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2],
			fill: { kind: "solid", color: rampOf(colors, (layer + 1) / layers) },
			stroke: NO_STROKE,
		} as Partial<TShape>);
	});
	return { shapes: [backdrop, ...shapes], groups: [group] };
};

/** Circles strewn over the box without touching, one shape for each colour. */
const bubblesIn = (options: TPatternOptions): { shapes: TShape[]; groups: TGroup[] } => {
	const { box, colors, size } = options;
	const random = seededRandom(options.seed);
	const wanted = Math.min(Math.max(Math.round(options.count), 1), 600);
	const placed: { at: TVec; radius: number; color: number }[] = [];
	for (let tries = 0; placed.length < wanted && tries < wanted * 40; tries++) {
		const radius = Math.max(size * (0.25 + random() * random() * 1.5), 1);
		const at: TVec = [
			box.minX + radius + random() * Math.max(box.maxX - box.minX - radius * 2, 0),
			box.minY + radius + random() * Math.max(box.maxY - box.minY - radius * 2, 0),
		];
		const gap = size * 0.12;
		if (
			placed.every(
				(other) =>
					Math.hypot(at[0] - other.at[0], at[1] - other.at[1]) > radius + other.radius + gap,
			)
		) {
			placed.push({ at, radius, color: Math.floor(random() * colors.length) });
		}
	}
	const group = makeGroup("Bubbles");
	// A quarter of a circle as one curve.
	const quarter = 0.5522847498;
	const shapes = colors.flatMap((color, which) => {
		const circles = placed.filter((bubble) => bubble.color === which);
		if (circles.length === 0) {
			return [];
		}
		const points: TPoint[] = [];
		const edges: TEdge[] = [];
		for (const { at, radius } of circles) {
			const k = radius * quarter;
			const ring = [
				makePoint([at[0] + radius, at[1]]),
				makePoint([at[0], at[1] + radius]),
				makePoint([at[0] - radius, at[1]]),
				makePoint([at[0], at[1] - radius]),
			];
			points.push(...ring);
			edges.push(
				makeEdge(ring[0].id, ring[1].id, [0, k], [k, 0]),
				makeEdge(ring[1].id, ring[2].id, [-k, 0], [0, k]),
				makeEdge(ring[2].id, ring[3].id, [0, -k], [-k, 0]),
				makeEdge(ring[3].id, ring[0].id, [k, 0], [0, -k]),
			);
		}
		return [
			newShape({
				name: `Bubbles ${which + 1}`,
				groupId: group.id,
				points,
				edges,
				origin: [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2],
				fill: { kind: "solid", color },
				stroke: NO_STROKE,
			} as Partial<TShape>),
		];
	});
	return { shapes, groups: shapes.length > 0 ? [group] : [] };
};

const middleOf = (box: IBounds): TVec => [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];

/** A rectangle over the whole box in the first colour, which the rest lies on. */
const backdropOf = ({ box, colors }: TPatternOptions, groupId: string) =>
	rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: "Backdrop",
		groupId,
		fill: { kind: "solid", color: colors[0] },
		stroke: NO_STROKE,
	} as Partial<TShape>);

/** A closed shape of straight sides. */
const outlineShape = (
	name: string,
	groupId: string,
	outline: TVec[],
	color: string,
	box: IBounds,
) => {
	const points = outline.map((at) => makePoint(at));
	return newShape({
		name,
		groupId,
		points,
		edges: points.map((point, i) => makeEdge(point.id, points[(i + 1) % points.length].id)),
		origin: middleOf(box),
		fill: { kind: "solid", color },
		stroke: NO_STROKE,
	} as Partial<TShape>);
};

/** Rings round the middle of the box, the widest first, cut off at the box's edges. */
const ringsIn = (options: TPatternOptions): { shapes: TShape[]; groups: TGroup[] } => {
	const { box, colors, stray } = options;
	const random = seededRandom(options.seed);
	const rings = Math.min(Math.max(Math.round(options.count), 1), 60);
	const middle = middleOf(box);
	const far = Math.hypot(box.maxX - middle[0], box.maxY - middle[1]);
	const group = makeGroup("Rings");
	// Each ring's own width, some wider than others; together they reach the corners.
	const widths = Array.from({ length: rings }, () => 1 + (random() - 0.5) * 1.6 * stray);
	const whole = widths.reduce((sum, width) => sum + width, 0);
	let radius = far;
	const shapes = widths.flatMap((width, ring) => {
		const circle = Array.from({ length: 96 }, (_, step): TVec => {
			const angle = (TAU * step) / 96;
			return [middle[0] + Math.cos(angle) * radius, middle[1] + Math.sin(angle) * radius];
		});
		radius -= (far * width) / whole;
		const kept = withinBox(circle, box);
		const color = rampOf(colors, rings === 1 ? 1 : ring / (rings - 1));
		return kept.length >= 3 ? [outlineShape(`Ring ${ring + 1}`, group.id, kept, color, box)] : [];
	});
	return { shapes, groups: [group] };
};

/** The most dots made, however small and close they're asked for. */
const MOST_DOTS = 1600;

/** A quarter of a circle as one curve: how long its handles are, as a share of the radius. */
const QUARTER = 0.5522847498;

/** The points and edges of circles, as one shape's. */
const circlesOf = (circles: { at: TVec; radius: number }[]) => {
	const points: TPoint[] = [];
	const edges: TEdge[] = [];
	for (const { at, radius } of circles) {
		const k = radius * QUARTER;
		const ring = [
			makePoint([at[0] + radius, at[1]]),
			makePoint([at[0], at[1] + radius]),
			makePoint([at[0] - radius, at[1]]),
			makePoint([at[0], at[1] - radius]),
		];
		points.push(...ring);
		edges.push(
			makeEdge(ring[0].id, ring[1].id, [0, k], [k, 0]),
			makeEdge(ring[1].id, ring[2].id, [-k, 0], [0, k]),
			makeEdge(ring[2].id, ring[3].id, [0, -k], [-k, 0]),
			makeEdge(ring[3].id, ring[0].id, [k, 0], [0, -k]),
		);
	}
	return { points, edges };
};

/**
 * Dots in rows, every other row half a step along, growing and changing colour along the
 * angle as in a halftone. One shape for each step of colour.
 */
const dotsIn = (options: TPatternOptions): { shapes: TShape[]; groups: TGroup[] } => {
	const { box, colors, stray } = options;
	const random = seededRandom(options.seed);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const step = Math.max(options.size, Math.sqrt((width * height) / MOST_DOTS), 3);
	const turn = degToRad(options.angle);
	const along: TVec = [Math.cos(turn), Math.sin(turn)];
	const spans = cornersOf(box).map((corner) => corner[0] * along[0] + corner[1] * along[1]);
	const [low, high] = [Math.min(...spans), Math.max(...spans)];
	const bands = Math.max(colors.length * 2 - 1, 1);
	const byBand: { at: TVec; radius: number }[][] = Array.from({ length: bands }, () => []);
	const rows = Math.max(Math.floor(height / (step * 0.866)), 1);
	const columns = Math.max(Math.floor(width / step), 1);
	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns - (row % 2); column++) {
			const at: TVec = [
				box.minX + (column + 0.5 + (row % 2) / 2) * (width / columns),
				box.minY + (row + 0.5) * (height / rows),
			];
			const share = (at[0] * along[0] + at[1] * along[1] - low) / Math.max(high - low, 1e-6);
			// From small to nearly touching along the angle, each a little off by how irregular it is.
			const radius = step * (0.12 + share * 0.3) * (1 + (random() - 0.5) * stray);
			const band = Math.min(Math.floor(share * bands), bands - 1);
			byBand[band].push({ at, radius: Math.max(Math.min(radius, step * 0.48), 0.5) });
		}
	}
	const group = makeGroup("Dots");
	const shapes = byBand.flatMap((circles, band) =>
		circles.length > 0
			? [
					newShape({
						name: `Dots ${band + 1}`,
						groupId: group.id,
						...circlesOf(circles),
						origin: middleOf(box),
						fill: { kind: "solid", color: rampOf(colors, bands === 1 ? 0 : band / (bands - 1)) },
						stroke: NO_STROKE,
					} as Partial<TShape>),
				]
			: [],
	);
	return { shapes, groups: shapes.length > 0 ? [group] : [] };
};

/** Soft round shapes on a backdrop, each a smooth line through points round its middle. */
const blobsIn = (options: TPatternOptions): { shapes: TShape[]; groups: TGroup[] } => {
	const { box, colors, stray } = options;
	const random = seededRandom(options.seed);
	const blobs = Math.min(Math.max(Math.round(options.count), 1), 60);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const group = makeGroup("Blobs");
	const others = colors.length > 1 ? colors.slice(1) : colors;
	const shapes = Array.from({ length: blobs }, (_, blob) => {
		// No larger than fits the box, and wholly inside it.
		const reach = Math.min(options.size * (0.7 + random() * 1.1), width / 2, height / 2);
		const middle: TVec = [
			box.minX + reach + random() * (width - reach * 2),
			box.minY + reach + random() * (height - reach * 2),
		];
		const bends = 7;
		const spots = Array.from({ length: bends }, (_, bend): TVec => {
			const angle = (TAU * (bend + (random() - 0.5) * 0.5 * stray)) / bends;
			const far = reach * (1 - random() * 0.55 * stray);
			return [middle[0] + Math.cos(angle) * far, middle[1] + Math.sin(angle) * far];
		});
		const points = spots.map((at) => makePoint(at));
		const lean = (at: number): TVec => {
			const before = spots[(at + bends - 1) % bends];
			const after = spots[(at + 1) % bends];
			return [(after[0] - before[0]) / 6, (after[1] - before[1]) / 6];
		};
		const edges = points.map((point, i) => {
			const [out, into] = [lean(i), lean((i + 1) % bends)];
			return makeEdge(point.id, points[(i + 1) % bends].id, out, [-into[0], -into[1]]);
		});
		return newShape({
			name: `Blob ${blob + 1}`,
			groupId: group.id,
			points,
			edges,
			origin: middle,
			fill: { kind: "solid", color: others[Math.floor(random() * others.length)] },
			stroke: NO_STROKE,
			opacity: 0.85,
		} as Partial<TShape>);
	});
	return { shapes: [backdropOf(options, group.id), ...shapes], groups: [group] };
};

/**
 * Soft patches of colour that run into one another: each a rectangle over the whole box,
 * filled from a colour at a place in it out to nothing.
 */
const washIn = (options: TPatternOptions): { shapes: TShape[]; groups: TGroup[] } => {
	const { box, colors } = options;
	const random = seededRandom(options.seed);
	const patches = Math.min(Math.max(Math.round(options.count), 1), 24);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const group = makeGroup("Color wash");
	const others = colors.length > 1 ? colors.slice(1) : colors;
	const shapes = Array.from({ length: patches }, (_, patch) => {
		const color = others[patch % others.length];
		// `size` is a patch's reach, given as a share of the box's longer side.
		const reach = Math.min(
			Math.max((options.size * 4 * (0.7 + random() * 0.6)) / Math.max(width, height), 0.05),
			1.5,
		);
		return rectShape(box.minX, box.minY, width, height, {
			name: `Patch ${patch + 1}`,
			groupId: group.id,
			fill: {
				kind: "radial",
				stops: [
					{ offset: 0, color: `${color.slice(0, 7)}e6` },
					{ offset: 0.5, color: `${color.slice(0, 7)}66` },
					{ offset: 1, color: `${color.slice(0, 7)}00` },
				],
				gradientCenter: [random(), random()],
				gradientRadius: reach,
				span: "shape",
			},
			stroke: NO_STROKE,
		} as Partial<TShape>);
	});
	return { shapes: [backdropOf(options, group.id), ...shapes], groups: [group] };
};

/** The shapes of a pattern, the lowest first, and the group they're in when they're several. */
export const makePattern = (options: TPatternOptions): { shapes: TShape[]; groups: TGroup[] } => {
	// The margin comes off the box all round, and never takes more than leaves something to fill.
	const { minX, minY, maxX, maxY } = options.box;
	const margin = Math.min(options.margin, (maxX - minX) / 2 - 1, (maxY - minY) / 2 - 1);
	const box =
		margin > 0
			? { minX: minX + margin, minY: minY + margin, maxX: maxX - margin, maxY: maxY - margin }
			: options.box;
	if (!(box.maxX - box.minX > 1) || !(box.maxY - box.minY > 1) || options.colors.length === 0) {
		return { shapes: [], groups: [] };
	}
	// Made for the box inside the margin; the group keeps the settings as they were given.
	const within = { ...options, box };
	const cells = MESHES[options.kind];
	if (cells) {
		const name = PATTERN_KINDS.find((kind) => kind.id === options.kind)?.name ?? "Pattern";
		const group = makeGroup(name, { pattern: options });
		return {
			shapes: [{ ...meshShape(name, cells(within), within), groupId: group.id }],
			groups: [group],
		};
	}
	const others: Partial<Record<TPatternKind, typeof layersIn>> = {
		bubbles: bubblesIn,
		rings: ringsIn,
		dots: dotsIn,
		blobs: blobsIn,
		wash: washIn,
	};
	const made = (others[options.kind] ?? layersIn)(within);
	return {
		shapes: made.shapes,
		groups: made.groups.map((group) => ({ ...group, pattern: options })),
	};
};

type TShapesAndGroups = Pick<TDoc, "shapes" | "groups">;

/**
 * A document with a pattern added as a group of its own, under everything or over it.
 * With an outline, the group is clipped by that shape: the pattern shows only inside it.
 */
export const withPatternAdded = (
	doc: TShapesAndGroups,
	options: TPatternOptions,
	isBehind: boolean,
	outline: TShape | null = null,
): TShapesAndGroups & { addedIds: string[] } => {
	const made = makePattern(options);
	if (made.shapes.length === 0) {
		return { shapes: doc.shapes, groups: doc.groups, addedIds: [] };
	}
	const [group] = made.groups;
	const mask: TShape[] = outline
		? [
				{
					...structuredClone(outline),
					id: `${group.id}-outline`,
					name: "Outline",
					groupId: group.id,
					linkId: null,
					fill: null,
					stroke: { ...outline.stroke, enabled: false },
					glow: { ...outline.glow, enabled: false },
					effects: [],
					follow: null,
					isHidden: false,
					opacity: 1,
				},
			]
		: [];
	const added = [...mask, ...made.shapes];
	return {
		shapes: isBehind ? [...added, ...doc.shapes] : [...doc.shapes, ...added],
		groups: [...doc.groups, { ...group, isClipped: mask.length > 0 }],
		addedIds: added.map((shape) => shape.id),
	};
};

/**
 * A document with a pattern's group made again from other settings: everything in it but a
 * clipped group's mask is replaced, where it was. A mesh keeps its shape's id and its
 * facets' lights, so what lights it and what's keyframed on it carry over.
 */
export const withPatternRemade = (
	doc: TShapesAndGroups,
	groupId: string,
	options: TPatternOptions,
): TShapesAndGroups => {
	const group = doc.groups.find((one) => one.id === groupId);
	const made = makePattern(options);
	if (!group || made.shapes.length === 0) {
		return doc;
	}
	const members = membersOf(doc, groupId);
	const mask = group.isClipped ? members.slice(0, 1) : [];
	const old = members.slice(mask.length);
	const gone = new Set(old.map((shape) => shape.id));
	const fresh = made.shapes.map((shape, i) => {
		const before = old.length === made.shapes.length ? old[i] : undefined;
		const lit =
			before && shape.facets.enabled && before.facets.enabled
				? { ...shape.facets, lightIds: before.facets.lightIds, lightTint: before.facets.lightTint }
				: shape.facets;
		return { ...shape, id: before?.id ?? shape.id, groupId, facets: lit };
	});
	const at = doc.shapes.findIndex((shape) => gone.has(shape.id));
	const rest = doc.shapes.filter((shape) => !gone.has(shape.id));
	const place = at < 0 ? rest.length : at;
	return {
		shapes: [...rest.slice(0, place), ...fresh, ...rest.slice(place)],
		groups: doc.groups.map((one) =>
			one.id === groupId ? { ...one, name: made.groups[0].name, pattern: options } : one,
		),
	};
};
