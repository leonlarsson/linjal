import { describe, expect, it } from "vitest";

import { checkDoc } from "./check";
import { newDoc } from "./makers";
import { isKeyframable, PATTERN_MOTIONS } from "./patternMotion";
import {
	OWN_KEYS,
	ownGroupsOf,
	ownPatch,
	ownSettingsOf,
	ownValueOf,
	type TOwnSetting,
	withOwnScaled,
} from "./patternOwnSettings";
import {
	makePattern,
	patternKindOf,
	patternSettingName,
	randomPattern,
	settingsUnderAll,
	startingSettingsOf,
	type TPatternOptions,
} from "./patterns";
import { PatternSchema } from "./schema";

const KINDS = ["heatmap", "dither"] as const;
const BOX = { minX: 0, minY: 0, maxX: 480, maxY: 300 };

type TSettings = Omit<TPatternOptions, "box">;

/** What settings draw, as one text: the same for two that draw alike. */
const drawn = (settings: TSettings) =>
	JSON.stringify(makePattern({ ...settings, box: BOX }).shapes, (key, value) =>
		key === "id" || key === "groupId" || key === "a" || key === "b" ? undefined : value,
	);

/** Another value than the one it has, that its field could give it. */
const otherValue = (settings: TSettings, one: TOwnSetting) => {
	const now = ownValueOf(settings, one.path);
	if (one.type === "switch") {
		return !now;
	}
	if (one.type === "choice") {
		return one.options.find((option) => option.value !== now)?.value;
	}
	const by = one.by ?? 1;
	const middle = one.min + Math.round((one.max - one.min) / 2 / one.step) * one.step;
	return (middle === (now as number) * by ? one.max : middle) / by;
};

const variantsOf = (kind: (typeof KINDS)[number]) =>
	(patternKindOf(kind).variants ?? []).map((one) => one.value);

describe("the settings only one kind goes by", () => {
	it("are all listed, each within what a pattern can hold", () => {
		const listed = KINDS.flatMap((kind) => ownSettingsOf(kind).map((one) => one.path)).sort();
		const held = OWN_KEYS.flatMap((key) =>
			Object.keys(startingSettingsOf("heatmap")[key]).map((name) => `${key}.${name}`),
		).sort();
		expect(listed).toEqual(held);
		for (const kind of KINDS) {
			const start = startingSettingsOf(kind);
			for (const one of ownSettingsOf(kind)) {
				const ends =
					one.type === "number"
						? [one.min / (one.by ?? 1), one.max / (one.by ?? 1)]
						: one.type === "choice"
							? one.options.map((option) => option.value)
							: [true, false];
				for (const value of ends) {
					const settings = { ...start, ...ownPatch(start, one.path, value), box: BOX };
					expect(PatternSchema.safeParse(settings).success, `${one.path} ${value}`).toBe(true);
				}
				expect(isKeyframable(start, one.path), one.path).toBe(one.type === "number");
				expect(patternSettingName(start, one.path)).toBe(one.name);
			}
		}
	});

	it("each change what's drawn, or say why they don't", () => {
		for (const kind of KINDS) {
			// Something for every setting to work on.
			const start = startingSettingsOf(kind);
			const full: TSettings = {
				...start,
				heat: { ...start.heat, ground: "hexagons", speckCount: 200, pathCount: 30 },
				dither: { ...start.dither, glowStrength: 1 },
				size: 12,
			};
			const now = drawn(full);
			for (const one of ownSettingsOf(kind)) {
				expect(one.whyOff?.(full) ?? null, one.path).toBeNull();
				const changed = { ...full, ...ownPatch(full, one.path, otherValue(full, one)) };
				expect(drawn(changed) !== now, one.path).toBe(true);
			}
			// Greyed, a setting truly does nothing.
			const bare: TSettings = {
				...full,
				variant: kind === "heatmap" ? "orbits" : "",
				heat: { ...full.heat, ground: "none", speckCount: 0, pulseStrength: 0, glowStrength: 0 },
				dither: { ...full.dither, glowStrength: 0 },
			};
			const off = ownSettingsOf(kind).filter((one) => one.whyOff?.(bare));
			expect(off.length).toBeGreaterThan(0);
			for (const one of off) {
				const changed = { ...bare, ...ownPatch(bare, one.path, otherValue(bare, one)) };
				const lit = (settings: TSettings) => drawn(settings).replace(/"radius":[\d.]+/g, "");
				expect(lit(changed) === lit(bare), `${one.path} is greyed but does something`).toBe(true);
			}
		}
	});

	it("are counted under All, and none show on another kind", () => {
		expect(settingsUnderAll(startingSettingsOf("heatmap"))).toContain("Bundling");
		expect(settingsUnderAll(startingSettingsOf("waves"))).not.toContain("Bundling");
		expect(ownGroupsOf("waves")).toEqual([]);
	});

	it("scale what's measured in px, and nothing else", () => {
		const start = startingSettingsOf("heatmap");
		const half = withOwnScaled(start, 0.5);
		expect(half.heat.speckSize).toBe(start.heat.speckSize / 2);
		expect(half.heat.glowReach).toBe(start.heat.glowReach / 2);
		expect(half.heat.pathCount).toBe(start.heat.pathCount);
	});
});

describe("heat maps and dithers", () => {
	it("thrown at random open as they are, inside the box, and never too heavy", () => {
		for (const kind of KINDS) {
			for (let seed = 1; seed <= 24; seed++) {
				const settings = randomPattern(seed, kind);
				expect(randomPattern(seed, kind)).toEqual(settings);
				expect(PatternSchema.safeParse({ ...settings, box: BOX }).success).toBe(true);
				const made = makePattern({ ...settings, box: BOX });
				const points = made.shapes.flatMap((shape) => shape.points);
				expect(points.length, `${kind} ${seed}`).toBeLessThan(80_000);
				// A streak at the edge can end just past it.
				const past = points.filter(
					({ x, y }) => x < -20 || y < -20 || x > BOX.maxX + 20 || y > BOX.maxY + 20,
				);
				expect(past, `${kind} ${seed}`).toEqual([]);
				if (seed <= 4) {
					const doc = newDoc({ width: 480, height: 300, ...made });
					expect(checkDoc(JSON.parse(JSON.stringify(doc))).opens).toBe(true);
				}
			}
		}
	});

	it("draw the same wherever the pattern is", () => {
		for (const kind of KINDS) {
			const settings = { ...startingSettingsOf(kind), size: 12 };
			const at = (x: number, y: number) =>
				makePattern({
					...settings,
					box: { minX: x, minY: y, maxX: x + 480, maxY: y + 300 },
				}).shapes.map((shape) =>
					shape.points.slice(0, 400).map((p) => [Math.round(p.x - x), Math.round(p.y - y)]),
				);
			expect(at(640, 320)).toEqual(at(0, 0));
		}
	});

	it("loop: each motion that isn't greyed moves every style, and is back at a whole turn", () => {
		const motions = PATTERN_MOTIONS.filter((one) => ["drift", "flow"].includes(one.id));
		expect(motions).toHaveLength(2);
		for (const kind of KINDS) {
			for (const variant of variantsOf(kind)) {
				const settings: TSettings = { ...startingSettingsOf(kind), variant, size: 14 };
				const still = drawn(settings);
				for (const preset of motions) {
					const at = (turn: number) => drawn({ ...settings, [preset.property]: turn });
					const name = `${kind} ${variant} ${preset.id}`;
					expect(at(0.3) !== still, name).toBe(preset.whyOff(settings) === null);
					const rounded = (text: string) => text.replace(/\d+\.\d+/g, (n) => Number(n).toFixed(3));
					expect(rounded(at(1)) === rounded(still), `${name} loops`).toBe(true);
				}
			}
		}
	});

	it("put more specks where a dither is lighter, whatever its method", () => {
		const start = startingSettingsOf("dither");
		const [method] = ownSettingsOf("dither").filter((one) => one.path === "dither.method");
		if (method?.type !== "choice") {
			throw new Error("a dither has no methods");
		}
		for (const { value } of method.options) {
			const count = (brightness: number) =>
				makePattern({
					...start,
					colors: ["#000000", "#ffffff"],
					size: 8,
					dither: { ...start.dither, contrast: 0, brightness, method: value as "bayer4" },
					box: BOX,
				}).shapes.reduce((sum, shape) => sum + (shape.dots.enabled ? shape.points.length : 0), 0);
			const [none, dark, half, light, all] = [-0.5, -0.25, 0, 0.25, 0.5].map(count);
			const whole = 60 * Math.round(300 / 8);
			expect(none, value).toBe(0);
			expect(all, value).toBe(whole);
			expect(dark, value).toBeLessThan(half);
			expect(half, value).toBeLessThan(light);
			expect(Math.abs(half / whole - 0.5), value).toBeLessThan(0.13);
		}
	});
});
