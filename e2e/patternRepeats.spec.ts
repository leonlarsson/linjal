import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";

import type { TPatternSettings } from "#/editor/patterns";

import { expect, test } from "./editor";

/** Opens the patterns page on a pattern whose picture is so large, as a link does. */
const openPattern = async (
	page: Page,
	pattern: Partial<TPatternSettings>,
	[width, height] = [256, 192],
) => {
	const picture = { v: 4, pattern, width, height };
	await page.goto("about:blank");
	await page.goto(`/patterns#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await expect(page.getByRole("button", { name: `${width} × ${height}` })).toBeVisible();
};

/** What an item of the Export menu saves. */
const saved = async (page: Page, item: RegExp) => {
	await page.getByRole("button", { name: "Export", exact: true }).click();
	const download = page.waitForEvent("download");
	await page.getByRole("menuitem", { name: item }).click();
	return readFile(await (await download).path());
};

const addressOf = (file: Buffer, type: "png" | "svg+xml") =>
	`data:image/${type};base64,${file.toString("base64")}`;

const COLORS = ["#0b132b", "#c2185b", "#3a506b", "#5bc0be"];

/** Any two of these are 255 apart in one of red, green and blue, so what's wrong can't be missed. */
const FAR_APART = { colors: ["#000000", "#ff0000", "#00ff00", "#0000ff"], lineColor: "#ffffff" };

/**
 * How far one pixel may be off. Not 0: a browser softens a shape's edge a little otherwise where
 * its canvas ends (up to about a quarter, measured with canvas calls alone).
 */
const SOFTENING = 100;

/** One of each way a tile is made to repeat, with whatever makes its seams hardest to get right. */
const TILES: Partial<TPatternSettings>[] = [
	{ kind: "hexagons", size: 40, coloring: "gradient", hasLines: true, lineWidth: 3 },
	{ kind: "cells", size: 50, stray: 0.7, coloring: "palette", hasLines: true, lineWidth: 2 },
	{ kind: "herringbone", size: 24, coloring: "palette", angle: 45 },
	{ kind: "stripes", size: 30, angle: 30, stray: 0.5, coloring: "tiled" },
	{ kind: "scales", size: 40, hasLines: true, lineWidth: 2, lineStyle: "dashed" },
	{ kind: "waves", size: 60, count: 6, hasLines: true, lineStyle: "dashed", lineWidth: 3 },
	{ kind: "contours", size: 80, stray: 0.5, variant: "bands", hasLines: true },
	{ kind: "flow", size: 24, stray: 0.6, lineWidth: 3, variant: "tapered" },
	{ kind: "confetti", size: 30, count: 40 },
	{ kind: "wash", size: 60, count: 5 },
];

/** The most any pixel differs between two by two of a tile and the same sheet drawn in one go. */
const worstOff = async (page: Page, pattern: Partial<TPatternSettings>, tile = pattern) => {
	await openPattern(page, tile);
	const png = addressOf(await saved(page, /^PNG (One tile, )?\d/), "png");
	return page.evaluate(
		async ({ png, pattern }) => {
			const [width, height] = [256, 192];
			const { DEFAULT_PATTERN, makePattern } = await import("/src/doc/patterns.ts" as string);
			const { newDoc } = await import("/src/doc/makers.ts" as string);
			const { buildDisplayList } = await import("/src/doc/displayList.ts" as string);
			const { drawDisplayList } = await import("/src/render/drawCanvas.ts" as string);
			const canvasOf = () => {
				const canvas = document.createElement("canvas");
				[canvas.width, canvas.height] = [width * 2, height * 2];
				return canvas.getContext("2d") as CanvasRenderingContext2D;
			};
			const box = { minX: 0, minY: 0, maxX: width, maxY: height };
			const doc = newDoc({
				width: width * 2,
				height: height * 2,
				...makePattern(
					{ ...DEFAULT_PATTERN, ...pattern, box },
					{ ...box, maxX: width * 2, maxY: height * 2 },
				),
			});
			const whole = canvasOf();
			drawDisplayList(whole, buildDisplayList(doc, 0), [1, 0, 0, 1, 0, 0], {
				clipsToArtboard: true,
			});
			const image = new Image();
			image.src = png;
			await image.decode();
			const tiled = canvasOf();
			for (const [x, y] of [
				[0, 0],
				[width, 0],
				[0, height],
				[width, height],
			]) {
				tiled.drawImage(image, x, y);
			}
			const [one, other] = [whole, tiled].map(
				(ctx) => ctx.getImageData(0, 0, width * 2, height * 2).data,
			);
			return one.reduce((most, value, i) => Math.max(most, Math.abs(value - other[i])), 0);
		},
		{ png, pattern },
	);
};

for (const tile of TILES) {
	test(`two by two tiles of ${tile.kind} are the sheet drawn in one go`, async ({ page }) => {
		const pattern = { ...FAR_APART, seed: 5, repeats: true, ...tile };
		expect(await worstOff(page, pattern)).toBeLessThan(SOFTENING);
	});
}

test("the same comparison finds a tile that's cut at its edges", async ({ page }) => {
	const pattern = { ...FAR_APART, ...TILES[1], seed: 5, repeats: true };
	expect(await worstOff(page, pattern, { ...pattern, repeats: false })).toBe(255);
});

test("tiles laid by a stylesheet leave no line between them, at any zoom", async ({
	browser,
	page,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	const pattern = { kind: "squares", size: 40, coloring: "facets", stray: 0.4 } as const;
	await openPattern(page, { colors: COLORS, seed: 5, repeats: true, ...pattern });
	const grounds = {
		png: `url(${addressOf(await saved(page, /^PNG One tile/), "png")})`,
		svg: `url(${addressOf(await saved(page, /^SVG/), "svg+xml")})`,
	};
	for (const deviceScaleFactor of [1, 2]) {
		const shown = await browser.newPage({
			viewport: { width: 600, height: 450 },
			deviceScaleFactor,
		});
		for (const [name, image] of Object.entries(grounds)) {
			for (const zoom of [0.9, 1, 1.1, 1.5]) {
				// Where anything shows through, what's behind it changes the picture.
				const over = async (color: string) => {
					await shown.setContent(
						`<style>body{margin:0;background:${color}}div{zoom:${zoom};height:${450 / zoom}px;background:${image} 0 0/256px 192px}</style><div></div>`,
					);
					return addressOf(await shown.screenshot(), "png");
				};
				const seen = [await over("#fff"), await over("#000")];
				const through = await page.evaluate(async (pictures) => {
					const [one, other] = await Promise.all(
						pictures.map(async (address) => {
							const image = new Image();
							image.src = address;
							await image.decode();
							const canvas = new OffscreenCanvas(image.width, image.height);
							const ctx = canvas.getContext("2d") as OffscreenCanvasRenderingContext2D;
							ctx.drawImage(image, 0, 0);
							return ctx.getImageData(0, 0, image.width, image.height).data;
						}),
					);
					return one.reduce((most, value, i) => Math.max(most, Math.abs(value - other[i])), 0);
				}, seen);
				// 1 of 255 is the browser rounding a tile that isn't a whole number of pixels there.
				expect(
					through,
					`${name} at ${zoom * 100}%, ${deviceScaleFactor}× screen`,
				).toBeLessThanOrEqual(1);
			}
		}
		await shown.close();
	}
});

test("a pattern is made a tile, looked at with its copies and saved as one", async ({ page }) => {
	await openPattern(page, { kind: "hexagons", size: 60, colors: COLORS, seed: 5 }, [512, 512]);
	const tiles = page.getByRole("button", { name: /^Tiles/ });
	await expect(tiles).toBeDisabled();
	const canvas = page.locator("canvas").first();
	const zoom = page.getByRole("button", { name: "Zoom", exact: true });
	const before = (await zoom.textContent()) ?? "";
	await page.getByRole("switch", { name: "Repeats" }).click();
	// It's seen three by three at once, so the zoom that fits it is another.
	await expect(tiles).toHaveText("Tiles · 3 × 3");
	await expect(zoom).not.toHaveText(before);
	await page.getByRole("button", { name: "Half-drop", exact: true }).click();
	// A whole number of cells goes into a tile, and it says at what size.
	await expect(page.getByText(/^60\.2 × 59\.1 px/)).toBeVisible();

	await tiles.click();
	await page.waitForTimeout(300);
	const without = await canvas.screenshot();
	await page.getByRole("switch", { name: "Tile edges" }).click();
	await expect.poll(async () => (await canvas.screenshot()).equals(without)).toBe(false);
	await page.getByRole("button", { name: "Fill", exact: true }).click();
	await expect(tiles).toHaveText("Tiles · Fill");
	await page.getByRole("button", { name: "One tile", exact: true }).click();
	await expect(page.getByRole("switch", { name: "Tile edges" })).toBeDisabled();
	await page.getByRole("button", { name: "3 × 3", exact: true }).click();
	await page.keyboard.press("Escape");

	// However it's looked at, what's saved is the tile, without its edges.
	const svg = (await saved(page, /^SVG/)).toString();
	expect(svg).toMatch(/^<svg[^>]* viewBox="0 0 512 512"/);
	// For what lays tiles in a grid only, a half-drop is a tile twice as wide.
	const straight = await saved(page, /^PNG of a straight tile/);
	expect([straight.readUInt32BE(16), straight.readUInt32BE(20)]).toEqual([1024, 512]);

	// A kind that can't says why, and is shown as it always was.
	await page.getByRole("tab", { name: "Tilings" }).click();
	await page.getByRole("button", { name: "Penrose" }).click();
	const repeats = page.getByRole("switch", { name: "Repeats" });
	await expect(repeats).toBeDisabled();
	await expect(repeats).not.toBeChecked();
	await expect(tiles).toBeDisabled();
	await page.getByText("Repeats", { exact: true }).hover();
	await expect(page.getByText("Penrose tiles never repeat.")).toBeVisible();
	// It comes back with a kind that can.
	await page.getByRole("button", { name: "Hexagons" }).click();
	await expect(repeats).toBeChecked();
});

test("a pattern is copied as CSS that draws it, and saved as a file where that's much", async ({
	page,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	const trigger = page.getByRole("button", { name: "Export", exact: true });
	const copied = async (starts: string) => {
		let text = "";
		// Tried again if another test's copy got onto the shared clipboard in between.
		await expect(async () => {
			await trigger.click();
			await page.getByRole("menuitem", { name: /^Copy as CSS/ }).click();
			await expect(trigger).toHaveAttribute("data-done", "true");
			text = await page.evaluate(() => navigator.clipboard.readText());
			expect(text.startsWith(starts)).toBe(true);
		}).toPass();
		return text;
	};
	await openPattern(page, { kind: "scales", size: 64, colors: COLORS, repeats: true }, [256, 256]);
	const css = await copied("background: #");
	await expect(page.getByText(/^A background of \d\.\d KB/).first()).toBeVisible();
	// Two scales across and four rows are alike, so one of them is all it takes.
	expect(css).toMatch(/ 0 0\/128px 64px;$/);
	const laid = await page.evaluate((rule) => {
		const box = document.createElement("div");
		box.style.cssText = rule;
		return [box.style.backgroundSize, box.style.backgroundRepeat, box.style.backgroundImage];
	}, css);
	expect(laid.slice(0, 2)).toEqual(["128px 64px", "repeat"]);
	expect(laid[2]).toContain("data:image/svg+xml,");

	// One that doesn't repeat covers what it's given to.
	await openPattern(page, { kind: "hexagons", size: 60, colors: COLORS });
	expect(await copied("background: #")).toMatch(/ center\/cover no-repeat;$/);

	// A fine one is large, and can be a file with a rule that points to it.
	const fine = { kind: "flow", variant: "tapered", size: 14, colors: COLORS } as const;
	await openPattern(page, { ...fine, repeats: true }, [800, 800]);
	await copied("background: #0b132b url(");
	await expect(page.getByText(/^It's \d+ KB, which is a lot/).first()).toBeVisible();
	const download = page.waitForEvent("download");
	await page.getByRole("button", { name: "Save as SVG instead" }).last().click();
	const file = await download;
	expect(file.suggestedFilename()).toBe("Flow.svg");
	expect((await readFile(await file.path())).toString()).toMatch(/^<svg xmlns=/);
	await expect
		.poll(() => page.evaluate(() => navigator.clipboard.readText()))
		.toBe('background: #0b132b url("Flow.svg") 0 0/800px 800px;');
});

test("a tile in the editor's dialog stays a pattern that can be changed", async ({ page }) => {
	await openPattern(
		page,
		{ kind: "hexagons", size: 60, colors: COLORS, repeats: true },
		[512, 512],
	);
	await page.getByRole("button", { name: "Open in editor" }).click();
	await page.waitForFunction(() => globalThis.__editorStore?.getState().doc.groups.length === 2);
	const pattern = await page.evaluate(() => {
		const { groups } = globalThis.__editorStore.getState().doc;
		return groups.map((group) => [group.pattern?.repeats ?? null, group.isClipped]);
	});
	expect(pattern).toEqual([
		[true, false],
		[null, true],
	]);
	// The whole pattern is one row in the layers, and it's changed as any other is.
	await page.locator("[data-group-name]", { hasText: "Hexagons" }).click();
	await page.keyboard.press("Shift+G");
	const dialog = page.getByRole("dialog", { name: "Change pattern" });
	await expect(dialog.getByRole("switch", { name: "Repeats" })).toBeChecked();
	await dialog.getByRole("switch", { name: "Repeats" }).click();
	await dialog.getByRole("button", { name: "Update" }).click();
	await page.waitForFunction(() => globalThis.__editorStore.getState().doc.groups.length === 1);
});
