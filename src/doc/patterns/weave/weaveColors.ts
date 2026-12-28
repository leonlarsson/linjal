import { clamp, mod } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { markColorsOf, rampOf } from "../shared/shares";

import { type IStrand } from "./weaveParts";
import { TURN_LENGTH } from "./weavePitch";
import { colorOrderOf, dealOf, type ISett, marksDealt, ofStrand, SALT } from "./weaveStripes";

/** In how many steps colors blend across a cloth: enough to look even, few enough to gather. */
const BLEND_STEPS = 48;

/** How much of a fade it takes a strand to go over to the next color, so none does so at once as the size moves. */
const FADE_OVER = 0.05;

/** What a strand is colored: all along, and where it's turning into its next color, if it is. */
type TColoring = Pick<IStrand, "color" | "next">;

/**
 * The colors of a lay's strands, by their place from the middle.
 * `sort` of `sorts` has colors of its own when they're split.
 * The first goes by the warp's settings and the rest by the weft's.
 */
export const strandColorsOf = (
	options: TPattern,
	at: { sort: number; sorts: number; layIndex: number; sett: ISett | null },
	reach: { along: number; across: number },
) => {
	const { weave, seed, colorOffset } = options;
	const { sort, sorts, layIndex, sett } = at;
	const marks = markColorsOf(options.colors);
	const { order, run, isWarps } = dealOf(weave, sort);
	const dealt = marksDealt(weave.splitsColors, marks.length, sort, sorts);
	/** Each strand's color once the colors have gone `places` on. */
	const colorsAfter = (places: number): ((index: number, spacing: number) => string) => {
		const all = marks.map((_, i) => marks[mod(i + places, marks.length)]);

		if (sett) {
			return (index) => {
				// The background, asked for by its number, never turns.
				const { colorNumber } = sett.stripeOf(index);

				return colorNumber === 1 ? options.colors[0] : all[mod(colorNumber - 2, all.length)];
			};
		}

		const own = dealt.map((i) => all[i]);

		if (order === "blend" || order === "fade") {
			return (index, spacing) => {
				const band = Math.floor(index / run);
				const place = (band + 0.5) * run * spacing;
				const along = clamp(place / Math.max(reach.across, 1) / 2 + 0.5, 0, 1);

				if (order === "blend") {
					return rampOf(own, Math.round(along * BLEND_STEPS) / BLEND_STEPS);
				}

				// As it's done on a loom, where strands can't be mixed.
				// More and more of them in the next color, spread as evenly as can be.
				const at = along * (own.length - 1);
				const over = (at - Math.floor(at) - mod(band * 0.6180339887, 1)) / FADE_OVER + 0.5;
				const step = Math.round(clamp(over, 0, 1) * 8) / 8;

				return rampOf(own, (Math.floor(at) + step) / Math.max(own.length - 1, 1));
			};
		}

		const indexOf = colorOrderOf(order, run, own.length, seed, SALT.color + (isWarps ? 0 : sort));

		return (index) => own[indexOf(index)];
	};
	// All but a whole step counts as one, since a turn is a sum of fractions.
	const steps = mod(colorOffset, 1) * marks.length + 1e-9;
	const [colorNow, colorNext] = [
		colorsAfter(Math.floor(steps)),
		colorsAfter(Math.floor(steps) + 1),
	];
	const part = steps - Math.floor(steps);

	return (index: number, spacing: number): TColoring => {
		const [color, next] = [colorNow(index, spacing), colorNext(index, spacing)];
		const start = (1 - TURN_LENGTH) * ofStrand(seed, SALT.turn + layIndex, index);
		const done = clamp((part - start) / TURN_LENGTH, 0, 1);
		const isBack = mod(index, 2) === 1;
		const front = (done * 2 - 1) * reach.along * (isBack ? -1 : 1);

		if (part < 1e-6 || color === next) {
			return { color, next: null };
		}

		// One that hasn't set off yet, or is done, says where it is too, off either end.
		// A strand is drawn the same way for the whole step, so nothing comes and goes from frame to frame.
		return {
			color,
			next: isBack
				? { color: next, from: front, to: Number.POSITIVE_INFINITY }
				: { color: next, from: Number.NEGATIVE_INFINITY, to: front },
		};
	};
};
