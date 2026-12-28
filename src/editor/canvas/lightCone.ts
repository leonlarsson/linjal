import { lightConeOf } from "#/doc/display/lights";
import type { IPosedShape } from "#/doc/display/posed";
import { angleOf, applyMatrix, sub, type TVec } from "#/lib/math";

/**
 * A selected spotlight's cone on the page, with the handles that aim it: one on its middle
 * line, which turns it, and one on each edge, which open and close it.
 */
export interface IConeHandles {
	/** Where the cone opens from, on the page. */
	from: TVec;
	/** Which way it points on the page, in radians, and half its width. */
	turn: number;
	halfWidth: number;
	aim: TVec;
	edges: [TVec, TVec];
}

/** How far from where the cone opens its handles sit, in screen pixels. */
const AWAY = 96;

export const coneHandlesOf = (posed: IPosedShape, zoom: number): IConeHandles | null => {
	const cone = lightConeOf(posed);

	if (!cone) {
		return null;
	}

	const from = applyMatrix(posed.matrix, cone.from);
	const ahead = applyMatrix(posed.matrix, [
		cone.from[0] + cone.towards[0],
		cone.from[1] + cone.towards[1],
	]);
	const turn = angleOf(sub(ahead, from));
	const away = AWAY / zoom;
	const at = (angle: number): TVec => [
		from[0] + Math.cos(angle) * away,
		from[1] + Math.sin(angle) * away,
	];

	return {
		from,
		turn,
		halfWidth: cone.halfWidth,
		aim: at(turn),
		edges: [at(turn - cone.halfWidth), at(turn + cone.halfWidth)],
	};
};
