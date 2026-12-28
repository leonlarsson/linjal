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

type TTip = Pick<IBrushTip, "size" | "shape">;
/** Each pixel's place and how far out it is, one after another. */
type TTipSpots = Float32Array;

const spotsOfTip = ({ size, shape }: TTip): TTipSpots => {
	const spots: number[] = [];

	if (shape === "round") {
		inDisc(size, (x, y, out) => {
			// Three wide and round is a plus: with its corners it would be the square one.
			if (size !== 3 || !x || !y) {
				spots.push(x, y, out);
			}
		});

		return Float32Array.from(spots);
	}

	const start = -Math.floor(size / 2);
	const o = size % 2 ? 0 : 0.5;

	for (let y = start; y < start + size; y++) {
		for (let x = start; x < start + size; x++) {
			spots.push(x, y, Math.max(Math.abs(x + o), Math.abs(y + o)) / Math.max(size / 2, 0.5));
		}
	}

	return Float32Array.from(spots);
};

/** The tips used last, since a stroke has the same one, or a pen's few, at every dab. */
const knownTips = new Map<string, TTipSpots>();
const MOST_KNOWN_TIPS = 8;

/** Every pixel of a brush's tip, from the one it's held at, and how far out each is: 1 is its edge. */
export const visitTip = (tip: TTip, visit: (x: number, y: number, out: number) => void) => {
	const key = `${tip.shape} ${tip.size}`;
	let spots = knownTips.get(key);

	if (!spots) {
		spots = spotsOfTip(tip);

		if (knownTips.size >= MOST_KNOWN_TIPS) {
			knownTips.clear();
		}

		knownTips.set(key, spots);
	}

	for (let i = 0; i < spots.length; i += 3) {
		visit(spots[i], spots[i + 1], spots[i + 2]);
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

/**
 * Everything joined to a place, each pixel once. `leadsTo` says whether one goes on from a color to the
 * place beside it. Places wait as single numbers: a large picture has a million of them.
 */
const flood = (
	canvas: ICanvas,
	x: number,
	y: number,
	visit: (x: number, y: number) => void,
	leadsTo: (from: number, x: number, y: number) => boolean,
) => {
	const { width } = canvas;
	const left: number[] = [];
	const goTo = (from: number, u: number, v: number) => {
		if (leadsTo(from, u, v) && canvas.isFirst(u, v)) {
			visit(u, v);
			left.push(v * width + u);
		}
	};
	goTo(canvas.at(x, y), x, y);

	for (let i = left.pop(); i !== undefined; i = left.pop()) {
		const u = i % width;
		const v = (i - u) / width;
		const from = canvas.at(u, v);
		goTo(from, u + 1, v);
		goTo(from, u - 1, v);
		goTo(from, u, v + 1);
		goTo(from, u, v - 1);
	}
};

/** What's joined to a place and the same as it. */
export const alike = (
	canvas: ICanvas,
	x: number,
	y: number,
	visit: (x: number, y: number) => void,
	isAlike: (x: number, y: number) => boolean = (u, v) => canvas.at(u, v) === canvas.at(x, y),
) => flood(canvas, x, y, visit, (_, u, v) => isAlike(u, v));

/** What's joined to a place in small steps: the same material, no more than a shade from one pixel to the next, so a dithered sky is one and a dark line still stops it. */
export const joined = (
	canvas: ICanvas,
	x: number,
	y: number,
	visit: (x: number, y: number) => void,
) =>
	flood(canvas, x, y, visit, (from, u, v) => {
		const value = canvas.at(u, v);

		if (value < 0 || from < 0) {
			return value === from;
		}

		return Math.floor(value / SHADES) === Math.floor(from / SHADES) && Math.abs(value - from) <= 1;
	});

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
