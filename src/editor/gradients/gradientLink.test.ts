import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
	GRADIENT_EFFECTS,
	GradientSchema,
	MOST_LETTERS,
	MOST_RIBBONS,
	type TGradient,
} from "#/doc/gradients/gradientSchema";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { seededRandom, type TVec } from "#/lib/math";

import { heldToLink } from "../patterns/heldLink";
import { DEFAULT_GRID } from "../patterns/patternLink";

import { endedAt, flowedOn, isFull, movedWhole, stirredOn, takenHold, withBend } from "./bends";
import { withEffect, withoutEffect } from "./effects";
import { GRADIENT_LINK_VERSION, gradientFromLink, gradientToLink } from "./gradientLink";
import { GRADIENT_PATTERNS } from "./gradientPatterns";
import { hasAllColors, turnedRound, withColorAt, withoutColor } from "./gradientStops";
import { anotherGradient, rearranged, recolored } from "./gradientThrows";
import { lampMovedTo, lampsOf, withAnotherLamp } from "./lamps";
import { inPlaceOf, isLoopFull, withAnother, withInHand, withoutInHand } from "./loop";
import { broughtFrom, patternSettingsOf } from "./patternOfGradient";
import { READY_GRADIENTS } from "./readyGradients";
import { drawnOn, FIRST_CLOTH, ribbonsInHand, withRibbonsInHand, written } from "./ribbons";
import { spotsInHand, withSpotsInHand } from "./spots";
import { variationsFar, variationsNear, variationsOfTwo } from "./variations";

const [{ gradient: ready }] = READY_GRADIENTS;

describe("a link that asks for more than there is", () => {
	it("opens with its numbers at the end of their range, and an id for each", () => {
		const { bends } = takenHold(ready, [0, 0], 0.5, "stir").gradient;
		const held = {
			...ready,
			size: 9,
			bends: [{ ...bends[0], x: 1e16, toX: -1e16 }, bends[0]],
			place: 3,
		};
		const opened = gradientFromLink(heldToLink(held));
		expect(opened).toMatchObject({ size: 4, place: 0, colors: ready.colors });
		expect(opened?.bends.map(({ x }) => x)).toEqual([1000, 0]);
	});

	it("opens with a text cut off where it's too long", () => {
		const { gradient } = written(ready, null, "hello", { ...FIRST_CLOTH, width: 0.2 });
		const ribbons = [{ ...gradient.ribbons[0], text: "hello ".repeat(20) }];
		const opened = gradientFromLink(heldToLink({ ...gradient, ribbons }));
		expect(opened?.ribbons[0].text).toHaveLength(MOST_LETTERS);
	});

	it("isn't opened when something else is wrong with it", () => {
		expect(gradientFromLink(heldToLink({ ...ready, shape: "teapot" }))).toBeNull();
		expect(gradientFromLink(heldToLink({ ...ready, colors: [ready.colors[0]] }))).toBeNull();
	});
});

/** Whatever hands and buttons do to a gradient, by chance. */
const DEEDS: ((gradient: TGradient, chance: () => number, place: TVec) => TGradient)[] = [
	(gradient, chance, place) => {
		if (isFull(gradient)) {
			return gradient;
		}

		const kind = (["pull", "stir", "comb", "drop"] as const)[Math.floor(chance() * 4)];
		const held = takenHold(gradient, place, 0.03 + chance() * 2.9, kind);
		const to: TVec = [chance() * 9 - 4, chance() * 9 - 4];
		const pulled =
			kind === "stir"
				? flowedOn(stirredOn(held.gradient, held.id, to), held.id, [chance() * 20, 3])
				: withBend(held.gradient, held.id, { toX: to[0], toY: to[1], growth: chance() * 9 });

		return withBend(pulled, held.id, endedAt(pulled.bends[pulled.bends.length - 1], place));
	},
	(gradient, chance, about) =>
		movedWhole(gradient, {
			about,
			by: [chance() * 12 - 6, chance() * 12 - 6],
			turn: chance() * 720 - 360,
			times: 4 ** (chance() * 4 - 2),
		}),
	(gradient, chance) => {
		const mesh: TGradient = { ...gradient, shape: "mesh" };
		const held = spotsInHand(mesh);

		return withSpotsInHand(
			mesh,
			takenHold(held, [chance() * 6 - 3, chance()], 0.4, "drop").gradient,
		);
	},
	(gradient, chance, place) => {
		const held = ribbonsInHand(gradient);
		const [first] = gradient.ribbons;

		if (first && chance() < 0.5) {
			const turned = { turn: chance() * 720, growth: chance() * 5 };

			return withRibbonsInHand(gradient, withBend(held, first.id, turned), FIRST_CLOTH);
		}

		if (isFull(held, MOST_RIBBONS)) {
			return { ...gradient, ribbons: [] };
		}

		let { gradient: made, id } = takenHold(held, place, chance(), "stir");

		for (let i = 0; i < 300; i++) {
			made = drawnOn(made, id, [Math.sin(i / 9) * 3, place[1] + Math.cos(i / (5 + 9 * place[0]))]);
		}

		return withRibbonsInHand(gradient, made, { tone: chance(), twist: chance() });
	},
	(gradient, chance) => {
		const lit = withAnotherLamp(withEffect(gradient, "lamps"))?.gradient ?? gradient;

		return lampsOf(lit).reduce((made, { id }) => {
			const far: TVec = [1.3 * Math.sqrt(1920 / 90), 0.3];

			return lampMovedTo(made, id, [chance() * 90, 9], far);
		}, lit);
	},
	(gradient, chance) => {
		const kind = GRADIENT_EFFECTS[Math.floor(chance() * GRADIENT_EFFECTS.length)];

		return chance() < 0.7 ? withEffect(gradient, kind) : withoutEffect(gradient, kind);
	},
	(gradient, chance) =>
		hasAllColors(gradient)
			? withoutColor(turnedRound(gradient), gradient.colors[2].id)
			: withColorAt(gradient, chance()).gradient,
	(gradient, chance) => {
		const seed = Math.floor(chance() * 1e6);
		const other = READY_GRADIENTS[Math.floor(chance() * READY_GRADIENTS.length)].gradient;
		const all = [
			...variationsNear(gradient, seed),
			...variationsFar(gradient, seed),
			...variationsOfTwo(gradient, other, seed),
		];

		return inPlaceOf(gradient, all[Math.floor(chance() * all.length)].gradient);
	},
	(gradient, chance) => {
		const seed = Math.floor(chance() * 1e6);

		return inPlaceOf(
			gradient,
			chance() < 0.3
				? anotherGradient(gradient, seed)
				: chance() < 0.5
					? recolored(gradient, seed)
					: rearranged(gradient, seed),
		);
	},
	(gradient, chance) => {
		const seed = Math.floor(chance() * 1e6);
		const next =
			isLoopFull(gradient) || chance() < 0.4
				? gradient
				: withAnother(gradient, anotherGradient(gradient, seed));
		const count = next.others.length + 1;

		return count > 1 && chance() < 0.3
			? withoutInHand(next)
			: withInHand(next, Math.floor(chance() * count));
	},
];

describe("whatever is done to a gradient", () => {
	it("leaves one that opens again", { timeout: 20_000 }, () => {
		const chance = seededRandom(5);

		for (let round = 0; round < 60; round++) {
			let gradient = READY_GRADIENTS[Math.floor(chance() * READY_GRADIENTS.length)].gradient;
			const done: number[] = [];

			for (let i = 0; i < 25; i++) {
				const which = Math.floor(chance() * DEEDS.length);
				done.push(which);
				gradient = DEEDS[which](gradient, chance, [chance() * 4 - 2, chance() * 3 - 1.5]);
				const { error } = GradientSchema.safeParse(gradient);
				expect(error?.issues, `after ${done}`).toBeUndefined();
			}

			// Written down, a place just below zero that's rounded to it is zero.
			const written = JSON.parse(JSON.stringify(gradient));
			expect(gradientFromLink(gradientToLink(gradient)), `after ${done}`).toEqual(written);
		}
	});

	it("leaves room for the pattern of a whole grid of them", () => {
		const ownTiles = Object.fromEntries(
			Array.from({ length: 40 }, (_, i) => [`${i}`, { ...DEFAULT_PATTERN, seed: i }]),
		);
		const { link } = broughtFrom({
			settings: DEFAULT_PATTERN,
			grid: { ...DEFAULT_GRID, ownTiles },
			width: 1200,
			height: 800,
		});
		const seen = withEffect(ready, "pattern", { pattern: link });
		expect(gradientFromLink(gradientToLink(seen))).toEqual(seen);
	});
});

describe("links to gradients", () => {
	/**
	 * A link holds only what isn't as it starts out, and the kind of a pattern by its name.
	 * When this fails, links already sent draw something else: raise `GRADIENT_LINK_VERSION`.
	 */
	it("draw what they did when they were made", () => {
		const { colors, moreShapes, ...unsaid } = GradientSchema.parse({ colors: ready.colors });
		const size = { width: 1200, height: 800 };
		const patterns = GRADIENT_PATTERNS.map(({ id }) => patternSettingsOf(id, size));
		const hashOf = (held: unknown) =>
			createHash("sha256").update(JSON.stringify(held)).digest("hex").slice(0, 12);
		expect(colors).toEqual(ready.colors);
		expect(moreShapes).toEqual([]);
		expect([GRADIENT_LINK_VERSION, hashOf(unsaid), hashOf(patterns)]).toEqual([
			1,
			"b0f9457be0f7",
			"4ad0ffeaf27e",
		]);
	});
});
