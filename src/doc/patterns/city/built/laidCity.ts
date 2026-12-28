import { clamp, lerp, type TVec } from "#/lib/math";

import type { TPattern } from "../../patternSchema";
import { builtBlock, greenBlock, type IBlockSetting, type IPatch } from "../cityBlocks";
import { dressed, type IVolume, type TStanding } from "../cityBuildings";
import {
	type cityHeightsOf,
	type ICityPlan,
	type ILaidPlace,
	type IPlot,
	type ITrack,
	type TCityStyle,
} from "../cityPlan";
import { throwFor } from "../cityThings";
import { type ISailing, sailingOn } from "../cityTraffic";

import { isTree } from "./isTree";
import { towersOn } from "./towersOn";

const isInSight = (
	{ i0, j0, i1, j1 }: IPlot,
	view: ICityPlan["view"],
	box: TPattern["box"],
	highest: number,
) =>
	view.at(i1, j0)[0] > box.minX &&
	view.at(i0, j1)[0] < box.maxX &&
	view.at(i1, j1)[1] > box.minY &&
	view.at(i0, j0)[1] - (highest + 1) * view.rise < box.maxY;

/** What a city is laid out as, block by block and street by street, before any of it is drawn. */
export const laidCityOf = (
	options: TPattern,
	plan: ICityPlan,
	{ tallest, highest, towerHeight, usualHeight }: ReturnType<typeof cityHeightsOf>,
	unit: number,
) => {
	const { box, seed, city, stray } = options;
	const { view } = plan;
	const cityStyle = (options.variant || "metropolis") as TCityStyle;

	const shadeOf = (height: number, quarter: number) =>
		city.colorsBy === "quarter"
			? clamp(quarter * 0.85 + (height / tallest) * 0.25, 0, 1)
			: clamp((height / (tallest * 0.85)) ** 0.62 * 0.92 + (quarter - 0.5) * 0.55, 0, 1);

	const cells: { across: ITrack; down: ITrack; a: number; b: number; away: number }[] = [];
	plan.alongI.forEach((across, a) => {
		plan.alongJ.forEach((down, b) => {
			cells.push({ across, down, a, b, away: a + b });
		});
	});
	cells.sort((one, other) => other.away - one.away);
	const greenAt = new Map<string, ILaidPlace | null>();
	const greenOf = (across: ITrack, down: ITrack) => {
		const key = `${across.index}|${down.index}`;
		let known = greenAt.get(key);

		if (known === undefined) {
			known = plan.greenOf(across, down);
			greenAt.set(key, known);
		}

		return known;
	};
	const towers = towersOn(plan, box);
	const roomOver = ({ i0, j0 }: IPlot) =>
		Math.max((view.at(i0, j0)[1] - box.minY) / view.rise - 0.6, tallest * 0.4, 1);
	const standing: { cell: string; isOpen: boolean; ones: TStanding[] }[] = [];
	const boats: ISailing[] = [];
	const lawns: IPlot[] = [];
	const patches: IPatch[] = [];
	const pavements: IPlot[] = [];
	const lakes: IPlot[] = [];
	const dashes: IPlot[] = [];
	const lamps: TVec[] = [];
	const layStreet = (plot: IPlot, isAlongI: boolean, isAvenue: boolean) => {
		const [from, to] = isAlongI ? [plot.i0, plot.i1] : [plot.j0, plot.j1];
		const [near, far] = isAlongI ? [plot.j0, plot.j1] : [plot.i0, plot.i1];
		const wide = far - near;
		const across = (a0: number, a1: number, b0: number, b1: number): IPlot =>
			isAlongI ? { i0: a0, i1: a1, j0: b0, j1: b1 } : { j0: a0, j1: a1, i0: b0, i1: b1 };
		const apart = isAvenue ? 0.95 : 1.25;
		const lights = Math.max(Math.round((to - from) / apart), 1);

		for (let k = 0; k < lights && view.halfWidth * 0.3 > unit * 3; k++) {
			const at = lerp(from, to, (k + 0.5) / lights);
			const over = k % 2 === 0 ? near + 0.06 : far - 0.06;
			lamps.push(isAlongI ? [at, over] : [over, at]);
		}

		if (cityStyle === "blocks" || city.detail <= 0 || view.halfWidth * 0.05 < unit * 0.7) {
			return;
		}

		if (isAvenue && wide > 0.5) {
			const middle = (near + far) / 2;

			for (let at = from + 0.5; at < to - 0.7; at += 0.62) {
				dashes.push(across(at, at + 0.3, middle - 0.022, middle + 0.022));
			}

			for (let at = near + 0.1; at < far - 0.1; at += 0.15) {
				dashes.push(across(from + 0.1, from + 0.32, at, at + 0.075));
			}
		}
	};
	/** A street between two blocks of one park is part of it, but for an avenue over a lake. */
	const parkOver = (across: ITrack, down: ITrack) => {
		const green = greenOf(across, down);
		const next = (tracks: ITrack[], track: ITrack) =>
			track.isStreet ? (tracks[tracks.indexOf(track) + 1] ?? track) : track;
		const [beside, below] = [next(plan.alongI, across), next(plan.alongJ, down)];
		const isBridge =
			green?.kind === "lake" &&
			((across.isStreet && across.isAvenue) || (down.isStreet && down.isAvenue));

		return green &&
			!isBridge &&
			green === greenOf(beside, below) &&
			green === greenOf(beside, down) &&
			green === greenOf(across, below)
			? green
			: null;
	};
	const inItsColors = (
		one: IVolume,
		{ isPlain, near, a, b }: { isPlain: boolean; near: ILaidPlace[]; a: number; b: number },
	): IVolume => {
		const dress = { wallSet: 0, roofSet: 0, isPlain };
		city.colorSets.forEach(({ id, covers, placeId, share }, k) => {
			const isThere =
				placeId === null || one.placeId === placeId || near.some((place) => place.id === placeId);

			if (!isThere || throwFor(seed, id, a, b) >= share) {
				return;
			}

			if (covers !== "roofs") {
				dress.wallSet = k + 1;
			}

			if (covers !== "walls") {
				dress.roofSet = k + 1;
			}
		});

		return dressed(one, dress);
	};

	for (const { across, down, a, b } of cells) {
		const plot: IPlot = { i0: across.from, i1: across.to, j0: down.from, j1: down.to };

		if (!isInSight(plot, view, box, highest)) {
			continue;
		}

		const cell = `${a}|${b}`;

		if (across.isStreet || down.isStreet) {
			const park = parkOver(across, down);

			if (park) {
				(park.kind === "lake" ? lakes : lawns).push(plot);
			} else {
				standing.push({ cell, isOpen: true, ones: [] });

				if (across.isStreet !== down.isStreet) {
					layStreet(plot, down.isStreet, across.isAvenue || down.isAvenue);
				}
			}

			continue;
		}

		const green = greenOf(across, down);
		const style = plan.styleOf(across, down) ?? cityStyle;
		const setting: IBlockSetting = {
			style,
			plan,
			seed,
			city,
			stray,
			shadeOf,
			towerHeight,
			usualHeight,
			roomOver,
			towers: towers.get(`${across.index}|${down.index}`) ?? [],
			a: across.index,
			b: down.index,
		};
		const made = green ? greenBlock(plot, green, setting) : builtBlock(plot, setting);
		(green ? (green.kind === "lake" ? lakes : lawns) : pavements).push(plot);
		patches.push(...made.patches);
		const boat =
			green?.kind === "lake" && setting.towers.length === 0
				? sailingOn(plot, seed, across.index, down.index)
				: null;

		if (boat) {
			boats.push(boat);
		}

		const near = plan.centersOf(across, down);
		const ones = made.standing.map((one, k) =>
			isTree(one)
				? one
				: inItsColors(one, {
						isPlain: style === "blocks",
						near,
						a: across.index * 64 + (made.isAlike ? 0 : k),
						b: down.index,
					}),
		);
		standing.push({ cell, isOpen: boat !== null, ones });
	}

	return { standing, boats, lawns, patches, pavements, lakes, dashes, lamps, parkOver };
};

export type TLaidCity = ReturnType<typeof laidCityOf>;
