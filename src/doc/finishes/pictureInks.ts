import { boxOfSheet, inkPicture } from "#/doc/look/marbled/inkPicture";
import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { parseColor } from "#/lib/color";
import { applyMatrix, clamp, invert, scaleOf, TAU, type TMatrix, type TVec } from "#/lib/math";

import { type IPen, type TPath, walkPath } from "../geometry/path";
import { type TBlend } from "../schema/look";
import { type TGradientStop } from "../schema/paint";

export const blended = (blend: TBlend, under: number, over: number) => {
	switch (blend) {
		case "multiply":
			return under * over;
		case "screen":
			return under + over - under * over;
		case "overlay":
			return under < 0.5 ? 2 * under * over : 1 - 2 * (1 - under) * (1 - over);
		default:
			return over;
	}
};

/** The colors of a gradient's stops at 256 places along it, four numbers each. */
const rampOf = (stops: TGradientStop[]) => {
	const sorted = [...stops]
		.sort((a, b) => a.offset - b.offset)
		.map(({ offset, color }) => ({ offset, ...parseColor(color) }));
	const ramp = new Float32Array(256 * 4);
	let next = 0;

	for (let i = 0; i < 256; i++) {
		const at = i / 255;

		while (next < sorted.length - 1 && sorted[next].offset < at) {
			next++;
		}

		const [from, to] = [sorted[Math.max(next - 1, 0)], sorted[next]];
		const t =
			to.offset > from.offset ? clamp((at - from.offset) / (to.offset - from.offset), 0, 1) : 1;
		ramp[i * 4] = (from.r + (to.r - from.r) * t) / 255;
		ramp[i * 4 + 1] = (from.g + (to.g - from.g) * t) / 255;
		ramp[i * 4 + 2] = (from.b + (to.b - from.b) * t) / 255;
		ramp[i * 4 + 3] = from.a + (to.a - from.a) * t;
	}

	return ramp;
};

/** Writes the color a paint has at a place into `ink`; null for what's too fine to be seen from afar. */
export const inkOf = (
	paint: TResolvedPaint,
	toGrid: TMatrix,
	ink: Float32Array,
): ((x: number, y: number) => void) | null => {
	const isGrain = paint.kind === "grain";

	if (paint.kind === "solid" || isGrain) {
		const color = isGrain ? paint.backgroundColor : paint.color;

		if (!color) {
			return null;
		}

		const { r, g, b, a } = parseColor(color);
		ink.set([r / 255, g / 255, b / 255, a]);

		return () => undefined;
	}

	if (paint.kind === "specks" || paint.kind === "pixels") {
		// A pixel picture is plain lines by now (`withFlatPixels()`).
		return null;
	}

	const [a, b, c, d, e, f] = invert(toGrid);

	if (paint.kind === "marbled") {
		const box = boxOfSheet(paint);
		// As many pixels as places are asked for, so none is worked out twice or passed over.
		const { width, height, data } = inkPicture(
			paint,
			Math.max(box.width, box.height) * scaleOf(toGrid),
		);

		return (px, py) => {
			const x = a * (px + 0.5) + c * (py + 0.5) + e;
			const y = b * (px + 0.5) + d * (py + 0.5) + f;
			const column = clamp(Math.floor(((x - box.x) / box.width) * width), 0, width - 1);
			const row = clamp(Math.floor(((y - box.y) / box.height) * height), 0, height - 1);
			const at = (row * width + column) * 4;

			for (let k = 0; k < 4; k++) {
				ink[k] = data[at + k] / 255;
			}
		};
	}

	const ramp = rampOf(paint.stops);
	/** The ramp's color so far along it. */
	const take = (along: number) => {
		const at = clamp(Math.round(along * 255), 0, 255) * 4;
		ink[0] = ramp[at];
		ink[1] = ramp[at + 1];
		ink[2] = ramp[at + 2];
		ink[3] = ramp[at + 3];
	};

	// Asked for every place of every gradient, so each kind is worked out by itself, without a list.
	if (paint.kind === "linear") {
		const { x1, y1 } = paint;
		const dx = paint.x2 - x1;
		const dy = paint.y2 - y1;
		const long = dx * dx + dy * dy || 1;

		return (px, py) => {
			const x = a * (px + 0.5) + c * (py + 0.5) + e;
			const y = b * (px + 0.5) + d * (py + 0.5) + f;
			take(((x - x1) * dx + (y - y1) * dy) / long);
		};
	}

	const { cx, cy } = paint;

	if (paint.kind === "radial") {
		const reach = paint.r || 1;

		return (px, py) => {
			const dx = a * (px + 0.5) + c * (py + 0.5) + e - cx;
			const dy = b * (px + 0.5) + d * (py + 0.5) + f - cy;
			take(Math.sqrt(dx * dx + dy * dy) / reach);
		};
	}

	const { angle } = paint;

	return (px, py) => {
		const dx = a * (px + 0.5) + c * (py + 0.5) + e - cx;
		const dy = b * (px + 0.5) + d * (py + 0.5) + f - cy;
		const turn = (Math.atan2(dy, dx) - angle) / TAU;
		take(turn - Math.floor(turn));
	};
};

export const sortUpward = (numbers: number[]) => {
	if (numbers.length > 24) {
		const sorted = Float64Array.from(numbers).sort();

		for (let i = 0; i < sorted.length; i++) {
			numbers[i] = sorted[i];
		}

		return;
	}

	for (let i = 1; i < numbers.length; i++) {
		const one = numbers[i];
		let at = i;

		while (at > 0 && numbers[at - 1] > one) {
			numbers[at] = numbers[at - 1];
			at--;
		}

		numbers[at] = one;
	}
};

export const runsOf = (path: TPath, toGrid: TMatrix): { points: TVec[]; isClosed: boolean }[] => {
	const runs: { points: TVec[]; isClosed: boolean }[] = [];
	let last: TVec = [0, 0];
	const at = (x: number, y: number) => applyMatrix(toGrid, [x, y]);
	const add = (spot: TVec) => {
		runs.at(-1)?.points.push(spot);
		last = spot;
	};
	const pen: IPen = {
		move: (x, y) => {
			last = at(x, y);
			runs.push({ points: [last], isClosed: false });
		},
		line: (x, y) => add(at(x, y)),
		curve: (x1, y1, x2, y2, x, y) => {
			const [p, a, b, q] = [last, at(x1, y1), at(x2, y2), at(x, y)];
			const far =
				Math.abs(a[0] - p[0]) +
				Math.abs(a[1] - p[1]) +
				Math.abs(q[0] - b[0]) +
				Math.abs(q[1] - b[1]);
			const count = clamp(Math.ceil(Math.sqrt(far)), 1, 12);

			for (let i = 1; i <= count; i++) {
				const t = i / count;
				const u = 1 - t;
				const [k0, k1, k2, k3] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
				add([
					k0 * p[0] + k1 * a[0] + k2 * b[0] + k3 * q[0],
					k0 * p[1] + k1 * a[1] + k2 * b[1] + k3 * q[1],
				]);
			}
		},
		close: () => {
			const run = runs.at(-1);

			if (run) {
				run.isClosed = true;
				last = run.points[0];
				runs.push({ points: [last], isClosed: false });
			}
		},
		circle: (x, y, r) => {
			const count = clamp(Math.ceil(r * scaleOf(toGrid) * 2), 8, 40);
			runs.push({
				points: Array.from({ length: count }, (_, i) =>
					at(x + r * Math.cos((i / count) * TAU), y + r * Math.sin((i / count) * TAU)),
				),
				isClosed: true,
			});
		},
		rect: (x, y, width, height) =>
			runs.push({
				points: [at(x, y), at(x + width, y), at(x + width, y + height), at(x, y + height)],
				isClosed: true,
			}),
		pill: (x, y, width, height) => {
			const [w, h] = [width / 2, height / 2];
			const cut = Math.min(w, h) * 0.6;
			runs.push({
				points: [
					at(x - w + cut, y - h),
					at(x + w - cut, y - h),
					at(x + w, y - h + cut),
					at(x + w, y + h - cut),
					at(x + w - cut, y + h),
					at(x - w + cut, y + h),
					at(x - w, y + h - cut),
					at(x - w, y - h + cut),
				],
				isClosed: true,
			});
		},
		row: (from, to, y) => runs.push({ points: [at(from, y), at(to, y)], isClosed: false }),
	};
	walkPath(path, pen);

	return runs;
};
