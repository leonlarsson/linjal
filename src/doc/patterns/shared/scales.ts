import { makeGroup, newShapeOf } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";
import { type TShape } from "#/doc/schema/shape";
import { type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { gathered, type ILines } from "./linePaint";
import { circlesOf, regularOutline } from "./markShapes";
import { areaOf, middleOf, withinBox } from "./outlines";
import { backdropOf, NO_STROKE, outlinesParts } from "./outlinesShape";
import { gridAcross } from "./repeats/gridRepeats";
import { gridShown, type IWrap } from "./wrap";

/** One ring of a row of scales, in its color: the rows' in turn when flat, else the rings'. */
const scalesShape = (
	{ box, colors, variant }: TPattern,
	groupId: string,
	row: number,
	ring: number,
	parts: ILines,
) => {
	const inTurn = Math.max(colors.length - 1, 1);
	const color =
		variant === "flat"
			? colors[(((row % inTurn) + inTurn) % inTurn) + (colors.length > 1 ? 1 : 0)]
			: colors[(ring + 1) % colors.length];

	return newShapeOf({
		name: `Scales ${row + 1}`,
		groupId,
		...parts,
		origin: middleOf(box),
		fill: { kind: "solid", color },
		stroke: NO_STROKE,
	} as Partial<TShape>);
};

const scalesAcross = (
	options: TPattern,
	wrap: IWrap,
	groupId: string,
	radius: number,
	rings: number,
): TShape[] => {
	const { box } = options;
	const { columns, rows, cell } = gridAcross(options, wrap, [radius, radius / 2]);
	const [rx, ry] = [cell[0], cell[1] * 2];
	const { fromColumn, toColumn, fromRow, toRow } = gridShown(wrap, columns, rows, 3);
	const rowsShown = Array.from({ length: toRow - fromRow + 1 }, (_, i) => fromRow + i);

	return rowsShown.flatMap((row) =>
		Array.from({ length: rings }, (_, ring) => {
			const share = (1 - ring / rings) * (rings === 1 ? 0.96 : 1);
			const curved: { at: TVec; radius: number; radiusY: number }[] = [];

			for (let column = fromColumn; column <= toColumn; column++) {
				if ((((column + row) % 2) + 2) % 2 === 0) {
					const at: TVec = [box.minX + column * cell[0], box.minY + row * cell[1]];
					curved.push({ at, radius: rx * share, radiusY: ry * share });
				}
			}

			return scalesShape(options, groupId, row, ring, gathered([circlesOf(curved)]));
		}),
	);
};

/** The most squares as wide as a scale's radius that fit the box, however small it's asked for. */
export const MOST_SCALES = 700;

/** Fish scales, each a fan of rings, in rows that each overlap the one above. */
export const scalesIn = (options: TPattern, wrap?: IWrap): IPatternMade => {
	const { box, size, variant } = options;
	const group = makeGroup("Scales");
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const radius = Math.max(size, Math.sqrt((width * height) / MOST_SCALES), 3);
	const rings = variant === "flat" ? 1 : Math.min(Math.max(Math.round(options.count), 1), 8);
	const shapes: TShape[] = [backdropOf(options, group.id, wrap)];

	if (wrap) {
		return {
			shapes: [...shapes, ...scalesAcross(options, wrap, group.id, radius, rings)],
			groups: [group],
		};
	}

	const isWhole = ([x, y]: TVec, reach: number) =>
		x - reach >= box.minX &&
		x + reach <= box.maxX &&
		y - reach >= box.minY &&
		y + reach <= box.maxY;

	for (let row = 0; box.minY + (row - 1) * (radius / 2) < box.maxY; row++) {
		const y = box.minY + row * (radius / 2);
		const shift = row % 2 === 0 ? 0 : radius;

		for (let ring = 0; ring < rings; ring++) {
			const reach = radius * (1 - ring / rings) * (rings === 1 ? 0.96 : 1);
			const curved: { at: TVec; radius: number }[] = [];
			const cut: TVec[][] = [];

			for (let x = box.minX - radius * 2 + shift; x < box.maxX + radius; x += radius * 2) {
				const at: TVec = [x, y];

				if (isWhole(at, reach)) {
					curved.push({ at, radius: reach });
				} else {
					// Cut by the box: drawn of short straight sides instead of curves.
					const kept = withinBox(regularOutline(at, reach, 40, 0), box);

					if (kept.length >= 3 && areaOf(kept) > 0.5) {
						cut.push(kept);
					}
				}
			}

			if (curved.length + cut.length === 0) {
				continue;
			}

			shapes.push(
				scalesShape(
					options,
					group.id,
					row,
					ring,
					gathered([circlesOf(curved), outlinesParts(cut)]),
				),
			);
		}
	}

	return { shapes, groups: [group] };
};
