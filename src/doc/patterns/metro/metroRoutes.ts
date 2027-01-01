import { mod, type TVec } from "#/lib/math";

import { stepTowards } from "../shared/lattice";

import type { IMetroGrid } from "./metroGrid";
import { makeHeap } from "./metroHeap";
import type { IHub } from "./metroHubs";
import { type ILinePlan, leavingOnce } from "./metroLines";
import type { IMetroOptions } from "./metroSchema";

/** The way each line of a Metro takes from stop to stop: the cheapest there is, in whole numbers. */

export interface IMetroRoute {
	plan: ILinePlan;
	/** One step of the lattice from each place to the next; a loop ends where it began. */
	places: TVec[];
}

/** The most places looked at for all lines together. */
export const MOST_WORK = 700_000;

/** The most one search may take of it, or a line with no way to go would leave none for the rest. */
const MOST_OF_ONE = MOST_WORK / 10;

/** How much of it is kept for the lines still to come, shared out evenly, as a ring takes many searches. */
const KEPT_SHARE = 0.6;

/** What things cost, where a step along a row is 10. */
const COSTS = {
	turn: 8,
	straightness: 40,
	outside: 60,
	edge: 14,
	parting: 34,
	crossing: 5,
	nearHub: 30,
	/** Going through a hub of others without running along with them. */
	pastHub: 60,
	pastEnd: 150,
	/** For each step a run is shorter than it had better be. */
	shortRun: 14,
	besideLoop: 12,
};

/** How much longer a way may be than the shortest there is, or the line looks lost. */
const MOST_DETOUR = { share: 1.35, steps: 3 };

/** Some hubs in a row without the last or the first of them, then those without two, down to one. */
const fewerOf = (hubs: number[]) =>
	Array.from({ length: hubs.length - 1 }, (_, i) => hubs.length - 1 - i).flatMap((many) =>
		Array.from({ length: hubs.length - many + 1 }, (_, from) => hubs.slice(from, from + many)),
	);

/** How many steps a line goes on before it may turn again, and how many it had better. */
const LEAST_RUN = 3;

const GOOD_RUN = 6;

export const metroRoutesOf = (
	options: IMetroOptions,
	grid: IMetroGrid,
	hubs: IHub[],
	plans: ILinePlan[],
	work = { steps: 0 },
): IMetroRoute[] => {
	const { metro } = options;
	const { lattice, columns, rows } = grid;
	const { steps } = lattice;
	const ways = steps.length;
	const half = ways / 2;
	const many = columns * rows;
	const runs = GOOD_RUN + 1;
	/** How many lines run on each track, which is a place and one of half the ways from it. */
	const lines = new Uint8Array(many * half);
	const used = new Uint8Array(many);
	const hubAt = new Int8Array(many).fill(-1);
	const isNearHub = new Uint8Array(many);
	const isThere = (c: number, r: number) => c >= 0 && r >= 0 && c < columns && r < rows;
	hubs.forEach(({ place }, i) => {
		hubAt[grid.indexOf(place)] = i;

		for (const [x, y] of steps) {
			const [c, r] = [place[0] + x, place[1] + y];

			if (isThere(c, r)) {
				isNearHub[r * columns + c] = 1;
			}
		}
	});
	/** Where earlier lines end, which later ones keep clear of. */
	const isEndOfLine = new Uint8Array(many);
	const isOnLoop = new Uint8Array(many * half);
	const ground = new Uint8Array(many);

	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < columns; c++) {
			ground[r * columns + c] = grid.isInside(c, r, 1)
				? 0
				: grid.isInside(c, r)
					? COSTS.edge
					: COSTS.outside;
		}
	}

	const stepCosts = steps.map(([x, y]) => (ways === 8 && x !== 0 && y !== 0 ? 14 : 10));
	const sharedCosts = stepCosts.map((cost) =>
		Math.ceil((cost * (100 - Math.round(metro.togetherness * 60))) / 100),
	);
	// On a square lattice every turn is a whole corner, and a few of those are a staircase.
	const turnCost =
		(COSTS.turn + Math.round(metro.straightness * COSTS.straightness)) * (ways === 4 ? 2 : 1);

	const trackOf = (from: number, to: number, way: number) =>
		(way < half ? from : to) * half + (way % half);
	/** From a place, where the tracks begin that lie right beside the one that goes each way. */
	const beside = steps.map(([x, y], way): TVec[] => {
		if (ways === 8 && x !== 0 && y !== 0) {
			return [
				[x, 0],
				[0, y],
				[-x, 0],
				[0, -y],
			];
		}

		return ways === 6
			? [1, 2, 4, 5].map((by) => steps[mod(way + by, 6)])
			: [
					[y, x],
					[-y, -x],
				];
	});
	/** Whether another track lies right beside this one, where a bundle has no room. */
	const isCrowded = (c: number, r: number, way: number) => {
		const [x, y] = steps[way];

		return beside[way].some(([dx, dy]) => {
			const [fc, fr] = [c + dx, r + dy];
			const [tc, tr] = [fc + x, fr + y];

			return (
				isThere(fc, fr) &&
				isThere(tc, tr) &&
				lines[trackOf(fr * columns + fc, tr * columns + tc, way)] > 0
			);
		});
	};
	/** Whether a line joins others or leaves them here, which is best done where there's a hub. */
	const isParting = (at: number, way: number, isShared: boolean) => {
		const [c, r] = [(at % columns) - steps[way][0], Math.floor(at / columns) - steps[way][1]];

		return (
			hubAt[at] === -1 && isThere(c, r) && lines[trackOf(r * columns + c, at, way)] > 0 !== isShared
		);
	};
	/** What each step costs whatever came before it, by its place and way, or -1 where there's none. */
	const stepCostsFor = (own: number[], isOwn: boolean) => {
		const costs = new Int32Array(many * ways).fill(-1);

		for (let at = 0; at < many; at++) {
			const [c, r] = [at % columns, Math.floor(at / columns)];

			for (let way = 0; way < ways; way++) {
				const [tc, tr] = [c + steps[way][0], r + steps[way][1]];

				if (!isThere(tc, tr)) {
					continue;
				}

				const to = tr * columns + tc;
				const track = trackOf(at, to, way);
				const isShared = lines[track] > 0;
				const isOthers = hubAt[to] !== -1 && !own.includes(hubAt[to]);

				if (
					lines[track] >= metro.mostTogether ||
					(isOwn && isOthers) ||
					(!isShared && isCrowded(c, r, way))
				) {
					continue;
				}

				costs[at * ways + way] =
					(isShared ? sharedCosts[way] : stepCosts[way]) +
					isOnLoop[track] * COSTS.besideLoop +
					(isOthers && !isShared ? COSTS.pastHub : 0) +
					ground[to] +
					isEndOfLine[to] * COSTS.pastEnd +
					(!isShared && used[to] > 0 && hubAt[to] === -1 ? COSTS.crossing : 0);
			}
		}

		return costs;
	};
	/** The least it costs from every place to one of them, turns left out, or -1 where there's no way. */
	const leastTo = (goal: number, costs: Int32Array) => {
		const least = new Int32Array(many).fill(-1);
		const isDone = new Uint8Array(many);
		const heap = makeHeap();
		least[goal] = 0;
		heap.put(0, goal);

		for (let taken = heap.take(); taken !== null; taken = heap.take()) {
			const { cost, state: to } = taken;

			if (isDone[to] === 1) {
				continue;
			}

			isDone[to] = 1;
			const [c, r] = [to % columns, Math.floor(to / columns)];

			for (let way = 0; way < ways; way++) {
				const [fc, fr] = [c - steps[way][0], r - steps[way][1]];
				const from = fr * columns + fc;

				if (!isThere(fc, fr) || costs[from * ways + way] === -1) {
					continue;
				}

				const total = cost + costs[from * ways + way];

				if (least[from] === -1 || total < least[from]) {
					least[from] = total;
					heap.put(total, from);
				}
			}
		}

		return least;
	};

	/** What was worked out since the last line was laid, which several searches ask for. */
	const known = new Map<string, Int32Array>();
	const knownFor = (key: string, make: () => Int32Array) => {
		const made = known.get(key) ?? make();

		if (!known.has(key)) {
			known.set(key, made);
			work.steps = Math.min(work.steps + (many >> 2), MOST_WORK);
		}

		return made;
	};
	// Kept from one search to the next, since making them anew takes longer than most searches.
	let [cost, from, seen] = [new Int32Array(0), new Int32Array(0), new Int32Array(0)];
	let searches = 0;
	/** Where the line in hand has had all the work it may, over all its searches. */
	let lineStopsAt = MOST_WORK;

	const search = (
		stops: TVec[],
		{ hubs: own, isLoop, isOwn, endsInside }: ILinePlan,
		turned = 0,
	): TVec[] | null => {
		if (work.steps >= lineStopsAt) {
			return null;
		}

		const stopsAt = Math.min(work.steps + MOST_OF_ONE, lineStopsAt);

		const legs = stops.length - 1;
		const mine = [...own].sort((a, b) => a - b).join(" ");
		const costs = knownFor(`${isOwn} ${mine}`, () => stepCostsFor(own, isOwn));
		const toStop = stops.slice(1).map((stop) => {
			const at = grid.indexOf(stop);

			return knownFor(`${isOwn} ${mine} to ${at}`, () => leastTo(at, costs));
		});
		const left = stops.map(() => 0);

		for (let i = legs - 1; i >= 0; i--) {
			const least = toStop[i][grid.indexOf(stops[i])];

			if (least === -1) {
				return null;
			}

			left[i] = left[i + 1] + least;
		}

		const size = legs * many * ways * runs;

		if (cost.length < size) {
			[cost, from, seen] = [new Int32Array(size), new Int32Array(size), new Int32Array(size)];
		}

		// A state is new to this search until it's marked with its number, and done one past that.
		const isNew = searches * 2 + 1;
		const isDone = isNew + 1;
		searches++;
		const heap = makeHeap();
		const begin = grid.indexOf(stops[0]);
		const goal = stops.map((stop) => grid.indexOf(stop));
		let starts = steps.map((_, way) => way);

		if (isLoop) {
			const [before, after] = [stops[legs - 1], stops[1]].map((stop) => grid.unitsOf(...stop));
			starts = [
				mod(stepTowards(lattice, [after[0] - before[0], after[1] - before[1]]) + turned, ways),
			];
		}

		for (const way of starts) {
			// A line that begins here goes on straight for a while first, or its end would be a hook.
			const state = (begin * ways + way) * runs + (endsInside[0] && !isLoop ? 0 : GOOD_RUN);
			cost[state] = 0;
			from[state] = -1;
			seen[state] = isNew;
			heap.put(left[0], state);
		}

		let best: { total: number; places: TVec[] } | null = null;

		for (let taken = heap.take(); taken !== null; taken = heap.take()) {
			const { cost: atLeast, state } = taken;

			// Nothing still to be looked at can be cheaper than this.
			if (best && atLeast >= best.total) {
				return best.places;
			}

			if (seen[state] === isDone) {
				continue;
			}

			if (work.steps >= stopsAt) {
				return best?.places ?? null;
			}

			work.steps++;
			seen[state] = isDone;
			const run = state % runs;
			const way = Math.floor(state / runs) % ways;
			const at = Math.floor(state / (runs * ways)) % many;
			const leg = Math.floor(state / (runs * ways * many));
			const [c, r] = [at % columns, Math.floor(at / columns)];

			for (const by of run >= LEAST_RUN ? [0, 1, -1] : [0]) {
				const next = mod(way + by, ways);
				const step = costs[at * ways + next];

				if (step === -1) {
					continue;
				}

				const [tc, tr] = [c + steps[next][0], r + steps[next][1]];
				const to = tr * columns + tc;
				const isShared = lines[trackOf(at, to, next)] > 0;
				const isAtStop = to === goal[leg + 1];
				const isEnd = isAtStop && leg === legs - 1;

				// A loop comes back the way it set out, so its last bend is as round as the rest.
				if (isEnd && isLoop && next !== starts[0]) {
					continue;
				}

				if (isEnd && !isLoop && endsInside[1] && (by === 0 ? run + 1 : 1) < LEAST_RUN) {
					continue;
				}

				const total =
					cost[state] +
					step +
					(by === 0 ? 0 : turnCost + (GOOD_RUN - run) * COSTS.shortRun + ground[at] * 2) +
					(isParting(at, way, isShared) ? COSTS.parting * (1 + isNearHub[at]) : 0) +
					(isNearHub[to] === 1 && !isAtStop && at !== goal[leg] ? COSTS.nearHub : 0);

				if (isEnd) {
					if (best && total >= best.total) {
						continue;
					}

					const places: TVec[] = [[tc, tr]];

					for (let back = state; back !== -1; back = from[back]) {
						const spot = Math.floor(back / (runs * ways)) % many;
						places.push([spot % columns, Math.floor(spot / columns)]);
					}

					const isOnce =
						new Set(places.slice(isLoop ? 1 : 0).map(grid.indexOf)).size ===
						places.length - (isLoop ? 1 : 0);

					if (isOnce) {
						best = { total, places: places.reverse() };
					}

					continue;
				}

				const onLeg = isAtStop ? leg + 1 : leg;
				const then =
					((onLeg * many + to) * ways + next) * runs + (by === 0 ? Math.min(run + 1, GOOD_RUN) : 1);

				const least = toStop[onLeg][to];

				if (least !== -1 && (seen[then] < isNew || (seen[then] === isNew && total < cost[then]))) {
					seen[then] = isNew;
					cost[then] = total;
					from[then] = state;
					heap.put(total + least + left[onLeg + 1], then);
				}
			}
		}

		return best?.places ?? null;
	};

	const wayBetween = (a: TVec, b: TVec) =>
		steps.findIndex(([x, y]) => x === b[0] - a[0] && y === b[1] - a[1]);
	const tracksOf = (places: TVec[]) =>
		places
			.slice(1)
			.map((place, i) =>
				trackOf(grid.indexOf(places[i]), grid.indexOf(place), wayBetween(places[i], place)),
			);
	const routes: IMetroRoute[] = [];

	/** The same way, but staying with a line it would leave and join again. */
	const stayingWith = (places: TVec[], { stops, endsInside }: ILinePlan, other: TVec[]): TVec[] => {
		const theirs = tracksOf(other);
		const own = tracksOf(places);
		const isShared = own.map((track) => theirs.includes(track));
		const [first, last] = [isShared.indexOf(true), isShared.lastIndexOf(true)];

		if (first === -1 || isShared.slice(first, last).every(Boolean)) {
			return places;
		}

		const at = other.map(grid.indexOf);
		const [from, to] = [places[first], places[last + 1]].map((place) =>
			at.indexOf(grid.indexOf(place)),
		);
		const between = from < to ? other.slice(from, to + 1) : other.slice(to, from + 1).reverse();
		const made = [...places.slice(0, first), ...between, ...places.slice(last + 2)];
		const spots = made.map(grid.indexOf);
		const gone = made.slice(1).map((place, i) => wayBetween(made[i], place));
		const turns = gone.flatMap((way, i) => (i > 0 && way !== gone[i - 1] ? [i] : []));
		const isHooked =
			(endsInside[0] && turns[0] < LEAST_RUN) ||
			(endsInside[1] && gone.length - turns[turns.length - 1] < LEAST_RUN);
		const isSound =
			!isHooked &&
			new Set(spots).size === spots.length &&
			stops.every((stop) => spots.includes(grid.indexOf(stop))) &&
			turns.every((turn, i) => {
				const by = mod(gone[turn] - gone[turn - 1], ways);

				return (by === 1 || by === ways - 1) && (i === 0 || turn - turns[i - 1] >= LEAST_RUN);
			}) &&
			tracksOf(made).every((track) => lines[track] < metro.mostTogether);

		return isSound ? made : places;
	};

	/** Whether a line may end here: with no other line on it or right beside it. */
	const isOpen = ([c, r]: TVec) =>
		used[r * columns + c] === 0 &&
		steps.every(([x, y]) => !isThere(c + x, r + y) || used[(r + y) * columns + c + x] === 0);

	/** The plan with its ends out of the picture where other lines are in the way of them. */
	const withOpenEnds = (plan: ILinePlan, isAllOut = false): ILinePlan => {
		if (plan.isLoop || plan.isOwn) {
			return plan;
		}

		const stops = [...plan.stops];
		const endsInside: [boolean, boolean] = [...plan.endsInside];

		for (const side of [0, 1]) {
			const [end, before] = side === 0 ? [0, 1] : [stops.length - 1, stops.length - 2];

			if (!endsInside[side] || (!isAllOut && isOpen(stops[end]))) {
				continue;
			}

			const [from, to] = [grid.unitsOf(...stops[before]), grid.unitsOf(...stops[end])];
			let out = stops[end];

			for (let by = 2; by < columns + rows && grid.isInside(...out); by++) {
				out = grid.placeOfUnits([
					from[0] + Math.round(((to[0] - from[0]) * by) / 2),
					from[1] + Math.round(((to[1] - from[1]) * by) / 2),
				]);
			}

			stops[end] = out;
			endsInside[side] = false;
		}

		return { ...plan, stops, endsInside };
	};

	for (const [i, planned] of plans.entries()) {
		const toCome = (plans.length - 1 - i) / plans.length;
		lineStopsAt = MOST_WORK * (1 - toCome * KEPT_SHARE);
		const plan = withOpenEnds(planned);
		const whole = plan.isLoop ? [...plan.stops, plan.stops[0]] : plan.stops;

		if (whole.length < 2) {
			continue;
		}

		/** Whether a way is hardly longer than it has to be, between any two stops. */
		const isDirect = (places: TVec[] | null, stops: TVec[]): places is TVec[] => {
			if (!places) {
				return false;
			}

			let gone = 0;

			return stops.slice(1).every((stop, i) => {
				const at = places.findIndex((place, k) => k > gone && grid.stepsBetween(place, stop) === 0);
				const isNear =
					at - gone <= grid.stepsBetween(stops[i], stop) * MOST_DETOUR.share + MOST_DETOUR.steps;
				gone = at;

				return isNear;
			});
		};
		const bendsOf = (places: TVec[]) =>
			places.slice(2).filter((place, i) => {
				const [before, at] = [places[i], places[i + 1]];

				return wayBetween(before, at) !== wayBetween(at, place);
			}).length;
		// Which way a loop sets out is a guess, so the roundest of those beside it is taken.
		const { course } = plan;
		const isOpenWay =
			course && tracksOf(course).every((track) => lines[track] < metro.mostTogether);
		let found = isOpenWay
			? course
			: (plan.isLoop ? [0, 1, -1] : [0])
					.map((turned) => search(whole, plan, turned))
					.reduce(
						(best, one) => (one && (!best || bendsOf(one) < bendsOf(best)) ? one : best),
						null,
					);
		let kept = plan;

		if (!plan.isOwn && !isDirect(found, whole)) {
			if (plan.isLoop) {
				// Without one of its hubs there may be a ring where there's none through them all.
				for (let out = 0; !found && out < plan.hubs.length && plan.hubs.length > 3; out++) {
					const stops = plan.stops.filter((_, i) => i !== out);
					found = search([...stops, stops[0]], plan);
					kept = found ? { ...plan, stops, hubs: plan.hubs.filter((_, i) => i !== out) } : plan;
				}
			} else {
				found = null;
			}

			// With less to go through there may be a way, and a shorter one.
			for (const left of plan.isLoop ? [] : fewerOf(plan.hubs)) {
				const others = plan.hubs.filter((one) => !left.includes(one)).map((one) => hubs[one].place);
				const stops = plan.stops.filter((stop) => !others.includes(stop));
				const way = stops.length > 1 ? search(stops, { ...plan, hubs: left }) : null;

				if (isDirect(way, stops)) {
					found = way;
					kept = { ...plan, stops, hubs: left };
					break;
				}
			}

			// Where its ends are in the way of it, they go off the picture.
			if (!found && !plan.isLoop) {
				kept = withOpenEnds(plan, true);
				found = search(kept.stops, kept);
			}
		}

		if (!found) {
			continue;
		}

		for (const other of plan.isLoop || plan.isOwn ? [] : routes) {
			if (!other.plan.isLoop) {
				found = stayingWith(found, kept, other.places);
			}
		}

		found = kept.isLoop ? found : leavingOnce(found, kept, grid);

		for (const track of plan.isLoop ? tracksOf(found) : []) {
			isOnLoop[track] = 1;
		}

		for (const place of kept.isLoop ? [] : [found[0], found[found.length - 1]]) {
			isEndOfLine[grid.indexOf(place)] = Number(grid.isInside(...place));
		}

		for (const place of found) {
			const at = grid.indexOf(place);
			used[at] = Math.min(used[at] + 1, 255);
		}

		for (const track of tracksOf(found)) {
			lines[track]++;
		}

		known.clear();
		routes.push({ plan: kept, places: found });
	}

	return routes;
};
