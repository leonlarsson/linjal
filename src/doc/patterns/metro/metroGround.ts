import { colorOfLab, contrastOn, labOf } from "#/lib/color";
import { clamp, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import { roundedLine } from "../shared/lattice";

import { bandCornersOf } from "./metroBands";
import { HAIR, type IMetroGrid } from "./metroGrid";
import type { IMetroLayout } from "./metroLayout";
import type { IMetroOptions, TMetro, TMetroRiver } from "./metroSchema";
import { zoneCornersOf } from "./metroZones";

/** What lies under the lines of a Metro: its zones and its rivers. */

export interface IMetroGround {
	/** The widest first, as the next lies over it: the whole page, then each zone. */
	zones: TVec[][];
	rivers: TVec[][];
}

/** The most bends one river has each way. */
const MOST_BENDS = 60;

const moved = ([x, y]: TVec, [dx, dy]: TVec, by: number): TVec => [x + dx * by, y + dy * by];

const sizesOf = ({ box }: Pick<IMetroOptions, "box">) => {
	const [wide, tall] = [box.maxX - box.minX, box.maxY - box.minY];

	return { wide, tall, short: Math.min(wide, tall), long: Math.max(wide, tall) };
};

/** Which way each step of the lattice goes, and how long it is, in px. */
const headingsOf = (grid: IMetroGrid) => {
	const [cx, cy] = grid.placeAt(0, 0);

	return grid.lattice.steps.map(([x, y]) => {
		const [px, py] = grid.placeAt(x, y);
		const long = Math.sqrt((px - cx) ** 2 + (py - cy) ** 2);

		return { on: [(px - cx) / long, (py - cy) / long] as TVec, long };
	});
};

/** The spot by a place that's the most between the rows running one way, and those a river bends to. */
const betweenRows = (grid: IMetroGrid, place: TVec, way: number): TVec => {
	const { steps } = grid.lattice;
	/** How far off a row a spot is, where half is right between two. */
	const offRow = ([c, r]: TVec, [x, y]: TVec) => {
		const across = Math.abs(c * y - r * x);

		return Math.min(mod(across, 1), 1 - mod(across, 1));
	};
	const spots: TVec[] = [
		[0, 0.5],
		[0.5, 0],
		[0.5, 0.5],
	];
	const [best] = spots
		.map((spot, i) => ({
			spot,
			i,
			score:
				offRow(spot, steps[way]) * 4 +
				offRow(spot, steps[mod(way + 1, steps.length)]) +
				offRow(spot, steps[mod(way - 1, steps.length)]),
		}))
		.sort((a, b) => b.score - a.score || a.i - b.i);

	return grid.placeAt(place[0] + best.spot[0], place[1] + best.spot[1]);
};

/** The corners of a river's middle line, from off the picture to off it again. */
export const courseOf = (
	options: IMetroOptions,
	grid: IMetroGrid,
	river: TMetroRiver,
	index: number,
): TVec[] => {
	const { box, seed } = options;
	const { wide, tall, short, long } = sizesOf(options);
	const headings = headingsOf(grid);
	const angle = (river.angle / 360) * TAU;
	const alike = headings.map(({ on: [x, y] }) => x * Math.cos(angle) + y * Math.sin(angle));
	const way = alike.findIndex((one) => one > Math.max(...alike) - 1e-9);
	const middle = betweenRows(
		grid,
		grid.nearest([box.minX + river.x * wide, box.minY + river.y * tall]),
		way,
	);
	const thick = river.width * short;
	// Each stretch is long enough for both banks to get round its bends.
	const least = Math.max(thick * 1.7, short * 0.14, long / MOST_BENDS);
	const far = (wide + tall) * 1.2 + thick * 2;
	const random = seededRandom(seed * 83 + index * 31 + 11);
	const arms = [1, -1].map((sense) => {
		let at = middle;
		let gone = 0;
		let side = random() < 0.5 ? 1 : -1;
		const spots: TVec[] = [];
		const go = (heading: number, wanted: number) => {
			// In whole steps of the lattice, so it stays between the rows that lines run along.
			const { on, long: one } = headings[heading];
			at = moved(at, on, Math.ceil(wanted / one - HAIR) * one * sense);
			spots.push(at);
		};

		while (river.bend > 0 && gone < far && spots.length < MOST_BENDS * 2) {
			const straight = least * (1 + random() * 1.6);
			const across = least * (0.6 + river.bend * (0.4 + random() * 0.9));
			go(way, straight);
			go(mod(way + side * sense, headings.length), Math.max(across, least));
			side = random() < 0.75 ? -side : side;
			gone += straight;
		}

		go(way, far);

		return spots;
	});

	return [...arms[1].reverse(), ...arms[0]];
};

/** A line's corners moved off to its right, so that every stretch stays as far from its own. */
const besideOf = (spots: TVec[], off: number): TVec[] => {
	const headings = spots.slice(1).map(([x, y], i): TVec => {
		const [dx, dy] = [x - spots[i][0], y - spots[i][1]];
		const far = Math.sqrt(dx * dx + dy * dy) || 1;

		return [dx / far, dy / far];
	});

	return spots.map((at, i) => {
		const [hx, hy] = headings[Math.max(i - 1, 0)];
		const [nx, ny] = headings[Math.min(i, headings.length - 1)];
		const both = 1 + hx * nx + hy * ny;

		return [at[0] - ((hy + ny) * off) / both, at[1] + ((hx + nx) * off) / both];
	});
};

const bandOf = (course: TVec[], thick: number): TVec[] => {
	const bank = (off: number) => roundedLine(besideOf(course, off), thick * 0.75, 12);

	return [...bank(thick / 2), ...bank(-thick / 2).reverse()];
};

/** An outline with its corners rounded. */
const softened = (outline: TVec[], reach: number): TVec[] => {
	const last = outline.length - 1;

	return roundedLine([outline[last], ...outline, outline[0]], reach, 6).slice(1, -1);
};

export const groundOf = (options: IMetroOptions, layout: IMetroLayout): IMetroGround => {
	const { metro, box } = options;
	const { grid } = layout;
	const room = grid.step;
	const page: TVec[] = [
		[box.minX - room, box.minY - room],
		[box.maxX + room, box.minY - room],
		[box.maxX + room, box.maxY + room],
		[box.minX - room, box.maxY + room],
	];

	const zones = () =>
		metro.zoneShape === "plates"
			? zoneCornersOf(options, layout)
			: bandCornersOf(options, layout).map((band) => softened(band, grid.step * 0.55));

	return {
		zones: metro.zoneCount > 0 ? [page, ...[...zones()].reverse()] : [],
		rivers: metro.rivers.map((river, i) =>
			bandOf(courseOf(options, grid, river, i), river.width * sizesOf(options).short),
		),
	};
};

/** Which way in the Oklab plane blue lies. */
const BLUE: TVec = [-0.57, -0.82];

/** What the ground's parts are drawn in: the picture's ground, moved a little towards a line's color. */
export const groundInks = (colors: string[], metro: TMetro) => {
	const [ground, ...rest] = colors;
	const plain = contrastOn(ground);
	const lines = rest.length > 0 ? rest : [plain];
	const from = labOf(ground);
	// The eye tells dark tones apart less well, so a dark ground is moved further.
	const further = lerp(1.9, 1, clamp(from[0] / 0.6, 0, 1));
	const zoneStrength = metro.zoneStrength * lerp(1.5, 1, clamp(from[0] / 0.6, 0, 1));
	const towards = (color: string, strength: number) => {
		const to = labOf(color);
		const by = Math.min(strength * further, 1);

		return colorOfLab([0, 1, 2].map((i) => lerp(from[i], to[i], by)) as typeof from);
	};
	const nearest = ([a, b]: TVec) => {
		const along = (color: string) => labOf(color)[1] * a + labOf(color)[2] * b;

		return [...lines].sort((one, other) => along(other) - along(one))[0];
	};

	return {
		river: towards(nearest(BLUE), metro.riverStrength),
		/** The middle zone is left clear. Each round it is darker, or every other one is. */
		zone: (zone: number) =>
			towards(plain, zoneStrength * (metro.zoneShape === "plates" ? zone : (zone % 2) * 1.7)),
	};
};
