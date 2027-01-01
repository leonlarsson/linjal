import { clamp, seededRandom, type TVec } from "#/lib/math";

import { turnedAbout } from "../shared/outlines";

import type { IMetroGrid } from "./metroGrid";
import type { IMetroOptions } from "./metroSchema";
import { styleOfMetro } from "./metroStyles";

/** Where the lines of a Metro meet. */

export interface IHub {
	/** The hubs someone placed that are here: several where they lie on one spot. */
	ids: string[];
	place: TVec;
	isPlaced: boolean;
}

/** The fewest places from one hub to the next. */
const LEAST_APART = 4;

/** How far a hub may move to lie in a row with others, in places each way. */
const MOST_MOVED = 2;

/**
 * A place near one that lies on a straight way from as many hubs as it can.
 * One that's only just off such a way gives lines a jog, so it's kept from those.
 */
const inLineWith = (place: TVec, hubs: IHub[], grid: IMetroGrid): TVec => {
	const ways = grid.lattice.steps.slice(0, grid.lattice.steps.length / 2);
	const scoreOf = (at: TVec) =>
		hubs.reduce((sum, hub) => {
			const [dc, dr] = [at[0] - hub.place[0], at[1] - hub.place[1]];
			const off = Math.min(...ways.map(([x, y]) => Math.abs(dc * y - dr * x)));

			return sum + (off === 0 ? 6 : off < 3 ? -4 : 0);
		}, 0);
	const near: { at: TVec; score: number }[] = [];

	for (let dr = -MOST_MOVED; dr <= MOST_MOVED; dr++) {
		for (let dc = -MOST_MOVED; dc <= MOST_MOVED; dc++) {
			const at: TVec = [place[0] + dc, place[1] + dr];
			const far = grid.stepsBetween(at, place);
			const isFree =
				far <= MOST_MOVED &&
				grid.isInside(...at, 1) &&
				hubs.every((one) => grid.stepsBetween(one.place, at) >= LEAST_APART);

			if (isFree) {
				near.push({ at, score: scoreOf(at) - far * 2 });
			}
		}
	}

	// The first of the best is taken, in an order that never changes.
	return near.reduce((best, one) => (one.score > best.score ? one : best), {
		at: place,
		score: scoreOf(place),
	}).at;
};

/** The shortest half a side and the shortest slanted side a ring has, in places. */
const RING = { side: 2, slant: 3 };

interface IRing {
	hubs: TVec[];
	/** Every place on it, from one of its hubs round to that one again. */
	course: TVec[];
}

/** Hubs on a ring with eight even sides and one in its middle, or null where there's no room for it. */
const ringOf = ({ box, seed }: IMetroOptions, grid: IMetroGrid, many: number): IRing | null => {
	const deal = seededRandom(seed * 67 + 13);
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const short = Math.floor((Math.min(width, height) * 0.3) / grid.step);
	const reach = Math.max(short, RING.side + RING.slant);
	const further = Math.floor((Math.abs(width - height) * 0.13) / grid.step);
	const [rx, ry] = width >= height ? [reach + further, reach] : [reach, reach + further];
	const slant = Math.max(RING.slant, Math.round(reach * 0.55));
	const [hx, hy] = [rx - slant, ry - slant];
	/** Somewhere about the middle, with room left beside the ring. */
	const swayed = (from: number, long: number, reached: number) => {
		const most = Math.max(long / 2 - (reached + 1.5) * grid.step, 0);

		return from + long / 2 + clamp((deal() * 2 - 1) * 0.06 * long, -most, most);
	};
	const [column, row] = grid.nearest([swayed(box.minX, width, rx), swayed(box.minY, height, ry)]);
	/** Along its side, and away from the slanted side that has a hub too. */
	const slide = (half: number) => Math.round(deal() * (half - 1));
	const half = Math.floor(slant / 2);
	const flips = deal() < 0.5 ? 1 : -1;
	const spots: TVec[] = [
		[0, 0],
		[-rx, flips * slide(hy)],
		[rx, -flips * slide(hy)],
		[flips * slide(hx), -ry],
		[-flips * slide(hx), ry],
		[-flips * (hx + half), -(ry - half)],
		[flips * (hx + half), ry - half],
	];
	const places = spots.slice(0, many).map(([x, y]): TVec => [column + x, row + y]);
	const hasRoom =
		[-1, 1].every(
			(by) => grid.isInside(column + rx * by, row) && grid.isInside(column, row + ry * by),
		) &&
		places.every((place, i) =>
			places.slice(i + 1).every((other) => grid.stepsBetween(place, other) >= 3),
		);

	if (!hasRoom) {
		return null;
	}

	const corners: TVec[] = [
		[-rx, -hy],
		[-hx, -ry],
		[hx, -ry],
		[rx, -hy],
		[rx, hy],
		[hx, ry],
		[-hx, ry],
		[-rx, hy],
	];
	const round = corners.flatMap(([x, y], i): TVec[] => {
		const [toX, toY] = corners[(i + 1) % corners.length];
		const long = Math.max(Math.abs(toX - x), Math.abs(toY - y));

		return Array.from(
			{ length: long },
			(_, k): TVec => [column + x + Math.sign(toX - x) * k, row + y + Math.sign(toY - y) * k],
		);
	});
	const first = round.findIndex((place) => grid.stepsBetween(place, places[1]) === 0);

	return {
		hubs: places,
		course: [...round.slice(first), ...round.slice(0, first), round[first]],
	};
};

/** The ring some dealt hubs lie on, or null where they lie on none. */
export const ringCourseOf = (
	options: IMetroOptions,
	grid: IMetroGrid,
	hubs: IHub[],
): TVec[] | null => {
	const hasRing = (styleOfMetro(options.variant).loops ?? 0) > 0 && hubs.length > 4;
	const ring = hasRing ? ringOf(options, grid, hubs.length) : null;
	const isOn = ring?.hubs.every((place, i) => grid.stepsBetween(place, hubs[i].place) === 0);

	return ring && isOn ? ring.course : null;
};

/** The hubs a style lays out for a seed. */
const dealtHubsOf = (options: IMetroOptions, grid: IMetroGrid): IHub[] => {
	const { box, metro, seed, count, variant } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const hubs: IHub[] = [];

	const { spots, strays, sways = 0, loops = 0, hubs: howMany } = styleOfMetro(variant);
	const deal = seededRandom(seed * 53 + 7);
	const [more, flipsLong, flipsShort] = [deal(), deal() < 0.5, deal() < 0.5];
	const wanted = Math.min(
		howMany[0] + Math.floor(more * (howMany[1] - howMany[0] + 1)),
		Math.max(count + metro.lines.length, 1),
	);

	const ring = loops > 0 && wanted > 4 ? ringOf(options, grid, wanted) : null;

	if (ring) {
		return ring.hubs.map((place) => ({ ids: [], place, isPlaced: false }));
	}

	const sway = (deal() * 2 - 1) * sways;
	const middle: TVec = [box.minX + width / 2, box.minY + height / 2];
	/** A row of hubs turns with the map, as far out as there's room for. */
	const turnedWith = (at: TVec): TVec => {
		const [x, y] = turnedAbout(at, middle, grid.turn);
		const room = grid.step * 2;
		const out = Math.max(
			Math.abs(x - middle[0]) / Math.max(width / 2 - room, 1),
			Math.abs(y - middle[1]) / Math.max(height / 2 - room, 1),
			1,
		);

		return [middle[0] + (x - middle[0]) / out, middle[1] + (y - middle[1]) / out];
	};

	for (const [i, [long, short]] of spots.entries()) {
		const random = seededRandom(seed * 61 + i * 19 + 5);
		const [u, v] = [long, short].map((share, side) => {
			// Hubs along a trunk move along it only, or it would go up and down.
			const isAcross = sways > 0 && side === 1;
			const moved = share + (isAcross ? sway : (random() * 2 - 1) * strays);

			return (side === 0 ? flipsLong : flipsShort) ? 1 - moved : moved;
		});
		const [x, y] = width >= height ? [u, v] : [v, u];
		const edge = (side: number) => Math.min((grid.step * 2) / side, 0.5);
		const at: TVec = [
			box.minX + clamp(x, edge(width), 1 - edge(width)) * width,
			box.minY + clamp(y, edge(height), 1 - edge(height)) * height,
		];
		const wantedAt = grid.nearest(sways > 0 && grid.turn !== 0 ? turnedWith(at) : at);
		const place = inLineWith(wantedAt, hubs, grid);
		const hasRoom =
			grid.isInside(...place) &&
			hubs.every((one) => grid.stepsBetween(one.place, place) >= LEAST_APART);

		if (hubs.length < wanted && hasRoom) {
			hubs.push({ ids: [], place, isPlaced: false });
		}
	}

	return hubs.length > 0
		? hubs
		: [
				{
					ids: [],
					place: grid.nearest([box.minX + width / 2, box.minY + height / 2]),
					isPlaced: false,
				},
			];
};

export const hubsOf = (options: IMetroOptions, grid: IMetroGrid): IHub[] => {
	const { box, metro } = options;
	const dealt = dealtHubsOf(options, grid);

	if (metro.dealsHubs || metro.hubs.length === 0) {
		return dealt;
	}

	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const hubs: IHub[] = [];

	for (const { id, x, y } of metro.hubs) {
		const place = grid.nearest([box.minX + x * width, box.minY + y * height]);
		const isAt = (one: IHub) => grid.stepsBetween(one.place, place) === 0;
		const here = hubs.find(isAt);
		// One that's still where it was dealt is no more there than before it was someone's own.
		const isPlaced = !dealt.some(isAt) || metro.lines.some(({ hubIds }) => hubIds.includes(id));

		if (here) {
			here.ids.push(id);
			here.isPlaced ||= isPlaced;
		} else {
			hubs.push({ ids: [id], place, isPlaced });
		}
	}

	return hubs;
};
