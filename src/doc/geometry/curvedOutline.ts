import type { TVec } from "#/lib/math";

import { type IChain } from "../display/outlines";

import type { TCurve } from "./bezier";
import type { TPath } from "./path";

/**
 * The outline of lines whose points say how wide they are, in curves of its own: two for each curve
 * of a line, one to either side, bent as that one is. For lines that only ever bend gently, where
 * it takes far fewer pieces than the straight ones of `widthProfile.ts` and stays smooth however
 * large it's drawn. To fill by the nonzero rule, as that one.
 */

/** How long the handles of a quarter of a circle are, beside its radius. */
const QUARTER = 0.5523;

/** Which way a curve runs where it starts and where it ends, as lengths of 1. */
const headingsOf = ([p0, p1, p2, p3]: TCurve): [TVec, TVec] => {
	const towards = (from: TVec, ...others: TVec[]): TVec => {
		const to = others.find(([x, y]) => Math.hypot(x - from[0], y - from[1]) > 1e-6) ?? from;
		const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;

		return [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
	};
	const [x, y] = towards(p3, p2, p1, p0);

	return [towards(p0, p1, p2, p3), [-x, -y]];
};

/** How sharply a curve turns where it starts: 1 over the radius, less than 0 to the left. */
const bendAtStart = (p0: TVec, p1: TVec, p2: TVec) => {
	const [ax, ay] = [p1[0] - p0[0], p1[1] - p0[1]];
	const [bx, by] = [p2[0] - p1[0], p2[1] - p1[1]];
	const long = Math.hypot(ax, ay);

	return long < 1e-6 ? 0 : ((2 / 3) * (ax * by - ay * bx)) / long ** 3;
};

/** How fast the width changes at each place, from those beside it: not at all at a thickest or thinnest. */
const slopesOf = (halves: number[], isClosed: boolean) => {
	const last = halves.length - 1;
	const stepAfter = (i: number) => halves[i + 1] - halves[i];

	return halves.map((_, i) => {
		const before = i > 0 ? stepAfter(i - 1) : isClosed ? stepAfter(last - 1) : stepAfter(0);
		const after = i < last ? stepAfter(i) : isClosed ? stepAfter(0) : stepAfter(last - 1);

		return before * after <= 0
			? 0
			: Math.sign(before) *
					Math.min(Math.abs(before + after) / 2, 3 * Math.abs(before), 3 * Math.abs(after));
	});
};

export const curvedOutline = (chains: IChain[], width: number, cap: string): TPath => {
	const path: TPath = [];

	for (const { curves, isClosed, shares = [] } of chains) {
		if (curves.length === 0) {
			continue;
		}

		const halves = shares.map((share) => (share * width) / 2);
		const slopes = slopesOf(halves, isClosed);
		const headings = curves.map(headingsOf);
		/** One side of the line, to its left for 1 and its right for -1: the curves that run along it. */
		const sideOf = (side: 1 | -1) =>
			curves.map((curve, i): TCurve => {
				const [p0, p1, p2, p3] = curve;
				const [[ax, ay], [bx, by]] = headings[i];
				const [h0, h1] = [halves[i], halves[i + 1]];
				const start: TVec = [p0[0] + ay * side * h0, p0[1] - ax * side * h0];
				const end: TVec = [p3[0] + by * side * h1, p3[1] - bx * side * h1];
				// On the outside of a bend the way is longer, and shorter on its inside.
				const first = Math.max(1 + side * bendAtStart(p0, p1, p2) * h0, 0.05);
				const second = Math.max(1 - side * bendAtStart(p3, p2, p1) * h1, 0.05);
				const [m0, m1] = [(side * slopes[i]) / 3, (side * slopes[i + 1]) / 3];

				return [
					start,
					[
						start[0] + (p1[0] - p0[0]) * first + ay * m0,
						start[1] + (p1[1] - p0[1]) * first - ax * m0,
					],
					[
						end[0] + (p2[0] - p3[0]) * second - by * m1,
						end[1] + (p2[1] - p3[1]) * second + bx * m1,
					],
					end,
				];
			});
		let at: TVec | null = null;
		const goTo = (to: TVec) => {
			if (!at) {
				path.push(["M", to[0], to[1]]);
			} else if (Math.hypot(to[0] - at[0], to[1] - at[1]) > 1e-3) {
				path.push(["L", to[0], to[1]]);
			}

			at = to;
		};
		const along = (side: TCurve[], isBack: boolean) => {
			for (let k = 0; k < side.length; k++) {
				const i = isBack ? side.length - 1 - k : k;
				const [a, b, c, d] = side[i];
				goTo(isBack ? d : a);
				const [p0, p1, p2, p3] = curves[i];
				const isStraight = p0[0] === p1[0] && p0[1] === p1[1] && p2[0] === p3[0] && p2[1] === p3[1];

				if (isStraight) {
					goTo(isBack ? a : d);
					continue;
				}

				const to = isBack ? a : d;
				const [one, two] = isBack ? [c, b] : [b, c];
				path.push(["C", one[0], one[1], two[0], two[1], to[0], to[1]]);
				at = to;
			}
		};
		/** Round the end of a line that runs towards `heading`, from its left to its right. */
		const capAt = ([x, y]: TVec, [hx, hy]: TVec, half: number) => {
			if (half < 0.01 || cap === "butt") {
				return;
			}

			const [left, right]: TVec[] = [
				[hy * half, -hx * half],
				[-hy * half, hx * half],
			];
			const out: TVec = [hx * half, hy * half];

			if (cap === "square") {
				goTo([x + left[0] + out[0], y + left[1] + out[1]]);
				goTo([x + right[0] + out[0], y + right[1] + out[1]]);

				return;
			}

			const k = QUARTER;
			goTo([x + left[0], y + left[1]]);

			for (const [from, to] of [
				[left, out],
				[out, right],
			]) {
				path.push([
					"C",
					x + from[0] + to[0] * k,
					y + from[1] + to[1] * k,
					x + to[0] + from[0] * k,
					y + to[1] + from[1] * k,
					x + to[0],
					y + to[1],
				]);
			}

			at = [x + right[0], y + right[1]];
		};
		const [left, right] = [sideOf(1), sideOf(-1)];
		along(left, false);

		if (isClosed) {
			path.push(["Z"]);
			at = null;
			along(right, true);
		} else {
			const last = curves.length - 1;
			capAt(curves[last][3], headings[last][1], halves[last + 1]);
			along(right, true);
			const [hx, hy] = headings[0][0];
			capAt(curves[0][0], [-hx, -hy], halves[0]);
		}

		path.push(["Z"]);
	}

	return path;
};
