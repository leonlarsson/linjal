import type {
	TGradient,
	TGradientShape,
	TMeeting,
	TSecondShape,
} from "#/doc/gradients/gradientSchema";
import { clamp, hundredths, mod, seededRandom, turnBetween } from "#/lib/math";

import { arranged } from "./arranged";
import { PICKED_THROWS } from "./pickedThrows";

/** How a second shape can meet the first. */
export const MEETING_LIST: { id: TMeeting; name: string }[] = [
	{ id: "over", name: "Over" },
	{ id: "under", name: "Under" },
	{ id: "light", name: "Light" },
	{ id: "melt", name: "Melt" },
];

/** The one the interface shows of all there can be. */
export const secondOf = ({ moreShapes }: TGradient): TSecondShape | undefined => moreShapes[0];

/** A shape arranged as one of those picked by eye, sized and turned against the first shape of a gradient. */
export const besideIn = (
	{ size, turn }: Pick<TGradient, "size" | "turn">,
	shape: TGradientShape,
	pick: number,
) => {
	const own = { size: 1, turn: 0, ...arranged(shape, pick) };

	return {
		shape,
		seed: own.seed,
		size: hundredths(clamp(own.size / size, 0.25, 4)),
		turn: Math.round(turnBetween(turn, own.turn)),
	} satisfies Partial<TSecondShape>;
};

/** A gradient with a second shape in it, which meets the first as the last one did. */
export const withSecondShape = (gradient: TGradient, shape: TGradientShape): TGradient => {
	const { id = "s1", meets = "light", amount = 0.7 } = secondOf(gradient) ?? {};
	const picks = PICKED_THROWS[shape];
	// The same one each time for the same gradient, so it's the one its small picture shows.
	const beside = besideIn(gradient, shape, picks[mod(gradient.seed, picks.length)]);

	return { ...gradient, moreShapes: [{ id, meets, amount, ...beside }] };
};

export const withSecondAs = (gradient: TGradient, patch: Partial<TSecondShape>): TGradient => ({
	...gradient,
	moreShapes: gradient.moreShapes.map((one, i) => (i === 0 ? { ...one, ...patch } : one)),
});

export const withoutSecondShape = (gradient: TGradient): TGradient => ({
	...gradient,
	moreShapes: [],
});

/** The other shapes of a gradient arranged anew, each in its own way by one seed. */
export const reseeded = (moreShapes: TSecondShape[], seed: number) =>
	moreShapes.map((one, i) => ({
		...one,
		seed: Math.floor(seededRandom(seed + i + 1)() * 1e6),
	}));

/** The two shapes with each in the other's place. */
export const withShapesSwapped = (gradient: TGradient): TGradient => {
	const second = secondOf(gradient);

	if (!second) {
		return gradient;
	}

	const { shape, seed, size, turn } = gradient;

	return {
		...withSecondAs(gradient, {
			shape,
			seed,
			size: hundredths(clamp(1 / second.size, 0.25, 4)),
			turn: -second.turn,
		}),
		shape: second.shape,
		seed: second.seed,
		spots: [],
		size: hundredths(clamp(size * second.size, 0.25, 4)),
		turn: Math.round(turnBetween(0, turn + second.turn)),
	};
};
