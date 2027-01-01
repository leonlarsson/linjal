import { mod, seededRandom, type TVec } from "#/lib/math";

import { type IMetroGrid, UNIT } from "./metroGrid";
import { type IHub, ringCourseOf } from "./metroHubs";
import type { IMetroOptions } from "./metroSchema";
import { styleOfMetro } from "./metroStyles";

/** Which hubs each line of a Metro goes through, and where it starts and ends. */

export interface ILinePlan {
	id: string;
	/** The places it goes by, in order: an end, its hubs, an end. A loop's are its hubs alone. */
	stops: TVec[];
	hubs: number[];
	isLoop: boolean;
	isOwn: boolean;
	endsInside: [boolean, boolean];
	/** The way it takes, where that's known beforehand. */
	course?: TVec[];
}

/** The fewest places from where a line ends to a hub or another line's end. */
const LEAST_END = 4;

/** A line's places up to the first past the edge, where it leaves, or it may run on along the edge. */
export const leavingOnce = (
	places: TVec[],
	{ endsInside }: Pick<ILinePlan, "endsInside">,
	grid: IMetroGrid,
): TVec[] => {
	const inside = places.map((place) => grid.isInside(...place));
	const [first, last] = [inside.indexOf(true), inside.lastIndexOf(true)];

	if (first === -1) {
		return places;
	}

	return places.slice(
		endsInside[0] ? 0 : Math.max(first - 1, 0),
		endsInside[1] ? places.length : last + 2,
	);
};

/** Half a turn of ways a line can lie, in whole numbers, each as long as the next within a little. */
const WAYS: TVec[] = [
	[8, 0],
	[8, 2],
	[7, 4],
	[6, 6],
	[4, 7],
	[2, 8],
	[0, 8],
	[-2, 8],
	[-4, 7],
	[-6, 6],
	[-7, 4],
	[-8, 2],
];

const wayAt = (by: number): TVec => {
	const [x, y] = WAYS[mod(by, WAYS.length)];

	return mod(by, WAYS.length * 2) < WAYS.length ? [x, y] : [-x + 0, -y + 0];
};

const dotOf = ([ax, ay]: TVec, [bx, by]: TVec) => ax * bx + ay * by;

const crossOf = ([ax, ay]: TVec, [bx, by]: TVec) => ax * by - ay * bx;

const between = ([ax, ay]: TVec, [bx, by]: TVec): TVec => [bx - ax, by - ay];

/** The hubs in the order they come, going round their middle. */
const roundTheMiddle = (chosen: number[], spots: TVec[]) => {
	const many = chosen.length;
	const middle = chosen.reduce<TVec>(([x, y], i) => [x + spots[i][0], y + spots[i][1]], [0, 0]);
	const from = (i: number): TVec => [
		spots[i][0] * many - middle[0],
		spots[i][1] * many - middle[1],
	];
	const isLower = ([x, y]: TVec) => y < 0 || (y === 0 && x < 0);

	return [...chosen].sort((a, b) => {
		const [one, other] = [from(a), from(b)];

		return Number(isLower(one)) - Number(isLower(other)) || -crossOf(one, other) || a - b;
	});
};

export const linePlansOf = (
	options: IMetroOptions,
	grid: IMetroGrid,
	hubs: IHub[],
): ILinePlan[] => {
	const { metro, seed, box } = options;
	const look = styleOfMetro(options.variant);
	const isWide = box.maxX - box.minX >= box.maxY - box.minY;
	const spots = hubs.map(({ place }) => grid.unitsOf(...place));
	const served = hubs.map(() => 0);
	const ends: TVec[] = [];
	const course = ringCourseOf(options, grid, hubs);

	/** Where a line that goes on from a place some way ends: past the edge, or a part of the way there. */
	const endFrom = (hub: number, way: TVec, inside: number | null) => {
		const placeOn = (by: number) =>
			grid.placeOfUnits([
				spots[hub][0] + (way[0] * by * UNIT) / 8,
				spots[hub][1] + (way[1] * by * UNIT) / 8,
			]);
		let far = 1;

		while (far < grid.columns + grid.rows && grid.isInside(...placeOn(far))) {
			far++;
		}

		if (inside !== null) {
			for (let by = Math.floor(far * (0.5 + inside * 0.35)); by >= LEAST_END; by--) {
				const place = placeOn(by);
				const isFree =
					grid.isInside(...place, 1) &&
					[...hubs.map((one) => one.place), ...ends].every(
						(other) => grid.stepsBetween(place, other) >= LEAST_END,
					);

				if (isFree) {
					ends.push(place);

					return { place, isInside: true };
				}
			}
		}

		return { place: placeOn(far + 1), isInside: false };
	};

	const withEnds = (
		chosen: number[],
		[first, last]: [TVec, TVec],
		[start, end]: [number | null, number | null],
	): Pick<ILinePlan, "stops" | "endsInside"> => {
		const from = endFrom(chosen[0], first, start);
		const to = endFrom(chosen[chosen.length - 1], last, end);
		const all = [from.place, ...chosen.map((i) => hubs[i].place), to.place];

		return {
			stops: all.filter((place, i) => i === 0 || grid.stepsBetween(place, all[i - 1]) > 0),
			endsInside: [from.isInside, to.isInside],
		};
	};

	const goesOn = (stops: TVec[]) => {
		const all = stops.map((stop) => grid.unitsOf(...stop));
		const whole = between(all[0], all[all.length - 1]);

		return all.every((at, i) => i === 0 || dotOf(between(all[i - 1], at), whole) > 0);
	};

	const plans: ILinePlan[] = metro.lines.flatMap(({ id, hubIds, isLoop }) => {
		const chosen = hubIds
			.map((name) => hubs.findIndex(({ ids }) => ids.includes(name)))
			.filter((i, at, all) => i !== -1 && all.indexOf(i) === at);

		if (chosen.length < 2) {
			return [];
		}

		for (const i of chosen) {
			served[i]++;
		}

		return [
			{
				id,
				hubs: chosen,
				stops: chosen.map((i) => hubs[i].place),
				isLoop: isLoop && chosen.length > 2,
				isOwn: true,
				endsInside: [true, true] as [boolean, boolean],
			},
		];
	});

	/** The hubs in the order they come along the picture, and how many lines go from each to the next. */
	const inRow = hubs
		.map((_, i) => i)
		.sort((a, b) => spots[a][isWide ? 0 : 1] - spots[b][isWide ? 0 : 1] || a - b);
	const onTrunk = inRow.slice(1).map(() => 0);

	/** Hubs next to each other for a line along the trunk, where there's room for one more. */
	const alongTrunk = (most: number) => {
		for (let many = Math.min(most, inRow.length); many > 1; many--) {
			const [best] = Array.from({ length: inRow.length - many + 1 }, (_, from) => ({
				from,
				load: Math.max(...onTrunk.slice(from, from + many - 1)),
				sum: inRow.slice(from, from + many).reduce((sum, i) => sum + served[i], 0),
			}))
				.filter(({ load }) => load < metro.mostTogether)
				.sort((a, b) => a.sum - b.sum || a.from - b.from);

			if (best) {
				for (let i = best.from; i < best.from + many - 1; i++) {
					onTrunk[i]++;
				}

				return inRow.slice(best.from, best.from + many);
			}
		}

		return null;
	};

	const dealt = Array.from({ length: options.count }, (_, index) => {
		const random = seededRandom(seed * 97 + index * 31 + 11);
		const [tilt, more, leftBend, rightBend, startsIn, endsIn, startAt, endAt] = Array.from(
			{ length: 8 },
			random,
		);
		const isLoop = index < (look.loops ?? 0) + metro.loopCount;
		const ring = hubs.map((_hub, i) => i).filter((i) => i > 0 || hubs.length < 4);

		if (isLoop && ring.length > 2) {
			// The next loop inside takes fewer, or they'd all be one.
			const chosen = roundTheMiddle(ring.slice(0, Math.max(ring.length - index, 3)), spots);

			for (const i of chosen) {
				served[i]++;
			}

			return { chosen, isLoop: true as const };
		}

		const base = Math.floor(seededRandom(seed * 43 + 3)() * WAYS.length);
		const most = look.through[0] + Math.floor(more * (look.through[1] - look.through[0] + 1));
		// Every fourth line goes across the trunk, which leaves no side of the picture empty.
		const trunk =
			look.isAlong && index % 4 !== 3 ? alongTrunk(index < 2 ? hubs.length : most) : null;
		const lies = look.isAlong
			? (isWide === (trunk !== null) ? 0 : 6) + Math.round(tilt * 2 - 1) * (trunk ? 0 : 2)
			: base + index * 5 + Math.floor(tilt * 2);
		const way = wayAt(lies);
		const few = Math.min(...served);
		// The one fewest lines go by comes first, so each has its two before any has many.
		const first = served.indexOf(few);
		const chosen = trunk ?? [first];

		for (let k = 1; !look.isAlong && k < most; k++) {
			let best: { at: number; score: number } | null = null;

			for (let i = 0; i < hubs.length; i++) {
				if (chosen.includes(i)) {
					continue;
				}

				const fits = chosen.every((one) => {
					const to = between(spots[one], spots[i]);

					return Math.abs(crossOf(way, to)) * 10 < Math.abs(dotOf(way, to)) * 8;
				});
				const to = between(spots[first], spots[i]);
				const score = Math.abs(dotOf(way, to)) + Math.abs(crossOf(way, to)) + served[i] * 24 * UNIT;

				if (fits && (!best || score < best.score)) {
					best = { at: i, score };
				}
			}

			if (best) {
				chosen.push(best.at);
			}
		}

		for (const i of chosen) {
			served[i]++;
		}

		const bends = (by: number) => Math.round((by * 2 - 1) * (trunk ? 4 : 2));
		const startBend = bends(leftBend);
		// Lines that lie along each other go off to the same side at both ends, or all would cross.
		const endBend = trunk ? -startBend : bends(rightBend);

		return {
			chosen,
			isLoop: false as const,
			way,
			out: [wayAt(lies + WAYS.length + startBend), wayAt(lies + endBend)] as [TVec, TVec],
			inside: [
				startsIn < metro.endsInside ? startAt : null,
				endsIn < metro.endsInside ? endAt : null,
			] as [number | null, number | null],
		};
	});

	// A hub with too few lines takes those that come nearest, whatever they were to go through.
	hubs.forEach((_, i) => {
		while (served[i] < Math.min(options.count, 2)) {
			const nearest = dealt
				.flatMap((line, at) =>
					line.isLoop || line.chosen.includes(i)
						? []
						: [
								{
									line,
									at,
									off: Math.min(
										...line.chosen.map((one) =>
											Math.abs(crossOf(line.way, between(spots[one], spots[i]))),
										),
									),
								},
							],
				)
				.sort((a, b) => a.off - b.off || a.at - b.at)[0];

			if (!nearest) {
				break;
			}

			nearest.line.chosen.push(i);
			served[i]++;
		}
	});

	dealt.forEach((line, index) => {
		const id = `l${index + 1}`;

		if (line.isLoop) {
			plans.push({
				id,
				hubs: line.chosen,
				stops: line.chosen.map((i) => hubs[i].place),
				isLoop: true,
				isOwn: false,
				endsInside: [false, false],
				...(index === 0 && course && { course }),
			});

			return;
		}

		const { way, out, inside } = line;
		const chosen = [...line.chosen].sort(
			(a, b) => dotOf(way, spots[a]) - dotOf(way, spots[b]) || a - b,
		);
		const before = ends.length;
		let ended = withEnds(chosen, out, inside);

		if (!goesOn(ended.stops)) {
			ends.length = before;
			ended = withEnds(chosen, [[-way[0] + 0, -way[1] + 0], way], inside);
		}

		plans.push({ id, hubs: chosen, isLoop: false, isOwn: false, ...ended });
	});

	return plans;
};
