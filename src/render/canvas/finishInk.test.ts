import { describe, expect, test } from "vitest";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { type IDisplayList, type IDrawGroup } from "#/doc/display/drawList";
import { coversOf } from "#/doc/finishes/finishInk";
import { FinishesSchema, type TFinish } from "#/doc/finishes/finishSchema";
import { withSettingsEdit } from "#/doc/patterns/motion/keys";
import { settingsAt } from "#/doc/patterns/motion/patternMotion";
import { randomPattern } from "#/doc/patterns/random";
import { type TDoc } from "#/doc/schema";
import { MOVING_EXAMPLES, pictureOfExample } from "#/editor/examples/patternExamples";
import { docOfPicture, GridSchema, type IPatternPicture } from "#/editor/patterns/patternLink";

import { listOfPicture } from "../pictures/pictureList";

const PAPER = "#f6ecd6";
const INK = FinishesSchema.parse([{ id: "i", kind: "ink", color: "#3563cf", paperColor: PAPER }]);
/** Shares of a loop looked at: Trellis is all grown at first, and nothing but its ground at 0.42. */
const MOMENTS = [0, 0.2, 0.42, 0.7];

const inkedWith = (picture: IPatternPicture, finishes: TFinish[]): IPatternPicture => ({
	...picture,
	settings: { ...picture.settings, finishes },
});

const plainColors = (groups: IDrawGroup[]) =>
	groups.flatMap(({ items }) =>
		items.flatMap(({ fill, stroke }) =>
			[fill?.paint, stroke?.paint].map((paint) => (paint?.kind === "solid" ? paint.color : "")),
		),
	);

/** What each color of a picture became in one ink, over the frames of a loop: one coat, or several. */
const coatsIn = (frames: { plain: IDisplayList; inked: IDisplayList }[]) => {
	const coats = new Map<string, Set<string>>();

	for (const { plain, inked } of frames) {
		const [was, is] = [plainColors(plain.groups), plainColors(inked.groups.slice(1))];
		expect(is.length).toBe(was.length);

		for (const [at, color] of was.entries()) {
			if (color) {
				coats.set(color, (coats.get(color) ?? new Set()).add(is[at]));
			}
		}
	}

	return coats;
};

const framesOf = (made: (share: number) => { plain: IDisplayList; inked: IDisplayList }) =>
	MOMENTS.map(made);

describe("one ink", () => {
	const moving = MOVING_EXAMPLES.filter(({ id }) => ["trellis", "swell"].includes(id));

	test.each(moving)("of $name is the same coat on a color all through its loop", (example) => {
		const picture = { ...pictureOfExample(example), width: 480, height: 270 };
		const motion = picture.motion;

		if (!motion) {
			throw new Error("It should move");
		}

		// As a document plays it and exports it, and as the page's workers make its frames.
		const [plain, inked] = [[], INK].map((finishes) => docOfPicture(inkedWith(picture, finishes)));
		const posed = (finishes: TFinish[], time: number) => {
			const { motion: _, ...still } = inkedWith(picture, finishes);

			return listOfPicture({ ...still, settings: settingsAt(still.settings, motion, time) });
		};
		const ways = [
			framesOf((share) => ({
				plain: buildDisplayList(plain, share * motion.duration),
				inked: buildDisplayList(inked, share * motion.duration),
			})),
			framesOf((share) => ({
				plain: posed([], share * motion.duration),
				inked: posed(INK, share * motion.duration),
			})),
		];

		for (const frames of ways) {
			const coats = [...coatsIn(frames).values()];
			expect(coats.length).toBeGreaterThan(1);
			expect(Math.max(...coats.map(({ size }) => size))).toBe(1);
		}
	});

	test("goes by how a document's shapes are at rest, whatever moves them", () => {
		const settings = randomPattern(21, "arches");
		const picture = { settings, grid: GridSchema.parse({}), width: 480, height: 270 };
		const [plain, inked] = [[], INK].map((finishes): TDoc => {
			const doc = docOfPicture(inkedWith(picture, finishes));
			const [first] = doc.shapes;
			const keys = [0, 1].map((time) => ({
				id: `k${time}`,
				time,
				value: time * 400,
				ease: "linear",
				easeCurve: [0, 0, 1, 1],
			}));
			const track = { id: "t", shapeId: first.id, property: "transform.x", keys };

			return {
				...doc,
				animation: { ...doc.animation, duration: 1, tracks: [track] as never },
			};
		});
		const coats = coatsIn(
			framesOf((share) => ({
				plain: buildDisplayList(plain, share),
				inked: buildDisplayList(inked, share),
			})),
		);
		expect(Math.max(...[...coats.values()].map(({ size }) => size))).toBe(1);
	});

	test("isn't kept with what it is at rest when a frame's settings are edited", () => {
		const picture = inkedWith(pictureOfExample(moving[0]), INK);
		const { settings, motion } = picture;

		if (!motion) {
			throw new Error("It should move");
		}

		const shown = settingsAt(settings, motion, 1);
		expect(shown.finishes).not.toEqual(INK);
		const edit = withSettingsEdit(settings, motion, shown, { ...shown, margin: 20 }, 1);
		expect(edit.settings.finishes).toEqual(INK);
	});

	test("lays its paper under what has no ground of its own", () => {
		for (const kind of ["dots", "bubbles"] as const) {
			const settings = { ...randomPattern(4, kind), finishes: INK };
			const [paper] = listOfPicture({
				settings,
				grid: GridSchema.parse({}),
				width: 480,
				height: 270,
			}).groups;
			expect(paper.items[0].fill?.paint).toMatchObject({ kind: "solid", color: PAPER });
		}
	});

	test("leaves the ground bare, and the tones that are all but it", () => {
		const ground = [
			{ color: "#202124", share: 0.4 },
			{ color: "#222327", share: 0.2 },
		];
		const drawn = [
			{ color: "#c14f2c", share: 0.2 },
			{ color: "#ffd9a0", share: 0.2 },
		];
		const coverOf = coversOf([...ground, ...drawn], 0, "auto");
		expect(ground.map(({ color }) => coverOf(color))).toEqual([0, 0]);
		expect(coverOf(drawn[0].color)).toBeGreaterThan(0.2);
		expect(coverOf(drawn[1].color)).toBe(1);
	});

	test.each([
		["dark marks on a pale ground", "#f6f2e8", "#17181c"],
		["pale marks on a dark ground", "#17181c", "#f6f2e8"],
	])("prints a few %s, and not the ground", (_, ground, mark) => {
		for (const share of [0.0005, 0.002, 0.0039, 0.0041, 0.02]) {
			const coverOf = coversOf(
				[
					{ color: ground, share: 1 - share },
					{ color: mark, share },
				],
				0,
				"auto",
			);
			expect(coverOf(ground)).toBe(0);
			expect(coverOf(mark)).toBe(1);
		}
	});

	test("prints all of what's of one color, with a mark or two in it, on nothing", () => {
		const shapes = { color: "#d98a4e", share: 0.998 };
		const coverOf = coversOf([shapes, { color: "#17181c", share: 0.002 }], 0.5, "auto");
		expect(coverOf(shapes.color)).toBe(1);
	});
});
