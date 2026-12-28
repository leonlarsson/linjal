import { newShapeOf } from "#/doc/makers";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { type TVec, thousandths } from "#/lib/math";

import { middleOf } from "../shared/outlines";

import { type TBox } from "./clothOutlines";

/** Lines gathered to be one shape: thousands of them are drawn as fast as one is. */
export interface ILines {
	points: TPoint[];
	edges: TEdge[];
	add: (from: TVec, to: TVec, more?: Partial<Pick<TEdge, "handleA" | "handleB" | "width">>) => void;
}

/** Nothing yet; its points and edges are named by `idOf`. */
export const gatherLines = (idOf: () => string): ILines => {
	const points: TPoint[] = [];
	const edges: TEdge[] = [];
	const handleOf = (handle?: TVec | null): TVec | null =>
		handle ? [thousandths(handle[0]), thousandths(handle[1])] : null;
	const addPoint = ([x, y]: TVec) => {
		const id = idOf();
		points.push({ id, x: thousandths(x), y: thousandths(y), isDot: false, cornerRadius: null });

		return id;
	};

	return {
		points,
		edges,
		add: (from, to, { handleA, handleB, width = null } = {}) => {
			edges.push({
				id: idOf(),
				a: addPoint(from),
				b: addPoint(to),
				handleA: handleOf(handleA),
				handleB: handleOf(handleB),
				color: null,
				width,
				isHidden: false,
			});
		},
	};
};

/** Gathered lines as a shape. They go in as they are: checking thousands one by one is slow. */
export const linesShape = (
	name: string,
	groupId: string,
	{ points, edges }: Pick<ILines, "points" | "edges">,
	box: TBox,
	stroke: Partial<TShape["stroke"]>,
): TShape => ({
	...newShapeOf({ name, groupId, origin: middleOf(box), fill: null, stroke } as Partial<TShape>),
	points,
	edges,
});
