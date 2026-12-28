import { describe, expect, it } from "vitest";

import { CORAL_DRAWN, CORAL_STYLES, CoralSchema } from "#/doc/patterns/coral/coralSchema";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { makePattern } from "#/doc/patterns/makePattern";

import type { TPattern } from "../patternSchema";

import { coralLife, spacedOut, turnOf } from "./coralGrowth";

const BOX = { minX: 0, minY: 0, maxX: 480, maxY: 300 };

const optionsOf = (coral: object = {}, more: Partial<TPattern> = {}): TPattern => ({
	...DEFAULT_PATTERN,
	kind: "coral",
	variant: "coral",
	size: 14,
	colors: ["#0b2b26", "#f6e27a", "#7ccf7a", "#2f8fb0"],
	box: BOX,
	coral: CoralSchema.parse(coral),
	...more,
});

/** Everything drawn, without the ids that are new each time. */
const looksOf = (options: TPattern) =>
	makePattern(options).shapes.map(({ name, fill, points }) => ({
		name,
		fill,
		at: points.map(({ x, y }) => [Math.round(x * 100) / 100 + 0, Math.round(y * 100) / 100 + 0]),
	}));

const lifeWith = (more: Partial<Parameters<typeof coralLife>[0]> = {}) => {
	const round = Array.from({ length: 48 }, (_, i) => {
		const [cos, sin] = turnOf(i / 48);

		return [240 + cos * 30, 150 + sin * 30] as [number, number];
	});

	return coralLife({
		loops: [{ spots: spacedOut(round, 6, more.symmetry), owner: 0, isHole: false }],
		stones: [],
		apart: 14,
		most: 900,
		walls: BOX,
		growthAt: () => 1,
		middles: [[240, 150]],
		crowding: 0.5,
		stiffness: 0.4,
		boxiness: 0,
		twist: 0,
		currentAt: null,
		symmetry: 1,
		middle: [240, 150],
		seed: 3,
		...more,
	});
};

describe("how Coral grows", () => {
	it("is the same whichever age is asked for first", () => {
		const [ahead, back] = [lifeWith(), lifeWith()];
		ahead.at(1);
		expect(ahead.at(0.4)).toEqual(back.at(0.4));
	});

	it("grows until it has as many points as it may, and no more", () => {
		const life = lifeWith();
		const counts = [0, 0.3, 0.6, 1].map((age) => life.at(age).xs.length);
		expect(counts).toEqual([...counts].sort((a, b) => a - b));
		expect(counts[3]).toBe(900);
	});

	it("never crosses itself: no two places on it are close but neighbors", () => {
		const { xs, ys } = lifeWith().at(1);
		let least = 1e9;

		for (let i = 0; i < xs.length; i++) {
			for (let j = i + 6; j < Math.min(xs.length, i + xs.length - 6); j++) {
				least = Math.min(least, Math.hypot(xs[i] - xs[j], ys[i] - ys[j]));
			}
		}

		expect(least).toBeGreaterThan(14 * 0.25);
	});

	/** Whether a place is on one side of a line or the other. */
	const sideOf = ([ax, ay]: number[], [bx, by]: number[], [x, y]: number[]) =>
		Math.sign((bx - ax) * (y - ay) - (by - ay) * (x - ax));

	it.each(CORAL_STYLES.filter((style) => style !== "beads" && style !== "ages"))(
		"%s never lies over itself, however crowded, also along the picture's sides",
		{ timeout: 30_000 },
		(variant) => {
			for (const crowding of [0, 0.5, 1]) {
				const shapes = makePattern(optionsOf({ crowding }, { variant })).shapes.filter(({ name }) =>
					name.startsWith("Coral"),
				);
				expect(shapes.length).toBeGreaterThan(0);
				const lines = shapes.flatMap(({ points, edges }) => {
					const at = new Map(points.map(({ id, x, y }) => [id, [x, y]]));

					return edges.map(({ a, b }) => ({ a, b, from: at.get(a) ?? [], to: at.get(b) ?? [] }));
				});
				const crossed = lines.filter((one, i) =>
					lines
						.slice(i + 1)
						.some(
							(other) =>
								Math.abs(one.from[0] - other.from[0]) < 40 &&
								Math.abs(one.from[1] - other.from[1]) < 40 &&
								![other.a, other.b].some((id) => id === one.a || id === one.b) &&
								sideOf(one.from, one.to, other.from) * sideOf(one.from, one.to, other.to) < 0 &&
								sideOf(other.from, other.to, one.from) * sideOf(other.from, other.to, one.to) < 0,
						),
				);
				expect(crossed.length, `at ${crowding}`).toBe(0);
			}
		},
	);

	it("is the same all the way round when it repeats", () => {
		const { xs, ys } = lifeWith({ symmetry: 4 }).at(0.8);
		const long = xs.length / 4;
		expect(Number.isInteger(long)).toBe(true);

		for (let i = 0; i < long; i += 7) {
			expect(xs[i + long] - 240).toBeCloseTo(-(ys[i] - 150), 6);
			expect(ys[i + long] - 150).toBeCloseTo(xs[i] - 240, 6);
		}
	});
});

describe("Coral", () => {
	it.each(CORAL_STYLES)("%s closes its loop, and moves on the way", (variant) => {
		const at = (flowShift: number) => looksOf(optionsOf({}, { variant, flowShift }));
		expect(at(1)).toEqual(at(0));
		expect(at(0.37)).not.toEqual(at(0));
	});

	it.each(CORAL_DRAWN)("keeps the same shapes through its loop, drawn as %s", (drawnAs) => {
		const names = (flowShift: number) =>
			looksOf(optionsOf({ drawnAs, bristleLength: 1, ripple: 1 }, { flowShift })).map(
				({ name, at }) => [name, at.length],
			);
		expect(names(0.4)).toEqual(names(0));
	});

	it("keeps clear of a stone, also one it started round", () => {
		const stone = { id: "c1", kind: "stone", x: 0.5, y: 0.5, size: 0.3 };
		const { shapes } = makePattern(
			optionsOf({ pieces: [stone], ripple: 0, sway: 0 }, { variant: "brain" }),
		);
		const grown = shapes.find(({ name }) => name === "Coral");
		const nearest = Math.min(...(grown?.points ?? []).map((p) => Math.hypot(p.x - 240, p.y - 150)));
		expect(nearest).toBeGreaterThan(40);
		expect(Object.values(grown?.surfaces ?? {})).toContain(null);
	});

	it("starts beside what's put there by hand", () => {
		const pieces = [{ id: "c1", kind: "heart", x: 0.2, y: 0.3, size: 0.2 }];
		const count = (coral: object) =>
			looksOf(optionsOf({ ...coral, grown: 0 }, { variant: "small" })).find(
				({ name }) => name === "Coral",
			)?.at.length ?? 0;
		expect(count({ pieces })).toBeGreaterThan(count({}));
	});
});
