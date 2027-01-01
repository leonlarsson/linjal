import { bundlesOf, type IBundledLine } from "./metroBundles";
import { type IMetroGrid, metroGridOf } from "./metroGrid";
import { hubsOf, type IHub } from "./metroHubs";
import { linePlansOf } from "./metroLines";
import { metroRoutesOf } from "./metroRoutes";
import type { IMetroOptions } from "./metroSchema";
import { type IStation, stationsOf } from "./metroStations";
import { styleOfMetro } from "./metroStyles";

/** A Metro laid out: everything but how it's drawn. */
export interface IMetroLayout {
	grid: IMetroGrid;
	hubs: IHub[];
	lines: IBundledLine[];
	stations: IStation[];
}

const layoutOf = (given: IMetroOptions): IMetroLayout => {
	const { mostLines = given.count } = styleOfMetro(given.variant);
	const options = { ...given, count: Math.min(given.count, mostLines) };
	const grid = metroGridOf(options);
	const hubs = hubsOf(options, grid);
	const plans = linePlansOf(options, grid, hubs);
	const bundles = bundlesOf(metroRoutesOf(options, grid, hubs, plans), hubs, grid);

	return {
		grid,
		hubs,
		lines: bundles.lines,
		stations: stationsOf(grid, hubs, bundles),
	};
};

/** The last few laid out: what moves is drawn on one, so a loop lays it out once. */
const laidOut: { key: string; layout: IMetroLayout }[] = [];

const MOST_KEPT = 4;

export const metroLayoutFor = (options: IMetroOptions): IMetroLayout => {
	const { box, size, count, angle, seed, variant, metro } = options;
	const isOwn = !metro.dealsHubs && metro.hubs.length > 0;
	const grid = isOwn ? metroGridOf(options) : null;
	// Of what's someone's own only what lines go by, since its look may change with every frame.
	const key = JSON.stringify([
		...[box, size, count, angle, seed, variant],
		...[metro.mostTogether, metro.togetherness, metro.straightness, metro.endsInside],
		metro.loopCount,
		grid &&
			metro.hubs.map(({ id, x, y }) => [
				id,
				grid.nearest([box.minX + x * (box.maxX - box.minX), box.minY + y * (box.maxY - box.minY)]),
			]),
		metro.lines.map(({ id, hubIds, isLoop }) => [id, hubIds, isLoop]),
	]);
	const known = laidOut.find((one) => one.key === key);

	if (known) {
		return known.layout;
	}

	const layout = layoutOf(options);
	laidOut.unshift({ key, layout });
	laidOut.length = Math.min(laidOut.length, MOST_KEPT);

	return layout;
};
