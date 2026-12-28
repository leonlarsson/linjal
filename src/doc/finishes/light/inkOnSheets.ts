import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { parseColor } from "#/lib/color";
import { invert, multiply, type TMatrix } from "#/lib/math";

import type { IDrawLayer } from "../../display/drawList";
import type { TBlend } from "../../schema/look";
import { blended, inkOf } from "../pictureInks";

import type { TCover } from "./cover";
import { type IMask, shareIn } from "./masks";
import type { ISheet, TSheets } from "./sheets";

const NOTHING = 1 / 512;

/** Puts color down on sheets: a paint where a path covers it, or another sheet. */
export const makeInk = (
	{ width, height, matrix }: { width: number; height: number; matrix: TMatrix },
	{ cover, met, wipeCover }: TCover,
	{ use }: TSheets,
) => {
	const ink = new Float32Array(4);
	/** Puts the color in `ink` down on a place. */
	const put = (data: Float32Array, at: number, share: number, blend: TBlend) => {
		const alpha = ink[3] * share;

		if (alpha < NOTHING) {
			return;
		}

		const under = data[at + 3];

		if (blend === "normal") {
			const left = 1 - alpha;
			data[at] = ink[0] * alpha + data[at] * left;
			data[at + 1] = ink[1] * alpha + data[at + 1] * left;
			data[at + 2] = ink[2] * alpha + data[at + 2] * left;
			data[at + 3] = under + alpha * (1 - under);

			return;
		}

		for (let i = 0; i < 3; i++) {
			const [below, over] = [data[at + i], ink[i]];
			data[at + i] =
				blend === "add"
					? Math.min(over * alpha + below, 1)
					: over * alpha * (1 - under) +
						below * (1 - alpha) +
						alpha * under * blended(blend, under > 0 ? below / under : 0, over);
		}

		data[at + 3] = blend === "add" ? Math.min(under + alpha, 1) : under + alpha * (1 - under);
	};

	const putCovered = (
		sheet: ISheet,
		paint: TResolvedPaint,
		toGrid: TMatrix,
		opacity: number,
		blend: TBlend,
		clips: IMask[],
	) => {
		const colorAt = inkOf(paint, toGrid, ink);

		if (colorAt && met.maxX > met.minX && met.maxY > met.minY) {
			for (let y = met.minY; y < met.maxY; y++) {
				for (let x = met.minX; x < met.maxX; x++) {
					const i = y * width + x;

					if (cover[i] === 0) {
						continue;
					}

					let share = Math.min(cover[i], 1) * opacity;

					for (const clip of clips) {
						share *= shareIn(clip, x, y);
					}

					if (share > 0) {
						colorAt(x, y);
						put(sheet.data, i * 4, share, blend);
					}
				}
			}

			use(sheet, met.minX, met.minY, met.maxX, met.maxY);
		}

		wipeCover();
	};

	const putSheet = (
		sheet: ISheet,
		over: ISheet,
		opacity: number,
		blend: TBlend,
		clips: IMask[],
		color: string | null = null,
	) => {
		const own = color ? parseColor(color) : null;

		for (let y = over.minY; y < over.maxY; y++) {
			for (let x = over.minX; x < over.maxX; x++) {
				const i = y * width + x;
				const alpha = over.data[i * 4 + 3];

				if (alpha < NOTHING) {
					continue;
				}

				let share = opacity;

				for (const clip of clips) {
					share *= shareIn(clip, x, y);
				}

				if (own) {
					ink.set([own.r / 255, own.g / 255, own.b / 255]);
				} else {
					for (let k = 0; k < 3; k++) {
						ink[k] = Math.min(over.data[i * 4 + k] / alpha, 1);
					}
				}

				ink[3] = alpha;
				put(sheet.data, i * 4, share, blend);
			}
		}

		use(sheet, over.minX, over.minY, over.maxX, over.maxY);
	};

	const putPrints = (sheet: ISheet, over: ISheet, layer: IDrawLayer, clips: IMask[]) => {
		const back = invert(matrix);

		for (const { matrix: moved, curves } of layer.prints ?? []) {
			const [a, b, c, d, e, f] = invert(multiply(multiply(matrix, moved), back));

			for (let y = 0; y < height; y++) {
				for (let x = 0; x < width; x++) {
					const [px, py] = [x + 0.5, y + 0.5];
					const [fromX, fromY] = [Math.floor(a * px + c * py + e), Math.floor(b * px + d * py + f)];

					if (fromX < 0 || fromY < 0 || fromX >= width || fromY >= height) {
						continue;
					}

					const from = (fromY * width + fromX) * 4;
					const alpha = over.data[from + 3];

					if (alpha < NOTHING) {
						continue;
					}

					const i = y * width + x;
					let share = layer.opacity;

					for (const clip of clips) {
						share *= shareIn(clip, x, y);
					}

					for (let k = 0; k < 3; k++) {
						const curve = curves[k];
						const at = Math.min(over.data[from + k] / alpha, 1) * (curve.length - 1);
						const low = Math.floor(at);
						ink[k] = curve[low] + ((curve[low + 1] ?? curve[low]) - curve[low]) * (at - low);
					}

					ink[3] = alpha;
					put(sheet.data, i * 4, share, layer.blend);
				}
			}
		}

		use(sheet, 0, 0, width, height);
	};

	return { putCovered, putSheet, putPrints };
};
