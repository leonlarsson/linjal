import type { IDisplayList, IDrawGroup, IDrawItem } from "#/doc/displayList";
import type { TPath, TSegment } from "#/doc/path";

/**
 * The frames of a word's picture as a worker hands them to the page. Most of a frame is outlines
 * (a word set forty times is a thousand letters), and from one frame to the next most of those are
 * the same ones in another place. So an outline goes over once, as numbers in one array, and a
 * later frame that has it only names it: a loop of hundreds of frames is then light enough to keep.
 */

/** An outline: a letter for each piece of it, and the numbers they take, one after another. */
export interface IPackedPath {
	kinds: string;
	numbers: Float32Array;
	/** Its marks ("D"), which come as one array already. */
	marks: TSegment[];
}

type TPackedItem = Omit<IDrawItem, "path" | "clip"> & { path: number; clip?: number };
type TPackedGroup = Omit<IDrawGroup, "items" | "clips"> & {
	items: TPackedItem[];
	clips?: number[];
};

/** A frame, its outlines by number, and those it's the first to have. */
export interface IPackedList {
	width: number;
	height: number;
	backdrop: TPackedItem[];
	groups: TPackedGroup[];
	outlines: [number: number, path: IPackedPath][];
}

const isSame = (one: TPath, other: TPath) => {
	if (one === other) {
		return true;
	}
	if (one.length !== other.length) {
		return false;
	}
	for (let i = 0; i < one.length; i++) {
		const [a, b] = [one[i], other[i]];
		if (a === b) {
			continue;
		}
		if (a.length !== b.length || a[0] === "D") {
			return false;
		}
		for (let j = 0; j < a.length; j++) {
			if (a[j] !== b[j]) {
				return false;
			}
		}
	}
	return true;
};

const packed = (path: TPath): IPackedPath => {
	let kinds = "";
	const numbers: number[] = [];
	const marks: TSegment[] = [];
	for (const segment of path) {
		kinds += segment[0];
		if (segment[0] === "D") {
			marks.push(segment);
		} else {
			for (let i = 1; i < segment.length; i++) {
				numbers.push(segment[i] as number);
			}
		}
	}
	return { kinds, numbers: new Float32Array(numbers), marks };
};

/**
 * Packs one picture's frames, one after another: an outline is known by its place in the list,
 * where the frame before had the same one or didn't.
 */
export const createPacker = () => {
	const last = new Map<string, { path: TPath; number: number }>();
	let count = 0;
	return (list: IDisplayList): IPackedList => {
		const outlines: IPackedList["outlines"] = [];
		const numberOf = (place: string, path: TPath) => {
			const known = last.get(place);
			if (known && isSame(known.path, path)) {
				return known.number;
			}
			count += 1;
			last.set(place, { path, number: count });
			outlines.push([count, packed(path)]);
			return count;
		};
		const itemsOf = (from: string, items: IDrawItem[]) =>
			items.map(({ path, clip, ...item }, index) => ({
				...item,
				path: numberOf(`${from}/${index}`, path),
				...(clip && { clip: numberOf(`${from}/${index}/clip`, clip) }),
			}));
		// A mask is one path to every shape inside it, so it's looked at once a frame.
		const masks = new Map<TPath, number>();
		const maskOf = (place: string, path: TPath) => {
			const number = masks.get(path) ?? numberOf(place, path);
			masks.set(path, number);
			return number;
		};
		return {
			width: list.width,
			height: list.height,
			backdrop: itemsOf("backdrop", list.backdrop),
			groups: list.groups.map(({ items, clips, ...group }, index) => ({
				...group,
				items: itemsOf(String(index), items),
				...(clips && {
					clips: clips.map((clip, place) => maskOf(`${index}/mask/${place}`, clip)),
				}),
			})),
			outlines,
		};
	};
};

/** What a frame's own outlines hold, to hand over rather than copy. */
export const buffersOf = ({ outlines }: IPackedList): ArrayBufferLike[] =>
	outlines.map(([, path]) => path.numbers.buffer);

const SIZES: Record<string, number> = { M: 2, L: 2, C: 6, Z: 0, O: 3 };

const unpackedPath = ({ kinds, numbers, marks }: IPackedPath): TPath => {
	let at = 0;
	let mark = 0;
	return Array.from(kinds, (kind) => {
		if (kind === "D") {
			return marks[mark++];
		}
		const from = at;
		at += SIZES[kind];
		const segment: unknown[] = [kind];
		for (let i = from; i < at; i++) {
			segment.push(numbers[i]);
		}
		return segment as TSegment;
	});
};

const weightOf = ({ kinds, numbers, marks }: IPackedPath) =>
	kinds.length +
	numbers.length * 4 +
	marks.reduce((sum, mark) => sum + (mark[0] === "D" ? mark[3].length * 8 : 0), 0);

const numbersIn = ({ backdrop, groups }: IPackedList): Set<number> => {
	const numbers = new Set<number>();
	const add = ({ path, clip }: TPackedItem) => {
		numbers.add(path);
		if (clip !== undefined) {
			numbers.add(clip);
		}
	};
	backdrop.forEach(add);
	for (const { items, clips } of groups) {
		items.forEach(add);
		for (const clip of clips ?? []) {
			numbers.add(clip);
		}
	}
	return numbers;
};

/** More frames than this have an outline: it's kept unpacked, for the canvas to know it again. */
const SHARED_BY = 2;

/**
 * Keeps the outlines of the frames one packer sent, and turns a frame back into a list to draw.
 * An outline goes once no frame that's kept has it, and it isn't in the last one sent either,
 * which is the only one the packer's next can name an outline of.
 */
export const createUnpacker = () => {
	const outlines = new Map<number, { packed: IPackedPath; users: number; path?: TPath }>();
	let last: IPackedList | null = null;
	let weight = 0;
	const hold = (list: IPackedList, by: 1 | -1) => {
		for (const number of numbersIn(list)) {
			const outline = outlines.get(number);
			if (outline) {
				outline.users += by;
				if (outline.users === 0) {
					outlines.delete(number);
					weight -= weightOf(outline.packed);
				}
			}
		}
	};
	/** One frame's outlines: what has the same one gets the very same, as shapes in one mask do. */
	const pathsOfFrame = () => {
		const paths = new Map<number, TPath>();
		return (number: number): TPath => {
			const outline = outlines.get(number);
			const path =
				paths.get(number) ?? outline?.path ?? (outline ? unpackedPath(outline.packed) : []);
			paths.set(number, path);
			if (outline && outline.users > SHARED_BY) {
				outline.path = path;
			}
			return path;
		};
	};
	const itemsOf = (items: TPackedItem[], pathOf: (number: number) => TPath): IDrawItem[] =>
		items.map(({ path, clip, ...item }) => ({
			...item,
			path: pathOf(path),
			...(clip !== undefined && { clip: pathOf(clip) }),
		}));
	return {
		/** Takes a frame in, as it was sent. */
		take: (list: IPackedList) => {
			for (const [number, path] of list.outlines) {
				outlines.set(number, { packed: path, users: 0 });
				weight += weightOf(path);
			}
			hold(list, 1);
			hold(list, 1);
			if (last) {
				hold(last, -1);
			}
			last = list;
		},
		/** Lets a frame go. */
		drop: (list: IPackedList) => hold(list, -1),
		/** A frame that's kept, to draw. */
		listOf: (list: IPackedList): IDisplayList => {
			const pathOf = pathsOfFrame();
			return {
				width: list.width,
				height: list.height,
				backdrop: itemsOf(list.backdrop, pathOf),
				groups: list.groups.map(({ items, clips, ...group }) => ({
					...group,
					items: itemsOf(items, pathOf),
					...(clips && { clips: clips.map(pathOf) }),
				})),
			};
		},
		/** What the outlines kept take, in bytes. */
		weight: () => weight,
	};
};
