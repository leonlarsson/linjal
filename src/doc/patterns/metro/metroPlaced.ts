import { TAU, thousandths } from "#/lib/math";
import { FULL_HD, type ISize } from "#/lib/size";

import type { TPatternSettings } from "../patternSchema";
import { boxInPicture, freeIdIn, type IPlacedList, percent } from "../settings/items";
import type { TOwnSetting } from "../settings/kinds";
import { placedEdits } from "../settings/placedEdits";

import { metroGridOf } from "./metroGrid";
import { hubsOf } from "./metroHubs";
import {
	MetroHubSchema,
	MetroLineSchema,
	MetroRiverSchema,
	MOST_METRO_HUBS,
	MOST_METRO_RIVERS,
	type TMetro,
	type TMetroHub,
	type TMetroLine,
	type TMetroRiver,
} from "./metroSchema";

/** What someone puts on a Metro: hubs where lines meet, lines through them, and rivers. */

const placeSettings = <T>(): TOwnSetting<T>[] => [
	percent<T>("x", "Across", "How far across the picture it is.", {
		min: -100,
		max: 200,
		isUnderAll: true,
	}),
	percent<T>("y", "Down", "How far down the picture it is.", {
		min: -100,
		max: 200,
		isUnderAll: true,
	}),
];

export const METRO_HUB_SETTINGS: TOwnSetting<TMetroHub>[] = [
	percent("size", "Size", "How large its mark is.", { max: 400 }),
	{
		type: "switch",
		path: "isLabelled",
		name: "Has a name",
		hint: "Whether it has a name, where the map has Names.",
		thrown: 0,
		whyOff: (_hub, whole) => (whole && whole.metro.nameShare === 0 ? "Turn up Names first." : null),
	},
	...placeSettings(),
];

export const METRO_RIVER_SETTINGS: TOwnSetting<TMetroRiver>[] = [
	percent("width", "Width", "How wide it is, next to the picture's shorter side.", { min: 1 }),
	{
		type: "number",
		path: "angle",
		name: "Direction",
		hint: "Which way it runs, as near as the lines' own ways come.",
		min: 0,
		max: 360,
		step: 1,
		suffix: "°",
		comesRound: 360,
	},
	percent("bend", "Bend", "How far it winds on its way."),
	...placeSettings(),
];

export const METRO_LINE_SETTINGS: TOwnSetting<TMetroLine>[] = [
	{
		type: "switch",
		path: "isLoop",
		name: "Runs round",
		hint: "Goes back to its first hub from its last.",
		thrown: 0,
		whyOff: ({ hubIds }) => (hubIds.length < 3 ? "It takes three hubs to run round." : null),
	},
	{
		type: "color",
		path: "color",
		name: "Color",
		hint: "What it's drawn in.",
		autoColor: "#808080",
	},
	{
		type: "choice",
		path: "style",
		name: "Drawn as",
		hint: "How it's drawn.",
		options: [
			{ value: "auto", label: "Like the rest" },
			{ value: "solid", label: "Solid" },
			{ value: "hollow", label: "Hollow" },
			{ value: "striped", label: "Striped" },
			{ value: "dashed", label: "Dashed" },
		],
		thrown: [],
	},
	percent("width", "Width", "How wide it is, next to the other lines.", { min: 10 }),
];

/** The hubs in a picture of a size, which says where the style puts them. */
export const metroHubsAt = (settings: TPatternSettings, picture: ISize = FULL_HD): TMetroHub[] => {
	const { metro } = settings;

	if (!metro.dealsHubs && metro.hubs.length > 0) {
		return metro.hubs;
	}

	const box = boxInPicture(settings, picture);
	const options = { ...settings, box };
	const grid = metroGridOf(options);

	return hubsOf(options, grid).map((hub, i) => {
		const [x, y] = grid.placeAt(...hub.place);

		return MetroHubSchema.parse({
			id: `h${i + 1}`,
			x: thousandths(x / box.maxX),
			y: thousandths(y / box.maxY),
		});
	});
};

/** A Metro without one of its hubs, and without the lines that are left with no way to go. */
export const withoutMetroHub = (metro: TMetro, hubs: TMetroHub[], id: string): TMetro => ({
	...metro,
	dealsHubs: false,
	hubs: hubs.filter((hub) => hub.id !== id),
	lines: metro.lines
		.map((line) => ({ ...line, hubIds: line.hubIds.filter((one) => one !== id) }))
		.filter(({ hubIds }) => hubIds.length > 1),
});

/** A new hub, as far from the others as there's room for. */
const newHub = (id: string, hubs: TMetroHub[]): TMetroHub => {
	const spots = Array.from({ length: 24 }, (_, i) => {
		const out = 0.38 * Math.sqrt((i + 0.5) / 24);
		const [x, y] = [Math.cos(i * 2.4), Math.sin(i * 2.4)].map((way) =>
			thousandths(0.5 + way * out),
		);

		return { x, y, room: Math.min(...hubs.map((hub) => Math.hypot(hub.x - x, hub.y - y)), TAU) };
	});
	const { x, y } = spots.reduce((best, one) => (one.room > best.room + 1e-6 ? one : best));

	return MetroHubSchema.parse({ id, x, y });
};

/** The hubs. Those the style laid out are taken over, all of them, once one is changed. */
export const placedHubsOf = (settings: TPatternSettings, picture: ISize): IPlacedList => {
	const { metro } = settings;
	const hubs = metroHubsAt(settings, picture);

	return {
		id: "metroHubs",
		name: "Hub",
		names: "Hubs",
		items: hubs.map(({ id, x, y }) => ({ id, x, y })),
		most: MOST_METRO_HUBS,
		least: 1,
		...placedEdits({
			items: hubs,
			letter: "h",
			withThem: (next: TMetroHub[]) => ({ metro: { ...metro, dealsHubs: false, hubs: next } }),
			newOne: (id) => newHub(id, hubs),
			isLike: () => false,
		}),
		without: (id) => ({ metro: withoutMetroHub(metro, hubs, id) }),
	};
};

export const placedRiversOf = ({ metro }: TPatternSettings): IPlacedList => {
	const { rivers } = metro;

	return {
		id: "metroRivers",
		name: "River",
		names: "Rivers",
		items: rivers.map(({ id, x, y }) => ({ id, x, y })),
		most: MOST_METRO_RIVERS,
		...placedEdits({
			items: rivers,
			letter: "r",
			withThem: (next: TMetroRiver[]) => ({ metro: { ...metro, rivers: next } }),
			newOne: (id) => MetroRiverSchema.parse({ id, y: 0.6 }),
			changesInCopy: ({ angle }) => ({ angle: (angle + 90) % 360 }),
		}),
	};
};

/** One more line, between two hubs that none of someone's own joins yet where there are such. */
export const withMetroLine = (metro: TMetro, hubs: TMetroHub[]): { metro: TMetro; id: string } => {
	const { lines } = metro;
	const id = freeIdIn(lines, "m");
	const isJoined = (a: string, b: string) =>
		lines.some(({ hubIds }) => hubIds.includes(a) && hubIds.includes(b));
	const last = lines.at(-1)?.hubIds.at(-1);
	const from = Math.max(
		hubs.findIndex((hub) => hub.id === last),
		0,
	);
	const inTurn = [...hubs.slice(from), ...hubs.slice(0, from)].map((hub) => hub.id);
	const hubIds =
		inTurn
			.flatMap((a, i) => inTurn.slice(i + 1).map((b) => [a, b]))
			.find(([a, b]) => !isJoined(a, b)) ?? inTurn.slice(0, 2);

	return {
		metro: {
			...metro,
			dealsHubs: false,
			hubs,
			lines: [...lines, MetroLineSchema.parse({ id, hubIds })],
		},
		id,
	};
};
