import {
	clearOf,
	glassPasses,
	type IGlassPane,
	type IGlassStrip,
	mirrorsOf,
	type TGlassLight,
} from "#/doc/finishes/finishGlass";
import { applyMatrix, invert, lerp, multiply, scaleOf, type TMatrix, type TVec } from "#/lib/math";

import { type IRect, type TContext } from "./context";
import { type ILayer } from "./layers";

/**
 * Draws what's behind a pane of ribbed glass (`doc/finishes/finishGlass.ts`): a picture already drawn is
 * copied over in strips, as wide or narrow as each shows it. This is for browsers that have no
 * graphics card to ask (`glassShader.ts`), and leaves the light on the ribs to be drawn over it.
 */

const TINTS: Record<Exclude<TGlassLight, "all">, string> = {
	red: "#ff0000",
	green: "#00ff00",
	blue: "#0000ff",
};

/** What this draws on by the way: spare canvases of its own, at least so large. */
export type TSpareOf = (use: "seen" | "blurred" | "tinted" | "through", at: IRect) => ILayer | null;

interface IBehind {
	/** The picture, its corner at the corner of this canvas. */
	source: HTMLCanvasElement;
	/** Where on the canvas drawn to that is. */
	rect: IRect;
	view: TMatrix;
	spareOf: TSpareOf;
}

/** How much smaller what's blurred can be drawn without it showing, and quicker for it. */
const shrinkFor = (blur: number, canBlur: boolean) => {
	if (!canBlur) {
		// Without filters a picture made smaller and larger again is what blurs it.
		return Math.max(blur * 1.6, 1);
	}

	return blur >= 10 ? 4 : blur >= 3 ? 2 : 1;
};

const cleared = ({ ctx }: ILayer, width: number, height: number) => {
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.globalCompositeOperation = "source-over";
	ctx.globalAlpha = 1;
	ctx.filter = "none";
	ctx.clearRect(0, 0, Math.ceil(width) + 1, Math.ceil(height) + 1);

	return ctx;
};

const cornersOf = ({ x, y, width, height }: IRect): TVec[] => [
	[x, y],
	[x + width, y],
	[x + width, y + height],
	[x, y + height],
];

const boxOf = (corners: TVec[]): IRect => {
	const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
	const [x, y] = [Math.floor(Math.min(...xs)), Math.floor(Math.min(...ys))];

	return { x, y, width: Math.ceil(Math.max(...xs)) - x, height: Math.ceil(Math.max(...ys)) - y };
};

/**
 * Copies `seen` strip by strip. A strip's edges are put on whole pixels, and what it shows there is
 * what the glass shows at that very pixel, so there's no hairline between two and nothing steps.
 */
const copyStrips = (
	ctx: TContext,
	seen: HTMLCanvasElement,
	strips: IGlassStrip[],
	{
		at,
		height,
		shrink,
		onto,
		scale,
		offset,
	}: {
		/** What of the glass `seen` holds, and so much smaller. */
		at: IRect;
		height: number;
		shrink: number;
		/** Which pixels across are drawn. */
		onto: [number, number];
		/** From across the glass to pixels. */
		scale: number;
		offset: number;
	},
) => {
	const most = at.width / shrink;

	for (const { start, end, seenStart, seenEnd } of strips) {
		const [from, to] = [start * scale + offset, end * scale + offset];
		const left = Math.max(Math.round(from), onto[0]);
		const right = Math.min(Math.round(to), onto[1]);

		if (right <= left) {
			continue;
		}

		const seenAt = (x: number) =>
			(lerp(seenStart, seenEnd, (x - from) / (to - from)) * scale + offset - at.x) / shrink;
		const [one, other] = [seenAt(left), seenAt(right)];
		const low = Math.min(Math.max(Math.min(one, other), 0), most - 0.5);
		const high = Math.max(Math.min(Math.max(one, other), most), low + 0.5);

		if (other >= one) {
			ctx.drawImage(seen, low, 0, high - low, at.height / shrink, left, 0, right - left, height);
		} else {
			// Turned over: drawn the other way round, about its own middle.
			ctx.save();
			ctx.translate(left + right, 0);
			ctx.scale(-1, 1);
			ctx.drawImage(seen, low, 0, high - low, at.height / shrink, left, 0, right - left, height);
			ctx.restore();
		}
	}
};

/** The picture as it is, where there's no glass in front of it. */
const drawClear = (
	ctx: TContext,
	pane: IGlassPane,
	{ source, rect, view }: Pick<IBehind, "source" | "rect" | "view">,
) => {
	const { isSolid, matrix, bounds } = pane;
	ctx.save();

	if (!isSolid) {
		// The glass would show it a second time through what's see-through; a solid one it covers.
		const { a, b, c, d, e, f } = ctx.getTransform();
		ctx.setTransform(...multiply(view, matrix));
		ctx.beginPath();

		for (const [from, to] of clearOf(pane)) {
			ctx.rect(from, bounds.minY, to - from, bounds.maxY - bounds.minY);
		}

		ctx.clip();
		ctx.setTransform(a, b, c, d, e, f);
	}

	const [w, h] = [Math.ceil(rect.width), Math.ceil(rect.height)];
	ctx.drawImage(source, 0, 0, w, h, rect.x, rect.y, w, h);
	ctx.restore();
};

export const drawByStrips = (
	ctx: TContext,
	pane: IGlassPane,
	{ source, rect, view, spareOf }: IBehind,
) => {
	const passes = glassPasses(pane);
	const scale = scaleOf(multiply(view, pane.matrix));
	const toCanvas = multiply(view, pane.matrix);
	// Pixels as large as the canvas's, lying the way the glass does.
	const turned = multiply(toCanvas, [1 / scale, 0, 0, 1 / scale, 0, 0]);
	const isUpright = Math.abs(turned[1]) < 1e-9 && turned[0] > 0 && turned[3] > 0;
	/** From the canvas's pixels to those of the glass. */
	const intoGlass: TMatrix = isUpright ? [1, 0, 0, 1, 0, 0] : invert(turned);
	const offset = isUpright ? toCanvas[4] : 0;
	const { width, height } = ctx.canvas;
	const reach = Math.ceil(pane.reach * scale) + 2;
	// What of the picture shows at all, then what's drawn of the glass there.
	const left = Math.max(rect.x, 0);
	const top = Math.max(rect.y, 0);
	const shown = boxOf(
		cornersOf({
			x: left,
			y: top,
			width: Math.min(rect.x + rect.width, width) - left,
			height: Math.min(rect.y + rect.height, height) - top,
		}).map((corner) => applyMatrix(intoGlass, corner)),
	);

	if (shown.width <= 0 || shown.height <= 0) {
		return;
	}

	const blur = (pane.blur / 2) * scale;
	const canBlur = typeof ctx.filter === "string";
	const shrink = blur > 0.1 ? shrinkFor(blur, canBlur) : 1;
	const bleed = blur > 0.1 ? Math.ceil(blur * 3) : 0;
	const at: IRect = {
		x: shown.x - reach,
		y: shown.y - bleed,
		width: shown.width + reach * 2,
		height: shown.height + bleed * 2,
	};
	const small: IRect = { x: 0, y: 0, width: at.width / shrink, height: at.height / shrink };
	const first = spareOf("seen", small);

	if (!first) {
		return;
	}

	// The picture as the glass lies, and past its edges the picture again, mirrored.
	const ontoSeen = multiply(
		[1 / shrink, 0, 0, 1 / shrink, -at.x / shrink, -at.y / shrink],
		intoGlass,
	);
	const onSeen = cleared(first, small.width, small.height);
	onSeen.imageSmoothingEnabled = true;
	const back = invert(view);
	const seenBox = { ...small, width: Math.ceil(small.width), height: Math.ceil(small.height) };

	for (const mirror of [null, ...mirrorsOf(pane)]) {
		const placed = mirror ? multiply(ontoSeen, multiply(multiply(view, mirror), back)) : ontoSeen;
		// Nothing of a mirrored one may be in sight: most often only two or three of the eight are.
		const place = boxOf(cornersOf(rect).map((corner) => applyMatrix(placed, corner)));

		if (
			place.x >= seenBox.width ||
			place.y >= seenBox.height ||
			place.x + place.width <= 0 ||
			place.y + place.height <= 0
		) {
			continue;
		}

		onSeen.setTransform(...placed);
		const [w, h] = [Math.ceil(rect.width), Math.ceil(rect.height)];
		onSeen.drawImage(source, 0, 0, w, h, rect.x, rect.y, w, h);
	}

	let seen = first.canvas;

	if (blur > 0.1 && canBlur) {
		const blurred = spareOf("blurred", small);

		if (blurred) {
			const onBlurred = cleared(blurred, small.width, small.height);
			onBlurred.filter = `blur(${(blur / shrink).toFixed(2)}px)`;
			onBlurred.drawImage(
				seen,
				0,
				0,
				seenBox.width,
				seenBox.height,
				0,
				0,
				seenBox.width,
				seenBox.height,
			);
			onBlurred.filter = "none";
			seen = blurred.canvas;
		}
	}

	// Straight onto the canvas where the glass stands upright on it, and the first of its colors hides
	// what was there.
	const isDirect = isUpright && (passes.length === 1 || pane.isSolid);
	const through = isDirect ? null : spareOf("through", { ...shown, x: 0, y: 0 });

	if (!isDirect && !through) {
		return;
	}

	const strip = {
		at,
		height: shown.height,
		shrink,
		scale,
	};
	const rowOf = bleed / shrink;
	const copy = (onto: TContext, from: HTMLCanvasElement, strips: IGlassStrip[], x: number) => {
		onto.save();

		if (rowOf > 0) {
			// Rows past the top and bottom are there only to be blurred in.
			onto.beginPath();
			onto.rect(shown.x - x, 0, shown.width, shown.height);
			onto.clip();
		}

		onto.translate(0, -bleed);
		copyStrips(onto, from, strips, {
			...strip,
			at: { ...at, x: at.x - x },
			height: at.height,
			onto: [shown.x - x, shown.x - x + shown.width],
			offset: offset - x,
		});
		onto.restore();
	};
	/** The glass drawn on a canvas, a light at a time, `x` and `y` being the corner of what's drawn. */
	const drawPasses = (onto: TContext, x: number) => {
		passes.forEach(({ light, strips }, i) => {
			if (light === "all") {
				copy(onto, seen, strips, x);

				return;
			}

			const tinted = spareOf("tinted", small);

			if (!tinted) {
				return;
			}

			const onTinted = cleared(tinted, small.width, small.height);
			const { width: w, height: h } = seenBox;
			onTinted.drawImage(seen, 0, 0, w, h, 0, 0, w, h);
			onTinted.globalCompositeOperation = "multiply";
			onTinted.fillStyle = TINTS[light];
			onTinted.fillRect(0, 0, w, h);

			if (!pane.isSolid) {
				onTinted.globalCompositeOperation = "destination-in";
				onTinted.drawImage(seen, 0, 0, w, h, 0, 0, w, h);
			}

			onto.save();
			onto.globalCompositeOperation = i === 0 ? "source-over" : "lighter";
			copy(onto, tinted.canvas, strips, x);
			onto.restore();
		});
	};

	if (through) {
		drawPasses(cleared(through, shown.width, shown.height), shown.x);
	}

	if (clearOf(pane).length > 0) {
		drawClear(ctx, pane, { source, rect, view });
	}

	ctx.save();

	if (through) {
		const { width: w, height: h } = shown;
		ctx.setTransform(...(isUpright ? ([1, 0, 0, 1, 0, 0] as TMatrix) : turned));
		ctx.drawImage(through.canvas, 0, 0, w, h, shown.x, shown.y, w, h);
	} else {
		ctx.translate(0, shown.y);
		drawPasses(ctx, 0);
	}

	ctx.restore();
};
