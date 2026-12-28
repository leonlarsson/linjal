import { degToRad, type IBounds, seededRandom, type TVec } from "#/lib/math";

import {
	areAllSurfaces,
	areaOf,
	atShareOf,
	bandColorOf,
	bandStartsOf,
	cornersOf,
	coverOfTurned,
	cutBy,
	joinedAtCorners,
	MOST_CELLS,
	middleOf,
	rayTurnsOf,
	sharesOf,
	sizeFor,
	type TPatternOptions,
	tidyOutline,
	turnedAbout,
	withinBox,
} from "../shared/parts";
import { fittedGrid, gridCell, type IWrap, movedBy } from "../shared/wrap";

/**
 * The tilings a mesh pattern is made of: each kind's cells as outlines, and what a cell is in
 * the tiling when that decides its colour (a cube's face, a brick's direction).
 */
export interface IMesh {
	cells: TVec[][];
	/**
	 * Each cell's colour, by its place in the tiling, for so many colours: neighbours never
	 * alike. Left out (or null for that many colours), any neighbours that differ do.
	 */
	tilesOf?: (colorCount: number) => number[] | null;
	/**
	 * How much lighter (above 0) or darker each cell is drawn, whatever its colour: a cube's
	 * top catches the light, one side is in shade.
	 */
	shades?: number[];
	/** Its cells all go round the same way, and irregular enough, one can fold over the next. */
	canFold?: boolean;
	/** On a tile that repeats, each cell's number in the tile: copies of one cell share it. */
	cellOf?: number[];
	/** The middle of each numbered cell, for cells that run on past what's shown. */
	middles?: TVec[];
	/** How long the lines along its cells are before they're the same again, where they never end. */
	lineLength?: number;
}

const mod = (value: number, by: number) => ((value % by) + by) % by;

/** Whether a place lies all but on one of the box's sides: neither on it nor clearly off it. */
const isHairFromEdge = ([x, y]: TVec, { minX, minY, maxX, maxY }: IBounds) =>
	[x - minX, maxX - x, y - minY, maxY - y].some(
		(off) => Math.abs(off) > 1e-6 && Math.abs(off) < 0.05,
	) &&
	x > minX - 1 &&
	x < maxX + 1 &&
	y > minY - 1 &&
	y < maxY + 1;

/** The cells of rectangles, whole or cut by the box, with each one's tile. */
const rectanglesIn = (
	rects: { x: number; y: number; width: number; height: number; tile: number }[],
	box: IBounds,
	turn = 0,
) => {
	const middle = middleOf(box);
	const outlines = rects.map(({ x, y, width, height }): TVec[] => {
		const corners: TVec[] = [
			[x, y],
			[x + width, y],
			[x + width, y + height],
			[x, y + height],
		];

		return turn === 0 ? corners : corners.map((corner) => turnedAbout(corner, middle, turn));
	});
	const cutToBox = (whole: TVec[][]) => {
		const cells: TVec[][] = [];
		const tiles: number[] = [];
		whole.forEach((outline, i) => {
			const kept = withinBox(outline, box);

			if (kept.length >= 3 && areaOf(kept) > 0.5) {
				cells.push(kept);
				tiles.push(rects[i].tile);
			}
		});

		return { cells, tiles };
	};
	const { cells, tiles } = cutToBox(outlines);
	const joinedCells = joinedAtCorners(cells);

	// Neighbours can take a corner a hair inside the box's edge for two places: their surfaces
	// then run together and lose their colours. Joined before they're cut, they're cut alike.
	return outlines.some((outline) => outline.some((corner) => isHairFromEdge(corner, box))) &&
		!areAllSurfaces(joinedCells)
		? cutToBox(joinedAtCorners(outlines))
		: { cells: joinedCells, tiles };
};

/**
 * Cells round points thrown about the box, each everything nearer its own point than any
 * other's: rounded, uneven polygons that fit together like cells under a lens.
 */
export const cellsIn = ({ box, size, stray, seed }: TPatternOptions, wrap?: IWrap): IMesh => {
	const random = seededRandom(seed);
	const side = sizeFor(box, size, 1.1);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const grid = wrap && fittedGrid(wrap, [side, side]);
	const columns = grid?.columns ?? Math.max(Math.round(width / side), 1);
	const rows = grid?.rows ?? Math.max(Math.round(height / side), 1);
	const [across, down] = [width / columns, height / rows];
	// Never quite a grid, which would be squares.
	const reach = 0.08 + stray * 0.42;
	const sites = Array.from({ length: rows }, (_, row) =>
		Array.from(
			{ length: columns },
			(_, column): TVec => [
				box.minX + (column + 0.5 + (random() - 0.5) * 2 * reach) * across,
				box.minY + (row + 0.5 + (random() - 0.5) * 2 * reach) * down,
			],
		),
	);
	/** A site by its place in the grid, which goes on over the edges of a tile that repeats. */
	const siteAt = (column: number, row: number): TVec | undefined => {
		if (!wrap) {
			return sites[row]?.[column];
		}

		const own = gridCell(wrap, columns, rows, column, row);

		return movedBy([sites[own.row][own.column]], own.by)[0];
	};
	const cells: TVec[][] = [];

	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			const site = sites[row][column];
			let cell = cornersOf(
				wrap
					? {
							minX: site[0] - across * 4,
							minY: site[1] - down * 4,
							maxX: site[0] + across * 4,
							maxY: site[1] + down * 4,
						}
					: box,
			);

			// Points can stray at most half a cell, so the nearest are within two rows and columns.
			for (let dr = -2; dr <= 2; dr++) {
				for (let dc = -2; dc <= 2; dc++) {
					const other = siteAt(column + dc, row + dr);

					if (!other || (dr === 0 && dc === 0)) {
						continue;
					}

					const half: TVec = [(site[0] + other[0]) / 2, (site[1] + other[1]) / 2];
					cell = cutBy(cell, half, [other[0] - site[0], other[1] - site[1]]);
				}
			}

			const kept = tidyOutline(cell);

			if (kept.length >= 3 && areaOf(kept) > 0.5) {
				cells.push(kept);
			}
		}
	}

	return { cells };
};

/** Which colour each face of a cube takes, for so many colours: the top the lightest. */
const cubeTiles = (colorCount: number) => [
	colorCount - 1,
	Math.max(colorCount - 2, 0),
	Math.max(colorCount - 3, 0),
];

/** A cube's faces drawn lighter and darker: the top, the left side, the right. */
const CUBE_SHADES = [0.14, 0, -0.16];

/** Cubes seen from a corner, stacked without gaps: each hexagon a top and two sides. */
export const cubesIn = ({ box, size }: TPatternOptions): IMesh => {
	// `size` is a cube from side to side; three cells to a cube.
	const across = sizeFor(box, size, 2.6);
	const radius = across / Math.sqrt(3);
	const corner = (middle: TVec, k: number): TVec => {
		const angle = degToRad(-90 + 60 * k);

		return [middle[0] + Math.cos(angle) * radius, middle[1] + Math.sin(angle) * radius];
	};
	const outlines: TVec[][] = [];
	const faces: number[] = [];

	for (let row = -1; box.minY + (row - 1) * radius * 1.5 < box.maxY; row++) {
		const shift = mod(row, 2) === 0 ? 0 : across / 2;

		for (let column = -1; box.minX + (column - 1) * across < box.maxX; column++) {
			const middle: TVec = [box.minX + column * across + shift, box.minY + row * radius * 1.5];
			const k = (at: number) => corner(middle, at);
			outlines.push(
				[middle, k(5), k(0), k(1)],
				[middle, k(3), k(4), k(5)],
				[middle, k(1), k(2), k(3)],
			);
			faces.push(0, 1, 2);
		}
	}

	const cells: TVec[][] = [];
	const kept: number[] = [];
	outlines.forEach((outline, i) => {
		const inside = withinBox(outline, box);

		if (inside.length >= 3 && areaOf(inside) > 0.5) {
			cells.push(inside);
			kept.push(faces[i]);
		}
	});

	return {
		cells,
		tilesOf: (colorCount) => {
			const tiles = cubeTiles(colorCount);

			return kept.map((face) => tiles[face]);
		},
		shades: kept.map((face) => CUBE_SHADES[face]),
	};
};

/** Bricks in rows, each row half a brick along; or stacked; or woven in pairs like a basket. */
export const bricksIn = ({ box, size, variant }: TPatternOptions): IMesh => {
	// `size` is a brick's height; a brick is twice as long.
	const tall = sizeFor(box, size, 0.5);
	const long = tall * 2;
	const rects: { x: number; y: number; width: number; height: number; tile: number }[] = [];

	if (variant === "basket") {
		for (let row = 0; box.minY + row * long < box.maxY; row++) {
			for (let column = 0; box.minX + column * long < box.maxX; column++) {
				const [x, y] = [box.minX + column * long, box.minY + row * long];
				const isAlong = (row + column) % 2 === 0;

				for (let pair = 0; pair < 2; pair++) {
					rects.push(
						isAlong
							? { x, y: y + pair * tall, width: long, height: tall, tile: 0 }
							: { x: x + pair * tall, y, width: tall, height: long, tile: 1 },
					);
				}
			}
		}
	} else {
		const isStacked = variant === "stacked";

		for (let row = 0; box.minY + row * tall < box.maxY; row++) {
			const shift = isStacked || row % 2 === 0 ? 0 : long / 2;

			for (let x = box.minX - shift; x < box.maxX; x += long) {
				rects.push({ x, y: box.minY + row * tall, width: long, height: tall, tile: 0 });
			}
		}
	}

	const { cells, tiles } = rectanglesIn(rects, box);

	return {
		cells,
		tilesOf:
			variant === "basket" ? (colorCount) => tiles.map((tile) => tile % colorCount) : undefined,
	};
};

/**
 * Bricks laid in a herringbone: each one meets the side of the next at a right angle, in
 * zigzags that run along the angle.
 */
export const herringboneIn = ({ box, size, angle }: TPatternOptions): IMesh => {
	// `size` is a brick's width; it's twice as long.
	const unit = sizeFor(box, size, 0.5);
	const turn = degToRad(angle - 45);
	const middle = middleOf(box);
	const cover = coverOfTurned(box, turn);
	const [lowX, highX] = [(cover.minX - middle[0]) / unit - 3, (cover.maxX - middle[0]) / unit + 1];
	const [lowY, highY] = [(cover.minY - middle[1]) / unit - 3, (cover.maxY - middle[1]) / unit + 1];
	const rects: { x: number; y: number; width: number; height: number; tile: number }[] = [];

	// A brick lying along at (a + 2b, a - 2b) and one standing up beside it, in units.
	for (let a = Math.floor((lowX + lowY) / 2) - 2; a <= Math.ceil((highX + highY) / 2) + 2; a++) {
		for (let b = Math.floor((lowX - highY) / 4) - 2; b <= Math.ceil((highX - lowY) / 4) + 2; b++) {
			const [x, y] = [a + 2 * b, a - 2 * b];

			if (x < lowX || x > highX || y < lowY || y > highY) {
				continue;
			}

			const pair = mod(a, 2) * 2;
			rects.push(
				{
					x: middle[0] + x * unit,
					y: middle[1] + y * unit,
					width: unit * 2,
					height: unit,
					tile: pair,
				},
				{
					x: middle[0] + (x + 2) * unit,
					y: middle[1] + (y - 1) * unit,
					width: unit,
					height: unit * 2,
					tile: pair + 1,
				},
			);
		}
	}

	const { cells, tiles } = rectanglesIn(rects, box, turn);

	return {
		cells,
		tilesOf: (colorCount) => tiles.map((tile) => (colorCount >= 4 ? tile : tile % 2) % colorCount),
	};
};

/** Zigzag bands, one under the next, each cut into the slanted pieces of its zigzag. */
/**
 * Chevrons as they were first drawn (the Classic style, which older links are given): the
 * zigzag turns every band and a quarter along, rises by `height` of that, and the colours are
 * counted from a band above the top. Kept exactly as it was, shares and all left out.
 */
const classicChevronsIn = ({ box, size, height }: TPatternOptions): IMesh => {
	const band = sizeFor(box, size, 1);
	const run = band * 1.25;
	const rise = run * height * 2;
	const width = box.maxX - box.minX;
	const turns = Math.max(Math.round(width / run), 1);
	const step = width / turns;
	const lineAt = (k: number, i: number): TVec => [
		box.minX + i * step,
		box.minY + k * band - (i % 2 === 0 ? 0 : rise),
	];
	const cells: TVec[][] = [];
	const bands: number[] = [];
	const lowest = -Math.ceil(rise / band) - 1;

	for (let k = lowest; box.minY + k * band < box.maxY + band; k++) {
		for (let i = 0; i < turns; i++) {
			const piece = withinBox(
				[lineAt(k, i), lineAt(k, i + 1), lineAt(k + 1, i + 1), lineAt(k + 1, i)],
				box,
			);

			if (piece.length >= 3 && areaOf(piece) > 0.5) {
				cells.push(piece);
				bands.push(k - lowest);
			}
		}
	}

	return { cells, tilesOf: (colorCount) => bands.map((k) => k % colorCount) };
};

export const chevronsIn = (options: TPatternOptions): IMesh => {
	if (options.variant === "classic") {
		return classicChevronsIn(options);
	}

	const { box, size, count, height, variant } = options;
	const band = sizeFor(box, size, 1);
	// `count` chevrons across, each a rise and a fall, their points reaching as far as `height`
	// says; Down turns them over, points below. Each band is as wide as its colour's share,
	// band 0 at the top.
	const width = box.maxX - box.minX;
	const turns = Math.max(Math.round(count), 1) * 2;
	const step = width / turns;
	const rise = step * height * 2;
	const raised = variant === "down" ? 0 : 1;
	const startOf = bandStartsOf(sharesOf(options), band);
	const lineAt = (k: number, i: number): TVec => [
		box.minX + i * step,
		box.minY + startOf(k) - (i % 2 === raised ? rise : 0),
	];
	const cells: TVec[][] = [];
	const bands: number[] = [];

	// Every line reaches the top at its unraised points, so nothing shows above band 0.
	for (let k = 0; box.minY + startOf(k) - rise < box.maxY && k < MOST_CELLS; k++) {
		for (let i = 0; i < turns; i++) {
			const piece = withinBox(
				[lineAt(k, i), lineAt(k, i + 1), lineAt(k + 1, i + 1), lineAt(k + 1, i)],
				box,
			);

			if (piece.length >= 3 && areaOf(piece) > 0.5) {
				cells.push(piece);
				bands.push(k);
			}
		}
	}

	return { cells, tilesOf: (colorCount) => bands.map((k) => bandColorOf(k, colorCount)) };
};

/**
 * Squares each cut on a diagonal, a dark half and a light, as in a quilt: turning in
 * pinwheels four at a time, or any way as it gets irregular.
 */
export const quiltIn = ({ box, size, stray, seed }: TPatternOptions): IMesh => {
	const random = seededRandom(seed);
	const side = sizeFor(box, size, 2);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const columns = Math.max(Math.round(width / side), 1);
	const rows = Math.max(Math.round(height / side), 1);
	const PINWHEEL = [
		[1, 2],
		[0, 3],
	];
	const cells: TVec[][] = [];
	const halves: { isDark: boolean; block: number }[] = [];

	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			const x0 = box.minX + (column * width) / columns;
			const x1 = box.minX + ((column + 1) * width) / columns;
			const y0 = box.minY + (row * height) / rows;
			const y1 = box.minY + ((row + 1) * height) / rows;
			const corners: TVec[] = [
				[x0, y0],
				[x1, y0],
				[x1, y1],
				[x0, y1],
			];
			// The corner its dark half holds.
			const dark = random() < stray ? Math.floor(random() * 4) : PINWHEEL[row % 2][column % 2];
			const at = (k: number) => corners[mod(k, 4)];
			const block = Math.floor(row / 2) + Math.floor(column / 2);
			cells.push(
				[at(dark - 1), at(dark), at(dark + 1)],
				[at(dark + 1), at(dark + 2), at(dark + 3)],
			);
			halves.push({ isDark: true, block }, { isDark: false, block });
		}
	}

	return {
		cells,
		tilesOf: (colorCount) =>
			colorCount < 3
				? halves.map(({ isDark }) => (isDark ? 0 : colorCount - 1))
				: halves.map(({ isDark, block }) => (isDark ? block % (colorCount - 1) : colorCount - 1)),
	};
};

const GOLDEN = (1 + Math.sqrt(5)) / 2;

/** How far out from its middle a Penrose tiling begins, and how often that's halved for its size. */
const halvingOf = ({ box, size, center }: Pick<TPatternOptions, "box" | "size" | "center">) => {
	const middle = atShareOf(box, center);
	const far =
		(Math.max(
			...cornersOf(box).map((corner) => Math.hypot(corner[0] - middle[0], corner[1] - middle[1])),
		) / // The ten triangles make a decagon, whose sides come closer than its corners.
			Math.cos(Math.PI / 10)) *
		1.02;
	const edge = sizeFor(box, size, 1.6);
	// Each halving makes the rhombs a golden ratio smaller and about 2.6 times as many.
	const halvings = Math.min(Math.max(Math.ceil(Math.log(far / edge) / Math.log(GOLDEN)), 1), 11);

	return { middle, far, halvings };
};

/** The largest size a Penrose tiling is still at its finest at: one more and it's halved once less. */
export const finestPenrose = (options: TPatternOptions) => {
	const { far, halvings } = halvingOf({ ...options, size: 0 });

	return Math.floor(far / GOLDEN ** (halvings - 1));
};

/**
 * A Penrose tiling of thick and thin rhombs, which never repeats: ten triangles round the
 * middle halved again and again in the golden ratio, and each two that share a long side
 * made one rhomb.
 */
export const penroseIn = (options: TPatternOptions): IMesh => {
	const { box, angle } = options;
	const { middle, far, halvings } = halvingOf(options);
	type TTriangle = [number, TVec, TVec, TVec];
	const turn = degToRad(angle);
	let triangles: TTriangle[] = Array.from({ length: 10 }, (_, i): TTriangle => {
		const point = (k: number): TVec => [
			middle[0] + Math.cos(turn + (k * Math.PI) / 10) * far,
			middle[1] + Math.sin(turn + (k * Math.PI) / 10) * far,
		];
		const [b, c] = [point(2 * i - 1), point(2 * i + 1)];

		return i % 2 === 0 ? [0, middle, c, b] : [0, middle, b, c];
	});
	const toward = (from: TVec, to: TVec, share: number): TVec => [
		from[0] + (to[0] - from[0]) * share,
		from[1] + (to[1] - from[1]) * share,
	];
	// Only the triangles that reach the box are halved again.
	const reaches = ([, a, b, c]: TTriangle) => {
		const xs = [a[0], b[0], c[0]];
		const ys = [a[1], b[1], c[1]];

		return (
			Math.max(...xs) >= box.minX &&
			Math.min(...xs) <= box.maxX &&
			Math.max(...ys) >= box.minY &&
			Math.min(...ys) <= box.maxY
		);
	};

	for (let pass = 0; pass < halvings; pass++) {
		const next: TTriangle[] = [];

		for (const [kind, a, b, c] of triangles) {
			if (kind === 0) {
				const p = toward(a, b, 1 / GOLDEN);
				next.push([0, c, p, b], [1, p, c, a]);
			} else {
				const q = toward(b, a, 1 / GOLDEN);
				const r = toward(b, c, 1 / GOLDEN);
				next.push([1, r, c, a], [1, q, r, b], [0, r, q, a]);
			}
		}

		triangles = next.filter(reaches);
	}

	// Two triangles on the same long side are one rhomb.
	const keyOf = (from: TVec, to: TVec) => {
		const [p, q] = [from, to].map((at) => `${Math.round(at[0] * 20)},${Math.round(at[1] * 20)}`);

		return p < q ? `${p}|${q}` : `${q}|${p}`;
	};
	const bySide = new Map<string, TTriangle[]>();

	for (const triangle of triangles) {
		const key = keyOf(triangle[2], triangle[3]);
		bySide.set(key, [...(bySide.get(key) ?? []), triangle]);
	}

	const outlines: TVec[][] = [];
	const kinds: number[] = [];

	for (const pair of bySide.values()) {
		const [[kind, a, b, c], other] = pair;
		outlines.push(other ? [a, b, other[1], c] : [a, b, c]);
		kinds.push(kind);
	}

	const cells: TVec[][] = [];
	const kept: number[] = [];
	outlines.forEach((outline, i) => {
		const inside = withinBox(outline, box);

		if (inside.length >= 3 && areaOf(inside) > 0.5) {
			cells.push(inside);
			kept.push(kinds[i]);
		}
	});

	return {
		cells: joinedAtCorners(cells),
		tilesOf: (colorCount) =>
			colorCount < 3
				? kept.map((kind) => kind % colorCount)
				: kept.map((kind) => (kind === 0 ? colorCount - 1 : Math.floor(colorCount / 2))),
	};
};

/**
 * The outlines round groups of cells, each group as one outline where its cells touch, or
 * several where they don't: the cells of a group must all go round the same way.
 */
const mergedOutlines = (groups: TVec[][][]): { outline: TVec[]; group: number }[] => {
	const STEP = 200;
	const spots = new Map<string, TVec>();
	const keyAt = (at: TVec) => {
		const [gx, gy] = [Math.round(at[0] * STEP), Math.round(at[1] * STEP)];

		for (let dx = -1; dx <= 1; dx++) {
			for (let dy = -1; dy <= 1; dy++) {
				const key = `${gx + dx},${gy + dy}`;

				if (spots.has(key)) {
					return key;
				}
			}
		}

		const key = `${gx},${gy}`;
		spots.set(key, at);

		return key;
	};
	const merged: { outline: TVec[]; group: number }[] = [];
	groups.forEach((cells, group) => {
		const sides = new Set<string>();
		const keyed = cells.map((cell) => cell.map(keyAt));

		for (const keys of keyed) {
			keys.forEach((from, i) => {
				const to = keys[(i + 1) % keys.length];

				if (from !== to) {
					sides.add(`${from}>${to}`);
				}
			});
		}

		// A side whose way back is also a side is inside the group.
		const next = new Map<string, string>();

		for (const side of sides) {
			const [from, to] = side.split(">");

			if (!sides.has(`${to}>${from}`)) {
				next.set(from, to);
			}
		}

		while (next.size > 0) {
			const [start] = next.keys();
			const loop: TVec[] = [];
			let at: string | undefined = start;

			while (at !== undefined && next.has(at)) {
				loop.push(spots.get(at) as TVec);
				const to: string | undefined = next.get(at);
				next.delete(at);
				at = to;
			}

			const kept = tidyOutline(loop);

			if (kept.length >= 3 && areaOf(kept) > 0.5) {
				merged.push({ outline: kept, group });
			}
		}
	});

	return merged;
};

/**
 * Rays out from a middle that curl as they go: each ray built of short pieces along its way
 * out, each piece cut by the box, and the pieces joined again into one outline (or several,
 * where a ray leaves the box and comes back).
 */
export const twistedRaysIn = (
	options: TPatternOptions,
	tileOf: (ray: number, rays: number) => number,
): { cells: TVec[][]; rays: number[] } => {
	const { box, count, stray, seed, twist, center } = options;
	const random = seededRandom(seed);
	const rays = Math.min(Math.max(Math.round(count), 3), 360);
	const middle = atShareOf(box, center);
	const far =
		Math.max(
			...cornersOf(box).map((corner) => Math.hypot(corner[0] - middle[0], corner[1] - middle[1])),
		) * 1.01;
	const turns = rayTurnsOf(rays, sharesOf(options), random, stray);
	const pieces = 48;
	const placeOf = (turn: number, share: number): TVec => {
		const angle = turn + twist * Math.PI * 2 * share;

		return [middle[0] + Math.cos(angle) * far * share, middle[1] + Math.sin(angle) * far * share];
	};
	const groups = turns.map((from, i) => {
		const to = i === rays - 1 ? turns[0] + Math.PI * 2 : turns[i + 1];
		const cells: TVec[][] = [];
		// A wide ray is cut across as well, so its outer side keeps to the curve; by as many
		// all the way out, so the pieces meet corner to corner.
		const across = Math.max(Math.ceil((to - from) * 12), 1);

		for (let piece = 0; piece < pieces; piece++) {
			const [inner, outer] = [piece / pieces, (piece + 1) / pieces];

			for (let k = 0; k < across; k++) {
				const [a, b] = [from + ((to - from) * k) / across, from + ((to - from) * (k + 1)) / across];
				const cell =
					piece === 0
						? [placeOf(a, 0), placeOf(a, outer), placeOf(b, outer)]
						: [placeOf(a, inner), placeOf(a, outer), placeOf(b, outer), placeOf(b, inner)];
				const kept = withinBox(cell, box);

				if (kept.length >= 3 && areaOf(kept) > 1e-4) {
					cells.push(kept);
				}
			}
		}

		return cells;
	});
	const merged = mergedOutlines(groups);

	return {
		cells: merged.map(({ outline }) => outline),
		rays: merged.map(({ group }) => tileOf(group, rays)),
	};
};
