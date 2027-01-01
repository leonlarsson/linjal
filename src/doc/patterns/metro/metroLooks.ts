import { thousandths } from "#/lib/math";

import type { TPattern } from "../patternSchema";

import { METRO_STYLES, MetroRiverSchema, type TMetro } from "./metroSchema";

/** How often a random map is of each style, next to the others. */
const OFTEN: Record<(typeof METRO_STYLES)[number], number> = {
	interchange: 5,
	trunk: 3,
	orbital: 4,
	corridor: 3,
	grid: 2,
	sixty: 2,
	calm: 2,
};

const dealtFrom = <T>(all: T[], at: number): T => all[Math.floor(at * all.length)];

/** A random look of Metro: a whole map each time, now and then with one odd thing. */
export const metroLook = <T extends Omit<TPattern, "box">>(
	thrown: T,
	sets: { name: string; colors: string[] }[],
	random: () => number,
): T => {
	const [kind, dealt, isOwn, large, many, ground, x, y, turned, named, odd, which] = Array.from(
		{ length: 12 },
		random,
	);
	const [much, wide, round, stops, mark, met, styled, inside, trains, angle] = Array.from(
		{ length: 10 },
		random,
	);
	const variant = dealtFrom(
		METRO_STYLES.flatMap((style) => Array.from({ length: OFTEN[style] }, () => style)),
		kind,
	);
	const isCalm = variant === "calm";
	const oddities: Partial<TMetro>[] = [
		{ bulge: thousandths(much < 0.6 ? 0.25 + much * 0.6 : -0.1 - much * 0.3) },
		{ melt: thousandths(0.4 + much * 0.6) },
		{ slip: thousandths(0.15 + much * 0.45) },
		{ unravel: thousandths(0.4 + much * 0.6) },
		{ relief: thousandths(0.5 + much * 0.5) },
		{ glow: thousandths(0.35 + much * 0.5) },
	];
	const river = MetroRiverSchema.parse({
		id: "r1",
		x: thousandths(0.25 + x * 0.5),
		y: thousandths(0.25 + y * 0.5),
		angle: dealtFrom([0, 45, 90, 135], turned),
		width: thousandths(0.035 + much * 0.03),
		bend: thousandths(0.35 + turned * 0.5),
	});

	return {
		...thrown,
		variant,
		size: Math.round(48 + large ** 1.5 * 36),
		count: isCalm ? 2 + Math.floor(many * 2) : 5 + Math.floor(many * 5),
		angle: angle < 0.9 ? 0 : dealtFrom([45, 90, 30], angle * 10 - 9),
		hasLines: false,
		colors: isOwn < 0.9 ? dealtFrom(sets, dealt).colors : thrown.colors,
		metro: {
			...thrown.metro,
			lineWidth: thousandths(0.19 + wide * 0.08),
			mostTogether: 5,
			bundleGap: 0.12,
			togetherness: 0.7,
			straightness: 0.6,
			cornerRounding: thousandths(0.45 + round * 0.55),
			endsInside: thousandths(0.2 + inside * 0.3),
			loopCount: 0,
			stationShare: thousandths(0.5 + stops * 0.25),
			stationMark: dealtFrom(["tick", "tick", "tick", "dot", "ring", "bar"] as const, mark),
			stationSize: 1,
			interchangeMark: dealtFrom(["capsule", "capsule", "joined", "ring"] as const, met),
			interchangeSize: 1,
			styledShare: styled < 0.25 ? 0.35 : 0,
			lineStyle: dealtFrom(["hollow", "striped", "dashed"] as const, (styled * 4) % 1),
			nameShare: named < 0.125 ? thousandths(0.4 + named * 4.8) : 0,
			nameSize: 1,
			nameTurn: named < 0.03 ? "slanted" : "level",
			trainShare: trains < 0.2 ? 0.6 : 0,
			trainLength: 3,
			rivers: ground < 1 / 3 ? [river] : [],
			riverStrength: 0.24,
			zoneCount: ground > 0.9 ? 3 + Math.floor(much * 2) : 0,
			zoneShape: ground > 0.95 ? "bands" : "plates",
			zoneStops: 2,
			...(odd < 1 / 6 ? dealtFrom(oddities, which) : {}),
		},
	};
};
