import type { TVec } from "#/lib/math";

import type { IMetroLayout } from "./metroLayout";
import type { IMetroOptions } from "./metroSchema";
import type { ITrackHere } from "./metroStations";

/** Where lines of a Metro stop between its interchanges: as far apart all along a stretch. */

export interface IStop extends ITrackHere {
	at: TVec;
	/** Which of the map's stretches it's on. */
	stretch: number;
}

/** How far apart stops are when there are as many as there can be, in steps of the lattice. */
const CLOSEST = 0.85;

/** How much room is left beside what isn't a stop, in steps of the lattice. */
const ROOM = { marker: 0.5, bend: 0.8, crossing: 0.3 };

/** In steps of the lattice: what's within it counts as enough, or a browser's last digit decides. */
const HAIR = 1e-6;

interface ITrack extends ITrackHere {
	from: TVec;
	to: TVec;
}

/** Something a stretch ends at. A marker counts as a stop, and the rest lies between two. */
interface ICut {
	by: number;
	share: number;
	room: number;
}

/** Every track once, read one way, with its lines from left to right. */
const tracksOf = ({ grid, lines }: IMetroLayout) => {
	const { steps } = grid.lattice;
	const half = steps.length / 2;
	const tracks = new Map<number, ITrack>();

	lines.forEach(({ route: { places }, slots }, line) => {
		slots.forEach((slot, i) => {
			const [a, b] = [places[i], places[i + 1]];
			const gone = steps.findIndex(([x, y]) => x === b[0] - a[0] && y === b[1] - a[1]);
			const [from, to] = gone < half ? [a, b] : [b, a];
			const key = grid.indexOf(from) * half + (gone % half);
			const track = tracks.get(key) ?? { from, to, way: gone % half, slots: [] };
			track.slots.push({ line, slot: gone < half ? slot : -slot + 0 });
			tracks.set(key, track);
		});
	});

	for (const { slots } of tracks.values()) {
		slots.sort((a, b) => a.slot - b.slot);
	}

	return tracks;
};

/** How far along each stop is between two cuts, all as far apart and from what they lie between. */
const spreadBetween = (from: ICut, to: ICut, wanted: number, hair: number): number[] => {
	const long = to.by - from.by;
	const ends = from.share + to.share;

	for (let many = Math.max(Math.round(long / wanted + 1 - ends + HAIR), 1); many > 0; many--) {
		const gap = long / (many - 1 + ends);

		if (gap * from.share > from.room - hair && gap * to.share > to.room - hair) {
			return Array.from({ length: many }, (_, i) => from.by + gap * (from.share + i));
		}
	}

	return [];
};

export const stopsOf = (
	{ metro, box }: Pick<IMetroOptions, "metro" | "box">,
	layout: IMetroLayout,
	pitch: number,
): IStop[] => {
	if (metro.stationShare === 0) {
		return [];
	}

	const { grid, stations } = layout;
	const { step } = grid;
	const half = grid.lattice.steps.length / 2;
	const wanted = (CLOSEST * step) / metro.stationShare;
	const tracks = tracksOf(layout);
	const marked = new Set(stations.map(({ place }) => grid.indexOf(place)));
	const at = new Map<number, ITrack[]>();
	const across = new Map<string, ITrack[]>();
	/** Where the middle of a track is, which two that cross between places have in common. */
	const middleKey = ({ from, to }: ITrack) => `${from[0] + to[0]} ${from[1] + to[1]}`;

	for (const track of tracks.values()) {
		for (const place of [track.from, track.to]) {
			at.set(grid.indexOf(place), [...(at.get(grid.indexOf(place)) ?? []), track]);
		}

		across.set(middleKey(track), [...(across.get(middleKey(track)) ?? []), track]);
	}

	const isSame = (one: ITrack, other: ITrack) =>
		one.slots.length === other.slots.length &&
		one.slots.every(
			({ line, slot }, i) => other.slots[i].line === line && other.slots[i].slot === slot,
		);
	/** The track straight on from a place, where the same lines go on along it. */
	const onward = (track: ITrack, place: TVec) => {
		const next = (at.get(grid.indexOf(place)) ?? []).find(
			(one) => one !== track && one.way === track.way,
		);

		return next && !marked.has(grid.indexOf(place)) && isSame(track, next) ? next : null;
	};
	const reachOf = (others: ITrack[]) =>
		Math.max(...others.flatMap(({ slots }) => slots.map(({ slot }) => Math.abs(slot) + 0.5)));
	const crossedBy = (others: ITrack[], by: number): ICut => ({
		by,
		share: 0.5,
		room: reachOf(others) * pitch + ROOM.crossing * step,
	});
	const endAt = (place: TVec, by: number): ICut =>
		marked.has(grid.indexOf(place))
			? { by, share: 1, room: ROOM.marker * step + pitch }
			: { by, share: 0.5, room: ROOM.bend * step };
	const isSeen = ([x, y]: TVec) => {
		const room = step * (0.3 - HAIR);

		return x > box.minX + room && x < box.maxX - room && y > box.minY + room && y < box.maxY - room;
	};
	const stops: IStop[] = [];
	let stretch = 0;

	for (const first of [...tracks.entries()].sort(([a], [b]) => a - b).map(([, track]) => track)) {
		if (onward(first, first.from)) {
			continue;
		}

		const start = grid.placeAt(...first.from);
		const beside = grid.placeAt(...first.to);
		const long = Math.sqrt((beside[0] - start[0]) ** 2 + (beside[1] - start[1]) ** 2);
		const on: TVec = [(beside[0] - start[0]) / long, (beside[1] - start[1]) / long];
		const cuts = [endAt(first.from, 0)];
		let [track, gone] = [first, 0];

		for (;;) {
			const others = (across.get(middleKey(track)) ?? []).filter((one) => one !== track);

			if (others.length > 0) {
				cuts.push(crossedBy(others, gone + long / 2));
			}

			gone += long;
			const next = onward(track, track.to);

			if (!next) {
				cuts.push(endAt(track.to, gone));
				break;
			}

			const crossing = (at.get(grid.indexOf(track.to)) ?? []).filter(
				(one) => one.way % half !== track.way,
			);

			if (crossing.length > 0) {
				cuts.push(crossedBy(crossing, gone));
			}

			track = next;
		}

		cuts.slice(1).forEach((cut, i) => {
			const spots = spreadBetween(cuts[i], cut, wanted, step * HAIR).map(
				(by): TVec => [start[0] + on[0] * by, start[1] + on[1] * by],
			);

			for (const spot of spots.filter(isSeen)) {
				stops.push({ at: spot, stretch, way: first.way, slots: first.slots });
			}

			stretch++;
		});
	}

	return stops;
};
