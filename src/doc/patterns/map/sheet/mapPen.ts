import type { TVec } from "#/lib/math";

import { turnOf } from "../../coral/coralGrowth";
import type { IPenLine } from "../../shared/pen";

import type { TMapBase } from "./mapBase";

/** Draws on a map by its own measures: raised with the land, and each ink printed a little off. */
export const mapPenOf = ({ own, pen, marks, origin, unit, heightAt, sea }: TMapBase) => {
	const rise = own.lift * 300;

	const slips = new Map(
		marks.map((color, i): [string, TVec] => {
			const [cos, sin] = turnOf(0.13 + i * 0.382);

			return [color, [cos * own.misprint * 7, sin * own.misprint * 7]];
		}),
	);
	const NO_SLIP: TVec = [0, 0];
	const put = ([x, y]: TVec, level?: number, slip = NO_SLIP): TVec => {
		const up = rise === 0 ? 0 : (level ?? Math.max(heightAt(x, y), sea)) * rise;

		return [origin[0] + (x + slip[0]) * unit, origin[1] + (y + slip[1] - up) * unit];
	};
	const slipOf = (color: string) =>
		own.misprint > 0 ? (slips.get(color.slice(0, 7)) ?? NO_SLIP) : NO_SLIP;

	const line = (spots: TVec[], { width: wide, level, ...rest }: IPenLine & { level?: number }) => {
		// None at all is asked for too, so what's empty for a moment is a shape all the same.
		if (spots.length !== 1) {
			const slip = slipOf(rest.color);
			pen.line(
				spots.map((spot) => put(spot, level, slip)),
				{ ...rest, width: wide * unit },
			);
		}
	};

	const area = (
		outlines: TVec[][],
		color: string,
		{
			name = "Area",
			holes = null,
			isSmooth = false,
			level,
			line: round_,
		}: {
			name?: string;
			holes?: ReadonlySet<number> | null;
			isSmooth?: boolean;
			level?: number;
			line?: { color: string; width: number };
		} = {},
	) => {
		const slip = slipOf(color);
		pen.area(
			outlines.map((outline) => outline.map((spot) => put(spot, level, slip))),
			color,
			name,
			holes,
			{ isSmooth, line: round_ && { ...round_, width: round_.width * unit } },
		);
	};

	const dots = (
		spots: TVec[],
		color: string,
		size: number,
		shape?: "circle" | "square" | "diamond" | "cross",
	) => {
		const slip = slipOf(color);
		pen.dots(
			spots.map((spot) => ({ at: put(spot, undefined, slip), share: 1 })),
			{ color, most: size * unit, shape },
		);
	};

	return { put, line, area, dots };
};

export type TMapPen = ReturnType<typeof mapPenOf>;
