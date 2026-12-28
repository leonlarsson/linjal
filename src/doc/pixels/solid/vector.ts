/** A place or a way in a model: x runs to the lower left of the picture, y to the lower right, z up. */
export type T3 = readonly [x: number, y: number, z: number];

export const dot = (a: T3, b: T3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const add = (a: T3, b: T3, by = 1): T3 => [
	a[0] + b[0] * by,
	a[1] + b[1] * by,
	a[2] + b[2] * by,
];
export const cross = (a: T3, b: T3): T3 => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: T3): T3 => {
	const length = Math.hypot(...a) || 1;

	return [a[0] / length, a[1] / length, a[2] / length];
};
