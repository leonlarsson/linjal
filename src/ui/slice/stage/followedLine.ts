import { LEAST_BULGE, MOST_BULGE } from "#/doc/slice/sliceCourse";
import { shapeOfBulge, type TCutShape } from "#/doc/slice/sliceSchema";
import { type IStroke, strokeOf } from "#/editor/slice/sliceStroke";
import { add, clamp, cross, degToRad, distance, normalize, sub, type TVec } from "#/lib/math";

import type { TGesture, TLine } from "./inHand";

/** A stroke this near to straight across, straight down or halfway between is that, in degrees. */
const CATCH_TURN = 1.5;
/** With Shift it's one of these, in degrees. */
const SHIFT_TURN = 15;

const turnedTo = ([from, to]: TLine, degrees: number): TLine => {
	const long = distance(from, to);

	return [
		from,
		add(from, [Math.cos(degToRad(degrees)) * long, Math.sin(degToRad(degrees)) * long]),
	];
};

const caught = (line: TLine, isHeldStraight: boolean): TLine => {
	const [across, down] = sub(line[1], line[0]);
	const turn = (Math.atan2(down, across) * 180) / Math.PI;

	if (isHeldStraight) {
		return turnedTo(line, Math.round(turn / SHIFT_TURN) * SHIFT_TURN);
	}

	const straight = Math.round(turn / 45) * 45;

	return Math.abs(turn - straight) < CATCH_TURN ? turnedTo(line, straight) : line;
};

type TOnCut = Extract<TGesture, { kind: "end" | "bend" | "line" }>;

/** Where a cut that's held lies, and its shape where that's what is held, dragged by so much. */
export const draggedCut = (now: TOnCut, by: TVec, isHeldStraight: boolean): [TLine, TCutShape?] => {
	const [from, to] = now.line;

	if (now.kind === "line") {
		return [[add(from, by), add(to, by)]];
	}

	if (now.kind === "end") {
		const kept = now.line[1 - now.end];
		const [, dragged] = caught([kept, add(now.line[now.end], by)], isHeldStraight);

		return [now.end === 0 ? [dragged, kept] : [kept, dragged]];
	}

	const bulge = clamp(
		now.bulge + cross(normalize(sub(to, from)), by) / distance(from, to),
		-MOST_BULGE,
		MOST_BULGE,
	);

	return [now.line, shapeOfBulge(Math.abs(bulge) < LEAST_BULGE * 1.5 ? 0 : bulge)];
};

/** The line a stroke has drawn by now. */
export const drawnLine = (spots: TVec[], spot: TVec, isHeldStraight: boolean): IStroke => {
	const drawn = strokeOf([...spots, spot]);

	return isHeldStraight || drawn.shape.kind === "straight"
		? { line: caught([spots[0], spot], isHeldStraight), shape: { kind: "straight" } }
		: drawn;
};
