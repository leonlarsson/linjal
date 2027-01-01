import { smooth, TAU, type TVec } from "#/lib/math";

import { noiseField } from "./noise";

/** Ways to bend a finished drawing: everything on it goes along, and at 0 nothing moves. */

interface IBending {
	melt: number;
	bulge: number;
	seed: number;
	/** How large what's drawn is, which the folds of `melt` go by. */
	unit: number;
	middle: TVec;
	/** How far the picture reaches from its middle. */
	reach: number;
	/** How far along a loop it is, for folds that stir. */
	time: number;
}

export const bendingOf = ({ melt, bulge, seed, unit, middle, reach, time }: IBending) => {
	const [meltX, meltY] = [31, 32].map((by) => noiseField(seed + by, unit * 0.55, 0.15));

	return (at: TVec): TVec => {
		let [x, y] = at;

		if (melt > 0) {
			const drift = Math.sin(time * TAU) * unit * 0.02;
			const far = melt * unit * 0.55;
			[x, y] = [
				x + (meltX(at[0] + drift, at[1]) - 0.5) * far,
				y + (meltY(at[0], at[1] + drift) - 0.5) * far,
			];
		}

		if (bulge !== 0) {
			const [dx, dy] = [x - middle[0], y - middle[1]];
			const far = Math.min(Math.hypot(dx, dy) / reach, 1);
			const by = 1 + bulge * 0.75 * (1 - far * far);
			[x, y] = [middle[0] + dx * by, middle[1] + dy * by];
		}

		return [x, y];
	};
};

/**
 * Slides bands of a picture apart along its longer side, as far as each of `shares` says.
 * The bands meet at `edges`, told as shares of the shorter side.
 */
export const slidingOf = (
	{ minX, minY, maxX, maxY }: { minX: number; minY: number; maxX: number; maxY: number },
	shares: number[],
	edges: number[],
	far: number,
) => {
	const isWide = maxX - minX >= maxY - minY;
	const [start, tall] = isWide ? [minY, maxY - minY] : [minX, maxX - minX];

	return ([x, y]: TVec): TVec => {
		const at = ((isWide ? y : x) - start) / tall;
		// Each band holds still inside, and all of the way to the next is made near their edge.
		const by = edges.reduce(
			(share, edge, i) => share + (shares[i + 1] - shares[i]) * smooth((at - edge) / 0.045 + 0.5),
			shares[0],
		);

		return isWide ? [x + by * far, y] : [x, y + by * far];
	};
};
