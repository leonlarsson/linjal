import { describe, expect, it } from "vitest";

import { applyMatrix } from "#/lib/math";

import { newEffect } from "./animation/effects";
import { isDocAnimated } from "./animation/pose";
import { repairDoc } from "./checking/repair";
import { buildDisplayList } from "./display/buildDisplayList";
import { sceneOf } from "./display/scene";
import { groupsForCopies, isMask, masksOf, membersOf, tidyGroups, topGroupIdOf } from "./groups";
import { makeEdge, makeGroup, makePoint, newDoc, newShape, rectShape } from "./makers";
import { displayListToSvg } from "./svg/svg";

const docOf = (groupIds: (string | null)[], groups: string[]) =>
	newDoc({
		shapes: groupIds.map((groupId, index) => newShape({ name: `s${index}`, groupId })),
		groups: groups.map((id) => ({
			id,
			name: id,
			parentId: null,
			isClipped: false,
			opacity: 1,
			blend: "normal",
			transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
			effects: [],
			follow: null,
			pattern: null,
		})),
	});

const order = (doc: ReturnType<typeof docOf>) => doc.shapes.map((shape) => shape.name).join(" ");

describe("tidyGroups", () => {
	it("brings a group's shapes together where its lowest one is", () => {
		const doc = docOf(["a", null, "a", "b", null, "b", "a"], ["a", "b"]);
		tidyGroups(doc);
		expect(order(doc)).toBe("s0 s2 s6 s1 s3 s5 s4");
	});

	it("leaves a document that's already right as it is", () => {
		const doc = docOf([null, "a", "a", null], ["a"]);
		const shapes = doc.shapes;
		tidyGroups(doc);
		expect(doc.shapes).toBe(shapes);
	});

	it("drops groups without shapes and group ids without a group", () => {
		const doc = docOf(["gone", "a"], ["a", "empty"]);
		tidyGroups(doc);
		expect(doc.shapes[0].groupId).toBe(null);
		expect(doc.groups.map((group) => group.id)).toEqual(["a"]);
	});
});

describe("groupsForCopies", () => {
	it("makes a new group for copies of a whole group, and joins copies of a part", () => {
		const doc = docOf(["a", "a", "b", "b"], ["a", "b"]);
		const originals = [doc.shapes[0], doc.shapes[1], doc.shapes[2]];
		const copies = originals.map((shape) => newShape({ groupId: shape.groupId }));
		const made = groupsForCopies(doc, originals, copies);
		expect(made).toHaveLength(1);
		expect(made[0].name).toBe("a copy");
		expect(copies[0].groupId).toBe(made[0].id);
		expect(copies[1].groupId).toBe(made[0].id);
		expect(copies[2].groupId).toBe("b");
	});
});

describe("groups inside groups", () => {
	const nested = () => {
		// s0 and s3 are in "outer"; s1 and s4 in "inner", which is in "outer"; s2 is loose.
		const doc = docOf(["outer", "inner", null, "outer", "inner"], ["outer", "inner"]);
		doc.groups[1].parentId = "outer";

		return doc;
	};

	it("keeps everything in a group together, however deep", () => {
		const doc = nested();
		tidyGroups(doc);
		expect(order(doc)).toBe("s0 s1 s4 s3 s2");
		expect(membersOf(doc, "outer").map((shape) => shape.name)).toEqual(["s0", "s1", "s4", "s3"]);
		expect(topGroupIdOf(doc, doc.shapes[1])).toBe("outer");
	});

	it("puts a group whose parent is gone, or that is in itself, at the top", () => {
		const doc = docOf(["a", "b"], ["a", "b"]);
		doc.groups[0].parentId = "b";
		doc.groups[1].parentId = "a";
		tidyGroups(doc);
		expect(doc.groups.some((group) => group.parentId === null)).toBe(true);
		const lost = docOf(["a"], ["a"]);
		lost.groups[0].parentId = "nowhere";
		tidyGroups(lost);
		expect(lost.groups[0].parentId).toBe(null);
	});

	it("copies a whole group with the groups inside it", () => {
		const doc = nested();
		tidyGroups(doc);
		const originals = membersOf(doc, "outer");
		const copies = originals.map((shape) => newShape({ groupId: shape.groupId }));
		const made = groupsForCopies(doc, originals, copies);
		expect(made.map((group) => group.name).sort()).toEqual(["inner", "outer copy"]);
		const outer = made.find((group) => group.name === "outer copy");
		const inner = made.find((group) => group.name === "inner");
		expect(inner?.parentId).toBe(outer?.id);
		expect(copies[1].groupId).toBe(inner?.id);
		expect(copies[0].groupId).toBe(outer?.id);
	});

	it("masks what's above the bottom shape of a clipped group, not the mask itself", () => {
		const doc = nested();
		tidyGroups(doc);
		doc.groups[0].isClipped = true;
		const [mask, inInner] = doc.shapes;
		expect(masksOf(doc, mask)).toEqual([]);
		expect(masksOf(doc, inInner)).toEqual([mask]);
		expect(masksOf(doc, doc.shapes[4])).toEqual([]);
		expect(isMask(doc, mask)).toBe(true);
		mask.isHidden = true;
		expect(masksOf(doc, inInner)).toEqual([]);
	});
});

describe("a clipping mask", () => {
	it("leaves out what lies wholly outside it, and keeps what it shows", () => {
		// Ten squares in a row, of which only the first lies under the mask.
		const points = [];
		const edges = [];

		for (let i = 0; i < 10; i++) {
			const corners = [
				[i * 100, 0],
				[i * 100 + 40, 0],
				[i * 100 + 40, 40],
				[i * 100, 40],
			].map(([x, y]) => makePoint([x, y]));
			points.push(...corners);
			edges.push(...corners.map((point, j) => makeEdge(point.id, corners[(j + 1) % 4].id)));
		}

		const row = newShape({ name: "Row", groupId: "g", points, edges });
		row.fill = { kind: "solid", color: "#ff0000" };
		row.stroke.enabled = true;
		const mask = rectShape(-10, -10, 70, 70, { name: "Mask", groupId: "g" });
		const doc = newDoc({
			shapes: [mask, row],
			groups: [makeGroup("Clip", { id: "g", isClipped: true })],
		});
		tidyGroups(doc);
		const group = buildDisplayList(doc, 0).groups.find((each) => each.shapeId === row.id);
		const squares = (kind: "fill" | "stroke") =>
			group?.items
				.filter((item) => item[kind])
				.flatMap((item) => item.path)
				.filter((segment) => segment[0] === "M").length;
		expect(squares("fill")).toBe(1);
		expect(squares("stroke")).toBe(1);
		// Unmasked, all ten are drawn.
		const unmasked = { ...doc, groups: [{ ...doc.groups[0], isClipped: false }] };
		const all = buildDisplayList(unmasked, 0).groups.find((each) => each.shapeId === row.id);
		expect(
			all?.items
				.filter((item) => item.fill)
				.flatMap((item) => item.path)
				.filter((segment) => segment[0] === "M").length,
		).toBe(10);
	});
});

describe("a group as one thing", () => {
	const pairDoc = () => {
		const doc = newDoc({
			shapes: [rectShape(0, 0, 100, 100), rectShape(200, 0, 100, 100), rectShape(0, 300, 50, 50)],
			groups: [makeGroup("Pair", { id: "g" })],
		});
		doc.shapes[0].groupId = "g";
		doc.shapes[1].groupId = "g";

		return doc;
	};

	it("turns around the middle of everything in it", () => {
		const doc = pairDoc();
		doc.groups[0].effects = [{ ...newEffect("spin"), amount: 1, cycleCount: 1 }];
		// Half way round the loop: half a turn about (150, 50), so the two squares swap places.
		const scene = sceneOf(doc, doc.animation.duration / 2);
		const [first, second, loose] = scene.shapes;
		const corner = applyMatrix(first.matrix, [0, 0]);
		expect(corner[0]).toBeCloseTo(300, 4);
		expect(corner[1]).toBeCloseTo(100, 4);
		expect(applyMatrix(second.matrix, [200, 0])[0]).toBeCloseTo(100, 4);
		// What isn't in the group stays put.
		expect(applyMatrix(loose.matrix, [0, 300])).toEqual([0, 300]);
		// And a spot on the page is found in the turned shape.
		expect(applyMatrix(first.inverse, corner)[0]).toBeCloseTo(0, 4);
	});

	it("fades and blends as a layer its shapes share", () => {
		const doc = pairDoc();
		doc.groups[0].opacity = 0.5;
		doc.groups[0].blend = "screen";
		const list = buildDisplayList(doc, 0);
		expect(list.groups.map((group) => group.layers?.map((layer) => layer.id))).toEqual([
			["g"],
			["g"],
			undefined,
		]);
		expect(list.groups[0].layers?.[0]).toEqual({ id: "g", opacity: 0.5, blend: "screen" });
		// Each shape keeps its own opacity: the group's is the layer's.
		expect(list.groups[0].opacity).toBe(1);
		const svg = displayListToSvg(list);
		expect(
			svg.match(/<g opacity="0.5" style="mix-blend-mode:screen;isolation:isolate">/g),
		).toHaveLength(1);
	});

	it("hands the effects on points to each of its shapes", () => {
		const doc = pairDoc();
		doc.groups[0].effects = [{ ...newEffect("wiggle"), amount: 10 }];
		const [first, , loose] = sceneOf(doc, 0.3).shapes;
		expect(first.shape.points[0]).not.toEqual(doc.shapes[0].points[0]);
		expect(loose.shape.points[0]).toEqual(doc.shapes[2].points[0]);
		// No group matrix for it: the shapes' own points moved.
		expect(first.layers).toEqual([]);
	});

	it("isn't drawn at all while a blink has it off", () => {
		const doc = pairDoc();
		doc.groups[0].effects = [{ ...newEffect("blink"), amount: 0.5, cycleCount: 1 }];
		expect(buildDisplayList(doc, doc.animation.duration * 0.25).groups).toHaveLength(3);
		expect(buildDisplayList(doc, doc.animation.duration * 0.75).groups).toHaveLength(1);
	});
});

describe("a group's opacity with keyframes", () => {
	it("fades the group's layer between them, and survives a repair", () => {
		const doc = newDoc({
			shapes: [rectShape(0, 0, 100, 100), rectShape(200, 0, 100, 100)],
			groups: [makeGroup("Pair", { id: "g" })],
		});
		doc.shapes[0].groupId = "g";
		doc.shapes[1].groupId = "g";
		doc.animation.tracks.push({
			id: "t",
			shapeId: "g",
			property: "opacity",
			keys: [
				{ id: "a", time: 0, value: 1, ease: "linear" },
				{ id: "b", time: 2, value: 0, ease: "linear" },
			],
		});
		expect(buildDisplayList(doc, 0).groups[0].layers).toBeUndefined();
		expect(buildDisplayList(doc, 1).groups[0].layers?.[0]).toMatchObject({ id: "g", opacity: 0.5 });
		// Faded right out: nothing of it is drawn.
		expect(buildDisplayList(doc, 2).groups).toHaveLength(0);
		expect(repairDoc(JSON.parse(JSON.stringify(doc)))?.animation.tracks).toHaveLength(1);
	});
});

describe("a group's own motion", () => {
	it("moves, turns and resizes its shapes as one around their middle, by keyframes", () => {
		let doc = newDoc({
			shapes: [rectShape(0, 0, 100, 100), rectShape(200, 0, 100, 100)],
			groups: [makeGroup("Pair", { id: "g" })],
		});
		doc.shapes[0].groupId = "g";
		doc.shapes[1].groupId = "g";
		const cornerAt = (time: number) => {
			const posed = sceneOf(doc, time).byId.get(doc.shapes[0].id);
			const point = posed?.shape.points[0];

			return posed && point ? applyMatrix(posed.matrix, [point.x, point.y]) : null;
		};
		const start = cornerAt(0);
		// Set in the document, it applies at every time.
		const moved = structuredClone(doc);
		moved.groups[0].transform.x = 30;
		const still = doc;
		doc = moved;
		expect(cornerAt(0)?.[0]).toBeCloseTo((start?.[0] ?? 0) + 30, 6);
		doc = structuredClone(still);
		// Half a turn around the middle of both (150, 50) by a keyframe.
		doc.animation.tracks.push({
			id: "t",
			shapeId: "g",
			property: "transform.rotation",
			keys: [
				{ id: "a", time: 0, value: 0, ease: "linear" },
				{ id: "b", time: 2, value: 180, ease: "linear" },
			],
		});
		const turned = cornerAt(2);
		expect(turned?.[0]).toBeCloseTo(300 - (start?.[0] ?? 0), 6);
		expect(turned?.[1]).toBeCloseTo(100 - (start?.[1] ?? 0), 6);
		expect(isDocAnimated(doc)).toBe(true);
	});
});
