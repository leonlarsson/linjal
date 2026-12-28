import type { IPlacedPiece } from "#/doc/slice/pieceOutlines";
import { parseColor } from "#/lib/color";
import { type TVec } from "#/lib/math";

import { isStraightEdge } from "../geometry/bezier";
import { newDocOf, polylineShape } from "../makers";
import { patternKindOf } from "../patterns/kinds/kinds";
import { makePattern } from "../patterns/makePattern";
import { BackgroundSchema, type TDoc, type TGroup } from "../schema";
import { type TShape } from "../schema/shape";

import { boxOf, drawnOutline, type TSliceSize } from "./pieceOutlines";
import { placedSlice } from "./placedSlice";
import { type TSlice, type TSlicePiece } from "./sliceSchema";

const isBackdrop = ({ points, edges, transform }: TShape, { width, height }: TSliceSize) => {
	const { left, top, right, foot } = boxOf(
		points.map(({ x, y }): TVec => [x + transform.x, y + transform.y]),
	);

	return (
		points.length === 4 &&
		edges.length === 4 &&
		edges.every(isStraightEdge) &&
		left <= 0 &&
		top <= 0 &&
		right >= width &&
		foot >= height
	);
};

/** Whether a pattern is there all over its box, so that nothing's seen under it. */
const isGrounded = (
	{ pattern, patternSize }: Pick<TSlicePiece, "pattern" | "patternSize">,
	[first]: TShape[],
) =>
	pattern?.margin === 0 &&
	(patternKindOf(pattern.kind).family === "mesh" ||
		(!!first &&
			isBackdrop(first, patternSize) &&
			first.fill?.kind === "solid" &&
			parseColor(first.fill.color).a === 1));

const pieceInDoc = (
	{ piece, laid: { x, y, scale: by } }: IPlacedPiece,
	outline: TVec[],
): { shapes: TShape[]; groups: TGroup[] } => {
	const { id, pattern, color, patternSize } = piece;
	const shape = polylineShape(outline, true);
	const bare = {
		...shape,
		id: `${id}-outline`,
		stroke: { ...shape.stroke, enabled: false },
	};

	if (!pattern) {
		return {
			shapes: [{ ...bare, name: "Plain piece", fill: { kind: "solid", color } }],
			groups: [],
		};
	}

	const made = makePattern({
		...pattern,
		repeats: false,
		box: { minX: 0, minY: 0, maxX: patternSize.width, maxY: patternSize.height },
	});
	const own = (name: string) => `${id}-${name}`;
	const [top] = made.groups;

	return {
		shapes: [
			// What cuts it off is what's under it too, so that's cut off with it.
			{
				...bare,
				fill: isGrounded(piece, made.shapes) ? null : { kind: "solid", color },
				groupId: own(top.id),
			},
			...made.shapes.map((one) => ({
				...one,
				transform: {
					...one.transform,
					x: x + (one.transform.x + one.origin[0]) * by - one.origin[0],
					y: y + (one.transform.y + one.origin[1]) * by - one.origin[1],
					scaleX: one.transform.scaleX * by,
					scaleY: one.transform.scaleY * by,
				},
				id: own(one.id),
				groupId: one.groupId && own(one.groupId),
			})),
		],
		groups: made.groups.map((group) => ({
			...group,
			id: own(group.id),
			parentId: group.parentId && own(group.parentId),
			...(group === top && { isClipped: true }),
		})),
	};
};

const ringInDoc = ({ piece, ring }: IPlacedPiece, color: string, hasGap: boolean): TShape[] => {
	if (!ring || !hasGap) {
		return [];
	}

	const shape = polylineShape(ring, true);
	const stroke = { ...shape.stroke, enabled: false };

	return [{ ...shape, id: `${piece.id}-gap`, name: "Gap", stroke, fill: { kind: "solid", color } }];
};

/** The picture as a document: each piece is a pattern that can still be changed, inside its outline. */
export const docOfSlice = (slice: TSlice): TDoc => {
	const { width, height, ground, gap } = slice;
	const placed = placedSlice(slice).pieces.filter(({ outline }) => outline.length > 2);
	const pieces = placed.map((one) => pieceInDoc(one, drawnOutline(one, gap > 0)));

	return newDocOf({
		name: "Slice",
		width,
		height,
		background: BackgroundSchema.parse({ color: ground.color }),
		shapes: pieces.flatMap(({ shapes }, at) => [
			...ringInDoc(placed[at], ground.color, gap > 0),
			...shapes,
		]),
		groups: pieces.flatMap(({ groups }) => groups),
	});
};
