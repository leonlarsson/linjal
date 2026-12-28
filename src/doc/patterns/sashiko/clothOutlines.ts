import { distance, lerpVec, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";

export type TBox = TPattern["box"];

/** A number from 0 to 1 for a few whole ones, the same every time: one stitch's own throw. */
export const noiseOf = (a: number, b: number, c: number, d: number) => {
	let hash = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
	hash = Math.imul(hash ^ (hash >>> 15), 0x7feb352d) ^ Math.imul(c + 0x3c6ef372, 0x165667b1);
	hash = Math.imul(hash ^ (hash >>> 13), 0x846ca68b) ^ Math.imul(d + 0x1b873593, 0x27d4eb2f);
	hash ^= hash >>> 16;
	hash = Math.imul(hash, 0x45d9f3b);
	hash ^= hash >>> 15;

	return (hash >>> 0) / 4294967296;
};

// ---- Lines and what keeps them in

/** A side of an outline: a place on it, which way is in, and how far in what's sewn has to stay. */
export interface ISide {
	on: TVec;
	inward: TVec;
	room: number;
}

/** What a stretch of a straight line has inside sides that all bulge outward, as shares of it. */
export const insideOf = (from: TVec, to: TVec, sides: ISide[]): [number, number] | null => {
	let [low, high] = [0, 1];

	for (const { on, inward, room } of sides) {
		const a = (from[0] - on[0]) * inward[0] + (from[1] - on[1]) * inward[1] - room;
		const b = (to[0] - on[0]) * inward[0] + (to[1] - on[1]) * inward[1] - room;

		if (a < 0 && b < 0) {
			return null;
		}

		if (a < 0) {
			low = Math.max(low, a / (a - b));
		} else if (b < 0) {
			high = Math.min(high, a / (a - b));
		}
	}

	return low < high ? [low, high] : null;
};

/** The sides of an outline, each with the room `roomOf` gives it. */
export const sidesOf = (outline: TVec[], roomOf: (from: TVec, to: TVec) => number): ISide[] => {
	const middle = middleOfOutline(outline);

	return outline.flatMap((from, i): ISide[] => {
		const to = outline[(i + 1) % outline.length];
		const length = distance(from, to);

		if (length < 1e-6) {
			return [];
		}

		const normal: TVec = [-(to[1] - from[1]) / length, (to[0] - from[0]) / length];
		const isIn = (middle[0] - from[0]) * normal[0] + (middle[1] - from[1]) * normal[1] > 0;

		return [{ on: from, inward: isIn ? normal : [-normal[0], -normal[1]], room: roomOf(from, to) }];
	});
};

/** What's left of stretches of a line with another taken out of them. */
export const without = (stretches: [number, number][], [from, to]: [number, number]) =>
	stretches.flatMap(([a, b]) => {
		const parts: [number, number][] = [
			[a, Math.min(b, from)],
			[Math.max(a, to), b],
		];

		return parts.filter(([low, high]) => high > low);
	});

const sidesOfBox = ({ minX, minY, maxX, maxY }: TBox): ISide[] => [
	{ on: [minX, minY], inward: [1, 0], room: 0 },
	{ on: [minX, minY], inward: [0, 1], room: 0 },
	{ on: [maxX, maxY], inward: [-1, 0], room: 0 },
	{ on: [maxX, maxY], inward: [0, -1], room: 0 },
];

/** A straight line as far as it's inside the box, or null when none of it is. */
export const insideBox = (from: TVec, to: TVec, box: TBox): [TVec, TVec] | null => {
	const isIn = ([x, y]: TVec) => x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY;

	if (isIn(from) && isIn(to)) {
		return [from, to];
	}

	const kept = insideOf(from, to, sidesOfBox(box));

	return kept && [lerpVec(from, to, kept[0]), lerpVec(from, to, kept[1])];
};

export const boxOf = (outline: TVec[]): [TVec, TVec] => {
	const xs = outline.map((at) => at[0]);
	const ys = outline.map((at) => at[1]);

	return [
		[Math.min(...xs), Math.min(...ys)],
		[Math.max(...xs), Math.max(...ys)],
	];
};

export const middleOfOutline = (outline: TVec[]): TVec => {
	const [low, high] = boxOf(outline);

	return [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2];
};
