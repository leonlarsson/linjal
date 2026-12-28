import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import type { IBounds, TVec } from "#/lib/math";

import { newEffect } from "./animation/effects";
import {
	artworkBox,
	boxAtSize,
	boxWithSideAt,
	patternsFillingArtboard,
	sizeInProportion,
	withArtboard,
} from "./artboard";
import { repairDoc } from "./checking/repair";
import { buildDisplayList } from "./display/buildDisplayList";
import { ellipseShape, newDoc, polylineShape, rectShape } from "./makers";
import { DEFAULT_PATTERN } from "./patterns/defaults";
import { PATTERN_KINDS } from "./patterns/kinds/kinds";
import { makePattern } from "./patterns/makePattern";
import type { TPattern } from "./patterns/patternSchema";
import { randomPattern } from "./patterns/random";
import { withPatternAdded } from "./patterns/remake";
import {
	difference,
	enlarged,
	everything,
	pictureDifference,
	shifted,
	track,
} from "./patterns/shared/pictureTesting";
import { type TDoc } from "./schema";
import { type TShape } from "./schema/shape";
import { STARTERS } from "./starters";

const box = (minX: number, minY: number, maxX: number, maxY: number): IBounds => ({
	minX,
	minY,
	maxX,
	maxY,
});

const filled = (shape: TShape): TShape => ({
	...shape,
	fill: { kind: "solid", color: "#ffffff" },
	stroke: { ...shape.stroke, enabled: false },
});

/** A document whose artboard a pattern fills, under some artwork. */
const patterned = (settings: Partial<TPattern> = {}, shapes: TShape[] = []): TDoc => {
	const doc = newDoc({ width: 400, height: 300, shapes });
	const whole = box(0, 0, 400, 300);
	const { shapes: all, groups } = withPatternAdded(
		doc,
		{ ...DEFAULT_PATTERN, ...settings, box: whole },
		true,
	);

	return repairDoc({ ...doc, shapes: all, groups }) as TDoc;
};

const expectDrawnMoved = (doc: TDoc, by: TVec, within = 0.02) => {
	const next = withArtboard(doc, box(-by[0], -by[1], doc.width - by[0], doc.height - by[1])).doc;

	for (const share of [0, 0.21, 0.5, 0.83]) {
		const time = doc.animation.duration * share;
		expect(
			pictureDifference(
				shifted(buildDisplayList(doc, time), by),
				buildDisplayList(next, time),
				within,
				`at ${share}`,
				0.05,
			) ?? "same",
		).toBe("same");
	}
};

describe("the box a size makes", () => {
	const from = { width: 100, height: 60 };

	it("grows away from the place that's held", () => {
		const to = { width: 200, height: 100 };
		expect(boxAtSize(from, to, [0, 0])).toEqual(box(0, 0, 200, 100));
		expect(boxAtSize(from, to, [1, 1])).toEqual(box(-100, -40, 100, 60));
		expect(boxAtSize(from, to, [0.5, 0.5])).toEqual(box(-50, -20, 150, 80));
	});

	it("is in whole pixels and no larger or smaller than an artboard can be", () => {
		const odd = boxAtSize(from, { width: 101.4, height: 0 }, [0.5, 0.5]);
		expect(odd.maxX - odd.minX).toBe(101);
		expect(odd.maxY - odd.minY).toBe(1);
		expect(Object.values(odd).every(Number.isInteger)).toBe(true);
		expect(boxAtSize(from, { width: 1e6, height: 60 }, [0, 0]).maxX).toBe(8192);
	});

	it("keeps the proportion, the largest side stopping both", () => {
		expect(sizeInProportion(from, { width: 50 })).toEqual({ width: 50, height: 30 });
		expect(sizeInProportion(from, { height: 6 })).toEqual({ width: 10, height: 6 });
		expect(sizeInProportion(from, { height: 8000 })).toEqual({ width: 8192, height: 4915 });
	});

	it("follows a side or a corner that's dragged", () => {
		expect(boxWithSideAt(from, [1, 0], [150, 999])).toEqual(box(0, 0, 150, 60));
		expect(boxWithSideAt(from, [-1, -1], [-20, 10])).toEqual(box(-20, 10, 100, 60));
		expect(boxWithSideAt(from, [0, 1], [5, 90], { isFromCenter: true })).toEqual(
			box(0, -30, 100, 90),
		);
		// Past the side across from it, it stops.
		expect(boxWithSideAt(from, [-1, 0], [500, 0])).toEqual(box(99, 0, 100, 60));
	});

	it("keeps the proportion while dragged, a side growing both ways across", () => {
		expect(boxWithSideAt(from, [1, 0], [200, 0], { keepsProportion: true })).toEqual(
			box(0, -30, 200, 90),
		);
		expect(boxWithSideAt(from, [0, -1], [0, -60], { keepsProportion: true })).toEqual(
			box(-50, -60, 150, 60),
		);
		expect(boxWithSideAt(from, [1, 1], [150, 120], { keepsProportion: true })).toEqual(
			box(0, 0, 200, 120),
		);
	});
});

describe("moving the artboard's corner", () => {
	it("leaves everything drawn as it was, still and moving", () => {
		expectDrawnMoved(everything(), [37, -21]);
	});

	it.each(STARTERS.map((starter) => [starter.id, starter] as const))(
		"leaves the %s starter as it was",
		(_, starter) => expectDrawnMoved(starter.create(), [130, 45]),
		60_000,
	);

	it("leaves the example documents as they were", () => {
		for (const name of ["Launch", "Neon-Street"]) {
			const file = new URL(`../../examples/${name}.linjal.json`, import.meta.url);
			expectDrawnMoved(repairDoc(JSON.parse(readFileSync(file, "utf8"))) as TDoc, [-60, 80]);
		}
	}, 60_000);

	it("takes guides along, each its own way", () => {
		const doc = newDoc({
			guides: [
				{ id: "v", axis: "vertical", position: 10 },
				{ id: "h", axis: "horizontal", position: 20 },
			],
		});
		const next = withArtboard(doc, box(-5, -7, 512, 512)).doc;
		expect(next.guides.map((guide) => guide.position)).toEqual([15, 27]);
	});

	it("comes back to the very same document when it's put back", () => {
		const doc = everything();
		const larger = withArtboard(doc, box(-50, -30, 900, 700)).doc;
		expect(difference(doc, withArtboard(larger, box(50, 30, 850, 630)).doc, 1e-6)).toBeNull();
		expect(withArtboard(doc, box(0, 0, doc.width, doc.height)).doc).toBe(doc);
	});
});

describe("scaling the artwork with the artboard", () => {
	it("fits it inside another proportion, the room left over by the anchor", () => {
		const doc = newDoc({ width: 100, height: 100, shapes: [filled(rectShape(0, 0, 100, 100))] });
		const wide = (anchor: TVec) =>
			withArtboard(doc, box(0, 0, 400, 200), { scalesArtwork: true, anchor }).doc;

		for (const [anchor, x] of [
			[[0, 0], 0],
			[[0.5, 0.5], 100],
			[[1, 0.5], 200],
		] as [TVec, number][]) {
			const next = wide(anchor);
			expect([next.width, next.height]).toEqual([400, 200]);
			expect(artworkBox(next)).toEqual(box(x, 0, x + 200, 200));
		}
	});

	it("leaves no hairline when the sides don't come out in whole pixels", () => {
		const doc = newDoc({ width: 333, height: 777, shapes: [filled(rectShape(0, 0, 333, 777))] });

		for (const width of [10, 77, 100, 500, 1001]) {
			const size = sizeInProportion(doc, { width });
			const next = withArtboard(doc, boxAtSize(doc, size, [0.5, 0.5]), { scalesArtwork: true }).doc;
			const [group] = buildDisplayList(next, 0).groups;
			expect(next.width).toBe(size.width);
			const reach = pointsOf(group.items[0].path);
			expect(Math.min(...reach.map(([x]) => x))).toBeLessThanOrEqual(0);
			expect(Math.max(...reach.map(([x]) => x))).toBeGreaterThanOrEqual(size.width - 1e-3);
			expect(Math.max(...reach.map(([, y]) => y))).toBeGreaterThanOrEqual(size.height - 1e-3);
		}
	});

	it("says which settings stopped at their ends", () => {
		const doc = newDoc({ width: 100, height: 100, shapes: [rectShape(0, 0, 50, 50)] });
		doc.shapes[0].stroke = { ...doc.shapes[0].stroke, enabled: true, width: 150 };
		const { limited } = withArtboard(doc, box(0, 0, 200, 200), { scalesArtwork: true });
		expect([...limited]).toEqual(["shapes.*.stroke.width"]);
	});
});

const pointsOf = (path: ReturnType<typeof buildDisplayList>["groups"][0]["items"][0]["path"]) =>
	path.flatMap((segment): TVec[] =>
		segment[0] === "M" || segment[0] === "L" ? [[segment[1], segment[2]]] : [],
	);

describe("a pattern that fills the artboard", () => {
	const settings = { kind: "hexagons", size: 40 } as const;
	const patternOf = (doc: TDoc) => doc.groups.find((group) => group.pattern)?.pattern;

	it("fills the new one, made from the same settings with its cells as large", () => {
		const doc = patterned(settings);
		const { doc: next, keptPatternIds } = withArtboard(doc, box(-100, 0, 500, 700));
		expect(patternOf(next)).toEqual({ ...patternOf(doc), box: box(0, 0, 600, 700) });
		const fresh = makePattern(patternOf(next) as TPattern);
		expect(next.shapes.map((shape) => shape.points)).toEqual(
			fresh.shapes.map((shape) => shape.points),
		);
		expect(keptPatternIds).toEqual([]);
		// And again, and back: it's still one that fills the artboard.
		const back = withArtboard(next, box(100, 0, 500, 300)).doc;
		expect(difference(doc, back, 1e-6)).toBeNull();
	});

	it("is known for one whatever its kind, once it's been through a file", () => {
		for (const { id } of PATTERN_KINDS) {
			const doc = patterned(randomPattern(5, id));
			expect(patternsFillingArtboard(doc).remadeIds, id).toHaveLength(1);
		}
	}, 60_000);

	it("scales with the artwork, and fills what's left over", () => {
		const doc = patterned(settings);
		const next = withArtboard(doc, box(0, 0, 1000, 600), { scalesArtwork: true }).doc;
		expect(patternOf(next)).toMatchObject({ size: 80, box: box(0, 0, 1000, 600) });
	});

	it("looks the same scaled whole, whatever its kind", () => {
		// These go by how many pixels there are too, so a larger one is drawn finer.
		const finer = [
			"contours",
			"heatmap",
			"ridgelines",
			"sashiko",
			"weave",
			"oneLine",
			"opArt",
			"guilloche",
			"botanical",
			"engraving",
			// Its rings run off the page, and which piece is the last on it is decided by a hair.
			"glassLights",
		];

		for (const { id } of PATTERN_KINDS) {
			const doc = patterned(randomPattern(7, id));
			const next = withArtboard(doc, box(0, 0, 800, 600), { scalesArtwork: true }).doc;
			const [was, is] = [enlarged(buildDisplayList(doc, 0), 2), buildDisplayList(next, 0)];

			if (finer.includes(id)) {
				expect(is.groups.length, id).toBe(was.groups.length);
			} else {
				expect(pictureDifference(was, is, 0.05, id) ?? "same").toBe("same");
			}
		}
	}, 60_000);

	it("keeps its name, its lock and what's hidden of it", () => {
		const doc = patterned({ kind: "waves" });
		doc.groups[0].name = "Sea";
		doc.shapes.forEach((shape, i) => {
			shape.isLocked = true;
			shape.isHidden = i === 1;
		});
		const next = withArtboard(doc, box(0, 0, 800, 300)).doc;
		expect(next.groups[0].name).toBe("Sea");
		expect(next.shapes.every((shape) => shape.isLocked)).toBe(true);
		expect(next.shapes.map((shape) => shape.isHidden)).toEqual(next.shapes.map((_, i) => i === 1));
	});

	it("is left as it is, and told about, once it's been changed by hand", () => {
		const changes: ((doc: TDoc) => void)[] = [
			(doc) => {
				doc.shapes[0].points[3].x += 6;
			},
			(doc) => {
				doc.shapes[0].surfaces[Object.keys(doc.shapes[0].surfaces)[0] ?? "a+b"] = {
					kind: "solid",
					color: "#123456",
				};
			},
			(doc) => {
				doc.animation.tracks.push(track(doc.shapes[0].id, "opacity", 1, 0.2));
			},
		];

		for (const change of changes) {
			const doc = patterned(settings);
			change(doc);
			const before = doc.shapes[0].points.length;
			const larger = withArtboard(doc, box(-100, 0, 700, 300));
			expect(larger.keptPatternIds).toEqual([doc.groups[0].id]);
			expect(larger.doc.shapes[0].points.length).toBe(before);
			expect(larger.doc.shapes[0].transform.x).toBe(100);
			// A smaller artboard is still covered by it: nothing to tell.
			expect(withArtboard(doc, box(0, 0, 200, 200)).keptPatternIds).toEqual([]);
		}
	});

	it("isn't one that lies elsewhere, or that's been moved away", () => {
		const doc = patterned(settings);

		for (const shape of doc.shapes) {
			shape.transform.x += 30;
		}

		expect(patternsFillingArtboard(doc).remadeIds).toEqual([]);
		const small = newDoc({ width: 900, height: 900 });
		const made = makePattern({ ...DEFAULT_PATTERN, box: box(0, 0, 200, 200) });
		expect(patternsFillingArtboard({ ...small, ...made })).toEqual({ remadeIds: [], keptIds: [] });
	});

	it("keeps moving by its keyframes", () => {
		const doc = patterned(settings);
		doc.animation.tracks = [track(doc.groups[0].id, "pattern.size", 40, 80)];
		const next = withArtboard(doc, box(-100, -100, 500, 400)).doc;
		const wanted = makePattern({
			...(patternOf(next) as TPattern),
			size: 80,
		});
		const drawn = buildDisplayList(next, 3);
		const fresh = buildDisplayList(newDoc({ width: 600, height: 500, ...wanted }), 0);
		expect(drawn.groups.map((group) => group.items.length)).toEqual(
			fresh.groups.map((group) => group.items.length),
		);
	});
});

describe("fitting the artboard to what's drawn", () => {
	it("takes in strokes, in whole pixels, and only the shapes asked for", () => {
		const rect = rectShape(100.4, 50, 80, 40);
		rect.stroke = { ...rect.stroke, enabled: true, width: 10 };
		const far = filled(rectShape(-300, 0, 10, 10));
		const doc = newDoc({ shapes: [rect, far] });
		expect(artworkBox(doc, [rect.id])).toEqual(box(95, 45, 186, 95));
		expect(artworkBox(doc)).toEqual(box(-300, 0, 186, 95));
		expect(artworkBox(newDoc())).toBeNull();
	});

	it("leaves room for the whole loop", () => {
		const dot = filled(ellipseShape(100, 100, 10, 10));
		const doc = newDoc({ shapes: [dot] });
		doc.animation.duration = 4;
		doc.animation.framesPerSecond = 60;
		doc.shapes[0].effects = [{ ...newEffect("float"), amount: 50, angle: 0, cycleCount: 7 }];
		const fit = artworkBox(doc) as IBounds;
		let [least, most] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

		for (let frame = 0; frame < 240; frame++) {
			const [group] = buildDisplayList(doc, frame / 60).groups;
			least = Math.min(least, group.items[0].matrix[4]);
			most = Math.max(most, group.items[0].matrix[4]);
		}

		expect(Math.abs(fit.minX - (90 + least))).toBeLessThanOrEqual(1);
		expect(Math.abs(fit.maxX - (110 + most))).toBeLessThanOrEqual(1);
	});

	it("doesn't count a pattern that fills the artboard, so fitting twice changes nothing", () => {
		const art = filled(rectShape(150, 100, 60, 60));
		const doc = patterned({ kind: "bubbles" }, [art]);
		const fit = artworkBox(doc) as IBounds;
		expect(fit).toEqual(box(150, 100, 210, 160));
		const next = withArtboard(doc, fit).doc;
		expect(artworkBox(next)).toEqual(box(0, 0, 60, 60));
		expect(artworkBox(patterned({ kind: "bubbles" }))).toBeNull();
	});

	it("fits the same after everything has moved with it", () => {
		const doc = everything();
		const fit = artworkBox(doc) as IBounds;
		const again = artworkBox(withArtboard(doc, fit).doc) as IBounds;
		expect([again.minX, again.minY]).toEqual([0, 0]);
		expect([again.maxX, again.maxY]).toEqual([fit.maxX - fit.minX, fit.maxY - fit.minY]);
	});
});

it("follows a line drawn past the artboard", () => {
	const line = polylineShape(
		[
			[0, 0],
			[600, 0],
		],
		false,
	);
	line.stroke = { ...line.stroke, enabled: true, width: 4, cap: "butt" };
	expect(artworkBox(newDoc({ shapes: [line] }))).toEqual(box(0, -2, 600, 2));
});
