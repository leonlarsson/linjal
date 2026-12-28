import type { TVec } from "#/lib/math";

import type { TShape } from "../schema/shape";

import type { TCurve } from "./bezier";

/** Whether an id comes after another as numbered ones do (`numberedIds()`): shorter ones first. */
const comesAfter = (id: string, before: string) =>
	id.length === before.length ? id > before : id.length > before.length;

/**
 * Whether a shape is nothing but open lines, each its points in a row with an edge from every one
 * to the next, as an engraving's inks are. Nothing of it has to be looked up by its id then, which
 * for tens of thousands of points that move takes longer than drawing them does. Its ids have to
 * be numbered, since that's how no two are the same without asking.
 */
export const isPlainLines = ({ points, edges }: Pick<TShape, "points" | "edges">) => {
	if (edges.length === 0) {
		return false;
	}

	for (let i = 1; i < points.length; i++) {
		if (!comesAfter(points[i].id, points[i - 1].id)) {
			return false;
		}
	}

	let at = -1;

	for (const { a, b } of edges) {
		if (at < 0 || points[at].id !== a) {
			at++;
		}

		if (points[at]?.id !== a || points[at + 1]?.id !== b) {
			return false;
		}

		at++;
	}

	return true;
};

/**
 * Goes over such lines an edge at a time. The curve is the same one every time, with other numbers
 * in it: whoever takes it reads it there and then.
 */
export const walkPlainLines = (
	{ points, edges }: Pick<TShape, "points" | "edges">,
	take: (curve: TCurve, edge: number, from: number, isFirst: boolean, isLast: boolean) => void,
) => {
	const spots: [TVec, TVec, TVec, TVec] = [
		[0, 0],
		[0, 0],
		[0, 0],
		[0, 0],
	];
	const [p0, p1, p2, p3] = spots;
	let from = 0;

	for (let i = 0; i < edges.length; i++) {
		const { a, handleA, handleB } = edges[i];
		const isFirst = i === 0 || edges[i - 1].b !== a;
		from += i > 0 && isFirst ? 1 : 0;
		const start = points[from];
		const end = points[from + 1];
		p0[0] = start.x;
		p0[1] = start.y;
		p1[0] = handleA ? start.x + handleA[0] : start.x;
		p1[1] = handleA ? start.y + handleA[1] : start.y;
		p2[0] = handleB ? end.x + handleB[0] : end.x;
		p2[1] = handleB ? end.y + handleB[1] : end.y;
		p3[0] = end.x;
		p3[1] = end.y;
		take(spots, i, from, isFirst, i + 1 === edges.length || edges[i + 1].a !== edges[i].b);
		from++;
	}
};
