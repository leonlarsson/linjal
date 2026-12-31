import { hexOfRgb, labOf, type TLab } from "#/lib/color";
import { clamp, lerp } from "#/lib/math";

import type { TGradient } from "./gradientSchema";

/** How many colors a ramp is worked out in. */
export const RAMP_LENGTH = 256;

type TStop = { at: number; is: TLab };

/** A color as the light it gives, which is what the shapes mix. */
export const lightOf = ([L, A, B]: TLab): TLab => {
	const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
	const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
	const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;

	return [
		Math.max(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, 0),
		Math.max(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, 0),
		Math.max(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s, 0),
	];
};

/**
 * How steep a line through the stops is at each, so that it never turns a corner nor swings past one.
 * A plain line from stop to stop shows as a stripe at each of them.
 */
const slopesOf = (stops: TStop[], channel: 0 | 1 | 2) => {
	const steps = stops
		.slice(1)
		.map((stop, i) => (stop.is[channel] - stops[i].is[channel]) / (stop.at - stops[i].at));

	return stops.map((_, i) => {
		const [before, after] = [steps[i - 1], steps[i]];

		if (before === undefined || after === undefined) {
			return before ?? after ?? 0;
		}

		return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
	});
};

const CRISP_PART = 0.08;

/** The colors from dark to light as they run into each other: red, green, blue and 1 for each step. */
export const rampOf = ({ colors, blend }: Pick<TGradient, "colors" | "blend">) => {
	const ramp = new Float32Array(RAMP_LENGTH * 4);
	const stops: TStop[] = [];

	for (const { at, color } of [...colors].sort((one, other) => one.at - other.at)) {
		const last = stops.at(-1);
		const lab = labOf(color);
		stops.push({
			// Two in one place would leave nothing between them to go by.
			at: last ? Math.max(at, last.at + 0.0005) : at,
			is: blend === "light" ? lightOf(lab) : lab,
		});
	}

	const slopes = ([0, 1, 2] as const).map((channel) => slopesOf(stops, channel));
	let from = 0;

	for (let step = 0; step < RAMP_LENGTH; step++) {
		const at = step / (RAMP_LENGTH - 1);

		while (from < stops.length - 2 && at > stops[from + 1].at) {
			from++;
		}

		const [a, b] = [stops[from], stops[from + 1]];
		const wide = b.at - a.at;
		const t = clamp((at - a.at) / wide, 0, 1);
		const color = ([0, 1, 2] as const).map((channel) => {
			if (blend === "crisp") {
				const sharp = clamp((t - 0.5) / CRISP_PART + 0.5, 0, 1);

				return lerp(a.is[channel], b.is[channel], sharp * sharp * (3 - 2 * sharp));
			}

			const [t2, t3] = [t * t, t * t * t];

			return (
				(2 * t3 - 3 * t2 + 1) * a.is[channel] +
				(t3 - 2 * t2 + t) * wide * slopes[channel][from] +
				(3 * t2 - 2 * t3) * b.is[channel] +
				(t3 - t2) * wide * slopes[channel][from + 1]
			);
		}) as TLab;
		ramp.set([...(blend === "light" ? color : lightOf(color)), 1], step * 4);
	}

	return ramp;
};

const byteOf = (light: number) => {
	const kept = clamp(light, 0, 1);

	return Math.round((kept <= 0.0031308 ? kept * 12.92 : 1.055 * kept ** (1 / 2.4) - 0.055) * 255);
};

/** The same as a row of pixels. */
export const rampPixels = (gradient: Pick<TGradient, "colors" | "blend">) =>
	Uint8ClampedArray.from(rampOf(gradient), (value, i) => (i % 4 === 3 ? 255 : byteOf(value)));

/** The color some way along it, 0 to 1. */
export const colorAt = (gradient: Pick<TGradient, "colors" | "blend">, at: number) => {
	const from = Math.round(clamp(at, 0, 1) * (RAMP_LENGTH - 1)) * 4;
	const [red, green, blue] = rampPixels(gradient).slice(from, from + 3);

	return hexOfRgb([red, green, blue]);
};

/** So many colors along it, each as far from the next, for what CSS draws of it. */
export const rampStops = (gradient: Pick<TGradient, "colors" | "blend">, count: number) => {
	const pixels = rampPixels(gradient);

	return Array.from({ length: count }, (_, i) => {
		const from = Math.round((i / (count - 1)) * (RAMP_LENGTH - 1)) * 4;

		return hexOfRgb([pixels[from], pixels[from + 1], pixels[from + 2]]);
	});
};
