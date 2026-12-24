import { describe, expect, it } from "vitest";

import { buildDisplayList } from "../displayList";
import { tidyGroups } from "../groups";
import { ellipseShape, makeGroup, newDoc, polylineShape, rectShape } from "../makers";
import { ReadyMotionSchema, type TDoc, type TShape } from "../schema";
import { displayListToSvg } from "../svg";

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
