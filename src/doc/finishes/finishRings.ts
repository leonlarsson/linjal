import { type TPatternSettings } from "#/doc/patterns/patternSchema";
import { clamp, thousandths } from "#/lib/math";

import { freeIdIn, type IPlacedList } from "../patterns/settings/items";
import { type TOwnSetting } from "../patterns/settings/kinds";

import { share, type TFinishOf } from "./finishKinds/kindParts";
import { GlassRingSchema, type TFinish, type TGlassRing } from "./finishSchema";

/** The places rings of glass go round, to be added and moved on the picture. */

const MOST_RINGS = 8;

export const RING_SETTINGS: TOwnSetting<TGlassRing>[] = [
	share("x", "Across", "Where its rings go round, from the picture's left to its right.", {
		min: -50,
		max: 150,
	}),
	share("y", "Down", "Where its rings go round, from the picture's top to its bottom.", {
		min: -50,
		max: 150,
	}),
];

const isInRings = (finish: TFinish): finish is TFinishOf<"glass"> =>
	finish.kind === "glass" && finish.glass === "rings";

/** A place as one of all there are; its `id` is its path in the finishes. */
type TPlacedRing = TGlassRing & { isPlaced: boolean };

export const ringsOf = ({ finishes }: Pick<TPatternSettings, "finishes">): TPlacedRing[] =>
	finishes
		.filter(isInRings)
		.flatMap(({ id, rings }) =>
			rings.map((ring) => ({ ...ring, id: `${id}.rings.${ring.id}`, isPlaced: true })),
		);

/** The finishes with their rings as they are in such a list: those left out of it are gone. */
export const withRings = (finishes: TFinish[], rings: TPlacedRing[]): TFinish[] =>
	finishes.map((finish) => {
		if (!isInRings(finish)) {
			return finish;
		}

		const own = `${finish.id}.rings.`;

		return {
			...finish,
			rings: rings
				.filter(({ id }) => id.startsWith(own))
				.map(({ isPlaced: _, ...ring }) => ({ ...ring, id: ring.id.slice(own.length) })),
		};
	});

const RING_SPOTS = [
	[0.5, 0.5],
	[0.2, 0.3],
	[0.82, 0.72],
	[0.8, 0.2],
	[0.18, 0.8],
];

export const placedRingsOf = (settings: Pick<TPatternSettings, "finishes">): IPlacedList | null => {
	const { finishes } = settings;
	const glass = finishes.filter(isInRings).at(-1);

	if (!glass) {
		return null;
	}

	const rings = ringsOf(settings);
	const withThem = (next: TPlacedRing[]) => ({ finishes: withRings(finishes, next) });
	const others = rings.length - glass.rings.length;

	return {
		id: "glassRings",
		isOnWhole: true,
		name: "Middle",
		names: "Middles",
		items: rings,
		most: others + MOST_RINGS,
		least: 1,
		withAdded: (at) => {
			const [x, y] = at ? [at.x, at.y] : RING_SPOTS[glass.rings.length % RING_SPOTS.length];
			const added = GlassRingSchema.parse({
				id: freeIdIn(glass.rings, "r"),
				x: thousandths(clamp(x, -0.5, 1.5)),
				y: thousandths(clamp(y, -0.5, 1.5)),
			});

			return {
				patch: {
					finishes: finishes.map((one) =>
						one === glass ? { ...glass, rings: [...glass.rings, added] } : one,
					),
				},
				id: `${glass.id}.rings.${added.id}`,
			};
		},
		withMoved: (id, x, y) =>
			withThem(
				rings.map((one) =>
					one.id === id ? { ...one, x: thousandths(x), y: thousandths(y) } : one,
				),
			),
		without: (id) => withThem(rings.filter((one) => one.id !== id)),
	};
};
