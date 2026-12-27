import { mixColors } from "#/lib/color";
import { clamp, lerp, seededRandom } from "#/lib/math";

import { makeGroup } from "./makers";
import { backdropOf, type IPatternMade, type TPatternOptions } from "./patternParts";
import { type IScreenPlace, screenPlaceOf, shapesOfPixels } from "./patternPixelScreen";

/**
 * Growth: a gradient that grew. Every cell takes its color from the one it grew out of, over it,
 * beside it or at a slant, and which of those goes by the bed it lies in, so a bed is a flat slab
 * of what reached its edge. Here and there a cell begins with a color of its own instead, which
 * the cells after it take over: a rod, as long as its bed.
 */

/** Which way the cells of a bed grow. */
export type TGrowthWay = "on" | "right" | "left" | "slantRight" | "slantLeft" | "soft";

interface IBed {
	/** Where it lies, in shares of the grid. */
	x: number;
	y: number;
	width: number;
	height: number;
	way: number;
	/** How many rods it has, beside the others. */
	lively: number;
	/** How far its color is from the gradient where it begins, from -1 to 1. */
	off: number;
}

const WAYS: TGrowthWay[] = ["on", "right", "left", "slantRight", "slantLeft", "soft"];

/** How much of the picture each style's beds give to each way: on, aside, at a slant and soft. */
const WAYS_OF: Record<string, [on: number, aside: number, slanted: number, soft: number]> = {
	mixed: [0.36, 0.2, 0.36, 0.08],
	falling: [0.86, 0.05, 0.05, 0.04],
	drifting: [0.16, 0.74, 0.06, 0.04],
	slanted: [0.14, 0.04, 0.8, 0.02],
	terraces: [0.62, 0.38, 0, 0],
	misty: [0.2, 0.1, 0.2, 0.5],
};

const GROUND_WAYS: Record<string, TGrowthWay> = {
	drifting: "right",
	slanted: "slantRight",
	misty: "soft",
};

const waysOf = ({ variant, growth }: TPatternOptions) => {
	const [on, aside, slanted, soft] = WAYS_OF[variant] ?? WAYS_OF.mixed;
	return [on, aside * growth.asideShare * 2, slanted * growth.slantShare * 2, soft];
};

/** Which way a bed grows, from two numbers of its own. */
const wayFor = (shares: number[], pick: number, side: number): TGrowthWay => {
	let left = pick * shares.reduce((sum, share) => sum + share, 0);
	const at = shares.findIndex((share) => {
		left -= share;
		return left < 0;
	});
	return at === 1
		? side < 0.7
			? "right"
			: "left"
		: at === 2
			? side < 0.5
				? "slantRight"
				: "slantLeft"
			: at === 3
				? "soft"
				: "on";
};

const MOST_BEDS = 700;

/** The beds of a picture, those later over the earlier: large ones first and fine ones between. */
const bedsOf = (options: TPatternOptions, wide: number): IBed[] => {
	const { bedSize, fineBeds, calmShare } = options.growth;
	const random = seededRandom(options.seed * 7919 + 17);
	const shares = waysOf(options);
	const reach = lerp(0.05, 0.62, bedSize);
	const count = Math.round(lerp(24, MOST_BEDS, fineBeds ** 1.6));
	return Array.from({ length: count }, (_, i): IBed => {
		// Every number is drawn whether or not it's used, so no setting throws another anew.
		const [a, b, c, d, e, f, g, h] = Array.from({ length: 8 }, random);
		const large = Math.max((1 - i / 40) * 0.9, 0) + 0.32 * a ** 5;
		const width = (0.012 + reach * large * (0.55 + 0.9 * b)) / wide;
		const height = 0.012 + reach * large * (0.3 + 1.1 * c) * 0.8;
		return {
			x: d * (1 + width) - width,
			y: e * (1 + height) - height,
			width,
			height,
			way: WAYS.indexOf(wayFor(shares, f, g)),
			lively: c < calmShare ? 0 : ((c - calmShare) / (1.001 - calmShare)) ** 1.5 * 2.6,
			off: (h * 2 - 1) * Math.abs(h * 2 - 1),
		};
	});
};

/** A number from 0 to 1 for a place, the same every time. */
const throwAt = (x: number, y: number, seed: number) => {
	let h = Math.imul(x + 0x9e37, 0x85ebca6b) ^ Math.imul(y + 0x79b9, 0xc2b2ae35) ^ seed;
	h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
	h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
	return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

interface IGrown {
	/** How far along the colors each cell is, from 0 to 1. */
	tone: Float32Array;
	/** How many cells back the one lies that it took its color from in the first place. */
	age: Float32Array;
}

/** Grows a picture `across` cells wide and `along` deep, from its first row on. */
const grow = (options: TPatternOptions, across: number, along: number): IGrown => {
	const { growth, seed } = options;
	const { rodAmount, rodWidth, colorStray, flatness, gradientHold, gradientTilt } = growth;
	const cells = across * along;
	const bed = new Uint16Array(cells);
	const grown = growth.isMirrored ? Math.ceil(across / 2) : across;
	const beds = bedsOf(options, Math.max(grown / along, 1));
	beds.forEach(({ x, y, width, height }, i) => {
		const [x0, x1] = [x * grown, (x + width) * grown].map(Math.round);
		const [y0, y1] = [y * along, (y + height) * along].map(Math.round);
		for (let row = Math.max(y0, 0); row < Math.min(y1, along); row++) {
			bed.fill(i + 1, row * across + Math.max(x0, 0), row * across + Math.min(x1, grown));
		}
	});
	// What's in no bed grows as most of its style does.
	const wayOf = Uint8Array.from([
		WAYS.indexOf(GROUND_WAYS[options.variant] ?? "on"),
		...beds.map(({ way }) => way),
	]);
	const livelyOf = [0.4, ...beds.map(({ lively }) => lively)];
	const offOf = [0, ...beds.map(({ off }) => off * growth.bedStray * 0.5)];
	const ageOf = [0, ...beds.map((_, i) => throwAt(i, 5, seed))];
	const tone = new Float32Array(cells);
	const age = new Float32Array(cells);
	const tilt = Math.tan((gradientTilt * Math.PI) / 180);
	const wide = Math.round(rodWidth);
	const often = (rodAmount * 0.02) / wide;
	// Inside a bed a color goes back to the gradient little by little, unless beds are flat, and
	// where another begins it goes some of the way at once.
	const inside = Math.min((gradientHold * 5 * (1 - flatness) + 0.15 * gradientHold) / along, 0.5);
	const between = gradientHold * lerp(0.2, 0.85, flatness);
	const key = Math.imul(seed + 11, 0x9e3779b1);
	const ownOf = (x: number, y: number) => (y + 0.5 + (x + 0.5 - across / 2) * tilt) / along;
	/** Gives a cell the color of the one it grows from, by its place; that one is below 0 outside. */
	const settle = (x: number, y: number, from: number, isAside: boolean, slant: number) => {
		const at = y * across + x;
		const own = ownOf(x, y);
		// A wide rod begins on several cells side by side at once.
		const [u, v] = isAside ? [x, Math.floor(y / wide)] : [Math.floor((x - slant * y) / wide), y];
		const begins = throwAt(u, v, key) < often * livelyOf[bed[at]];
		if (from < 0 || begins) {
			const off = begins ? throwAt(u, v, key + 77) * 2 - 1 : 0;
			tone[at] = own + Math.sign(off) * (0.25 + 0.75 * Math.abs(off)) * colorStray * 0.6;
			age[at] = begins ? Math.floor(throwAt(u, v, key + 191) * 97) : 0;
			return;
		}
		const isSame = bed[from] === bed[at];
		tone[at] = isSame
			? lerp(tone[from], own, inside)
			: lerp(tone[from], own + offOf[bed[at]], between);
		// Every bed's glints are a little out of step with the next one's.
		age[at] = isSame ? age[from] + 1 : Math.floor(ageOf[bed[at]] * 97);
	};
	for (let y = 0; y < along; y++) {
		const row = y * across;
		const over = (x: number) => (y > 0 && x >= 0 && x < grown ? row - across + x : -1);
		for (let x = 0; x < grown; x++) {
			const way = WAYS[wayOf[bed[row + x]]];
			if (way === "right") {
				const isAfter = x > 0 && WAYS[wayOf[bed[row + x - 1]]] !== "left";
				settle(x, y, isAfter ? row + x - 1 : over(x), true, 0);
			} else if (way === "slantRight") {
				settle(x, y, over(x - 1), false, 1);
			} else if (way === "slantLeft") {
				settle(x, y, over(x + 1), false, -1);
			} else {
				settle(x, y, over(x), false, 0);
			}
			if (way === "soft") {
				const at = row + x;
				tone[at] = tone[at] * 0.55 + (x > 0 ? tone[at - 1] : tone[at]) * 0.3 + ownOf(x, y) * 0.15;
			}
		}
		// Those that grow the other way are settled from the far side, once what they start at is.
		for (let x = grown - 2; x >= 0; x--) {
			if (WAYS[wayOf[bed[row + x]]] === "left") {
				settle(x, y, row + x + 1, true, 0);
			}
		}
		for (let x = grown; x < across; x++) {
			const from = row + across - 1 - x;
			tone[row + x] = tone[from];
			age[row + x] = age[from];
			bed[row + x] = bed[from];
		}
	}
	return { tone, age };
};

/** The colors from the first to the last in as many shades, each blended a little into the next. */
export const shadesOf = (colors: string[], count: number): string[] =>
	Array.from({ length: count }, (_, i) => {
		const at = (count > 1 ? i / (count - 1) : 0) * (colors.length - 1);
		const under = Math.min(Math.floor(at), colors.length - 2);
		return colors.length < 2 ? colors[0] : mixColors(colors[under], colors[under + 1], at - under);
	});

/** The cells of a picture and what shade each has. */
const paintGrowth = (options: TPatternOptions) => {
	const { box, size, growth, flowShift } = options;
	const place: IScreenPlace = screenPlaceOf(box, size);
	const { columns, rows } = place;
	const { growsFrom, shadeCount, glintStrength, glintLength, grown } = growth;
	const isAside = growsFrom === "left" || growsFrom === "right";
	const isBack = growsFrom === "bottom" || growsFrom === "right";
	const [across, along] = isAside ? [rows, columns] : [columns, rows];
	const { tone, age } = grow(options, across, along);
	// It grows down in strands, broad ones with narrow ones in them, some ahead of others.
	const laterOf = Float32Array.from({ length: across }, (_, u) => {
		const at = growth.isMirrored ? Math.min(u, across - 1 - u) : u;
		return [53, 14, 3].reduce(
			(sum, wide, i) =>
				sum + throwAt(Math.floor(at / wide), i, options.seed) * [0.2, 0.12, 0.08][i],
			0,
		);
	});
	const pixels = new Uint16Array(columns * rows);
	const last = shadeCount - 1;
	const lit = glintStrength * 0.5;
	for (let y = 0, at = 0; y < rows; y++) {
		for (let x = 0; x < columns; x++, at++) {
			const [u, v] = isAside ? [y, x] : [x, y];
			const from = (isBack ? along - 1 - v : v) * across + u;
			// What isn't there yet is the first color.
			if (grown < 1 && v / along + laterOf[u] >= grown * 1.4) {
				continue;
			}
			let value = tone[from];
			if (lit > 0) {
				const round = age[from] / glintLength - flowShift;
				const wave = 0.5 + 0.5 * Math.cos((round - Math.floor(round)) * Math.PI * 2);
				value += lit * wave ** 6;
			}
			pixels[at] = Math.round(clamp(value, 0, 1) * last);
		}
	}
	return { pixels, place };
};

export const grownIn = (options: TPatternOptions): IPatternMade => {
	const group = makeGroup("Growth");
	const { pixels, place } = paintGrowth(options);
	const shades = shadesOf(options.colors, options.growth.shadeCount);
	const backdrop = backdropOf({ ...options, colors: [shades[0]] }, group.id);
	return {
		shapes: [
			backdrop,
			...shapesOfPixels(
				pixels,
				place,
				shades.map((_, i) => i),
				{ box: options.box, colors: shades },
				group.id,
				3,
			),
		],
		groups: [group],
	};
};
