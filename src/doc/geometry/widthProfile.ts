import type { IChain } from "#/doc/geometry/chain";
import type { IProfiledStroke } from "#/doc/geometry/taperedOutline";
import { type TVec } from "#/lib/math";

import { type TShape } from "../schema/shape";

import { type TPath } from "./path";
import { walkPlainLines } from "./plainLines";
import {
	addPlaces,
	addTapered,
	between,
	capOf,
	headingAtEnd,
	headingAtStart,
	headingOf,
	type ISpot,
	sideOf,
	spotsOf,
} from "./taperedOutline";
import { widthShareAt } from "./widthProfiles";

/**
 * `profiledOutline()` of a shape that's plain lines (`isPlainLines()`), straight from its points.
 * Null where one of its lines is as wide all along, which isn't filled but stroked.
 */
export const plainLinesOutline = (
	shape: Pick<TShape, "points" | "edges">,
	stroke: Pick<IProfiledStroke, "width" | "cap" | "join">,
): TPath | null => {
	const { points } = shape;
	const path: TPath = [];
	const half = stroke.width / 2;
	let isTapered = true;
	let count = 0;
	let isEven = true;
	let start: TVec = [0, 0];
	walkPlainLines(shape, (curve, _edge, from, isFirst, isLast) => {
		const a = points[from].widthShare;
		const b = points[from + 1].widthShare;

		if (a === undefined || b === undefined) {
			isTapered = false;

			return;
		}

		if (isFirst) {
			count = 0;
			isEven = true;
			start = headingAtStart(curve);
		}

		isEven &&= a === 1 && b === 1;
		count = addPlaces(count, curve, a, b, half);

		if (isLast) {
			isTapered &&= !isEven;
			addTapered(path, count, [start, headingAtEnd(curve)], stroke);
		}
	});

	return isTapered ? path : null;
};

/**
 * The outline of lines drawn with a width profile, to fill by the nonzero rule.
 * Each line has the profile over its own length.
 * With `dash` it's cut into dashes that keep the width the whole line has where they lie.
 */
export const profiledOutline = (
	chains: IChain[],
	stroke: IProfiledStroke,
	dash: { length: number; gap: number; offset: number } | null = null,
): TPath => {
	const path: TPath = [];
	const isWhole = stroke.stops.length === 0 && !(dash && dash.length > 0);

	for (const chain of chains) {
		if (isWhole && chain.shares && !chain.isClosed) {
			const { curves, shares } = chain;
			let count = 0;

			for (let i = 0; i < curves.length; i++) {
				count = addPlaces(count, curves[i], shares[i], shares[i + 1], stroke.width / 2);
			}

			const end = headingAtEnd(curves[curves.length - 1]);
			addTapered(path, count, [headingAtStart(curves[0]), end], stroke);
			continue;
		}

		for (const points of profiledPolygons([chain], stroke, dash)) {
			for (let i = 0; i < points.length; i++) {
				path.push([i === 0 ? "M" : "L", points[i][0], points[i][1]]);
			}

			path.push(["Z"]);
		}
	}

	return path;
};

/** The same outline as closed polygons, each a loop of points. */
export const profiledPolygons = (
	chains: IChain[],
	stroke: IProfiledStroke,
	dash: { length: number; gap: number; offset: number } | null = null,
): TVec[][] => {
	const path: TVec[][] = [];
	const polygon = (points: TVec[]): TVec[][] => (points.length < 3 ? [] : [points]);

	for (const chain of chains) {
		const spots = spotsOf(chain, stroke.width / 2);
		const total = spots[spots.length - 1]?.along ?? 0;

		if (spots.length < 2 || total <= 0) {
			continue;
		}

		const halfAt = (spot: ISpot) =>
			(stroke.width / 2) * spot.share * Math.max(widthShareAt(stroke.stops, spot.along / total), 0);
		const outline = (part: ISpot[], isLoop: boolean) => {
			if (part.length < 2) {
				return;
			}

			if (isLoop) {
				const [before, last] = part.slice(-2);
				const round = [...part, { ...part[1], along: last.along }];
				const lead = [{ ...before, along: 0 }, ...round];
				const roundOf = (side: 1 | -1) =>
					chain.shares
						? sideOf(lead, halfAt, side, stroke.join, 2).slice(2, -1)
						: sideOf(lead, halfAt, side, stroke.join).slice(2);
				path.push(...polygon(roundOf(1)), ...polygon(roundOf(-1).reverse()));

				return;
			}

			const first = part[0];
			const last = part[part.length - 1];
			const left = sideOf(part, halfAt, 1, stroke.join, chain.shares && 1);
			const right = sideOf(part, halfAt, -1, stroke.join, chain.shares && 1).reverse();
			path.push(
				...polygon([
					...left,
					...capOf(last.at, headingOf(part[part.length - 2].at, last.at), halfAt(last), stroke.cap),
					...right,
					...capOf(first.at, headingOf(part[1].at, first.at), halfAt(first), stroke.cap),
				]),
			);
		};

		if (!dash || dash.length <= 0) {
			outline(spots, chain.isClosed);
			continue;
		}

		const period = dash.length + Math.max(dash.gap, 0.01);
		// Where the first dash starts: slid by the offset, and never past the line's start.
		let start = -((((dash.offset % period) + period) % period) as number);

		for (; start < total; start += period) {
			const from = Math.max(start, 0);
			const to = Math.min(start + dash.length, total);

			if (to > from) {
				outline(between(spots, from, to), false);
			}
		}
	}

	return path;
};
