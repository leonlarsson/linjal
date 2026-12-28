import { mod, scaleOf, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { bendsAcross } from "./across/layersAcross";
import { gridAcross } from "./repeats/gridRepeats";
import { stripesFit } from "./repeats/stripeRepeats";
import { fittedAt } from "./repeats/tilingRepeats";
import { TILINGS } from "./repeats/tilingTable";
import { isRepeating } from "./repeats/whyNoRepeat";
import { type IWrap, nearestWave, wrapOf } from "./wrap";

/** How a repeating pattern is really drawn, where that isn't quite as asked. */
export interface IRepeatFit {
	/** The size its cells come out at, across and down; none where no two are alike. */
	size?: TVec;
	count?: number;
	angle?: number;
}

const markSizeOf = (options: TPattern, wrap: IWrap): TVec | undefined => {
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
 * The size and angle a repeating pattern's cells come out at.
 * A whole number of them goes into the tile, at an angle that comes round to itself.
 * Null when it doesn't repeat.
 */
export const repeatFitOf = (options: TPattern): IRepeatFit | null => {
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
