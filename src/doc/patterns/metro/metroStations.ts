import type { TVec } from "#/lib/math";

import type { bundlesOf, IBundledLine } from "./metroBundles";
import type { IMetroGrid } from "./metroGrid";
import type { IHub } from "./metroHubs";

/** Where the lines of a Metro meet and end. Their other stops are in `metroStops.ts`. */

/** The lines that lie one way at a station, from its leftmost slot to its rightmost. */
export interface ITrackHere {
	way: number;
	slots: { line: number; slot: number }[];
}

export interface IStation {
	place: TVec;
	lines: number[];
	kind: "end" | "interchange";
	/** The track most of its lines lie on, and the others that come by. */
	tracks: ITrackHere[];
}

/** The tracks at each place, by the number of the place, and which slot each line has on them. */
const passingOf = (lines: IBundledLine[], grid: IMetroGrid) => {
	const { steps } = grid.lattice;
	const half = steps.length / 2;
	const passing = new Map<number, Map<number, ITrackHere["slots"]>>();

	lines.forEach(({ route: { places }, slots }, line) => {
		const passBy = (at: number, step: number) => {
			const [[c, r], [nc, nr]] = [places[step], places[step + 1]];
			const way = steps.findIndex(([x, y]) => x === nc - c && y === nr - r);
			const here = passing.get(at) ?? new Map<number, ITrackHere["slots"]>();
			const track = here.get(way % half) ?? [];
			const slot = way < half ? slots[step] : -slots[step] + 0;

			// Under a marker a line may come in one slot and go out another.
			if (!track.some((one) => one.line === line && one.slot === slot)) {
				track.push({ line, slot });
			}

			here.set(way % half, track);
			passing.set(at, here);
		};

		places.forEach((place, i) => {
			const at = grid.indexOf(place);

			if (i > 0) {
				passBy(at, i - 1);
			}

			if (i < places.length - 1) {
				passBy(at, i);
			}
		});
	});
	const linesOn = ({ slots }: ITrackHere) => new Set(slots.map(({ line }) => line)).size;
	const tracksAt = (at: number): ITrackHere[] =>
		[...(passing.get(at) ?? [])]
			.map(([way, slots]) => ({ way, slots: [...slots].sort((a, b) => a.slot - b.slot) }))
			.sort((a, b) => linesOn(b) - linesOn(a) || a.way - b.way);

	return { passing, tracksAt };
};

/**
 * Where one bundle crosses another with both running straight on.
 * It says which way the upper one goes, and how far the lower one reaches from its middle.
 */
export const crossingsOf = (lines: IBundledLine[], grid: IMetroGrid) => {
	const { passing, tracksAt } = passingOf(lines, grid);
	const isBent = new Set<number>();

	for (const { route } of lines) {
		const { places } = route;
		places.forEach(([c, r], i) => {
			const [before, after] = [places[i - 1], places[i + 1]];
			const isStraight =
				before && after && c - before[0] === after[0] - c && r - before[1] === after[1] - r;

			if (!isStraight) {
				isBent.add(grid.indexOf([c, r]));
			}
		});
	}

	return [...passing.keys()]
		.sort((a, b) => a - b)
		.flatMap((at) => {
			const [upper, lower, third] = tracksAt(at);

			if (!lower || third || isBent.has(at)) {
				return [];
			}

			return [
				{
					at: [at % grid.columns, Math.floor(at / grid.columns)] as TVec,
					way: upper.way,
					over: upper.slots,
					under: Math.max(...lower.slots.map(({ slot }) => Math.abs(slot))),
				},
			];
		});
};

export const stationsOf = (
	grid: IMetroGrid,
	hubs: IHub[],
	{ lines, made }: ReturnType<typeof bundlesOf>,
): IStation[] => {
	const { passing, tracksAt } = passingOf(lines, grid);
	const ending = new Map<number, number[]>();

	lines.forEach(({ route }, line) => {
		const { places, plan } = route;
		[places[0], places[places.length - 1]].forEach((place, i) => {
			if (plan.endsInside[i]) {
				const at = grid.indexOf(place);
				ending.set(at, [...(ending.get(at) ?? []), line]);
			}
		});
	});

	const linesOf = (tracks: ITrackHere[]) =>
		[...new Set(tracks.flatMap(({ slots }) => slots.map(({ line }) => line)))].sort(
			(a, b) => a - b,
		);

	const marked = [
		...hubs.map(({ place, isPlaced }) => ({ place, isPlaced })),
		...made.map(({ place }) => ({ place, isPlaced: false })),
	].filter(
		// One that someone placed is there whatever goes by it, but a dealt one needs two lines.
		({ place, isPlaced }) =>
			passing.has(grid.indexOf(place)) &&
			(isPlaced || linesOf(tracksAt(grid.indexOf(place))).length > 1),
	);
	const stations: IStation[] = marked.map(({ place }) => {
		const tracks = tracksAt(grid.indexOf(place));

		return { place, kind: "interchange", tracks, lines: linesOf(tracks) };
	});

	for (const [at, ended] of ending) {
		const place: TVec = [at % grid.columns, Math.floor(at / grid.columns)];

		if (marked.some((one) => grid.stepsBetween(one.place, place) === 0)) {
			continue;
		}

		const tracks = tracksAt(at)
			.map(({ way, slots }) => ({ way, slots: slots.filter(({ line }) => ended.includes(line)) }))
			.filter(({ slots }) => slots.length > 0);
		stations.push({ place, kind: "end", tracks, lines: ended });
	}

	return stations;
};
