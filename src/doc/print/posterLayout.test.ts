import { describe, expect, it } from "vitest";

import { boundsOf, type TVec } from "#/lib/math";

import type { TPath } from "../geometry/path";

import { PrintSettingsSchema, type TPosterSettings, type TPrintSettings } from "./paper";
import { floorOf, layOutPrint, printOrientationOf } from "./printLayout";

const MM = 72 / 25.4;
const WIDE = { width: 1600, height: 900 };

/** The box round a path's corners and handles. */
const boxOf = (path: TPath) =>
	boundsOf(
		path.flatMap((segment): TVec[] => {
			const [, ...numbers] = segment as [string, ...number[]];

			return Array.from({ length: numbers.length / 2 }, (_, i) => [
				numbers[i * 2],
				numbers[i * 2 + 1],
			]);
		}),
	);

const settingsOf = (poster: Partial<TPosterSettings>, others: Partial<TPrintSettings> = {}) =>
	PrintSettingsSchema.parse({ ...others, poster: { enabled: true, ...poster } });

const laid = (
	poster: Partial<TPosterSettings>,
	others: Partial<TPrintSettings> = {},
	picture = WIDE,
) => layOutPrint(picture, settingsOf(poster, others), true);

/** The posters most of this is asked of: by sheets, by size, without glue, repeated, one sheet. */
const POSTERS: [string, ReturnType<typeof laid>][] = [
	["2 × 2 sheets", laid({})],
	["3 × 4 sheets, filled", laid({ columnCount: 3, rowCount: 4 }, { placement: "fill" })],
	["A1 on A4", laid({ size: "a1" })],
	["70 × 100 cm on Letter", laid({ size: "poster70x100", overlap: 12.7 }, { paper: "letter" })],
	["edge to edge, no overlap", laid({ size: "a2", overlap: 0, margin: 0 })],
	["a hair of an overlap", laid({ size: "a2", overlap: 1 })],
	["a pattern over A2", laid({ size: "a2" }, { placement: "repeat" })],
	["as large as the picture", laid({ size: "picture" }, { pixelsPerInch: 40 })],
	["no larger than one sheet", laid({ size: "a5" })],
];

describe("layOutPrint with several sheets", () => {
	it.each(POSTERS)("shows every part of %s once it's glued", (_, { pages, poster, scale }) => {
		expect(poster).not.toBeNull();
		const { columnCount = 0, rowCount = 0, finished = { width: 0, height: 0 } } = poster ?? {};
		expect(pages).toHaveLength(columnCount * rowCount);
		const [ax, ay] = pages[0].artworks[0].matrix.slice(4);
		/** Where a sheet's part of the picture is on the finished poster. */
		const parts = pages.map(({ artworks: [{ matrix, clip }] }) => {
			// The same size on every sheet, and only moved from one to the next.
			expect(matrix.slice(0, 4)).toEqual([scale, 0, 0, scale]);
			const [dx, dy] = [ax - matrix[4], ay - matrix[5]];

			return {
				minX: clip.minX + dx,
				maxX: clip.maxX + dx,
				minY: clip.minY + dy,
				maxY: clip.maxY + dy,
			};
		});
		const [first, last] = [parts[0], parts[parts.length - 1]];
		expect((last.maxX - first.minX) / MM).toBeCloseTo(finished.width);
		expect((last.maxY - first.minY) / MM).toBeCloseTo(finished.height);
		parts.forEach((part, i) => {
			const right = (i + 1) % columnCount === 0 ? null : parts[i + 1];
			const below = parts[i + columnCount];

			if (right) {
				expect(right.minX).toBeLessThanOrEqual(part.maxX + 1e-6);
				expect(right.minY).toBeCloseTo(part.minY);
			}

			if (below) {
				expect(below.minY).toBeLessThanOrEqual(part.maxY + 1e-6);
				expect(below.minX).toBeCloseTo(part.minX);
			}
		});
	});

	it.each(POSTERS)("leaves no line or label to be seen on %s", (_, { pages, poster }) => {
		const columnCount = poster?.columnCount ?? 1;
		pages.forEach(({ artworks: [{ matrix, clip }], marks }, i) => {
			const right = (i + 1) % columnCount === 0 ? null : pages[i + 1];
			const below = pages[i + columnCount];
			/** What of this sheet no other lies over once it's glued as it should be. */
			const bare = {
				minX: clip.minX,
				minY: clip.minY,
				maxX: right
					? right.artworks[0].clip.minX + matrix[4] - right.artworks[0].matrix[4]
					: clip.maxX,
				maxY: below
					? below.artworks[0].clip.minY + matrix[5] - below.artworks[0].matrix[5]
					: clip.maxY,
			};
			// Nobody glues to the hair, so a strip wide enough keeps clear of its edge too.
			const slack = (strip: number) => (strip > 5 * MM ? 0.9 * MM : 0);
			const seen = {
				...bare,
				maxX: bare.maxX + slack(clip.maxX - bare.maxX),
				maxY: bare.maxY + slack(clip.maxY - bare.maxY),
			};

			for (const { path, lineWidth } of marks) {
				// Each line by itself: one down the left and one along the top are round everything.
				const runs = path.reduce<(typeof path)[]>((all, segment) => {
					if (segment[0] === "M" && lineWidth !== null) {
						all.push([]);
					}

					(all[all.length - 1] ?? all[all.push([]) - 1]).push(segment);

					return all;
				}, []);

				for (const run of runs) {
					const box = boxOf(run);
					const half = (lineWidth ?? 0) / 2 - 1e-6;
					expect(
						box.maxX + half <= seen.minX ||
							box.minX - half >= seen.maxX ||
							box.maxY + half <= seen.minY ||
							box.minY - half >= seen.maxY,
					).toBe(true);
				}
			}
		});
	});

	it("is as large as the sheets asked for cover, inside their margins and overlaps", () => {
		const { poster, paper } = laid({}, { placement: "fill" });
		expect(paper).toEqual({ width: expect.closeTo(297), height: expect.closeTo(210) });
		expect(poster).toMatchObject({ columnCount: 2, rowCount: 2 });
		expect(poster?.finished.width).toBeCloseTo((297 - 10) * 2 - 10);
		expect(poster?.finished.height).toBeCloseTo((210 - 10) * 2 - 10);
	});

	it("ends where a picture of another shape does, with no bare sheets", () => {
		const { poster, picture } = laid({ columnCount: 2, rowCount: 5 });
		expect(poster?.finished.width).toBeCloseTo(picture.width);
		expect(poster?.finished.height).toBeCloseTo(picture.height);
		expect(poster?.rowCount).toBeLessThan(5);
	});

	it("works out how many sheets a finished size takes, turned the way that takes fewest", () => {
		// 594 × 420 mm of 190 × 277 mm steps: four standing sheets across and two down, or 3 × 3 lying.
		const { poster, orientation, pages } = laid({ size: "a2" });
		expect(poster?.finished).toEqual({ width: expect.closeTo(594), height: expect.closeTo(420) });
		expect(orientation).toBe("portrait");
		expect(pages).toHaveLength(8);
		expect(laid({ size: "a2" }, { orientation: "landscape" }).pages).toHaveLength(9);
	});

	it("says which way the sheets lie without laying them out", () => {
		for (const size of ["sheets", "a2", "a1", "picture"]) {
			const settings = settingsOf({ size });
			expect(printOrientationOf(WIDE, settings)).toBe(
				layOutPrint(WIDE, settings, true).orientation,
			);
		}
	});

	it("still prints on a sheet that's all margin or overlap", () => {
		const { pages } = laid({ margin: 100, overlap: 100, size: "a5" }, { paper: "a6" });
		expect(pages.length).toBeGreaterThan(0);

		for (const { artworks } of pages) {
			const [{ clip }] = artworks;
			expect(clip.maxX - clip.minX).toBeGreaterThan(0);
			expect(clip.maxY - clip.minY).toBeGreaterThan(0);
		}
	});

	it("is one sheet as ever on paper as large as the picture", () => {
		const { poster, pages } = laid({}, { paper: "picture" });
		expect(poster).toBeNull();
		expect(pages).toHaveLength(1);
	});

	it("lays the sheets out in their rows, a little apart", () => {
		const layout = laid({ columnCount: 2, rowCount: 2 });
		const { width, height, places } = floorOf(layout);
		const [page] = layout.pages;
		expect(places).toHaveLength(4);
		expect(places[1].x).toBeGreaterThan(page.width);
		expect(places[2]).toEqual({ x: 0, y: expect.any(Number) });
		expect(width).toBeCloseTo(places[1].x + page.width);
		expect(height).toBeCloseTo(places[2].y + page.height);
	});
});
