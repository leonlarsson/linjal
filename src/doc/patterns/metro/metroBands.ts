import { averageOf, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import type { IMetroLayout } from "./metroLayout";
import type { IMetroOptions } from "./metroSchema";

/**
 * Zones of a Metro as bands round its middle, whose edges step between the places lines stop.
 * Each place is in or out of a zone, and the edge runs halfway between those that differ.
 */

/** The least of the picture the innermost zone takes up each way. */
const LEAST_SHARE = 0.36;

/** How square a band is: 2 is an ellipse, and more is nearer to a box. */
const SQUARENESS = 2.8;

/** The places round one, slanting ones too. */
const ROUND: TVec[] = [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x): TVec => [x, y]));

/** Nothing may hang on a number's last digit. */
const HAIR = 1e-6;

interface INodes {
	columns: number;
	rows: number;
	isIn: Uint8Array;
}

/** Fills bumps and dents of one place, which would be notches. */
const evened = ({ columns, rows, isIn }: INodes): Uint8Array =>
	isIn.map((one, at) => {
		const [c, r] = [at % columns, Math.floor(at / columns)];

		if (c === 0 || r === 0 || c === columns - 1 || r === rows - 1) {
			return one;
		}

		const beside = isIn[at - 1] + isIn[at + 1] + isIn[at - columns] + isIn[at + columns];

		return beside >= 3 ? 1 : beside <= 1 ? 0 : one;
	});

/** The longest outline round the places that are in, told in places. */
const outlineOf = ({ columns, rows, isIn }: INodes, ways: number): TVec[] => {
	const next = new Map<string, TVec[]>();

	/** Goes through a patch of the lattice from where an edge comes in to where it goes out. */
	const through = (corners: TVec[]) => {
		const has = corners.map(([c, r]) => isIn[r * columns + c] === 1);
		const between = corners.map(([c, r], i): TVec => {
			const [nc, nr] = corners[(i + 1) % corners.length];

			return [(c + nc) / 2, (r + nr) / 2];
		});

		corners.forEach((_, i) => {
			if (!has[i] || has[(i + 1) % corners.length]) {
				return;
			}

			let out = i;

			do {
				out = mod(out - 1, corners.length);
			} while (has[out] || !has[(out + 1) % corners.length]);

			const [c, r] = corners[0];
			// On a square lattice edges turn whole corners, so they go by the middle of the patch.
			const by: TVec[] = ways === 4 ? [[c + 0.5, r + 0.5]] : [];
			next.set(String(between[i]), [...by, between[out]]);
		});
	};

	for (let r = 0; r < rows - 1; r++) {
		for (let c = 0; c < columns - 1; c++) {
			const [a, b, d, e]: TVec[] = [
				[c, r],
				[c + 1, r],
				[c + 1, r + 1],
				[c, r + 1],
			];

			if (ways === 6) {
				through([a, b, e]);
				through([b, d, e]);
			} else {
				through([a, b, d, e]);
			}
		}
	}

	const seen = new Set<string>();
	let longest: TVec[] = [];

	for (const start of next.keys()) {
		const outline: TVec[] = [];

		for (let at = start; !seen.has(at) && next.has(at); ) {
			seen.add(at);
			const on = next.get(at) as TVec[];
			outline.push(...on);
			at = String(on[on.length - 1]);
		}

		longest = outline.length > longest.length ? outline : longest;
	}

	return longest.filter(([x, y], i) => {
		const [ax, ay] = longest[mod(i - 1, longest.length)];
		const [bx, by] = longest[(i + 1) % longest.length];

		return Math.abs((x - ax) * (by - y) - (y - ay) * (bx - x)) > HAIR;
	});
};

const cornersFor = (options: IMetroOptions, layout: IMetroLayout): TVec[][] => {
	const { metro, box, seed } = options;
	const { grid, hubs } = layout;
	const { step, lattice, turn } = grid;
	const { across, down, steps } = lattice;
	const middle = grid.nearest(averageOf(hubs.map(({ place }) => grid.placeAt(...place))));
	/** Where a place lies from the middle on the unturned map, in steps. */
	const fromMiddle = ([c, r]: TVec): TVec => {
		const [x, y] = [c - middle[0], r - middle[1]];

		return [x * across[0] + y * down[0], x * across[1] + y * down[1]];
	};
	const [wide, tall] = [(box.maxX - box.minX) / step, (box.maxY - box.minY) / step];
	const [cos, sin] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
	const spots = hubs.map(({ place }) => fromMiddle(place));
	const reach = [wide * cos + tall * sin, wide * sin + tall * cos].map((long, side) =>
		Math.max(
			(long / (1 + Math.min(cos, sin))) * LEAST_SHARE * 0.5,
			...spots.map((spot) => Math.abs(spot[side]) + 1),
		),
	);
	const random = seededRandom(seed * 103 + 41);
	/** Gentle waves over the map, which make an edge step in and out. */
	const waves = Array.from({ length: 3 }, () => ({
		lies: random() * TAU,
		starts: random() * TAU,
		short: 0.7 + random() * 0.5,
	}));
	const unevenness = Array.from({ length: metro.zoneCount }, () => ({
		lies: random() * TAU,
		by: 0.45 + random() * 0.4,
	}));
	/** How far past each zone's edge a spot is, in steps, the innermost first. */
	const pastEdges = ([x, y]: TVec): number[] => {
		const angle = Math.atan2(y, x);
		const along = waves.map(
			({ lies, starts, short }) => (x * Math.cos(lies) + y * Math.sin(lies)) * short + starts,
		);
		let out = 0;

		return unevenness.map(({ lies, by }, zone) => {
			if (zone > 0) {
				out += metro.zoneStops * Math.max(1 + Math.cos(angle - lies) * by * metro.zoneVariety, 0.4);
			}

			const [rx, ry] = [reach[0] + out, reach[1] + out];
			const far =
				((Math.abs(x) / rx) ** SQUARENESS + (Math.abs(y) / ry) ** SQUARENESS) ** (1 / SQUARENESS);
			const wave = along.reduce((sum, one) => sum + Math.sin(one + zone * 1.7), 0);

			return (far - 1) * Math.min(rx, ry) + wave * 0.32 * metro.zoneVariety;
		});
	};
	// Room for every band and a place round it, past the picture too, so that each closes.
	const past = metro.zoneCount * metro.zoneStops * 1.9 + 4;
	const halfRows = Math.ceil((reach[1] + past) / down[1] - HAIR);
	const halfColumns = Math.ceil(reach[0] + past + halfRows * down[0] - HAIR);
	const [columns, rows] = [halfColumns * 2 + 1, halfRows * 2 + 1];
	const hubAt = new Set(
		hubs.flatMap(({ place: [c, r] }) => {
			const [x, y] = [c - middle[0] + halfColumns, r - middle[1] + halfRows];

			return [y * columns + x, ...steps.map(([dx, dy]) => (y + dy) * columns + x + dx)];
		}),
	);
	const zones: TVec[][] = [];
	let inner: Uint8Array | null = null;

	const within = unevenness.map(() => new Uint8Array(columns * rows));

	for (let r = 1; r < rows - 1; r++) {
		for (let c = 1; c < columns - 1; c++) {
			const place: TVec = [middle[0] + c - halfColumns, middle[1] + r - halfRows];

			for (const [zone, past] of pastEdges(fromMiddle(place)).entries()) {
				within[zone][r * columns + c] = Number(past < -HAIR);
			}
		}
	}

	for (const isIn of within) {
		const even = evened({ columns, rows, isIn });

		// It goes at least a place round the zone inside it, and the first round every hub.
		for (let at = 0; at < even.length; at++) {
			const isHeld: boolean = inner
				? inner[at] === 1 ||
					ROUND.some(([x, y]) => (inner as Uint8Array)[at + y * columns + x] === 1)
				: hubAt.has(at);

			if (isHeld) {
				even[at] = 1;
			}
		}

		inner = even;
		zones.push(
			outlineOf({ columns, rows, isIn: even }, steps.length).map(([c, r]) =>
				grid.placeAt(middle[0] + c - halfColumns, middle[1] + r - halfRows),
			),
		);
	}

	return zones;
};

/** The bands last laid out on a map, so that one that moves doesn't lay them out again. */
const known = new WeakMap<IMetroLayout, { key: string; zones: TVec[][] }>();

/** The corners of every band's outer edge, the innermost first. */
export const bandCornersOf = (options: IMetroOptions, layout: IMetroLayout): TVec[][] => {
	const { zoneCount, zoneStops, zoneVariety } = options.metro;
	const key = JSON.stringify([zoneCount, zoneStops, zoneVariety]);
	const before = known.get(layout);

	if (before?.key === key) {
		return before.zones;
	}

	const zones = cornersFor(options, layout);
	known.set(layout, { key, zones });

	return zones;
};
