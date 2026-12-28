import { describe, expect, it } from "vitest";

import { EngravingSchema } from "#/doc/patterns/engraving/engravingSchema";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { makePattern } from "#/doc/patterns/makePattern";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { startingSettingsOf } from "#/doc/patterns/settings/simple";
import { patternFromLink, patternToLink } from "#/editor/patterns/patternLink";
import { TAU } from "#/lib/math";

import { placedListsOf } from "../settings/itemLists";
import type { IOwnNumber, TOwnSetting } from "../settings/kinds";
import { ownPatch, ownSettingsOf } from "../settings/ownSettings";

import { tubeForm } from "./engravingForms";
import {
	cutAlong,
	type ILine,
	type IStops,
	newInk,
	PER_KNOT,
	printCut,
	type TWaver,
	widthAt,
} from "./engravingLines";
import {
	hasSky,
	newForm,
	startingCompositionOf,
	withEngravingDealt,
	withEngravingStyle,
} from "./engravingLook";
import {
	ENGRAVING_LIGHT_SETTINGS,
	FOLD_SETTINGS,
	FORM_SETTINGS,
	HATCH_SETTINGS,
} from "./engravingSettings";

const BOX = { minX: 0, minY: 0, maxX: 480, maxY: 300 };
const START: TPatternSettings = { ...startingSettingsOf("engraving"), size: 7 };
const STYLES = (patternKindOf("engraving").variants ?? []).map(({ value }) => value);
const inStyle = (variant: string) => withEngravingStyle(START, variant);

const drawn = (settings: TPatternSettings) =>
	JSON.stringify(
		makePattern({ ...settings, box: BOX }).shapes.map(({ name, points, stroke }) => [
			name,
			stroke,
			points.map(({ x, y, widthShare }) => [x, y, widthShare]),
		]),
	);

const pointsIn = (settings: TPatternSettings, box = BOX) =>
	makePattern({ ...settings, box }).shapes.flatMap(({ points }) => points);

/** How much ink there is in each square of 10 px of a pattern. */
const inkIn = (settings: TPatternSettings) => {
	const cells = new Map<string, number>();

	for (const { points, edges, stroke } of makePattern({ ...settings, box: BOX }).shapes) {
		const byId = new Map(points.map((point) => [point.id, point]));

		for (const { a: from, b: to, handleA, handleB } of edges) {
			const [a, b] = [byId.get(from), byId.get(to)];

			if (!a || !b || !handleA || !handleB) {
				continue;
			}

			const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.5) + 1;
			let [lastX, lastY] = [a.x, a.y];

			for (let i = 1; i <= steps; i++) {
				const t = i / steps;
				const u = 1 - t;
				const [p, q, r, s] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
				const x = p * a.x + q * (a.x + handleA[0]) + r * (b.x + handleB[0]) + s * b.x;
				const y = p * a.y + q * (a.y + handleA[1]) + r * (b.y + handleB[1]) + s * b.y;
				const width = ((a.widthShare ?? 1) * u + (b.widthShare ?? 1) * t) * stroke.width;
				const cell = `${Math.floor(x / 10)} ${Math.floor(y / 10)}`;
				const ink = Math.hypot(x - lastX, y - lastY) * width;
				cells.set(cell, (cells.get(cell) ?? 0) + ink);
				[lastX, lastY] = [x, y];
			}
		}
	}

	return cells;
};

describe("an engraved line", () => {
	const hatch = { spacing: 8, weight: 0.5, startsAt: 0, breaksOver: 0.01 };
	/** What's printed of a line cut through places: the knots of each stretch of it. */
	const printed = (line: ILine, stops: IStops, longest: number) => {
		const ink = newInk();
		cutAlong(line, (cut) => printCut(ink, cut, stops, { spacing: 8, longest }));

		return Array.from({ length: ink.lines }, (_, i) =>
			Array.from(ink.knots.slice(ink.ends[i - 1] ?? 0, ink.ends[i])),
		);
	};

	it("gives its ink to its neighbors as lines crowd, so nothing jumps", () => {
		const inkAt = (apart: number) => {
			let ink = 0;

			for (let line = 1; line <= 256; line++) {
				ink += widthAt(hatch, line, apart, 0.8);
			}

			return ink / (256 * apart);
		};
		let last = widthAt(hatch, 2, 8, 0.8);

		for (let apart = 8; apart > 1; apart -= 0.05) {
			// As dark all the way, however many of them are left.
			expect(inkAt(apart)).toBeGreaterThan(0.3);
			expect(inkAt(apart)).toBeLessThan(0.5);
			const width = widthAt(hatch, 2, apart, 0.8);
			expect(Math.abs(width - last)).toBeLessThan(0.5);
			last = width;
		}
	});

	it("is cut right at the edge of what's before it", () => {
		const cut = { xs: [0, 10, 20, 30], ys: [0, 0, 0, 0], widths: [2, 2, 2, 2] };
		const runs = printed(cut, { hides: (x) => x - 17 }, 100);
		expect(runs).toHaveLength(1);
		expect(runs[0][runs[0].length - PER_KNOT]).toBeCloseTo(17, 1);
	});

	it("is moved by the hand only where it shows, so a steep edge doesn't swallow it", () => {
		const cut = { xs: [0, 10, 20, 30], ys: [0, 0, 0, 0], widths: [2, 2, 2, 2] };
		const waver: TWaver = (_xs, ys, _widths, count) => {
			for (let i = 0; i < count; i++) {
				ys[i] += 1;
			}
		};
		const stops = { hides: (_: number, y: number) => Math.abs(y) - 0.5, waver };
		const [run] = printed(cut, stops, 100);
		expect([run[0], run[run.length - PER_KNOT]]).toEqual([0, 30]);
		expect(run[1]).toBe(1);
	});

	it("keeps to its course however wide it is, so none shifts under a light that moves", () => {
		const heightAt = (x: number) => 9 * Math.sin(x / 23) + 3 * Math.sin(x / 9);
		const xs = Array.from({ length: 121 }, (_, i) => i * 3);

		for (const seed of [0, 1, 2, 3]) {
			const widths = xs.map((x) => 2.5 + 1.5 * Math.sin(x / 31 + seed * 1.7));
			const cut = { xs: [...xs], ys: xs.map(heightAt), widths };
			const [run] = printed(cut, {}, 96);

			for (let k = PER_KNOT; k < run.length; k += PER_KNOT) {
				const [ax, ay, hx, hy] = run.slice(k - PER_KNOT, k);
				const [bx, by, , , gx, gy] = run.slice(k, k + PER_KNOT);

				for (const t of [0.2, 0.4, 0.6, 0.8]) {
					const u = 1 - t;
					const [p, q, r, s] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
					const x = p * ax + q * (ax + hx) + r * (bx + gx) + s * bx;
					const y = p * ay + q * (ay + hy) + r * (by + gy) + s * by;
					expect(Math.abs(y - heightAt(x))).toBeLessThan(0.4);
				}
			}
		}
	});
});

describe("Engraving", () => {
	it("starts as its first style, the same as a link that names the style alone", () => {
		expect(EngravingSchema.parse({})).toMatchObject(startingCompositionOf(STYLES[0]));
		const picture = { settings: START, width: 480, height: 300 };
		const fallback = patternFromLink(
			btoa(JSON.stringify({ v: 10, pattern: { kind: "engraving", variant: "clouds" } })),
			picture as never,
		);
		expect(fallback?.settings.engraving).toMatchObject(startingCompositionOf("clouds"));
		const kept = { ...inStyle("sea"), engraving: { ...inStyle("sea").engraving, forms: [] } };
		const back = patternFromLink(
			patternToLink({ ...(fallback as NonNullable<typeof fallback>), settings: kept }),
			picture as never,
		);
		expect(back?.settings.engraving).toEqual(kept.engraving);
	});

	it.each(STYLES)("flows, and comes back to where it was without a jump: %s", (variant) => {
		const settings = inStyle(variant);
		expect(drawn({ ...settings, flowShift: 0.4 })).not.toBe(drawn(settings));
		// Other lines may have taken the places of those there were, as on a knot turned by a lobe:
		// what's the same is how much ink there is everywhere.
		expect(drawn({ ...settings, flowShift: 1 })).toBe(drawn(settings));
		const [before, after] = [inkIn(settings), inkIn({ ...settings, flowShift: 0.9999 })];
		let [all, off] = [0, 0];

		for (const cell of new Set([...before.keys(), ...after.keys()])) {
			all += before.get(cell) ?? 0;
			off += Math.abs((before.get(cell) ?? 0) - (after.get(cell) ?? 0));
		}

		expect(off / all).toBeLessThan(0.02);
	});

	it.each(STYLES)(
		"draws within its limits, however fine or small: %s",
		(variant) => {
			const settings = inStyle(variant);
			const fine = pointsIn({ ...settings, size: 1 }, { minX: 0, minY: 0, maxX: 1920, maxY: 1080 });
			expect(fine.length).toBeLessThan(90_000);

			for (const [maxX, maxY] of [
				[16, 16],
				[900, 60],
				[60, 900],
			]) {
				for (const { x, y } of pointsIn(settings, { minX: 0, minY: 0, maxX, maxY })) {
					expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
				}
			}
		},
		30_000,
	);

	it("keeps inside its box, with things over the edge and a plate laid off its place", () => {
		const box = { minX: 100, minY: 50, maxX: 500, maxY: 290 };

		for (const variant of STYLES) {
			const { engraving, ...rest } = inStyle(variant);
			const forms = [...engraving.forms, newForm(inStyle(variant), "o9", "ball", [0, 1])];
			const hatches = engraving.hatches.map((one) => ({ ...one, shiftX: 2, shiftY: -2 }));

			for (const { x, y } of pointsIn(
				{ ...rest, engraving: { ...engraving, forms, hatches, handStrength: 1 } },
				box,
			)) {
				expect(x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY).toBe(true);
			}
		}
	});

	it("draws whatever its lists are left with", () => {
		for (const variant of STYLES) {
			for (const list of ["forms", "lights", "hatches", "folds"]) {
				const settings = inStyle(variant);
				const engraving = { ...settings.engraving, [list]: [] };
				expect(() => drawn({ ...settings, engraving })).not.toThrow();
			}
		}
	});

	describe("changes by each setting", () => {
		const isEachItsOwn = (all: TPatternSettings[]) => new Set(all.map(drawn)).size === all.length;
		const endsOf = (one: TOwnSetting<never>) => {
			const { min, max, by = 1 } = one as IOwnNumber;

			return one.type === "choice"
				? one.options.map(({ value }) => value)
				: [min / by, (min + (max - min) * 0.6) / by];
		};
		const LISTS = [
			["forms", FORM_SETTINGS],
			["lights", ENGRAVING_LIGHT_SETTINGS],
			["hatches", HATCH_SETTINGS],
			["folds", FOLD_SETTINGS],
		] as const;
		// Three inks, so which one is used shows.
		const colors = ["#f6f1e4", "#14285a", "#c2402b"];

		it.each(ownSettingsOf("engraving"))("$path", (one) => {
			const start = one.path.endsWith("horizon") ? inStyle("sea") : START;
			expect(
				isEachItsOwn(
					endsOf(one as never).map((value) => ({ ...start, ...ownPatch(start, one.path, value) })),
				),
			).toBe(true);
		});

		it.each(
			LISTS.flatMap(([list, settings]) =>
				(settings as TOwnSetting<never>[]).map((one) => ({
					list,
					one,
					name: `${list} ${one.path}`,
				})),
			),
		)("$name", ({ list, one }) => {
			const needsSky = one.path === "rayStrength";
			const start = {
				...inStyle(
					needsSky
						? "sea"
						: list === "folds"
							? "drapery"
							: ({ links: "rings", flatness: "clouds" }[one.path] ?? "shells"),
				),
				colors,
			};
			const held = start.engraving[list] as { id: string }[];
			const all = endsOf(one).map((value) => ({
				...start,
				engraving: {
					...start.engraving,
					[list]: [{ ...held[0], [one.path]: value }, ...held.slice(1)],
				},
			}));
			expect(isEachItsOwn(all)).toBe(true);
		});
	});

	it.each(STYLES)("shows one more of each thing that can be put in it: %s", (variant) => {
		const settings = inStyle(variant);

		for (const list of placedListsOf(settings)) {
			const { patch, id } = list.withAdded();
			const next = { ...settings, ...patch };
			expect(drawn(next)).not.toBe(drawn(settings));
			const [added] = placedListsOf(next)
				.flatMap(({ items }) => items)
				.filter((one) => one.id === id);
			expect(added.x).toBeGreaterThanOrEqual(0);
			expect(added.x).toBeLessThanOrEqual(1);
		}
	});

	it("cuts every line of a ring however it's turned, so none drops out as it goes round", () => {
		const hatch = { spacing: 7, weight: 0.5, startsAt: 0, breaksOver: 0.1 };
		const cutAt = (roll: number) => {
			const [c, s] = [Math.cos(roll), Math.sin(roll)];
			const ring = tubeForm(
				(share) => {
					const [x, y] = [Math.cos(TAU * share), Math.sin(TAU * share)];

					return { at: [x * 90, y * 90 * c, y * 90 * s], radius: 30, out: [x, y * c, y * s] };
				},
				{ count: 96, isClosed: true, isMirrored: true },
			);
			let lines = 0;
			ring.cut(
				hatch,
				0,
				() => 1,
				() => {
					lines++;
				},
			);

			return lines;
		};
		const turned = Array.from({ length: 40 }, (_, i) => cutAt(0.4 + i * 0.013));
		expect(new Set(turned).size).toBe(1);
	});

	it("keeps what someone placed when it's shuffled, and deals the rest", () => {
		const settings = inStyle("spheres");
		const placed = newForm(settings, "o9", "ring", [0.2, 0.3]);
		const engraving = { ...settings.engraving, forms: [...settings.engraving.forms, placed] };
		const own = { ...settings, engraving };
		expect(withEngravingDealt({ ...own, seed: 8 }).engraving.forms).toEqual(engraving.forms);
		const dealt = [1, 2, 3].map((seed) => withEngravingDealt({ ...settings, seed }));
		expect(new Set(dealt.map(({ engraving: { forms } }) => JSON.stringify(forms))).size).toBe(3);
	});

	it("draws a moment the same whatever was drawn before it", () => {
		const moments = [0, 0.3, 0.31, 0.8];
		const at = (variant: string, flowShift: number) => drawn({ ...inStyle(variant), flowShift });
		// So many pictures in turn that nothing kept of one is still there when it comes round.
		const alone = new Map<string, string>();

		for (const moment of moments) {
			for (const style of STYLES) {
				alone.set(`${style} ${moment}`, at(style, moment));
			}
		}

		for (const style of STYLES) {
			for (const moment of [0, 0.3, 0.31, 0.31, 0.8, 0, 0.8, 0.31]) {
				expect(at(style, moment) === alone.get(`${style} ${moment}`), `${style} ${moment}`).toBe(
					true,
				);
			}
		}
		// Eighty-odd pictures, which a busy computer needs longer for than a test usually has.
	}, 30_000);

	it("draws lines as wide as a stroke can be, and no wider, in the largest pictures", () => {
		const box = { minX: 0, minY: 0, maxX: 8192, maxY: 5000 };
		const { shapes } = makePattern({ ...inStyle("clouds"), size: 300, box });
		expect(Math.max(...shapes.map(({ stroke }) => stroke.width))).toBe(200);
	});

	it("has its lines once, and the same ones in other colors", () => {
		const settings = { ...inStyle("rings"), box: BOX };
		const [ground, ink, ...others] = settings.colors;
		const [plain, tinted] = [
			makePattern(settings),
			makePattern({ ...settings, colors: [ground, "#123456", ...others] }),
		].map(({ shapes }) => shapes.filter(({ edges }) => edges.length > 100));
		expect(ink).not.toBe("#123456");
		expect(plain.length).toBeGreaterThan(0);
		plain.forEach(({ points, edges }, i) => {
			expect(tinted[i].points).toBe(points);
			expect(tinted[i].edges).toBe(edges);
		});
	});

	it("has clouds, not cloth, where there's a sky", () => {
		expect(STYLES.filter(hasSky)).toEqual(["clouds", "sea"]);
	});
});
