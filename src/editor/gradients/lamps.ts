import {
	MOST_LAMPS,
	type TGradient,
	type TGradientEffect,
	type TGradientLamp,
} from "#/doc/gradients/gradientSchema";
import { newId } from "#/doc/ids";
import { clamp, type TVec } from "#/lib/math";

/** Where each lamp starts, and in what color: a warm one, a cold one, and two that go with both. */
const STARTS = [
	{ x: -0.55, y: 0.4, color: "#ffd19a" },
	{ x: 0.8, y: 0.15, color: "#7aa9ff" },
	{ x: 0.15, y: 0.6, color: "#ff8fb0" },
	{ x: -1.1, y: 0.05, color: "#8dffd0" },
];

/** A lamp more than there are, in the first of the places and colors that none has. */
export const anotherLamp = (lamps: TGradientLamp[] = []): TGradientLamp => {
	const start =
		STARTS.find(({ color }) => lamps.every((lamp) => lamp.color !== color)) ?? STARTS[0];

	return { id: newId(), ...start, brightness: 0.7, reach: 0.9, swing: 0.4 };
};

export const lampsOf = ({ effects }: TGradient) =>
	effects.find(({ kind }) => kind === "lamps")?.lamps ?? [];

const withLamps = (gradient: TGradient, lamps: TGradientLamp[]): TGradient => ({
	...gradient,
	effects: gradient.effects.map(
		(effect): TGradientEffect => (effect.kind === "lamps" ? { ...effect, lamps } : effect),
	),
});

export const withLamp = (gradient: TGradient, id: string, patch: Partial<TGradientLamp>) =>
	withLamps(
		gradient,
		lampsOf(gradient).map((lamp) => (lamp.id === id ? { ...lamp, ...patch } : lamp)),
	);

/** A lamp moved to a place, but never so far out that it can't be taken hold of again. */
export const lampMovedTo = (gradient: TGradient, id: string, [x, y]: TVec, [wide, high]: TVec) =>
	withLamp(gradient, id, { x: clamp(x, -wide, wide), y: clamp(y, -high, high) });

export const withoutLamp = (gradient: TGradient, id: string) =>
	withLamps(
		gradient,
		lampsOf(gradient).filter((lamp) => lamp.id !== id),
	);

/** One lamp more, and which it is, or nothing where there's no room for it. */
export const withAnotherLamp = (gradient: TGradient) => {
	const lamps = lampsOf(gradient);

	if (lamps.length >= MOST_LAMPS) {
		return null;
	}

	const lamp = anotherLamp(lamps);

	return { gradient: withLamps(gradient, [...lamps, lamp]), id: lamp.id };
};
