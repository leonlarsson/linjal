import { clamp, TAU, type TVec } from "#/lib/math";

import { type IPlot, type ITrack, ownRandom } from "./patternCityPlan";

/**
 * What moves in an Isometric city: cars on its streets and boats on its lakes, each where it is at
 * a moment of the flow, which comes back to where it was at every whole turn.
 *
 * Cars go by lights. At each crossing the two streets take turns, and in its turn a car goes from
 * its place before that crossing to the same place before the next one. So cars on two streets
 * are never in one crossing at once, and none runs into the one ahead of it, however the streets
 * lie. A street's cars are dealt over a few places that come round again, so after as many turns
 * of the lights as there are places, every car stands where another just like it stood. Where a
 * street ends at a park, they turn round.
 */

/** How often the lights change in one turn of the flow, and how many cars wait at one at most. */
const LIGHTS = 3;
const MOST_WAITING = 3;
/** How much of a light's round a car takes to go on to the next, and how much later the one behind sets off. */
const DRIVE = 0.41;
const BEHIND = 0.03;
/** How far apart cars wait and how far from the crossing the first one does, in plots. */
const APART = 0.52;
const STOP = 0.32;
/** How long, wide and high what drives is, in plots, and where its cabin starts and ends. */
export const BODIES = {
	cars: { length: 0.36, width: 0.17, height: 0.1, cabin: { from: -0.32, to: 0.18, height: 0.17 } },
	buses: { length: 0.5, width: 0.18, height: 0.12, cabin: { from: -0.48, to: 0.47, height: 0.2 } },
} as const;

export type TBody = keyof typeof BODIES;

/** A stretch of a street between two crossings, and how wide those are. */
interface IStretch {
	index: number;
	from: number;
	to: number;
	before: number;
	after: number;
}

/** A street as far as cars can go on it without turning round. */
export interface IRoad {
	isAlongI: boolean;
	/** Which street it is, counted as its track is, and where it lies across. */
	index: number;
	near: number;
	wide: number;
	isAvenue: boolean;
	stretches: IStretch[];
	/** Whether it ends there, at a park or a lake, and doesn't just leave the picture. */
	endsBefore: boolean;
	endsAfter: boolean;
}

/** Streets with room for cars: `isStreet` says whether a stretch is one, or is part of a park. */
export const roadsOf = (
	alongI: ITrack[],
	alongJ: ITrack[],
	isStreet: (across: ITrack, down: ITrack) => boolean,
): IRoad[] => {
	const roads: IRoad[] = [];

	for (const isAlongI of [true, false]) {
		const [along, over] = isAlongI ? [alongI, alongJ] : [alongJ, alongI];

		for (const track of over) {
			const wide = track.to - track.from;

			if (!track.isStreet || wide < 0.45) {
				continue;
			}

			let road: IRoad | null = null;
			let hasGap = false;

			for (const [at, block] of along.entries()) {
				if (block.isStreet) {
					continue;
				}

				if (!(isAlongI ? isStreet(block, track) : isStreet(track, block))) {
					if (road) {
						road.endsAfter = true;
					}

					road = null;
					hasGap = true;
					continue;
				}

				if (!road) {
					road = {
						isAlongI,
						index: track.index,
						near: track.from,
						wide,
						isAvenue: track.isAvenue,
						stretches: [],
						endsBefore: hasGap,
						endsAfter: false,
					};
					roads.push(road);
				}

				const [before, after] = [along[at - 1], along[at + 1]];
				road.stretches.push({
					index: block.index,
					from: block.from,
					to: block.to,
					before: before ? before.to - before.from : 0,
					after: after ? after.to - after.from : 0,
				});
			}
		}
	}

	return roads;
};

const mod = (value: number, by: number) => ((value % by) + by) % by;

const eased = (t: number) => {
	const at = clamp(t, 0, 1);

	return at * at * (3 - 2 * at);
};

export interface ICar {
	i: number;
	j: number;
	/** Which way it heads, as a step along the plan of length 1. */
	heading: TVec;
	/** Its shade, from 0 to 1. */
	shade: number;
	/** Which sort of what goes by it is, as a number from 0 to 1. */
	deal: number;
}

/** What one is like wherever it is: its shade and its sort. */
type TLook = Pick<ICar, "shade" | "deal">;

/** When the lights of a crossing change, as a share of their round: near ones change nearly together. */
const lightAt = (seed: number, i: number, j: number) =>
	0.17 * Math.sin(i * 0.55 + seed * 1.7) + 0.17 * Math.sin(j * 0.55 + seed * 2.9);

interface ITraffic {
	seed: number;
	flow: number;
	/** How many of the places there are for a car have one, from 0 to 1. */
	share: number;
	blockSize: number;
}

/** A stretch gone along one way: on, or back. */
interface ILane {
	stretch: IStretch;
	goesOn: boolean;
}

/** Every car of a street at a moment of the flow. */
export const carsOn = (road: IRoad, { seed, flow, share, blockSize }: ITraffic): ICar[] => {
	const { stretches, isAlongI, endsAfter, endsBefore } = road;
	const cars: ICar[] = [];
	const [first, last] = [stretches[0].index, stretches[stretches.length - 1].index];
	const shortest = Math.max(Math.round(blockSize * 0.7), 2);
	const waiting = Math.min(MOST_WAITING, Math.floor((shortest - 0.55) / APART));
	/** Cars keep to the right: the lane that goes on is the nearer one along `i`, the farther along `j`. */
	const overAt = (goesOn: boolean) => road.near + road.wide * (goesOn === isAlongI ? 0.76 : 0.24);
	// The way there and the way back are one way round where they're joined at an end.
	const isJoined = endsAfter || endsBefore;
	const round = endsAfter && endsBefore ? 2 * stretches.length : 0;
	const stepOf = ({ stretch: { index }, goesOn }: ILane) =>
		goesOn ? index : endsAfter ? 2 * last + 1 - index : endsBefore ? 2 * first - 1 - index : -index;
	const lanes = stretches.flatMap((stretch): ILane[] => [
		{ stretch, goesOn: true },
		{ stretch, goesOn: false },
	]);
	const keyOf = (step: number, goesOn: boolean) =>
		`${round ? mod(step, round) : step}|${isJoined || goesOn}`;
	const byStep = new Map(lanes.map((lane) => [keyOf(stepOf(lane), lane.goesOn), lane]));
	/** How many cars on it's the same one again: all the places, or as many as a short way round allows. */
	const comesBackAfter = round % LIGHTS === 0 ? LIGHTS : 1;
	const passed = mod(flow, 1) * LIGHTS;
	/** When the lights let it out of a stretch, as a share of their round. */
	const letOutAt = ({ stretch, goesOn }: ILane) => {
		const crossing = goesOn ? stretch.index : stretch.index - 1;

		return isAlongI
			? lightAt(seed, crossing, road.index)
			: lightAt(seed, road.index, crossing) + 0.5;
	};
	/** Where one waits: so many cars from the crossing, and a little off in every other street. */
	const waitsAt = ({ stretch, goesOn }: ILane, place: number) => {
		const own = ownRandom(seed, stretch.index, road.index, goesOn ? 21 : 22)();
		const off = STOP + place * APART + own * 0.2;

		return goesOn ? stretch.to - off : stretch.from + off;
	};
	const put = (at: number, over: number, [along, across]: TVec, look: TLook) =>
		cars.push(
			isAlongI
				? { i: at, j: over, heading: [along, across], ...look }
				: { i: over, j: at, heading: [across, along], ...look },
		);
	/** One on its way from its place in the lane before to the one here, `gone` of the way there. */
	const drive = (before: ILane, here: ILane, place: number, gone: number, look: TLook) => {
		const [from, to] = [waitsAt(before, place), waitsAt(here, place)];
		const [start, end] = [overAt(before.goesOn), overAt(here.goesOn)];
		const out = before.goesOn ? 1 : -1;

		if (before.goesOn === here.goesOn) {
			put(from + (to - from) * gone, end, [out, 0], look);

			return;
		}

		// Round at the end of the street: on into the crossing, half a circle, and back.
		const radius = Math.abs(end - start) / 2;
		const { stretch } = here;
		const [edge, crossing] = before.goesOn
			? [stretch.to, stretch.after]
			: [stretch.from, stretch.before];
		const middle = edge + out * Math.max(crossing / 2 - radius, 0.05);
		const [there, back] = [Math.abs(middle - from), Math.abs(middle - to)];
		const arc = Math.PI * radius;
		const at = gone * (there + arc + back);

		if (at < there) {
			put(from + out * at, start, [out, 0], look);
		} else if (at > there + arc) {
			put(middle - out * (at - there - arc), end, [-out, 0], look);
		} else {
			const angle = (at - there) / radius;
			const side = Math.sign(end - start);
			put(
				middle + out * Math.sin(angle) * radius,
				(start + end) / 2 - side * Math.cos(angle) * radius,
				[out * Math.cos(angle), side * Math.sin(angle)],
				look,
			);
		}
	};

	for (const here of lanes) {
		const step = stepOf(here);
		const before = byStep.get(keyOf(step - 1, here.goesOn));
		const leaves = letOutAt(here);
		const came = before ? letOutAt(before) : leaves;
		// Those that have come through the lights before this stretch and not yet through those after it.
		const latest = Math.floor(passed - came + 1);

		for (let turn = Math.floor(passed - leaves) + 1; turn <= latest; turn++) {
			const since = passed - came + 1 - turn;
			const dealt = mod(step - turn, comesBackAfter);

			for (let place = 0; place < waiting; place++) {
				const random = ownRandom(
					seed,
					road.index * 8 + (isAlongI ? 0 : 1) + (isJoined || here.goesOn ? 0 : 2),
					(isJoined ? first * 97 : 0) + dealt * 8 + place,
					20,
				);
				const [isIn, shade, deal] = [random(), random(), random()];

				if (isIn >= share) {
					continue;
				}

				const drives = (since - place * BEHIND) / DRIVE;

				if (before) {
					drive(before, here, place, eased(drives), { shade, deal });
				} else if (drives >= 1) {
					put(waitsAt(here, place), overAt(here.goesOn), [here.goesOn ? 1 : -1, 0], {
						shade,
						deal,
					});
				}
			}
		}
	}

	return cars;
};

/** A boat's round on a lake: an oval in one block of it. */
export interface ISailing {
	i: number;
	j: number;
	wide: number;
	deep: number;
	start: number;
	goesRound: 1 | -1;
	/** How many of the boats there could be have to be there for this one to, from 0 to 1. */
	from: number;
	/** Which sort of boat it is, as a number from 0 to 1. */
	deal: number;
}

/** The boat there can be on a block of a lake, where it's wide enough for one. */
export const sailingOn = (block: IPlot, seed: number, a: number, b: number): ISailing | null => {
	const random = ownRandom(seed, a, b, 13);
	const [isIn, x, y, wide, deep, start, turn, deal] = Array.from({ length: 8 }, () => random());
	const [length, depth] = [block.i1 - block.i0, block.j1 - block.j0];

	if (Math.min(length, depth) < 1.9) {
		return null;
	}

	const reach = { i: length / 2 - 0.55, j: depth / 2 - 0.55 };
	const oval = { i: reach.i * (0.35 + wide * 0.4), j: reach.j * (0.35 + deep * 0.4) };

	return {
		i: (block.i0 + block.i1) / 2 + (x * 2 - 1) * (reach.i - oval.i),
		j: (block.j0 + block.j1) / 2 + (y * 2 - 1) * (reach.j - oval.j),
		wide: oval.i,
		deep: oval.j,
		start,
		goesRound: turn < 0.5 ? 1 : -1,
		from: isIn,
		deal,
	};
};

/** Where a boat is at a moment of the flow, and which way it heads. */
export const boatAt = ({ i, j, wide, deep, start, goesRound }: ISailing, flow: number) => {
	const angle = TAU * (start + goesRound * flow);
	const step: TVec = [-Math.sin(angle) * wide * goesRound, Math.cos(angle) * deep * goesRound];
	const long = Math.hypot(...step) || 1;

	return {
		i: i + Math.cos(angle) * wide,
		j: j + Math.sin(angle) * deep,
		heading: [step[0] / long, step[1] / long] as TVec,
	};
};
