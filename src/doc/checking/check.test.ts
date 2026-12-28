import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { build as buildExample } from "../../../docs/example-builder";
import { newDoc, polylineShape, rectShape } from "../makers";
import { STARTERS } from "../starters";

import { checkDoc } from "./check";

const plain = (value: unknown) => JSON.parse(JSON.stringify(value));

describe("checking a document", () => {
	it("finds nothing wrong with the starters", () => {
		for (const starter of STARTERS) {
			const result = checkDoc(plain(starter.create()));
			expect(result.opens, starter.id).toBe(true);
			expect(result.warnings, starter.id).toEqual([]);
		}
	});

	it("says where a document isn't in shape, and takes one without an id", () => {
		expect(checkDoc([]).opens).toBe(false);
		const wrong = checkDoc({
			id: "a",
			width: "wide",
			shapes: [{ id: "s", fill: { kind: "plaid" } }],
		});
		expect(wrong.opens).toBe(false);
		expect(wrong.errors.some((error) => error.startsWith("width:"))).toBe(true);
		expect(wrong.errors.some((error) => error.startsWith("shapes.0.fill"))).toBe(true);
		expect(checkDoc({ width: 100, height: 100 }).opens).toBe(true);
	});

	it("names what would be dropped or never drawn", () => {
		const box = { ...rectShape(10, 10, 50, 50, { name: "Box" }), id: "box" };
		const line = {
			...polylineShape(
				[
					[10, 80],
					[90, 80],
					[50, 95],
				],
				false,
				{ name: "Line", fill: { kind: "solid", color: "#ff0000" } },
			),
			id: "line",
		};
		const doc = plain(
			newDoc({
				width: 100,
				height: 100,
				shapes: [
					{ ...box, surfaces: { "no+such+edges": { kind: "solid", color: "#00ff00" } } },
					{ ...line, edges: [...line.edges, { ...line.edges[0], id: "stray", b: "nowhere" }] },
					{ ...box, id: "far", name: "Far", transform: { ...box.transform, x: 500 } },
				],
				animation: {
					duration: 2,
					framesPerSecond: 24,
					tracks: [
						{
							id: "t1",
							shapeId: "box",
							property: "colour",
							keys: [{ id: "k", time: 0, value: 1, ease: "linear" }],
						},
						{
							id: "t2",
							shapeId: "gone",
							property: "transform.x",
							keys: [{ id: "k", time: 0, value: 1, ease: "linear" }],
						},
						{
							id: "t3",
							shapeId: "box",
							property: "transform.x",
							keys: [
								{ id: "a", time: 0, value: 0, ease: "linear" },
								{ id: "b", time: 2, value: 40, ease: "linear" },
							],
						},
						{
							id: "t4",
							shapeId: "box",
							property: "transform.rotation",
							keys: [
								{ id: "a", time: 0, value: 0, ease: "linear" },
								{ id: "b", time: 2, value: 720, ease: "linear" },
							],
						},
					],
				},
			}),
		);
		const { opens, warnings, notes } = checkDoc(doc);
		expect(opens).toBe(true);
		const has = (list: string[], ...words: string[]) =>
			list.some((text) => words.every((word) => text.includes(word)));
		expect(has(warnings, "Box", "no+such+edges", "never drawn")).toBe(true);
		expect(has(warnings, "Line", "stray", "dropped")).toBe(true);
		expect(has(warnings, "Line", "close no loop")).toBe(true);
		expect(has(warnings, "Far", "outside the artboard")).toBe(true);
		expect(has(warnings, '"colour"', "nothing is animated by that name")).toBe(true);
		expect(has(warnings, '"gone"', "dropped")).toBe(true);
		// A move that doesn't come back is worth a look; two whole turns end where they began.
		expect(has(notes, "1 track ends", '"transform.x"', "jumps")).toBe(true);
		expect(has(notes, '"transform.rotation"')).toBe(false);
	});

	it("names a setting that's misspelled, and what was meant", () => {
		const picture = {
			width: 8,
			height: 8,
			dayligt: 0.2,
			paletteId: "dsk",
			frames: [{ id: "f" }],
			layers: [{ id: "l", kind: "paint", keepEmpty: true, sheets: [] }],
		};
		const box = plain({ ...rectShape(0, 0, 80, 80, { name: "Box" }), pixels: picture });
		const { opens, warnings } = checkDoc({ id: "d", width: 80, heigth: 80, shapes: [box] });
		expect(opens).toBe(true);
		expect(warnings.join("\n")).toContain("heigth: there's no setting with that name");
		expect(warnings.join("\n")).toContain('"height" was meant?');
		expect(warnings.join("\n")).toContain("pixels.dayligt");
		expect(warnings.join("\n")).toContain('"keepsEmpty" was meant?');
		expect(warnings.join("\n")).toContain('no palette "dsk"');
	});

	it("finds nothing wrong with the guide's own examples", () => {
		const guide = ["docs/drawing-documents.md", "docs/pixel-art.md"]
			.map((file) => readFileSync(file, "utf8"))
			.join("\n");
		const blocks = [...guide.matchAll(/```json\n([\s\S]*?)```/g)].map((match) => match[1]);
		expect(blocks.length).toBeGreaterThan(0);

		for (const block of blocks) {
			const result = checkDoc(JSON.parse(block));
			expect(result).toMatchObject({ opens: true, warnings: [], notes: [] });
		}

		expect(checkDoc(plain(buildExample()))).toMatchObject({ opens: true, warnings: [], notes: [] });
	});
});
