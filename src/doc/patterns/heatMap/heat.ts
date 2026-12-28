import { makeGroup, newShapeOf } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { mixColors } from "#/lib/color";
import { clamp, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { ownLinePaint } from "../shared/linePaint";
import { middleOf } from "../shared/outlines";
import { backdropOf } from "../shared/outlinesShape";
import { markColorsOf, rampOf, throwOfId } from "../shared/shares";

import { heatOf } from "./heatField";
import { gatherer, groundOf } from "./heatGround";
import { connectionsOf, MOST_DASHES, near, trailsOf, withinSides } from "./heatTrails";

/**
 * A heat map: many paths between a few hotspots.
 * Every place is worked out straight from the settings.
 * So as a setting moves the picture moves with it and nothing jumps.
 */

const PATH_STEPS = 16;

const SPECK_STEPS = 8;

export const heatmapIn = (options: TPattern): IPatternMade => {
	const { box, colors, heat, flowShift, lineWidth, lineStyle } = options;
	const group = makeGroup("Heat map");
	const trails = [...trailsOf(options), ...connectionsOf(options)];
	const field = heatOf(options, trails);
	const marks = markColorsOf(colors);
	// The coolest is halfway to the backdrop, so paths come out of the dark.
	const ramp = [mixColors(colors[0], marks[0], 0.45), ...marks];
	const colorAt = (share: number) => rampOf(ramp, share);
	const own = options.lineColor;
	const isInside = ([x, y]: TVec) =>
		x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY;

	const drawn = gatherer("p");
	const lineScale = Math.max(lineWidth, 0.1);
	const [dashed, gapped] =
		lineStyle === "solid"
			? [0, 0]
			: lineStyle === "dashed"
				? [lineScale * 5 * options.lineDashScale, lineScale * 4 * options.lineGapScale]
				: [0.01, lineScale * 3 * options.lineGapScale];
	const length = trails.reduce(
		(sum, { spots }) =>
			sum +
			spots.reduce(
				(all, [x, y], i) =>
					i === 0 ? 0 : all + Math.hypot(x - spots[i - 1][0], y - spots[i - 1][1]),
				0,
			),
		0,
	);
	const wider = Math.max(length / Math.max(dashed + gapped, 0.01) / MOST_DASHES, 1);
	const [dash, gap] =
		lineStyle === "dotted" ? [dashed, gapped * wider] : [dashed * wider, gapped * wider];
	const swellOf = (share: number) => 1 + heat.swell * share ** 1.5;
	const ownPulse = { strength: heat.pulseStrength, count: Math.round(heat.pulseCount), speed: 1 };

	for (const { spots, phase, pulse = ownPulse } of trails) {
		const heats = spots.map(([x, y], i) => {
			const base = field.at(x, y);

			if (pulse.strength === 0) {
				return base;
			}

			const share = i / (spots.length - 1);
			const along = (pulse.speed < 0 ? 1 - share : share) * Math.round(pulse.count);
			const behind = (((phase - along + flowShift * Math.abs(pulse.speed)) % 1) + 1) % 1;
			const beat = Math.exp(-behind * 7) * Math.min((1 - behind) * 12, 1);

			return clamp(base * (1 - pulse.strength * 0.75) + beat * pulse.strength, 0, 1);
		});
		const stepOf = (i: number) => Math.round(((heats[i - 1] + heats[i]) / 2) * (PATH_STEPS - 1));
		const line = (from: string, to: string, step: number) => {
			const share = step / (PATH_STEPS - 1);
			drawn.join(from, to, step, colorAt(share), lineScale * swellOf(share));
		};

		if (dash === 0) {
			let last: string | null = null;

			for (let i = 1; i < spots.length; i++) {
				const shown = withinSides(spots[i - 1], spots[i], box);

				if (!shown) {
					last = null;
					continue;
				}

				const from: string = last ?? drawn.pointAt(shown[0]);
				const to = drawn.pointAt(shown[1]);
				line(from, to, stepOf(i));
				last = isInside(spots[i]) ? to : null;
			}

			continue;
		}

		// Dashes are laid along the whole path, so they run on where its colour changes.
		const whole = dash + gap;
		let travelled = ((((phase - options.lineDashOffset) % 1) + 1) % 1) * whole;

		for (let i = 1; i < spots.length; i++) {
			const [a, b] = [spots[i - 1], spots[i]];
			const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
			const at = (far: number): TVec => [
				lerp(a[0], b[0], far / (long || 1)),
				lerp(a[1], b[1], far / (long || 1)),
			];

			for (let start = -travelled; start < long; start += whole) {
				const [from, to] = [Math.max(start, 0), Math.min(start + dash, long)];
				const shown = to > from ? withinSides(at(from), at(to), box) : null;

				if (shown) {
					line(drawn.pointAt(shown[0]), drawn.pointAt(shown[1]), stepOf(i));
				}
			}

			travelled = (travelled + long) % whole;
		}
	}

	const places = trails.flatMap(({ spots }) => spots);
	const speckParts = heat.specks.map((lot) => {
		const place = throwOfId(lot.id);
		const specks = gatherer("s");
		const spread = lot.spread * Math.min(box.maxX - box.minX, box.maxY - box.minY) * 0.45;

		for (let speck = 0; speck < Math.round(lot.count) && places.length > 0; speck++) {
			const random = seededRandom(options.seed * 9973 + place * 7349 + speck * 17 + 3);
			const from = places[Math.floor(random() * places.length)];
			const [turn, far] = [random() * TAU, random() ** 2.2 * spread];
			const at: TVec = [from[0] + Math.cos(turn) * far, from[1] + Math.sin(turn) * far];
			const varies = 1 + near(random) * lot.variation;
			const pace = 1 + Math.floor(random() * 3);
			const flicker = 0.5 + 0.5 * Math.cos(TAU * (flowShift * pace + random()));

			if (!isInside(at)) {
				continue;
			}

			const share = clamp(field.at(...at) * 0.9 + near(random) * 0.12, 0, 1);
			const shown = lot.size * varies * (1 - lot.twinkle * flicker) * (0.7 + share * 0.6);
			const isStreak = options.markShape === "strip";
			// A streak is as much thinner as it's longer, so it weighs what a dot does.
			const width = Math.round(shown * (isStreak ? 0.5 : 1) * 4) / 4;

			if (width <= 0) {
				continue;
			}

			const step = Math.round(share * (SPECK_STEPS - 1));
			const long = isStreak ? shown * 2.5 : 0.01;
			const end: TVec = [at[0] + Math.cos(turn) * long, at[1] + Math.sin(turn) * long];
			specks.join(
				specks.pointAt(at),
				specks.pointAt(end),
				step,
				colorAt(step / (SPECK_STEPS - 1)),
				width,
			);
		}

		return specks.parts();
	});

	const glow = {
		enabled: heat.glowStrength > 0 && heat.glowReach > 0,
		color: null,
		radius: heat.glowReach,
		strength: heat.glowStrength,
	};
	const ends =
		options.lineEnds === "flat" ? "butt" : options.lineEnds === "square" ? "square" : "round";
	const linesOf = (
		name: string,
		parts: { points: TPoint[]; edges: TEdge[] },
		cap: "butt" | "square" | "round",
		opacity: number,
		lineColor: string | null,
	) =>
		parts.edges.length > 0
			? [
					newShapeOf({
						name,
						groupId: group.id,
						points: parts.points,
						edges: lineColor
							? parts.edges.map((edge) => ({ ...edge, color: lineColor }))
							: parts.edges,
						origin: middleOf(box),
						fill: null,
						stroke: {
							enabled: true,
							paint: ownLinePaint(options, { kind: "solid", color: marks[marks.length - 1] }),
							width: lineScale,
							cap,
							join: "round",
							dashLength: 0,
							dashGap: 0,
							dashOffset: 0,
							trimStart: 0,
							trimEnd: 1,
							widthProfile: [],
						},
						...(name === "Paths" && { glow }),
						opacity,
					} as Partial<TShape>),
				]
			: [];

	return {
		shapes: [
			backdropOf(options, group.id),
			...heat.grounds.flatMap((one) => groundOf(options, one, field, colorAt, group.id)),
			...speckParts.flatMap((parts) =>
				linesOf("Specks", parts, options.markShape === "square" ? "square" : "round", 1, null),
			),
			...linesOf(
				"Paths",
				drawn.parts(),
				lineStyle === "dotted" ? "round" : ends,
				options.lineOpacity,
				own,
			),
		],
		groups: [group],
	};
};
