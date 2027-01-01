import { describe, expect, it } from "vitest";

import { distance, type TVec } from "#/lib/math";

import { type IName, nameFor, namesOf } from "./metroNames";
import { metroPartsOf } from "./metroParts";
import { METRO_STYLES, MetroLineSchema } from "./metroSchema";
import { metroLooks, metroOptions } from "./metroTesting";

/** Where a spot is in a name's own frame, from its middle. */
const inFrame = ({ middle, turn }: IName, [x, y]: TVec): TVec => {
	const angle = (-turn * Math.PI) / 180;
	const [dx, dy] = [x - middle[0], y - middle[1]];

	return [dx * Math.cos(angle) - dy * Math.sin(angle), dx * Math.sin(angle) + dy * Math.cos(angle)];
};

const cornersOf = ({ middle, half, turn }: IName): TVec[] =>
	[
		[-1, -1],
		[1, -1],
		[1, 1],
		[-1, 1],
	].map(([sx, sy]) => {
		const angle = (turn * Math.PI) / 180;
		const [x, y] = [half[0] * sx, half[1] * sy];

		return [
			middle[0] + x * Math.cos(angle) - y * Math.sin(angle),
			middle[1] + x * Math.sin(angle) + y * Math.cos(angle),
		];
	});

/** Spots all along a line, close together. */
const walked = (spots: TVec[]): TVec[] =>
	spots.slice(1).flatMap(([x, y], i) => {
		const [ax, ay] = spots[i];
		const many = Math.ceil(distance([ax, ay], [x, y]) / 2) + 1;

		return Array.from(
			{ length: many + 1 },
			(_, k): TVec => [ax + ((x - ax) * k) / many, ay + ((y - ay) * k) / many],
		);
	});

const isOver = (name: IName, at: TVec, by: number) => {
	const [x, y] = inFrame(name, at);

	return Math.abs(x) < name.half[0] + by && Math.abs(y) < name.half[1] + by;
};

const saidOf = (names: IName[]) => names.map(({ text, middle }) => `${text} ${middle}`);

describe("the names on a Metro", () => {
	it.each(METRO_STYLES)("cover nothing in %s", (variant) => {
		for (const seed of [1, 2, 3, 4]) {
			for (const [nameSize, nameTurn] of [
				[0.3, "level"],
				[1, "slanted"],
				[1, "level"],
				[3, "level"],
			] as const) {
				const options = metroOptions({ nameShare: 1, nameSize, nameTurn }, { variant, seed });
				const names = namesOf(options);
				const { spots, width } = metroPartsOf(options);
				const along = spots.flatMap(walked);
				expect(nameSize > 1 || names.length > 5).toBe(true);

				for (const [i, name] of names.entries()) {
					expect(along.some((at) => isOver(name, at, width / 2))).toBe(false);
					expect(
						cornersOf(name).every(([x, y]) => x >= 0 && x <= 1920 && y >= 0 && y <= 1080),
					).toBe(true);

					for (const other of names.slice(i + 1)) {
						expect(cornersOf(other).some((at) => isOver(name, at, 0))).toBe(false);
						expect(cornersOf(name).some((at) => isOver(other, at, 0))).toBe(false);
						expect(isOver(name, other.middle, 0)).toBe(false);
					}
				}
			}
		}
	});

	it("only add as there are more of them", () => {
		const some = saidOf(namesOf(metroOptions({ nameShare: 0.3 })));
		const more = saidOf(namesOf(metroOptions({ nameShare: 0.6 })));
		expect(some.length).toBeGreaterThan(0);
		expect(more.length).toBeGreaterThan(some.length);
		expect(some.every((one) => more.includes(one))).toBe(true);
		expect(namesOf(metroOptions())).toHaveLength(0);
	});

	it("are made up, without digits, and never twice on a map", () => {
		for (const seed of [1, 2, 3, 4, 5, 6]) {
			const texts = namesOf(metroOptions({ nameShare: 1, nameSize: 0.5 }, { seed })).map(
				({ text }) => text,
			);
			expect(new Set(texts).size).toBe(texts.length);
			expect(texts.every((text) => /^[A-Z][a-z]+( [A-Z][a-z]+)?$/.test(text))).toBe(true);
		}

		expect(nameFor(3, [4, 5])).toBe(nameFor(3, [4, 5]));
	});

	it("are written letter by letter, and stay put while lines swell", () => {
		const letters = metroLooks(metroOptions({ nameShare: 1 })).filter(({ character }) => character);
		expect(letters.length).toBeGreaterThan(10);
		const places = [0.2, 0.23, 0.26].map((lineWidth) =>
			saidOf(namesOf(metroOptions({ nameShare: 1, lineWidth }))),
		);
		expect(places[1]).toEqual(places[0]);
		expect(places[2]).toEqual(places[0]);
	});
});

it("leaves out and brings back the name of a hub someone placed", () => {
	const hubs = [
		{ id: "a", x: 0.3, y: 0.4, size: 1, isLabelled: true },
		{ id: "b", x: 0.7, y: 0.6, size: 1, isLabelled: true },
	];
	const namesWith = (isLabelled: boolean) =>
		namesOf(
			metroOptions({
				dealsHubs: false,
				nameShare: 1,
				hubs: [{ ...hubs[0], isLabelled }, hubs[1]],
				lines: [MetroLineSchema.parse({ id: "own", hubIds: ["a", "b"] })],
			}),
		).map(({ text }) => text);
	const named = namesWith(true);
	expect(namesWith(false)).not.toEqual(named);
	expect(namesWith(true)).toEqual(named);
});
