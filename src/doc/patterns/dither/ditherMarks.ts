import { makeEdge, newShapeOf } from "#/doc/makers";
import { type TDotShape } from "#/doc/schema/look";
import { type TPoint, type TShape } from "#/doc/schema/shape";
import { lerp, seededRandom, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import {
	type markColorsOf,
	middleOf,
	NO_STROKE,
	numberedIds,
	outlinesParts,
} from "../shared/parts";

/**
 * What Dither draws its picture with in place of specks: dashes as long as it's light, squares
 * that split where there's more to see, and squares halved across a corner. Each is made for the same `size` as a speck is, some way larger.
 */

/** The marks that aren't specks, by the shape that's picked. */
export const LARGE_MARKS = ["dash", "split", "half"] as const;
export type TLargeMark = (typeof LARGE_MARKS)[number];

/** The most of them across the whole picture; smaller ones are drawn as small as this allows. */
const MOST_MARKS = 5000;
/** Of the smallest squares, which are points and few of them drawn. */
const MOST_SMALL = 24_000;

/** What's drawn, as the marks ask for it: places are shares of the box, from its top left. */
export interface IDitherPicture {
	options: TPattern;
	groupId: string;
	marks: ReturnType<typeof markColorsOf>;
	/** How light it is at a place, from 0 to 1; `aside` is how far a glitch has pushed it, in px. */
	toneAt: (across: number, down: number, aside?: number) => number;
	/** The color at each place of a grid, from 0 (the ground's) up, by the method. */
	levelsOn: (columns: number, rows: number, tones: Float64Array) => Uint8Array;
	/** How far aside each row is pushed, as a share of the box's width. */
	pushesOf: (rows: number) => number[];
	glowOf: (level: number) => TShape["glow"];
	idOf: () => string;
}

const pointAt = (id: string, [x, y]: TVec): TPoint => ({
	id,
	x,
	y,
	isDot: false,
	cornerRadius: null,
});

/** The color of a tone that isn't broken up: flat steps, the ground's only where it's all but dark. */
const flatLevel = (tone: number, levels: number) =>
	Math.min(Math.floor(tone * levels), levels - 1) + 1;

const shapeOf = (
	{ options, groupId, glowOf }: IDitherPicture,
	name: string,
	level: number,
	rest: Partial<TShape>,
) =>
	newShapeOf({
		name,
		groupId,
		origin: middleOf(options.box),
		fill: null,
		stroke: NO_STROKE,
		glow: glowOf(level),
		...rest,
	} as unknown as Partial<TShape>);

/** Many marks of one outline as points drawn as dots, a shape to each size and color. */
const dotShapes = (picture: IDitherPicture, shape: TDotShape) => {
	const lots = new Map<string, { level: number; size: number; points: TPoint[] }>();

	return {
		add: (level: number, size: number, at: TVec) => {
			const key = `${level} ${size.toFixed(2)}`;
			const lot = lots.get(key) ?? { level, size, points: [] };
			lots.set(key, lot);
			lot.points.push(pointAt(picture.idOf(), at));
		},
		made: () =>
			[...lots.values()]
				.sort((one, other) => one.level - other.level || one.size - other.size)
				.map(({ level, size, points }) =>
					shapeOf(picture, `${shape === "square" ? "Squares" : "Dots"} ${level}`, level, {
						points,
						edges: [],
						dots: {
							enabled: true,
							placement: "everyPoint",
							shape,
							size: Math.max(size, 0.5),
							color: picture.marks[level - 1],
						},
					} as unknown as Partial<TShape>),
				),
	};
};

/** Whole marks across and down the box, about as large as wanted. */
const gridOf = (
	{ options: { box } }: IDitherPicture,
	wide: number,
	tall: number,
	most = MOST_MARKS,
) => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const grown = Math.max(Math.sqrt((width * height) / most / (wide * tall)), 1);
	const columns = Math.max(Math.round(width / (wide * grown)), 1);
	const rows = Math.max(Math.round(height / ((width / columns) * (tall / wide))), 1);

	return { columns, rows, wide: width / columns, tall: height / rows };
};

/** How a mark's size follows the picture, in so few steps that marks alike share a shape. */
const shrunk = (tone: number, shrink: number) =>
	shrink > 0 ? lerp(1, 0.3 + 0.7 * (Math.min(Math.floor(tone * 5), 4) / 4), shrink) : 1;

/** Rows of dashes, each as long as it's light where it lies: a speck in the dark, all but a line in the light. */
const dashesIn = (picture: IDitherPicture): TShape[] => {
	const { options, marks, toneAt, idOf } = picture;
	const { box, size, cellGap } = options;
	const { columns, rows, wide, tall } = gridOf(picture, size * 5, size * 2);
	const thick = tall * 0.7 * (1 - cellGap);
	const pushes = picture.pushesOf(rows);
	const lines = marks.map(() => ({
		points: [] as TPoint[],
		edges: [] as TShape["edges"],
	}));
	const specks = dotShapes(picture, "circle");
	const longest = Math.max(wide - thick * 0.18, thick);

	for (let row = 0; row < rows; row++) {
		// Every other row lies over the last one's gaps, as bricks do; one more reaches in from the side.
		const isAside = row % 2 === 1;

		for (let column = isAside ? -1 : 0; column < columns; column++) {
			const across = (column + (isAside ? 1 : 0.5)) / columns;
			const down = (row + 0.5) / rows;
			const tone = toneAt(across, down, pushes[row] * (box.maxX - box.minX));
			const long = longest * tone;

			if (long < thick * 0.16) {
				continue;
			}

			const level = flatLevel(tone, marks.length);
			const [x, y] = [box.minX + across * (box.maxX - box.minX), box.minY + (row + 0.5) * tall];

			if (long <= thick) {
				// Smaller than its line is wide it's a dot, in few sizes.
				specks.add(level, (thick * Math.ceil((long / thick) * 6)) / 6, [x, y]);
				continue;
			}

			const half = (long - thick) / 2;
			const ends = [pointAt(idOf(), [x - half, y]), pointAt(idOf(), [x + half, y])];
			lines[level - 1].points.push(...ends);
			lines[level - 1].edges.push({ ...makeEdge(ends[0].id, ends[1].id), id: idOf() });
		}
	}

	return [
		...specks.made(),
		...lines.flatMap(({ points, edges }, i) =>
			points.length === 0
				? []
				: [
						shapeOf(picture, `Dashes ${i + 1}`, i + 1, {
							points,
							edges,
							stroke: {
								enabled: true,
								paint: { kind: "solid", color: marks[i] },
								width: thick,
								cap: "round",
							},
						} as unknown as Partial<TShape>),
					],
		),
	];
};

interface ILot {
	points: TPoint[];
	edges: TShape["edges"];
}

/** The largest square, in the smallest ones along a side. */
const LARGEST_SQUARE = 8;
/** The least room between them, as a share of the smallest. */
const HAIRLINE = 0.08;

/** Squares that split into four, and those again, where the picture changes: large where it's even, fine along its edges. */
const splitIn = (picture: IDitherPicture): TShape[] => {
	const { options, marks, toneAt } = picture;
	const { box, size, cellGap, dither, seed } = options;
	const { columns, rows, wide, tall } = gridOf(picture, size, size, MOST_SMALL);
	const tones = new Float64Array(columns * rows);

	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			tones[row * columns + column] = toneAt((column + 0.5) / columns, (row + 0.5) / rows);
		}
	}

	const random = seededRandom(seed * 577 + 3);
	// Drawn once for every place, so a square that comes back has the chance it had before.
	const chances = Float64Array.from({ length: columns * rows }, () => random());
	const squares = dotShapes(picture, "square");
	const strewn = dither.strength * 0.22;
	const lay = (left: number, top: number, side: number) => {
		if (left >= columns || top >= rows) {
			return;
		}

		const chance = chances[top * columns + left];
		let [low, high, sum] = [1, 0, 0];
		const isWhole = left + side <= columns && top + side <= rows;

		if (isWhole) {
			for (let row = top; row < top + side; row++) {
				for (let column = left; column < left + side; column++) {
					const tone = tones[row * columns + column];
					low = Math.min(low, tone);
					high = Math.max(high, tone);
					sum += tone;
				}
			}
		}

		// Where two colors meet it goes on splitting, as far from there as they're strewn among each other.
		const isMixed =
			Math.round(low * marks.length - strewn) !== Math.round(high * marks.length + strewn);

		if (!isWhole || (side > 1 && isMixed && chance > 0.1)) {
			const half = side / 2;

			for (const [across, down] of [
				[0, 0],
				[half, 0],
				[0, half],
				[half, half],
			]) {
				lay(left + across, top + down, half);
			}

			return;
		}

		const tone = sum / side ** 2;
		// Fine ones are strewn between two colors, as specks are; a large one takes the nearer.
		const stray = (dither.strength * (chance - 0.5) * 0.9) / side;
		const level = tone <= 0 ? 0 : Math.round(tone * marks.length + stray);

		if (level <= 0) {
			return;
		}

		const taken = Math.min(level, marks.length);
		// There's always a hairline between them, or nobody would see how they split.
		const across = Math.max(wide, tall) * (side - Math.max(cellGap, HAIRLINE));
		squares.add(taken, across * shrunk(tone, dither.shrink), [
			box.minX + (left + side / 2) * wide,
			box.minY + (top + side / 2) * tall,
		]);
	};

	for (let top = 0; top < rows; top += LARGEST_SQUARE) {
		for (let left = 0; left < columns; left += LARGEST_SQUARE) {
			lay(left, top, LARGEST_SQUARE);
		}
	}

	return squares.made();
};

/** Squares halved from corner to corner, each half a color of its own. */
const halvesIn = (picture: IDitherPicture): TShape[] => {
	const { options, marks, toneAt, idOf } = picture;
	const { box, size, cellGap, dither, seed } = options;
	const { columns, rows, wide, tall } = gridOf(picture, size * 3, size * 3);
	const random = seededRandom(seed * 743 + 11);
	const pushes = picture.pushesOf(rows);
	const falls = Array.from({ length: columns * rows }, () => random() < 0.5);
	// The halves of a row one after the other: the left one, then the right.
	const tones = new Float64Array(columns * 2 * rows);

	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			const isFalling = falls[row * columns + column];

			for (const half of [0, 1]) {
				const across = (column + (half === 0 ? 1 / 3 : 2 / 3)) / columns;
				const down = (row + (isFalling === (half === 0) ? 2 / 3 : 1 / 3)) / rows;
				tones[(row * columns + column) * 2 + half] = toneAt(
					across,
					down,
					pushes[row] * (box.maxX - box.minX),
				);
			}
		}
	}

	const levels = picture.levelsOn(columns * 2, rows, tones);
	const squares = dotShapes(picture, "square");
	const halves: TVec[][][] = marks.map(() => []);
	const isTight = cellGap === 0 && dither.shrink === 0;

	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			const at = (row * columns + column) * 2;
			const [left, right] = [levels[at], levels[at + 1]];
			const share = (1 - cellGap) * shrunk((tones[at] + tones[at + 1]) / 2, dither.shrink);
			const [x, y] = [box.minX + (column + 0.5) * wide, box.minY + (row + 0.5) * tall];
			// The whole square in the lower color, and the half of the higher one on it: no seam between.
			const lower = Math.min(left, right);

			if (lower > 0) {
				squares.add(
					lower,
					Math.max(wide, tall) * share + (isTight ? Math.min(wide * 0.04, 1) : 0),
					[x, y],
				);
			}

			if (left === right) {
				continue;
			}

			// A hair past its square, so nothing shows between halves of one color.
			const lap = isTight ? Math.min(wide * 0.02, 0.5) : 0;
			const [dx, dy] = [(wide * share) / 2 + lap, (tall * share) / 2 + lap];
			const isFalling = falls[at / 2];
			const side = left > right ? -1 : 1;
			const [top, bottom] = isFalling
				? [
						[x - dx, y - dy],
						[x + dx, y + dy],
					]
				: [
						[x + dx, y - dy],
						[x - dx, y + dy],
					];
			// The corner a half has to itself.
			const own = [x + side * dx, isFalling === (side === 1) ? y - dy : y + dy];
			halves[Math.max(left, right) - 1].push([top, bottom, own] as TVec[]);
		}
	}

	return [
		...squares.made(),
		...halves.flatMap((outlines, i) => {
			if (outlines.length === 0) {
				return [];
			}

			// Halves in one color that meet along a side stay apart, or a gap between them would be filled.
			const { points, edges } = apart(outlines, idOf);

			return [
				shapeOf(picture, `Halves ${i + 1}`, i + 1, {
					points,
					edges,
					fill: { kind: "solid", color: marks[i] },
				} as Partial<TShape>),
			];
		}),
	];
};

/** Outlines as one shape's points and edges, none shared. */
const apart = (outlines: TVec[][], idOf: () => string): ILot => {
	const lots = outlines.map((outline) => outlinesParts([outline], idOf));

	return {
		points: lots.flatMap(({ points }) => points),
		edges: lots.flatMap(({ edges }) => edges),
	};
};

const MARKS: Record<TLargeMark, (picture: IDitherPicture) => TShape[]> = {
	dash: dashesIn,
	split: splitIn,
	half: halvesIn,
};

/** The picture drawn with one of the large marks. */
export const largeMarksIn = (mark: TLargeMark, picture: Omit<IDitherPicture, "idOf">) =>
	MARKS[mark]({ ...picture, idOf: numberedIds("m") });
