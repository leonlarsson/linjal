import { describe, expect, it } from "vitest";

import { isInsidePolygons } from "./bezier";
import { ICON_FAMILIES, iconOf } from "./patternIcons";
import {
	makePattern,
	patternKindOf,
	randomPattern,
	startingSettingsOf,
	type TPatternOptions,
	withPatternRemade,
} from "./patterns";
import { topologyOf } from "./topology";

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

	/** The colours anything is drawn in. */
	const colorsIn = (settings: TSettings) => {
		const paints = makePattern({ ...settings, box: BOX }).shapes.flatMap(
			({ fill, stroke, dots }) => [
				fill,
				stroke.enabled ? stroke.paint : null,
				dots.enabled ? { kind: "solid" as const, color: dots.color } : null,
			],
		);
		return [
			...new Set(
				paints.flatMap((paint) => (paint?.kind === "solid" && paint.color ? [paint.color] : [])),
			),
		];
	};

	it("turns its colors by a wipe, never through one between two of them", () => {
		const colors = ["#0b0b0b", "#ffd60a", "#f7f7f2"];
		for (const variant of STYLES) {
			const settings = settingsOf({ variant, colors, seed: 4, size: 70 });
			// The marks everything lines up with are a tint of what they lie on, so they're left out.
			settings.nuIndustrial = { ...settings.nuIndustrial, grids: [] };
			for (let step = 0; step <= 24; step++) {
				const used = colorsIn({ ...settings, colorOffset: step / 24 });
				expect(
					used.filter((color) => !colors.includes(color)),
					`${variant} at ${step}`,
				).toEqual([]);
			}
			expect(drawn({ ...settings, colorOffset: 1 }), variant).toBe(drawn(settings));
			// A third of the way round, the next color is the ground.
			const [backdrop] = makePattern({ ...settings, box: BOX, colorOffset: 1 / 3 }).shapes;
			expect(backdrop.fill, variant).toMatchObject({ color: colors[1] });
		}
	});

	it("wipes on without a jump: nothing is drawn over but what has been reached", () => {
		const reachedAt = (colorOffset: number) => {
			const { shapes, groups } = makePattern({ ...settingsOf({ colorOffset }), box: BOX });
			const next = groups.find(({ name }) => name === "Next colors");
			const edge = shapes.find(({ name, groupId }) => name === "Edge" && groupId === next?.id);
			return edge ? Math.max(...edge.points.map(({ x }) => x)) : 0;
		};
		const { length } = settingsOf().colors;
		const reached = Array.from({ length: 48 }, (_, i) => reachedAt((0.21 + i * 0.0123) / length));
		for (const [i, at] of reached.entries()) {
			const step = at - (reached[i - 1] ?? 0);
			expect(step).toBeGreaterThanOrEqual(0);
			expect(step).toBeLessThan((BOX.maxX - BOX.minX) * 0.05);
		}
	});

	it("never takes a plate for a hole in the one beside it, wherever Flow has them", () => {
		for (const variant of STYLES) {
			for (let seed = 1; seed <= 6; seed++) {
				for (const flowShift of [0, 0.013, 0.027, 0.31, 0.77]) {
					const settings = settingsOf({ variant, seed, flowShift, stray: 0.5 });
					const { shapes } = makePattern({ ...settings, box: BOX });
					const plates = shapes.filter(({ name }) => name === "Plates");
					const holes = plates.flatMap((shape) =>
						topologyOf(shape).surfaces.flatMap((one) => one.holes),
					);
					expect(holes.length, `${variant} ${seed} at ${flowShift}`).toBe(0);
				}
			}
		}
	});

	/** Every place anything has a point, as text. */
	const placesIn = (settings: TSettings) =>
		new Set(
			makePattern({ ...settings, box: BOX }).shapes.flatMap(({ points }) =>
				points.map(({ x, y }) => `${x.toFixed(3)} ${y.toFixed(3)}`),
			),
		);

	it("only adds to a sheet as it's filled up, and only hides what a large mark comes over", () => {
		for (let seed = 1; seed <= 8; seed++) {
			const settings = settingsOf({ variant: "sheet", seed, size: 60, stray: 0.6 });
			const at = (patch: Partial<TSettings["nuIndustrial"]>) =>
				placesIn({
					...settings,
					nuIndustrial: { ...settings.nuIndustrial, accentShare: 0.2, ...patch },
				});
			const [some, more] = [at({ fullness: 0.3 }), at({ fullness: 0.6 })];
			expect(
				[...some].filter((place) => !more.has(place)),
				`seed ${seed}`,
			).toEqual([]);
			const [hero] = settings.nuIndustrial.heroes;
			const bare = at({ fullness: 0.6, heroes: [] });
			const small = { ...hero, size: 0.2, hasCallouts: false };
			const beside = at({ fullness: 0.6, heroes: [{ ...small, x: 0.2 }] });
			// Whatever was right of it is still there.
			const gone = [...bare].filter(
				(place) => !beside.has(place) && Number(place.split(" ")[0]) > BOX.maxX * 0.7,
			);
			expect(gone, `seed ${seed}`).toEqual([]);
		}
	});

	it("draws all of a fan's blades where its ink and its accent would be one color", () => {
		const settings = settingsOf({ colors: ["#ffd60a", "#0b0b0b"] });
		const [hero] = settings.nuIndustrial.heroes;
		const { shapes } = makePattern({
			...settings,
			box: BOX,
			nuIndustrial: {
				...settings.nuIndustrial,
				fullness: 0,
				grids: [],
				heroes: [{ ...hero, subject: "burst", hasCallouts: false }],
			},
		});
		const surfaces = shapes
			.filter(({ name }) => name === "Marks")
			.flatMap((shape) => topologyOf(shape).surfaces);
		expect(surfaces.length).toBeGreaterThanOrEqual(36);
	});

	it("starts from the first of its own color sets, and is thrown in them oftener than not", () => {
		const sets = patternKindOf("nuIndustrial").colorSets ?? [];
		expect(settingsOf().colors).toEqual(sets[0].colors);
		const isOwn = (colors: string[]) =>
			sets.some((set) => colors.every((color) => set.colors.includes(color)));
		const thrown = Array.from({ length: 200 }, (_, seed) => randomPattern(seed, "nuIndustrial"));
		expect(thrown.filter(({ colors }) => isOwn(colors)).length).toBeGreaterThan(130);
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
