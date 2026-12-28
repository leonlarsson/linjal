import { seededRandom, type TVec } from "#/lib/math";

import type { IMapLand } from "./patternMapLand";
import { noiseField } from "./patternParts";

/** Where people have settled on a land, and how they get from one place to the next. */

export interface IMapTown {
	at: TVec;
	name: string;
	/** 0 for a village, 1 for a town, 2 for the largest. */
	rank: number;
}

export interface IMapRoad {
	spots: TVec[];
	/** The town it was built for, by its place in the list. */
	town: number;
	isMain: boolean;
}

export interface IMapPlaces {
	towns: IMapTown[];
	roads: IMapRoad[];
	railways: TVec[][];
	/** How wooded a place is: above 0 there are trees. */
	woodAt: (x: number, y: number) => number;
	/** A way over the land that keeps off steep ground. */
	wayTo: (from: TVec, to: TVec, steep?: number) => TVec[];
}

const FIRST = ["Ald", "Bru", "Hol", "Kes", "Mar", "Osk", "Tor", "Vin", "Eld", "Fen", "Ras", "Lun"];
const LAST = ["by", "ness", "holt", "wick", "vik", "mark", "ford", "stead", "dal", "mere"];

/** Made-up names, no two alike. */
export const mapNames = (seed: number, count: number): string[] => {
	const all = FIRST.flatMap((first) => LAST.map((last) => first + last));
	const random = seededRandom(seed * 97 + 13);

	for (let i = all.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[all[i], all[j]] = [all[j], all[i]];
	}

	return all.slice(0, count);
};

/** The most towns a map has, before any put there by hand. */
export const MOST_TOWNS = 26;

const STEPS = [
	...[
		[1, 0],
		[0, 1],
		[1, 1],
		[1, -1],
		[2, 1],
		[2, -1],
		[1, 2],
		[1, -2],
	],
].flatMap(([x, y]) => [
	[x, y],
	[-x, -y],
]);

const makePlaces = (
	land: IMapLand,
	{ width, height, seed, own }: { width: number; height: number; seed: number; own: TVec[] },
): IMapPlaces => {
	const { columns, rows, step, heights, flows, placeOf } = land.net;
	const count = columns * rows;
	const random = seededRandom(seed * 31 + 77);
	const slopeOf = (i: number) => {
		const [dx, dy] = [heights[i + 1] - heights[i - 1], heights[i + columns] - heights[i - columns]];

		return (Math.sqrt(dx * dx + dy * dy) / step) * 50;
	};

	// Far enough from water to stay dry, near enough to fetch it.
	const near = new Float64Array(count).fill(99);
	const queue: number[] = [];

	for (let i = 0; i < count; i++) {
		if (flows[i] > 5 || heights[i] <= 0) {
			near[i] = 0;
			queue.push(i);
		}
	}

	for (let k = 0; k < queue.length; k++) {
		const i = queue[k];

		for (const by of [1, -1, columns, -columns]) {
			const j = i + by;

			if (j >= 0 && j < count && near[j] > near[i] + 1) {
				near[j] = near[i] + 1;
				queue.push(j);
			}
		}
	}

	const good: { at: number; bad: number }[] = [];

	for (let r = 2; r < rows - 2; r++) {
		for (let c = 2; c < columns - 2; c++) {
			const i = r * columns + c;
			const [x, y] = placeOf(i);
			const thrown = random();

			if (
				Math.abs(x) < width / 2 - 34 &&
				Math.abs(y) < height / 2 - 26 &&
				heights[i] > 0.012 &&
				near[i] >= 2
			) {
				good.push({
					at: i,
					bad: slopeOf(i) * 2.4 + Math.min(Math.abs(near[i] * step - 26) / 300, 0.3) + thrown * 0.2,
				});
			}
		}
	}

	good.sort((a, b) => a.bad - b.bad || a.at - b.at);
	const spots: TVec[] = [...own];
	const apart = Math.min(150, Math.sqrt((width * height) / 14));

	for (const { at } of good) {
		if (spots.length >= MOST_TOWNS + own.length) {
			break;
		}

		const [x, y] = placeOf(at);
		// The first few keep well apart; those after settle between them.
		const least = spots.length < 7 ? apart : apart * 0.62;

		if (spots.every(([ox, oy]) => (x - ox) * (x - ox) + (y - oy) * (y - oy) > least * least)) {
			spots.push([x, y]);
		}
	}

	const names = mapNames(seed, spots.length);
	const towns = spots.map(
		(at, i): IMapTown => ({ at, name: names[i], rank: i === 0 ? 2 : i < 4 ? 1 : 0 }),
	);

	const [left, top] = placeOf(0);
	const nodeAt = ([x, y]: TVec) =>
		Math.min(Math.max(Math.round((y - top) / step), 2), rows - 3) * columns +
		Math.min(Math.max(Math.round((x - left) / step), 2), columns - 3);
	const isUsed = new Uint8Array(count);
	const find = (from: number, to: number, steep: number, isShared: boolean): TVec[] => {
		const cost = new Float64Array(count).fill(1e12);
		const before = new Int32Array(count).fill(-1);
		const heap: number[] = [];
		const keys: number[] = [];
		const [goalX, goalY] = [to % columns, Math.floor(to / columns)];
		const push = (node: number, key: number) => {
			let at = heap.length;
			heap.push(node);
			keys.push(key);

			while (at > 0) {
				const over = (at - 1) >> 1;

				if (keys[over] <= key) {
					break;
				}

				heap[at] = heap[over];
				keys[at] = keys[over];
				at = over;
			}

			heap[at] = node;
			keys[at] = key;
		};
		const pop = () => {
			const [node, lastNode, lastKey] = [heap[0], heap.pop() as number, keys.pop() as number];
			let at = 0;

			for (;;) {
				let next = 2 * at + 1;

				if (next >= heap.length) {
					break;
				}

				if (next + 1 < heap.length && keys[next + 1] < keys[next]) {
					next++;
				}

				if (lastKey <= keys[next]) {
					break;
				}

				heap[at] = heap[next];
				keys[at] = keys[next];
				at = next;
			}

			if (heap.length > 0) {
				heap[at] = lastNode;
				keys[at] = lastKey;
			}

			return node;
		};
		const isDone = new Uint8Array(count);
		cost[from] = 0;
		push(from, 0);

		while (heap.length > 0) {
			const i = pop();

			if (i === to) {
				break;
			}

			if (isDone[i] === 1) {
				continue;
			}

			isDone[i] = 1;
			const [x, y] = [i % columns, Math.floor(i / columns)];

			for (const [dx, dy] of STEPS) {
				const [nx, ny] = [x + dx, y + dy];

				if (nx < 1 || ny < 1 || nx >= columns - 1 || ny >= rows - 1) {
					continue;
				}

				const j = ny * columns + nx;
				const long = Math.sqrt(dx * dx + dy * dy);
				const rise = ((heights[j] - heights[i]) / (long * step)) * 100;
				const each =
					long *
					(1 + rise * rise * steep + (heights[j] <= 0.004 ? 40 : 0) + (flows[j] > 6 ? 2.5 : 0)) *
					(isShared && isUsed[j] === 1 ? 0.35 : 1);

				if (cost[i] + each < cost[j]) {
					cost[j] = cost[i] + each;
					before[j] = i;
					const [gx, gy] = [goalX - nx, goalY - ny];
					push(j, cost[j] + Math.sqrt(gx * gx + gy * gy) * 0.35);
				}
			}
		}

		const way: number[] = [];

		for (let at = to; at >= 0; at = before[at]) {
			way.push(at);

			if (isShared) {
				isUsed[at] = 1;
			}
		}

		let line = way.reverse().map(placeOf);

		for (let pass = 0; pass < 6; pass++) {
			line = line.map(([x, y], i) =>
				i === 0 || i === line.length - 1
					? [x, y]
					: [
							(line[i - 1][0] + 2 * x + line[i + 1][0]) / 4,
							(line[i - 1][1] + 2 * y + line[i + 1][1]) / 4,
						],
			);
		}

		return line;
	};

	const STEEP = 26;
	const roads: IMapRoad[] = [];
	const nodes = towns.map(({ at }) => nodeAt(at));
	const placeAt = (i: number) => towns[i].at;
	// Out over the map's sides from the largest towns, then each town to the nearest before it.
	const sides: TVec[] = [
		[-width * 0.6, (random() - 0.5) * height * 0.7],
		[width * 0.6, (random() - 0.5) * height * 0.7],
		[(random() - 0.5) * width * 0.7, height * 0.6],
		[(random() - 0.5) * width * 0.7, -height * 0.6],
	];
	const ends = (line: TVec[], from: TVec) => [from, ...line.slice(1)];

	for (let i = 0; i < towns.length; i++) {
		if (i === 0) {
			for (const side of sides.slice(0, 2)) {
				if (land.heightAt(side[0], side[1]) > 0) {
					roads.push({
						spots: ends(find(nodes[0], nodeAt(side), STEEP, true), placeAt(0)),
						town: 0,
						isMain: true,
					});
				}
			}

			continue;
		}

		const [x, y] = placeAt(i);
		let [nearest, least] = [0, Number.POSITIVE_INFINITY];

		for (let j = 0; j < i; j++) {
			const [ox, oy] = placeAt(j);
			const far = (x - ox) * (x - ox) + (y - oy) * (y - oy);

			if (far < least) {
				[nearest, least] = [j, far];
			}
		}

		const line = ends(find(nodes[i], nodes[nearest], STEEP, true), placeAt(i));
		roads.push({
			spots: [...line.slice(0, -1), placeAt(nearest)],
			town: i,
			isMain: i < 5 + own.length,
		});
	}

	const railways: TVec[][] = [];

	if (towns.length > 1) {
		const [a, b] = [nodeAt(sides[0]), nodeAt(sides[2])];
		railways.push(
			[
				...find(a, nodes[0], STEEP * 2.4, false),
				...find(nodes[0], nodes[1], STEEP * 2.4, false).slice(1),
				...find(nodes[1], b, STEEP * 2.4, false).slice(1),
			],
			find(nodeAt(sides[3]), nodeAt(sides[1]), STEEP * 2.4, false),
		);
	}

	const [patches, bushes] = [noiseField(seed + 71, 200, 0.55), noiseField(seed + 72, 46, 0.5)];

	return {
		towns,
		roads,
		railways,
		woodAt: (x, y) =>
			(patches(x, y) - 0.5) * 2.4 +
			(bushes(x, y) - 0.5) * 0.8 -
			Math.max(0, land.heightAt(x, y) - 0.5) * 2.2,
		wayTo: (from, to, steep = STEEP) => find(nodeAt(from), nodeAt(to), steep, false),
	};
};

const known = new WeakMap<IMapLand, Map<string, IMapPlaces>>();

export const placesOn = (
	land: IMapLand,
	wants: { width: number; height: number; seed: number; own: TVec[] },
): IMapPlaces => {
	const kept = known.get(land) ?? new Map<string, IMapPlaces>();
	known.set(land, kept);
	const key = JSON.stringify(wants);
	const places = kept.get(key) ?? makePlaces(land, wants);

	if (kept.size > 3) {
		kept.clear();
	}

	kept.set(key, places);

	return places;
};
