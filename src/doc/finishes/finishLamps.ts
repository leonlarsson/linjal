import { type TPatternSettings } from "#/doc/patterns/patternSchema";
import { clamp, thousandths } from "#/lib/math";
import { type ISize } from "#/lib/size";

import { placedListsOf } from "../patterns/settings/itemLists";
import { freeIdIn, type IPlacedList } from "../patterns/settings/items";
import { type TOwnSetting } from "../patterns/settings/kinds";
import { isRepeating } from "../patterns/shared/repeats/whyNoRepeat";

import { amount, type IFinishColor, share, type TFinishOf } from "./finishKinds/kindParts";
import { placedRingsOf } from "./finishRings";
import { FinishLampSchema, type TFinish } from "./finishSchema";
import { hasSplitMiddle } from "./finishSplit";

export type TLamp = TFinishOf<"light">["lamps"][number];

export const LAMP_COLORS: IFinishColor[] = [
	{ path: "color", name: "Light color", hint: "The color the light gives what it falls on." },
];

export const LAMP_SETTINGS: TOwnSetting<TLamp>[] = [
	{
		type: "choice",
		path: "shape",
		name: "Shape",
		hint: "A round pool of light, a band across the picture, or the light of a window.",
		options: [
			{ value: "pool", label: "Pool" },
			{ value: "sheen", label: "Band" },
			{ value: "window", label: "Window" },
		],
		thrown: [],
	},
	share("strength", "Strength", "How bright it is.", { max: 200 }),
	share("reach", "Reach", "How far its light goes, of the way from corner to corner.", {
		min: 5,
		max: 200,
	}),
	amount("turn", "Turn", "Which way the band or the window lies.", [-180, 180, 1], {
		suffix: "°",
		isLeftOut: ({ shape }) => shape === "pool",
	}),
	share("x", "Across", "Where it falls, from the picture's left to its right.", {
		min: -50,
		max: 150,
	}),
	share("y", "Down", "Where it falls, from the picture's top to its bottom.", {
		min: -50,
		max: 150,
	}),
];

/** Where lamps go one after the other, each away from those before it. */
const LAMP_SPOTS = [
	[0.3, 0.25],
	[0.75, 0.7],
	[0.78, 0.22],
	[0.22, 0.78],
	[0.5, 0.5],
];

export const newLamp = (lamps: TLamp[], at?: { x: number; y: number }): TLamp => {
	const [x, y] = at ? [at.x, at.y] : LAMP_SPOTS[lamps.length % LAMP_SPOTS.length];

	return FinishLampSchema.parse({
		...lamps.at(-1),
		id: freeIdIn(lamps, "l"),
		x: thousandths(clamp(x, -0.5, 1.5)),
		y: thousandths(clamp(y, -0.5, 1.5)),
	});
};

export const isLight = (finish: TFinish): finish is TFinishOf<"light"> => finish.kind === "light";

/** A lamp as one of all there are, by a name that's also its place in the finishes. */
export type TPlacedLamp = TLamp & { isPlaced: boolean };

/** Every lamp of every light, in one list. Its `id` is its path in the finishes. */
export const lampsOf = ({ finishes }: Pick<TPatternSettings, "finishes">): TPlacedLamp[] =>
	finishes
		.filter(isLight)
		.flatMap(({ id, lamps }) =>
			lamps.map((lamp) => ({ ...lamp, id: `${id}.lamps.${lamp.id}`, isPlaced: true })),
		);

/** The finishes with their lamps as they are in such a list: those left out of it are gone. */
export const withLamps = (finishes: TFinish[], lamps: TPlacedLamp[]): TFinish[] =>
	finishes.map((finish) => {
		if (!isLight(finish)) {
			return finish;
		}

		const own = `${finish.id}.lamps.`;

		return {
			...finish,
			lamps: lamps
				.filter(({ id }) => id.startsWith(own))
				.map(({ isPlaced: _, ...lamp }) => ({ ...lamp, id: lamp.id.slice(own.length) })),
		};
	});

/** The lamps, to be added and moved on the picture; none where no finish is a light. */
const placedLampsOf = (settings: Pick<TPatternSettings, "finishes">): IPlacedList | null => {
	const { finishes } = settings;
	const light = finishes.filter(isLight).at(-1);

	if (!light) {
		return null;
	}

	const lamps = lampsOf(settings);
	const withThem = (next: TPlacedLamp[]) => ({ finishes: withLamps(finishes, next) });

	return {
		id: "lamps",
		isOnWhole: true,
		name: "Lamp",
		names: "Lamps",
		items: lamps,
		most: lamps.length - light.lamps.length + 8,
		withAdded: (at) => {
			const added = newLamp(light.lamps, at);

			return {
				patch: {
					finishes: finishes.map((one) =>
						one === light ? { ...light, lamps: [...light.lamps, added] } : one,
					),
				},
				id: `${light.id}.lamps.${added.id}`,
			};
		},
		withMoved: (id, x, y) =>
			withThem(
				lamps.map((one) =>
					one.id === id ? { ...one, x: thousandths(x), y: thousandths(y) } : one,
				),
			),
		without: (id) => withThem(lamps.filter((one) => one.id !== id)),
	};
};

/** Where each split that grows, turns or leans has its colors in place, to be moved on the picture. */
const splitMiddlesOf = ({ finishes }: Pick<TPatternSettings, "finishes">): IPlacedList | null => {
	const items = finishes
		.filter((one) => one.kind === "split")
		.filter(hasSplitMiddle)
		.map(({ id, x, y }) => ({ id, x, y }));
	const withMoved = (id: string, x: number, y: number) => ({
		finishes: finishes.map((one) =>
			one.id === id && one.kind === "split"
				? { ...one, x: thousandths(x), y: thousandths(y) }
				: one,
		),
	});

	return items.length === 0
		? null
		: {
				id: "splitMiddles",
				isOnWhole: true,
				name: "Split middle",
				names: "Split middles",
				items,
				most: items.length,
				least: items.length,
				withAdded: () => ({ patch: {}, id: items[0].id }),
				withMoved,
				without: (id) => withMoved(id, 0.5, 0.5),
			};
};

/** All that can be placed on a picture of a size: what its pattern has, and what its finishes have. */
export const allPlacedOf = (settings: TPatternSettings, picture?: ISize): IPlacedList[] => {
	const ofFinishes = isRepeating(settings)
		? []
		: [placedLampsOf(settings), splitMiddlesOf(settings), placedRingsOf(settings)].filter(
				(one) => one !== null,
			);

	return [...placedListsOf(settings, picture), ...ofFinishes];
};
