import type { TGradient, TGradientBend } from "#/doc/gradients/gradientSchema";
import { spotsOf } from "#/doc/gradients/gradientSpots";
import { add, degToRad, rotate, scale, sub, type TVec, thousandths } from "#/lib/math";

import { movedWhole, reachWithin } from "./bends";

/**
 * A mesh with its colors as drops where they're seen, and none of its bends.
 * A hand takes hold of them as it does of drops, and `withSpotsInHand()` makes a mesh of that again.
 */
export const spotsInHand = (mesh: TGradient): TGradient => ({
	...mesh,
	bends: spotsOf(mesh).map(({ id, x, y, tone, reach }): TGradientBend => {
		const [seenX, seenY] = add(
			[mesh.shiftX, mesh.shiftY],
			scale(rotate([x, y], degToRad(mesh.turn)), mesh.size),
		);

		return {
			id,
			kind: "drop",
			x: seenX,
			y: seenY,
			toX: seenX,
			toY: seenY,
			path: [],
			reach: reachWithin(reach * mesh.size),
			turn: 0,
			growth: 1,
			tone,
		};
	}),
});

/** A mesh with its colors as a hand left them. */
export const withSpotsInHand = (mesh: TGradient, held: TGradient): TGradient => {
	const from: TVec = [mesh.shiftX, mesh.shiftY];
	const to: TVec = [held.shiftX, held.shiftY];
	const turn = held.turn - mesh.turn;
	const times = held.size / mesh.size;
	const isMoved = turn !== 0 || times !== 1 || from.join() !== to.join();

	return {
		// Its bends were left out, and go along when all of it is moved.
		...(isMoved ? movedWhole(mesh, { about: from, by: sub(to, from), turn, times }) : mesh),
		spots: held.bends.map(({ id, x, y, tone, reach }) => {
			const [ownX, ownY] = scale(rotate(sub([x, y], to), -degToRad(held.turn)), 1 / held.size);

			return {
				id,
				x: thousandths(ownX),
				y: thousandths(ownY),
				tone,
				reach: reachWithin(reach / held.size),
			};
		}),
	};
};
