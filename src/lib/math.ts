/** A point or a direction, as [x, y]. Tuples, so they go into JSON as they are. */
export type TVec = [number, number];

/** A 2D affine transform. */
export type TMatrix = [number, number, number, number, number, number];

export const IDENTITY: TMatrix = [1, 0, 0, 1, 0, 0];

export const TAU = Math.PI * 2;

export const clamp = (value: number, min: number, max: number) =>
	Math.min(Math.max(value, min), max);

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The remainder that is never negative: mod(-1, 4) is 3. */
export const mod = (value: number, by: number) => ((value % by) + by) % by;

export const degToRad = (degrees: number) => (degrees * Math.PI) / 180;

export const radToDeg = (radians: number) => (radians * 180) / Math.PI;

export const snapTo = (value: number, step: number) =>
	step > 0 ? Math.round(value / step) * step : value;

/** Rounded to a few decimals, for numbers written to files. */
export const round = (value: number, decimals = 3) => {
	const power = 10 ** decimals;

	return Math.round(value * power) / power;
};

export const add = (a: TVec, b: TVec): TVec => [a[0] + b[0], a[1] + b[1]];

export const sub = (a: TVec, b: TVec): TVec => [a[0] - b[0], a[1] - b[1]];

export const scale = (a: TVec, by: number): TVec => [a[0] * by, a[1] * by];

export const dot = (a: TVec, b: TVec) => a[0] * b[0] + a[1] * b[1];

export const cross = (a: TVec, b: TVec) => a[0] * b[1] - a[1] * b[0];

export const length = (a: TVec) => Math.hypot(a[0], a[1]);

export const distance = (a: TVec, b: TVec) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export const normalize = (a: TVec): TVec => {
	const size = length(a);

	return size < 1e-12 ? [0, 0] : [a[0] / size, a[1] / size];
};

export const lerpVec = (a: TVec, b: TVec, t: number): TVec => [
	lerp(a[0], b[0], t),
	lerp(a[1], b[1], t),
];

export const rotate = (a: TVec, radians: number): TVec => {
	const cos = Math.cos(radians);
	const sin = Math.sin(radians);

	return [a[0] * cos - a[1] * sin, a[0] * sin + a[1] * cos];
};

export const angleOf = (a: TVec) => Math.atan2(a[1], a[0]);

/** `first` applied, then `then`. */
export const multiply = (then: TMatrix, first: TMatrix): TMatrix => [
	then[0] * first[0] + then[2] * first[1],
	then[1] * first[0] + then[3] * first[1],
	then[0] * first[2] + then[2] * first[3],
	then[1] * first[2] + then[3] * first[3],
	then[0] * first[4] + then[2] * first[5] + then[4],
	then[1] * first[4] + then[3] * first[5] + then[5],
];

export const applyMatrix = (m: TMatrix, p: TVec): TVec => [
	m[0] * p[0] + m[2] * p[1] + m[4],
	m[1] * p[0] + m[3] * p[1] + m[5],
];

/** A direction through the matrix: turned and scaled, not moved. */
export const applyToDirection = (m: TMatrix, p: TVec): TVec => [
	m[0] * p[0] + m[2] * p[1],
	m[1] * p[0] + m[3] * p[1],
];

export const invert = (m: TMatrix): TMatrix => {
	const det = m[0] * m[3] - m[1] * m[2];

	if (Math.abs(det) < 1e-12) {
		return IDENTITY;
	}

	return [
		m[3] / det,
		-m[1] / det,
		-m[2] / det,
		m[0] / det,
		(m[2] * m[5] - m[3] * m[4]) / det,
		(m[1] * m[4] - m[0] * m[5]) / det,
	];
};

export const translation = (x: number, y: number): TMatrix => [1, 0, 0, 1, x, y];

export const rotation = (radians: number): TMatrix => {
	const cos = Math.cos(radians);
	const sin = Math.sin(radians);

	return [cos, sin, -sin, cos, 0, 0];
};

export const scaling = (x: number, y: number): TMatrix => [x, 0, 0, y, 0, 0];

/** `m` applied around `pivot` instead of around the origin. */
export const around = (pivot: TVec, m: TMatrix): TMatrix =>
	multiply(translation(pivot[0], pivot[1]), multiply(m, translation(-pivot[0], -pivot[1])));

/** How much a matrix scales lengths, on average. */
export const scaleOf = (m: TMatrix) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));

export const isIdentity = (m: TMatrix) =>
	m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0;

/** A box by its corners. */
export interface IBounds {
	minX: number;
	minY: number;
	maxX: number;
	maxY: number;
}

export const EMPTY_BOUNDS: IBounds = {
	minX: Number.POSITIVE_INFINITY,
	minY: Number.POSITIVE_INFINITY,
	maxX: Number.NEGATIVE_INFINITY,
	maxY: Number.NEGATIVE_INFINITY,
};

export const isEmptyBounds = (b: IBounds) => b.minX > b.maxX || b.minY > b.maxY;

export const boundsOf = (points: Iterable<TVec>): IBounds => {
	const b = { ...EMPTY_BOUNDS };

	for (const [x, y] of points) {
		b.minX = Math.min(b.minX, x);
		b.minY = Math.min(b.minY, y);
		b.maxX = Math.max(b.maxX, x);
		b.maxY = Math.max(b.maxY, y);
	}

	return b;
};

export const unionBounds = (a: IBounds, b: IBounds): IBounds => ({
	minX: Math.min(a.minX, b.minX),
	minY: Math.min(a.minY, b.minY),
	maxX: Math.max(a.maxX, b.maxX),
	maxY: Math.max(a.maxY, b.maxY),
});

export const centerOf = (b: IBounds): TVec => [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2];

export const boundsContain = (b: IBounds, p: TVec, margin = 0) =>
	p[0] >= b.minX - margin &&
	p[0] <= b.maxX + margin &&
	p[1] >= b.minY - margin &&
	p[1] <= b.maxY + margin;

export const boundsOverlap = (a: IBounds, b: IBounds) =>
	a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;

/** Gives a number from 0 to 1 each time it's asked, as `seededRandom()` makes one. */
export type TChance = () => number;

/** A random number generator that gives the same numbers for the same seed (mulberry32). */
export const seededRandom = (seed: number) => {
	let state = seed >>> 0;

	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};

export const chanceBetween = (chance: TChance, least: number, most: number) =>
	lerp(least, most, chance());

/** A number from 0 to 1 for a string, the same every time (for a steady random per id). */
export const hashToUnit = (text: string) => {
	let hash = 2166136261;

	for (let i = 0; i < text.length; i++) {
		hash ^= text.charCodeAt(i);
		hash = Math.imul(hash, 16777619);
	}

	return (hash >>> 0) / 4294967296;
};

/** Rounded to three decimals, and never minus zero, which a file reads back as zero. */
export const thousandths = (value: number) => Math.round(value * 1000) / 1000 + 0;

/** Rounded to two decimals, and never minus zero. */
export const hundredths = (value: number) => Math.round(value * 100) / 100 + 0;

/** How far a value is from one number to another, easing in and out, 0 before and 1 after. */
export const smoothstep = (from: number, to: number, value: number) =>
	smooth((value - from) / (to - from));

/** A share from 0 to 1 that starts and ends gently. */
export const smooth = (share: number) => {
	const t = clamp(share, 0, 1);

	return t * t * (3 - 2 * t);
};

export const clamp01 = (value: number) => clamp(value, 0, 1);

/** What's left of a number without its whole part. */
export const fractionOf = (value: number) => value - Math.floor(value);

/** The shorter way round from one angle to another, in degrees. */
export const turnBetween = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

/** The way it points, one long; nothing when it's no length. */
export const wayOf = (a: TVec): TVec | null => {
	const size = length(a);

	return size > 1e-9 ? scale(a, 1 / size) : null;
};

/** The average of some places. */
export const averageOf = (places: TVec[]): TVec => [
	places.reduce((sum, at) => sum + at[0], 0) / places.length,
	places.reduce((sum, at) => sum + at[1], 0) / places.length,
];
