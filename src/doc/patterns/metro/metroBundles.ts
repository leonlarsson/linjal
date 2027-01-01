import { clamp, mod, type TVec } from "#/lib/math";

import type { IMetroGrid } from "./metroGrid";
import type { IHub } from "./metroHubs";
import type { IMetroRoute } from "./metroRoutes";

/** Lines of a Metro that share a track, each in a slot of its own beside the others. */

export interface IBundledLine {
	route: IMetroRoute;
	/** For each step, how many slots it lies to the right of the track's middle, going its way. */
	slots: number[];
	/** For each step, how many lines lie on its track. */
	together: number[];
}

/** An interchange made where lines have to change sides or close up. */
export interface IMade {
	place: TVec;
	lines: number[];
}

interface IRunning {
	line: number;
	step: number;
	/** Whether the line goes the way the track is read: 1, or -1 when it comes back along it. */
	sense: 1 | -1;
}

interface ITrack {
	/** Its two places, from the one it's read from. */
	ends: [number, number];
	way: number;
	running: IRunning[];
}

/** The fewest places between interchanges: any nearer to one, lines change slots without their own. */
const LEAST_BETWEEN = 3;

/** The furthest a line lies from the middle of its track, in slots. */
const furthestOf = (tracks: ITrack[]) =>
	(Math.max(...tracks.map(({ running }) => running.length), 4) - 1) / 2;

export const bundlesOf = (
	routes: IMetroRoute[],
	hubs: IHub[],
	grid: IMetroGrid,
): { lines: IBundledLine[]; made: IMade[] } => {
	const { steps } = grid.lattice;
	const ways = steps.length;
	const half = ways / 2;
	const placesOf = routes.map(({ places }) => places.map(grid.indexOf));
	const waysOf = routes.map(({ places }) =>
		places
			.slice(1)
			.map(([c, r], i) =>
				steps.findIndex(([x, y]) => x === c - places[i][0] && y === r - places[i][1]),
			),
	);
	const byKey = new Map<number, ITrack>();
	/** The track of each step of each line. */
	const trackAt = waysOf.map((gone, line) =>
		gone.map((way, step) => {
			const [a, b] = [placesOf[line][step], placesOf[line][step + 1]];
			const isForward = way < half;
			const key = (isForward ? a : b) * half + (way % half);
			const track = byKey.get(key) ?? {
				ends: isForward ? ([a, b] as [number, number]) : ([b, a] as [number, number]),
				way: way % half,
				running: [],
			};
			byKey.set(key, track);
			track.running.push({ line, step, sense: isForward ? 1 : -1 });

			return track;
		}),
	);
	const tracks = [...byKey.values()];
	const furthest = furthestOf(tracks);
	// A dealt hub of one line isn't drawn, so nothing may change under it.
	const isHub = new Set(
		hubs
			.map(({ place, isPlaced }) => ({ at: grid.indexOf(place), isPlaced }))
			.filter(
				({ at, isPlaced }) =>
					isPlaced || placesOf.filter((places) => places.includes(at)).length > 1,
			)
			.map(({ at }) => at),
	);
	const marked = new Set(isHub);

	const placeOf = (at: number): TVec => [at % grid.columns, Math.floor(at / grid.columns)];
	const isNearMarked = (place: number) =>
		[...marked].some((one) => grid.stepsBetween(placeOf(one), placeOf(place)) < LEAST_BETWEEN);

	/** The next step of a line going on one way along it, or null where it ends. */
	const nextStep = (line: number, step: number, by: number) => {
		const next = step + by;

		if (next >= 0 && next < waysOf[line].length) {
			return next;
		}

		return routes[line].plan.isLoop ? mod(next, waysOf[line].length) : null;
	};

	/**
	 * Which of two lines on a track is on the left where they part, going one way from it.
	 * It counts for less past a marker, under which they may change sides.
	 */
	const partingOf = (track: ITrack, one: IRunning, other: IRunning, towards: 1 | -1) => {
		let [a, b] = [one.step, other.step];
		let heading = mod(track.way + (towards === 1 ? 0 : half), ways);
		let isPastMarker = false;
		const gone: number[] = [];

		for (let i = 0; i < waysOf[one.line].length; i++) {
			const isOnward = one.sense * towards === 1;
			const place = placesOf[one.line][isOnward ? a + 1 : a];
			gone.push(place);
			isPastMarker ||= marked.has(place);
			const [nextA, nextB] = [
				nextStep(one.line, a, one.sense * towards),
				nextStep(other.line, b, other.sense * towards),
			];

			if (nextA === null || nextB === null) {
				return { left: 0, isPastMarker, gone };
			}

			const wayOn = ({ line, sense }: IRunning, step: number) =>
				mod(waysOf[line][step] + (sense * towards === 1 ? 0 : half), ways);
			const [onA, onB] = [wayOn(one, nextA), wayOn(other, nextB)];

			if (onA !== onB) {
				const turnTo = (way: number) => mod(way - heading + half, ways) - half;

				// Seen coming back along the track, left is right.
				return { left: Math.sign(turnTo(onB) - turnTo(onA)) * towards, isPastMarker, gone };
			}

			[a, b, heading] = [nextA, nextB, onA];
		}

		return { left: 0, isPastMarker, gone };
	};

	/** Where two lines that have to change sides do so: the middle of the way they share, off its bends. */
	const middleOf = (ahead: number[], behind: number[], line: number) => {
		const shared = [...behind].reverse().concat(ahead);
		const inside = shared.slice(1, -1);
		const all = inside.length > 0 ? inside : shared;
		const isBend = (place: number) => {
			const at = placesOf[line].indexOf(place);

			return at > 0 && at < waysOf[line].length && waysOf[line][at - 1] !== waysOf[line][at];
		};
		const middle = (all.length - 1) / 2;

		return all
			.map((place, i) => ({
				place,
				off: Math.abs(i - middle) + (isBend(place) ? 100 : 0) + (isNearMarked(place) ? 200 : 0),
				i,
			}))
			.sort((a, b) => a.off - b.off || a.i - b.i)[0].place;
	};

	/** The lines of each track from left to right, or a place where two first have to change sides. */
	const ordered = (): number | Map<ITrack, IRunning[]> => {
		const orders = new Map<ITrack, IRunning[]>();

		for (const track of tracks) {
			const { running } = track;
			const wins = running.map(() => 0);

			for (let i = 0; i < running.length; i++) {
				for (let j = i + 1; j < running.length; j++) {
					const ahead = partingOf(track, running[i], running[j], 1);
					const behind = partingOf(track, running[i], running[j], -1);
					const isHeld = (one: typeof ahead) => one.left !== 0 && !one.isPastMarker;

					if (isHeld(ahead) && isHeld(behind) && ahead.left !== behind.left) {
						return middleOf(ahead.gone, behind.gone, running[i].line);
					}

					const left = [ahead, behind].find(isHeld)?.left ?? (ahead.left || behind.left || 1);
					wins[left > 0 ? i : j]++;
				}
			}

			orders.set(
				track,
				running
					.map((one, i) => ({ one, won: wins[i] }))
					.sort((a, b) => b.won - a.won || a.one.line - b.one.line)
					.map(({ one }) => one),
			);
		}

		return orders;
	};

	/** How far each track's first line lies from its middle, or a place where lines can't keep theirs. */
	const laid = (orders: Map<ITrack, IRunning[]>): number | Map<ITrack, number> => {
		const firsts = new Map<ITrack, number>();
		const widestFirst = tracks
			.map((track, i) => ({ track, i }))
			.sort((a, b) => b.track.running.length - a.track.running.length || a.i - b.i);

		for (const { track: start } of widestFirst) {
			if (firsts.has(start)) {
				continue;
			}

			firsts.set(start, -(start.running.length - 1) / 2);
			const queue = [start];

			for (let track = queue.shift(); track; track = queue.shift()) {
				const first = firsts.get(track) as number;
				const order = orders.get(track) as IRunning[];

				for (const [rank, { line, step, sense }] of order.entries()) {
					for (const by of [1, -1]) {
						const next = nextStep(line, step, by);
						const place = placesOf[line][by === 1 ? step + 1 : step];

						if (next === null || marked.has(place)) {
							continue;
						}

						const on = trackAt[line][next];
						const there = orders.get(on) as IRunning[];
						const at = there.findIndex((one) => one.line === line && one.step === next);
						const slot = (first + rank) * sense;
						const wanted = slot * there[at].sense - at;
						const known = firsts.get(on);
						const isTooFar =
							Math.max(Math.abs(wanted), Math.abs(wanted + there.length - 1)) > furthest;

						if (isTooFar || (known !== undefined && known !== wanted)) {
							return place;
						}

						if (known === undefined) {
							firsts.set(on, wanted);
							queue.push(on);
						}
					}
				}
			}
		}

		return firsts;
	};

	for (;;) {
		const orders = ordered();

		if (typeof orders === "number") {
			marked.add(orders);
			continue;
		}

		const firsts = laid(orders);

		if (typeof firsts === "number") {
			marked.add(firsts);
			continue;
		}

		const lines = routes.map((route, line) => ({
			route,
			together: trackAt[line].map((track) => (orders.get(track) as IRunning[]).length),
			slots: trackAt[line].map((track, step) => {
				const rank = (orders.get(track) as IRunning[]).findIndex(
					(one) => one.line === line && one.step === step,
				);
				const { sense } = (orders.get(track) as IRunning[])[rank];

				return ((firsts.get(track) as number) + rank) * sense + 0;
			}),
		}));

		return {
			lines,
			made: [...marked]
				.filter((place) => !isHub.has(place))
				.reduce<number[]>((kept, place) => {
					const isNear = [...isHub, ...kept].some(
						(one) => grid.stepsBetween(placeOf(one), placeOf(place)) < LEAST_BETWEEN,
					);

					return isNear ? kept : [...kept, place];
				}, [])
				.map((place) => ({
					place: placeOf(place),
					lines: placesOf.flatMap((places, line) => (places.includes(place) ? [line] : [])),
				})),
		};
	}
};

/** How round a bend is at most, in steps of the lattice, so that two of them fit between its turns. */
const ROUNDEST: Record<number, number> = { 4: 0.8, 6: 1, 8: 1.6 };

/** A bend's pieces are so short that it's this near to round, in px. */
const TRUE_TO = 0.02;

/** How long a line takes to change slots in sight: for how far it goes over, and in steps at most. */
const DRIFT = { long: 3, most: 0.8 };

/** A line in px, its bends rounded about the same middle as those of the lines beside it. */
export const spotsOf = (
	{ route, slots, together }: IBundledLine,
	grid: IMetroGrid,
	{ pitch, rounding }: { pitch: number; rounding: number },
	/** By place, the way of the track each marker stands across. */
	markers: ReadonlyMap<string, number> = new Map(),
): TVec[] => {
	const at = route.places.map((place) => grid.placeAt(...place));
	const roundest = rounding * (ROUNDEST[grid.lattice.steps.length] ?? 1) * grid.step;
	const headings = at.slice(1).map(([x, y], i): TVec => {
		const [dx, dy] = [x - at[i][0], y - at[i][1]];
		const far = Math.sqrt(dx * dx + dy * dy);

		return [dx / far, dy / far];
	});
	const beside = ([x, y]: TVec, [hx, hy]: TVec, off: number, on = 0): TVec => [
		x - hy * off + hx * on,
		y + hx * off + hy * on,
	];
	const corners: { spot: TVec; round: number }[] = [
		{ spot: beside(at[0], headings[0], slots[0] * pitch), round: 0 },
	];

	for (let i = 1; i < headings.length; i++) {
		const [before, after] = [headings[i - 1], headings[i]];
		const [off, on] = [slots[i - 1] * pitch, slots[i] * pitch];
		const turn = before[0] * after[1] - before[1] * after[0];

		const marker = markers.get(String(route.places[i]));

		if (off !== on && marker !== undefined) {
			const [x, y] = grid.lattice.steps[marker];
			const [px, py] = grid.placeAt(route.places[i][0] + x, route.places[i][1] + y);
			const far = Math.sqrt((px - at[i][0]) ** 2 + (py - at[i][1]) ** 2);
			const axis: TVec = [(at[i][1] - py) / far, (px - at[i][0]) / far];
			/** Where a line beside the track's middle meets the marker's own line. */
			const met = ([hx, hy]: TVec, slot: number): TVec | null => {
				const across = hx * axis[1] - hy * axis[0];
				const by = slot / across;

				return Math.abs(across) < 0.1 ? null : [at[i][0] + axis[0] * by, at[i][1] + axis[1] * by];
			};
			const [into, out] = [met(before, off), met(after, on)];

			if (into && out) {
				// It changes slots right under the marker, so nothing of that is seen.
				corners.push({ spot: into, round: pitch * 0.2 }, { spot: out, round: pitch * 0.2 });

				continue;
			}
		}

		if (Math.abs(turn) < 1e-6) {
			if (off !== on) {
				const long = Math.min(Math.abs(on - off) * DRIFT.long, grid.step * DRIFT.most);
				// It drifts over where there are fewer lines beside it, clear of those that come or go.
				const fewer = Math.sign(together[i - 1] - together[i]);
				corners.push(
					{ spot: beside(at[i], before, off, (long * (fewer - 1)) / 2), round: pitch * 2 },
					{ spot: beside(at[i], after, on, (long * (fewer + 1)) / 2), round: pitch * 2 },
				);
			}

			continue;
		}

		const [a, b] = [beside(at[i], before, off), beside(at[i], after, on)];
		const along = ((b[0] - a[0]) * after[1] - (b[1] - a[1]) * after[0]) / turn;
		corners.push({
			spot: [a[0] + before[0] * along, a[1] + before[1] * along],
			// On the inner side of a bend the way round is shorter.
			round: Math.max(roundest - off * Math.sign(turn), pitch * 0.4),
		});
	}

	const last = headings.length - 1;
	corners.push({ spot: beside(at[last + 1], headings[last], slots[last] * pitch), round: 0 });

	return corners.flatMap(({ spot, round }, i) => {
		const [before, after] = [corners[i - 1], corners[i + 1]];

		if (!before || !after) {
			return [spot];
		}

		const wayTo = (to: TVec): [TVec, number] => {
			const [dx, dy] = [to[0] - spot[0], to[1] - spot[1]];
			const far = Math.sqrt(dx * dx + dy * dy) || 1;

			return [[dx / far, dy / far], far];
		};
		const [[back, farBack], [on, farOn]] = [wayTo(before.spot), wayTo(after.spot)];
		const turned = Math.PI - Math.acos(clamp(back[0] * on[0] + back[1] * on[1], -1, 1));
		const share = Math.tan(turned / 2);

		if (share < 1e-6 || turned > 3) {
			return [spot];
		}

		const cut = Math.min(
			round * share,
			farBack / (corners[i - 2] ? 2 : 1),
			farOn / (corners[i + 2] ? 2 : 1),
		);
		const radius = cut / share;
		const side = Math.sign(on[0] * back[1] - on[1] * back[0]) || 1;
		const start: TVec = [spot[0] + back[0] * cut, spot[1] + back[1] * cut];
		// The middle of the bend lies square to the way in, on the side it turns to.
		const middle: TVec = [start[0] + back[1] * radius * side, start[1] - back[0] * radius * side];
		const pieces = clamp(
			Math.ceil(turned / (2 * Math.acos(1 - Math.min(TRUE_TO / Math.max(radius, TRUE_TO), 1)))),
			2,
			60,
		);

		return Array.from({ length: pieces + 1 }, (_, k): TVec => {
			const angle = (turned * k * side) / pieces;
			const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
			const [x, y] = [start[0] - middle[0], start[1] - middle[1]];

			return [middle[0] + x * cos - y * sin, middle[1] + x * sin + y * cos];
		});
	});
};
