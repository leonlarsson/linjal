import { type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { heightOf } from "../shared/wrap";

import { border, climbing, frameOf, meadow, pressed, wreath, wreathOf } from "./plantsArranged";
import { foliage, scattered, type TLay, trailing } from "./plantsStrewn";

interface IStyle {
	lay: TLay;
	/** It goes round the picture's edges, so it can be a tile that repeats. */
	goesRound?: boolean;
	/** Bare places get cut sprigs of their own, not twigs from what's there. */
	isCut?: boolean;
	isWhole?: boolean;
	/** How much more than elsewhere its leaves may lie over each other, and how much closer they sit. */
	lushness?: number;
	allowed?: (options: TPattern, unit: number) => (at: TVec) => number;
}

export const STYLES: Record<string, IStyle> = {
	trailing: { lay: (growing) => trailing(growing), goesRound: true },
	foliage: { lay: foliage, goesRound: true, lushness: 2.2 },
	climbing: { lay: climbing },
	scattered: { lay: scattered, goesRound: true, isCut: true },
	meadow: {
		lay: meadow,
		isWhole: true,
		allowed: ({ box, seed }, unit) => {
			const high = heightOf(box);

			return ([x, y]) => {
				const along = (x - box.minX) / unit;
				const swell =
					Math.sin(along * 0.41 + seed) * 0.5 + Math.sin(along * 0.93 + seed * 1.7) * 0.5;

				return y - (box.maxY - high * (0.5 + swell * 0.16));
			};
		},
	},
	wreath: {
		lay: wreath,
		lushness: 1.6,
		allowed: (options, unit) => {
			const { middle, across, down } = wreathOf(options, unit);
			const half = Math.min(unit * 0.7, Math.min(across, down) * 0.45);

			return (at) => {
				const [x, y] = [at[0] - middle[0], at[1] - middle[1]];
				const out = Math.hypot(x / across, y / down);
				// Right in the middle there's no way out to measure along: it's as far as it gets.
				const off = out > 0 ? ((out - 1) * Math.hypot(x, y)) / out : Math.min(across, down);

				return half - Math.abs(off);
			};
		},
	},
	border: {
		lay: border,
		allowed: (options, unit) => {
			const { middle, halfWide, halfHigh, corner } = frameOf(options);

			return ([x, y]) => {
				const [dx, dy] = [
					Math.abs(x - middle[0]) - halfWide + corner,
					Math.abs(y - middle[1]) - halfHigh + corner,
				];
				const off = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);

				return unit * 0.8 - Math.abs(off - corner);
			};
		},
	},
	pressed: {
		lay: pressed,
		isWhole: true,
		// It stands alone: nothing is put in round it but what's its own.
		allowed: () => () => 0,
	},
};

/** Why a style can't be a tile that repeats, or null when it can. */
export const whyNoPlantRepeat = (variant: string) =>
	goesRound(variant)
		? null
		: "This style is one picture, from edge to edge. Pick Trailing, Foliage or Scattered.";

/** Whether a style's plants go on over the picture's edges, so that it can repeat. */
export const goesRound = (variant: string) =>
	(STYLES[variant] ?? STYLES.trailing).goesRound ?? false;
