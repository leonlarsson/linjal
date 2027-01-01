import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
	bendSteps,
	MOST_STEPS,
	rewoundShare,
	STEP_NUMBERS,
	stepsUpTo,
} from "#/doc/gradients/gradientBends";
import { GRADIENT_PALETTES } from "#/doc/gradients/gradientColors";
import { gazeAt, gazeOfTilt, looksDeep } from "#/doc/gradients/gradientGaze";
import {
	alongLoop,
	gradientBetween,
	momentAt,
	playedSecondsOf,
	sameMomentIn,
	speedsOf,
	staysOf,
	stepsAt,
	swayedAt,
	swaysOf,
	zoomedAt,
	zooms,
} from "#/doc/gradients/gradientLoop";
import { meshOf } from "#/doc/gradients/gradientOfPicture";
import { colorAt, rampPixels } from "#/doc/gradients/gradientRamp";
import {
	BEND_KINDS,
	GRADIENT_SHAPES,
	GradientSchema,
	MOST_BENDS,
	MOST_LAMPS,
	type TGradient,
} from "#/doc/gradients/gradientSchema";
import { GRADIENT_SHAPE_LIST, gradientShapeOf } from "#/doc/gradients/gradientShapes";
import { spotsOf } from "#/doc/gradients/gradientSpots";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { EXAMPLE_GRADIENT } from "#/lib/gradientGuide";
import { TAU, type TVec } from "#/lib/math";

import {
	bendNear,
	bendOf,
	endedAt,
	flowedOn,
	isFull,
	movedWhole,
	stirredOn,
	takenHold,
	withBend,
	withoutBend,
} from "./bends";
import { effectIn, withEffect, withEffectSpeed, withoutEffect } from "./effects";
import { seenThrough } from "./gradientBrought";
import { changedBetweenGradients } from "./gradientInHand";
import { GRADIENT_LINK_VERSION, gradientFromLink, gradientToLink } from "./gradientLink";
import { GRADIENT_PATTERNS } from "./gradientPatterns";
import { canLoseColor, turnedRound, widestGapIn, withColorAt, withoutColor } from "./gradientStops";
import { anotherGradient, rearranged, recolored, thrownAgain, withShape } from "./gradientThrows";
import { HERO_GRADIENTS, WALL_GRADIENTS } from "./heroes";
import { heroOf, loopOfHeroes } from "./heroGradients";
import { lampsOf, withAnotherLamp, withLamp, withoutLamp } from "./lamps";
import {
	inPlaceOf,
	loopThrough,
	rowOf,
	secondsIn,
	withAnother,
	withInHand,
	withMovedTo,
	withoutInHand,
	withSecondsAt,
	withSpeedAt,
} from "./loop";
import { broughtFrom, patternInColorsOf, patternSettingsOf } from "./patternOfGradient";
import { PICKED_THROWS } from "./pickedThrows";
import {
	nameOfGradient,
	READY_GRADIENTS,
	readyAsItCame,
	readyIn,
	SMOOTH_GRADIENTS,
} from "./readyGradients";
import { READY_LOOPS } from "./readyLoops";
import {
	drawnOn,
	FIRST_CLOTH,
	ribbonsInHand,
	withRibbon,
	withRibbonsInHand,
	written,
} from "./ribbons";
import { spotsInHand, withSpotsInHand } from "./spots";
import { VARIATION_COUNT, variationsFar, variationsNear, variationsOfTwo } from "./variations";

const curtain = heroOf("opera-curtain");
const { gradient: drape } = curtain;

describe("a gradient's link", () => {
	it("holds all of it, and leaves out what goes without saying", () => {
		for (const { gradient } of READY_GRADIENTS) {
			expect(gradientFromLink(gradientToLink(gradient))).toEqual(gradient);
		}

		const { gradient: pulled } = takenHold(drape, [0.2, -0.1], 0.6);
		expect(gradientFromLink(gradientToLink(pulled))?.bends).toEqual(pulled.bends);
		expect(atob(gradientToLink(drape).replace(/-/g, "+").replace(/_/g, "/"))).not.toContain(
			"loopSeconds",
		);
	});

	it("is nothing when it can't be read", () => {
		expect(gradientFromLink("nonsense")).toBeNull();
		expect(gradientFromLink(btoa(JSON.stringify({ v: 1 })))).toBeNull();
	});

	it("is what the guide for agents says it is", () => {
		expect(EXAMPLE_GRADIENT.v).toBe(GRADIENT_LINK_VERSION);
		expect(GradientSchema.parse(EXAMPLE_GRADIENT)).toMatchObject({ shape: "drape", folds: 0.7 });
	});
});

describe("what was placed on a gradient", () => {
	it("is found by a press near any of its way, the last one placed first", () => {
		const { gradient: one, id: first } = takenHold(drape, [-0.5, 0], 0.3);
		const { gradient: two, id: second } = takenHold(one, [0.5, 0], 0.3);
		const both = withBend(two, second, { toX: 0.5, toY: 0.6 });
		expect(bendNear(both, [-0.49, 0.02], 0.1)?.id).toBe(first);
		expect(bendNear(both, [0.53, 0.3], 0.1)?.id).toBe(second);
		expect(bendNear(both, [0, 0], 0.1)).toBeUndefined();
		const { gradient: three, id: third } = takenHold(both, [-0.5, 0], 0.3);
		expect(bendNear(three, [-0.5, 0], 0.1)?.id).toBe(third);
	});
});

describe("ready-made gradients", () => {
	it("each have an id and a name of their own, and a picture", () => {
		expect(new Set(READY_GRADIENTS.map(({ id }) => id)).size).toBe(READY_GRADIENTS.length);
		expect(new Set(READY_GRADIENTS.map(({ name }) => name)).size).toBe(READY_GRADIENTS.length);
		expect(READY_GRADIENTS.filter(({ id }) => !existsSync(`public/gradients/${id}.webp`))).toEqual(
			[],
		);
		expect(WALL_GRADIENTS.filter((id) => !existsSync(`public/gradients/wall/${id}.webp`))).toEqual(
			[],
		);
		expect(HERO_GRADIENTS.filter((id) => !existsSync(`public/gradients/hero/${id}.webp`))).toEqual(
			[],
		);
	});

	it("lead with flowing color, and so do the start page and Randomize", () => {
		const smooth = SMOOTH_GRADIENTS.map(({ id }) => id);
		expect(READY_GRADIENTS.slice(0, smooth.length).map(({ id }) => id)).toEqual(smooth);
		expect([...HERO_GRADIENTS, ...WALL_GRADIENTS].filter((id) => !smooth.includes(id))).toEqual([]);

		for (let seed = 0; seed < 200; seed++) {
			const { shape, effects } = anotherGradient(drape, seed);
			expect(gradientShapeOf(shape).isExtra, shape).toBeUndefined();
			expect(effects.map(({ kind }) => kind)).not.toContain("pattern");
		}
	});

	it("show every shape there is", () => {
		expect(GRADIENT_SHAPE_LIST.map(({ id }) => id).sort()).toEqual([...GRADIENT_SHAPES].sort());
		expect(new Set(READY_GRADIENTS.map(({ gradient }) => gradient.shape)).size).toBe(
			GRADIENT_SHAPES.length,
		);
	});

	it("of two shapes are called by both, also where others have the first of them", () => {
		const pairs = READY_GRADIENTS.filter(({ gradient }) => gradient.moreShapes.length > 0);
		expect(pairs.filter(({ name, gradient }) => nameOfGradient(gradient) !== name)).toEqual([]);
	});

	it("keep their name in any size and after they're pulled, but not in another arrangement", () => {
		const ready = curtain;
		const tall = readyIn(ready, { width: 1080, height: 1920 });
		expect(readyAsItCame(tall)?.id).toBe(ready.id);
		const { gradient: pulled } = takenHold(tall, [0, 0], 0.5);
		expect(readyAsItCame(pulled)).toBeUndefined();
		expect(nameOfGradient(pulled)).toBe(ready.name);
		expect(nameOfGradient(rearranged(tall, 123))).toBe("Drape");
	});
});

describe("throwing a gradient", () => {
	it("gives the same for the same seed, and always one that can be kept", () => {
		for (let seed = 0; seed < 200; seed++) {
			const thrown = anotherGradient(drape, seed);
			expect(anotherGradient(drape, seed)).toEqual(thrown);
			expect(thrown.shape).not.toBe(drape.shape);
			expect(GradientSchema.parse(thrown)).toEqual(thrown);
			expect(recolored(thrown, seed).colors).not.toEqual(thrown.colors);
		}
	});

	it("has arrangements picked for every shape, none of them twice", () => {
		for (const shape of GRADIENT_SHAPES) {
			const picks = PICKED_THROWS[shape];
			expect(picks.length, shape).toBeGreaterThan(9);
			expect(new Set(picks).size, shape).toBe(picks.length);
		}
	});

	it("keeps colors that go from blue straight to red off clouds and rock", () => {
		const leaping = GRADIENT_PALETTES.filter(({ id }) =>
			["signal", "primaries", "arcade"].includes(id),
		).map(({ colors }) => colors[2]);
		expect(leaping).toHaveLength(3);

		for (let seed = 0; seed < 200; seed++) {
			for (const shape of ["clouds", "strata"] as const) {
				const { colors } = thrownAgain({ ...drape, shape }, seed);
				expect(colors.some(({ color }) => leaping.includes(color))).toBe(false);
			}
		}
	});

	it("gives a soft shape colors of more than one hue", () => {
		const oneHue = GRADIENT_PALETTES.filter(({ isPlain }) => isPlain).map(
			({ colors }) => colors[2],
		);

		for (let seed = 0; seed < 600; seed++) {
			const { shape, colors } = anotherGradient(drape, seed);

			if (shape === "fade" || shape === "mesh" || shape === "bloom" || shape === "shore") {
				expect(colors.some(({ color }) => oneHue.includes(color))).toBe(false);
			}
		}
	});
});

describe("bending a gradient", () => {
	it("takes hold where it's told, until there are as many as there can be", () => {
		let gradient = drape;

		for (let i = 0; i < MOST_BENDS; i++) {
			expect(isFull(gradient)).toBe(false);
			({ gradient } = takenHold(gradient, [i / 10, 0], 0.5));
		}

		expect(isFull(gradient)).toBe(true);
		expect(new Set(gradient.bends.map(({ id }) => id)).size).toBe(MOST_BENDS);
		expect(withoutBend(gradient, gradient.bends[3].id).bends).toHaveLength(MOST_BENDS - 1);
	});

	it("goes no farther than each part of a bend can", () => {
		const { gradient, id } = takenHold(drape, [0, 0], 0.5);
		const bent = withBend(gradient, id, { reach: 99, growth: 99, turn: 9999 });
		expect(GradientSchema.parse(bent)).toEqual(bent);
	});

	it("moves, turns and sizes what was pulled along with the whole", () => {
		const { gradient, id } = takenHold(drape, [1, 0], 0.5);
		const moved = movedWhole(gradient, { about: [0, 0], turn: 90, times: 2 });
		const bend = bendOf(moved, id);
		expect(bend?.x).toBeCloseTo(0);
		expect(bend?.y).toBeCloseTo(2);
		expect(bend?.reach).toBeCloseTo(1);
		expect(moved.turn).toBeCloseTo(drape.turn + 90);
	});

	it("keeps what was pulled on its place in the picture, also where that goes no farther", () => {
		const { gradient } = takenHold({ ...drape, size: 0.25, shiftX: -8 }, [-8, 0], 0.5);
		const moved = movedWhole(gradient, { about: [2, 0], times: 16 });
		expect(moved.shiftX).toBe(-20);
		expect(moved.bends[0].x).toBe(-20);
	});
});

describe("stirring a gradient", () => {
	const stirred = (count: number) => {
		const { gradient, id } = takenHold(drape, [0, 0], 0.3, "stir");
		const ways = Array.from({ length: count }, (_, i): [number, number] => [
			Math.cos(i / 4) - 1,
			Math.sin(i / 4),
		]);

		return { id, gradient: ways.reduce((made, to) => stirredOn(made, id, to), gradient) };
	};

	it("keeps the way the hand went, and cuts it into short steps without a gap", () => {
		const { gradient, id } = stirred(20);
		const bend = bendOf(gradient, id);
		const steps = bendSteps(gradient.bends);
		const row = (i: number) => Array.from(steps.slice(i * STEP_NUMBERS, i * STEP_NUMBERS + 4));
		const count = steps.length / STEP_NUMBERS;
		expect(GradientSchema.parse(gradient)).toEqual(gradient);
		expect(row(0).slice(0, 2)).toEqual([0, 0]);
		expect(row(count - 1)[2]).toBeCloseTo(bend?.toX ?? 9);

		for (let i = 1; i < count; i++) {
			const [x, y, toX, toY] = row(i);
			expect([x, y]).toEqual(row(i - 1).slice(2));
			expect(Math.hypot(toX - x, toY - y)).toBeLessThan(0.3 * 0.3 + 1e-6);
		}
	});

	it("is drawn in only so many steps, however much it was stirred", () => {
		let { gradient } = stirred(120);

		while (!isFull(gradient)) {
			const bend = { ...gradient.bends[0], id: `s${gradient.bends.length}` };
			gradient = { ...gradient, bends: [...gradient.bends, bend] };
		}

		const dropped = takenHold(drape, [0.5, 0.5], 0.2, "drop").gradient.bends;
		const steps = bendSteps([...dropped, ...gradient.bends.slice(1)]);
		expect(steps.length / STEP_NUMBERS).toBeLessThanOrEqual(MOST_STEPS);
		// What was done first is still there.
		expect([steps[0], steps[1], steps[7]]).toEqual([0.5, 0.5, BEND_KINDS.indexOf("drop")]);
	});

	it("is taken back halfway through its loop, and done again by the end", () => {
		const steps = bendSteps(stirred(20).gradient.bends);
		expect(stepsUpTo(steps, rewoundShare(1, 0))).toBe(steps);
		expect(stepsUpTo(steps, rewoundShare(0, 0.5))).toBe(steps);
		const [x, y, toX, toY] = stepsUpTo(steps, rewoundShare(1, 0.5));
		expect([toX, toY]).toEqual([x, y]);
		const half = stepsUpTo(steps, rewoundShare(0.5, 0.5)).length / steps.length;
		expect(half).toBeGreaterThan(0.45);
		expect(half).toBeLessThan(0.6);
	});

	it("flows on where the hand let go of it at speed, and turns with its end", () => {
		const { gradient, id } = stirred(8);
		expect(flowedOn(gradient, id, [0, 0])).toBe(gradient);
		const before = bendOf(gradient, id);
		const after = bendOf(flowedOn(gradient, id, [3, 0]), id);
		expect((after?.toX ?? 0) - (before?.toX ?? 0)).toBeCloseTo(0.39);
		expect(before && endedAt(before, [before.toX, before.toY]).path).toEqual(before?.path);
	});
});

describe("dropping color into a gradient", () => {
	const dropped = [0, 1, 2].reduce(
		(made) => takenHold(made, [0.2, 0.1], 0.3, "drop").gradient,
		drape,
	);

	it("goes from the darkest and the lightest color inward", () => {
		const tones = drape.colors.map(({ at }) => at);
		expect(dropped.bends.map(({ tone }) => tone)).toEqual([tones[0], tones.at(-1), tones[1]]);
	});

	it("moves a drop whole, and takes it back by its area", () => {
		const [first] = dropped.bends;
		expect(endedAt(first, [1, 1])).toMatchObject({ x: 1, y: 1, toX: 1, toY: 1 });
		const steps = bendSteps([first]);
		expect(stepsUpTo(steps, rewoundShare(0.75, 0.5))[4]).toBeCloseTo(0.15);
	});
});

describe("a gradient's colors", () => {
	it("are there in full where they are", () => {
		const pixels = rampPixels(drape);
		const hex = (at: number) =>
			`#${[0, 1, 2].map((k) => pixels[at * 4 + k].toString(16).padStart(2, "0")).join("")}`;
		expect(hex(0)).toBe(drape.colors[0].color);
		expect(hex(255)).toBe(drape.colors[drape.colors.length - 1].color);
	});

	it("can be added without changing the picture, taken away and turned round", () => {
		const added = withColorAt(drape, 0.5);
		const [before, after] = [drape, added.gradient].map((one) => rampPixels(one));
		const farthest = Math.max(...before.map((value, i) => Math.abs(value - after[i])));
		expect(farthest).toBeLessThan(14);
		const round = turnedRound(drape);
		expect(turnedRound(round).colors.map(({ at }) => at)).toEqual(drape.colors.map(({ at }) => at));
		const two = { ...drape, colors: drape.colors.slice(0, 2) };
		expect(canLoseColor(two)).toBe(false);
		expect(withoutColor(drape, drape.colors[1].id).colors).toHaveLength(drape.colors.length - 1);
	});
});

describe("the widest gap between a gradient's colors", () => {
	it("is where the next one goes", () => {
		const [one, two, three] = READY_GRADIENTS[0].gradient.colors;
		const colors = [
			{ ...one, at: 0.9 },
			{ ...two, at: 0.1 },
			{ ...three, at: 0.3 },
		];
		expect(widestGapIn({ ...READY_GRADIENTS[0].gradient, colors })).toBeCloseTo(0.6);
	});
});

describe("a loop through several gradients", () => {
	const [first, second, third] = READY_GRADIENTS.map(({ gradient }) => gradient);
	const loop = loopThrough([first, second, third]);
	const seeds = (gradient: typeof first) => rowOf(gradient).map(({ seed }) => seed);

	it("is the same loop whichever of it is in hand", () => {
		const turned = withInHand(loop, 2);
		expect(turned.seed).toBe(third.seed);
		expect(seeds(turned)).toEqual(seeds(loop));
		expect(withInHand(turned, 0)).toEqual(loop);
		// What's a third of the way round one is where the other begins.
		expect(momentAt(loop, 2 / 3).from.seed).toBe(momentAt(turned, 0).from.seed);
	});

	it("gets one more after the one in hand, and loses the one in hand", () => {
		const more = withAnother(loop, READY_GRADIENTS[9].gradient);
		expect(seeds(more)).toEqual([
			first.seed,
			READY_GRADIENTS[9].gradient.seed,
			second.seed,
			third.seed,
		]);
		expect(more.place).toBe(1);
		expect(more.loopSeconds).toBe(36);
		const slow = { ...loop, speed: 0.5 };
		expect(rowOf(withAnother(slow, second)).map(({ speed }) => speed)).toEqual([0.5, 1, 1, 1]);
		expect(withInHand(slow, 1).speed).toBe(1);
		expect(rowOf(withSpeedAt(withInHand(slow, 1), 2, 4)).map(({ speed }) => speed)).toEqual([
			0.5, 1, 4,
		]);
		expect(inPlaceOf(slow, second).speed).toBe(0.5);
		expect(withoutInHand(more)).toEqual(loop);
		expect(seeds(withoutInHand(withInHand(loop, 0)))).toEqual([second.seed, third.seed]);
	});

	it("moves each at its own speed, and ends where it began", () => {
		const loop = { ...loopThrough([first, second, third]), speed: 4 };
		const [speeds, sways, stays] = [speedsOf(loop), swaysOf(loop), staysOf(loop)];
		const rateAt = (time: number) =>
			(swayedAt(time + 0.0001, speeds, sways, stays) - swayedAt(time, speeds, sways, stays)) /
			0.0001;
		expect(speeds).toEqual([4, 1, 1]);
		expect(playedSecondsOf(loop)).toBe(loop.loopSeconds);
		expect(rateAt(0.01) / rateAt(1 / 3)).toBeCloseTo(4, 1);
		expect(swayedAt(0, speeds, sways, stays)).toBe(0);
		expect(swayedAt(0.9999999, speeds, sways, stays)).toBeCloseTo(sways, 4);

		for (let time = 0.005; time < 1; time += 0.01) {
			const { which, by } = alongLoop(time, stays);
			const wanted = speeds[which] * (1 - by) + speeds[(which + 1) % 3] * by;
			expect(rateAt(time) / sways / 3).toBeCloseTo(wanted / 6, 2);
		}
	});

	it("has one put at another place, with its time, and the same one in hand", () => {
		const moved = withMovedTo(withSecondsAt(withInHand(loop, 1), 0, 20), 0, 2);
		expect(seeds(moved)).toEqual([second.seed, third.seed, first.seed]);
		expect([moved.seed, moved.place]).toEqual([second.seed, 0]);
		expect(secondsIn(moved)[2]).toBe(20);
		expect(seeds(withMovedTo(moved, 2, 0))).toEqual(seeds(loop));
	});

	it("has each for its own time, and the others keep theirs", () => {
		const even = loopThrough([first, second, third]);
		const each = even.loopSeconds / 3;
		const longer = withSecondsAt(withInHand(even, 1), 2, 30);
		expect(secondsIn(longer)).toEqual([each, each, 30]);
		expect(longer.loopSeconds).toBe(each * 2 + 30);
		expect(secondsIn(withSecondsAt(longer, 0, 999))[0]).toBe(240 - each - 30);
		expect(secondsIn(withSecondsAt(longer, 0, 0))[0]).toBe(1);
		expect(secondsIn(withAnother(longer, first))).toEqual([each, each, each, 30]);
		expect(withoutInHand(withInHand(longer, 2)).loopSeconds).toBe(each * 2);
		expect(withoutInHand(withoutInHand(longer)).stay).toBe(1);

		const stays = staysOf(longer);
		const shown = [0, 0, 0];

		for (let i = 0; i < 9000; i++) {
			const { which, by } = alongLoop((i + 0.5) / 9000, stays);
			shown[(which + Math.round(by)) % 3] += longer.loopSeconds / 9000;
		}

		expect(shown.map((seconds) => Math.round(seconds * 10) / 10)).toEqual([each, 30, each]);
		const speeds = [4, 1, 0.5];
		expect(swayedAt(0.9999999, speeds, 3, stays)).toBeCloseTo(3, 4);

		for (let time = 0.005; time < 1; time += 0.01) {
			const moved = sameMomentIn(time, staysOf(withInHand(even, 1)), stays);
			expect(sameMomentIn(moved, stays, [1, 1, 1])).toBeCloseTo(time, 9);
			const rate =
				(swayedAt(time + 1e-5, speeds, 3, stays) - swayedAt(time, speeds, 3, stays)) / 1e-5;
			const { which, by } = alongLoop(time, stays);
			const all = speeds.reduce((sum, speed, i) => sum + speed * stays[i], 0);
			const wanted = speeds[which] * (1 - by) + speeds[(which + 1) % 3] * by;
			expect(rate).toBeCloseTo((wanted * 3 * (stays[0] + stays[1] + stays[2])) / all, 1);
		}
	});

	it("keeps its others when the one in hand is thrown anew, and in a link", () => {
		const thrown = inPlaceOf(loop, anotherGradient(loop, 4));
		expect(seeds(thrown).slice(1)).toEqual(seeds(loop).slice(1));
		expect(gradientFromLink(gradientToLink(thrown))).toEqual(thrown);
	});

	it("takes back what was done to one as it does what was done to the next", () => {
		const bent = READY_GRADIENTS.filter(({ gradient }) => gradient.bends.length > 0);
		const both = loopThrough([bent[0].gradient, bent[1].gradient]);
		const stepsIn = (time: number) => stepsAt(both, time, momentAt(both, time)).length;
		expect(stepsIn(0)).toBe(bendSteps(bent[0].gradient.bends).length);
		expect(stepsIn(0.5)).toBe(bendSteps(bent[1].gradient.bends).length);
		const { by, to } = momentAt(both, 0.25);
		expect(by).toBeCloseTo(0.5);
		expect(to?.seed).toBe(bent[1].gradient.seed);
	});

	it("keeps what was done to the start page's own as it goes on to the next", () => {
		const [id] = HERO_GRADIENTS;
		const taken = takenHold(heroOf(id).gradient, [0, 0], 0.4, "stir");
		const pulled = withBend(taken.gradient, taken.id, { toX: 0.5, toY: 0.3 });
		const loopOn = loopOfHeroes(pulled, id);
		const steps = bendSteps(pulled.bends);
		expect(steps.length).toBeGreaterThan(0);

		for (const time of [0, 0.125, 0.25, 0.6]) {
			expect(stepsAt(loopOn, time, momentAt(loopOn, time))).toEqual(steps);
		}
	});

	it("is ready-made with every gradient it names", () => {
		for (const { through, gradient } of READY_LOOPS) {
			expect(rowOf(gradient)).toHaveLength(through.length);
		}

		const ids = [...READY_GRADIENTS, ...READY_LOOPS].map(({ id }) => id);
		expect(new Set(ids).size).toBe(ids.length);
	});
});

describe("a gradient through a pattern", () => {
	const honeycomb = withEffect(drape, "pattern", { pattern: "hexagons" });

	it("offers patterns by the names they have in Patterns", () => {
		for (const { id, name } of GRADIENT_PATTERNS) {
			expect(patternKindOf(id).name).toBe(name);
			expect(patternSettingsOf(id, drape)?.kind).toBe(id);
		}
	});

	it("goes to Patterns in its colors and comes back in them, as large as it was", () => {
		const picture = patternInColorsOf(honeycomb);
		expect(picture.settings.kind).toBe("hexagons");
		expect(picture.settings.colors[0]).toBe(drape.colors[0].color);
		const back = seenThrough(drape, broughtFrom(picture));
		const effect = effectIn(back, "pattern");
		expect(patternSettingsOf(effect?.pattern ?? "", back)).toEqual(picture.settings);
		expect(back).toMatchObject({ width: picture.width, height: picture.height });
		expect(gradientFromLink(gradientToLink(back))).toEqual(back);
		const again = patternInColorsOf(back);
		expect([again.width, again.height]).toEqual([picture.width, picture.height]);
	});

	it("lets one pattern go before another comes, on the way round a loop", () => {
		const other = withEffect(drape, "pattern", { pattern: "arches" });
		const seen = [0.25, 0.5, 0.75].map((by) =>
			effectIn(gradientBetween(honeycomb, other, by), "pattern"),
		);
		expect(seen.map((effect) => effect?.pattern)).toEqual(["hexagons", "arches", "arches"]);
		expect(seen[1]?.amount).toBe(0);
		expect(withoutEffect(honeycomb, "pattern")).toEqual(drape);
	});
});

describe("the colors of a mesh", () => {
	const mesh: TGradient = { ...withShape(drape, "mesh"), size: 1.5, turn: 30, shiftX: 0.4 };

	it("are laid out by the seed until a hand moves one, wherever the picture was moved to", () => {
		expect(mesh.spots).toEqual([]);
		const held = spotsInHand(mesh);
		const [first] = held.bends;
		const moved = withSpotsInHand(mesh, withBend(held, first.id, endedAt(first, [0.2, 0.1])));
		expect(GradientSchema.parse(moved)).toEqual(moved);
		expect(spotsInHand(moved).bends[0].x).toBeCloseTo(0.2, 2);
		expect(spotsInHand(moved).bends[0].y).toBeCloseTo(0.1, 2);
		expect(moved.spots.slice(1).map(({ tone }) => tone)).toEqual(
			spotsOf(mesh)
				.slice(1)
				.map(({ tone }) => tone),
		);
	});

	it("go along when all of it is moved, and its bends too", () => {
		const { gradient: pulled } = takenHold(mesh, [1, 0], 0.5);
		const by = { about: [0, 0] as TVec, by: [0.3, 0.2] as TVec, turn: 40, times: 1.2 };
		const moved = withSpotsInHand(pulled, movedWhole(spotsInHand(pulled), by));
		expect(moved.bends[0].toX).toBeCloseTo(movedWhole(pulled, by).bends[0].toX, 2);
		expect(moved.bends[0].toY).toBeCloseTo(movedWhole(pulled, by).bends[0].toY, 2);

		for (const [i, { x, y }] of moved.spots.entries()) {
			expect(x).toBeCloseTo(spotsOf(mesh)[i].x, 1);
			expect(y).toBeCloseTo(spotsOf(mesh)[i].y, 1);
		}
	});

	it("are where they are in a picture", () => {
		const [width, height] = [32, 32];
		// Blue on the left, orange on the right.
		const data = Uint8ClampedArray.from(
			Array.from({ length: width * height }, (_, i) =>
				i % width < width / 2 ? [20, 40, 200, 255] : [250, 150, 40, 255],
			).flat(),
		);
		const made = meshOf({ data, width, height }, drape);
		const colorOf = ({ tone }: { tone: number }) => colorAt({ ...drape, ...made }, tone);
		expect(made?.colors).toHaveLength(2);
		expect(new Set(made?.spots.filter(({ x }) => x < 0).map(colorOf))).toEqual(
			new Set(["#1428c8"]),
		);
		expect(new Set(made?.spots.filter(({ x }) => x > 0).map(colorOf))).toEqual(
			new Set(["#fa9628"]),
		);
		expect(meshOf({ data: data.map(() => 255), width, height }, drape)).toBeNull();
	});
});

describe("variations of a gradient", () => {
	const [one, other] = ["dahlia", "low-orbit"].map((id) => {
		const ready = READY_GRADIENTS.find((each) => each.id === id);

		return (ready ?? READY_GRADIENTS[0]).gradient;
	});

	it("are the same for a seed, can all be kept, and none is the one in hand", () => {
		for (const vary of [
			variationsNear,
			variationsFar,
			(gradient: TGradient, seed: number) => variationsOfTwo(gradient, other, seed),
		]) {
			for (let seed = 0; seed < 20; seed++) {
				const all = vary(one, seed);
				expect(all).toHaveLength(VARIATION_COUNT);
				expect(vary(one, seed)).toEqual(all);

				for (const { gradient } of all) {
					expect(GradientSchema.parse(gradient)).toEqual(gradient);
					expect(gradient).not.toEqual(one);
				}
			}
		}
	});

	it("keep the shape or the colors, and between two are the shape of one in the colors of the other", () => {
		expect(variationsNear(one, 1).every(({ gradient }) => gradient.shape === one.shape)).toBe(true);
		expect(
			variationsFar(one, 1).every(
				({ gradient }) => (gradient.shape === one.shape) !== (gradient.colors === one.colors),
			),
		).toBe(true);
		const [first, second] = variationsOfTwo(one, other, 1);
		expect(first.gradient).toMatchObject({ shape: one.shape, colors: other.colors });
		expect(second.gradient).toMatchObject({ shape: other.shape, colors: one.colors });
	});
});

describe("a gradient with depth", () => {
	it("is looked at from straight on where its loop begins and ends", () => {
		for (const time of [0, 0.5, 1]) {
			expect(gazeAt(time)[0]).toBeCloseTo(0);
			expect(gazeAt(time)[1]).toBeCloseTo(0);
		}

		expect(gazeAt(0.25)[0]).toBeGreaterThan(0.5);
		expect(gazeAt(0.75)[0]).toBeLessThan(-0.5);
	});

	it("is looked at from the side that's nearest on a tilted phone, whichever way up it is", () => {
		// Its right side away: from the left.
		expect(gazeOfTilt(25, 0, 0)[0]).toBe(-1);
		// Its top toward whoever holds it: from above.
		expect(gazeOfTilt(0, 50, 0)[1]).toBe(1);
		// Turned a quarter to the left, its right side is up.
		expect(gazeOfTilt(25, 0, 90)[1]).toBe(-1);
		expect(gazeOfTilt(25, 0, 270)[1]).toBe(1);
	});

	it("has it in any of its loop", () => {
		const [flat, deep] = [READY_GRADIENTS[0].gradient, READY_GRADIENTS[1].gradient].map(
			(gradient, i) =>
				i === 0 ? withoutEffect(gradient, "depth") : withEffect(gradient, "depth", { amount: 0.4 }),
		);
		expect(looksDeep(flat)).toBe(false);
		expect(looksDeep(loopThrough([flat, deep]))).toBe(true);
		expect(looksDeep(withEffect(deep, "depth", { amount: 0 }))).toBe(false);
	});
});

describe("a gradient's lamps", () => {
	const lit = withEffect(READY_GRADIENTS[0].gradient, "lamps");

	it("are one at first and four at most, each in a color of its own", () => {
		let all = lit;

		for (let more = withAnotherLamp(all); more; more = withAnotherLamp(all)) {
			all = more.gradient;
		}

		expect(lampsOf(lit)).toHaveLength(1);
		expect(new Set(lampsOf(all).map(({ color }) => color)).size).toBe(MOST_LAMPS);
		expect(GradientSchema.parse(all)).toEqual(all);
	});

	it("go out on the way to one of a loop that has none, and travel to where the next has them", () => {
		const [lamp] = lampsOf(lit);
		const moved = withLamp(lit, lamp.id, { x: lamp.x + 1 });
		const [halfOut] = lampsOf(gradientBetween(lit, withoutEffect(lit, "lamps"), 0.5));
		const [halfThere] = lampsOf(gradientBetween(lit, moved, 0.5));
		expect(halfOut).toEqual({ ...lamp, brightness: lamp.brightness / 2 });
		expect(halfThere.x).toBeCloseTo(lamp.x + 0.5);
	});
});

describe("a gradient that zooms", () => {
	it("ends with the inner one as large as the first began, both ways", () => {
		expect(zoomedAt(1.4, 0.5, 0)).toMatchObject({ outer: 1.4, opened: 0 });
		expect(zoomedAt(1.4, 0.5, 1).inner).toBeCloseTo(1.4);
		expect(zoomedAt(1.4, -0.5, 0).inner).toBeCloseTo(1.4);
		expect(zoomedAt(1.4, -0.5, 1)).toMatchObject({ outer: 1.4, opened: 0 });
	});

	it("doesn't in a loop of several", () => {
		const zooming = { ...READY_GRADIENTS[0].gradient, zoom: 0.5 };
		expect(zooms(zooming)).toBe(true);
		expect(zooms(loopThrough([zooming, zooming]))).toBe(false);
	});
});

describe("a step to undo", () => {
	const gradient = READY_GRADIENTS[0].gradient;

	it("is told by which color, bend or lamp it was, and what was done to it", () => {
		const lit = withAnotherLamp(withEffect(gradient, "lamps"))?.gradient ?? gradient;
		const [first] = lampsOf(lit);
		const moved = withLamp(lit, first.id, { x: 0.1 });
		const nudge = changedBetweenGradients(lit, moved);
		const removal = changedBetweenGradients(moved, withoutLamp(moved, first.id));
		expect(nudge).toEqual([`lamps.${first.id}`]);
		expect(removal.some((name) => nudge.includes(name))).toBe(false);

		const more = withColorAt(gradient, 0.5).gradient;
		expect(changedBetweenGradients(gradient, more)).toHaveLength(1);
		expect(changedBetweenGradients(more, more)).toEqual([]);
	});
});

describe("a ribbon drawn by hand", () => {
	const plain = drape;
	/** One drawn along a curve, as a hand does that. */
	const drawnAlong = (curve: (by: number) => TVec, count = 200) => {
		const { gradient, id } = takenHold(ribbonsInHand(plain), curve(0), 0.1, "stir");
		const made = Array.from({ length: count }).reduce<TGradient>(
			(so, _, i) => drawnOn(so, id, curve((i + 1) / count)),
			gradient,
		);

		return withRibbonsInHand(plain, made, { tone: 0.3, twist: 0.8 });
	};
	const round = (by: number): TVec => [Math.cos(by * TAU), Math.sin(by * TAU)];

	it("is joined where its end comes back to its beginning, and not otherwise", () => {
		const [ring] = drawnAlong(round).ribbons;
		expect(ring).toMatchObject({ isClosed: true, width: 0.1, tone: 0.3, twist: 0.8 });
		expect(drawnAlong((by) => round(by * 0.8)).ribbons[0].isClosed).toBe(false);
	});

	it("comes with what's typed, and the whole word is one step", () => {
		const first = written(plain, null, "h", { ...FIRST_CLOTH, width: 0.2 });
		const next = written(first.gradient, first.id, "he", { ...FIRST_CLOTH, width: 0.2 });
		expect(next.gradient.ribbons).toMatchObject([{ id: first.id, text: "he", width: 0.2 }]);
		expect(gradientFromLink(gradientToLink(next.gradient))).toEqual(next.gradient);
		const wider = withRibbon(next.gradient, first.id, { width: 0.3 });
		const steps = [plain, first.gradient, next.gradient, wider];
		const [came, went, set] = steps
			.slice(1)
			.map((step, i) => changedBetweenGradients(steps[i], step));
		expect(came.some((name) => went.includes(name))).toBe(true);
		// Set from the keyboard right after, how wide it is is a step of its own.
		expect(set.some((name) => [...came, ...went].includes(name))).toBe(false);
	});

	it("goes on however long it gets", () => {
		const [long] = drawnAlong((by) => [Math.cos(by * 200), by * 9], 3000).ribbons;
		expect(long.path[0][1]).toBe(0);
		expect(long.path[long.path.length - 1][1]).toBe(9);
	});

	it("is seen where it was drawn on a picture that's bent, and stays there when another is drawn", () => {
		const pulled = takenHold(plain, [0.2, 0.1], 0.6, "pull");
		const bent = withBend(pulled.gradient, pulled.id, {
			toX: 0.7,
			toY: 0.4,
			turn: 120,
			growth: 1.6,
		});
		const way: TVec[] = Array.from({ length: 30 }, (_, i) => [i / 15 - 1, Math.sin(i / 4) / 2]);
		const drawnOver = (gradient: TGradient) => {
			const { gradient: begun, id } = takenHold(ribbonsInHand(gradient), way[0], 0.1, "stir");
			const made = way.slice(1).reduce((so, place) => drawnOn(so, id, place), begun);

			return withRibbonsInHand(gradient, made, FIRST_CLOTH);
		};
		const one = drawnOver(bent);
		const [seen] = ribbonsInHand(one).bends;

		for (const [i, [x, y]] of seen.path.entries()) {
			expect(Math.hypot(x - way[i + 1][0], y - way[i + 1][1])).toBeLessThan(0.004);
		}

		expect(one.ribbons[0].path).not.toEqual(way);
		expect(drawnOver(one).ribbons[0]).toEqual(one.ribbons[0]);
	});

	it("goes along when all of it is moved, in hand or not", () => {
		const drawn = drawnAlong(round);
		const move = { about: [0, 0] as TVec, by: [0.5, 0] as TVec, turn: 90, times: 2 };
		const moved = movedWhole(drawn, move);
		const inHand = withRibbonsInHand(drawn, movedWhole(ribbonsInHand(drawn), move), FIRST_CLOTH);
		expect(moved.ribbons[0].path[0]).toEqual([0.5, 2]);
		expect(moved.ribbons[0].width).toBe(0.2);
		expect(inHand).toEqual(moved);
		// Letters grow with the whole, so how wide they are for their size stays.
		const words = written(plain, null, "hello", { ...FIRST_CLOTH, width: 0.05 }).gradient;
		const held = movedWhole(ribbonsInHand(words), { about: [0, 0], times: 0.5 });
		expect(withRibbonsInHand(words, held, FIRST_CLOTH).ribbons[0].width).toBe(0.05);
	});
});

it("an effect goes at one speed all round a loop, and changing it changes all of them", () => {
	const rainy = (speed: number) => withEffect(READY_GRADIENTS[0].gradient, "puddle", { speed });
	const { others: _others, ...other } = rainy(2);
	const loop: TGradient = { ...rainy(1), others: [{ ...other, id: "o1" }] };
	const speedsIn = (one: TGradient) =>
		[0, 0.25, 0.5, 0.75].map((time) => momentAt(one, time).from.effects.at(-1)?.speed);
	expect(new Set(speedsIn(loop))).toEqual(new Set([1]));
	expect(new Set(speedsIn(withEffectSpeed(loop, "puddle", 3)))).toEqual(new Set([3]));
});
