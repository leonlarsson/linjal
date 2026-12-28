import type { Page } from "@playwright/test";

import { act, expect, openEditor, read, test } from "./editor";

/** The picture on the clipboard: its size, and the color at its middle. */
const copiedPicture = (page: Page) =>
	page.evaluate(async () => {
		const [item] = await navigator.clipboard.read();

		if (!item?.types.includes("image/png")) {
			return null;
		}

		const image = await createImageBitmap(await item.getType("image/png"));
		const canvas = document.createElement("canvas");
		canvas.width = image.width;
		canvas.height = image.height;
		const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
		ctx.drawImage(image, 0, 0);
		const middle = ctx.getImageData(image.width / 2, image.height / 2, 1, 1).data;

		return { width: image.width, height: image.height, middle: [...middle] };
	});

/** An artboard that's red, turning blue halfway through its loop, of a size no other test has. */
const makeRedThenBlue = (page: Page, width: number, height: number) =>
	act(
		page,
		(s, size) =>
			s.commit((doc) => {
				doc.shapes = [];
				doc.groups = [];
				doc.width = size.width;
				doc.height = size.height;
				doc.background.color = "#ff0000";
				doc.animation.duration = 2;
				doc.animation.framesPerSecond = 10;
				doc.animation.tracks = [
					{
						id: "color",
						shapeId: "document",
						property: "background.color",
						keys: [
							{ id: "a", time: 0, value: "#ff0000", ease: "hold" },
							{ id: "b", time: 1, value: "#0000ff", ease: "hold" },
						],
					},
				];
			}),
		{ width, height },
	);

const RED = [255, 0, 0, 255];
const BLUE = [0, 0, 255, 255];

test.beforeEach(async ({ context }) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
});

test("the artboard at the playhead is copied as a PNG from the palette", async ({ page }) => {
	await openEditor(page);
	await makeRedThenBlue(page, 123, 77);
	await act(page, (s) => s.setTime(1.5));
	// Tried again if another test's copy got onto the shared clipboard in between.
	await expect(async () => {
		await page.keyboard.press("Control+k");
		await page.keyboard.type("copy as png");
		await page.keyboard.press("Enter");
		await expect
			.poll(() => copiedPicture(page), { timeout: 3000 })
			.toEqual({ width: 123, height: 77, middle: BLUE });
	}).toPass();
	await expect(page.getByText("123 × 77 px").first()).toBeVisible();

	await act(page, (s) => s.setTime(0));
	await expect(async () => {
		await page.keyboard.press("Control+k");
		await page.keyboard.type("copy as png");
		await page.keyboard.press("Enter");
		await expect
			.poll(() => copiedPicture(page), { timeout: 3000 })
			.toEqual({ width: 123, height: 77, middle: RED });
	}).toPass();
	// Copying changes nothing in the document.
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(0);
});

test("the export dialog copies the frame and scale picked in it, and only a PNG", async ({
	page,
}) => {
	await openEditor(page);
	await makeRedThenBlue(page, 131, 60);
	await act(page, (s) => s.setDialog("export"));
	const dialog = page.getByRole("dialog", { name: "Export" });
	await dialog.getByRole("tab", { name: "PNG" }).click();
	// The playhead is on red; the frame typed is a blue one.
	const frame = dialog.getByRole("textbox", { name: "Frame" });
	await frame.fill("12");
	await frame.press("Enter");
	await dialog.getByRole("combobox", { name: "Scale" }).click();
	await page.getByRole("option", { name: "2×" }).click();
	const button = dialog.getByRole("button", { name: "Copy as PNG" });
	await expect(async () => {
		await button.click();
		await expect(button).toHaveAttribute("data-done", "true");
		expect(await copiedPicture(page)).toEqual({ width: 262, height: 120, middle: BLUE });
	}).toPass();
	// The dialog stays, for a file as well.
	await expect(dialog).toBeVisible();
	await dialog.getByRole("tab", { name: "GIF" }).click();
	await expect(button).toBeDisabled();
});

test("a pattern is copied as a PNG from its Export menu", async ({ page }) => {
	await page.goto("/patterns/editor");
	const trigger = page.getByRole("button", { name: "Export", exact: true });
	await expect(async () => {
		await trigger.click();
		await page.getByRole("menuitem", { name: /^Copy as PNG/ }).click();
		await expect
			.poll(async () => (await copiedPicture(page))?.width, { timeout: 5000 })
			.toBeGreaterThan(1000);
	}).toPass();
	await expect(page.getByText("Copied as PNG").first()).toBeVisible();
});

test("a browser that won't take the picture says so, and nothing ticks", async ({ page }) => {
	await openEditor(page);
	await page.evaluate(() => {
		navigator.clipboard.write = () => Promise.reject(new Error("not allowed"));
	});
	await act(page, (s) => s.setDialog("export"));
	await page.getByRole("dialog").getByRole("tab", { name: "PNG" }).click();
	const button = page.getByRole("dialog").getByRole("button", { name: "Copy as PNG" });
	await button.click();
	await expect(page.getByText("Couldn't copy the picture").first()).toBeVisible();
	await expect(button).not.toHaveAttribute("data-done", "true");
});
