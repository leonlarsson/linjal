import { gradientEffectOf, SHARP_REACH } from "#/doc/gradients/gradientEffects";
import type { TGradient, TGradientEffect } from "#/doc/gradients/gradientSchema";
import {
	lineThrough,
	placeMovedTo,
	placeName,
	sharpTo,
	withoutPlace,
} from "#/editor/gradients/effectPlaces";
import { withEffect } from "#/editor/gradients/effects";
import { lampMovedTo, lampsOf, withoutLamp } from "#/editor/gradients/lamps";
import { clamp, degToRad, lerp, type TVec } from "#/lib/math";

/** How far from its place the grip is that turns a line, in the picture's own units. */
const LINE_GRIP = 0.45;

/** Something of an effect that has a place on the picture, for a hand to move. */
export interface IPlacedMark {
	/** What it's called among all of them. */
	id: string;
	label: string;
	at: TVec;
	color?: string;
	glyph: "light" | "ring" | "frame";
	moved: (to: TVec, corner: TVec) => TGradient;
	removed: () => TGradient;
	/** What it's sharp within, for the one in hand, and what a second hold on it changes. */
	area?: {
		reach: number;
		/** Which way it goes on forever, in radians, for a line. */
		way: number | null;
		grip: TVec;
		gripped: (to: TVec) => TGradient;
		resized: (by: number) => TGradient;
		turned: (degrees: number) => TGradient;
	};
}

const GLYPHS: Partial<Record<TGradientEffect["kind"], IPlacedMark["glyph"]>> = {
	focus: "frame",
	ripples: "ring",
};

/** What one in focus is sharp within, round its place or along a line through it. */
const areaOf = (
	gradient: TGradient,
	effect: TGradientEffect,
	[x, y]: TVec,
): IPlacedMark["area"] => {
	const reach = lerp(SHARP_REACH.least, SHARP_REACH.most, effect.size);
	const way = effect.isLine ? degToRad(effect.angle) : null;
	const [along, far] = way === null ? [-Math.PI / 4, reach] : [way, LINE_GRIP];

	return {
		reach,
		way,
		grip: [x + Math.cos(along) * far, y + Math.sin(along) * far],
		gripped: (to) =>
			effect.isLine ? lineThrough(gradient, effect, to) : sharpTo(gradient, effect, to),
		resized: (by) => withEffect(gradient, effect.kind, { size: clamp(effect.size + by, 0, 1) }),
		turned: (degrees) =>
			effect.isLine
				? withEffect(gradient, effect.kind, { angle: ((effect.angle + degrees + 540) % 360) - 180 })
				: gradient,
	};
};

/** All that's on the picture to be moved: the lamps that light it, and where its effects are. */
export const placedMarksOf = (gradient: TGradient): IPlacedMark[] => {
	const lamps = lampsOf(gradient);

	return [
		...lamps.map(
			({ id, x, y, color }, i): IPlacedMark => ({
				id,
				label: `Lamp ${i + 1} of ${lamps.length}`,
				at: [x, y],
				color,
				glyph: "light",
				moved: (to, corner) => lampMovedTo(gradient, id, to, corner),
				removed: () => withoutLamp(gradient, id),
			}),
		),
		...gradient.effects.flatMap((effect) =>
			effect.places.map((place, i): IPlacedMark => {
				const { name = "" } = gradientEffectOf(effect.kind).places ?? {};

				return {
					id: placeName(effect, place),
					label: `${name} ${i + 1} of ${effect.places.length}`,
					at: [place.x, place.y],
					glyph: GLYPHS[effect.kind] ?? "light",
					moved: (to, corner) => placeMovedTo(gradient, effect, place.id, to, corner),
					removed: () => withoutPlace(gradient, effect, place.id),
					area: effect.kind === "focus" ? areaOf(gradient, effect, [place.x, place.y]) : undefined,
				};
			}),
		),
	];
};
