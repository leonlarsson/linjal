import type { IGlassMore, IGlassPane } from "#/doc/finishes/finishGlass";
import { SHADE_COLOR } from "#/doc/finishes/finishGlass";
import { seenAt } from "#/doc/finishes/glass/seenAt";
import { parseColor } from "#/lib/color";
import { applyMatrix, invert, lerp, multiply, scaleOf, type TMatrix } from "#/lib/math";

import { type IRect, spareCanvas, type TContext } from "./context";

/**
 * Glass cut into pieces where no graphics card draws it: each pixel looked up by itself.
 * Slow, so it's worked out no finer than `MOST_WORKED` and made larger from there.
 */

const MOST_WORKED = 1_600_000;

let small: HTMLCanvasElement | null = null;

let worked: HTMLCanvasElement | null = null;

interface IBehindPixels {
	source: HTMLCanvasElement;
	/** Where the picture lies on the canvas, and how large `source` holds it. */
	rect: IRect;
	small: IRect;
	view: TMatrix;
}

export const drawByPixels = (
	ctx: TContext,
	pane: IGlassPane,
	more: IGlassMore,
	{ source, rect, small: held, view }: IBehindPixels,
	most = MOST_WORKED,
) => {
	const [left, top] = [Math.max(rect.x, 0), Math.max(rect.y, 0)];
	const width = Math.ceil(Math.min(rect.x + rect.width, ctx.canvas.width) - left);
	const height = Math.ceil(Math.min(rect.y + rect.height, ctx.canvas.height) - top);

	if (width <= 0 || height <= 0) {
		return;
	}

	const coarse = Math.max(1, Math.sqrt((width * height) / most));
	const [w, h] = [Math.ceil(width / coarse), Math.ceil(height / coarse)];
	const spread = (pane.blur / 2) * scaleOf(view);
	const shrink = Math.max(coarse, spread / 1.2);
	small ??= spareCanvas();
	worked ??= spareCanvas();
	const [sw, sh] = [
		Math.max(Math.ceil(rect.width / shrink), 1),
		Math.max(Math.ceil(rect.height / shrink), 1),
	];
	small.width = sw;
	small.height = sh;
	worked.width = w;
	worked.height = h;
	const onSmall = small.getContext("2d", { willReadFrequently: true });
	const onWorked = worked.getContext("2d");

	if (!onSmall || !onWorked) {
		return;
	}

	onSmall.imageSmoothingQuality = "high";

	if (spread > 0.1 && typeof onSmall.filter === "string") {
		onSmall.filter = `blur(${(spread / shrink).toFixed(2)}px)`;
	}

	onSmall.drawImage(source, 0, 0, Math.ceil(held.width), Math.ceil(held.height), 0, 0, sw, sh);
	const from = onSmall.getImageData(0, 0, sw, sh).data;
	const made = onWorked.createImageData(w, h);
	const { box, boxMatrix, matrix, bends, isSolid } = pane;
	const toGlass = multiply(invert(multiply(view, matrix)), [
		width / w,
		0,
		0,
		height / h,
		left,
		top,
	]);
	const boxed: TMatrix = [box.maxX - box.minX, 0, 0, box.maxY - box.minY, box.minX, box.minY];
	const toBox = multiply(invert(multiply(boxMatrix, boxed)), matrix);
	const toSmall = multiply(
		[
			sw / rect.width,
			0,
			0,
			sh / rect.height,
			(-rect.x * sw) / rect.width,
			(-rect.y * sh) / rect.height,
		],
		multiply(view, multiply(boxMatrix, boxed)),
	);
	const tint = parseColor(SHADE_COLOR);
	const tints = [tint.r / 255, tint.g / 255, tint.b / 255];
	const mirrored = (share: number) => 1 - Math.abs(1 - (((share % 2) + 2) % 2));
	/** A light of the picture at a place on the glass: 0 to 2 for red, green and blue, 3 for how solid. */
	const lookUp = (x: number, y: number, channels: number[], into: number[]) => {
		const [across, down] = applyMatrix(toBox, [x, y]);
		const [px, py] = applyMatrix(toSmall, [mirrored(across), mirrored(down)]);
		const [cx, cy] = [
			Math.min(Math.max(px - 0.5, 0), sw - 1),
			Math.min(Math.max(py - 0.5, 0), sh - 1),
		];
		const [x0, y0] = [Math.floor(cx), Math.floor(cy)];
		const [x1, y1] = [Math.min(x0 + 1, sw - 1), Math.min(y0 + 1, sh - 1)];
		const [tx, ty] = [cx - x0, cy - y0];

		for (const channel of channels) {
			into[channel] = lerp(
				lerp(from[(y0 * sw + x0) * 4 + channel], from[(y0 * sw + x1) * 4 + channel], tx),
				lerp(from[(y1 * sw + x0) * 4 + channel], from[(y1 * sw + x1) * 4 + channel], tx),
				ty,
			);
		}
	};
	const isParted = bends[0] !== bends[2];
	const one = [0, 0, 0, 0];

	for (let row = 0; row < h; row++) {
		for (let column = 0; column < w; column++) {
			const [x, y] = applyMatrix(toGlass, [column + 0.5, row + 0.5]);

			if (x < pane.start || x > pane.end) {
				continue;
			}

			const seen = seenAt(pane, more, x, y);

			if (isParted) {
				for (const channel of [0, 1, 2]) {
					const by = bends[channel];
					lookUp(
						x + seen.across * by + seen.strayX,
						y + seen.down * by + seen.strayY,
						channel === 1 ? [1, 3] : [channel],
						one,
					);
				}
			} else {
				lookUp(
					x + seen.across * bends[1] + seen.strayX,
					y + seen.down * bends[1] + seen.strayY,
					[0, 1, 2, 3],
					one,
				);
			}

			const at = (row * w + column) * 4;

			for (const channel of [0, 1, 2]) {
				const shaded = one[channel] * lerp(1, tints[channel], Math.min(seen.shade * pane.shade, 1));
				made.data[at + channel] = lerp(shaded, Math.min(shaded * 2, 255), seen.shine * pane.shine);
			}

			made.data[at + 3] = isSolid ? 255 : one[3];
		}
	}

	onWorked.putImageData(made, 0, 0);

	if (pane.start > pane.bounds.minX || pane.end < pane.bounds.maxX) {
		const [cw, ch] = [Math.ceil(held.width), Math.ceil(held.height)];
		ctx.drawImage(source, 0, 0, cw, ch, rect.x, rect.y, rect.width, rect.height);
	}

	ctx.imageSmoothingQuality = "high";
	ctx.drawImage(worked, 0, 0, w, h, left, top, width, height);
};
