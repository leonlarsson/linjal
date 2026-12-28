import { makeGroup } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";
import { lightnessOf, mixColors } from "#/lib/color";
import { clamp, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { noiseField } from "../shared/noise";
import { middleOf } from "../shared/outlines";
import { backdropOf } from "../shared/outlinesShape";
import { type IRect, makePen } from "../shared/pen";

import { fluxPartsIn } from "./fluxDeals";
import { USUAL_LINES } from "./fluxSchema";
import { makeLight } from "./light";
import { raysOfPart } from "./partRays";

/** More lines than this in all, and every part gets fewer, so no slider can fill the memory. */
const MOST_LINES = 4000;

/** How many lines of wind, and how many specks, there are at the most. */
const MOST_WIND = 420;
const MOST_DUST = 1600;

/** A line with no step longer than that, so it can be bent. */
const finely = (spots: TVec[], step: number) =>
	spots.flatMap((spot, i): TVec[] => {
		const next = spots[i + 1];

		if (!next) {
			return [spot];
		}

		const pieces = Math.ceil(Math.hypot(next[0] - spot[0], next[1] - spot[1]) / step);

		return Array.from(
			{ length: Math.max(pieces, 1) },
			(_, k): TVec => [lerp(spot[0], next[0], k / pieces), lerp(spot[1], next[1], k / pieces)],
		);
	});

/** Moves places as worn tape does: bands of the picture slip sideways, and all of it winds round. */
const warpOf = ({ flux: look, seed }: TPattern, [width, height]: TVec) => {
	if (look.slip === 0 && look.twist === 0) {
		return null;
	}

	const [short, middle] = [Math.min(width, height), [width / 2, height / 2]];
	const random = seededRandom(seed * 61 + 5);
	const slips = Array.from(
		{ length: look.slipCount },
		() => (random() - 0.5) * (random() < 0.5 ? 1 : 0.25),
	);

	return ([x, y]: TVec): TVec => {
		const [dx, dy] = [x - middle[0], y - middle[1]];
		const far = Math.sqrt(dx * dx + dy * dy) / short;
		const turn = look.twist * Math.exp(-((far * 1.6) ** 2));
		const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
		const band = Math.floor(clamp(y / height, 0, 0.9999) * look.slipCount);

		return [
			middle[0] + dx * cos - dy * sin + slips[band] * look.slip * short * 0.5,
			middle[1] + dx * sin + dy * cos,
		];
	};
};

/** Lines of light that burn where they cross, seen on an old screen. */
export const flux = (options: TPattern): IPatternMade => {
	const { box, colors, seed, flowShift, count, flux: look } = options;
	const time = mod(flowShift, 1);
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const short = Math.min(width, height);
	const group = makeGroup("Flux");
	const pen = makePen({
		groupId: group.id,
		origin: middleOf(box),
		glow: { strength: 0, radius: 0 },
	});
	const isPaper = lightnessOf(colors[0]) > 0.62;
	const thin = Math.max(short * 0.0013, 0.35);
	const light = makeLight(
		{
			look,
			thin,
			seed,
			short,
			nothing: isPaper ? "#ffffff" : "#000000",
			time,
			corner: [box.minX, box.minY],
		},
		pen,
	);
	const whole: IRect = { x: 0, y: 0, width, height };
	const place = (x: number, y: number): TVec => [x * width, y * height];
	const warp = warpOf(options, [width, height]);
	const shine = (ray: Parameters<typeof light.ray>[0]) =>
		light.ray(warp ? { ...ray, spots: finely(ray.spots, short * 0.02).map(warp) } : ray);
	const { power } = look;
	const parts = fluxPartsIn(options);
	const wanted = (parts.reduce((sum, { lines }) => sum + lines, 0) * count) / USUAL_LINES;
	const density = (count / USUAL_LINES) * Math.min(MOST_LINES / Math.max(wanted, 1), 1);
	const room = { place, width, height, short, colors, seed, time, density, power, thin };
	const ink = colors[1 % colors.length];

	if (look.windStrength > 0) {
		const random = seededRandom(seed * 7919);
		const wobble = noiseField(seed + 3, short * 0.12, 0.8, time);
		const many = Math.round(MOST_WIND * density);

		for (let i = 0; i < many; i++) {
			const [high, starts, reach, bright, wide] = Array.from({ length: 5 }, random);
			const long = 0.06 + reach ** 2 * 0.5;
			const start = mod(starts + time, 1) * (1.1 + long) - long - 0.05;
			const y = high * height;
			shine({
				spots: Array.from(
					{ length: Math.ceil(long * 50) + 2 },
					(_, k, all = Math.ceil(long * 50) + 1): TVec => {
						const x = (start + (k / all) * long) * width;

						return [x, y + (wobble(x * 0.5, y) - 0.5) * look.windRoughness * short * 0.12];
					},
				),
				color: ink,
				level: (0.2 + bright * 0.7) * look.windStrength * power,
				width: 0.8 + wide * 0.9,
				window: whole,
			});
		}
	}

	for (const [index, part] of parts.entries()) {
		const window = {
			...whole,
			x: part.seenFrom * width,
			width: Math.max(part.seenTo - part.seenFrom, 0) * width,
		};

		for (const ray of raysOfPart(part, room, index)) {
			shine({ ...ray, window });
		}
	}

	const dust = seededRandom(seed * 5 + 1);

	for (let i = 0; i < look.dust * MOST_DUST; i++) {
		const [across, down, long, level, sort, pace] = Array.from({ length: 6 }, dust);
		const [x, y] = place(across, down);
		const twinkle = 0.6 + 0.4 * Math.cos((time * (1 + Math.floor(pace * 3)) + sort) * TAU);
		light.ray({
			spots: [
				[x, y],
				[x + (1 + long ** 3 * 9) * thin, y],
			],
			color: colors[1 + Math.floor(sort * Math.max(colors.length - 1, 1))] ?? ink,
			level: level ** 2 * twinkle,
			wear: 0,
			window: whole,
		});
	}

	light.draw();
	const ground = mixColors(colors[0], ink, look.washed * (isPaper ? 0.1 : 0.16));
	const blend = isPaper ? ("multiply" as const) : ("add" as const);

	return {
		shapes: [
			backdropOf({ box, colors: [ground, ...colors.slice(1)] }, group.id),
			...pen.shapes().map((shape) => ({ ...shape, blend })),
		],
		groups: [group],
	};
};
