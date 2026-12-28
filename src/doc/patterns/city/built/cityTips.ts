import type { TVec } from "#/lib/math";

import { faceOf } from "../../shared/horizon";
import type { IVolume } from "../cityBuildings";
import { ownRandom } from "../cityPlan";

import type { TCityPen } from "./cityPen";

/** How tall something is that a beacon can be on: in plots, and as a share of the tallest in sight. */
const LEAST_TIP = 1.8;
const TIP_FROM = 0.5;

/** The very top of something tall, where a beacon can be: what's seen of it and of the glow round it. */
export interface ICityTip {
	at: TVec;
	light: TVec[][];
	glow: TVec[][];
	/** How far down the list of the tallest it is, from 0 to 1. */
	rank: number;
	turn: number;
	deal: number;
}

interface ITipFound extends Omit<ICityTip, "rank"> {
	height: number;
}

/** The top of a house as a place for a beacon, if it's tall enough and in sight. */
export const tipOf = (
	{ view, unit, seed, horizon, withinTop }: TCityPen,
	one: IVolume,
): ITipFound | null => {
	const height = one.z1 + one.pitch;

	if (one.on.length > 0 || one.isGreen || height < LEAST_TIP) {
		return null;
	}

	const [i, j] = [(one.i0 + one.i1) / 2, (one.j0 + one.j1) / 2];
	const [x, y] = view.at(i, j, height);
	const wide = Math.max(view.halfWidth * 0.05, unit * 2);
	const discOf = (radius: number, sides: number) =>
		withinTop(
			horizon.seenOf(
				faceOf(
					Array.from({ length: sides }, (_, k): TVec => {
						const angle = ((k + 0.5) / sides) * Math.PI * 2;

						return [x + Math.cos(angle) * radius, y - wide * 0.6 + Math.sin(angle) * radius];
					}),
				),
			),
		);
	const light = discOf(wide, 8);

	if (light.length === 0) {
		return null;
	}

	const own = ownRandom(seed, Math.round(i * 20), Math.round(j * 20), 52);

	return {
		at: [x, y - wide * 0.6],
		light,
		glow: discOf(wide * 3.4, 14),
		height,
		turn: own(),
		deal: own(),
	};
};

/** The tallest of them, each with its rank. */
export const tallestOf = (tips: ITipFound[]): ICityTip[] => {
	const sorted = [...tips].sort((one, other) => other.height - one.height);
	const tall = sorted.filter(({ height }) => height >= sorted[0].height * TIP_FROM);

	return tall.map(({ height, ...tip }, k) => ({ ...tip, rank: k / tall.length }));
};
