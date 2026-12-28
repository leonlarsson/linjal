import { lightnessOf, mixColors, rgbOf } from "#/lib/color";
import { clamp, smoothstep } from "#/lib/math";
import { lerp3 } from "#/lib/vector3";

import type { TPattern } from "../patternSchema";
import { markColorsOf } from "../shared/parts";

import { type ILine, type ILooks, type IPlaces, runOf, type TRgb } from "./ridgelineParts";
import { horizonOf } from "./sky";

export const looksOf = (options: TPattern, { xs, step, finest }: IPlaces): ILooks => {
	const { box, colors, ridgelines: land, lineColor } = options;
	const marks = markColorsOf(colors);
	const ground = rgbOf(colors[0]);
	const horizon = rgbOf(horizonOf(options));
	const all = runOf(marks);
	const below = runOf(marks.length > 1 ? marks.slice(0, -1) : marks);
	const last = rgbOf(marks[marks.length - 1]);
	// The highest is asked last, over those under it.
	const bands = [...land.peakBands]
		.sort((a, b) => a.from - b.from)
		.map(({ from, tone }) => ({ from, color: all(tone) }));
	const own = lineColor ? rgbOf(lineColor) : null;
	const shorter = Math.min(box.maxX - box.minX, box.maxY - box.minY);
	const isDark = lightnessOf(colors[0]) < 0.6;
	const lightest = marks.reduce((best, one) => (lightnessOf(one) > lightnessOf(best) ? one : best));
	// What the light makes of a color, and what's left where it doesn't reach.
	const lit = isDark ? rgbOf(mixColors(lightest, "#ffffff", 0.5)) : ground;
	const isFilled = land.landFill !== "none";
	const reach = Math.max(Math.round((finest * 2.5) / step), 1);

	const airAt = ({ along }: ILine) => lerp3(horizon, ground, along);
	const hazed = (line: ILine, color: TRgb) =>
		land.haze > 0 ? lerp3(color, airAt(line), land.haze * (1 - line.along) ** 1.3) : color;
	const bareLandAt = ({ along }: ILine, height: number): TRgb => {
		switch (land.colorsBy) {
			case "one":
				return last;
			case "height":
				return all(height / land.peakLine);
			case "peaks":
				// Snow on filled land thins out: with an edge, each strip's would be a step of its own.
				return bands.reduce(
					(under, { from, color }) =>
						isFilled
							? lerp3(under, color, smoothstep(from - 0.08, from + 0.08, height))
							: height > from
								? color
								: under,
					below(along),
				);
			default:
				return all(along);
		}
	};
	const bareLineAt = (line: ILine, height: number): TRgb => {
		if (own) {
			return own;
		}

		if (!isFilled) {
			return bareLandAt(line, height);
		}

		// Over filled land the line sets each strip off from the one behind it.
		if (land.landFill === "flat") {
			return ground;
		}

		// A lit edge, and a darker one where the land is about as light as the light itself.
		const color = bareLandAt(line, height);
		const off = Math.max(...color.map((value, i) => Math.abs(value - lit[i])));

		return lerp3(lerp3(color, ground, 0.45), lerp3(color, lit, 0.4), smoothstep(40, 110, off));
	};

	const [left, width] = [box.minX, box.maxX - box.minX];
	const orbs = land.orbs.map((orb) => ({ ...orb, at: left + orb.x * width, color: all(orb.tone) }));
	const shining = orbs.filter((orb) => orb.shine > 0);
	// What lights the slopes: from which way at a place (the right above 0) and how strongly, and
	// what color its light has.
	const lights = [
		...land.lights
			.filter(({ strength }) => strength !== 0)
			.map(({ strength, tint, tone }) => ({
				fromAt: (_x: number) => strength,
				color: tint > 0 ? lerp3(lit, all(tone), tint) : lit,
			})),
		...orbs
			.filter(({ slopeLight }) => slopeLight > 0)
			.map(({ slopeLight, at, color }) => ({
				// Right under an orb neither side faces it.
				fromAt: (x: number) => slopeLight * clamp((at - x) / (shorter * 0.3), -1, 1),
				// Light can't shine on paper: there it's the paper that shows.
				color: isDark ? lerp3(color, lit, 0.35) : lit,
			})),
	];
	const slopeAt = (line: ILine, at: number) => {
		// The land's own slope, over a little way: a line's trembling isn't lit.
		const i = Math.round(at);
		const [before, after] = [Math.max(i - reach, 0), Math.min(i + reach, xs.length - 1)];
		const climb = (line.heights[after] - line.heights[before]) * line.rise;

		return climb / ((after - before) * step);
	};
	const litAt = (line: ILine, at: number, height: number, color: TRgb): TRgb => {
		let seen = color;
		const x = xs[0] + at * step;

		if (lights.length > 0) {
			const slope = slopeAt(line, at);
			// What one light leaves in shade is lit as far as another reaches it.
			let shade = 0;

			for (const light of lights) {
				const from = light.fromAt(x);
				const towards = clamp(-slope * Math.sign(from) * 1.1, -1, 1) * Math.abs(from);
				shade -= towards;

				if (towards > 0) {
					seen = lerp3(seen, light.color, towards * 0.75);
				}
			}

			if (shade > 0) {
				seen = lerp3(seen, isDark ? ground : last, Math.min(shade, 1) * 0.8);
			}
		}

		for (const orb of shining) {
			const wide = orb.size * shorter * 0.5 * (0.35 + line.along * 0.9);
			const near = Math.exp(-(((x - orb.at) / wide) ** 2) * 1.6);
			const flat = 1 - clamp(height * 2.2, 0, 0.85);
			seen = lerp3(seen, orb.color, near * flat * orb.shine);
		}

		return seen;
	};
	const isEven = land.colorsBy === "line" || land.colorsBy === "one";
	const isLit = lights.length > 0 || shining.length > 0;

	return {
		airAt,
		landAt: (line, height) => hazed(line, bareLandAt(line, height)),
		litLandAt: (line, at, height) => hazed(line, litAt(line, at, height, bareLandAt(line, height))),
		lineAt: (line, at, height) => hazed(line, litAt(line, at, height, bareLineAt(line, height))),
		isLinePlain: (isEven || own !== null || land.landFill === "flat") && !isLit,
		isLandPlain: isEven && !isLit,
	};
};
