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
		speed: 1,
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

/** The same with an effect's speed changed all round its loop, since it has only one there. */
export const withEffectSpeed = (
	gradient: TGradient,
	wanted: TGradientEffectKind,
	speed: number,
): TGradient => {
	const at = <T extends Pick<TGradient, "effects">>(one: T): T => ({
		...one,
		effects: one.effects.map((effect) => (effect.kind === wanted ? { ...effect, speed } : effect)),
	});

	return { ...at(gradient), others: gradient.others.map(at) };
};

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
