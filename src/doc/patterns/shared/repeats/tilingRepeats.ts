import { type TPattern } from "#/doc/patterns/patternSchema";
import { type IMesh } from "#/doc/patterns/tilings/tilings";
import { FacetsSchema } from "#/doc/schema/look";
import {
	applyToDirection,
	averageOf,
	boundsOf,
	degToRad,
	invert,
	multiply,
	rotation,
	seededRandom,
	type TMatrix,
	type TVec,
} from "#/lib/math";

import { sizeFor } from "../cellSizes";
import { areaOf, cornersOf, middleOf } from "../outlines";
import {
	copiesShown,
	fittedGrid,
	heightOf,
	type IFittedGrid,
	type IWrap,
	looseGrid,
	movedBy,
	orderAt,
	plainStepsOf,
	spotNames,
	strainOf,
	wayIntoTile,
	widthOf,
} from "../wrap";

import { type ITiling, TILINGS } from "./tilingTable";
import { againOf, isRepeating } from "./whyNoRepeat";

/** How a tiling is laid on its tile: made at `size`, then taken there by a matrix. */
interface IFit {
	size: number;
	/** From the generator's own px to the tile's, all but how it's moved. */
	matrix: TMatrix;
	counts?: TVec;
}

/** An upright tiling, stretched only across and down. */
const uprightFit = (tiling: ITiling, options: TPattern, wrap: IWrap, size: number): IFit => {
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

const turnedFit = (
	tiling: ITiling,
	turn: number,
	options: TPattern,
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

const fitOf = (tiling: ITiling, options: TPattern, wrap: IWrap, size: number): IFit =>
	tiling.turn
		? turnedFit(tiling, tiling.turn(options), options, wrap, size)
		: uprightFit(tiling, options, wrap, size);

const ROOM_CORNER: TVec = [5.31371, 7.71927];

/** The room a tiling is made in: the tile, in the generator's own px, with whole cells all round it. */
const roomOf = (tiling: ITiling, options: TPattern, wrap: IWrap, fit: IFit) => {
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

/** A size at which the room, too, holds no more cells than a generator makes. */
export const fittedAt = (tiling: ITiling, options: TPattern, wrap: IWrap) => {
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

const tilingCells = (
	tiling: ITiling,
	options: TPattern,
	wrap: IWrap,
	generate: (options: TPattern) => IMesh,
): IMesh => {
	const { fit, room } = fittedAt(tiling, options, wrap);
	// Even first: what strays does so by its place on the tile, below, so it strays alike in every copy.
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
		const [dx, dy] = wayIntoTile(wrap, averageOf(cell));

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
 * A mesh that repeats.
 * They're put in an order that's the same whichever edge they cross.
 * So where cells overlap, and where dashes begin, is too.
 */
export const meshAcross = (
	options: TPattern,
	wrap: IWrap,
	generate: (options: TPattern, wrap?: IWrap) => IMesh,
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
		made.cells.map((cell, i) => ({ cell, box: bounds[i], order: orderAt(averageOf(cell)) })),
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

export const FACETS = FacetsSchema.parse({ enabled: true, lightAngle: -60, contrast: 0.5 });

/** Why a gradient round a middle isn't drawn as asked on a tile that repeats, or null when it is. */
export const whyNoRoundGradient = (
	options: Pick<TPattern, "kind" | "variant" | "repeats" | "gradientShape">,
) =>
	isRepeating(options) && ["conic", "spiral"].includes(options.gradientShape)
		? "Colors that turn round one middle can't repeat, so they run out from it instead."
		: null;
