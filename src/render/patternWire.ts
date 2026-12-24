import type { IDisplayList, IDrawItem } from "#/doc/displayList";
import type { TPath, TSegment } from "#/doc/path";

/**
 * How a worker hands the page a display list: each outline goes over once, as plain numbers. Most
 * of a moving pattern's outlines are the ones its last frame had, in other colors at most, and
 * copying tens of thousands of points again for each frame would hold the page up more than
 * drawing them does. So an outline that was in the list before is only named, by its place there.
 *
 * The page keeps a loop's frames as they came (`IKeptList`): what stands still is in memory once,
 * however long the loop, and what moves is a run of numbers, a tenth of what it is as a path.
 * `openedList()` makes the list to draw of one. What stands still is then the very same path in
 * every frame, so the canvas finds what it traced of it (`keptPathOf()` in `drawCanvas.ts`).
 */

/** An outline as numbers: each piece its kind's place in `KINDS`, then its coordinates. */
type TFlatPath = Float64Array;

/** Marks alike and level rows are a run of numbers already, so an outline of those goes over as it is. */
type TKeptPath = TFlatPath | TPath;

const KINDS = ["M", "L", "C", "Z", "O"] as const;
/** How many coordinates a piece of each kind has. */
const COUNTS = [2, 2, 6, 0, 3];

export interface ISentList {
	/** The list with every outline left out. */
	list: IDisplayList;
	/**
	 * The outlines, each once, in the order they first come: the place of one that was in the list
	 * before, or an outline of marks or rows, or null for the next of those in `numbers`.
	 */
	paths: (number | TPath | null)[];
	/** The outlines that are new, one after another, and how many numbers each has. */
	numbers: Float64Array<ArrayBuffer>;
	lengths: number[];
	/** Which outline goes where in the list, in the order `swapPaths()` comes to them. */
	places: number[];
}

/** A list as the page keeps it. */
export interface IKeptList {
	list: IDisplayList;
	paths: TKeptPath[];
	places: number[];
}

const NO_PATH: TPath = [];

/** The list with another outline in place of each one it has, asked for in one order. */
const swapPaths = (list: IDisplayList, swap: (path: TPath) => TPath): IDisplayList => {
	const swapIn = (item: IDrawItem): IDrawItem => {
		const path = swap(item.path);
		return item.clip ? { ...item, path, clip: swap(item.clip) } : { ...item, path };
	};
	return {
		...list,
		backdrop: list.backdrop.map(swapIn),
		groups: list.groups.map((group) => ({
			...group,
			...(group.clips && { clips: group.clips.map(swap) }),
			items: group.items.map(swapIn),
		})),
	};
};

const writePath = (path: TPath, numbers: number[]) => {
	for (const segment of path) {
		numbers.push(KINDS.indexOf(segment[0] as (typeof KINDS)[number]));
		for (let i = 1; i < segment.length; i++) {
			numbers.push(segment[i] as number);
		}
	}
};

const readPath = (numbers: TFlatPath): TPath => {
	const path: TPath = [];
	for (let at = 0; at < numbers.length; ) {
		const kind = numbers[at];
		const segment: (string | number)[] = [KINDS[kind]];
		for (let i = 1; i <= COUNTS[kind]; i++) {
			segment.push(numbers[at + i]);
		}
		path.push(segment as unknown as TSegment);
		at += COUNTS[kind] + 1;
	}
	return path;
};

/** The worker's end. It remembers the outlines of the last list alone. */
export const newListSender = () => {
	let before = new Map<TPath, number>();
	return (given: IDisplayList): ISentList => {
		const now = new Map<TPath, number>();
		const places: number[] = [];
		const list = swapPaths(given, (path) => {
			const place = now.get(path) ?? now.size;
			now.set(path, place);
			places.push(place);
			return NO_PATH;
		});
		const numbers: number[] = [];
		const lengths: number[] = [];
		const paths = [...now.keys()].map((path) => {
			const known = before.get(path);
			if (known !== undefined || path.some(([kind]) => kind === "D" || kind === "R")) {
				return known ?? path;
			}
			const from = numbers.length;
			writePath(path, numbers);
			lengths.push(numbers.length - from);
			return null;
		});
		before = now;
		return { list, paths, numbers: Float64Array.from(numbers), lengths, places };
	};
};

/** Outlines that more than one list has, each with its path once that has been made. */
const still = new WeakMap<TFlatPath, { path: TPath | null }>();

const seenAgain = (path: TKeptPath) => {
	if (path instanceof Float64Array && !still.has(path)) {
		still.set(path, { path: null });
	}
	return path;
};

/** How many of the latest outlines are looked through for one that another worker sent too. */
const MOST_COMPARED = 2048;

/** What several workers' outlines are told apart by: each makes every other frame of one loop. */
export type TOutlinePool = Map<string, TFlatPath>;

const isSameRun = (one: TFlatPath, other: TFlatPath) =>
	one.length === other.length && one.every((value, i) => value === other[i]);

/** The outline as another worker sent it before, so it's one outline in every frame; else itself. */
const pooled = (pool: TOutlinePool, path: TFlatPath): TFlatPath => {
	const middle = path.length >> 1;
	const key = [path.length, ...path.subarray(0, 6), ...path.subarray(middle, middle + 6)].join();
	const known = pool.get(key);
	if (known && isSameRun(known, path)) {
		seenAgain(known);
		return known;
	}
	pool.delete(key);
	pool.set(key, path);
	if (pool.size > MOST_COMPARED) {
		pool.delete(pool.keys().next().value as string);
	}
	return path;
};

/** The page's end: one to each worker, given every list it sends in turn; `pool` is all of theirs. */
export const newListReceiver = (pool: TOutlinePool = new Map()) => {
	let before: TKeptPath[] = [];
	return ({ list, paths, numbers, lengths, places }: ISentList): IKeptList => {
		let from = 0;
		let count = 0;
		const now = paths.map((path): TKeptPath => {
			if (typeof path === "number") {
				return seenAgain(before[path]);
			}
			if (path) {
				return path;
			}
			const end = from + lengths[count++];
			const flat = numbers.subarray(from, end);
			from = end;
			return pooled(pool, flat);
		});
		before = now;
		return { list, paths: now, places };
	};
};

/** The list to draw. */
export const openedList = ({ list, paths, places }: IKeptList): IDisplayList => {
	const opened = paths.map((path) => {
		if (!(path instanceof Float64Array)) {
			return path;
		}
		const known = still.get(path);
		if (!known) {
			return readPath(path);
		}
		known.path ??= readPath(path);
		return known.path;
	});
	let at = 0;
	return swapPaths(list, () => opened[places[at++]]);
};
