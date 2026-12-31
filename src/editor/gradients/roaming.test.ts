import { describe, expect, it } from "vitest";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { labOf } from "#/lib/color";

import { loopThrough } from "./loop";
import { READY_GRADIENTS, SMOOTH_GRADIENTS } from "./readyGradients";
import { createRoam } from "./roaming";

const readyOf = (id: string) => {
	const ready = READY_GRADIENTS.find((one) => one.id === id);

	if (!ready) {
		throw new Error(`no ${id}`);
	}

	return ready.gradient;
};

const goneOn = (first: TGradient, count: number, staysNear = false) => {
	const roam = createRoam(first, 5);
	roam.stayNear(staysNear);

	return Array.from({ length: count }, () => {
		while (!roam.gather()) {
			// Between frames, on the page.
		}

		return roam.next();
	});
};

const pictureOf = ({ shape, seed, colors }: TGradient) =>
	`${shape} ${seed} ${colors.map(({ color }) => color).join()}`;

/** How many degrees apart in hue the strongest colors of two are. */
const hueOf = ({ colors }: TGradient) => {
	const [strongest] = colors
		.map(({ color }) => labOf(color))
		.sort((one, other) => Math.hypot(other[1], other[2]) - Math.hypot(one[1], one[2]));

	return (Math.atan2(strongest[2], strongest[1]) * 180) / Math.PI;
};

describe("roaming", () => {
	it("goes on for hours without the same one twice, and each is another shape than the last", () => {
		const first = readyOf("low-orbit");
		const all = [first, ...goneOn(first, 400)];
		expect(new Set(all.map(pictureOf)).size).toBe(all.length);

		for (const [i, { shape }] of all.entries()) {
			expect(shape).not.toBe(all[i + 1]?.shape);
		}

		// Everything of flowing color comes, and nothing takes up the evening.
		const counts = new Map<string, number>();

		for (const { shape } of all) {
			counts.set(shape, (counts.get(shape) ?? 0) + 1);
		}

		expect(counts.size).toBeGreaterThan(24);
		expect(Math.max(...counts.values())).toBeLessThan(40);
	});

	it("only goes on to flowing color that stays whole on the way, in the size of the first", () => {
		const first = { ...readyOf("low-orbit"), width: 900, height: 1600 };

		for (const one of goneOn(first, 200)) {
			expect(one).toMatchObject({ width: 900, height: 1600, bends: [], ribbons: [], zoom: 0 });
			expect(one.others).toEqual([]);
			expect(one.effects.map(({ kind }) => kind)).not.toContain("trails");
			expect(one.moreShapes.map(({ meets }) => meets)).not.toContain("melt");
		}
	});

	it("leaves behind the colors that were kept in the first", () => {
		const first = readyOf("low-orbit");
		const colors = first.colors.map((color, i) => (i === 1 ? { ...color, isKept: true } : color));
		const kept = colors[1].color;
		const all = goneOn({ ...first, colors }, 60);
		expect(all.filter((one) => one.colors.some(({ color }) => color === kept)).length).toBeLessThan(
			9,
		);
	});

	it("stays near the colors it began with, if that's chosen", () => {
		// A teal one: what's red or violet is far from it.
		const first = readyOf("low-orbit");
		const far = (all: TGradient[]) =>
			all.filter((one) => Math.abs(((hueOf(one) - hueOf(first) + 540) % 360) - 180) > 100).length;
		expect(far(goneOn(first, 100, true))).toBeLessThan(20);
		expect(far(goneOn(first, 100))).toBeGreaterThan(30);
	});

	it("goes on through its own loop first", () => {
		const row = SMOOTH_GRADIENTS.slice(3, 6).map(({ gradient }) => gradient);
		const gone = goneOn(loopThrough(row), 4);
		expect(gone.slice(0, 2).map(pictureOf)).toEqual(row.slice(1).map(pictureOf));
	});

	it("chooses anew for one that was taken back", () => {
		const roam = createRoam(readyOf("low-orbit"), 5);
		const one = roam.next();
		roam.takeBack();
		roam.stayNear(true);
		expect(pictureOf(roam.next())).not.toBe(pictureOf(one));
	});
});
