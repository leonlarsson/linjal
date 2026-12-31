import { describe, expect, it } from "vitest";

import { firstPlacesOf } from "#/doc/gradients/gradientEffects";
import { gradientBetween } from "#/doc/gradients/gradientLoop";
import { GradientSchema, type TGradientEffectKind } from "#/doc/gradients/gradientSchema";

import { heldToLink } from "../patterns/heldLink";

import { lineThrough, placeMovedTo, placeName, sharpTo, withoutPlace } from "./effectPlaces";
import { effectIn, withEffect, withoutEffect } from "./effects";
import { changedBetweenGradients } from "./gradientInHand";
import { gradientFromLink } from "./gradientLink";
import { READY_GRADIENTS } from "./readyGradients";

const [{ gradient: plain }] = READY_GRADIENTS;
const inFocus = withEffect(plain, "focus");

const the = (gradient: typeof plain, kind: TGradientEffectKind) => {
	const effect = effectIn(gradient, kind);

	if (!effect) {
		throw new Error(`no ${kind}`);
	}

	return effect;
};

describe("the place of an effect", () => {
	it("goes, and the effect with it", () => {
		const effect = the(inFocus, "focus");
		expect(withoutPlace(inFocus, effect, effect.places[0].id)).toEqual(plain);
	});

	it("is moved as a step of its own, and never out of reach", () => {
		const effect = the(inFocus, "focus");
		const [place] = effect.places;
		const moved = placeMovedTo(inFocus, effect, place.id, [9, 0.1], [1.6, 1]);
		expect(GradientSchema.parse(moved)).toEqual(moved);
		expect(the(moved, "focus").places).toEqual([{ ...place, x: 1.6, y: 0.1 }]);
		expect(changedBetweenGradients(inFocus, moved)).toEqual([`places.${placeName(effect, place)}`]);
	});

	it("is where it starts out, where a link doesn't say", () => {
		const effects = [{ id: "a", kind: "rays" }];
		const opened = gradientFromLink(heldToLink({ ...plain, effects, others: [] }));
		expect(opened && the(opened, "rays").places).toEqual(firstPlacesOf("rays"));
	});

	it("goes over to where the next one of a loop has it", () => {
		const effect = the(inFocus, "focus");
		const moved = placeMovedTo(inFocus, effect, effect.places[0].id, [0.8, -0.4], [1.6, 1]);
		const [{ x, y }] = the(gradientBetween(inFocus, moved, 0.25), "focus").places;
		expect([x, y]).toEqual([expect.closeTo(0.2), expect.closeTo(-0.1)]);
	});
});

describe("what's in focus", () => {
	it("is sharp as far as the hand pulls it, or along the way it's turned", () => {
		const { size } = the(sharpTo(inFocus, the(inFocus, "focus"), [0, 0.39]), "focus");
		expect(size).toBeCloseTo(0.5);
		expect(the(lineThrough(inFocus, the(inFocus, "focus"), [0, 1]), "focus").angle).toBe(90);
	});

	it("melts away where it is on the way to one without it", () => {
		const half = the(gradientBetween(inFocus, withoutEffect(inFocus, "focus"), 0.5), "focus");
		const whole = the(inFocus, "focus");
		expect(half.amount).toBeCloseTo(whole.amount / 2);
		expect(half.places).toEqual(whole.places);
	});

	it("goes from a place to a line by way of all being sharp", () => {
		const line = withEffect(inFocus, "focus", { isLine: true });
		const [before, after] = [0.45, 0.55].map((by) =>
			the(gradientBetween(inFocus, line, by), "focus"),
		);
		expect([before.isLine, after.isLine]).toEqual([false, true]);
		expect(Math.max(before.amount, after.amount)).toBeLessThan(0.2);
	});
});
