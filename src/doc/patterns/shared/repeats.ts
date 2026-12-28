import { colorAtOffset } from "#/doc/look/gradientStops";
import { FacetsSchema, type TStroke } from "#/doc/schema/look";
import { type TPaint } from "#/doc/schema/paint";
import { shade } from "#/lib/color";
import {
	applyToDirection,
	boundsOf,
	degToRad,
	hashToUnit,
	invert,
	mod,
	multiply,
	rotation,
	scaleOf,
	seededRandom,
	type TMatrix,
	type TVec,
} from "#/lib/math";

import { whyNoPlantRepeat } from "../botanical/plants";
import type { IMesh } from "../tilings/tilings";

import { bendsAcross } from "./across";
import {
	areaOf,
	atShareOf,
	bandColorOf,
	cornersOf,
	middleOf,
	sharesOf,
	sizeFor,
	type TPatternOptions,
} from "./parts";
import {
	copiesShown,
	fittedGrid,
	heightOf,
	type IFittedGrid,
	type IWrap,
	looseGrid,
	movedBy,
	nearestMultiple,
	nearestWave,
	orderAt,
	outAndBack,
	plainStepsOf,
	shareFromMiddle,
	spotNames,
	stepped,
	strainOf,
	wavesAt,
	wayIntoTile,
	widthOf,
	wrapOf,
} from "./wrap";

/**
 * Patterns that repeat: which kinds can, why the others can't, and how a tiling is made to fit
 * its tile. A tiling is the same again after certain steps, so it repeats once a whole number of
 * them reaches from the tile to the next: it's made at its size by the generator that always
 * makes it, then stretched by the little that takes. What isn't a tiling asks the wrap itself
 * (`doc/patterns/shared/wrap.ts`) as it strews, joins and draws.
 */

type TKind = TPatternOptions["kind"];

const ROUND_A_MIDDLE = "is drawn round one middle, so its edges never meet.";

/** Why a kind can't be a tile that repeats. */
const NEVER_REPEATS: Partial<Record<TKind, string>> = {
	penrose: "Penrose tiles never repeat.",
	rays: `Rays ${ROUND_A_MIDDLE.replace("is", "are")}`,
	rings: `Rings ${ROUND_A_MIDDLE.replace("is", "are")}`,
	heatmap: "A heat map's paths run between the hotspots of one picture, so its edges never meet.",
	nuIndustrial: "Nu Industrial is laid out as one sheet, from edge to edge.",
	ridgelines: "Ridgelines run from the horizon to the front, so top and bottom never meet.",
	isometricCity: "A city is built round its own centers, from edge to edge of one picture.",
	opArt: "Op art's warps bend one picture as a whole, so its edges never meet.",
	pixelLand: "A land runs from the sky to the front, so top and bottom never meet.",
	guilloche: "A guilloche is composed as one picture, whose edges never meet.",
	engraving: "An Engraving is one lit picture, so its edges never meet.",
	spectrogram:
		"A spectrogram has low notes at the bottom and high ones at the top, so those never meet.",
	scanlines: "A screen is of one picture, whose edges never meet.",
	growth: "Growth runs from one side to the other, so those never meet.",
	glassLights: "Glass lights is of a few pieces of glass in the dark, whose edges never meet.",
	turing: "What grows at one edge knows nothing of the other, so its edges never meet.",
	circuitBoard: "A trace that leaves at one edge comes in at none, so its edges never meet.",
	map: "A map is one piece of land, whose edges never meet.",
	coral: "It grows inside the picture, so its edges never meet.",
	figures: "Its cards are laid out in one picture, whose edges never meet.",
	readouts: "Its cards are laid out in one picture, whose edges never meet.",
	ascii: "ASCII is one picture, whose edges never meet.",
	lightBars: "Light bars are rows of light with dark around them, whose edges never meet.",
	splitColor: "Split color is of one figure or a few, whose edges never meet.",
	dither: "A dither is of one picture, whose edges never meet.",
};

/** The kinds made to repeat that aren't tilings: each asks the wrap where its things go. */
const WRAPPED: TKind[] = [
	"cells",
	"shards",
	"splinters",
	"stripes",
	"waves",
	"peaks",
	"steps",
	"plaid",
	"scales",
	"arches",
	"wash",
	"bubbles",
	"dots",
	"blobs",
	"confetti",
	"contours",
	"truchet",
	"flow",
	"botanical",
];

/** How a tiling comes round to itself. */
interface ITiling {
	/** One column and one row of the grid it lies on, at a size. */
	unit: (size: number, options: TPatternOptions) => TVec;
	/**
	 * In those columns and rows, two ways on after which it's the same again. `colorCount` is how
	 * many colors go by a cell's place, which then come round too; 0 when none do.
	 */
	again: (colorCount: number, options: TPatternOptions) => [TVec, TVec];
	/** How many cells there are to a square of its size. */
	density: number;
	/** Every cell lies inside the tile, and which way each one goes is thrown one at a time. */
	isWhole?: boolean;
	/** How far its corners stray, as a share of the shorter side of a cell. */
	strayReach?: number;
	/** How far it's turned, in degrees; nothing for one that always stands upright. */
	turn?: (options: TPatternOptions) => number;
	/**
	 * How many go across is a setting of its own, not a matter of its size: the pairs of columns
	 * nearest to it, whatever the rows are.
	 */
	goesByCount?: (options: TPatternOptions) => boolean;
}

const EVERY_CELL: [TVec, TVec] = [
	[1, 0],
	[0, 1],
];
/** Rows each half a cell along from the last. */
const EVERY_OTHER: [TVec, TVec] = [
	[2, 0],
	[1, 1],
];

const HALF_HEXAGON = Math.sqrt(3) / 2;

const TILINGS: Partial<Record<TKind, ITiling>> = {
	triangles: {
		unit: (size) => [size / 2, size * HALF_HEXAGON],
		again: () => EVERY_OTHER,
		density: 2.3,
		strayReach: 0.42,
	},
	squares: {
		unit: (size) => [size, size],
		// A cell's color is its column and so many times its row on: 1 for two colors, else 2.
		again: (colorCount) =>
			colorCount < 2
				? EVERY_CELL
				: [
						[colorCount, 0],
						[colorCount === 2 ? -1 : -2, 1],
					],
		density: 1,
		strayReach: 0.4,
	},
	hexagons: {
		unit: (size) => [size / 2, size * HALF_HEXAGON],
		again: (colorCount) =>
			colorCount < 3
				? EVERY_OTHER
				: [
						[6, 0],
						[3, 1],
					],
		density: 1.2,
	},
	cubes: {
		unit: (size) => [size / 2, size * HALF_HEXAGON],
		again: () => EVERY_OTHER,
		density: 2.6,
	},
	bricks: {
		unit: (size, { variant }) => (variant === "basket" ? [size * 2, size * 2] : [size, size]),
		again: (_, { variant }) =>
			variant === "stacked"
				? [
						[2, 0],
						[0, 1],
					]
				: EVERY_OTHER,
		density: 0.5,
	},
	herringbone: {
		unit: (size) => [size, size],
		again: (colorCount) =>
			colorCount >= 4
				? [
						[2, -2],
						[2, 2],
					]
				: [
						[2, -2],
						[1, 1],
					],
		density: 0.5,
		turn: ({ angle }) => angle - 45,
	},
	chevrons: {
		unit: (size, options) => {
			const { box, count, variant, colors } = options;
			const across =
				variant === "classic" ? size * 1.25 : widthOf(box) / (Math.max(Math.round(count), 1) * 2);

			// A turn through the colors, whose bands can differ in width.
			return [across, size * colors.length];
		},
		again: () => [
			[2, 0],
			[0, 1],
		],
		density: 1,
		goesByCount: ({ variant }) => variant !== "classic",
	},
	quilt: {
		unit: (size) => [size, size],
		again: (colorCount) =>
			colorCount < 3
				? [
						[2, 0],
						[0, 2],
					]
				: [
						[2 * (colorCount - 1), 0],
						[-2, 2],
					],
		density: 2,
		isWhole: true,
	},
};

/** Styles kept for old links whose lines run round what they fill, along the box's edge too. */
const OLD_CONTOURS = ["map", "outlined"];

type TKindAndStyle = Pick<TPatternOptions, "kind"> & Partial<Pick<TPatternOptions, "variant">>;

/** Why a pattern can't be a tile that repeats, or null when it can. Without a style, why its kind can't. */
export const whyNoRepeat = ({ kind, variant }: TKindAndStyle): string | null => {
	if (kind === "contours" && variant && OLD_CONTOURS.includes(variant)) {
		return "This older style can't repeat. Pick Lines or Bands.";
	}

	if (kind === "botanical" && variant) {
		return whyNoPlantRepeat(variant);
	}

	return (
		NEVER_REPEATS[kind] ??
		(TILINGS[kind] || WRAPPED.includes(kind) ? null : "This kind can't repeat yet.")
	);
};

/** Whether a pattern is drawn as a tile that repeats. */
export const isRepeating = (options: TKindAndStyle & Pick<TPatternOptions, "repeats">) =>
	options.repeats && whyNoRepeat(options) === null;

/** After what steps a tiling is the same again as it's colored now. */
const againOf = (tiling: ITiling, options: TPatternOptions) =>
	tiling.again(options.coloring === "tiled" ? options.colors.length : 0, options);

/** How a tiling is laid on its tile: made at `size`, then taken there by a matrix. */
interface IFit {
	/** The size its generator is given. */
	size: number;
	/** From the generator's own px to the tile's, all but how it's moved. */
	matrix: TMatrix;
	/** The columns and rows across the tile, where it stands upright. */
	counts?: TVec;
}

/** An upright tiling, stretched only across and down. */
const uprightFit = (tiling: ITiling, options: TPatternOptions, wrap: IWrap, size: number): IFit => {
	const [across, down] = tiling.unit(size, options);
	const pairs = tiling.goesByCount?.(options) && looseGrid(wrap, [across * 2, down]);
	const { columns, rows, cell }: IFittedGrid = pairs
		? { ...pairs, columns: pairs.columns * 2, cell: [pairs.cell[0] / 2, pairs.cell[1]] }
		: fittedGrid(wrap, [across, down], againOf(tiling, options));

	return {
		size,
		matrix: [cell[0] / across, 0, 0, cell[1] / down, 0, 0],
		counts: [columns, rows],
	};
};

/** A turned tiling: whichever whole steps of it lie nearest the tile's own, at about its size. */
const turnedFit = (
	tiling: ITiling,
	turn: number,
	options: TPatternOptions,
	wrap: IWrap,
	size: number,
): IFit => {
	const [across, down] = tiling.unit(size, options);
	const [a, b] = againOf(tiling, options).map(([x, y]) =>
		applyToDirection(rotation(degToRad(turn)), [x * across, y * down]),
	);
	const own: TMatrix = [a[0], a[1], b[0], b[1], 0, 0];
	const steps: TMatrix = [...wrap.steps[0], ...wrap.steps[1], 0, 0];
	const back = invert(own);
	let best: { matrix: TMatrix; strain: number } | null = null;
	const seen = new Set<string>();

	for (let tried = -24; tried <= 24; tried++) {
		const by = Math.exp(tried / 40);
		const counts = wrap.steps.flatMap((step) =>
			applyToDirection(back, step).map((count) => Math.round(count * by)),
		);
		const key = counts.join();

		if (seen.has(key)) {
			continue;
		}

		seen.add(key);
		const whole: TMatrix = [counts[0], counts[1], counts[2], counts[3], 0, 0];

		// None across, or mirrored: not a way to lay it.
		if (whole[0] * whole[3] - whole[1] * whole[2] < 0.5) {
			continue;
		}

		const matrix = multiply(steps, invert(multiply(own, whole)));
		const strain = strainOf(matrix);

		if (!best || strain < best.strain - 1e-9) {
			best = { matrix, strain };
		}
	}

	// So large that none fits: smaller until one does.
	return best ? { size, matrix: best.matrix } : turnedFit(tiling, turn, options, wrap, size * 0.7);
};

const fitOf = (tiling: ITiling, options: TPatternOptions, wrap: IWrap, size: number): IFit =>
	tiling.turn
		? turnedFit(tiling, tiling.turn(options), options, wrap, size)
		: uprightFit(tiling, options, wrap, size);

/**
 * Where the tile's corner is put in the room its cells are made in. Generators look for what lies
 * on a side in squares of round sizes: from 0, a side would run right along one's edge, and what's
 * on it be found or not by how it was rounded.
 */
const ROOM_CORNER: TVec = [5.31371, 7.71927];

/** The room a tiling is made in: the tile, in the generator's own px, with whole cells all round it. */
const roomOf = (tiling: ITiling, options: TPatternOptions, wrap: IWrap, fit: IFit) => {
	const { size, matrix, counts } = fit;
	const [across, down] = tiling.unit(size, options);

	if (!counts) {
		const { minX, minY, maxX, maxY } = boundsOf(
			cornersOf({
				minX: 0,
				minY: 0,
				maxX: widthOf(wrap.tile),
				maxY: heightOf(wrap.tile),
			}).map((corner) => applyToDirection(invert(matrix), corner)),
		);
		const more = size * 6;
		const [x, y] = ROOM_CORNER;

		return {
			box: {
				minX: x + minX - more,
				minY: y + minY - more,
				maxX: x + maxX + more,
				maxY: y + maxY + more,
			},
			options,
		};
	}

	const plain = plainStepsOf(againOf(tiling, options));
	// Whole steps of it on each side, at least two cells, so the tile's own corner is a cell's.
	const moreOf = (unit: number, by: number) => Math.ceil((size * 2.5) / unit / by) * by;
	const [moreColumns, moreRows] = tiling.isWhole
		? [0, 0]
		: [
				moreOf(across, plain[0]),
				// Points can reach as far down as two columns are wide.
				moreOf(down, plain[1]) +
					(tiling.goesByCount ? plain[1] * Math.ceil((across * 2) / down) : 0),
			];
	// Whole steps of it in all, too, or a generator would stretch what's left over into its cells.
	const inAll = (count: number, more: number, by: number) =>
		tiling.isWhole ? count : Math.ceil((count + more * 2) / by) * by;
	const roomColumns = inAll(counts[0], moreColumns, plain[0]);
	const roomRows = inAll(counts[1], moreRows, plain[1]);
	const [x, y] = ROOM_CORNER;

	return {
		box: {
			minX: x - moreColumns * across,
			minY: y - moreRows * down,
			maxX: x + (roomColumns - moreColumns) * across,
			maxY: y + (roomRows - moreRows) * down,
		},
		options: tiling.goesByCount ? { ...options, count: roomColumns / 2 } : options,
	};
};

const middleOfCell = (cell: TVec[]): TVec => [
	cell.reduce((sum, at) => sum + at[0], 0) / cell.length,
	cell.reduce((sum, at) => sum + at[1], 0) / cell.length,
];

/** A size at which the room, too, holds no more cells than a generator makes. */
const fittedAt = (tiling: ITiling, options: TPatternOptions, wrap: IWrap) => {
	let size = sizeFor(wrap.tile, options.size, tiling.density);

	for (;;) {
		const fit = fitOf(tiling, options, wrap, size);
		const room = roomOf(tiling, options, wrap, fit);
		const least = sizeFor(room.box, fit.size, tiling.density);

		if (least <= fit.size * (1 + 1e-9)) {
			return { fit, room };
		}

		size = least * 1.02;
	}
};

/** The cells of one tile of a tiling, none cut: made by its own generator, then fitted to the tile. */
const tilingCells = (
	tiling: ITiling,
	options: TPatternOptions,
	wrap: IWrap,
	generate: (options: TPatternOptions) => IMesh,
): IMesh => {
	const { fit, room } = fittedAt(tiling, options, wrap);
	// Even first: what strays does so by its place on the tile, below, so it strays alike in
	// every copy.
	const made = generate({
		...room.options,
		box: room.box,
		size: fit.size,
		...(tiling.strayReach && { stray: 0 }),
	});
	const from = fit.counts ? ROOM_CORNER : middleOf(room.box);
	const to: TVec = fit.counts ? [wrap.tile.minX, wrap.tile.minY] : middleOf(wrap.tile);
	const onTile = made.cells.map((cell) =>
		cell.map((at): TVec => {
			const [x, y] = applyToDirection(fit.matrix, [at[0] - from[0], at[1] - from[1]]);

			return [x + to[0], y + to[1]];
		}),
	);
	const own: number[] = [];
	onTile.forEach((cell, i) => {
		const [dx, dy] = wayIntoTile(wrap, middleOfCell(cell));

		if (dx === 0 && dy === 0 && areaOf(cell) > 0.01) {
			own.push(i);
		}
	});
	let cells = own.map((i) => onTile[i]);

	if (tiling.strayReach && options.stray > 0 && fit.counts) {
		const random = seededRandom(options.seed);
		const nameOf = spotNames();
		const [across, down] = tiling.unit(fit.size, options);
		const cellWidth = Math.max(across, fit.size) * fit.matrix[0];
		const reach = Math.min(cellWidth, down * fit.matrix[3]) * options.stray * tiling.strayReach;
		const strays: TVec[] = [];
		cells = cells.map((cell) =>
			cell.map(([x, y]): TVec => {
				const [dx, dy] = wayIntoTile(wrap, [x, y]);
				const spot = nameOf([x + dx, y + dy]);
				strays[spot] ??= [(random() - 0.5) * 2 * reach, (random() - 0.5) * 2 * reach];

				return [x + strays[spot][0], y + strays[spot][1]];
			}),
		);
	}

	const { tilesOf, shades, canFold } = made;

	return {
		cells,
		canFold,
		shades: shades && own.map((i) => shades[i]),
		tilesOf:
			tilesOf &&
			((colorCount) => {
				const tiles = tilesOf(colorCount);

				return tiles && own.map((i) => tiles[i]);
			}),
	};
};

/**
 * A mesh that repeats: the cells of one tile, whole, and copies of them wherever one reaches
 * what's shown, each knowing which cell it's a copy of (`cellOf`). They're put in an order that's
 * the same whichever edge they cross, so where cells overlap, and where dashes begin, is too.
 */
export const meshAcross = (
	options: TPatternOptions,
	wrap: IWrap,
	generate: (options: TPatternOptions, wrap?: IWrap) => IMesh,
): IMesh => {
	const tiling = TILINGS[options.kind];
	const made = tiling ? tilingCells(tiling, options, wrap, generate) : generate(options, wrap);

	if (made.cellOf) {
		// Made with its copies already.
		return made;
	}

	const bounds = made.cells.map((cell) => boundsOf(cell));
	// One more cell all round than shows: which of two is drawn first goes by their neighbours too.
	const largest = Math.max(...bounds.map((box) => Math.max(widthOf(box), heightOf(box))));
	const copies = copiesShown(
		wrap,
		made.cells.map((cell, i) => ({ cell, box: bounds[i], order: orderAt(middleOfCell(cell)) })),
		({ box }) => box,
		largest + options.lineWidth,
	).sort((one, other) => one.one.order + orderAt(one.by) - other.one.order - orderAt(other.by));
	const cellOf = copies.map(({ index }) => index);
	const perCopy = (list: number[]) => cellOf.map((cell) => list[cell]);
	const { tilesOf, shades, canFold } = made;

	return {
		cells: copies.map(({ one, by }) => movedBy(one.cell, by)),
		cellOf,
		canFold,
		shades: shades && perCopy(shades),
		tilesOf:
			tilesOf &&
			((colorCount) => {
				const tiles = tilesOf(colorCount);

				return tiles && perCopy(tiles);
			}),
	};
};

/** The light Facets shades by, as every mesh's is. */
const FACETS = FacetsSchema.parse({ enabled: true, lightAngle: -60, contrast: 0.5 });

/** Why a gradient round a middle isn't drawn as asked on a tile that repeats, or null when it is. */
export const whyNoRoundGradient = (
	options: Pick<TPatternOptions, "kind" | "variant" | "repeats" | "gradientShape">,
) =>
	isRepeating(options) && ["conic", "spiral"].includes(options.gradientShape)
		? "Colors that turn round one middle can't repeat, so they run out from it instead."
		: null;

/** In columns and rows, the ways on after which every fourth cell of a slanting row is the same. */
const BY_FOURS: [TVec, TVec] = [
	[4, 0],
	[3, 1],
];

/**
 * The grid that a pattern of marks lies on where its tile repeats: a cell as large as asked (`side`,
 * within what its kind makes), stretched by the little that puts a whole number into the tile.
 */
export const gridAcross = (options: TPatternOptions, wrap: IWrap, side: TVec): IFittedGrid => {
	const { kind, variant, colors } = options;

	switch (kind) {
		case "arches":
			// Quarters take turns to face each corner.
			return fittedGrid(
				wrap,
				side,
				variant === "rainbows" || variant === "rings" ? EVERY_CELL : BY_FOURS,
			);
		case "scales": {
			// Every other row lies half a scale along, and flat ones' colors go by the row.
			const inTurn = variant === "flat" ? Math.max(colors.length - 1, 1) : 1;

			return fittedGrid(wrap, side, [
				[2, 0],
				[inTurn % 2, inTurn],
			]);
		}
		// A dot or a turn in every other square, as on a chessboard.
		case "dots":
		case "truchet":
			return fittedGrid(wrap, side, EVERY_OTHER);
		default:
			return fittedGrid(wrap, side);
	}
};

/** The kinds whose size isn't fitted to the tile: what they strew is as large as asked. */
const SIZED_FREELY: TKind[] = ["bubbles", "blobs", "confetti", "wash"];

/** Why a repeating pattern can't grow a little and come back, or null when it can. */
export const whyNoGrowing = (options: TKindAndStyle & Pick<TPatternOptions, "repeats">) =>
	isRepeating(options) && !SIZED_FREELY.includes(options.kind)
		? "A tile that repeats holds a whole number of cells, so they can't grow a little."
		: null;

/** Why a repeating pattern can't turn, or null when it can. */
export const whyNoTurning = (options: TKindAndStyle & Pick<TPatternOptions, "repeats">) =>
	isRepeating(options) ? "A tile that repeats only meets itself at some angles." : null;

/** How stripes lie on a tile: the wave they follow each other along, and how many one is. */
const stripesFit = (options: TPatternOptions, wrap: IWrap) => {
	const { colors, size, angle, coloring } = options;
	const shares = sharesOf(options);
	const isEven = shares.every((share) => Math.abs(share - shares[0]) < 1e-9);
	// Whole turns through the colors where they come in turn, or a band is as wide as its color's share.
	const by = coloring === "tiled" || !isEven ? colors.length : 1;
	const wave = nearestWave(wrap, angle + 90, {
		calm: 3,
		most: 4,
		isLongEnough: (length) => length >= size * Math.max(by, 3),
	});
	const length = 1 / Math.hypot(...wave.way);
	const least = Math.max(size, length / 600, 2);

	return { wave, length, bands: nearestMultiple(length / least, by), shares };
};

/**
 * What a cell is coloured by where a tile repeats, by its number and its middle: a gradient that
 * runs out through its colors and back, so it comes round with the tile, or a light that rises
 * and falls the same way. Each cell strays from it by its number, so its copies stray alike.
 */
export const colorAcross = (
	options: TPatternOptions,
	wrap: IWrap,
	stops: Extract<TPaint, { stops: unknown }>["stops"],
	variation: number,
) => {
	const strayOf = (cell: number, by: number) => (hashToUnit(`${options.seed}_${cell}`) - 0.5) * by;

	if (options.coloring === "facets") {
		const wave = nearestWave(wrap, FACETS.lightAngle, { most: 1 });

		return (cell: number, at: TVec) => {
			const lit = (1 - Math.cos(wavesAt(wrap, wave, at) * Math.PI * 2)) / 2;

			return shade(
				options.colors[0],
				(lit - 0.5 + strayOf(cell, FACETS.variation)) * FACETS.contrast,
			);
		};
	}

	if (options.gradientShape !== "linear") {
		const middle = atShareOf(wrap.tile, options.center);

		return (cell: number, at: TVec) =>
			colorAtOffset(
				stops,
				Math.min(Math.max(shareFromMiddle(wrap, middle, at) + strayOf(cell, variation), 0), 1),
			);
	}

	// Stripes run along the angle, so their colors run across it.
	const wave =
		options.kind === "stripes" ? stripesFit(options, wrap).wave : nearestWave(wrap, options.angle);

	return (cell: number, at: TVec) =>
		colorAtOffset(
			stops,
			Math.min(Math.max(outAndBack(wavesAt(wrap, wave, at)) + strayOf(cell, variation), 0), 1),
		);
};

/** Stripes across a tile that repeats: each as long as what's shown, and the same again further on. */
export const stripesAcross = (options: TPatternOptions, wrap: IWrap): IMesh => {
	const { stray, seed, box } = options;
	const { wave, bands, shares } = stripesFit(options, wrap);
	const random = seededRandom(seed);
	const widths = Array.from(
		{ length: bands },
		(_, band) => shares[band % shares.length] * (1 + (random() - 0.5) * 1.6 * stray),
	);
	const whole = widths.reduce((sum, width) => sum + width, 0);
	const starts = widths.reduce((list, width) => [...list, (list.at(-1) ?? 0) + width / whole], [0]);
	const { along, onward } = stripeWays(wrap, wave.way);
	const squared = wave.way[0] ** 2 + wave.way[1] ** 2;
	// Where a line `at` waves on starts: straight across from the tile's corner, moved by whole
	// waves as the tile is, so a dash begins at the same place of every copy.
	const startOf = (at: number): TVec => {
		const turns = Math.floor(at + 1e-9);
		const part = at - turns;

		return [
			box.minX + (wave.way[0] / squared) * part + onward[0] * turns,
			box.minY + (wave.way[1] / squared) * part + onward[1] * turns,
		];
	};
	const corners = cornersOf(wrap.shown);
	const reaches = corners.map((corner) => wavesAt(wrap, wave, corner));
	const [first, last] = [Math.floor(Math.min(...reaches)) - 1, Math.ceil(Math.max(...reaches)) + 1];
	const long = Math.hypot(...along);
	const far = Math.max(
		...corners.map((corner) => Math.hypot(corner[0] - box.minX, corner[1] - box.minY)),
	);
	const lengths = Math.ceil((far * 2 + (last - first) * Math.hypot(...onward)) / long) + 2;
	const cells: TVec[][] = [];
	const cellOf: number[] = [];
	const [low, high] = [Math.min(...reaches), Math.max(...reaches)];

	for (let turn = first; turn <= last; turn++) {
		for (let band = 0; band < bands; band++) {
			const [from, to] = [
				turn + starts[band],
				band === bands - 1 ? turn + 1 : turn + starts[band + 1],
			];

			// One more stripe either way than shows, so the line along each is whole.
			if (turn + starts[band] - 1 / bands > high + 1 / bands || to + 1 / bands < low - 1 / bands) {
				continue;
			}

			const [a, b] = [startOf(from), startOf(to)];
			const [back, on]: [TVec, TVec] = [
				[-along[0] * lengths, -along[1] * lengths],
				[along[0] * lengths, along[1] * lengths],
			];
			cells.push([
				[a[0] + back[0], a[1] + back[1]],
				[a[0] + on[0], a[1] + on[1]],
				[b[0] + on[0], b[1] + on[1]],
				[b[0] + back[0], b[1] + back[1]],
			]);
			cellOf.push(band);
		}
	}

	return {
		cells,
		cellOf,
		middles: starts.slice(0, bands).map((start, band) => startOf((start + starts[band + 1]) / 2)),
		tilesOf: (colorCount) => cellOf.map((band) => bandColorOf(band, colorCount)),
		lineLength: long,
	};
};

/** The shortest way along a wave's own crests that's the same again, and a way one wave on. */
const stripeWays = (wrap: IWrap, way: TVec) => {
	const [m, n] = wrap.steps.map((step) => Math.round(step[0] * way[0] + step[1] * way[1]));
	let onward: TVec = wrap.steps[0];
	let least = Number.POSITIVE_INFINITY;

	for (let i = -6; i <= 6; i++) {
		for (let j = -6; j <= 6; j++) {
			const by = stepped(wrap, i, j);

			if (i * m + j * n === 1 && Math.hypot(...by) < least - 1e-9) {
				least = Math.hypot(...by);
				onward = by;
			}
		}
	}

	return { along: stepped(wrap, n, -m), onward };
};

/**
 * A line's dashes, a little longer or shorter so that a whole number of them goes into a
 * length: they meet where the line comes round to itself.
 */
export const withWholeDashes = (stroke: TStroke, length?: number): TStroke => {
	const period = stroke.dashLength + (stroke.dashGap || stroke.dashLength);

	if (!length || stroke.dashLength <= 0 || !(period > 0)) {
		return stroke;
	}

	const by = length / (Math.max(Math.round(length / period), 1) * period);

	return {
		...stroke,
		dashLength: stroke.dashLength * by,
		dashGap: stroke.dashGap * by,
		dashOffset: stroke.dashOffset * by,
	};
};

/** How a repeating pattern is really drawn, where that isn't quite as asked. */
export interface IRepeatFit {
	/** The size its cells come out at, across and down; none where no two are alike. */
	size?: TVec;
	/** How many go across, or down, where that's what it goes by. */
	count?: number;
	/** The angle it lies at, or its colors run at, where it goes by one. */
	angle?: number;
}

/** How large the cells of marks on a grid come out, by the size asked for. */
const markSizeOf = (options: TPatternOptions, wrap: IWrap): TVec | undefined => {
	const { size, kind, variant } = options;
	const sizeOf = (side: TVec): TVec => {
		const { cell } = gridAcross(options, wrap, side);

		return [(cell[0] / side[0]) * size, (cell[1] / side[1]) * size];
	};

	switch (kind) {
		case "truchet":
			return sizeOf([size, size]);
		case "arches":
			return variant === "rainbows" ? undefined : sizeOf([size, size]);
		case "scales":
			return sizeOf([size, size / 2]);
		case "dots":
			return sizeOf([size / 2, size * 0.866]);
		default:
			return undefined;
	}
};

/**
 * The size and angle a repeating pattern's cells come out at: a whole number of them goes into
 * the tile, at an angle that comes round to itself. Null when it doesn't repeat.
 */
export const repeatFitOf = (options: TPatternOptions): IRepeatFit | null => {
	if (!isRepeating(options)) {
		return null;
	}

	const wrap = wrapOf(options.box, options.repeatLayout);
	const { kind } = options;
	const tiling = TILINGS[kind];
	const ofColors = () =>
		options.coloring === "gradient" &&
		options.gradientShape === "linear" &&
		options.colors.length > 1
			? { angle: nearestWave(wrap, options.angle).angle }
			: {};

	if (tiling?.turn) {
		const { fit } = fittedAt(tiling, options, wrap);
		const [a, b] = fit.matrix;
		const drawn = fit.size * scaleOf(fit.matrix);

		return { size: [drawn, drawn], angle: options.angle + (Math.atan2(b, a) * 180) / Math.PI };
	}

	if (tiling) {
		const { fit } = fittedAt(tiling, options, wrap);
		const [across, down] = [fit.size * fit.matrix[0], fit.size * fit.matrix[3]];

		return tiling.goesByCount?.(options)
			? { size: [down, down], count: (fit.counts?.[0] ?? 0) / 2, ...ofColors() }
			: { size: [across, down], ...ofColors() };
	}

	if (kind === "stripes") {
		const { wave, length, bands } = stripesFit(options, wrap);

		return { size: [length / bands, length / bands], angle: mod(wave.angle, 180) - 90 };
	}

	if (kind === "dots") {
		return { size: markSizeOf(options, wrap), angle: nearestWave(wrap, options.angle).angle };
	}

	if (["waves", "peaks", "steps"].includes(kind)) {
		return { count: bendsAcross(options, wrap).rows };
	}

	const isMesh = ["cells", "shards", "splinters"].includes(kind);

	return { size: markSizeOf(options, wrap), ...(isMesh && ofColors()) };
};
