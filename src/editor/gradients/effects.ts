import { firstPlacesOf, gradientEffectOf } from "#/doc/gradients/gradientEffects";
import type {
	TGradient,
	TGradientEffect,
	TGradientEffectKind,
} from "#/doc/gradients/gradientSchema";
import { freeIdIn } from "#/doc/patterns/settings/items";

import { anotherLamp } from "./lamps";

const madeOf = (kind: TGradientEffectKind, id: string): TGradientEffect => {
	const { starts } = gradientEffectOf(kind);

	return {
		id,
		kind,
		amount: starts.amount,
		size: starts.size,
		angle: starts.angle ?? 0,
		pattern: "",
		lamps: kind === "lamps" ? [anotherLamp()] : [],
		trait: starts.trait ?? 0.5,
		places: firstPlacesOf(kind),
		isLine: false,
	};
};

export const effectIn = ({ effects }: TGradient, wanted: TGradientEffectKind) =>
	effects.find(({ kind }) => kind === wanted);

export const withoutEffect = (gradient: TGradient, unwanted: TGradientEffectKind): TGradient => ({
	...gradient,
	effects: gradient.effects.filter(({ kind }) => kind !== unwanted),
});

/** A gradient with one more effect, as it starts out, or with something changed on one it has. */
export const withEffect = (
	gradient: TGradient,
	kind: TGradientEffectKind,
	patch: Partial<TGradientEffect> = {},
): TGradient => {
	const now = effectIn(gradient, kind);

	return {
		...gradient,
		effects: now
			? gradient.effects.map((one) => (one === now ? { ...one, ...patch } : one))
			: [...gradient.effects, { ...madeOf(kind, freeIdIn(gradient.effects, "e")), ...patch }],
	};
};
