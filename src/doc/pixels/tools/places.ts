import { ditherAt } from "../field";
import { SHADES } from "../ramps";

import type { IBrushTip, ICanvas } from "./canvas";

export type TSpot = readonly [x: number, y: number];

/** Every pixel of a disc, from its middle, and how far out each is: 1 is its edge. */
export const inDisc = (size: number, visit: (x: number, y: number, out: number) => void) => {
	const r = size / 2;
	const o = size % 2 ? 0 : 0.5;
	for (let y = -Math.ceil(r); y <= r; y++) {
		for (let x = -Math.ceil(r); x <= r; x++) {
			const d = Math.hypot(x + o, y + o);
			if (d <= r || (size <= 1 && !x && !y)) {
				visit(x, y, d / Math.max(r, 0.5));
			}
		}
	}
};

/** Every pixel of a brush's tip, from the one it's held at, and how far out each is: 1 is its edge. */
export const visitTip = (
	{ size, shape }: Pick<IBrushTip, "size" | "shape">,
	visit: (x: number, y: number, out: number) => void,
) => {
	if (shape === "round") {
		inDisc(size, (x, y, out) => {
			// Three wide and round is a plus: with its corners it would be the square one.
			if (size !== 3 || !x || !y) {
				visit(x, y, out);
			}
		});
		return;
	}
	const start = -Math.floor(size / 2);
	const o = size % 2 ? 0 : 0.5;
	for (let y = start; y < start + size; y++) {
		for (let x = start; x < start + size; x++) {
			visit(x, y, Math.max(Math.abs(x + o), Math.abs(y + o)) / Math.max(size / 2, 0.5));
		}
	}
};

/** Whether a brush paints this place, so far out from its middle: all of it where it's hard, dots past that. */
export const isInked = (x: number, y: number, out: number, hardness: number) =>
	out <= hardness || ditherAt(x, y) < (1.02 - out) / (1.02 - Math.min(hardness, 1));

/** The pixels a brush of one's own shape and hardness paints, held at a place. */
export const inTip = (
	{ options: { size, tipShape, hardness } }: ICanvas,
	x: number,
	y: number,
	visit: (x: number, y: number) => void,
) =>
	visitTip({ size, shape: tipShape }, (u, v, out) => {
		if (isInked(x + u, y + v, out, hardness)) {
			visit(x + u, y + v);
		}
	});

/** Every pixel of a line one pixel wide, no corner doubled. */
export const alongLine = (
	[ax, ay]: TSpot,
	[bx, by]: TSpot,
	visit: (x: number, y: number) => void,
) => {
	const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
	for (let i = 0; i <= steps; i++) {
		const t = steps ? i / steps : 0;
		visit(Math.round(ax + (bx - ax) * t), Math.round(ay + (by - ay) * t));
	}
};

/** What's joined to a place and the same as it. */
export const alike = (
	canvas: ICanvas,
	x: number,
	y: number,
	visit: (x: number, y: number) => void,
	isAlike?: (x: number, y: number) => boolean,
) => {
	const value = canvas.at(x, y);
	const same = isAlike ?? ((u: number, v: number) => canvas.at(u, v) === value);
	const left: TSpot[] = [[x, y]];
	while (left.length > 0) {
		const [u, v] = left.pop() ?? [0, 0];
		if (same(u, v) && canvas.isFirst(u, v)) {
			visit(u, v);
			left.push([u + 1, v], [u - 1, v], [u, v + 1], [u, v - 1]);
		}
	}
};

/** What's joined to a place in small steps: the same material, no more than a shade from one pixel to the next, so a dithered sky is one and a dark line still stops it. */
export const joined = (
	canvas: ICanvas,
	x: number,
	y: number,
	visit: (x: number, y: number) => void,
) => {
	const left: (readonly [number, number, number])[] = [[x, y, canvas.at(x, y)]];
	while (left.length > 0) {
		const [u, v, from] = left.pop() ?? [0, 0, -1];
		const value = canvas.at(u, v);
		if (
			(value < 0
				? value === from
				: from >= 0 &&
					Math.floor(value / SHADES) === Math.floor(from / SHADES) &&
					Math.abs(value - from) <= 1) &&
			canvas.isFirst(u, v)
		) {
			visit(u, v);
			left.push([u + 1, v, value], [u - 1, v, value], [u, v + 1, value], [u, v - 1, value]);
		}
	}
};

export const boxBetween = ([ax, ay]: TSpot, [bx, by]: TSpot) => ({
	x: (ax + bx) / 2,
	y: Math.max(ay, by),
	w: Math.abs(bx - ax) + 1,
	h: Math.abs(by - ay) + 1,
});
export const NEIGHBORS: readonly TSpot[] = [
	[1, 0],
	[-1, 0],
	[0, 1],
	[0, -1],
];
