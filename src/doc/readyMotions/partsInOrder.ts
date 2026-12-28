import { centerOf, hashToUnit, type IBounds, type TVec } from "#/lib/math";

import { type TMotionOrder } from "../schema/animation";

import { areaOf } from "./partPieces";
import { type IPart } from "./parts";

/** Whether parts stand in a row across, as a wordmark does: they then go in as it's read. */
export const standInRow = (parts: IPart[], box: IBounds) =>
	parts.length > 1 &&
	box.maxX - box.minX > 1.6 * (box.maxY - box.minY) &&
	parts.filter((part) => part.height > 0.4 * (box.maxY - box.minY)).length > parts.length / 2 &&
	parts.filter((part) => part.on === null).length > parts.length / 2;

const placeIn = (
	order: Exclude<TMotionOrder, "auto">,
	part: IPart,
	i: number,
	middle: TVec,
): number => {
	switch (order) {
		case "drawing":
			return i;
		case "leftToRight":
			return part.box.minX + part.width * 0.2;
		case "rightToLeft":
			return -part.box.maxX + part.width * 0.2;
		case "topToBottom":
			return part.box.minY + part.height * 0.2;
		case "bottomToTop":
			return -part.box.maxY + part.height * 0.2;
		case "fromMiddle":
		case "toMiddle": {
			const away = Math.hypot(part.middle[0] - middle[0], part.middle[1] - middle[1]);

			return order === "fromMiddle" ? away : -away;
		}
		case "largestFirst":
			return -areaOf(part.box);
		case "smallestFirst":
			return areaOf(part.box);
		case "random":
			return hashToUnit(`${part.id}order`);
	}
};

/** Turns stretched to go from 0 to 1. */
export const spreadOut = (turns: number[]) => {
	const first = Math.min(...turns);
	const reach = Math.max(...turns) - first;

	return turns.map((turn) => (reach > 0 ? (turn - first) / reach : 0));
};

/**
 * Says of each part when its turn is, from 0 to 1: by where it lies.
 * So parts far apart in the picture are apart in time and two at the same place go together.
 */
export const putInOrder = (parts: IPart[], order: Exclude<TMotionOrder, "auto">, box: IBounds) => {
	if (parts.length === 0) {
		return;
	}

	const middle = centerOf(box);
	const values = parts.map((part, i) => placeIn(order, part, i, middle));
	const sorted = [...new Set(values.map((value) => Math.round(value * 10) / 10))].sort(
		(a, b) => a - b,
	);
	const first = sorted[0];
	const reach = Math.max(sorted[sorted.length - 1] - first, 1e-6);
	const turns = values.map((value) => {
		const rank = sorted.indexOf(Math.round(value * 10) / 10) / Math.max(sorted.length - 1, 1);

		return Math.min(Math.max(((value - first) / reach + rank) / 2, 0), 1);
	});
	const goes = order === "drawing" ? turns.map((turn) => 1 - turn) : turns;
	const [turn, leaves] = [spreadOut(turns), spreadOut(goes)];
	parts.forEach((part, i) => {
		part.turn = turn[i];
		part.leaves = leaves[i];
	});
};
