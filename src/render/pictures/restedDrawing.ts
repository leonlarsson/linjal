import { type IDisplayList, type IDrawGroup } from "#/doc/display/drawList";

import { isOnlyGlassNew } from "../canvas/behindGlass";
import { spareCanvas } from "../canvas/context";
import { drawDisplayList } from "../canvas/drawCanvas";
import { type ILayerKeep, newLayerKeep, nextLayerFrame } from "../canvas/keptLayers";
import { wholeLookOf } from "../canvas/looks";

/**
 * A picture that takes long to draw, looked at closely: while only the view moves, what was drawn
 * last is moved with it, and it's drawn sharp again once the view has rested. While the view holds
 * still, what's drawn first and stays as it is (a pattern under grain that lives, or under a
 * finish being set) is kept as one picture, and only what's over it is drawn again. And where
 * drawing holds the page up, one that keeps changing is drawn coarse until it rests.
 */

/** Where a picture is put in a canvas: its corner and how many of the canvas's pixels one of its is. */
export interface IPlacing {
	x: number;
	y: number;
	scale: number;
}

export interface IDrawn {
	canvas: CanvasImageSource;
	placing: IPlacing;
}

/** What's kept from one drawing to the next of a picture that holds still while parts of it change. */
export interface ISteadyDrawing {
	keep: ILayerKeep;
	/** What was drawn last, and where the picture was then. */
	list: IDisplayList | null;
	placing: IPlacing;
	size: string;
	/** How many groups from the first on were the same in the last two lists. */
	alike: number;
	/** The canvas with only that many groups on it, where they've been the same twice. */
	base: (IDrawn & { count: number }) | null;
}

export interface IRestedDrawing extends ISteadyDrawing {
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

export const newSteadyDrawing = (): ISteadyDrawing => ({
	keep: newLayerKeep(),
	list: null,
	placing: { x: 0, y: 0, scale: 1 },
	size: "",
	alike: 0,
	base: null,
});

export const newRestedDrawing = (): IRestedDrawing => ({
	...newSteadyDrawing(),
	window: null,
	whole: null,
	took: 0,
	since: 0,
	gap: 0,
	isCoarse: false,
});

/** How long the view has to hold still to be drawn sharp. */
export const REST_MS = 140;

/** Drawing that holds the page up longer than this is done coarse while the picture changes. */
export const SLOW_MS = 150;
/** Lists that come no further apart than this are a picture that's changing. */
const CHANGING_MS = 1500;
const COARSER = 3;

const copyOf = (shown: HTMLCanvasElement, placing: IPlacing): IDrawn => {
	const canvas = spareCanvas();
	canvas.width = shown.width;
	canvas.height = shown.height;
	canvas.getContext("2d")?.drawImage(shown, 0, 0);

	return { canvas, placing };
};

interface ISize {
	width: number;
	height: number;
}

/** Whether a picture put there is all inside a canvas of this size. */
export const isWholeIn = (canvas: ISize, picture: ISize, { x, y, scale }: IPlacing) =>
	x >= 0 &&
	y >= 0 &&
	x + picture.width * scale <= canvas.width &&
	y + picture.height * scale <= canvas.height;

export const isSamePlace = (one: IPlacing, other: IPlacing) =>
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

const clear = (ctx: CanvasRenderingContext2D) => {
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
};

const sizeOf = ({ width, height }: ISize) => `${width} × ${height}`;

/** How many groups from the first on are as they were drawn last. */
const alikeNow = (steady: ISteadyDrawing, list: IDisplayList) =>
	steady.list === list ? steady.alike : steady.list ? alikeIn(steady.list, list) : 0;

/** Whether what's drawn there now is mostly kept: only something over the picture has changed. */
export const isMostlyKept = (
	steady: ISteadyDrawing,
	canvas: ISize,
	list: IDisplayList,
	placing: IPlacing,
) =>
	steady.size === sizeOf(canvas) &&
	isSamePlace(steady.placing, placing) &&
	(alikeNow(steady, list) > list.groups.length / 2 ||
		isOnlyGlassNew(list, [placing.scale, 0, 0, placing.scale, placing.x, placing.y]));

/** Draws a picture sharp, what's under the first thing that changed put back as it was kept. */
export const drawSteady = (
	ctx: CanvasRenderingContext2D,
	list: IDisplayList,
	placing: IPlacing,
	steady: ISteadyDrawing,
) => {
	const shown = ctx.canvas;
	const size = sizeOf(shown);
	const isHere = steady.size === size && isSamePlace(steady.placing, placing);
	const alike = alikeNow(steady, list);
	const draw = (part: IDisplayList) =>
		drawDisplayList(ctx, part, [placing.scale, 0, 0, placing.scale, placing.x, placing.y], {
			clipsToArtboard: true,
			keptLayers: steady.keep,
		});

	if (!isHere || (steady.base && steady.base.count > alike)) {
		steady.base = null;
	}

	nextLayerFrame(steady.keep, steady.list === list);
	clear(ctx);

	if (alike > 0 && alike === steady.alike && isHere && steady.base?.count !== alike) {
		draw({ ...list, groups: list.groups.slice(0, alike) });
		steady.base = { ...copyOf(shown, placing), count: alike };
	} else if (steady.base) {
		ctx.drawImage(steady.base.canvas, 0, 0);
	}

	draw(
		steady.base ? { ...list, backdrop: [], groups: list.groups.slice(steady.base.count) } : list,
	);
	Object.assign(steady, { alike, list, placing, size });
};

/** Draws a picture at a third of its size and stretches it: quick, and enough while it changes. */
export const drawCoarse = (
	ctx: CanvasRenderingContext2D,
	list: IDisplayList,
	{ x, y, scale }: IPlacing,
) => {
	const coarse = spareCanvas();
	coarse.width = Math.ceil(ctx.canvas.width / COARSER);
	coarse.height = Math.ceil(ctx.canvas.height / COARSER);
	const small = coarse.getContext("2d");

	if (small) {
		const by = 1 / COARSER;
		drawDisplayList(small, list, [scale * by, 0, 0, scale * by, x * by, y * by], {
			clipsToArtboard: true,
		});
	}

	clear(ctx);
	ctx.drawImage(coarse, 0, 0, coarse.width * COARSER, coarse.height * COARSER);
};

/** Puts pictures of a picture where it is now, each over the one before: quick, if not sharp. */
export const putMoved = (
	ctx: CanvasRenderingContext2D,
	drawn: Iterable<IDrawn | null>,
	placing: IPlacing,
) => {
	clear(ctx);

	for (const one of new Set(drawn)) {
		if (one) {
			const by = placing.scale / one.placing.scale;
			ctx.setTransform(
				by,
				0,
				0,
				by,
				placing.x - one.placing.x * by,
				placing.y - one.placing.y * by,
			);
			ctx.drawImage(one.canvas, 0, 0);
		}
	}

	ctx.setTransform(1, 0, 0, 1, 0, 0);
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

	const size = sizeOf(shown);
	const isHere = rested.size === size && isSamePlace(rested.placing, placing);
	const drawSharp = () => {
		const from = performance.now();
		drawSteady(ctx, list, placing, rested);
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
		if (rested.took <= SLOW_MS || isMostlyKept(rested, shown, list, placing)) {
			drawSharp();

			return () => {};
		}

		const alike = alikeNow(rested, list);
		drawCoarse(ctx, list, placing);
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

	// The whole picture first, however coarse, so nothing's bare that wasn't in the window before.
	putMoved(ctx, [rested.whole, rested.window], placing);

	return drawSharpSoon();
};
