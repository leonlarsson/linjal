import { colorAtOffset } from "#/doc/look/gradientStops";
import { type TPattern } from "#/doc/patterns/patternSchema";
import { type IMesh } from "#/doc/patterns/tilings/tilings";
import { type TStroke } from "#/doc/schema/look";
import { type TPaint } from "#/doc/schema/paint";
import { shade } from "#/lib/color";
import { hashToUnit, seededRandom, type TVec } from "#/lib/math";

import { atShareOf, cornersOf } from "../outlines";
import { bandColorOf, sharesOf } from "../shares";
import {
	type IWrap,
	nearestMultiple,
	nearestWave,
	outAndBack,
	shareFromMiddle,
	stepped,
	wavesAt,
} from "../wrap";

import { FACETS } from "./tilingRepeats";

export const stripesFit = (options: TPattern, wrap: IWrap) => {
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
 * What a cell is coloured by where a tile repeats, by its number and its middle.
 * Each cell strays from it by its number, so its copies stray alike.
 */
export const colorAcross = (
	options: TPattern,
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
export const stripesAcross = (options: TPattern, wrap: IWrap): IMesh => {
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
	// Where a line `at` waves on starts.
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
 * A line's dashes, a little longer or shorter so that a whole number of them goes into a length.
 * They meet where the line comes round to itself.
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
