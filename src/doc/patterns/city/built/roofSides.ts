import type { TVec } from "#/lib/math";

import type { IVolume } from "../cityBuildings";
import type { TFacing } from "../cityColors";

interface IRoofSide {
	facing: TFacing;
	corners: [number, number, number][];
}

/** The sides of a roof, each with its corners in the plan and so high up. */
export const roofSidesOf = ({ i0, j0, i1, j1, z1, roof, pitch }: IVolume): IRoofSide[] => {
	const top = z1 + pitch;
	const [mi, mj] = [(i0 + i1) / 2, (j0 + j1) / 2];

	switch (roof) {
		case "ridgeI":
			return [
				{
					facing: "slopeLight",
					corners: [
						[i0, mj, top],
						[i1, mj, top],
						[i1, j1, z1],
						[i0, j1, z1],
					],
				},
				{
					facing: "slopeBack",
					corners: [
						[i0, j0, z1],
						[i1, j0, z1],
						[i1, mj, top],
						[i0, mj, top],
					],
				},
			];
		case "ridgeJ":
			return [
				{
					facing: "slopeShade",
					corners: [
						[mi, j0, top],
						[i1, j0, z1],
						[i1, j1, z1],
						[mi, j1, top],
					],
				},
				{
					facing: "slopeBack",
					corners: [
						[i0, j0, z1],
						[mi, j0, top],
						[mi, j1, top],
						[i0, j1, z1],
					],
				},
			];
		case "point":
			return [
				{
					facing: "slopeLight",
					corners: [
						[mi, mj, top],
						[i1, j1, z1],
						[i0, j1, z1],
					],
				},
				{
					facing: "slopeShade",
					corners: [
						[mi, mj, top],
						[i1, j0, z1],
						[i1, j1, z1],
					],
				},
				{
					facing: "slopeBack",
					corners: [
						[i0, j0, z1],
						[mi, mj, top],
						[i0, j1, z1],
					],
				},
				{
					facing: "up",
					corners: [
						[i0, j0, z1],
						[i1, j0, z1],
						[mi, mj, top],
					],
				},
			];
		default:
			return [
				{
					facing: "up",
					corners: [
						[i0, j0, z1],
						[i1, j0, z1],
						[i1, j1, z1],
						[i0, j1, z1],
					],
				},
			];
	}
};

/** Whether a side is seen from here, and not from behind. */
export const isTurnedHere = (spots: TVec[]) =>
	spots.reduce((sum, [x, y], i) => {
		const [nextX, nextY] = spots[(i + 1) % spots.length];

		return sum + x * nextY - nextX * y;
	}, 0) > 0.01;
