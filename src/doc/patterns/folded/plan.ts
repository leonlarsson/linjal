import { clamp, degToRad, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import type { TScreen } from "./foldedSchema";

/** A panel seen from above: where its two sides stand, `z` towards you, and how high it is lifted. */
export interface IPlanPanel {
	from: TVec;
	to: TVec;
	lift: number;
	/** How long it is when it's laid flat. */
	length: number;
}

interface IHow {
	seed: number;
	/** How far it's folded next to how it was laid out. */
	folded: number;
	/** Where in its loop it is, and how far it opens and closes. */
	time: number;
	openReach: number;
}

/** A panel that points straight at you, seen from its end. */
const UPRIGHT = Math.PI * 0.5;

/** Which way every panel of a wave heads: they're all as long. */
const waved = (screen: TScreen, { seed, folded, time }: IHow) =>
	Array.from({ length: screen.panelCount }, (_, i) => {
		const along = (i / screen.panelCount) * (1.2 + screen.overlap * 3) + time;

		return {
			angle: Math.sin(along * TAU + seed) * screen.depth * folded * UPRIGHT * 1.35,
			length: 1,
		};
	});

/** Which way every panel of a zigzag heads and how long it is: one forward, the next one back. */
const zigzag = (screen: TScreen, { seed, folded, time, openReach }: IHow) => {
	const random = seededRandom(seed);
	const { depth, overlap, unevenness } = screen;
	const panels = Array.from({ length: screen.panelCount }, (_, i) => {
		const [long, sharp, phase] = [random() - 0.5, random() - 0.5, random()];
		const opens = 1 + openReach * (Math.sin((time + phase) * TAU) - Math.sin(phase * TAU));
		const slope = (0.12 + depth * 0.72) * (1 + sharp * unevenness * 0.9);
		const ahead = Math.min(slope, UPRIGHT);
		// The more it overlaps, the further past upright it turns back.
		const past = UPRIGHT * (1.1 + sharp * unevenness * 0.35) + overlap * 0.6;
		const back = Math.min(lerp(slope, past, overlap), Math.PI * 0.92);
		const angleAt = (by: number) => {
			if (i % 2 === 0) {
				return ahead * Math.min(by, 1);
			}

			// Folded further than it stands, it shuts against the panel before it.
			return -(by > 1 ? lerp(back, Math.PI - ahead, Math.min(by - 1, 1)) : back * by);
		};

		return {
			angle: angleAt(Math.max(folded * opens, 0)),
			rest: angleAt(1),
			long: 1 + long * unevenness * 1.5,
		};
	});

	return panels.map(({ angle, long }, i) => {
		if (i % 2 === 0) {
			return { angle, length: long };
		}

		// It goes as far back as the one before came forward, so the strip stays level.
		const last = panels[i - 1];
		const level = (Math.sin(last.rest) * last.long) / Math.max(Math.sin(-panels[i].rest), 0.3);

		return { angle, length: lerp(long, clamp(level, 0.12, 1.6), overlap) };
	});
};

/** A strip that closes on itself or winds inward, its sides now out and now in. */
const wound = (screen: TScreen, { seed, folded, time }: IHow): TVec[] => {
	const random = seededRandom(seed);
	const many = Math.max(screen.panelCount, 3);
	const isSpiral = screen.fold === "spiral";
	const turns = isSpiral ? 1.4 + screen.overlap * 3.2 : 1;

	return Array.from({ length: many + 1 }, (_, i): TVec => {
		const [aside, out] = [random() - 0.5, random() - 0.5];
		const isFirst = i === 0 || i === many;
		const share = (i + (isFirst ? 0 : aside * screen.unevenness * 0.8)) / many;
		const angle = (share * turns + time) * TAU;
		const inward = i % 2 === 1 ? screen.depth * 0.62 * folded : 0;
		const far =
			(isSpiral ? lerp(1, 0.14, share) : 1) *
			(1 - Math.min(inward, 0.92)) *
			(1 + (isFirst ? 0 : out * screen.unevenness * 0.4));

		return [Math.cos(angle) * far, Math.sin(angle) * far];
	});
};

const spreadOf = (panels: IPlanPanel[]) => {
	const xs = panels.flatMap(({ from, to }) => [from[0], to[0]]);
	const zs = panels.flatMap(({ from, to }) => [from[1], to[1]]);
	const [left, right, back, front] = [
		Math.min(...xs),
		Math.max(...xs),
		Math.min(...zs),
		Math.max(...zs),
	];

	return { middle: [(left + right) / 2, (back + front) / 2] as TVec, wide: right - left };
};

const laidOut = (screen: TScreen, how: IHow): IPlanPanel[] => {
	if (screen.fold === "fan") {
		const random = seededRandom(how.seed);
		const reach = 0.12 + Math.min(screen.depth * how.folded, 1) * 0.88;

		return Array.from({ length: screen.panelCount }, (_, i) => {
			const [aside, long] = [random() - 0.5, random() - 0.5];
			const share = (i + aside * screen.unevenness) / screen.panelCount;
			const angle = (share * reach + how.time) * TAU;
			const far = 1 + long * screen.unevenness * 0.7;

			return {
				from: [0, 0] as TVec,
				to: [Math.cos(angle) * far, Math.sin(angle) * far] as TVec,
				lift: i * screen.climb,
				length: far,
			};
		});
	}

	if (screen.fold === "ring" || screen.fold === "spiral") {
		const spots = wound(screen, how);
		const rest = wound(screen, { ...how, folded: 1, time: 0 });

		return spots.slice(1).map((to, i) => ({
			from: spots[i],
			to,
			lift: i * screen.climb,
			length: Math.hypot(rest[i + 1][0] - rest[i][0], rest[i + 1][1] - rest[i][1]),
		}));
	}

	let at: TVec = [0, 0];

	const heads = screen.fold === "wave" ? waved(screen, how) : zigzag(screen, how);

	return heads.map(({ angle, length }, i) => {
		const from = at;
		at = [at[0] + Math.cos(angle) * length, at[1] + Math.sin(angle) * length];

		return { from, to: at, lift: i * screen.climb, length };
	});
};

/**
 * Every panel of a screen, seen from above, round its middle and as wide as it is.
 * Panels are as long however far it's folded, so it's as wide as it's said to be only at rest.
 */
export const planOf = (screen: TScreen, how: IHow): IPlanPanel[] => {
	const rest = laidOut(screen, { ...how, folded: 1, time: 0 });
	const isRound = screen.fold !== "zigzag" && screen.fold !== "wave";
	const { wide } = spreadOf(rest);
	const by = screen.width / (isRound ? 2 : Math.max(wide, 0.05));
	const panels = laidOut(screen, how);
	const middle = isRound ? ([0, 0] as TVec) : spreadOf(panels).middle;
	const [cos, sin] = [Math.cos(degToRad(screen.turn)), Math.sin(degToRad(screen.turn))];
	const highest = ((panels.length - 1) * screen.climb) / 2;
	const placed = ([x, z]: TVec): TVec => {
		const [dx, dz] = [(x - middle[0]) * by, (z - middle[1]) * by];

		return [dx * cos - dz * sin, dx * sin + dz * cos];
	};

	return panels.map(({ from, to, lift, length }) => ({
		from: placed(from),
		to: placed(to),
		lift: (lift - highest) * screen.height,
		length: length * by,
	}));
};
