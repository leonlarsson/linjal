import { describe, expect, it } from "vitest";

import { firstPlacesOf, GRADIENT_EFFECT_LIST } from "#/doc/gradients/gradientEffects";
import { gradientBetween } from "#/doc/gradients/gradientLoop";
import {
	GradientSchema,
	MOST_EFFECT_PLACES,
	type TGradientEffectKind,
} from "#/doc/gradients/gradientSchema";

import { heldToLink } from "../patterns/heldLink";

import {
	lineThrough,
	placeMovedTo,
	placeName,
	sharpTo,
	withoutPlace,
	withPlaceCount,
} from "./effectPlaces";
import { effectIn, withEffect, withoutEffect } from "./effects";
import { changedBetweenGradients } from "./gradientInHand";
import { gradientFromLink } from "./gradientLink";
import { READY_GRADIENTS } from "./readyGradients";

const [{ gradient: plain }] = READY_GRADIENTS;
const rippled = withEffect(plain, "ripples");
const inFocus = withEffect(plain, "focus");

const the = (gradient: typeof plain, kind: TGradientEffectKind) => {
	const effect = effectIn(gradient, kind);

	if (!effect) {
		throw new Error(`no ${kind}`);
	}

	return effect;
};

describe("the places of an effect", () => {
	it("are as many as wanted, each of its own, and the ones there are stay", () => {
		const { places } = the(rippled, "ripples");
		const all = withPlaceCount(rippled, the(rippled, "ripples"), 99);
		const { places: most } = the(all, "ripples");
		expect(most).toHaveLength(MOST_EFFECT_PLACES);
		expect(most.slice(0, places.length)).toEqual(places);
		expect(new Set(most.map(({ x, y }) => `${x} ${y}`)).size).toBe(MOST_EFFECT_PLACES);
		expect(GradientSchema.parse(all)).toEqual(all);
		expect(the(withPlaceCount(all, the(all, "ripples"), 1), "ripples").places).toEqual([places[0]]);
	});

	it("go one at a time, and the effect with the last", () => {
		const [first, second] = the(rippled, "ripples").places;
		const one = withoutPlace(rippled, the(rippled, "ripples"), first.id);
		expect(the(one, "ripples").places).toEqual([second]);
		expect(withoutPlace(one, the(one, "ripples"), second.id)).toEqual(plain);
	});

	it("are each moved as a step of their own, and never out of reach", () => {
		const effect = the(rippled, "ripples");
		const [, second] = effect.places;
		const moved = placeMovedTo(rippled, effect, second.id, [9, 0.1], [1.6, 1]);
		expect(the(moved, "ripples").places[1]).toMatchObject({ x: 1.6, y: 0.1 });
		expect(changedBetweenGradients(rippled, moved)).toEqual([
			`places.${placeName(effect, second)}`,
		]);
	});

	it("are where it starts out, where a link doesn't say", () => {
		const effects = [{ id: "a", kind: "ripples" }];
		const opened = gradientFromLink(heldToLink({ ...plain, effects, others: [] }));
		expect(opened && the(opened, "ripples").places).toEqual(firstPlacesOf("ripples"));
		expect(
			GRADIENT_EFFECT_LIST.filter(({ places }) => places).every(
				({ places }) => (places?.starts.length ?? 0) >= (places?.most ?? 0),
			),
		).toBe(true);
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

it("rings come and go one by one between two of a loop", () => {
	const one = withPlaceCount(rippled, the(rippled, "ripples"), 1);
	const { places } = the(gradientBetween(one, rippled, 0.25), "ripples");
	expect(places.map(({ strength }) => strength)).toEqual([1, 0.25]);
});
