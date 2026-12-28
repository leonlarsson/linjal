import type { IHorizonPart } from "../../shared/horizon";
import type { IVolume } from "../cityBuildings";
import type { ICityPlan, IPlot, ITrack } from "../cityPlan";
import { LEVEL } from "../citySheet";
import { isMirroredIn } from "../cityWater";

import type { TCityPen } from "./cityPen";
import type { IShadedRoof } from "./cityShadows";
import { tallestOf, tipOf } from "./cityTips";
import { cityWindowsOf } from "./cityWindows";
import { drawBox } from "./drawBox";
import { drawRound } from "./drawRound";
import { drawTree } from "./drawTree";
import { isTree } from "./isTree";
import type { TLaidCity } from "./laidCity";

/** How far past a street what's before it is asked for, in plots: what goes along it is that wide. */
const BESIDE = 0.7;

/** Draws houses and trees, the nearest first, so what's behind is only drawn where it's seen. */
export const drawStanding = (
	pen: TCityPen,
	plan: ICityPlan,
	{ standing }: TLaidCity,
	lakes: IPlot[],
) => {
	const { view, horizon } = pen;
	const windows = cityWindowsOf(pen);
	const roofs: IShadedRoof[] = [];
	const tips: NonNullable<ReturnType<typeof tipOf>>[] = [];

	const drawVolume = (one: IVolume, level: number) => {
		const tip = tipOf(pen, one);

		if (tip) {
			tips.push(tip);
		}

		if (lakes.some((lake) => isMirroredIn(lake, one, view))) {
			windows.panes.set(one, []);
		}

		const faces =
			one.kind === "box"
				? drawBox(pen, windows, roofs, one, level)
				: drawRound(pen, windows, one, level);

		// What stands on it is nearer than all of what's behind, and lies over it.
		for (const other of one.on) {
			drawVolume(other, level + 1);
		}

		for (const face of faces) {
			horizon.cover(face);
		}
	};

	const fronts = new Map<string, IHorizonPart>();
	const plotOf = (cell: string): IPlot => {
		const [across, down] = cell.split("|").map(Number);
		const { from: i0, to: i1 } = plan.alongI[across];
		const { from: j0, to: j1 } = plan.alongJ[down];

		return { i0, i1, j0, j1 };
	};

	for (const { cell, isOpen, ones } of standing) {
		if (isOpen) {
			const { i0, i1, j0, j1 } = plotOf(cell);
			const [from, to] = [
				view.at(i0 - BESIDE, j1 + BESIDE)[0],
				view.at(i1 + BESIDE, j0 - BESIDE)[0],
			];
			fronts.set(cell, horizon.partOf(from, to));
		}

		for (const one of ones) {
			if (isTree(one)) {
				drawTree(pen, one);
			} else {
				drawVolume(one, LEVEL.building);
			}
		}
	}

	const trackAt = (tracks: ITrack[], at: number) =>
		tracks.findIndex(({ from, to }) => at >= from && at < to);

	return {
		roofs,
		windows: windows.windows,
		panes: windows.panes,
		tips: tallestOf(tips),
		frontOf: (i: number, j: number) =>
			fronts.get(`${trackAt(plan.alongI, i)}|${trackAt(plan.alongJ, j)}`) ?? null,
	};
};
