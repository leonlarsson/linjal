import { allInLoop } from "#/doc/gradients/gradientLoop";
import type { TGradient, TGradientRibbon } from "#/doc/gradients/gradientSchema";
import { unitsOf } from "#/doc/gradients/gradientUnits";
import { strokesOf, writes } from "#/doc/gradients/gradientWords";
import { clamp, type TVec } from "#/lib/math";
import type { ISize } from "#/lib/size";

import { movedWhole } from "./bends";

/** How near the edge of a picture what's in it can go, and how near where it was that near before. */
const IN = 0.92;
const MOST_IN = 0.98;
/** How far past the edge a ribbon goes that ran off it before. */
const PAST = 1.06;

interface IBox {
	low: TVec;
	high: TVec;
}

/** Half of a picture's sides, in its own units. */
const halfOf = ({ width, height }: ISize): TVec => {
	const unit = unitsOf(width, height);

	return [width / unit / 2, height / unit / 2];
};

const boxOf = (ribbon: TGradientRibbon): IBox => {
	const all = strokesOf([ribbon]).flatMap(({ path, width }) =>
		path.map(([x, y]) => ({ x, y, width })),
	);

	return {
		low: [
			Math.min(...all.map(({ x, width }) => x - width)),
			Math.min(...all.map(({ y, width }) => y - width)),
		],
		high: [
			Math.max(...all.map(({ x, width }) => x + width)),
			Math.max(...all.map(({ y, width }) => y + width)),
		],
	};
};

/** One gradient of a loop as `composedIn()` has it. */
const composed = (gradient: TGradient, size: ISize): TGradient => {
	const [before, now] = [halfOf(gradient), halfOf(size)];
	const boxes = gradient.ribbons.map(boxOf);
	// Words are to be read, also those that were a little past the edge.
	const inside = boxes.filter(
		({ low, high }, i) =>
			writes(gradient.ribbons[i]) ||
			[0, 1].every((axis) => low[axis] >= -before[axis] && high[axis] <= before[axis]),
	);
	const resized = { ...gradient, width: size.width, height: size.height };

	if (Math.abs(before[0] / now[0] - 1) < 0.01) {
		return resized;
	}

	if (inside.length > 0) {
		const low = [0, 1].map((axis) => Math.min(...inside.map((box) => box.low[axis])));
		const high = [0, 1].map((axis) => Math.max(...inside.map((box) => box.high[axis])));
		const rooms = [0, 1].map((axis) => {
			const share = Math.max(-low[axis], high[axis]) / before[axis];

			return now[axis] * clamp(share, IN, MOST_IN);
		});
		const times = Math.min(1, ...rooms.map((room, axis) => (2 * room) / (high[axis] - low[axis])));
		const by = rooms.map((room, axis) => {
			// Moved no more than it takes to have all of it in the picture.
			return clamp(0, -room - low[axis] * times, room - high[axis] * times);
		}) as TVec;

		return movedWhole(resized, { about: [0, 0], by, times });
	}

	const times = boxes.flatMap(({ low, high }) =>
		[0, 1].flatMap((axis) => [
			-low[axis] > before[axis] ? (now[axis] * PAST) / -low[axis] : 1,
			high[axis] > before[axis] ? (now[axis] * PAST) / high[axis] : 1,
		]),
	);

	return movedWhole(resized, { about: [0, 0], times: Math.max(1, ...times) });
};

/**
 * A gradient in a picture of another shape: made for that one, not cut out of this one.
 * Ribbons and words that are all in the picture stay in it, and what runs off its edge still does.
 */
export const composedIn = (gradient: TGradient, size: ISize): TGradient => {
	const [first, ...others] = allInLoop(gradient).map((one) => composed(one, size));

	return {
		...first,
		others: others.map(
			({ width: _w, height: _h, loopSeconds: _s, others: _o, place: _p, ...look }, i) => ({
				id: gradient.others[i].id,
				...look,
			}),
		),
	};
};
