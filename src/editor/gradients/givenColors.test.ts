import { describe, expect, it } from "vitest";

import { atHour } from "#/doc/gradients/gradientDay";
import { MOST_COLORS, type TGradient } from "#/doc/gradients/gradientSchema";
import { keptIn } from "#/doc/gradients/keptColors";

import { inLightOf, keptToDay, throughDay } from "./daylight";
import { inGivenColors, withNoneKept, withPastedColors } from "./givenColors";
import { changedBetweenGradients } from "./gradientInHand";
import { gradientFromLink, gradientToLink } from "./gradientLink";
import { colorsInOrder, evenlySpread, turnedRound, withKept } from "./gradientStops";
import { anotherGradient, recolored, thrownAgain } from "./gradientThrows";
import { READY_GRADIENTS, readyIn } from "./readyGradients";
import { stagesOf } from "./timeLapse";
import { variationsFar, variationsNear } from "./variations";
import { COLOR_WRITINGS } from "./writtenColors";

const gradient = readyIn(READY_GRADIENTS[0], { width: 1600, height: 1000 });
const keptNames = (one: TGradient) =>
	keptIn(one)
		.map(({ color }) => color)
		.sort();
const given = (text: string, from = gradient) => {
	const made = inGivenColors(from, text).gradient;

	if (!made) {
		throw new Error(`No colors in ${text}`);
	}

	return made;
};

describe("colors someone gives", () => {
	it("become the gradient's, in order, and are kept", () => {
		const made = given("#ffd400, #12224f, rgb(255 90 54)");
		expect(colorsInOrder(made)).toEqual(["#ffd400", "#12224f", "#ff5a36"]);
		expect(keptNames(made)).toEqual(["#12224f", "#ff5a36", "#ffd400"]);
		expect({ ...made, colors: [], blend: "even", hue: 0 }).toEqual({
			...gradient,
			colors: [],
			blend: "even",
			hue: 0,
		});
	});

	it("get others round them when it's one alone", () => {
		const made = given("#0a9396");
		expect(keptNames(made)).toEqual(["#0a9396"]);
		expect(made.colors.length).toBeGreaterThan(3);
	});

	it("aren't kept when they're a whole palette", () => {
		const made = given("264653-2a9d8f-e9c46a-f4a261-e76f51-ffffff");
		expect(made.colors).toHaveLength(6);
		expect(keptNames(made)).toEqual([]);
	});

	it("are as they are, whatever the hue was shifted by", () => {
		expect(given("#ff5a36 #12224f", { ...gradient, hue: 60 }).hue).toBe(0);
	});

	it("lose those that are missed the least when there are too many", () => {
		const many = inGivenColors(
			gradient,
			"000000 202020 404040 606060 808080 ff0000 a0a0a0 c0c0c0 e0e0e0 ffffff",
		);
		expect(many.gradient?.colors).toHaveLength(MOST_COLORS);
		expect(many.gradient && colorsInOrder(many.gradient)).toEqual(
			expect.arrayContaining(["#000000", "#ff0000", "#ffffff"]),
		);
		expect("left" in many && many.left).toBe(2);
	});

	it("blend round the wheel where they'd go gray", () => {
		expect(given("#1f6bff #ff8a00").blend).toBe("rich");
		expect(given("#1f6bff #7b2cbf").blend).toBe(gradient.blend);
	});

	it("are nowhere in other text", () => {
		expect(inGivenColors(gradient, "hello there")).toEqual({ why: "none" });
	});

	it("come beside those that are kept when one is pasted", () => {
		const made = withPastedColors(given("#0a9396"), "#ff5a36").gradient;
		expect(made && keptNames(made)).toEqual(["#0a9396", "#ff5a36"]);
	});
});

describe("a gradient that keeps a color", () => {
	const own = withKept(gradient, gradient.colors[1].id, true);
	const names = keptNames(own);

	it("has it still after every throw", () => {
		for (let seed = 1; seed <= 40; seed++) {
			expect(keptNames(recolored(own, seed))).toEqual(names);
			expect(keptNames(anotherGradient(own, seed))).toEqual(names);
			expect(keptNames(thrownAgain(own, seed))).toEqual(names);
		}

		for (const { gradient: one } of [...variationsNear(own, 7), ...variationsFar(own, 7)]) {
			expect(keptNames(one)).toEqual(names);
			expect(one.hue).toBe(own.hue);
		}
	});

	it("has it at every time of day", () => {
		expect(keptNames(inLightOf(own, 7))).toEqual(names);
		expect(keptNames(atHour({ ...own, followsDay: true }, 18.5))).toEqual(names);
		const day = throughDay(own);

		for (const one of [day, ...day.others.map((other) => ({ ...day, ...other }))]) {
			expect(keptNames(one as TGradient)).toEqual(names);
		}
	});

	it("goes on following the clock as one is kept", () => {
		const follows = atHour({ ...gradient, followsDay: true }, 12);
		expect(keptToDay(follows, withKept(follows, follows.colors[0].id, true)).followsDay).toBe(true);
	});

	it("has it still turned round, spread out and in a link", () => {
		expect(keptNames(turnedRound(own))).toEqual(names);
		expect(keptNames(evenlySpread(own))).toEqual(names);
		const linked = gradientFromLink(gradientToLink(own));
		expect(linked && keptNames(linked)).toEqual(names);
	});

	it("lets go of it, and looks the same all along", () => {
		expect(withNoneKept(own)).toEqual(gradient);
		expect(stagesOf([gradient], own)).toHaveLength(stagesOf([gradient], gradient).length);
		expect(changedBetweenGradients(gradient, own)).toBeTruthy();
	});
});

describe("colors that were copied", () => {
	const three = given("#12224f #0a9396 #a8e6cf");

	it.each(COLOR_WRITINGS)("are the same when they're pasted as $name", ({ write }) => {
		const again = given(write({ ...three, blend: "light" }));
		expect(colorsInOrder(again)).toEqual(colorsInOrder(three));
	});
});
