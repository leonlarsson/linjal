import { gradientEffectOf, SHARP_REACH } from "#/doc/gradients/gradientEffects";
import type { TGradient, TGradientEffect } from "#/doc/gradients/gradientSchema";
import { freeIdIn } from "#/doc/patterns/settings/items";
import { angleOf, clamp, distance, length, radToDeg, round, sub, type TVec } from "#/lib/math";

import { withEffect, withoutEffect } from "./effects";

/** What the place of an effect is called among all there are on a gradient. */
export const placeName = (effect: Pick<TGradientEffect, "id">, place: { id: string }) =>
	`${effect.id}-${place.id}`;

const withPlaces = (
	gradient: TGradient,
	{ kind }: TGradientEffect,
	places: TGradientEffect["places"],
) => withEffect(gradient, kind, { places });

/** One of an effect's places moved, but never so far out that it can't be taken hold of again. */
export const placeMovedTo = (
	gradient: TGradient,
	effect: TGradientEffect,
	id: string,
	[x, y]: TVec,
	[wide, high]: TVec,
) =>
	withPlaces(
		gradient,
		effect,
		effect.places.map((place) =>
			place.id === id ? { ...place, x: clamp(x, -wide, wide), y: clamp(y, -high, high) } : place,
		),
	);

/** The same without one of its places, or without the effect for the last: that's always somewhere. */
export const withoutPlace = (gradient: TGradient, effect: TGradientEffect, id: string) => {
	const places = effect.places.filter((place) => place.id !== id);

	return places.length > 0
		? withPlaces(gradient, effect, places)
		: withoutEffect(gradient, effect.kind);
};

/** An effect at so many places: more go to the first of its own that are free, and the last ones go. */
export const withPlaceCount = (gradient: TGradient, effect: TGradientEffect, count: number) => {
	const { most = 0, starts = [] } = gradientEffectOf(effect.kind).places ?? {};
	const places = effect.places.slice(0, count);

	while (places.length < Math.min(count, most)) {
		const [x, y] =
			starts.find((start) => places.every((place) => distance([place.x, place.y], start) > 0.2)) ??
			starts[0];
		places.push({ id: freeIdIn(places, "p"), x, y, strength: 1 });
	}

	return withPlaces(gradient, effect, places);
};

/** One that's sharp along a line, with that line going through a place. */
export const lineThrough = (gradient: TGradient, effect: TGradientEffect, to: TVec) => {
	const [{ x, y }] = effect.places;
	const along = sub(to, [x, y]);

	return length(along) < 0.001
		? gradient
		: withEffect(gradient, effect.kind, { angle: round(radToDeg(angleOf(along)), 1) });
};

/** One that's sharp round its place, as far as to there. */
export const sharpTo = (gradient: TGradient, effect: TGradientEffect, to: TVec) => {
	const [{ x, y }] = effect.places;
	const { least, most } = SHARP_REACH;
	const size = clamp((distance([x, y], to) - least) / (most - least), 0, 1);

	return withEffect(gradient, effect.kind, { size: round(size) });
};
