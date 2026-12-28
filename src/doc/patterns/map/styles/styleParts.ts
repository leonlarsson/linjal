import { turnOf } from "#/doc/patterns/coral/coralGrowth";
import { type TVec } from "#/lib/math";

import { type IMapLook, type TMapSheet } from "../mapSheet";
import { drawRailways, drawRoads, topsOn } from "../mapSigns";

/** The trades: what each draws its map with, and what it prints on top. */

export interface IMapStyle {
	name: string;
	/** Its own inks: paper, relief, water, green, accent, ink, and a second land color. */
	colorSets: { name: string; colors: string[] }[];
	/** How many contour lines, how wide, and how often a heavy one. */
	count: number;
	lineWidth: number;
	heavyLineEvery: number;
	hasLines?: boolean;
	climb?: number;
	look: IMapLook;
	draw: (sheet: TMapSheet) => void;
}

const NONE: IMapLook["shares"] = {
	shading: 0,
	heightColors: 0,
	woods: 0,
	rivers: 0,
	towns: 0,
	roads: 0,
	railways: 0,
	symbols: 0,
	overprint: 0,
	names: 0,
	grid: 0,
	travelers: 0,
};

export const lookOf = (
	land: IMapLook["land"],
	face: IMapLook["face"],
	shares: Partial<IMapLook["shares"]>,
): IMapLook => ({ land, face, shares: { ...NONE, ...shares } });

export const out = ([x, y]: TVec, share: number, by: number): TVec => {
	const [cos, sin] = turnOf(share);

	return [x + sin * by, y - cos * by];
};

/** Names of the towns, larger for larger ones. */
export const nameTowns = (
	sheet: TMapSheet,
	color: string,
	{
		sizes = [9, 11.5, 16],
		gap = 9,
		isUpper = false,
		halo = sheet.inks.paper,
		face,
	}: {
		sizes?: [number, number, number];
		gap?: number;
		isUpper?: boolean;
		halo?: string;
		face?: IMapLook["face"];
	} = {},
) => {
	for (const { at, name, rank } of sheet.towns()) {
		sheet.label(at, [isUpper ? name.toUpperCase() : name], {
			color,
			size: sizes[rank],
			gap: gap + rank * 4,
			// Out past the last of its houses.
			steps: 5,
			halo,
			face,
		});
	}
};

/** What nothing has drawn but every style can be asked for. */
export const drawTheRest = (
	sheet: TMapSheet,
	drawn: { roads?: boolean; railways?: boolean; towns?: boolean; trees?: boolean },
) => {
	const { inks } = sheet;

	if (!drawn.railways) {
		drawRailways(sheet, inks.ink, { width: 1.1 });
	}

	if (!drawn.roads) {
		drawRoads(sheet, { casing: inks.ink, fill: inks.paper, minor: inks.ink, width: 1.8 });
	}

	if (!drawn.towns) {
		const towns = sheet.towns();
		sheet.dots(
			towns.map(({ at }) => at),
			inks.ink,
			5,
		);

		for (const { at } of towns) {
			sheet.keep(at, 4);
		}

		nameTowns(sheet, inks.ink, { sizes: [8.5, 10, 13], gap: 6 });
	}
};

/** A way over the land between far places, for a trail, a course or a run. */
export const trailsOver = (sheet: TMapSheet, count: number, isDry = true) => {
	const towns = sheet.places().towns;
	const tops = topsOn(sheet, 12);
	const trails = Array.from({ length: count }, (_, i): TVec[] => {
		const from = towns[i % Math.max(towns.length, 1)]?.at ?? [0, 0];
		const to = tops[(i * 2) % Math.max(tops.length, 1)] ?? [100, 0];
		const last = towns[(i * 3 + 2) % Math.max(towns.length, 1)]?.at ?? [-100, 60];
		const { wayTo } = sheet.places();

		return [...wayTo(from, to, 60), ...wayTo(to, last, 60).slice(1)];
	});

	// What the water has come over is left out: the longest dry part is the trail.
	return isDry
		? trails
				.map((trail) =>
					sheet.dryRuns(trail).reduce((most, run) => (run.length > most.length ? run : most), []),
				)
				.filter((trail) => trail.length > 3)
		: trails;
};

export const ERAS = ["Qa", "Tv", "Tk", "Kg", "Km", "Jm", "Jr", "Ps", "Pv", "Cs", "Dv", "Og"];
