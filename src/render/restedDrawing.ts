import type { IDisplayList, IDrawGroup } from "#/doc/displayList";

import {
	drawDisplayList,
	type ILayerKeep,
	newLayerKeep,
	nextLayerFrame,
	wholeLookOf,
} from "./drawCanvas";

/**
 * A picture that takes long to draw, looked at closely: while only the view moves, what was drawn
 * last is moved with it, and it's drawn sharp again once the view has rested. While the view holds
 * still, what's drawn first and stays as it is (a pattern under grain that lives, or under a
 * finish being set) is kept as one picture, and only what's over it is drawn again. And where
 * drawing holds the page up, one that keeps changing is drawn coarse until it rests.
 */

/** Where a picture is put in a canvas: its corner and how many of the canvas's pixels one of its is. */
interface IPlacing {
	x: number;
	y: number;
	scale: number;
}

interface IDrawn {
	canvas: HTMLCanvasElement;
	placing: IPlacing;
}

export interface IRestedDrawing {
	keep: ILayerKeep;
	/** What the canvas shows, sharp, and where the picture was then. */
	list: IDisplayList | null;
	placing: IPlacing;
	size: string;
	/** How many groups from the first on were the same in the last two lists. */
	alike: number;
	/** The canvas with only that many groups on it, where they've been the same twice. */
	base: (IDrawn & { count: number }) | null;
	/** The canvas as it was when the view began to move, and the last that held the whole picture. */
	window: IDrawn | null;
	whole: IDrawn | null;
	/** How long drawing it sharp held the page up last. */
	took: number;
	/** When the last list came, and how long after the one before. */
	since: number;
	gap: number;
	isCoarse: boolean;
}

export const newRestedDrawing = (): IRestedDrawing => ({
	keep: newLayerKeep(),
	list: null,
	placing: { x: 0, y: 0, scale: 1 },
	size: "",
	alike: 0,
	base: null,
	window: null,
	whole: null,
	took: 0,
	since: 0,
	gap: 0,
	isCoarse: false,
});

/** How long the view has to hold still to be drawn sharp. */
const REST_MS = 140;

/** Drawing that holds the page up longer than this is done coarse while the picture changes. */
const SLOW_MS = 150;
/** Lists that come no further apart than this are a picture that's changing. */
const CHANGING_MS = 1500;
const COARSER = 3;

const copyOf = (shown: HTMLCanvasElement, placing: IPlacing): IDrawn => {
	const canvas = document.createElement("canvas");
	canvas.width = shown.width;
	canvas.height = shown.height;
	canvas.getContext("2d")?.drawImage(shown, 0, 0);
	return { canvas, placing };
};

const isWholeIn = (shown: HTMLCanvasElement, list: IDisplayList, { x, y, scale }: IPlacing) =>
	x >= 0 &&
	y >= 0 &&
	x + list.width * scale <= shown.width &&
	y + list.height * scale <= shown.height;

const isSamePlace = (one: IPlacing, other: IPlacing) =>
	one.x === other.x && one.y === other.y && one.scale === other.scale;

const isAlike = (one: IDrawGroup, other: IDrawGroup) =>
	one === other || wholeLookOf(one) === wholeLookOf(other);

/** How many groups two lists begin with alike, ending where nothing is drawn as one across the end. */
const alikeIn = (one: IDisplayList, other: IDisplayList) => {
	if (
		one.width !== other.width ||
		one.height !== other.height ||
		JSON.stringify(one.backdrop) !== JSON.stringify(other.backdrop)
	) {
		return 0;
	}
	const most = Math.min(one.groups.length, other.groups.length);
	let count = 0;
	while (count < most && isAlike(one.groups[count], other.groups[count])) {
		count += 1;
	}
	const layerAt = ({ groups }: IDisplayList, at: number) => groups[at]?.layers?.[0]?.id;
	const isSplit = (list: IDisplayList) =>
		layerAt(list, count) !== undefined && layerAt(list, count) === layerAt(list, count - 1);
	while (count > 0 && (isSplit(one) || isSplit(other))) {
		count -= 1;
	}
	return count;
};

/** How long a picture drawn coarse has to stay the same: not between two of those it changes by. */
const restOf = ({ gap }: IRestedDrawing) =>
	gap > CHANGING_MS ? REST_MS : Math.max(REST_MS, gap * 1.3);

/** Draws `list` at `placing`, at once or once the view rests; what it gives back calls that off. */
export const drawRested = (
	shown: HTMLCanvasElement,
	list: IDisplayList,
	placing: IPlacing,
	rested: IRestedDrawing,
): (() => void) => {
	const ctx = shown.getContext("2d");
	if (!ctx) {
		return () => {};
	}
	const size = `${shown.width} × ${shown.height}`;
	const isHere = rested.size === size && isSamePlace(rested.placing, placing);
	const clear = () => {
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, shown.width, shown.height);
	};
	const draw = (part: IDisplayList) =>
		drawDisplayList(ctx, part, [placing.scale, 0, 0, placing.scale, placing.x, placing.y], {
			clipsToArtboard: true,
			keptLayers: rested.keep,
		});
	const alike = rested.list === list ? rested.alike : rested.list ? alikeIn(rested.list, list) : 0;
	const drawSharp = () => {
		if (!isHere || (rested.base && rested.base.count > alike)) {
			rested.base = null;
		}
		nextLayerFrame(rested.keep, rested.list === list);
		const from = performance.now();
		clear();
		if (alike > 0 && alike === rested.alike && isHere && rested.base?.count !== alike) {
			draw({ ...list, groups: list.groups.slice(0, alike) });
			rested.base = { ...copyOf(shown, placing), count: alike };
		} else if (rested.base) {
			ctx.drawImage(rested.base.canvas, 0, 0);
		}
		draw(
			rested.base ? { ...list, backdrop: [], groups: list.groups.slice(rested.base.count) } : list,
		);
		rested.alike = alike;
		rested.list = list;
		rested.placing = placing;
		rested.size = size;
		rested.window = null;
		rested.isCoarse = false;
		// A canvas puts off what it's told to draw, so what it takes is when the page is free again.
		requestAnimationFrame(() =>
			setTimeout(() => {
				rested.took = performance.now() - from;
			}),
		);
	};
	const drawSharpSoon = (rest = REST_MS) => {
		const timer = window.setTimeout(drawSharp, rest);
		return () => window.clearTimeout(timer);
	};
	if (rested.list === list && isHere && !rested.window) {
		return rested.isCoarse ? drawSharpSoon(restOf(rested)) : () => {};
	}
	if (rested.list !== list || rested.size !== size) {
		if (rested.list?.width !== list.width || rested.list.height !== list.height) {
			rested.whole = null;
		}
		const now = performance.now();
		rested.gap = now - rested.since;
		rested.since = now;
		// Not when it's only a finish that changes, which is drawn over what's kept.
		const isSlow = rested.took > SLOW_MS && !(isHere && alike > list.groups.length / 2);
		if (!isSlow) {
			drawSharp();
			return () => {};
		}
		const coarse = document.createElement("canvas");
		coarse.width = Math.ceil(shown.width / COARSER);
		coarse.height = Math.ceil(shown.height / COARSER);
		const small = coarse.getContext("2d");
		if (small) {
			const { x, y, scale } = placing;
			const by = 1 / COARSER;
			drawDisplayList(small, list, [scale * by, 0, 0, scale * by, x * by, y * by], {
				clipsToArtboard: true,
			});
		}
		clear();
		ctx.drawImage(coarse, 0, 0, coarse.width * COARSER, coarse.height * COARSER);
		Object.assign(rested, { list, placing, size, alike, base: null, window: null });
		rested.isCoarse = true;
		return drawSharpSoon(restOf(rested));
	}
	if (!rested.window) {
		rested.window = copyOf(shown, rested.placing);
		if (isWholeIn(shown, list, rested.placing)) {
			rested.whole = rested.window;
		}
	}
	clear();
	// The whole picture first, however coarse, so nothing's bare that wasn't in the window before.
	for (const drawn of new Set([rested.whole, rested.window])) {
		if (drawn) {
			const by = placing.scale / drawn.placing.scale;
			ctx.setTransform(
				by,
				0,
				0,
				by,
				placing.x - drawn.placing.x * by,
				placing.y - drawn.placing.y * by,
			);
			ctx.drawImage(drawn.canvas, 0, 0);
		}
	}
	return drawSharpSoon();
};
