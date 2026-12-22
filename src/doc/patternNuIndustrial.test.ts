import { describe, expect, it } from "vitest";

import { isInsidePolygons } from "./bezier";
import { ICON_FAMILIES, iconOf } from "./patternIcons";
import {
	makePattern,
	patternKindOf,
	startingSettingsOf,
	type TPatternOptions,
	withPatternRemade,
} from "./patterns";

const BOX = { minX: 0, minY: 0, maxX: 960, maxY: 540 };
const STYLES = (patternKindOf("nuIndustrial").variants ?? []).map((one) => one.value);

type TSettings = Omit<TPatternOptions, "box">;

const settingsOf = (patch: Partial<TSettings> = {}): TSettings => ({
	...startingSettingsOf("nuIndustrial"),
	...patch,
});

/** Every shape's places, colour and how it's stroked, to a thousandth of a px. */
const drawn = (settings: TSettings) =>
	JSON.stringify(
		makePattern({ ...settings, box: BOX }).shapes.map(({ points, edges, fill, stroke }) => ({
			points: points.map(({ x, y }) => [x, y]),
			handles: edges.map(({ handleA, handleB }) => [handleA, handleB]),
			fill,
			stroke,
		})),
		(_, value) => (typeof value === "number" ? Math.round(value * 1000) / 1000 + 0 : value),
	);

describe("Nu Industrial", () => {
	it.each(STYLES)(
		"comes back to where it started after a whole turn of Flow: %s",
		{ timeout: 30_000 },
		(variant) => {
			for (const seed of [1, 5, 12]) {
				const settings = settingsOf({ variant, seed, size: 70 });
				const full = {
					...settings,
					nuIndustrial: { ...settings.nuIndustrial, fullness: 0.6, markKinds: 12 },
				};
				expect(drawn({ ...full, flowShift: 1 })).toBe(drawn(full));
				expect(drawn({ ...full, flowShift: -2 })).toBe(drawn(full));
			}
		},
	);

	it("has something that moves with Flow in every style", () => {
		for (const variant of STYLES) {
			const moves = [1, 2, 3, 4, 5, 6].some((seed) => {
				const settings = settingsOf({ variant, seed });
				return drawn({ ...settings, flowShift: 0.3 }) !== drawn(settings);
			});
			expect(moves, variant).toBe(true);
		}
	});

	it("is one pattern in the document, whatever groups are inside it", () => {
		for (const variant of STYLES) {
			const { groups, shapes } = makePattern({ ...settingsOf({ variant }), box: BOX });
			expect(groups.filter((group) => group.pattern).length, variant).toBe(1);
			expect(groups[0].pattern, variant).toBeTruthy();
			// Made again in place, it's still one, with the same shapes.
			const again = withPatternRemade({ shapes, groups }, groups[0].id, {
				...settingsOf({ variant, seed: 9 }),
				box: BOX,
			});
			expect(again.groups.length, variant).toBe(groups.length);
			expect(new Set(again.shapes.map((shape) => shape.id)).size).toBe(again.shapes.length);
		}
	});

	it("keeps a poster nearly empty", () => {
		for (let seed = 1; seed <= 20; seed++) {
			const { shapes } = makePattern({ ...settingsOf({ variant: "poster", seed }), box: BOX });
			expect(shapes.length, `seed ${seed}`).toBeLessThanOrEqual(10);
		}
	});

	it("changes only the large mark with its Take", () => {
		const settings = settingsOf({ seed: 4 });
		const [hero] = settings.nuIndustrial.heroes;
		const taken = (take: number) =>
			makePattern({
				...settings,
				nuIndustrial: {
					...settings.nuIndustrial,
					heroes: [{ ...hero, take, grooveDepth: 0, hasCallouts: false }],
				},
				box: BOX,
			}).shapes.flatMap((shape) => shape.points.map(({ x, y }) => `${x} ${y}`));
		const [first, second] = [new Set(taken(1)), taken(2)];
		const kept = second.filter((place) => first.has(place)).length;
		expect(kept / second.length).toBeGreaterThan(0.7);
		expect(kept).toBeLessThan(second.length);
	});

	it("draws icons that stay in their square, whatever they are", () => {
		expect(ICON_FAMILIES.length).toBeGreaterThan(20);
		for (let seed = 0; seed < 400; seed++) {
			for (const flow of [0, 0.3]) {
				const loops = iconOf(seed, flow);
				expect(loops.length, `icon ${seed}`).toBeGreaterThan(0);
				for (const { nodes } of loops) {
					for (const { at } of nodes) {
						expect(Math.max(...at.map(Math.abs)), `icon ${seed}`).toBeLessThanOrEqual(1.2);
					}
				}
			}
		}
	});

	it("has no icon that a quarter turn leaves as it was but a flip doesn't", () => {
		// Such a mark is a pinwheel of four, which could be read as a symbol nobody wants.
		const STEPS = 24;
		for (let seed = 0; seed < 1500; seed++) {
			const loops = iconOf(seed, 0);
			const polygons = loops.map(({ nodes }) => nodes.map(({ at }) => at));
			const cells = Array.from({ length: STEPS * STEPS }, (_, i) => {
				const at = (n: number) => ((n + 0.5) / STEPS) * 2 - 1;
				return isInsidePolygons(polygons, [at(i % STEPS), at(Math.floor(i / STEPS))]);
			});
			const apart = (other: (column: number, row: number) => number) =>
				cells.filter((isIn, i) => isIn !== cells[other(i % STEPS, Math.floor(i / STEPS))]).length;
			const turned = apart((column, row) => column * STEPS + (STEPS - 1 - row));
			const flipped = apart((column, row) => row * STEPS + (STEPS - 1 - column));
			const inside = cells.filter(Boolean).length;
			expect(turned < inside * 0.06 && flipped > inside * 0.25, `icon ${seed}`).toBe(false);
		}
	});
});
