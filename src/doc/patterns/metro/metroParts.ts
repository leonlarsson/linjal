import { clamp, smooth, type TVec } from "#/lib/math";

import { lengthOfLine, partOfLine } from "../shared/lattice";

import { type IBundledLine, spotsOf } from "./metroBundles";
import { HAIR, type IMetroGrid } from "./metroGrid";
import { type IMetroLayout, metroLayoutFor } from "./metroLayout";
import { MOST_SLIP } from "./metroOdd";
import { type IMetroOptions, MOST_ACROSS } from "./metroSchema";
import { type IStop, stopsOf } from "./metroStops";

/** Where everything on a Metro is in px: its lines side by side, and the stops along them. */

export interface IMetroParts {
	layout: IMetroLayout;
	/** How far it is from one line to the next beside it, and how wide a line is. */
	pitch: number;
	width: number;
	/** The widest lines are taken to be where room is made for them, so nothing jumps as they swell. */
	roomPitch: number;
	/** The course of each line. */
	spots: TVec[][];
	stops: IStop[];
	/** How far apart lines side by side are at a spot, where they may fan open. */
	pitchAt: (at: TVec) => number;
	/** How large the mark at a place is: as the largest of the hubs someone put there. */
	sizeAt: (place: TVec) => number;
}

/** How wide lines are at least taken to be when room is made, in steps of the lattice. */
const LEAST_ROOM = 0.3;

/** How much further apart lines are where they fan open the most. */
const MOST_FAN = 1.6;

export const movedBy = ([x, y]: TVec, [dx, dy]: TVec, by: number): TVec => [
	x + dx * by,
	y + dy * by,
];

/** Which way a step of the lattice goes in px, and what's to the right of it. */
export const headingOn = (grid: IMetroGrid, place: TVec, way: number) => {
	const [x, y] = grid.lattice.steps[way];
	const [[ax, ay], [bx, by]] = [grid.placeAt(...place), grid.placeAt(place[0] + x, place[1] + y)];
	const far = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2);
	const on: TVec = [(bx - ax) / far, (by - ay) / far];

	return { on, right: [-on[1], on[0]] as TVec };
};

const offStretch = ([x, y]: TVec, [ax, ay]: TVec, [bx, by]: TVec) => {
	const [dx, dy] = [bx - ax, by - ay];
	const along = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);

	return Math.hypot(ax + dx * along - x, ay + dy * along - y);
};

/** A line's course, going on further wherever it leaves the picture. */
const goneOn = (spots: TVec[], [isInside, endsInside]: [boolean, boolean], far: number) => {
	const last = spots.length - 1;
	const past = ([ax, ay]: TVec, [bx, by]: TVec): TVec => {
		const long = Math.hypot(bx - ax, by - ay) || 1;

		return [bx + ((bx - ax) / long) * far, by + ((by - ay) / long) * far];
	};

	return [
		...(isInside ? [] : [past(spots[1], spots[0])]),
		...spots,
		...(endsInside ? [] : [past(spots[last - 1], spots[last])]),
	];
};

/** A line's course with its slots spread wider, by how wide they're spread at each spot. */
const fannedOpen = (
	spots: TVec[],
	{ route, slots }: IBundledLine,
	grid: IMetroGrid,
	widerAt: (at: TVec) => number,
): TVec[] => {
	const places = route.places.map((place) => grid.placeAt(...place));
	const long = lengthOfLine(spots);
	const many = Math.max(Math.ceil(long / (grid.step / 8) - HAIR), 1);
	const walked = Array.from({ length: many + 1 }, (_, i): TVec => {
		const at = (long * i) / many;
		const [spot] = partOfLine(spots, Math.min(at, long - 1e-6), long);

		return spot ?? spots[spots.length - 1];
	});
	let step = 0;
	const offs = walked.map((at) => {
		while (
			step < slots.length - 1 &&
			offStretch(at, places[step + 1], places[step + 2]) <
				offStretch(at, places[step], places[step + 1]) - HAIR
		) {
			step++;
		}

		return slots[step] * widerAt(at);
	});

	return walked.map((at, i) => {
		const near = offs.slice(Math.max(i - 4, 0), i + 5);
		const [before, after] = [walked[Math.max(i - 1, 0)], walked[Math.min(i + 1, many)]];
		const [dx, dy] = [after[0] - before[0], after[1] - before[1]];
		const far = Math.hypot(dx, dy) || 1;
		const off = near.reduce((sum, one) => sum + one, 0) / near.length;

		return [at[0] - (dy / far) * off, at[1] + (dx / far) * off];
	});
};

export const metroPartsOf = (options: IMetroOptions, isRoomy = false): IMetroParts => {
	const { metro } = options;
	const layout = metroLayoutFor(options);
	const { grid, lines, stations } = layout;
	const { step } = grid;
	const most = (MOST_ACROSS / metro.mostTogether) * step;
	const wanted = Math.min(metro.lineWidth * (1 + metro.bundleGap) * step, most);
	const roomPitch = Math.max(wanted, Math.min(LEAST_ROOM * step, most));
	const pitch = isRoomy ? roomPitch : wanted;
	const met = stations.filter(({ kind }) => kind === "interchange");
	const markers = new Map(met.map(({ place, tracks }) => [String(place), tracks[0].way]));
	const held = stations.map(({ place }) => grid.placeAt(...place));
	/** How far lines are from any interchange or end, which holds them together: 0 at one, 1 well away. */
	const looseAt = ([x, y]: TVec) =>
		held.reduce(
			(least, [hx, hy]) =>
				Math.min(least, smooth(clamp(Math.hypot(x - hx, y - hy) / step / 2.5, 0, 1))),
			1,
		);
	const widerAt = (at: TVec) => pitch * MOST_FAN * metro.unravel * looseAt(at);
	const courses = lines.map((line) => {
		const course = spotsOf(line, grid, { pitch, rounding: metro.cornerRounding }, markers);
		const { isLoop, endsInside } = line.route.plan;

		// Always as far, so trains keep their places as the map begins to slide in from past the edge.
		return isLoop ? course : goneOn(course, endsInside, (MOST_SLIP + 1) * step);
	});

	return {
		layout,
		pitch,
		width: pitch / (1 + metro.bundleGap),
		roomPitch,
		spots:
			metro.unravel > 0
				? courses.map((spots, i) => fannedOpen(spots, lines[i], grid, widerAt))
				: courses,
		stops: stopsOf(options, layout, roomPitch),
		pitchAt: (at) => pitch + widerAt(at),
		sizeAt: (place) => {
			const ids = layout.hubs.find((hub) => grid.stepsBetween(hub.place, place) === 0)?.ids ?? [];
			const sizes = metro.hubs.filter(({ id }) => ids.includes(id)).map(({ size }) => size);

			return sizes.length > 0 ? Math.max(...sizes) : 1;
		},
	};
};
