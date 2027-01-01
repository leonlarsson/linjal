import { hashToUnit, type TVec } from "#/lib/math";

import { insideOf, textWidth } from "../shared/pen";

import { headingOn, metroPartsOf } from "./metroParts";
import type { IMetroOptions } from "./metroSchema";

/** The names of a Metro's stations: made up, and only where there's room for them. */

export interface IName {
	text: string;
	/** Its middle, how far it reaches from there along and across, and which way it runs. */
	middle: TVec;
	half: TVec;
	turn: number;
	size: number;
	/** The station it's for, and the lines there. */
	at: TVec;
	on: number[];
}

const STARTS = [
	...["Avi", "Belu", "Bru", "Cela", "Cori", "Dova", "Dru", "Eri", "Esta", "Fau", "Fio", "Gli"],
	...[
		"Gova",
		"Hava",
		"Hesti",
		"Ilo",
		"Ista",
		"Jula",
		"Jore",
		"Kelu",
		"Kiro",
		"Lau",
		"Lume",
		"Meri",
	],
	...["Mola", "Neri", "Nuva", "Obe", "Olve", "Pela", "Pria", "Quo", "Resi", "Rova", "Sela", "Sori"],
	...["Tavi", "Tolu", "Ume", "Ula", "Vali", "Vesu", "Wena", "Yara", "Zeli", "Zova"],
];

const ENDS = [
	...[
		"lune",
		"ress",
		"vane",
		"torr",
		"dell",
		"mond",
		"quil",
		"sund",
		"thal",
		"vorn",
		"wyn",
		"zett",
	],
	...[
		"bram",
		"crest",
		"fenn",
		"garde",
		"holt",
		"karn",
		"lind",
		"marsh",
		"nell",
		"pont",
		"rill",
		"stad",
	],
];

const AFTER = ["Cross", "Gate", "Park", "Square", "Hill", "Quay", "Green", "Arch"];

/** The name of the station at a spot, which is told in tenths of a step from the map's corner. */
export const nameFor = (seed: number, [x, y]: TVec): string => {
	const pick = <T>(from: T[], what: string) =>
		from[Math.floor(hashToUnit(`${what} ${seed} ${x} ${y}`) * from.length)];
	const word = `${pick(STARTS, "start")}${pick(ENDS, "end")}`;

	return hashToUnit(`long ${x} ${y} ${seed}`) < 0.16 ? `${word} ${pick(AFTER, "after")}` : word;
};

/** Where a name can be beside its station, in its own frame, going round from its right. */
const SIDES: TVec[] = [
	[1, 0],
	[0.7, -0.7],
	[0, -1],
	[-0.7, -0.7],
	[-1, 0],
	[-0.7, 0.7],
	[0, 1],
	[0.7, 0.7],
];

/** What a name stands for: interchanges come first, then where lines end, then their stops. */
interface INamed {
	at: TVec;
	/** How far its marks reach, and which side a name had best be on. */
	reach: number;
	towards: TVec;
	on: number[];
	rank: number;
}

const placedNamesOf = (options: IMetroOptions): (IName & { rank: number })[] => {
	const { metro, box, seed } = options;
	const { layout, pitch, spots, stops, sizeAt } = metroPartsOf(options, true);
	const { grid, stations, hubs } = layout;
	const { step } = grid;
	const width = pitch / (1 + metro.bundleGap);
	const size = step * 0.3 * metro.nameSize;
	const room = size * 0.16;
	const turn = metro.nameTurn === "slanted" ? -45 : 0;
	const [cos, sin] = turn === 0 ? [1, 0] : [Math.SQRT1_2, -Math.SQRT1_2];
	const markSize = width * metro.stationSize;
	const spotKey = ([x, y]: TVec): TVec => [
		Math.round(((x - box.minX) / step) * 10 + 1e-6) + 0,
		Math.round(((y - box.minY) / step) * 10 + 1e-6) + 0,
	];
	const deal = (at: TVec) => hashToUnit(`named ${seed} ${spotKey(at)}`);
	const furthest = (slots: { slot: number }[]) =>
		Math.max(...slots.map(({ slot }) => Math.abs(slot)), 0);
	const isUnnamed = (place: TVec) => {
		const hub = hubs.find((one) => grid.stepsBetween(one.place, place) === 0);

		return (
			!!hub &&
			hub.ids.length > 0 &&
			hub.ids.every((id) => metro.hubs.find((one) => one.id === id)?.isLabelled === false)
		);
	};
	const wide = (by: number) => 1 + metro.unravel * by;
	const marked = stations.map((station) => {
		const at = grid.placeAt(...station.place);
		const off = Math.max(...station.tracks.map(({ slots }) => furthest(slots))) * pitch;
		const isMet = station.kind === "interchange";

		return {
			at,
			isNamed: !isUnnamed(station.place),
			reach: isMet
				? (off * 1.5 + width * 1.5) * Math.max(metro.interchangeSize * sizeAt(station.place), 0.6)
				: off + width * 0.5 + markSize,
			towards: [1, 0] as TVec,
			rank: isMet ? deal(at) * 0.3 : 0.3 + deal(at) * 0.15,
			isMet,
			on: station.lines,
		};
	});
	const stopped = stops.map(({ at, way, slots }): INamed => {
		const { right } = headingOn(grid, [0, 0], way);
		const side = tickSideOf(seed, slots[0].line, way);

		return {
			at,
			reach: (furthest(slots) * pitch + width * 0.5) * wide(1.6) + markSize * 0.9,
			towards: [right[0] * side, right[1] * side],
			rank: 0.45 + deal(at) * 0.55,
			on: slots.map(({ line }) => line),
		};
	});
	const named: INamed[] = [
		...marked.filter(({ isNamed, isMet }) => isNamed && isMet),
		...marked.filter(({ isNamed, isMet }) => isNamed && !isMet),
		...stopped,
	];
	const marks = [...marked, ...stopped];
	const placed: (IName & { rank: number })[] = [];
	const texts = new Set<string>();

	for (const { at, reach, towards, rank, on } of named) {
		const text = nameFor(seed, spotKey(at));

		if (texts.has(text)) {
			continue;
		}

		const half: TVec = [textWidth(text, { size, face: "plain" }) / 2, size * 0.5];
		const wanted: TVec = [towards[0] * cos + towards[1] * sin, towards[1] * cos - towards[0] * sin];
		const sides = SIDES.map(([x, y], i) => ({
			side: [x, y] as TVec,
			i,
			// Rounded, so that two sides as near are told apart by their order alone.
			nearness: Math.round((x * wanted[0] + y * wanted[1]) * 100),
		})).sort((a, b) => b.nearness - a.nearness || a.i - b.i);
		const found = sides
			.map(({ side: [x, y] }): TVec => {
				const [u, v] = [
					x * (reach + room) + Math.sign(x) * half[0],
					y * (reach + room) + Math.sign(y) * half[1],
				];

				return [at[0] + u * cos - v * sin, at[1] + u * sin + v * cos];
			})
			.find((middle) => {
				/** Where a spot is from the name's middle, along it and across. */
				const seen = ([x, y]: TVec): TVec => [
					(x - middle[0]) * cos + (y - middle[1]) * sin,
					(y - middle[1]) * cos - (x - middle[0]) * sin,
				];
				const wall = (by: number) => ({
					x: -half[0] - by,
					y: -half[1] - by,
					width: (half[0] + by) * 2,
					height: (half[1] + by) * 2,
				});
				const cornersOf = (one: Pick<IName, "middle" | "half">): TVec[] =>
					[
						[-1, -1],
						[1, -1],
						[1, 1],
						[-1, 1],
					].map(([sx, sy]) => {
						const [u, v] = [one.half[0] * sx, one.half[1] * sy];

						return [one.middle[0] + u * cos - v * sin, one.middle[1] + u * sin + v * cos];
					});
				const isInPicture = cornersOf({ middle, half }).every(
					([x, y]) =>
						x > box.minX + room &&
						x < box.maxX - room &&
						y > box.minY + room &&
						y < box.maxY - room,
				);

				return (
					isInPicture &&
					// All names run the same way, so two are apart as two upright boxes are.
					placed.every((one) => {
						const [u, v] = seen(one.middle);

						return (
							Math.abs(u) > half[0] + one.half[0] + room * 2 ||
							Math.abs(v) > half[1] + one.half[1] + room
						);
					}) &&
					marks.every((one) => {
						const [u, v] = seen(one.at);
						const [dx, dy] = [
							Math.max(Math.abs(u) - half[0], 0),
							Math.max(Math.abs(v) - half[1], 0),
						];

						return dx * dx + dy * dy > one.reach * one.reach * 0.98;
					}) &&
					spots.every((line) => {
						const seenLine = line.map(seen);

						return seenLine
							.slice(1)
							.every((spot, i) => !insideOf(seenLine[i], spot, wall(width / 2 + room * 0.5)));
					})
				);
			});

		if (found) {
			placed.push({ text, middle: found, half, turn, size, at, on, rank });
			texts.add(text);
		}
	}

	return placed;
};

/** Which side of its line a stop's tick is on: the same for every stretch that runs that way. */
export const tickSideOf = (seed: number, line: number, way: number) =>
	hashToUnit(`tick ${seed} ${line} ${way}`) < 0.5 ? -1 : 1;

/** The names last placed on a map, so that one that moves doesn't place them again. */
const known = new WeakMap<object, { key: string; names: (IName & { rank: number })[] }>();

export const namesOf = (options: IMetroOptions): IName[] => {
	const { metro, seed } = options;

	if (metro.nameShare === 0) {
		return [];
	}

	const { layout, roomPitch } = metroPartsOf(options);
	const key = JSON.stringify([
		...[seed, roomPitch, metro.bundleGap, metro.cornerRounding, metro.unravel],
		...[metro.nameSize, metro.nameTurn, metro.stationShare, metro.stationSize],
		metro.interchangeSize,
		metro.hubs.map(({ size, isLabelled }) => [size, isLabelled]),
	]);
	const before = known.get(layout);
	const names = before?.key === key ? before.names : placedNamesOf(options);
	known.set(layout, { key, names });

	return names.filter(({ rank }) => rank < metro.nameShare || metro.nameShare === 1);
};
