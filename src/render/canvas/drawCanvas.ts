import { type IDisplayList, type IDrawGroup } from "#/doc/display/drawList";
import { clearOf, type IGlassPane, lightOnGlass } from "#/doc/finishes/finishGlass";
import { multiply, scaleOf, type TMatrix } from "#/lib/math";

import { behindGlassOf, clipBesideGlass, GLASS_USES, glassSmall, scaledRect } from "./behindGlass";
import {
	BLEND_OPERATION,
	canvasOf,
	contextOf,
	type IRect,
	spareCanvas,
	supportsFilter,
	type TContext,
} from "./context";
import { drawByStrips } from "./drawGlass";
import { drawItem, drawItems, hasSmallRows, withTallerRows } from "./drawItems";
import { drawByShader } from "./glassShader";
import {
	BLURRED_KEPT,
	drawKept,
	type ILayerKeep,
	isSameView,
	KEPT_PIXELS_EACH,
	keepBlur,
	keptBlur,
} from "./keptLayers";
import {
	blurredOf,
	groupLayerOf,
	isMaskedAlike,
	layerOf,
	makeLayers,
	reachOf,
	stampLayers,
} from "./layers";
import { wholeLookOf } from "./looks";
import { drawPrints, isRead, placeOfLayer, viewForPrints } from "./prints";
import {
	type IStillRun,
	type IStillRuns,
	SHORTEST_RUN,
	STILL_FRAMES,
	stillKeyOf,
} from "./stillRuns";
import { clipTo, trace } from "./tracePaths";

/** Draws groups in order, all of them inside the first one's masks. */
const drawMasked = (ctx: TContext, groups: IDrawGroup[], view: TMatrix) => {
	const [{ clips }] = groups;

	if (clips) {
		// Nothing of them, their glows included, shows outside the masks.
		ctx.save();
		ctx.setTransform(...view);

		for (const clip of clips) {
			clipTo(ctx, clip);
		}
	}

	for (const group of groups) {
		drawUnmasked(ctx, group, view);
	}

	if (clips) {
		ctx.restore();
	}
};

const drawGroup = (ctx: TContext, group: IDrawGroup, view: TMatrix) =>
	drawMasked(ctx, [group], view);

let keeping: ILayerKeep | null = null;

const drawUnmasked = (ctx: TContext, group: IDrawGroup, view: TMatrix) => {
	const needsLayer = group.glow !== null || group.opacity < 1 || group.blend !== "normal";

	if (!needsLayer) {
		drawItems(ctx, group.items, view);

		return;
	}

	// One fill or one line and nothing else fades and blends straight onto the canvas as it would from a
	// spare one: only overlapping parts (a stroke over its fill, seams) need drawing together.
	const [only] = group.items;
	const isPlain =
		!group.glow &&
		group.items.length === 1 &&
		(only.fill ? !only.fill.hasSeam && !only.stroke : only.stroke);

	// Not worth keeping either, unless it's thousands of dots.
	if (isPlain && !(keeping && only.path.some(([kind]) => kind === "D"))) {
		ctx.save();
		ctx.globalAlpha = group.opacity;
		ctx.globalCompositeOperation = BLEND_OPERATION[group.blend];
		drawItem(ctx, only, view);
		ctx.restore();

		return;
	}

	if (keeping && drawKept(ctx, keeping, group, view)) {
		return;
	}

	const { width, height } = ctx.canvas;
	const rect = reachOf(group, view, width, height);
	const layer = rect && layerOf(0, rect.width, rect.height);

	if (!rect || !layer) {
		return;
	}

	// The group by itself on a spare canvas, so it fades, blends and glows as one thing. The
	// canvas holds only the part the group reaches, with that part's corner at its own corner.
	const made = makeLayers(
		group,
		view,
		rect,
		layer,
		(w, h) => layerOf(1, w, h),
		(w, h) => (supportsFilter(ctx) ? layerOf(2, w, h) : null),
	);
	stampLayers(ctx, group, rect, layer.canvas, made.blurred, made.shrink, scaleOf(view));
};

/**
 * How many times smaller what's behind glass is drawn: as small as its blur hides, and never much
 * larger than the canvas. Glass shows what's far to the side of it, which is many windows wide
 * once the view is zoomed far in.
 */
const smallerBehind = (ctx: TContext, glass: IGlassPane, rect: IRect, view: TMatrix) => {
	const drawn = ctx.canvas.width * ctx.canvas.height;
	const most = keeping ? Math.max(drawn * 1.5, Math.min(drawn * 3, KEPT_PIXELS_EACH)) : drawn * 3;
	// Beside the glass it shows as it is, and would have to be drawn there again each time.
	const spread = clearOf(glass).length > 0 ? 0 : (glass.blur / 2) * scaleOf(view);

	return Math.max(1, Math.sqrt((rect.width * rect.height) / most), spread / 1.8);
};

/**
 * Draws shapes in order. Neighbours that share a group drawn as one (`layers[depth]`) go onto
 * a spare canvas together first, which is then faded and blended in as one picture: so a
 * half-see-through group doesn't show its own shapes through each other.
 */
const drawRun = (ctx: TContext, groups: IDrawGroup[], view: TMatrix, depth: number) => {
	let at = 0;

	while (at < groups.length) {
		const layer = groups[at].layers?.[depth];
		// Pixel art drawn small: rows that meet inside a pixel of the canvas would each cover a part
		// of it and let what's behind show as lines, so they all go under themselves first, taller.
		let rows = at;

		while (rows < groups.length && hasSmallRows(groups[rows], view, depth)) {
			rows += 1;
		}

		if (rows > at) {
			for (const group of groups.slice(at, rows)) {
				drawGroup(ctx, withTallerRows(group, view), view);
			}

			for (const group of groups.slice(at, rows)) {
				drawGroup(ctx, group, view);
			}

			at = rows;
			continue;
		}

		if (!layer) {
			// A pattern's lines all lie inside its edge, which is then cut out once and not for each.
			let next = at + 1;

			while (
				next < groups.length &&
				!groups[next].layers?.[depth] &&
				isMaskedAlike(groups[at], groups[next]) &&
				!hasSmallRows(groups[next], view, depth)
			) {
				next += 1;
			}

			drawMasked(ctx, groups.slice(at, next), view);
			at = next;
			continue;
		}

		let end = at + 1;

		while (end < groups.length && groups[end].layers?.[depth]?.id === layer.id) {
			end += 1;
		}

		const together = groups.slice(at, end);
		at = end;

		if (layer.opacity <= 0) {
			continue;
		}

		const drawnAt = layer.prints ? viewForPrints(layer.prints, view) : view;
		const rect = placeOfLayer(ctx, layer, together, view, drawnAt);

		if (!rect) {
			continue;
		}

		const blur = ((layer.blur ?? 0) / 2) * scaleOf(view);
		const keep = keeping;
		const look =
			keep && blur > 0.05 && together.length <= BLURRED_KEPT
				? `blur ${layer.blur} ${together.map(wholeLookOf).join(" ")}`
				: null;
		const isSeen = keep && look && (keep.isRepeat || isSameView(keep.seen.get(look), view));

		if (keep && look) {
			keep.seenNow.set(look, view);
		}

		let isKeptBehindGlass = false;
		const smaller = layer.glass ? smallerBehind(ctx, layer.glass, rect, view) : 1;
		// What a spare canvas holds is `rect`, and behind glass that many times smaller.
		const small = scaledRect(rect, 1 / smaller);
		let from = keep && look ? keptBlur(keep, look, view, rect) : null;

		if (!from) {
			const behind = layer.glass ? behindGlassOf(together, depth, small, view) : null;
			const spare = behind?.layer ?? groupLayerOf(depth, small.width, small.height, isRead(layer));

			if (!spare) {
				continue;
			}

			isKeptBehindGlass = !!behind?.isDrawn;

			if (!isKeptBehindGlass) {
				spare.ctx.setTransform(1, 0, 0, 1, 0, 0);
				// Only what's put back of it: it may be as large as the whole picture, and there may be many.
				spare.ctx.clearRect(0, 0, Math.ceil(small.width), Math.ceil(small.height));
				const ontoSpare = multiply([1 / smaller, 0, 0, 1 / smaller, -small.x, -small.y], drawnAt);
				spare.ctx.save();

				if (layer.glass) {
					// Glass shows the picture mirrored past its edges, so nothing may lie there already.
					spare.ctx.setTransform(...ontoSpare);

					for (const clip of layer.clips ?? []) {
						trace(spare.ctx, clip);
						spare.ctx.clip("evenodd");
					}
				}

				drawRun(spare.ctx, together, ontoSpare, depth + 1);
				spare.ctx.restore();
			}

			from = (blur > 0.05 ? blurredOf(spare.canvas, rect, blur) : null) ?? {
				canvas: spare.canvas,
				shrink: 1,
			};

			if (keep && look && isSeen) {
				keepBlur(keep, look, view, rect, from);
			}
		}

		ctx.save();

		if (layer.clips) {
			ctx.setTransform(...view);

			for (const clip of layer.clips) {
				trace(ctx, clip);
				ctx.clip("evenodd");
			}
		}

		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.globalAlpha = layer.opacity;
		ctx.globalCompositeOperation = BLEND_OPERATION[layer.blend];

		if (layer.glass) {
			if (smaller > 1 && clearOf(layer.glass).length > 0) {
				ctx.save();
				clipBesideGlass(ctx, layer.glass, view);
				drawRun(ctx, together, view, depth + 1);
				ctx.restore();
			}

			const source = from.canvas;
			const behind = { source, shrink: smaller, rect, view, isSame: isKeptBehindGlass };

			if (!drawByShader(ctx, layer.glass, behind, { canvasOf: spareCanvas, smallOf: glassSmall })) {
				drawGlassByStrips(ctx, layer.glass, { source, small, smaller, view });
			}
		} else if (layer.prints) {
			drawPrints(ctx, layer.prints, from.canvas, rect, view, drawnAt);
		} else {
			ctx.drawImage(
				from.canvas,
				0,
				0,
				rect.width / from.shrink,
				rect.height / from.shrink,
				rect.x,
				rect.y,
				rect.width,
				rect.height,
			);
		}

		ctx.restore();
	}
};

/** Glass where no graphics card draws it: as small as what's behind it is, and put on the canvas from there. */
const drawGlassByStrips = (
	ctx: TContext,
	glass: IGlassPane,
	{
		source,
		small,
		smaller,
		view,
	}: { source: HTMLCanvasElement; small: IRect; smaller: number; view: TMatrix },
) => {
	const { width, height } = ctx.canvas;
	const onto = smaller > 1 ? layerOf(GLASS_USES.whole, width / smaller, height / smaller) : null;
	const drawn = onto?.ctx ?? ctx;
	const seenFrom = onto ? multiply([1 / smaller, 0, 0, 1 / smaller, 0, 0], view) : view;

	if (onto) {
		onto.ctx.setTransform(1, 0, 0, 1, 0, 0);
		onto.ctx.clearRect(0, 0, onto.canvas.width, onto.canvas.height);
	}

	drawByStrips(drawn, glass, {
		source,
		rect: small,
		view: seenFrom,
		spareOf: (use, at) => layerOf(GLASS_USES[use], at.width, at.height),
	});
	drawRun(drawn, lightOnGlass(glass), seenFrom, 0);

	if (onto) {
		ctx.drawImage(onto.canvas, 0, 0, width / smaller, height / smaller, 0, 0, width, height);
	}
};

/**
 * Draws shapes as `drawRun()` does, with those that stand still put back from the frame before.
 * `within` draws inside the artboard: a run is cut off there as it's drawn, not as it's put back,
 * since a canvas smooths edges another way where it cuts.
 */
const drawWithStillRuns = (
	ctx: TContext,
	groups: IDrawGroup[],
	view: TMatrix,
	keep: IStillRuns,
	within: (onto: TContext, draw: () => void) => void,
) => {
	const drawOnto = (onto: TContext, from: number, to: number) =>
		within(onto, () => drawRun(onto, groups.slice(from, to), view, 0));
	// Small rows lie under each other (see `drawRun()`), so no part of them is a picture of its own.
	const keys = groups.map((group) => (hasSmallRows(group, view, 0) ? null : stillKeyOf(group)));
	const { width, height } = ctx.canvas;
	const isSameView = keep.view?.every((value, i) => value === view[i]) ?? false;
	const known = isSameView ? keep.runs : [];
	const runs: IStillRun[] = [];
	const seen = new Map<string, number>();

	for (const key of keys) {
		if (key !== null) {
			seen.set(key, isSameView ? (keep.seen.get(key) ?? 0) + 1 : 1);
		}
	}

	const isStill = (at: number) => {
		const key = keys[at];

		return key !== null && key !== undefined && (seen.get(key) ?? 0) > STILL_FRAMES;
	};
	// What doesn't stand still is drawn as one run too, up to the next that does.
	let from = 0;
	const drawUpTo = (to: number) => {
		if (to > from) {
			drawOnto(ctx, from, to);
		}
	};

	for (let at = 0; at < groups.length; ) {
		let end = at;

		while (isStill(end)) {
			end += 1;
		}

		if (end - at < SHORTEST_RUN) {
			at = Math.max(end, at + 1);
			continue;
		}

		drawUpTo(at);
		const key = keys.slice(at, end).join();
		let run = known.find(
			({ key: own, layer }) =>
				own === key && layer.canvas.width === width && layer.canvas.height === height,
		);

		if (!run) {
			const layer = canvasOf(width, height);

			if (layer) {
				drawOnto(layer.ctx, at, end);
				run = { key, layer };
			}
		}

		if (run) {
			runs.push(run);
			ctx.save();
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.drawImage(run.layer.canvas, 0, 0);
			ctx.restore();
		} else {
			drawOnto(ctx, at, end);
		}

		at = end;
		from = end;
	}

	drawUpTo(groups.length);

	for (const { layer } of keep.runs.filter((run) => !runs.includes(run))) {
		layer.canvas.width = 0;
		layer.canvas.height = 0;
	}

	keep.view = view;
	keep.runs = runs;
	keep.seen = seen;
};

interface IDrawOptions {
	/** Nothing is drawn outside the artboard: what exports want, and the editor doesn't. */
	clipsToArtboard: boolean;
	/**
	 * Where a canvas drawn again and again (the editor's) keeps groups' pieces between frames:
	 * a group that glows, fades or blends is then put back from them while what it draws and
	 * the zoom stay the same, as when the view moves or something else is edited or plays.
	 * Exports draw once and keep nothing.
	 */
	keptLayers?: ILayerKeep;
	/**
	 * Where a canvas that plays a pattern keeps what stands still in it. Only for playing: put back
	 * from a picture of its own, an edge's color can come out a few 255ths away.
	 */
	stillRuns?: IStillRuns;
}

/** Draws the list with `view` taking document space to the canvas's pixels. */
export const drawDisplayList = (
	ctx: TContext,
	list: IDisplayList,
	view: TMatrix,
	options: IDrawOptions,
) => {
	const within = (onto: TContext, draw: () => void) => {
		onto.save();

		if (options.clipsToArtboard) {
			onto.setTransform(...view);
			onto.beginPath();
			onto.rect(0, 0, list.width, list.height);
			onto.clip();
		}

		draw();
		onto.restore();
	};
	keeping = options.keptLayers ?? null;

	try {
		const { stillRuns } = options;

		if (stillRuns) {
			within(ctx, () => drawItems(ctx, list.backdrop, view));
			drawWithStillRuns(ctx, list.groups, view, stillRuns, within);
		} else {
			within(ctx, () => {
				drawItems(ctx, list.backdrop, view);
				drawRun(ctx, list.groups, view, 0);
			});
		}
	} finally {
		keeping = null;
	}
};

/** A canvas of `width` × `height` pixels with the list drawn to fill it. */
export const renderToCanvas = (list: IDisplayList, scale: number): HTMLCanvasElement => {
	const canvas = spareCanvas();
	canvas.width = Math.max(Math.round(list.width * scale), 1);
	canvas.height = Math.max(Math.round(list.height * scale), 1);
	const ctx = contextOf(canvas);

	if (ctx) {
		drawDisplayList(ctx, list, [scale, 0, 0, scale, 0, 0], { clipsToArtboard: true });
	}

	return canvas;
};
