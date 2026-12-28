import { makeEdge, makeGroup, makePoint, newShapeOf } from "#/doc/makers";
import type { TShape } from "#/doc/schema/shape";
import { boundsOf, degToRad, seededRandom, TAU, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import {
	backdropOf,
	circlesOf,
	cornersOf,
	type IPatternMade,
	markColorsOf,
	markOutline,
	middleOf,
	NO_STROKE,
	outlinesParts,
	rampOf,
	type TMarkShape,
} from "../shared/parts";
import { gridAcross } from "../shared/repeats";
import {
	copiesShown,
	distanceAcross,
	type IWrap,
	nearestCopy,
	nearestWave,
	outAndBack,
	roundsShown,
	wavesAt,
} from "../shared/wrap";

import { MOST_DOTS } from "./markKinds";

/** The points and edges of marks of an outline round places, as one shape's. */
const marksParts = (markShape: TMarkShape, marks: { at: TVec; radius: number }[]) => {
	const circles: { at: TVec; radius: number }[] = [];
	const outlines: TVec[][] = [];

	for (const mark of marks) {
		const outline = markOutline(markShape, mark.at, mark.radius, 0);

		if (outline) {
			outlines.push(outline);
		} else {
			circles.push(mark);
		}
	}

	const round = circlesOf(circles);
	const sided = outlinesParts(outlines);

	return { points: [...round.points, ...sided.points], edges: [...round.edges, ...sided.edges] };
};

/** Marks on a tile that repeats, wherever a copy of one shows, its outline's points and line too. */
const marksShown = <T extends { at: TVec; radius: number }>(
	wrap: IWrap,
	marks: T[],
	{ lineWidth }: TPattern,
) => roundsShown(wrap, marks, ({ radius }) => radius * 1.5, lineWidth * 2);

/** Circles strewn over the box without touching, one shape for each colour. */
export const bubblesIn = (options: TPattern, wrap?: IWrap): IPatternMade => {
	const { box, colors, size } = options;
	const random = seededRandom(options.seed);
	const wanted = Math.min(Math.max(Math.round(options.count), 1), 600);
	const placed: { at: TVec; radius: number; color: number }[] = [];
	// On a tile that repeats, they lie across its edges too, none so large it touches its own copy.
	const largest = wrap ? nearestCopy(wrap) * 0.45 : Number.POSITIVE_INFINITY;

	for (let tries = 0; placed.length < wanted && tries < wanted * 40; tries++) {
		const radius = Math.min(Math.max(size * (0.25 + random() * random() * 1.5), 1), largest);
		const inset = wrap ? 0 : radius;
		const at: TVec = [
			box.minX + inset + random() * Math.max(box.maxX - box.minX - inset * 2, 0),
			box.minY + inset + random() * Math.max(box.maxY - box.minY - inset * 2, 0),
		];
		const gap = size * 0.12;

		if (
			placed.every(
				(other) =>
					(wrap
						? distanceAcross(wrap, at, other.at)
						: Math.hypot(at[0] - other.at[0], at[1] - other.at[1])) >
					radius + other.radius + gap,
			)
		) {
			placed.push({ at, radius, color: Math.floor(random() * colors.length) });
		}
	}

	const group = makeGroup("Bubbles");
	const shapes = colors.flatMap((color, which) => {
		const own = placed.filter((bubble) => bubble.color === which);
		const mine = wrap ? marksShown(wrap, own, options) : own;

		if (mine.length === 0) {
			return [];
		}

		return [
			newShapeOf({
				name: `Bubbles ${which + 1}`,
				groupId: group.id,
				...marksParts(options.markShape, mine),
				origin: middleOf(box),
				fill: { kind: "solid", color },
				stroke: NO_STROKE,
			} as Partial<TShape>),
		];
	});

	return { shapes, groups: shapes.length > 0 ? [group] : [] };
};

/**
 * Dots in rows, every other row half a step along, growing and changing colour along the
 * angle as in a halftone. One shape for each step of colour.
 */
export const dotsIn = (options: TPattern, wrap?: IWrap): IPatternMade => {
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
	// On a tile that repeats, an even number of rows, all as long, and a halftone that grows and
	// shrinks again as it goes round.
	const grid = wrap && gridAcross(options, wrap, [step / 2, step * 0.866]);
	const wave = wrap && nearestWave(wrap, options.angle);
	const rows = grid?.rows ?? Math.max(Math.floor(height / (step * 0.866)), 1);
	const columns = grid?.columns ?? Math.max(Math.floor(width / step), 1);
	// How far apart two dots come out, side by side or slanting, which can be a little nearer.
	const apart = grid
		? Math.min(step, grid.cell[0] * 2, Math.hypot(grid.cell[0], grid.cell[1]))
		: step;

	for (let row = 0; row < rows; row++) {
		// A tile's columns are half as wide, with a dot in every other one.
		const inRow = grid ? Math.ceil((columns - (row % 2)) / 2) : columns - (row % 2);

		for (let column = 0; column < inRow; column++) {
			const at: TVec = [
				box.minX +
					(grid
						? (column * 2 + 0.5 + (row % 2)) * grid.cell[0]
						: (column + 0.5 + (row % 2) / 2) * (width / columns)),
				box.minY + (row + 0.5) * (height / rows),
			];
			const share =
				wrap && wave
					? outAndBack(wavesAt(wrap, wave, at))
					: (at[0] * along[0] + at[1] * along[1] - low) / Math.max(high - low, 1e-6);
			// From small to nearly touching along the angle, each a little off by how irregular it is.
			// Not growing at all, they're all one size.
			const smallest = Math.max(0.27 - options.height * 0.3, 0.02);
			const radius =
				step * (smallest + share * options.height * 0.6) * (1 + (random() - 0.5) * stray);
			const band = Math.min(Math.floor(share * bands), bands - 1);
			byBand[band].push({ at, radius: Math.max(Math.min(radius, apart * 0.48), 0.5) });
		}
	}

	const group = makeGroup("Dots");
	const shownByBand = wrap ? byBand.map((own) => marksShown(wrap, own, options)) : byBand;
	const shapes = shownByBand.flatMap((circles, band) =>
		circles.length > 0
			? [
					newShapeOf({
						name: `Dots ${band + 1}`,
						groupId: group.id,
						...marksParts(options.markShape, circles),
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
export const blobsIn = (options: TPattern, wrap?: IWrap): IPatternMade => {
	const { box, colors, stray } = options;
	const random = seededRandom(options.seed);
	const blobs = Math.min(Math.max(Math.round(options.count), 1), 60);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const group = makeGroup("Blobs");
	const others = markColorsOf(colors);
	const shapes = Array.from({ length: blobs }, (_, blob) => {
		// No larger than fits the box, and wholly inside it.
		const most = wrap ? nearestCopy(wrap) * 0.45 : Math.min(width / 2, height / 2);
		const reach = Math.min(options.size * (0.7 + random() * 1.1), most);
		const inset = wrap ? 0 : reach;
		const middle: TVec = [
			box.minX + inset + random() * (width - inset * 2),
			box.minY + inset + random() * (height - inset * 2),
		];
		const bends = 7;
		const spots = Array.from({ length: bends }, (_, bend): TVec => {
			const angle = (TAU * (bend + (random() - 0.5) * 0.5 * stray)) / bends;
			const far = reach * (1 - random() * 0.55 * stray);

			return [middle[0] + Math.cos(angle) * far, middle[1] + Math.sin(angle) * far];
		});
		const lean = (at: number): TVec => {
			const before = spots[(at + bends - 1) % bends];
			const after = spots[(at + 1) % bends];

			return [(after[0] - before[0]) / 6, (after[1] - before[1]) / 6];
		};
		const copies = wrap
			? copiesShown(wrap, [spots], boundsOf, reach / 2 + options.lineWidth * 2)
			: [{ by: [0, 0] as TVec }];
		const parts = copies.map(({ by }) => {
			const points = spots.map(([x, y]) => makePoint([x + by[0], y + by[1]]));
			const edges = points.map((point, i) => {
				const [out, into] = [lean(i), lean((i + 1) % bends)];

				return makeEdge(point.id, points[(i + 1) % bends].id, out, [-into[0], -into[1]]);
			});

			return { points, edges };
		});

		return newShapeOf({
			name: `Blob ${blob + 1}`,
			groupId: group.id,
			points: parts.flatMap(({ points }) => points),
			edges: parts.flatMap(({ edges }) => edges),
			origin: middle,
			fill: { kind: "solid", color: others[Math.floor(random() * others.length)] },
			stroke: NO_STROKE,
			opacity: 0.85,
		} as Partial<TShape>);
	});

	return { shapes: [backdropOf(options, group.id, wrap), ...shapes], groups: [group] };
};
