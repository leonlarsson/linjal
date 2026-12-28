import { clamp, type TVec } from "#/lib/math";

import type { TPattern } from "../../patternSchema";
import { type IFace, newHorizon } from "../../shared/horizon";
import { withinBox } from "../../shared/outlines";
import { CITY_SHADES } from "../cityColors";
import type { ICityView, IPlot } from "../cityPlan";
import { type ICityPart, newCitySheet, type TCitySheet } from "../citySheet";

/** What draws on a city's sheet: flat on the ground, or as much as what's in front leaves in sight. */
export const cityPenOf = ({ box, seed, city }: TPattern, view: ICityView) => {
	const sheet = newCitySheet();
	const horizon = newHorizon(box);
	/** What a px of a picture 1080 px along its shorter side measures here. */
	const unit = Math.min(box.maxX - box.minX, box.maxY - box.minY) / 1080;
	const shareOf = (value: number) => Math.round(clamp(value, 0, 1) * CITY_SHADES) / CITY_SHADES;

	const flatOn = (on: TCitySheet, level: number, part: ICityPart, plots: IPlot[]) =>
		on.put(
			level,
			part,
			plots.flatMap(({ i0, j0, i1, j1 }) => {
				const outline = withinBox(
					[view.at(i0, j0), view.at(i1, j0), view.at(i1, j1), view.at(i0, j1)],
					box,
				);

				return outline.length > 2 ? [outline] : [];
			}),
		);

	const flat = (level: number, part: ICityPart, plots: IPlot[]) =>
		flatOn(sheet, level, part, plots);

	/** The horizon keeps to the other three sides of the picture; the top one cuts it here. */
	const withinTop = (pieces: TVec[][]) =>
		pieces
			.map((piece) => (piece.some(([, y]) => y < box.minY) ? withinBox(piece, box) : piece))
			.filter((piece) => piece.length > 2);

	const seen = (level: number, part: ICityPart, face: IFace, hasLines = false) => {
		const pieces = withinTop(horizon.seenOf(face));

		if (pieces.length > 0) {
			sheet.put(level, part, pieces, hasLines);
		}

		return pieces.length > 0;
	};

	return { box, seed, city, view, unit, sheet, horizon, shareOf, flatOn, flat, withinTop, seen };
};

export type TCityPen = ReturnType<typeof cityPenOf>;
