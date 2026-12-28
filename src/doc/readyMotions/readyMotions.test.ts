import { describe, expect, it } from "vitest";

import { buildDisplayList } from "../display/buildDisplayList";
import { tidyGroups } from "../groups";
import { ellipseShape, makeGroup, newDoc, polylineShape, rectShape } from "../makers";
import type { TDoc } from "../schema";
import { ReadyMotionSchema } from "../schema/animation";
import { FollowSchema, TextSchema, type TShape } from "../schema/shape";
import { displayListToSvg } from "../svg/svg";

import { withWordsInStep } from "./keepUp";
import { frontAcross } from "./paints";

import {
	isChangedByHand,
	READY_MOTIONS,
	readyMotionsOf,
	whyMotionIsOff,
	withoutReadyMotions,
	withReadyMotions,
} from ".";

const paint = (color: string) => ({ kind: "solid" as const, color });
const NO_LINE = { ...rectShape(0, 0, 1, 1).stroke, enabled: false };
const box = (x: number, y: number, width: number, height: number, color: string): TShape => ({
	...rectShape(x, y, width, height),
	fill: paint(color),
	stroke: NO_LINE,
});
const disc = (x: number, y: number, radius: number, color: string): TShape => ({
	...ellipseShape(x, y, radius, radius),
	fill: paint(color),
	stroke: NO_LINE,
});
const drawing = (shapes: TShape[], groups: TDoc["groups"] = []) =>
	newDoc({ width: 400, height: 300, shapes, groups });

const flower: TShape = {
	...ellipseShape(120, 90, 20, 45),
	fill: paint("#2a9d8f"),
	stroke: NO_LINE,
	origin: [120, 150],
	symmetry: { kind: "radial", copyCount: 6, isMirrored: false },
};
const orbit = ellipseShape(300, 150, 70, 60);
const bee: TShape = {
	...disc(300, 150, 8, "#ffd166"),
	follow: FollowSchema.parse({ lineId: orbit.id }),
};
const word = makeGroup("Word");
const house = makeGroup("House");
const DRAWINGS: Record<string, TDoc> = {
	"a word": drawing(
		[40, 100, 160, 220, 280].map((x, i) => ({
			...box(x, 120, 46, 40 + (i % 2) * 20, "#ffffff"),
			groupId: word.id,
		})),
		[word],
	),
	"a badge": drawing([
		disc(200, 150, 130, "#164034"),
		...Array.from({ length: 8 }, (_, i) =>
			disc(200 + 105 * Math.cos(i * 0.785), 150 + 105 * Math.sin(i * 0.785), 9, "#f4e4b0"),
		),
		disc(200, 150, 60, "#0b241d"),
	]),
	"an icon": drawing([
		polylineShape(
			[
				[100, 100],
				[250, 100],
				[250, 200],
				[100, 200],
			],
			true,
		),
		polylineShape(
			[
				[80, 240],
				[280, 240],
			],
			false,
		),
	]),
	"a scene": drawing(
		[
			{
				...box(20, 20, 360, 260, "#ffcc99"),
				fill: {
					kind: "linear",
					stops: [
						{ offset: 0, color: "#ffd9a0" },
						{ offset: 1, color: "#ff9d80" },
					],
					gradientAngle: 90,
					span: "shape",
				},
			},
			{ ...box(100, 160, 80, 70, "#ffffff"), groupId: house.id },
			{ ...box(95, 140, 90, 25, "#aa3322"), groupId: house.id },
			{
				...box(230, 200, 40, 40, "#225533"),
				transform: { ...rectShape(0, 0, 1, 1).transform, rotation: 20 },
			},
		],
		[house],
	),
	"what repeats and what rides": drawing([flower, orbit, bee]),
	"one shape": drawing([disc(200, 150, 90, "#7a5cff")]),
};

const motionOf = (motionId: string, rest = {}) =>
	ReadyMotionSchema.parse({ id: `test-${motionId}`, motionId, length: 1.5, ...rest });

/** The picture at a time; a turn all the way round is no turn. */
const drawnAt = (doc: TDoc, time: number) =>
	displayListToSvg(buildDisplayList(doc, time)).replaceAll(' transform="matrix(1 0 0 1 0 0)"', "");

describe("ready-made motions", () => {
	for (const [name, doc] of Object.entries(DRAWINGS)) {
		it(`each closes on ${name}, and leaves nothing behind when it's taken off`, () => {
			for (const { id } of READY_MOTIONS) {
				const motion = motionOf(id);
				const why = whyMotionIsOff(doc, motion);
				const moved = withReadyMotions(doc, [motion]);

				if (why) {
					expect(moved.shapes, id).toEqual(doc.shapes);
					continue;
				}

				const { duration } = moved.animation;
				expect(drawnAt(moved, duration), id).toBe(drawnAt(moved, 0));
				expect(drawnAt(moved, duration * 0.45), id).not.toBe(drawnAt(moved, duration * 0.13));
				expect(withoutReadyMotions(moved), id).toEqual(doc);
			}
		});
	}

	it("is made the same again, and knows when what it made was changed by hand", () => {
		const moved = withReadyMotions(DRAWINGS["a word"], [motionOf("pop"), motionOf("float")]);
		expect(withReadyMotions(moved, readyMotionsOf(moved))).toEqual(moved);
		const [pop] = readyMotionsOf(moved);
		expect(isChangedByHand(moved, pop)).toBe(false);
		const [track, ...rest] = moved.animation.tracks;
		const keys = track.keys.map((key, i) => (i === 1 ? { ...key, value: 5 } : key));
		const touched = {
			...moved,
			animation: { ...moved.animation, tracks: [{ ...track, keys }, ...rest] },
		};
		expect(isChangedByHand(touched, pop)).toBe(true);
	});

	it("follows a text that's edited, and keeps what was changed by hand", () => {
		/** A text whose letters are boxes: enough to be taken apart, with no font. */
		const textOf = (content: string): TShape => {
			const letters = [...content].map((_, i) => box(40 + i * 60, 120, 40, 60, "#ffffff"));

			return {
				...letters[0],
				id: "name",
				name: "Name",
				text: TextSchema.parse({ content }),
				points: letters.flatMap((letter) => letter.points),
				edges: letters.flatMap((letter) => letter.edges),
			};
		};
		const lettersIn = (doc: TDoc) =>
			doc.shapes.filter((shape) => shape.groupId?.endsWith("letters-name"));
		const rewritten = (doc: TDoc, content: string) => {
			const { text, points, edges } = textOf(content);
			const shapes = doc.shapes.map((shape) =>
				shape.id === "name" ? { ...shape, text, points, edges } : shape,
			);

			return withWordsInStep(doc, { ...doc, shapes });
		};
		const moved = withReadyMotions(drawing([textOf("Ana")]), [motionOf("pop")]);
		expect(lettersIn(moved)).toHaveLength(3);

		const edited = rewritten(moved, "Anna");
		expect(lettersIn(edited).map((letter) => letter.name)).toEqual([..."Anna"]);
		expect(edited).toEqual(withReadyMotions(withoutReadyMotions(edited), [motionOf("pop")]));

		// Letters coloured as one are the text coloured: its next letters are, too.
		const red = {
			...moved,
			shapes: moved.shapes.map((shape) =>
				shape.id === "name" ? shape : { ...shape, fill: paint("#ff0000") },
			),
		};
		const synced = rewritten(withWordsInStep(moved, red), "Anna");
		expect(lettersIn(synced).map((letter) => letter.fill)).toEqual(Array(4).fill(paint("#ff0000")));

		// A keyframe changed by hand is still changed in the new letters.
		const [track, ...rest] = moved.animation.tracks;
		const keys = track.keys.map((key, i) => (i === 1 ? { ...key, value: 5 } : key));
		const touched = {
			...moved,
			animation: { ...moved.animation, tracks: [{ ...track, keys }, ...rest] },
		};
		const kept = rewritten(touched, "Anna");
		expect(lettersIn(kept)).toHaveLength(4);
		expect(
			kept.animation.tracks.find(
				(one) => one.shapeId === track.shapeId && one.property === track.property,
			)?.keys[1].value,
		).toBe(5);
		expect(isChangedByHand(kept, readyMotionsOf(kept)[0])).toBe(true);
	});

	it("works beside keyframes made by hand", () => {
		const doc = DRAWINGS["a word"];
		const [shape] = doc.shapes;
		const own = {
			id: "own",
			shapeId: shape.id,
			property: "transform.y",
			keys: [
				{ id: "a", time: 0, value: 0, ease: "linear" as const },
				{ id: "b", time: 2, value: -30, ease: "linear" as const },
				{ id: "c", time: 4, value: 0, ease: "linear" as const },
			],
		};
		const animated = { ...doc, animation: { ...doc.animation, tracks: [own] } };
		const moved = withReadyMotions(animated, [motionOf("drop")]);
		expect(moved.animation.tracks).toContainEqual(own);
		expect(withoutReadyMotions(moved)).toEqual(animated);
	});

	it("sees what repeats and what rides where it's drawn, not where it's kept", () => {
		// Light passes over every petal: the one drawn ends at 140, the one turned farthest right at 212.
		expect(frontAcross([flower], 0, 10).to).toBeCloseTo(212.2, 1);
		const moved = withReadyMotions(DRAWINGS["what repeats and what rides"], [motionOf("rise")]);
		const { groups } = buildDisplayList(moved, moved.animation.duration / 2);
		const drawn = groups.find(({ shapeId }) => shapeId === bee.id);
		expect(drawn).toBeDefined();
		expect(drawn?.clips ?? []).toEqual([]);
	});

	it("has nothing to say, and doesn't fail, where there's nothing to move", () => {
		const doc = DRAWINGS["a word"];
		const hidden = { ...doc, shapes: doc.shapes.map((shape) => ({ ...shape, isHidden: true })) };

		for (const { id } of READY_MOTIONS) {
			expect(whyMotionIsOff(hidden, motionOf(id)), id).toBe("There's nothing here to move.");
			expect(withReadyMotions(hidden, [motionOf(id)]).shapes).toEqual(hidden.shapes);
		}
	});

	it("keeps the order things lie in, whatever is hidden between them", () => {
		const doc = DRAWINGS["a word"];
		const shapes = doc.shapes.map((shape, i) => (i === 1 ? { ...shape, isHidden: true } : shape));
		const ids = shapes.map((shape) => shape.id);
		const moved = structuredClone(withReadyMotions({ ...doc, shapes }, [motionOf("rise")]));
		tidyGroups(moved);
		expect(moved.shapes.map((shape) => shape.id).filter((id) => ids.includes(id))).toEqual(ids);
	});
});
