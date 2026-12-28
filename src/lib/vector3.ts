import { lerp } from "./math";

export type TVec3 = [number, number, number];

export const cross3 = (a: Readonly<TVec3>, b: Readonly<TVec3>): TVec3 => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0],
];

export const dot3 = (a: Readonly<TVec3>, b: Readonly<TVec3>) =>
	a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The same way, one long. */
export const unit3 = (a: Readonly<TVec3>): TVec3 => {
	const length = Math.hypot(...a) || 1;

	return [a[0] / length, a[1] / length, a[2] / length];
};

export const distance3 = (a: Readonly<TVec3>, b: Readonly<TVec3>) =>
	Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export const lerp3 = (a: Readonly<TVec3>, b: Readonly<TVec3>, t: number): TVec3 => [
	lerp(a[0], b[0], t),
	lerp(a[1], b[1], t),
	lerp(a[2], b[2], t),
];
