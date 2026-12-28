import { makeGroup, rectShape } from "../makers";
import type { TGroup } from "../schema";
import type { TShape } from "../schema/shape";
import { filledShapeFromPathData } from "../svg/svgPath";

import type { TBox } from "./kinds/kindTypes";
import type { TPattern } from "./patternSchema";
import { cropOf } from "./shared/crop";
import { patternStrokeOf } from "./shared/marks";
import type { IWrap } from "./shared/wrap";

/**
 * What's drawn round a pattern: its margin filled (a shape with the pattern's box as a hole,
 * so the paint is laid across the whole box) and its borders, lines round the pattern, over everything.
 */
export const frameShapes = (options: TPattern, margin: number, box: TBox): TShape[] => {
	const outer = options.box;
	const shapes: TShape[] = [];

	if (options.marginPaint && margin > 0) {
		// The hole runs the other way round, so it's outside by the nonzero rule.
		const around = `M${outer.minX} ${outer.minY}H${outer.maxX}V${outer.maxY}H${outer.minX}Z`;
		// The hole is a pixel smaller than the pattern, so the margin covers its very edge, where
		// a layered pattern's layers all end and the lower ones show through by half a pixel.
		const edge = Math.min(1, (box.maxX - box.minX) / 4, (box.maxY - box.minY) / 4);
		const hole = `M${box.minX + edge} ${box.minY + edge}V${box.maxY - edge}H${box.maxX - edge}V${box.minY + edge}Z`;
		const filled = filledShapeFromPathData(`${around}${hole}`, "Margin", options.marginPaint);

		if (filled) {
			shapes.push(filled);
		}
	}

	for (const line of options.borders) {
		// Just inside the pattern's edge at 0, out into the margin as far as it goes. Its outer
		// side is never nearer the pattern than a pixel out (none where there's no margin), as the
		// fill's hole is: the hairline under a mesh's cells reaches a little past its edge.
		const out = Math.max(Math.min(line.offset, margin), Math.min(1, margin)) - line.width / 2;
		const minX = box.minX - out;
		const minY = box.minY - out;
		const shape = rectShape(minX, minY, box.maxX + out - minX, box.maxY + out - minY, {
			name: "Border",
		});
		shape.fill = null;
		// Square corners, as a frame's are; the pattern's own lines keep their round joins.
		shape.stroke = {
			...patternStrokeOf(
				{ lineWidth: line.width, lineStyle: line.style },
				{ kind: "solid", color: line.color },
			),
			join: "miter",
		};
		shapes.push(shape);
	}

	return shapes;
};

/**
 * What a pattern's own shapes are cut off by: the box inside its margin, when it's clipped to
 * that or cropped in it, or the tile, when it repeats and what crosses an edge is drawn whole.
 */
export const clipOf = (
	options: TPattern,
	margin: number,
	box: TBox,
	wrap?: IWrap,
): { name: string; box: TBox } | null => {
	if (wrap) {
		return { name: "Tile", box: wrap.shown };
	}

	const isCut = cropOf(options) !== null || (options.clipsToMargin && margin > 0);

	return isCut ? { name: "Margin", box } : null;
};

/**
 * A pattern's own shapes put in the group that holds it, or, when they're cut off by a box
 * (`clipOf()`), in a clipped group inside that one whose mask is the box; the frame stays
 * outside it, in the margin.
 */
export const clippedToBox = (
	clip: { name: string; box: TBox } | null,
	top: TGroup,
	shapes: TShape[],
): { shapes: TShape[]; groups: TGroup[] } => {
	// A shape already in a group of the pattern's own (a line clipped to its shape) stays there.
	const nested = new Set(
		shapes.map((shape) => shape.groupId).filter((id): id is string => !!id && id !== top.id),
	);

	if (!clip) {
		return {
			shapes: shapes.map((shape) =>
				nested.has(shape.groupId ?? "") ? shape : { ...shape, groupId: top.id },
			),
			groups: [],
		};
	}

	const { name, box } = clip;
	const inner = makeGroup(`Inside ${name.toLowerCase()}`, { parentId: top.id, isClipped: true });
	const mask = rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: `${name} edge`,
	});
	const hidden = {
		...mask,
		id: `${inner.id}-edge`,
		fill: null,
		stroke: { ...mask.stroke, enabled: false },
	};

	return {
		shapes: [hidden, ...shapes].map((shape) =>
			nested.has(shape.groupId ?? "") ? shape : { ...shape, groupId: inner.id },
		),
		groups: [inner],
	};
};
