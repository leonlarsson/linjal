import { hasDepth, isLit } from "#/doc/gradients/gradientGaze";
import { lightOf } from "#/doc/gradients/gradientRamp";
import {
	GRADIENT_EFFECTS,
	MEETINGS,
	MOST_COLORS,
	MOST_EFFECT_PLACES,
	MOST_LAMPS,
	type TGradient,
	type TGradientRibbon,
	type TSecondShape,
} from "#/doc/gradients/gradientSchema";
import { spotsOf } from "#/doc/gradients/gradientSpots";
import { letterSizeOf } from "#/doc/gradients/gradientWords";
import { labOf } from "#/lib/color";
import { degToRad, hashToUnit, TAU } from "#/lib/math";

import { OVER_KINDS, oversOf } from "./over";

/** What a shader is told, by name: how many numbers go together, and all of them. */
export type TUniforms = Record<string, { by: 1 | 2 | 3 | 4 | "whole"; values: number[] }>;

/** What a shape is told of a gradient, but for the size it's drawn at and how far round it is. */
export const shapeUniformsOf = (gradient: TGradient): TUniforms => {
	const heading = degToRad(gradient.turn);
	const stops = gradient.colors.slice(0, MOST_COLORS).map(({ at }) => at);
	const one = (value: number) => ({ by: 1 as const, values: [value] });
	const spots = gradient.shape === "mesh" ? spotsOf(gradient) : [];

	return {
		shift: { by: 2, values: [gradient.shiftX, gradient.shiftY] },
		size: one(gradient.size),
		heading: { by: 2, values: [Math.cos(heading), Math.sin(heading)] },
		seed: one(gradient.seed),
		sway: one(gradient.sway),
		softness: one(gradient.softness),
		folds: one(gradient.folds),
		detail: one(gradient.detail),
		light: one(gradient.light),
		film: one(gradient.film),
		stops: { by: 1, values: stops },
		stopCount: { by: "whole", values: [stops.length] },
		spots: { by: 4, values: spots.flatMap(({ x, y, tone, reach }) => [x, y, tone, reach]) },
		/** Which way each goes as it sways, by what it's called, so the rest stay as they are when one is gone. */
		spotWays: { by: 1, values: spots.map(({ id }) => hashToUnit(`${gradient.seed}${id}`)) },
		spotCount: { by: "whole", values: [spots.length] },
	};
};

/** Where its lamps are and what light they give, with room for as many as there can be. */
const lampUniformsOf = (gradient: TGradient): TUniforms => {
	const lamps = gradient.effects.find(({ kind }) => kind === "lamps")?.lamps ?? [];
	const all = Array.from({ length: MOST_LAMPS }, (_, i) => lamps.at(i));

	return {
		lampPlaces: {
			by: 4,
			values: all.flatMap((lamp) =>
				lamp ? [lamp.x, lamp.y, lamp.reach, lamp.swing] : [0, 0, 1, 0],
			),
		},
		lampColors: {
			by: 3,
			values: all.flatMap((lamp) =>
				lamp ? lightOf(labOf(lamp.color)).map((part) => part * lamp.brightness * 1.7) : [0, 0, 0],
			),
		},
	};
};

/** What ribbons are told: the color of each, how it turns over, and how much of it is there yet. */
export const ribbonUniformsOf = (
	ribbons: TGradientRibbon[],
	lengths: number[],
	seen: number,
	kept = 0,
): TUniforms => ({
	ribbonLooks: {
		by: 4,
		values: ribbons.flatMap(({ tone, twist }, i) => [tone, twist, i < kept ? 1 : seen, lengths[i]]),
	},
	// Each is cut from another part of the cloth, and keeps its folds as it's moved.
	ribbonCuts: {
		by: 4,
		values: ribbons.flatMap((ribbon) => {
			const { id, isClosed, path } = ribbon;
			const [[x, y]] = path;
			const size = letterSizeOf(ribbon);
			// The smaller it writes, the finer its cloth.
			const fine = size > 0 ? Math.max(0.5 / size, 1) : 0;

			return [
				hashToUnit(id) * 40 - x * 0.5,
				hashToUnit(`${id}y`) * 40 - y * 0.5,
				isClosed && fine === 0 ? 1 : 0,
				fine,
			];
		}),
	},
});

/** What effects with a go of their own are told besides: what else is set on each, and where it is. */
const ownUniformsOf = ({ effects }: TGradient): TUniforms =>
	Object.fromEntries(
		OVER_KINDS.flatMap((kind) => {
			const effect = effects.find((each) => each.kind === kind);
			const { places = [], trait = 0, isLine = false } = effect ?? {};
			// Those that aren't there are where the first is, so one that comes goes out from it.
			const all = Array.from(
				{ length: MOST_EFFECT_PLACES },
				(_, i) => places.at(i) ?? places.at(0),
			);

			return [
				[`${kind}Trait`, { by: 2 as const, values: [trait, isLine ? 1 : 0] }],
				[
					`${kind}Places`,
					{
						by: 3 as const,
						values: all.flatMap((at, i) => [at?.x ?? 0, at?.y ?? 0, places.at(i)?.strength ?? 0]),
					},
				],
			];
		}),
	);

/** What the finish is told of one, and whatever comes before it. */
export const finishUniformsOf = (gradient: TGradient): TUniforms => {
	const hue = degToRad(gradient.hue);
	const one = (value: number) => ({ by: 1 as const, values: [value] });

	return {
		...Object.fromEntries(
			GRADIENT_EFFECTS.map((kind) => {
				const effect = gradient.effects.find((each) => each.kind === kind);
				const angle = degToRad(effect?.angle ?? 0);

				return [
					kind,
					{
						by: 4 as const,
						values: [effect?.amount ?? 0, effect?.size ?? 0, Math.cos(angle), Math.sin(angle)],
					},
				];
			}),
		),
		...lampUniformsOf(gradient),
		...ownUniformsOf(gradient),
		grain: one(gradient.grain),
		exposure: one(gradient.exposure),
		contrast: one(gradient.contrast),
		saturation: one(gradient.saturation),
		vividness: one(gradient.vividness),
		blackness: one(gradient.blackness),
		hue: { by: 2, values: [Math.cos(hue), Math.sin(hue)] },
	};
};

/** Whether it needs the picture blurred, which takes a few smaller copies of it. */
export const needsBlur = (gradient: TGradient) =>
	hasDepth(gradient) ||
	isLit(gradient) ||
	oversOf(gradient).length > 0 ||
	gradient.effects.some(
		({ kind, amount }) => (kind === "halo" || kind === "streaks") && amount > 0,
	);

/** Where a second shape is told it is in the picture: all over, but for one that melts into the first. */
export const meltingOf = ({ meets, amount, seed, turn }: TSecondShape): TUniforms => {
	// The edge goes another way for each seed, and turns along with the shape.
	const way = degToRad(hashToUnit(`${seed}`) * 360 + turn);
	const wave = hashToUnit(`${seed}wave`) * TAU;

	return {
		melts: {
			by: 4,
			values: [Math.cos(way), Math.sin(way), meets === "melt" ? amount * 2 - 1 : 9, wave],
		},
	};
};

/** What two shapes that meet are told of how they do. */
export const meetingUniformsOf = ({ meets, amount }: TSecondShape): TUniforms => ({
	way: { by: "whole", values: [MEETINGS.indexOf(meets)] },
	amount: { by: 1, values: [amount] },
});
