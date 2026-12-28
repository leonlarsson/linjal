import { parseColor } from "#/lib/color";
import { IDENTITY } from "#/lib/math";

import { type IFinishSheet, unitOf } from "../finishes/finishParts";
import type { TFinishSheet } from "../finishes/finishSchema";

import type { IDrawItem } from "./drawList";
import type { IPosedShape } from "./posed";
import { maskPathOf } from "./reach";

/** A finishing sheet where it is now: its box, and what its finishes have to know of the picture. */
export const sheetOf = (
	posed: Pick<IPosedShape, "shape" | "copies" | "layers" | "masks">,
	{ colors }: TFinishSheet,
	backdrop: IDrawItem[],
): IFinishSheet => {
	const { shape } = posed;
	const [xs, ys] = [shape.points.map((point) => point.x), shape.points.map((point) => point.y)];
	const box = {
		minX: Math.min(...xs),
		minY: Math.min(...ys),
		maxX: Math.max(...xs),
		maxY: Math.max(...ys),
	};
	const under = backdrop.at(0)?.fill?.paint;

	return {
		id: shape.id,
		box,
		unit: unitOf(box),
		matrix: posed.copies[0] ?? IDENTITY,
		colors,
		ground: under?.kind === "solid" && parseColor(under.color).a === 1 ? under.color : null,
		layers: posed.layers,
		clips: posed.masks.length > 0 ? posed.masks.map(maskPathOf) : undefined,
	};
};
