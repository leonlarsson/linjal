import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { repairDoc } from "./checking/repair";
import { numbersIn } from "./checking/schemaWalk";
import { buildDisplayList } from "./display/buildDisplayList";
import { newDoc, rectShape } from "./makers";
import { PATTERN_KINDS } from "./patterns/kinds/kinds";
import { makePattern } from "./patterns/makePattern";
import { randomPattern } from "./patterns/random";
import { ownSettingsOf } from "./patterns/settings/ownSettings";
import {
	difference,
	enlarged,
	everything,
	pictureDifference,
} from "./patterns/shared/pictureTesting";
import { LENGTHS } from "./scale/lengths";
import { NOT_LENGTHS } from "./scale/notLengths";
import { PART_PATHS, scaleDoc } from "./scale/scaleDoc";
import { DocSchema, type TDoc } from "./schema";
import { PaintSchema, StrokePaintSchema } from "./schema/paint";
import { STARTERS } from "./starters";

const expectDrawnLarger = (doc: TDoc, by: number, within = 0.02) => {
	const scaled = scaleDoc(doc, by);
	expect([...scaled.limited]).toEqual([]);

	for (const share of [0, 0.21, 0.5, 0.83]) {
		const time = doc.animation.duration * share;
		const wanted = enlarged(buildDisplayList(doc, time), by);
		const drawn = buildDisplayList(scaled.doc, time);
		expect(
			pictureDifference(wanted, drawn, within * Math.max(by, 1), `at ${share}`) ?? "same",
		).toBe("same");
	}
};

describe("the lists of lengths", () => {
	const roots = new Map([
		[PaintSchema, "paint"],
		[StrokePaintSchema, "paint"],
	] as [typeof PaintSchema, string][]);
	const { numbers } = numbersIn(DocSchema, roots);
	const partsOf = (path: string) =>
		(Object.entries(PART_PATHS) as [keyof typeof PART_PATHS, string][]).find(([, parent]) =>
			path.startsWith(`${parent}.`),
		);

	it("say of every number in the schema whether it's a length, and of nothing else", () => {
		const found: Record<keyof typeof LENGTHS, string[]> = {
			shape: [],
			group: [],
			guide: [],
			document: [],
			paint: [...numbersIn(PaintSchema, roots).numbers.keys()].map((path) =>
				path.slice("paint.".length),
			),
		};

		for (const path of numbers.keys()) {
			const part = partsOf(path);

			if (part) {
				found[part[0]].push(path.slice(part[1].length + 1));
			} else {
				found.document.push(path);
			}
		}

		for (const part of Object.keys(found) as (keyof typeof LENGTHS)[]) {
			const listed = [...LENGTHS[part], ...NOT_LENGTHS[part]];
			expect(new Set(listed).size).toBe(listed.length);
			// A number that's missing here is new in the schema: is it measured in px?
			expect([...listed].sort()).toEqual([...found[part]].sort());
		}
	});

	it("agree with a pattern's own settings on which of them are in px", () => {
		const all = PATTERN_KINDS.flatMap((kind) => ownSettingsOf(kind.id));
		const inPx = all
			.filter((one) => one.type === "number" && one.isInPx)
			.map((one) => `pattern.${one.path}`);
		const own = LENGTHS.group.filter((path) =>
			/^pattern\.(heat|dither|nuIndustrial|sashiko|ridgelines|city|weave|oneLine|opArt|pixelLand|guilloche|engraving|botanical|carved|wireframe|folded|blackHole|lightBars|glassLights|ascii)\./.test(
				path,
			),
		);
		expect([...own].sort()).toEqual([...inPx].sort());
	});
});

describe("scaling a drawing", () => {
	it("draws all of it larger or smaller, still and moving", () => {
		expectDrawnLarger(everything(), 2);
		expectDrawnLarger(everything(), 0.5);
		expectDrawnLarger(everything(), 1.35);
	});

	it.each(STARTERS.map((starter) => [starter.id, starter] as const))(
		"draws the %s starter at another size",
		(_, starter) => {
			// Not so far that a stroke or a glow meets the end of its range.
			expectDrawnLarger(starter.create(), 1.25);
		},
		60_000,
	);

	it("draws the example documents at another size", () => {
		for (const name of ["Launch", "Neon-Street"]) {
			const file = new URL(`../../examples/${name}.linjal.json`, import.meta.url);
			expectDrawnLarger(repairDoc(JSON.parse(readFileSync(file, "utf8"))) as TDoc, 1.5);
		}
	}, 60_000);

	it("draws every kind of pattern at another size", () => {
		for (const { id } of PATTERN_KINDS) {
			const box = { minX: 0, minY: 0, maxX: 640, maxY: 400 };
			const made = makePattern({ ...randomPattern(7, id), box });
			const doc = newDoc({ width: 640, height: 400, shapes: made.shapes, groups: made.groups });
			expectDrawnLarger(doc, 1.6);
		}
	}, 60_000);

	it("gives back the document as it was when it's scaled there and back", () => {
		const doc = everything();
		const back = scaleDoc(scaleDoc(doc, 4).doc, 0.25).doc;
		expect(difference(doc, back, 0.001)).toBeNull();
	});

	it("stops a length at the end of its range, and says which", () => {
		const doc = everything();
		doc.shapes[0].stroke.width = 150;
		const { doc: larger, limited } = scaleDoc(doc, 1.5);
		expect(larger.shapes[0].stroke.width).toBe(200);
		expect([...limited]).toEqual(["shapes.*.stroke.width"]);
		expect(repairDoc(larger)).toEqual(larger);
	});

	it("says nothing of a setting that's switched off", () => {
		const doc = newDoc({ shapes: [rectShape(0, 0, 10, 10)] });
		doc.shapes[0].glow = { ...doc.shapes[0].glow, enabled: false, radius: 150 };
		expect([...scaleDoc(doc, 4).limited]).toEqual([]);
	});
});
