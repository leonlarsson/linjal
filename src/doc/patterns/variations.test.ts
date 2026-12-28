import { describe, expect, it } from "vitest";

import { lightnessOf } from "#/lib/color";

import { DEFAULT_PATTERN } from "./defaults";
import { NOTHING_HELD, randomPatternFor, type THeld, thrownFrom } from "./holds";
import { PATTERN_KINDS } from "./kinds/kinds";
import type { TPatternKind } from "./kinds/kindTypes";
import { withPlacesDealt } from "./opArt/opArtLook";
import type { TPatternSettings } from "./patternSchema";
import {
	type IPictureLook,
	isNearlyBlank,
	isNearlySame,
	lookDistance,
	lookOfPixels,
} from "./pictureLook";
import { randomPattern } from "./random";
import { ownSettingsOf } from "./settings/ownSettings";
import { isRepeating, whyNoRepeat, whyNoRoundGradient } from "./shared/repeats";
import {
	NEAR_COUNT,
	pickVariations,
	type TVariationWay,
	VARIATION_COUNT,
	variationAt,
} from "./variations";

const [WIDTH, HEIGHT] = [48, 27];

/**
 * A picture standing in for a render: stripes in the settings' colors, as wide as its size and
 * count say, somewhere by its seed. Any setting changed changes it, as a render would.
 */
const lookAt = async (settings: TPatternSettings): Promise<IPictureLook> => {
	const { colors, size, count, stray, seed, kind, variant, coloring, markShape, height } = settings;
	const kindAt = PATTERN_KINDS.findIndex((one) => one.id === kind);
	const wide = 1 + (size * (3 + (kindAt % 5))) / (40 + count);
	const slant =
		(kindAt % 7) * 0.3 + (variant?.length ?? 0) * 0.13 + (markShape?.length ?? 0) * 0.07;
	const pixels = new Uint8ClampedArray(WIDTH * HEIGHT * 4);

	for (let y = 0; y < HEIGHT; y++) {
		for (let x = 0; x < WIDTH; x++) {
			const wave = Math.sin(y * 0.4 + seed) * stray * 6 + height * 3 + coloring.length;
			const stripe = Math.floor((x + y * slant + wave + (seed % 11)) / wide);
			const color = colors[((stripe % colors.length) + colors.length) % colors.length];
			const channels = [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16));
			pixels.set([...channels, 255], (y * WIDTH + x) * 4);
		}
	}

	return lookOfPixels(pixels, WIDTH, HEIGHT);
};

const sixOf = (settings: TPatternSettings, seed = 1, held: THeld = NOTHING_HELD) =>
	pickVariations(settings, { seed, held }, lookAt);

const KINDS = PATTERN_KINDS.map(({ id }) => id);
/** Those with settings of their own to vary or hold, and one of each sort of the rest. */
const SORTS = KINDS.filter(
	(id) => ownSettingsOf(id).length > 0 || ["triangles", "waves", "confetti"].includes(id),
);

describe.each(SORTS)("the six of %s", (kind: TPatternKind) => {
	const settings = randomPattern(12, kind);

	it("are six, none like the pattern or another of them, each with words of its own", async () => {
		const six = await sixOf(settings);
		expect(six).toHaveLength(VARIATION_COUNT);
		const looks = await Promise.all(
			[settings, ...six.flatMap((one) => (one ? [one.settings] : []))].map(lookAt),
		);
		expect(looks).toHaveLength(VARIATION_COUNT + 1);

		for (const [index, one] of looks.entries()) {
			for (const other of looks.slice(0, index)) {
				expect(lookDistance(one, other)).toBeGreaterThan(0.03);
			}
		}

		expect(new Set(six.map((one) => one?.change)).size).toBeGreaterThanOrEqual(5);
	});

	it("leave alone what's held", async () => {
		for (const hold of ["kind", "colors", "layout"] as const) {
			for (const one of await sixOf(settings, 2, { ...NOTHING_HELD, [hold]: true })) {
				if (!one) {
					continue;
				}

				const held = { ...NOTHING_HELD, [hold]: true };
				// Thrown over the variation with everything but the hold open, what's held comes back.
				const back = thrownFrom(settings, one.settings.seed, held, true);

				if (hold === "kind") {
					expect([one.settings.kind, one.settings.variant, one.settings.markShape]).toEqual([
						back.kind,
						back.variant,
						back.markShape,
					]);
				} else if (hold === "colors") {
					expect([one.settings.colors, one.settings.colorShares]).toEqual([
						back.colors,
						back.colorShares,
					]);

					if (one.settings.kind === settings.kind) {
						expect(one.settings.coloring).toBe(settings.coloring);
					}
				} else if (one.settings.kind === settings.kind) {
					const { size, count, stray, lineWidth, angle, heat, dither, margin } = one.settings;
					expect({ size, count, stray, lineWidth, angle, heat, dither, margin }).toEqual({
						size: settings.size,
						count: settings.count,
						stray: settings.stray,
						lineWidth: settings.lineWidth,
						angle: settings.angle,
						heat: settings.heat,
						dither: settings.dither,
						margin: settings.margin,
					});
				}
			}
		}
	});
});

describe("the six", () => {
	/** What one of the places offers under a name, over many throws. */
	const offered = (settings: TPatternSettings, place: number, change: string) =>
		Array.from({ length: 60 }, (_, seed) => variationAt(settings, { seed }, place, 0)).filter(
			(one) => one.change === change,
		);

	it("are the same six from the same seed, and others from another", async () => {
		const settings = randomPattern(12, "triangles");
		const six = await sixOf(settings, 3);
		expect(await sixOf(settings, 3)).toEqual(six);
		expect(await sixOf(settings, 4)).not.toEqual(six);
	});

	it("turn all the hues together, leaving the colors as light beside each other as they were", () => {
		const settings = randomPattern(6, "bricks");
		const turned = offered(settings, 3, "Other hues");
		expect(turned.length).toBeGreaterThan(3);

		for (const { settings: next } of turned) {
			expect(next.colors).toHaveLength(settings.colors.length);

			for (const [index, color] of next.colors.entries()) {
				expect(Math.abs(lightnessOf(color) - lightnessOf(settings.colors[index]))).toBeLessThan(
					0.02,
				);
			}
		}

		// Black and white have no hue to turn.
		expect(offered({ ...settings, colors: ["#000000", "#ffffff"] }, 3, "Other hues")).toEqual([]);
	});

	it("shine on the strongest color when they turn cells to facets, which show the first alone", () => {
		const settings = {
			...randomPattern(6, "triangles"),
			coloring: "palette" as const,
			colors: ["#0a0a14", "#ffd23f", "#f4f4f4"],
		};
		const facets = offered(settings, 4, "Facets");
		expect(facets.length).toBeGreaterThan(3);

		for (const { settings: next } of facets) {
			expect(next.colors).toEqual(["#ffd23f", "#0a0a14", "#f4f4f4"]);
		}
	});

	it("keep a picture of something in colors made for it, whichever it had", () => {
		const own = new Set(
			PATTERN_KINDS.find(({ id }) => id === "pixelLand")?.colorSets?.map(
				({ colors }) => `${colors}`,
			),
		);
		const land = { ...randomPattern(6, "pixelLand"), colors: ["#190612", "#db0608", "#f5c509"] };
		const throws = Array.from({ length: 40 }, (_, seed) => seed);
		const recolored = throws.map((seed) =>
			variationAt(land, { seed, differsIn: "colors" }, seed % VARIATION_COUNT, 0),
		);
		const fromAnother = throws
			.map((seed) => variationAt({ ...land, kind: "triangles" }, { seed, differsIn: "kind" }, 0, 0))
			.filter(({ settings }) => settings.kind === "pixelLand");

		for (const { settings } of [...recolored, ...fromAnother]) {
			expect(own).toContain(`${settings.colors}`);
		}

		// Held, they go along all the same.
		const held = { ...NOTHING_HELD, colors: true };

		for (const seed of throws) {
			expect(variationAt(land, { seed, held }, 5, 0).settings.colors).toEqual(land.colors);
		}
	});

	it("keep motifs chosen by hand in what's only arranged anew, never where the style is another", () => {
		const cloth = randomPattern(6, "sashiko");
		const motifs = [{ id: "m1", motif: "waves" as const, share: 0.5, scale: 1.5, turn: 0 }];
		const chosen = { ...cloth, sashiko: { ...cloth.sashiko, motifs } };

		for (let place = 0; place < VARIATION_COUNT; place++) {
			for (let seed = 0; seed < 30; seed++) {
				const { settings, change } = variationAt(chosen, { seed }, place, seed % 5);

				if (settings.kind === "sashiko") {
					const isAnew =
						settings.variant !== chosen.variant || ["Remixed", "Another layout"].includes(change);
					expect(settings.sashiko.motifs, change).toEqual(isAnew ? [] : motifs);
				}
			}
		}
	});

	it("go from the close ones to another kind", async () => {
		for (const seed of [4, 9, 23, 31]) {
			const settings = randomPattern(seed);
			const six = await sixOf(settings);

			for (const near of six.slice(0, NEAR_COUNT - 1)) {
				expect(near?.settings.kind).toBe(settings.kind);
			}

			expect(six.at(-1)?.settings.kind).not.toBe(settings.kind);
		}
	});

	it("begin with the same settings arranged anew, however near or far that looks", async () => {
		for (const kind of SORTS) {
			const settings = { ...randomPattern(41, kind), stray: 0.5 };
			const [first] = await sixOf(settings);
			expect(first?.change, kind).toBe("Shuffled");
			// An Op art's warps lie where its seed deals them: with the same seed, at the same places.
			const back = { ...(first?.settings ?? settings), seed: settings.seed };
			expect(withPlacesDealt(back)).toEqual(withPlacesDealt(settings));
		}
	});

	it("begin with a small step when no seed changes the pattern", async () => {
		const settings = { ...DEFAULT_PATTERN, kind: "hexagons" as const };
		const seedless = (one: TPatternSettings) => lookAt({ ...one, seed: 1 });

		for (let seed = 1; seed <= 12; seed++) {
			const [first] = await pickVariations(settings, { seed }, seedless);
			expect(first).not.toBeNull();
			expect(first?.change).not.toBe("Shuffled");
			expect(first?.settings.kind, `seed ${seed}`).toBe("hexagons");
		}
	});

	it("are all steps away for going somewhere, never the same settings only thrown again", () => {
		const settings = randomPattern(8, "triangles");
		const first = (hasNoShuffle: boolean) =>
			variationAt(settings, { seed: 1, hasNoShuffle }, 0, 0)?.change;
		expect(first(false)).toBe("Shuffled");
		expect(first(true)).not.toBe("Shuffled");
	});

	it("lead nowhere dull when going somewhere: none nearly blank, none the same to the eye", async () => {
		const settings = randomPattern(3, "flow");
		// Every flow is one dark color but for a thread, as thin lines on black are from afar.
		const dimly = async (one: TPatternSettings) => {
			const look = await lookAt(one);

			return one.kind === "flow" && one.seed % 3 > 0
				? { ...look, contrast: 0.02, blocks: look.blocks.map((value) => value * 0.02) }
				: look;
		};
		const six = await pickVariations(settings, { seed: 4, hasNoShuffle: true }, dimly);
		const looks = await Promise.all(six.flatMap((one) => (one ? [dimly(one.settings)] : [])));
		expect(looks).toHaveLength(VARIATION_COUNT);

		for (const [index, look] of looks.entries()) {
			expect(isNearlyBlank(look)).toBe(false);
			expect(looks.slice(0, index).some((other) => isNearlySame(look, other))).toBe(false);
		}
	});

	it("all differ in one thing alone when that's asked for, and none is left out", async () => {
		const settings = randomPattern(15, "ridgelines");
		const ask = (differsIn: TVariationWay) =>
			pickVariations(settings, { seed: 1, hasNoShuffle: true, differsIn }, lookAt);

		for (const one of await ask("colors")) {
			const { colors, colorShares, lineColor } = settings;
			expect(one?.settings.colors).not.toEqual(colors);
			expect({ ...one?.settings, colors, colorShares, lineColor }).toEqual(settings);
		}

		for (const one of await ask("layout")) {
			expect(one?.settings).toMatchObject({ kind: settings.kind, colors: settings.colors });
		}

		for (const one of await ask("mood")) {
			expect(one?.step).toBeDefined();
		}

		const kinds = (await ask("kind")).map((one) => one?.settings.kind);
		expect(new Set([settings.kind, ...kinds]).size).toBe(VARIATION_COUNT + 1);
	});

	it("keep the frame round the pattern", async () => {
		const framed = { ...randomPattern(8), margin: 60, marginPaint: null };

		for (const one of await sixOf(framed)) {
			expect(one?.settings.margin).toBe(60);
		}
	});

	it("with everything held, are other throws of the seed and nothing else", async () => {
		const settings = randomPattern(12, "confetti");
		const six = await sixOf(settings, 1, { kind: true, colors: true, layout: true });

		for (const one of six) {
			expect(one?.change).toBe("Shuffled");
			expect({ ...one?.settings, seed: settings.seed }).toEqual(settings);
		}
	});

	it("leave a place empty rather than show the same picture again", async () => {
		const same = await lookAt(DEFAULT_PATTERN);
		const six = await pickVariations(DEFAULT_PATTERN, { seed: 1 }, async () => same);
		expect(six).toEqual(Array.from({ length: VARIATION_COUNT }, () => null));
	});

	it("go on the way the last one taken went", () => {
		const settings = { ...DEFAULT_PATTERN, kind: "hexagons" as const, size: 90 };

		for (const isUp of [true, false]) {
			const { change, step } = variationAt(
				settings,
				{ seed: 5, last: { mood: "busy", isUp } },
				1,
				0,
			);
			expect(step).toEqual({ mood: "busy", isUp });
			expect(change).toBe(isUp ? "Busier" : "Calmer");
		}
	});

	it("tell of each as it's settled, whichever render was done first", async () => {
		const settings = randomPattern(17);
		const heard = new Map<number, unknown>();
		let calls = 0;
		const slowly = async (one: TPatternSettings) => {
			calls++;
			// Every other render is done last.
			await new Promise((resolve) => setTimeout(resolve, calls % 2 === 0 ? 0 : 5));

			return lookAt(one);
		};
		const six = await pickVariations(settings, { seed: 6 }, slowly, (place, one) =>
			heard.set(place, one),
		);
		expect(six).toEqual(await sixOf(settings, 6));
		expect([...heard.keys()].sort()).toEqual([0, 1, 2, 3, 4, 5]);
		expect(six.map((_, place) => heard.get(place))).toEqual(six);
	});
});

it("a tile that repeats has six that repeat, laid as it is", async () => {
	for (const kind of KINDS.filter((id) => whyNoRepeat({ kind: id }) === null)) {
		const settings = randomPatternFor({ repeats: true, repeatLayout: "brick" }, 12, kind);

		for (const one of await sixOf(settings)) {
			if (one) {
				expect(isRepeating(one.settings), `${kind}: ${one.change}`).toBe(true);
				expect(one.settings.repeatLayout).toBe("brick");
				expect(/Spiral/.test(one.change) && whyNoRoundGradient(one.settings)).toBeFalsy();
			}
		}
	}
});
