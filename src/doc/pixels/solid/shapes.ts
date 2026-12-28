import { cross3, dot3, unit3 } from "#/lib/vector3";

import type { TMaterial } from "../ramps";
import type { ITexture } from "../textures";

import { add, type T3 } from "./vector";

/**
 * What models are made of: lofts (everything with flat faces, from a wall to a spire) and balls. All of
 * them bulge outward everywhere, so where a ray goes in and comes out is one short sum; what's hollow is
 * cut from one with others.
 */

/** What a face looks like at a place: `u` along it and `v` up it, in pixels. */
export type TLook = (
	u: number,
	v: number,
) => { of?: TMaterial; shade?: number; glows?: boolean } | null;

export interface IFinish {
	of: TMaterial;
	/** How light it is by itself, 0 to 7. */
	shade: number;
	texture?: ITexture;
	/** What it looks like by a rule of its own, over the texture: panes, stripes, a clock. */
	look?: TLook;
	glows?: boolean;
	/** Takes the snow that lies on the model. */
	isBare?: boolean;
}

export interface IPlane {
	/** Which way it faces, outward, and how far out it lies. */
	n: T3;
	d: number;
	/** Where a texture starts on it, and which way it runs along and up. */
	from: T3;
	along: T3;
	up: T3;
	finish: IFinish;
	/** The round side it's a piece of: a line it bulges from, so its light runs smoothly. */
	round?: { from: T3; axis: T3 };
}

interface IBounded {
	/** Its corners: whatever holds them holds it. */
	points: readonly T3[];
	/** They're a box round it, and not its own. */
	isLoose?: boolean;
	/** What's taken out of it. */
	cuts?: readonly TSolid[];
}
export interface ILoft extends IBounded {
	kind: "loft";
	planes: readonly IPlane[];
}
export interface IBall extends IBounded {
	kind: "ball";
	at: T3;
	size: T3;
	finish: IFinish;
}
export type TSolid = ILoft | IBall;

/** Which way a texture runs on a face: along it, level, and up it. */
const waysOn = (n: T3): { along: T3; up: T3 } => {
	if (Math.abs(n[2]) > 0.999) {
		return { along: [1, 0, 0], up: [0, 1, 0] };
	}

	const along = unit3(cross3([0, 0, 1], n));

	return { along, up: cross3(n, along) };
};

/** A face that lies at a place and faces a way. */
export const planeOf = (n: T3, from: T3, finish: IFinish): IPlane => ({
	n,
	d: dot3(n, from),
	from,
	...waysOn(n),
	finish,
});

/**
 * Two outlines with as many corners, and what's between them: the same twice makes a wall, a point above a
 * square a spire. Its corners go round either way, and its sides must be flat.
 */
export const loft = (
	bottom: readonly T3[],
	top: readonly T3[],
	{ sides, ends = sides, isRound }: { sides: IFinish; ends?: IFinish; isRound?: boolean },
): ILoft => {
	const points = [...bottom, ...top];
	const middle = points.reduce<T3>((sum, point) => add(sum, point, 1 / points.length), [0, 0, 0]);
	const middleOf = (outline: readonly T3[]) =>
		outline.reduce<T3>((sum, point) => add(sum, point, 1 / outline.length), [0, 0, 0]);
	const [low, high] = [middleOf(bottom), middleOf(top)];
	const round = isRound ? { from: low, axis: unit3(add(high, low, -1)) } : undefined;
	const planes: IPlane[] = [];
	const face = (corners: readonly T3[], finish: IFinish, isSide: boolean) => {
		// The two longest sides from one corner say how it lies, whichever have run together in a point.
		let across: T3 = [0, 0, 0];

		for (let i = 0; i < corners.length; i++) {
			const [a, b, c] = [0, 1, 2].map((k) => corners[(i + k) % corners.length] as T3);
			const one = cross3(add(b, a, -1), add(c, b, -1));

			if (Math.hypot(...one) > Math.hypot(...across)) {
				across = one;
			}
		}

		if (Math.hypot(...across) < 1e-9) {
			return;
		}

		let n = unit3(across);
		const from = corners[0] as T3;

		if (dot3(n, add(from, middle, -1)) < 0) {
			n = [-n[0], -n[1], -n[2]];
		}

		const start = corners.reduce((least, one) => (one[2] < least[2] ? one : least), from);
		planes.push({ ...planeOf(n, start, finish), ...(isSide && round && { round }) });
	};
	face(bottom, ends, false);
	face(top, ends, false);

	for (let i = 0; i < bottom.length; i++) {
		const j = (i + 1) % bottom.length;
		face([bottom[i], bottom[j], top[j], top[i]] as T3[], sides, true);
	}

	return { kind: "loft", planes, points };
};

export const ball = (at: T3, size: T3, finish: IFinish): IBall => ({
	kind: "ball",
	at,
	size,
	finish,
	isLoose: true,
	points: [-1, 1].flatMap((x) =>
		[-1, 1].flatMap((y) =>
			[-1, 1].map((z): T3 => [at[0] + x * size[0], at[1] + y * size[1], at[2] + z * size[2]]),
		),
	),
});
