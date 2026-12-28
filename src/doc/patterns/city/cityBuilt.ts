import type { TPattern } from "../patternSchema";
import { sizeFor } from "../shared/cellSizes";
import type { IHorizonPart } from "../shared/horizon";
import { middleOf } from "../shared/outlines";

import { cityPenOf } from "./built/cityPen";
import { cityShadowsOf } from "./built/cityShadows";
import type { ICityTip } from "./built/cityTips";
import type { ICityWindow } from "./built/cityWindows";
import { drawGround } from "./built/drawGround";
import { drawStanding } from "./built/drawStanding";
import { isTree } from "./built/isTree";
import { laidCityOf } from "./built/laidCity";
import { type IRipple, ripplesOn } from "./built/ripplesOn";
import { unitedPlots } from "./built/unitedPlots";
import { cityHeightsOf, cityPlanOf, type ICityView, type IPlot } from "./cityPlan";
import type { ICityLayer } from "./citySheet";
import { type IRoad, type ISailing, roadsOf } from "./cityTraffic";
import { type ILakeGlints, layWater } from "./cityWater";

/** An Isometric city as it's built, whatever the hour and before anything moves in it. */

/** How many cells a square of a plot's width counts for: how small plots can be goes by it. */
export const CITY_CELLS = 3.3;

export interface IBuiltCity {
	view: ICityView;
	/** What a px of a picture 1080 px along its shorter side measures here. */
	unit: number;
	layers: ICityLayer[];
	/** The shadows everything throws, so long for how high it stands: on the ground, and on roofs. */
	shadowsAt: (length: number) => { layers: ICityLayer[]; ground: IPlot[] };
	windows: ICityWindow[];
	tips: ICityTip[];
	roads: IRoad[];
	boats: ISailing[];
	ripples: IRipple[];
	glints: ILakeGlints;
	frontOf: (i: number, j: number) => IHorizonPart | null;
}

/** The settings a city is built by: the rest only color it, light it or move it. */
const builtBy = (options: TPattern) => {
	const { box, size, seed, variant, stray, height, city } = options;
	const { hour, clouds, contrast, shadowStrength, traffic, lights, trees, colorSets, ...own } =
		city;

	return JSON.stringify([
		box,
		size,
		seed,
		variant,
		stray,
		height,
		own,
		trees.map(({ color, ...tree }) => [tree, color === null]),
		colorSets.map(({ colors, ...set }) => set),
		lights.filter(({ kind }) => kind === "lamps").map(({ id }) => id),
	]);
};

const MOST_KEPT = 4;
const kept = new Map<string, IBuiltCity>();

export const builtCityOf = (asked: TPattern): IBuiltCity => {
	const options = { ...asked, size: sizeFor(asked.box, asked.size, CITY_CELLS) };
	const key = builtBy(options);
	const known = kept.get(key) ?? buildCity(options);
	kept.delete(key);
	kept.set(key, known);

	if (kept.size > MOST_KEPT) {
		kept.delete(kept.keys().next().value as string);
	}

	return known;
};

const buildCity = (options: TPattern): IBuiltCity => {
	const { box } = options;
	const origin = middleOf(box);
	const heights = cityHeightsOf(options, {
		width: box.maxX - box.minX,
		height: box.maxY - box.minY,
	});
	const plan = cityPlanOf(options, heights.highest);
	const pen = cityPenOf(options, plan.view);
	const laid = laidCityOf(options, plan, heights, pen.unit);
	const houses = laid.standing.flatMap(({ ones }) =>
		ones.flatMap((one) => (isTree(one) ? [] : [one])),
	);
	const lakes = unitedPlots(laid.lakes);
	// In this order: what's drawn later on a level lies over what was drawn before it.
	const { streetLamps } = drawGround(pen, laid);
	const { roofs, windows, panes, tips, frontOf } = drawStanding(pen, plan, laid, lakes);
	const glints = layWater(lakes, houses, (one) => panes.get(one) ?? [], streetLamps, {
		...pen,
		put: pen.sheet.put,
	});

	return {
		view: plan.view,
		unit: pen.unit,
		layers: pen.sheet.layers("c", origin),
		shadowsAt: cityShadowsOf(pen, houses, roofs, origin),
		windows,
		tips,
		roads: roadsOf(
			plan.alongI,
			plan.alongJ,
			(across, down) => laid.parkOver(across, down) === null,
		),
		boats: laid.boats,
		ripples: ripplesOn(pen, lakes),
		glints,
		frontOf,
	};
};
