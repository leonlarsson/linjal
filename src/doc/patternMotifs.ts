import { distance, seededRandom, TAU, type TVec } from "#/lib/math";

/**
 * The motifs Sashiko is stitched in, each drawn from a recipe on a grid of squares or triangles:
 * the lines of one repeat, and the two steps that carry it across the cloth. Every line runs from
 * one place where lines meet or turn to the next and never across another, since that's what its
 * stitches are fitted to. Lengths are in motif sizes, so a recipe knows nothing of px.
 *
 * None has a place a quarter turn leaves as it was but a flip doesn't: hooked key frets are left
 * out on purpose, and a test looks for them in every motif.
 */

/** A line of a motif from one place to the next: straight, or along a curve given closely. */
export interface IMotifLine {
	spots: TVec[];
	/** Which of the motif's sorts of line it is, for threads that change by it. */
	part: number;
}

export interface IMotif {
	/** The two steps from one repeat to the next. */
	repeat: [TVec, TVec];
	lines: IMotifLine[];
	/** Every line is one stitch, as in one-stitch sashiko, where rows of running stitch make steps. */
	isOneStitch?: boolean;
}

export type TMotifId =
	| "hemp"
	| "circles"
	| "waves"
	| "tortoiseshell"
	| "nested"
	| "feathers"
	| "persimmon"
	| "steps"
	| "mountains"
	| "net"
	| "squares"
	| "crosses"
	| "fence"
	| "rice";

const line = (from: TVec, to: TVec, part = 0): IMotifLine => ({ spots: [from, to], part });

/** How many straight pieces a curve is kept in for each quarter turn: finer than any stitch. */
const PIECES_PER_QUARTER = 12;

/** An arc round a middle, from one angle to another. */
const arc = (middle: TVec, radius: number, from: number, to: number, part = 0): IMotifLine => {
	const pieces = Math.max(
		Math.ceil((Math.abs(to - from) / (TAU / 4)) * PIECES_PER_QUARTER),
		PIECES_PER_QUARTER / 2,
	);
	return {
		spots: Array.from({ length: pieces + 1 }, (_, i): TVec => {
			const angle = from + ((to - from) * i) / pieces;
			return [middle[0] + Math.cos(angle) * radius, middle[1] + Math.sin(angle) * radius];
		}),
		part,
	};
};

const SQRT3 = Math.sqrt(3);

/** Triangles with a line from each one's middle to its corners: stars of six leaves, side by side. */
const hemp = (): IMotif => {
	const up: TVec = [0, 1];
	const right: TVec = [SQRT3 / 2, 0.5];
	const down: TVec = [SQRT3 / 2, -0.5];
	const upper: TVec = [SQRT3 / 6, 0.5];
	const lower: TVec = [SQRT3 / 3, 0];
	return {
		repeat: [up, right],
		lines: [
			line([0, 0], up),
			line([0, 0], right),
			line([0, 0], down),
			line([0, 0], upper, 1),
			line(up, upper, 1),
			line(right, upper, 1),
			line([0, 0], lower, 1),
			line(right, lower, 1),
			line(down, lower, 1),
		],
	};
};

/** Circles that each lie half over the next, a quarter of one between any two crossings. */
const circles = (): IMotif => ({
	repeat: [
		[0.5, 0.5],
		[0.5, -0.5],
	],
	lines: [0, 1, 2, 3].map((quarter) =>
		arc([0, 0], 0.5, (quarter * TAU) / 4, ((quarter + 1) * TAU) / 4),
	),
});

/** How far a ring of a wave shows on each side of its top, before the waves in front hide it. */
const shownHalfOf = (radius: number, reach: number) => {
	const inFront: TVec[] = [
		[-reach, reach / 2],
		[reach, reach / 2],
		[0, reach],
	];
	const isHidden = (half: number) => {
		const at: TVec = [Math.sin(half) * radius, -Math.cos(half) * radius];
		return inFront.some((middle) => distance(at, middle) < reach);
	};
	let [low, high] = [0, Math.PI];
	for (let step = 0; step < 40; step++) {
		const middle = (low + high) / 2;
		if (isHidden(middle)) {
			high = middle;
		} else {
			low = middle;
		}
	}
	return low;
};

/** Rows of rings, each row over the one behind it and half a wave along. */
const waves = (): IMotif => {
	const reach = 0.56;
	return {
		repeat: [
			[reach * 2, 0],
			[reach, reach / 2],
		],
		lines: [1, 0.76, 0.52, 0.28].map((share, ring) => {
			const half = shownHalfOf(reach * share, reach);
			return arc([0, 0], reach * share, -TAU / 4 - half, -TAU / 4 + half, ring);
		}),
	};
};

/** The corners of a hexagon standing on its point, `side` from its middle. */
const hexagonOf = (side: number): TVec[] =>
	Array.from({ length: 6 }, (_, i): TVec => {
		const angle = TAU / 12 + (i * TAU) / 6;
		return [Math.cos(angle) * side, Math.sin(angle) * side];
	});

/** Hexagons side by side, with smaller ones inside each at the shares of its size given. */
const hexagons = (width: number, inside: number[]): IMotif => {
	const corners = hexagonOf(width / SQRT3);
	return {
		repeat: [
			[width, 0],
			[width / 2, (width * SQRT3) / 2],
		],
		lines: [
			// Three sides of each: the other three are its neighbours'.
			line(corners[5], corners[0]),
			line(corners[0], corners[1]),
			line(corners[1], corners[2]),
			...inside.flatMap((share, ring) => {
				const own = hexagonOf((width / SQRT3) * share);
				return own.map((corner, i) => line(corner, own[(i + 1) % 6], ring + 1));
			}),
		],
	};
};

/** Feathers side by side, each a shaft with slanted barbs, close in one half and open in the next. */
const feathers = (): IMotif => {
	const half = 0.26;
	const rise = 0.24;
	const tall = 0.52;
	const barbs = 3;
	const lines: IMotifLine[] = [
		line([0, 0], [0, tall]),
		line([0, tall], [0, tall * 2]),
		line([half, rise], [half, rise + tall]),
		line([half, rise + tall], [half, rise + tall * 2]),
	];
	for (const side of [-1, 1]) {
		for (const at of [0, tall]) {
			lines.push(line([side * half, at + rise], [0, at]));
		}
		// Barbs stop short of the shaft and the edge: nothing meets there.
		for (let barb = 1; barb < barbs; barb++) {
			const at = (tall * barb) / barbs;
			const [near, far] = [0.12, 0.88];
			lines.push(
				line([side * half * far, at + rise * far], [side * half * near, at + rise * near], 1),
			);
		}
	}
	return {
		repeat: [
			[half * 2, tall],
			[0, tall * 2],
		],
		lines,
	};
};

/**
 * Rows of running stitch across and down, a stitch to a step, each row starting on a stitch or on
 * a gap as `starts` says in turn: where they meet, the stitches make stepped outlines.
 */
const oneStitch = (starts: number[], step: number): IMotif => {
	const count = starts.length;
	const lines: IMotifLine[] = [];
	for (let row = 0; row < count; row++) {
		for (let at = 0; at < count; at++) {
			if ((at + starts[row]) % 2 === 0) {
				lines.push(line([at * step, row * step], [(at + 1) * step, row * step], 0));
				lines.push(line([row * step, at * step], [row * step, (at + 1) * step], 1));
			}
		}
	}
	return {
		repeat: [
			[count * step, 0],
			[0, count * step],
		],
		lines,
		isOneStitch: true,
	};
};

/** Rows that start as the seed deals them, the same there and back and the same across as down. */
const steps = (seed: number): IMotif => {
	const random = seededRandom(seed * 6151 + 41);
	const half = Array.from({ length: 5 + Math.floor(random() * 4) }, () => Math.floor(random() * 2));
	// Three alike in a row are only stripes of steps: the third is turned.
	const kept = half.reduce<number[]>((list, one, i) => {
		const isThird = i > 1 && list[i - 1] === one && list[i - 2] === one;
		return [...list, isThird ? 1 - one : one];
	}, []);
	return oneStitch([...kept, ...[...kept].reverse()], 0.13);
};

/** Peaks and valleys side by side, three lines to a range. */
const mountains = (): IMotif => {
	const [wide, tall, apart, ranges] = [0.8, 0.34, 0.13, 3];
	return {
		repeat: [
			[wide, 0],
			// The valleys of the last range stand on the peaks of the next.
			[wide / 2, tall + apart * (ranges - 1)],
		],
		lines: Array.from({ length: ranges }, (_, i) => i).flatMap((i) => [
			line([0, tall + i * apart], [wide / 2, i * apart], i),
			line([wide / 2, i * apart], [wide, tall + i * apart], i),
		]),
	};
};

/** Rows of ripples, the tops of each just under the hollows of the one above: a net's meshes. */
const net = (): IMotif => {
	const [wide, tall, apart] = [0.96, 0.36, 0.05];
	const pieces = PIECES_PER_QUARTER * 2;
	// From one halfway place to the next, so stitches run on over the top.
	const half = (from: number): IMotifLine => ({
		spots: Array.from({ length: pieces + 1 }, (_, i): TVec => {
			const at = from + i / pieces;
			// Fuller at the top and the bottom than a plain wave is.
			const x = at + Math.sin(at * TAU) * 0.1;
			return [(x * wide) / 2, (-Math.cos(at * Math.PI) * tall) / 2];
		}),
		part: 0,
	});
	return {
		repeat: [
			[wide, 0],
			[wide / 2, tall + apart],
		],
		lines: [half(-0.5), half(0.5)],
	};
};

/** Squares whose corners lie over the next ones', and a small one inside each. */
const squares = (): IMotif => {
	const [apart, half, inner] = [0.56, 0.35, 0.18];
	const cut = apart - half;
	const stops = [-half, -cut, cut, half];
	const sides = [0, 1, 2].flatMap((i): IMotifLine[] => [
		line([stops[i], -half], [stops[i + 1], -half]),
		line([half, stops[i]], [half, stops[i + 1]]),
		line([stops[i + 1], half], [stops[i], half]),
		line([-half, stops[i + 1]], [-half, stops[i]]),
	]);
	const corners: TVec[] = [
		[-inner, -inner],
		[inner, -inner],
		[inner, inner],
		[-inner, inner],
	];
	return {
		repeat: [
			[apart, apart],
			[apart, -apart],
		],
		lines: [...sides, ...corners.map((corner, i) => line(corner, corners[(i + 1) % 4], 1))],
	};
};

/** Outlined crosses, corner to corner, with a small square between them. */
const crosses = (): IMotif => {
	const cell = 0.27;
	const [near, far] = [cell / 2, cell * 1.5];
	const lines: IMotifLine[] = [];
	for (const side of [-1, 1]) {
		lines.push(line([side * far, -near], [side * far, near]));
		lines.push(line([-near, side * far], [near, side * far]));
		lines.push(line([near, side * near], [far, side * near]));
		lines.push(line([-far, side * near], [-near, side * near]));
		lines.push(line([side * near, near], [side * near, far]));
		lines.push(line([side * near, -far], [side * near, -near]));
	}
	return {
		repeat: [
			[cell * 2, cell * 2],
			[cell * 2, cell * -2],
		],
		lines,
	};
};

/** Strips woven aslant, each ending on the side of one that goes the other way. */
const fence = (): IMotif => {
	const wide = 0.27;
	// Laid square, then turned an eighth and pressed flat, so the strips rise by 30°.
	const laid = (x: number, y: number): TVec => [
		((x - y) / Math.SQRT2) * wide,
		(((x + y) / Math.SQRT2) * wide) / SQRT3,
	];
	// One line each way per pair of strips, four strips' widths long, two others ending on it.
	const stops = [0, 1, 3, 4];
	return {
		repeat: [laid(1, 1), laid(3, -3)],
		lines: [0, 1, 2].flatMap((i) => [
			line(laid(stops[i], 1), laid(stops[i + 1], 1)),
			line(laid(0, stops[i]), laid(0, stops[i + 1])),
		]),
	};
};

/** A star of eight single stitches round every point of a grid. */
const rice = (): IMotif => {
	const step = 0.34;
	return {
		repeat: [
			[step, 0],
			[0, step],
		],
		lines: Array.from({ length: 8 }, (_, i) => {
			const angle = (i * TAU) / 8;
			const reach = i % 2 === 0 ? step / 2 : step * 0.6;
			return line([0, 0], [Math.cos(angle) * reach, Math.sin(angle) * reach], i % 2);
		}),
		isOneStitch: true,
	};
};

const RECIPES: Record<TMotifId, (seed: number) => IMotif> = {
	hemp,
	circles,
	waves,
	tortoiseshell: () => hexagons(0.62, []),
	nested: () => hexagons(0.9, [0.68, 0.36]),
	feathers,
	persimmon: () => oneStitch([0, 1, 0, 1, 1, 0, 1, 0], 0.13),
	steps,
	mountains,
	net,
	squares,
	crosses,
	fence,
	rice,
};

export const MOTIF_IDS = Object.keys(RECIPES) as TMotifId[];

/** A motif's recipe; the seed deals only Steps, the rest are as they've always been sewn. */
export const motifOf = (id: TMotifId, seed: number): IMotif => RECIPES[id](seed);
