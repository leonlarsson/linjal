import { describe, expect, it } from "vitest";

import { withVariant } from "#/doc/patterns/kinds/changeKind";
import { makePattern } from "#/doc/patterns/makePattern";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { startingSettingsOf } from "#/doc/patterns/settings/simple";
import type { TShape } from "#/doc/schema/shape";
import { clamp } from "#/lib/math";

import { placedListsOf } from "../settings/itemLists";
import type { TOwnSetting } from "../settings/kinds";

import { MOST_POINTS } from "./guilloche";
import {
	BORDER_SETTINGS,
	borderListOf,
	FIELD_SETTINGS,
	fieldListOf,
	RIBBON_SETTINGS,
	ROSETTE_SETTINGS,
} from "./guillocheSettings";

const BOX = { minX: 0, minY: 0, maxX: 480, maxY: 300 };
const START = startingSettingsOf("guilloche");
const STYLES = [
	"banknote",
	"medallion",
	"certificate",
	"dial",
	"waves",
	"lace",
	"friezes",
	"corona",
];

const drawn = (settings: TPatternSettings) =>
	JSON.stringify(
		makePattern({ ...settings, box: BOX }).shapes.map(({ points, edges, fill, stroke }) => [
			points.map(({ x, y }) => [Math.round(x * 100), Math.round(y * 100)]),
			edges.map(({ handleA, width }) => [handleA, width]),
			fill,
			stroke.paint,
			stroke.width,
		]),
	);

type TStep = [x: number, y: number, toX: number, toY: number];

/** A shape's lines as short straight steps. */
const walked = ({ points, edges }: TShape): TStep[] => {
	const byId = new Map(points.map((one) => [one.id, one]));

	return edges.flatMap(({ a, b, handleA, handleB }) => {
		const [from, to] = [byId.get(a), byId.get(b)];

		if (!from || !to) {
			return [];
		}

		const at = (t: number): [number, number] => {
			const s = 1 - t;
			const through = (p: number, h: number, k: number, q: number) =>
				s * s * s * p + 3 * s * s * t * (p + h) + 3 * s * t * t * (q + k) + t * t * t * q;

			return [
				through(from.x, handleA?.[0] ?? 0, handleB?.[0] ?? 0, to.x),
				through(from.y, handleA?.[1] ?? 0, handleB?.[1] ?? 0, to.y),
			];
		};

		return Array.from({ length: 8 }, (_, i): TStep => [...at(i / 8), ...at((i + 1) / 8)]);
	});
};

/** How far a place is from the nearest of some steps. */
const farFrom = (steps: TStep[], x: number, y: number) =>
	steps.reduce((least, [ax, ay, bx, by]) => {
		const [dx, dy] = [bx - ax, by - ay];
		const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);

		return Math.min(least, Math.hypot(ax + dx * t - x, ay + dy * t - y));
	}, Number.POSITIVE_INFINITY);

/** Settings with one part more, added as the panel adds it. */
const withOneMore = (settings: TPatternSettings, list: "rosettes" | "ribbons", what?: string) => {
	const placed = placedListsOf(settings).find(({ id }) => id === list);

	return { ...settings, ...placed?.withAdded(undefined, what).patch };
};

describe("Guilloche", () => {
	it.each(STYLES)(
		"slides along its waves and is back after a turn: %s",
		{ timeout: 30_000 },
		(variant) => {
			const settings = withVariant(START, variant);
			expect(drawn({ ...settings, flowShift: 1 })).toBe(drawn(settings));
			expect(drawn({ ...settings, flowShift: 0.4 })).not.toBe(drawn(settings));
			// And comes back to it without a jump: a moment before, all of it lies on lines that are there after.
			const madeAt = (flowShift: number) =>
				makePattern({ ...settings, flowShift, box: BOX }).shapes.filter(
					({ edges }) => edges.length > 9,
				);
			const after = madeAt(0).map(walked);
			madeAt(0.99999).forEach(({ points }, i) => {
				const seen = points.filter(({ x, y }) => x > 20 && x < 460 && y > 20 && y < 280);

				for (const { x, y } of seen.filter((_, place) => place % 97 === 0)) {
					expect(farFrom(after[i], x, y), `${variant}, shape ${i}`).toBeLessThan(0.3);
				}
			});
		},
	);

	it("never draws more points than its limit allows, however fine it is asked to be", () => {
		let crowded: TPatternSettings = { ...withVariant(START, "dial"), size: 6 };

		for (let i = 0; i < 14; i++) {
			crowded = withOneMore(crowded, "rosettes", "wheel");
		}

		const box = { minX: 0, minY: 0, maxX: 1920, maxY: 1080 };
		const points = makePattern({ ...crowded, box }).shapes.reduce(
			(sum, shape) => sum + shape.points.length,
			0,
		);
		expect(points).toBeLessThan(MOST_POINTS * 1.25);
	});

	it("lays what fills the picture behind the rest, so what's added to any style shows", () => {
		for (const variant of STYLES) {
			const { fields, ribbons, borders, rosettes } = withVariant(START, variant).guilloche;
			const large = rosettes.filter(({ size, isBacked }) => size > 1.8 && isBacked);
			expect(large.filter(({ isBehind }) => !isBehind)).toEqual([]);
			expect(fields.length + ribbons.length + borders.length + rosettes.length).toBeGreaterThan(0);
		}
	});

	it("draws with every part taken away, and shows each one put back", () => {
		const { guilloche } = START;
		let settings: TPatternSettings = {
			...START,
			guilloche: { ...guilloche, fields: [], ribbons: [], rosettes: [], borders: [] },
		};
		const seen = new Set([drawn(settings)]);
		const steps = [
			(from: TPatternSettings) => fieldListOf(from).withAdded().patch,
			(from: TPatternSettings) => fieldListOf(from).withAdded().patch,
			(from: TPatternSettings) => withOneMore(from, "ribbons"),
			(from: TPatternSettings) => withOneMore(from, "ribbons"),
			(from: TPatternSettings) => withOneMore(from, "ribbons", "bend"),
			(from: TPatternSettings) => borderListOf(from).withAdded().patch,
			(from: TPatternSettings) => borderListOf(from).withAdded().patch,
			(from: TPatternSettings) => withOneMore(from, "rosettes"),
			(from: TPatternSettings) => withOneMore(from, "rosettes"),
		];

		for (const step of steps) {
			settings = { ...settings, ...step(settings) };
			seen.add(drawn(settings));
		}

		expect(seen.size).toBe(steps.length + 1);
	});

	it("draws a ribbon whose places all lie on one spot without throwing its lines off the page", () => {
		const { guilloche } = withVariant(START, "friezes");
		const [ribbon] = guilloche.ribbons;
		const points = ["p1", "p2"].map((id) => ({ id, x: 0.4, y: 0.3 }));
		const { shapes } = makePattern({
			...START,
			angle: 30,
			box: BOX,
			guilloche: { ...guilloche, ribbons: [{ ...ribbon, points }] },
		});
		const places = shapes.flatMap((shape) => shape.points.flatMap(({ x, y }) => [x, y]));
		expect(Math.max(...places.map(Math.abs))).toBeLessThan(BOX.maxX * 3);
	});

	it("puts a part where the picture was clicked, whatever the picture's shape, and its size with it", () => {
		for (const size of [
			{ width: 1920, height: 1080 },
			{ width: 1080, height: 1920 },
			{ width: 900, height: 900 },
		]) {
			for (const variant of ["banknote", "waves", "friezes"]) {
				let settings = withVariant(START, variant);
				const listOf = () => placedListsOf(settings, size)[0];
				const { patch, id } = listOf().withAdded({ x: 0.3, y: 0.7 }, "star");
				settings = { ...settings, ...patch };
				settings = { ...settings, ...listOf().withTip?.(id, size, 0.6) };
				const put = listOf().items.find((one) => one.id === id);
				expect(put?.x, variant).toBeCloseTo(0.3, 2);
				expect(put?.y, variant).toBeCloseTo(0.7, 2);
				expect(put?.tipIn?.(size), variant).toBeCloseTo(0.6, 1);
			}
		}
	});

	it("keeps what was added through another style", () => {
		const added = withOneMore(START, "rosettes", "star");
		const { rosettes } = withVariant(added, "lace").guilloche;
		expect(rosettes).toHaveLength(withVariant(START, "lace").guilloche.rosettes.length + 1);
		expect(rosettes.at(-1)).toEqual(added.guilloche.rosettes.at(-1));
	});

	describe("changes by each setting of each part", () => {
		/** At both ends and the middle, but for angles, where both ends can be the same. */
		const valuesOf = <T>(one: TOwnSetting<T>): unknown[] =>
			one.type === "choice"
				? one.options.map(({ value }) => value)
				: one.type === "switch"
					? [true, false]
					: one.type === "color"
						? ["#3366cc"]
						: (one.suffix === "°"
								? [-70, 10, 40]
								: [one.min, (one.min + one.max) / 2, one.max].map(
										(value) => Math.round(value / one.step) * one.step,
									)
							).map((value) => value / (one.by ?? 1));
		const LISTS = [
			["rosettes", ROSETTE_SETTINGS, "medallion"],
			["ribbons", RIBBON_SETTINGS, "banknote"],
			["borders", BORDER_SETTINGS, "banknote"],
			["fields", FIELD_SETTINGS, "banknote"],
		] as const;

		for (const [list, settings, variant] of LISTS) {
			const start = withVariant({ ...START, size: 10 }, variant);
			const designs = settings[0].type === "choice" ? settings[0].options : [];

			for (const { value: chosen } of designs) {
				it(`${list}: ${chosen}`, { timeout: 30_000 }, () => {
					for (const one of settings as unknown as TOwnSetting<{ design: string }>[]) {
						// The first part, a border wide enough for more lines or fewer to tell.
						const [first] = start.guilloche[list];
						const part = { ...first, design: chosen, ...(list === "borders" && { width: 0.2 }) };

						if (one.isLeftOut?.(part) || one.whyOff?.(part, start)) {
							continue;
						}

						const values = valuesOf(one).filter(
							(value) => one.type !== "choice" || !one.isOptionLeftOut?.(part, value as string),
						);
						const pictures = values.map((value) =>
							drawn({
								...start,
								guilloche: {
									...start.guilloche,
									[list]: [{ ...part, [one.path]: value }],
								},
							}),
						);
						expect(new Set(pictures).size, one.name).toBe(values.length);
					}
				});
			}
		}
	});
});
