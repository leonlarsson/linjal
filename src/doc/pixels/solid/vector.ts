/** A place or a way in a model: x runs to the lower left of the picture, y to the lower right, z up. */
export type T3 = readonly [x: number, y: number, z: number];

export const add = (a: T3, b: T3, by = 1): T3 => [
	a[0] + b[0] * by,
	a[1] + b[1] * by,
	a[2] + b[2] * by,
];
