import { describe, expect, it } from "vitest";

import { PAPERS, PrintSettingsSchema, type TPrintSettings } from "./paper";
import { layOutPrint } from "./printLayout";

const MM = 72 / 25.4;
const WIDE = { width: 1600, height: 900 };

const laid = (settings: Partial<TPrintSettings>, goesOn = true, picture = WIDE) =>
	layOutPrint(picture, PrintSettingsSchema.parse(settings), goesOn);

/** Where the drawing's artboard lies on the first page, in mm from where the paper is cut. */
const placeOf = ({ pages: [page] }: ReturnType<typeof laid>, picture = WIDE) => {
	const [scale, , , , x, y] = page.artworks[0].matrix;
	const [left, top] = [x - page.trim.minX, y - page.trim.minY].map((at) => at / MM);

	return {
		left,
		top,
		right: (page.trim.maxX - x - picture.width * scale) / MM,
		bottom: (page.trim.maxY - y - picture.height * scale) / MM,
	};
};

describe("layOutPrint", () => {
	it("turns the paper the way the picture lies, unless it's told another", () => {
		expect(laid({ paper: "a4" }).paper).toEqual({ width: 297, height: 210 });
		expect(laid({ paper: "a4", orientation: "portrait" }).paper).toEqual({
			width: 210,
			height: 297,
		});
	});

	it("is as large as the paper says, in points", () => {
		const [page] = laid({ paper: "letter", orientation: "portrait" }).pages;
		expect(page.width).toBeCloseTo(8.5 * 72);
		expect(page.height).toBeCloseTo(11 * 72);
	});

	it("fits all of the picture inside the margin, in the middle", () => {
		const { left, top, right, bottom } = placeOf(laid({ margin: 10 }));
		expect(left).toBeCloseTo(10);
		expect(right).toBeCloseTo(10);
		expect(top).toBeCloseTo(bottom);
		expect(top).toBeGreaterThan(10);
	});

	it("covers the paper when it fills it, and cuts off the rest", () => {
		const { left, top, right, bottom } = placeOf(laid({ placement: "fill" }));
		expect(top).toBeCloseTo(0);
		expect(bottom).toBeCloseTo(0);
		expect(left).toBeLessThan(0);
		expect(left).toBeCloseTo(right);
	});

	it("prints an actual size by how many px go to an inch", () => {
		const { picture } = laid({ placement: "actual", pixelsPerInch: 200 });
		expect(picture.width).toBeCloseTo(8 * 25.4);
		expect(laid({ placement: "actual", pixelsPerInch: 96 }).isCutOff).toBe(true);
	});

	it("goes on past where the paper is cut, by the bleed and no more", () => {
		const layout = laid({ paper: "picture", pixelsPerInch: 100, bleed: 3 });
		const [page] = layout.pages;
		expect(layout.bleedWay).toBe("continues");
		expect(page.width - (page.trim.maxX - page.trim.minX)).toBeCloseTo(6 * MM);
		expect(page.artworks[0].clip).toEqual(page.bleed);
		// The picture itself is where it was: only what's outside it is added.
		expect(placeOf(layout).left).toBeCloseTo(0);
		expect(layout.reach).toBeCloseTo((3 / 25.4) * 100);
	});

	it("is printed a little larger for the bleed when the drawing ends at its edge", () => {
		const layout = laid({ paper: "picture", pixelsPerInch: 100, bleed: 3 }, false);
		expect(layout.bleedWay).toBe("enlarged");
		expect(layout.reach).toBe(0);
		const { left, top, right, bottom } = placeOf(layout);
		expect(Math.max(left, top, right, bottom)).toBeLessThanOrEqual(-3 + 1e-6);
	});

	it("bleeds only where the picture reaches the edge", () => {
		const [page] = laid({ bleed: 3 }).pages;
		const { clip } = page.artworks[0];
		expect(clip.minX).toBeCloseTo(page.bleed.minX);
		expect(clip.minY).toBeGreaterThan(page.trim.minY);
	});

	it("has no bleed inside a margin, where nothing is cut", () => {
		const [page] = laid({ bleed: 3, margin: 10 }).pages;
		expect(page.width).toBeCloseTo(297 * MM);
		expect(page.artworks[0].clip.minX).toBeCloseTo(10 * MM);
	});

	it("keeps marks out of the bleed and on the paper", () => {
		const [page] = laid({
			bleed: 5,
			marks: [
				{ id: "crop", kind: "crop" },
				{ id: "registration", kind: "registration" },
			],
		}).pages;
		expect(page.marks).toHaveLength(2);

		for (const { path } of page.marks) {
			for (const segment of path) {
				const [x, y] = [segment[1], segment[2]] as [number, number];
				const isInBleed =
					x > page.bleed.minX && x < page.bleed.maxX && y > page.bleed.minY && y < page.bleed.maxY;
				expect(isInBleed).toBe(false);
				expect(x > 0 && y > 0 && x < page.width && y < page.height).toBe(true);
			}
		}
	});

	it("lays a pattern that repeats all over the paper, tiles at their actual size", () => {
		const tile = { width: 300, height: 300 };
		const layout = laid(
			{ paper: "a4", placement: "repeat", pixelsPerInch: 150, bleed: 3 },
			true,
			tile,
		);
		const [across, down] = layout.tiles ?? [0, 0];
		expect(across).toBeCloseTo(210 / 50.8);
		expect(down).toBeCloseTo(297 / 50.8);
		expect(layout.reach).toBeCloseTo((3 / 25.4) * 150);
	});

	it("knows each paper by an id of its own, standing up", () => {
		expect(new Set(PAPERS.map(({ id }) => id)).size).toBe(PAPERS.length);

		for (const { size } of PAPERS) {
			expect(size[0]).toBeLessThanOrEqual(size[1]);
		}
	});
});
