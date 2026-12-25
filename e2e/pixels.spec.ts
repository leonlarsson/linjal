import type { Page } from "@playwright/test";

import { act, expect, openEditor, read, test } from "./editor";

/** Pixel pictures in the editor: the switch, drawing on one, and what an export makes of it. */

const openPixels = async (page: Page) => {
	await page.goto("/pixels");
	await expect.poll(() => new URL(page.url()).pathname).toBe("/editor");
	await expect.poll(() => read(page, (s) => s.isInPixels)).toBe(true);
};

/** Drags along places on the artboard. */
const drag = async (page: Page, places: [number, number][]) => {
	const box = await page.locator("canvas").first().boundingBox();
	const view = await read(page, (s) => s.view);
	const at = ([x, y]: [number, number]) =>
		[(box?.x ?? 0) + x * view.zoom + view.x, (box?.y ?? 0) + y * view.zoom + view.y] as const;
	await page.mouse.move(...at(places[0]));
	await page.mouse.down();
	for (const place of places.slice(1)) {
		await page.mouse.move(...at(place), { steps: 5 });
	}
	await page.mouse.up();
};

const switchTo = (page: Page, name: "Vector" | "Pixels") =>
	page.getByRole("button", { name, exact: true }).first().click();

test("the first stroke makes a picture, and each stroke is one undo step", async ({ page }) => {
	await openPixels(page);
	await drag(page, [
		[200, 200],
		[600, 300],
		[900, 200],
	]);
	const first = await read(page, (s) => [s.past.length, s.doc.shapes.length, s.preview]);
	expect(first).toEqual([1, 1, null]);
	const picture = await read(page, (s) => s.doc.shapes[0].pixels);
	expect([picture?.width, picture?.height]).toEqual([320, 180]);
	await drag(page, [
		[200, 500],
		[900, 500],
	]);
	expect(await read(page, (s) => s.past.length)).toBe(2);
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes[0].pixels)).toEqual(picture);
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(0);
});

test("Escape, Vector and a double click go between the two sets of tools", async ({ page }) => {
	await openPixels(page);
	await page.keyboard.press("r");
	await drag(page, [
		[200, 200],
		[600, 500],
	]);
	// What both kinds of drawing use stays in Pixels, and what's for vector shapes alone isn't there.
	await page.keyboard.press("p");
	expect(await read(page, (s) => [s.isInPixels, s.tool])).toEqual([true, "pixels"]);
	await page.keyboard.press("v");
	expect(await read(page, (s) => [s.isInPixels, s.tool])).toEqual([true, "select"]);
	await expect(page.locator('[data-mode="pixels"]')).toBeVisible();
	await expect(page.getByRole("button", { name: "Align left" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Unite" })).toHaveCount(0);
	await page.keyboard.press("Escape");
	expect(await read(page, (s) => [s.isInPixels, s.tool])).toEqual([false, "select"]);
	await expect(page.getByRole("button", { name: "Unite" })).toBeVisible();
	// The same key is the vector tool's again.
	await page.keyboard.press("r");
	expect(await read(page, (s) => s.tool)).toBe("rect");
	await page.keyboard.press("v");
	const box = await page.locator("canvas").first().boundingBox();
	const view = await read(page, (s) => s.view);
	await page.mouse.dblclick(
		(box?.x ?? 0) + 400 * view.zoom + view.x,
		(box?.y ?? 0) + 350 * view.zoom + view.y,
	);
	await expect.poll(() => read(page, (s) => s.isInPixels)).toBe(true);
	await switchTo(page, "Vector");
	await expect.poll(() => read(page, (s) => s.isInPixels)).toBe(false);
	await expect(page.getByRole("button", { name: "Edit pixels" })).toBeVisible();
});

test("a picture draws for everyone, and exports as sharp as it is", async ({ page, browser }) => {
	await openPixels(page);
	await page.keyboard.press("r");
	await drag(page, [
		[200, 200],
		[600, 500],
	]);
	const doc = await read(page, (s) => s.doc);
	const other = await browser.newPage();
	await openEditor(other);
	await act(other, (s, given) => s.openDoc(given), doc);
	// Nothing says there are pixel tools, yet the picture is there.
	await expect(other.getByRole("button", { name: "Vector", exact: true })).toHaveCount(0);
	const colors = await other.evaluate(async (given) => {
		const { exportDoc } = await import("/src/render/exports.ts" as string);
		const blob: Blob = await exportDoc(given, { format: "png", scale: 1, time: 0 });
		const picture = await createImageBitmap(blob);
		const canvas = new OffscreenCanvas(picture.width, picture.height);
		const context = canvas.getContext("2d");
		context?.drawImage(picture, 0, 0);
		const { data } = context?.getImageData(0, 0, picture.width, picture.height) ?? { data: [] };
		const found = new Set<string>();
		for (let i = 0; i < data.length; i += 4) {
			found.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
		}
		return found.size;
	}, doc);
	// The background and the one color painted: nothing in between.
	expect(colors).toBe(2);
	await other.close();
});
