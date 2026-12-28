import { mixColors } from "#/lib/color";
import { clamp, degToRad, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import { noiseField } from "../shared/noise";
import { arcOf as openArcOf } from "../shared/pen";

import type { TFluxPart, TFluxPartKind } from "./fluxSchema";
import type { IRay } from "./light";
import { edgeLine, fieldLine, type IMagnet, orbitAt } from "./magnet";

export interface IPartRoom {
	place: (x: number, y: number) => TVec;
	width: number;
	height: number;
	short: number;
	colors: string[];
	seed: number;
	/** How far through a loop it is, from 0 to 1. */
	time: number;
	density: number;
	power: number;
	thin: number;
}

/** A line of a part, and how far it is from the part's first color to its last. */
type TPartRay = Pick<IRay, "spots" | "level" | "width" | "wear" | "fade" | "isSoft"> & {
	share: number;
};

interface IPartDrawn extends IPartRoom {
	at: TVec;
	/** Its size in px, which way it goes and how far it opens in radians. */
	far: number;
	aim: number;
	opens: number;
	count: number;
	random: () => number;
}

/** A color goes from its first to its last in this many steps, so lines alike are one shape. */
const COLOR_STEPS = 7;

/** How many moments of its swing each string is caught at. */
const SWINGS = 24;

const along = (pieces: number, at: (share: number) => TVec) =>
	Array.from({ length: pieces + 1 }, (_, i) => at(i / pieces));

/** Nothing at a loop's two ends, so what comes and goes does it softly. */
const comesAndGoes = (share: number) => clamp(Math.min(share, 1 - share) * 8, 0, 1);

/** An arc as a line, which ends where it started when it goes the whole way round. */
const arcOf = (at: TVec, radius: number, from: number, to: number, pieces: number) => {
	const arc = openArcOf(at, [radius, radius], from, to, pieces);

	return arc.length > pieces ? arc : [...arc, arc[0]];
};

/** A place `go` along a line through a part's middle, and `up` to its side. */
const besideOf =
	({ at, aim }: IPartDrawn) =>
	(go: number, up: number): TVec => [
		at[0] + go * Math.cos(aim) - up * Math.sin(aim),
		at[1] + go * Math.sin(aim) + up * Math.cos(aim),
	];

const magnetOf = ({ hollow, turns, angle }: TFluxPart, { at, far }: IPartDrawn): IMagnet => ({
	at,
	reach: far * 0.5,
	tilt: degToRad(angle) + Math.PI / 2,
	tail: clamp(turns / 4, 0, 1),
	body: Math.max(far * 0.12 * hollow, 1),
});

const DRAWN: Record<TFluxPartKind, (part: TFluxPart, room: IPartDrawn) => TPartRay[]> = {
	sweep: ({ bend, hollow, uneven }, { at, far, aim, opens, count, random, time }) =>
		Array.from({ length: count }, (_, i) => {
			const share = (i + 0.5) / count;
			const sway = Math.sin((time + share * 0.5) * TAU) - Math.sin(share * 0.5 * TAU);
			const angle = aim + (share - 0.5) * opens;
			const turn = degToRad(bend) * lerp(1, 0.35 + share * 0.9, Math.min(uneven * 2, 1));
			const long = far * lerp(1, 0.6 + random() * 0.6, uneven);
			const pieces = 48 + Math.round(Math.abs(bend) / 14);
			const inner = hollow * far;
			let [x, y] = [at[0] + Math.cos(angle) * inner, at[1] + Math.sin(angle) * inner];
			const spots: TVec[] = [[x, y]];

			for (let k = 1; k <= pieces; k++) {
				const go = angle + turn * (k / pieces) ** 1.2 + (sway * 0.03 * k) / pieces;
				x += (Math.cos(go) * long) / pieces;
				y += (Math.sin(go) * long) / pieces;
				spots.push([x, y]);
			}

			return {
				spots,
				share,
				level: 0.6 + 0.6 * random(),
				width: 1 + random() * 0.6,
				wear: 0.8,
				fade: 0.25,
			};
		}),

	rings: ({ hollow, uneven }, { at, far, aim, opens, count, random, time }) =>
		Array.from({ length: count }, (_, i) => {
			const share = mod(i / count + time, 1);
			const radius = lerp(hollow, 1, share) * far;
			const half = (opens / 2) * (1 - random() * uneven * 0.5);

			return {
				spots: arcOf(at, radius, aim - half, aim + half, 110),
				share,
				level: (0.45 + random() * 0.55) * comesAndGoes(share),
				width: 1.1,
			};
		}),

	beam: ({ uneven, hollow }, { at, far, aim, opens, count, random, thin, time }) => {
		const [a, b] = [aim - opens / 2, aim + opens / 2];
		const bars = Array.from({ length: count }, (_, i): TPartRay => {
			const share = mod((i + 1) / count + time, 1);
			const radius = lerp(hollow, 1, share) * far;
			const strong = lerp(1, 0.3 + random(), uneven);

			return {
				spots: arcOf(at, radius, a, b, 30),
				share,
				level: 0.75 * (1 - share * 0.75) * strong * comesAndGoes(share),
				width: clamp((far / count / thin) * 0.72, 0.8, 60),
				wear: 0.7,
			};
		});
		const sides = [a, b].map(
			(angle): TPartRay => ({
				spots: along(20, (k) => {
					const radius = lerp(hollow, 1, k) * far;

					return [at[0] + Math.cos(angle) * radius, at[1] + Math.sin(angle) * radius];
				}),
				share: 0,
				level: 1,
				width: 1.4,
				wear: 0.3,
			}),
		);

		return [...bars, ...sides];
	},

	slab: (
		{ uneven, hollow, angle, bend, size },
		{ at, width, count, random, height, thin, seed, time, short },
	) => {
		// Level bars from one side to a torn edge.
		// Turned half round, the other side is the torn one.
		const far = size * width;
		const way = Math.cos(degToRad(angle)) < 0 ? -1 : 1;
		const reads = noiseField(seed + 9, short * 0.06, 0.9, time);

		return Array.from({ length: count }, (_, i): TPartRay => {
			const share = (i + 0.5) / count;
			const y = at[1] + (share - 0.5) * height;
			const read = reads(y * 1.4, at[0]);
			const spike = random() < 0.07 ? random() * 0.8 : 0;
			const end = 1 + (spike - read * 1.1) * uneven + (share - 0.5) * (bend / 60);
			const from = at[0] - (way * far) / 2;

			return {
				spots: along(12, (k) => [from + way * far * Math.max(end, 0.02) * k, y]),
				share,
				level: 0.36 + read * 0.45,
				width: (height / count / thin) * lerp(1, 0.2, hollow),
				wear: 0.55,
			};
		});
	},

	curtain: (
		{ turns, uneven, bend, spread },
		{ at, far, count, random, width, seed, time, short },
	) => {
		// Lines hang from a hem that winds across the picture, so they crowd where it turns back.
		const wide = width * (spread / 100);
		const drift = noiseField(seed + 21, 0.35, 0.6, time);

		return Array.from({ length: count }, (_, i): TPartRay => {
			const share = i / count;
			const fold = share * TAU * turns;
			const loose = (drift(share * 3, 1) - 0.5) * short * 0.3 * uneven;
			const x = at[0] + ((share - 0.5) * 1 + Math.sin(fold + time * TAU) * 0.09) * wide;
			const y = at[1] + Math.cos(fold * 0.5 + 1 + time * TAU) * short * 0.09 + loose;
			const long = far * lerp(1, 0.35 + random() * 0.9, uneven);
			const lean = Math.sin(fold * 0.5 + 0.7) * degToRad(bend) * long * 0.3;

			return {
				spots: along(14, (k) => [x + lean * k * k, y - long * k]),
				share,
				level: 0.55 + 0.8 * Math.cos(fold) ** 2,
				width: 1.2,
				wear: 0.8,
				fade: 0,
			};
		});
	},

	strings: ({ turns, uneven, hollow }, room) => {
		const { far, opens, count, random, time } = room;
		const strings = Math.max(Math.round(count / SWINGS), 1);
		const high = far * clamp(opens / Math.PI, 0.02, 2);
		const beside = besideOf(room);

		return Array.from({ length: strings * SWINGS }, (_, i): TPartRay => {
			const string = Math.floor(i / SWINGS);
			const share = strings === 1 ? 0.5 : string / (strings - 1);
			const waves = Math.max(Math.round(turns + (string % 3) * uneven * 2), 1);
			const swing = Math.cos(((i % SWINGS) / SWINGS + time) * TAU) * (1 - hollow);
			const reach = (high / strings) * lerp(0.62, 0.3 + ((string * 7) % 5) * 0.2, uneven);

			return {
				spots: along(72, (k) =>
					beside(
						(k - 0.5) * far,
						(share - 0.5) * high + Math.sin(k * Math.PI * waves) * swing * reach,
					),
				),
				share,
				level: 0.4 + random() * 0.5,
				width: 1.1,
				wear: 0.8,
			};
		});
	},

	knot: ({ turns, uneven, bend, hollow }, room) => {
		// Two swings at once, drawn over and over as they die away.
		const { far, count, seed, time } = room;
		const across = Math.max(Math.round(turns), 1);
		const down = across + 1 + (seed % 3);
		const loops = Math.max(Math.round(count / 3), 3);
		const beside = besideOf(room);

		return Array.from({ length: loops }, (_, i): TPartRay => {
			const share = i / loops;
			const left = lerp(1, Math.max(hollow, 0.02), share ** 0.8) * far * 0.5;
			const late = share * degToRad(bend + 40) + time * TAU;

			return {
				spots: along(40 * down, (k) =>
					beside(
						Math.sin(k * TAU * across + late) * left,
						Math.sin(k * TAU * down + late * 2) * left * lerp(1, 0.62, uneven),
					),
				),
				share,
				level: 0.75,
				width: 1.05,
			};
		});
	},

	signal: ({ turns, hollow, uneven }, room) => {
		const { far, opens, count, random, time } = room;
		const high = far * clamp(opens / Math.PI, 0.02, 2) * 0.5;
		const beside = besideOf(room);

		return Array.from({ length: count }, (_, i): TPartRay => {
			const share = (i / count) * 2 - 1;
			const late = random() * uneven;

			return {
				spots: along(170, (k) => {
					const live = clamp((k - hollow * 0.5) / (1 - hollow * 0.5), 0, 1);
					const beat = 0.3 + 0.7 * Math.abs(Math.sin(k * Math.PI * turns * 0.4 + late));
					const swell = Math.sin(Math.PI * live) ** 1.3 * beat * share * high;

					return beside(
						(k - 0.5) * far,
						Math.sin(k * TAU * turns + share * 2.2 - time * TAU) * swell,
					);
				}),
				share: Math.abs(share),
				level: 0.75,
				width: 1.1,
			};
		});
	},

	magnet: (part, room) => {
		const magnet = magnetOf(part, room);
		const many = Math.ceil(room.count / 2);
		const fronts = Math.ceil(room.count / 5);
		// Light goes out through its field, two waves of it at a time.
		const beat = (share: number) => 0.8 + 0.35 * Math.cos((share * 2 - room.time) * TAU);
		const field = Array.from({ length: many }, (_, i) => {
			const share = (i + 1) / many;

			return ([1, -1] as const).flatMap((side) =>
				fieldLine(magnet, 0.08 + share ** 1.7 * 2.6, side).map(
					(spots): TPartRay => ({
						spots,
						share,
						level: lerp(1, 0.4, share) * beat(share),
						wear: 0.8,
					}),
				),
			);
		}).flat();
		const front = Array.from({ length: fronts }, (_, i): TPartRay => {
			const share = i / fronts;

			return {
				isSoft: true,
				spots: edgeLine(magnet, share ** 1.7 * -0.4, 0.86, 110),
				share: 1 - share,
				level: (1 - share) ** 1.3 * part.uneven * 1.6 * beat(share),
				width: 1.2,
				wear: 0.7,
			};
		});

		return [...field, ...front];
	},

	loops: ({ turns, bend, hollow, uneven }, { at, far, aim, opens, count, random, time }) => {
		// Arches one inside the other, with both feet on the edge of a disk.
		const groups = Math.max(Math.round(turns), 1);

		return Array.from({ length: groups }, (_, group): TPartRay[] => {
			const middle = aim + ((group + 0.5) / groups - 0.5 + (random() - 0.5) * 0.3 * uneven) * opens;
			const wide = (opens / groups) * lerp(0.5, 0.25 + random() * 0.55, uneven);
			const tall = far * lerp(0.6, 0.2 + random() * 1.1, uneven);
			const lean = degToRad(bend) * lerp(1, random() * 2 - 1, uneven);
			const late = random() * TAU;
			const many = Math.max(Math.round(count / groups), 2);

			return Array.from({ length: many }, (_, i) => {
				const share = (i + random() * 0.7) / many;
				const size = lerp(hollow, 1, share);
				const stray = (random() - 0.5) * 0.14 * uneven;
				const swell = 1 + 0.07 * Math.sin(time * TAU + late + share);

				return {
					spots: along(100, (k) => {
						const up = Math.sin(k * Math.PI);
						const side = -Math.cos(k * Math.PI) * (1 + up * 0.55);
						const angle = middle + (side * size + stray) * wide + lean * up * up * size;
						const radius = far + tall * size * swell * up;

						return [at[0] + Math.cos(angle) * radius, at[1] + Math.sin(angle) * radius];
					}),
					share,
					level: (0.35 + random() * 0.75) * (0.8 + 0.4 * Math.cos((share - time) * TAU + late)),
					width: 1 + random() * 0.5,
					wear: 0.8,
				};
			});
		}).flat();
	},

	globe: ({ hollow, uneven }, room) => {
		// A ball of wire on its axis, whose far side shows through it.
		const { far, opens, count, time, random } = room;
		const beside = besideOf(room);
		const [tilt, down] = [Math.cos(opens / 2), Math.sin(opens / 2)];
		const meridians = Math.max(Math.round(count * 0.6), 2);
		const parallels = Math.max(count - meridians, 1);
		const seenAt = (long: number, wide: number) => {
			const [x, y, z] = [
				Math.cos(wide) * Math.sin(long),
				Math.sin(wide),
				Math.cos(wide) * Math.cos(long),
			];

			return {
				spot: beside(x * far, (y * tilt - z * down) * far),
				isNear: y * down + z * tilt >= 0,
			};
		};
		const sidesOf = (share: number, pieces: number, at: (k: number) => [number, number]) => {
			const level = lerp(0.9, 0.3 + random(), uneven);
			const places = Array.from({ length: pieces + 1 }, (_, i) => seenAt(...at(i / pieces)));
			const runs: { spots: TVec[]; isNear: boolean }[] = [];

			for (const { spot, isNear } of places) {
				const last = runs.at(-1);

				if (last && last.isNear === isNear) {
					last.spots.push(spot);
				} else {
					// The new run starts where the last one ended, so a line has no gap at the edge.
					runs.push({ spots: [...(last ? last.spots.slice(-1) : []), spot], isNear });
				}
			}

			return runs
				.filter(({ spots }) => spots.length > 1)
				.map(
					({ spots, isNear }): TPartRay => ({
						spots,
						share,
						level: level * (isNear ? 1 : 0.35 * (1 - hollow)),
						width: isNear ? 1.2 : 0.9,
						wear: 0.7,
					}),
				);
		};

		return [
			...Array.from({ length: meridians }, (_, i) =>
				sidesOf(1 - Math.abs((2 * i) / meridians - 1), 60, (k) => [
					(i / meridians + time) * TAU,
					(k - 0.5) * Math.PI,
				]),
			),
			...Array.from({ length: parallels }, (_, i) =>
				sidesOf((i + 1) / (parallels + 1), 90, (k) => [
					k * TAU,
					((i + 1) / (parallels + 1) - 0.5) * Math.PI,
				]),
			),
		].flat();
	},

	streaks: ({ hollow, uneven, turns }, { at, far, aim, opens, count, random, time }) =>
		Array.from({ length: count }, (_, i): TPartRay => {
			// Each flies out from the middle, longer and quicker the farther out it is.
			const angle = aim + ((i + random()) / count - 0.5) * opens;
			const share = mod(random() + time * (1 + Math.floor(random() * 2)), 1);
			const from = lerp(hollow, 1, share ** 2.2) * far;
			const long = from * lerp(0.35, 0.05 + random() * 0.8, uneven) * (0.3 + share);
			const wound = degToRad(turns * 20) / far;

			return {
				spots: along(turns === 0 ? 1 : 10, (k) => {
					const radius = from + long * k;
					const way = angle + radius * wound;

					return [at[0] + Math.cos(way) * radius, at[1] + Math.sin(way) * radius];
				}),
				share: random(),
				level: (0.4 + random() * 0.9) * comesAndGoes(share) * (0.3 + share),
				width: 0.8 + share * 2.6 * random(),
				wear: 0.4,
			};
		}),

	orbit: ({ uneven, hollow }, { at, far, aim, opens, count, time, random }) => {
		const flat = clamp(opens / Math.PI, 0.02, 1);

		return Array.from({ length: Math.max(Math.round(count / 12), 1) }, (_, i): TPartRay[] => {
			const size = far * 0.5 * Math.max(1 - i * 0.11 * (1 - hollow * 0.8), 0.05);
			const starts = random() + i * 0.2;
			const on = (share: number) =>
				orbitAt(at, [size, size * flat], aim + i * 0.09 * uneven, share);

			return [
				{ spots: along(130, on), share: 0, level: 0.75, width: 1.2, wear: 0.9 },
				// What goes round on it, with the trail it leaves.
				...[0.16, 0.08, 0.03].map(
					(long, k): TPartRay => ({
						spots: along(24, (s) => on(starts + time - s * long)),
						share: 0.5,
						level: 0.5 + k * 0.25,
						width: 1.4 + k * 1.3,
						wear: 0,
					}),
				),
			];
		}).flat();
	},
};

/** The lines of light that a part is made of. */
export const raysOfPart = (part: TFluxPart, room: IPartRoom, index: number) => {
	const { colors, density, power, place, short, seed } = room;
	const [first, last] = [part.colorNumber, part.endColorNumber].map(
		(number) => colors[(number - 1) % colors.length],
	);
	const mixed = Array.from({ length: COLOR_STEPS + 1 }, (_, i) =>
		mixColors(first, last, i / COLOR_STEPS),
	);
	const drawn: IPartDrawn = {
		...room,
		at: place(part.x, part.y),
		far: part.size * short,
		aim: degToRad(part.angle),
		opens: degToRad(part.spread),
		count: Math.max(Math.round(part.lines * density * lerp(0.35, 1, Math.min(power, 1))), 1),
		random: seededRandom(seed * 97 + index * 1009),
	};

	return DRAWN[part.kind](part, drawn).map(({ share, level, ...one }) => ({
		...one,
		level: level * part.strength * power,
		color: mixed[Math.round(clamp(share, 0, 1) * COLOR_STEPS)],
	}));
};
