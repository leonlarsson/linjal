import type { Page } from "@playwright/test";

import { act, expect, onCanvas, openEditor, read, test } from "./editor";

/** Drags from one place on the page to another, in document space as it is when the drag begins. */
const dragOnPage = async (
	page: Page,
	from: [number, number],
	to: [number, number],
	keys: string[] = [],
) => {
	const start = await onCanvas(page, from);
	const end = await onCanvas(page, to);
	await page.mouse.move(start.x, start.y);

	for (const key of keys) {
		await page.keyboard.down(key);
	}

	await page.mouse.down();
	await page.mouse.move((start.x + end.x) / 2, (start.y + end.y) / 2);
	await page.mouse.move(end.x, end.y);
	await page.mouse.up();

	for (const key of keys) {
		await page.keyboard.up(key);
	}
};

const sizeOf = (page: Page) => read(page, (s) => [s.doc.width, s.doc.height]);

/** Where the first shape is on screen: what's drawn should hold still while the artboard changes. */
const firstShapeOnScreen = (page: Page) =>
	read(page, (s) => {
		const { transform, points } = s.doc.shapes[0];

		return [
			(points[0].x + transform.x) * s.view.zoom + s.view.x,
			(points[0].y + transform.y) * s.view.zoom + s.view.y,
		].map((value) => Math.round(value * 100) / 100);
	});

test("the Artboard tool drags edges and corners, as one step to undo", async ({ page }) => {
	await openEditor(page);
	await page.keyboard.press("Shift+O");
	expect(await read(page, (s) => s.tool)).toBe("artboard");
	const before = await firstShapeOnScreen(page);

	await dragOnPage(page, [512, 200], [600, 230], ["Control"]);
	expect(await sizeOf(page)).toEqual([600, 512]);
	expect(await firstShapeOnScreen(page)).toEqual(before);

	// The top left corner: the artwork moves in the document, not on screen.
	await dragOnPage(page, [0, 0], [-40, -20], ["Control"]);
	expect(await sizeOf(page)).toEqual([640, 532]);
	expect(await firstShapeOnScreen(page)).toEqual(before);

	await page.keyboard.press("Control+z");
	expect(await sizeOf(page)).toEqual([600, 512]);
	expect(await firstShapeOnScreen(page)).toEqual(before);
	await page.keyboard.press("Control+z");
	expect(await sizeOf(page)).toEqual([512, 512]);
	await page.keyboard.press("Control+Shift+z");
	await page.keyboard.press("Control+Shift+z");
	expect(await sizeOf(page)).toEqual([640, 532]);
	expect(await firstShapeOnScreen(page)).toEqual(before);
});

test("Shift keeps the proportion, Alt resizes from the center, and Escape drops a drag", async ({
	page,
}) => {
	await openEditor(page);
	await page.keyboard.press("Shift+O");
	await dragOnPage(page, [512, 512], [612, 530], ["Shift", "Control"]);
	const [width, height] = await sizeOf(page);
	expect(width).toBe(height);
	expect(width).toBeGreaterThan(512);
	await page.keyboard.press("Control+z");

	await dragOnPage(page, [512, 256], [532, 256], ["Alt", "Control"]);
	expect(await sizeOf(page)).toEqual([552, 512]);
	await page.keyboard.press("Control+z");

	const from = await onCanvas(page, [512, 256]);
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(from.x + 50, from.y);
	await page.keyboard.press("Escape");
	await page.mouse.move(from.x + 80, from.y);
	await page.mouse.up();
	expect(await sizeOf(page)).toEqual([512, 512]);
});

test("a drag inside moves the artboard over the artwork, and a click changes nothing", async ({
	page,
}) => {
	await openEditor(page);
	await page.keyboard.press("Shift+O");
	const before = await firstShapeOnScreen(page);
	const stored = await read(page, (s) => s.past.length);
	const at = await onCanvas(page, [100, 100]);
	await page.mouse.click(at.x, at.y);
	expect(await read(page, (s) => s.past.length)).toBe(stored);

	const x = await read(page, (s) => s.doc.shapes[0].points[0].x + s.doc.shapes[0].transform.x);
	await dragOnPage(page, [100, 100], [130, 100], ["Control"]);
	expect(await sizeOf(page)).toEqual([512, 512]);
	expect(await firstShapeOnScreen(page)).toEqual(before);
	const moved = await read(page, (s) => s.doc.shapes[0].points[0].x + s.doc.shapes[0].transform.x);
	expect(moved).toBeCloseTo(x - 30, 3);
});

test("a typed size grows away from the anchor, and is one step to undo", async ({ page }) => {
	await openEditor(page);
	const panel = page.locator("aside");
	const xOf = () => read(page, (s) => s.doc.shapes[0].points[0].x + s.doc.shapes[0].transform.x);
	const x = await xOf();
	const widthBox = panel.getByRole("textbox", { name: "Size W" });

	await widthBox.click();
	await widthBox.pressSequentially("1000");
	await page.keyboard.press("Enter");
	expect(await sizeOf(page)).toEqual([1000, 512]);
	expect(await xOf()).toBeCloseTo(x + 244, 3);
	await page.getByRole("button", { name: "Undo" }).click();
	expect(await sizeOf(page)).toEqual([512, 512]);
	expect(await xOf()).toBeCloseTo(x, 6);

	await panel.getByRole("radio", { name: "Left", exact: true }).click();
	await widthBox.click();
	await widthBox.pressSequentially("1000");
	await page.keyboard.press("Enter");
	expect(await xOf()).toBeCloseTo(x, 6);
});

test("Scale artwork makes the drawing larger with the artboard, both sides together", async ({
	page,
}) => {
	await openEditor(page);
	const panel = page.locator("aside");
	const widthOf = () =>
		read(page, (s) => s.doc.shapes.find((one) => one.stroke.enabled)?.stroke.width);
	const width = (await widthOf()) ?? 0;
	await panel.getByRole("switch", { name: "Scale artwork" }).click();
	const box = panel.getByRole("textbox", { name: "Size W" });
	await box.click();
	await box.pressSequentially("1024");
	await page.keyboard.press("Enter");
	expect(await sizeOf(page)).toEqual([1024, 1024]);
	expect(await widthOf()).toBeCloseTo(width * 2, 6);

	// Changing how it's resized leaves what was done as it is, and the next size goes from there.
	await panel.getByRole("switch", { name: "Scale artwork" }).click();
	await box.click();
	await box.pressSequentially("1200");
	await page.keyboard.press("Enter");
	expect(await sizeOf(page)).toEqual([1200, 1024]);
	expect(await widthOf()).toBeCloseTo(width * 2, 6);
});

test("the artboard fits the artwork and the selection from the Object menu", async ({ page }) => {
	await openEditor(page);
	const before = await firstShapeOnScreen(page);
	const resizeTo = async (name: string) => {
		await page.getByRole("menuitem", { name: "Object", exact: true }).click();
		await page.getByRole("menuitem", { name: "Artboard", exact: true }).click();
		await page.getByRole("menuitem", { name, exact: true }).click();
	};
	await resizeTo("Resize to artwork");
	const [width, height] = await sizeOf(page);
	expect(width).toBeLessThan(512);
	expect(height).toBeLessThan(512);
	expect(await firstShapeOnScreen(page)).toEqual(before);

	await act(page, (s) => {
		const gem = s.doc.shapes.find((shape) => shape.name === "Gem");
		s.select({ shapeIds: gem ? [gem.id] : [] });
	});
	await resizeTo("Resize to selection");
	const [gemWidth, gemHeight] = await sizeOf(page);
	expect(gemWidth).toBeLessThan(width);
	expect(gemHeight).toBeLessThan(height);
	expect(await firstShapeOnScreen(page)).toEqual(before);
});

/**
 * The biggest thing resizing promises: that the picture is the same one. Every template, and a
 * document with a bit of every feature, scaled and compared with the original exported at that
 * scale; and put on a larger artboard, with the part that was there before compared with it.
 */
test("a resized document exports the same picture, pixel by pixel", async ({ page }) => {
	test.setTimeout(240_000);
	await openEditor(page);
	const results = await page.evaluate(async () => {
		// Paths the dev server serves, which TypeScript knows nothing of.
		const load = (path: string) => import(/* @vite-ignore */ path);
		const { STARTERS } = await load("/src/doc/starters/index.ts");
		const { everything } = await load("/src/doc/patterns/shared/pictureTesting.ts");
		const { scaleDoc } = await load("/src/doc/scaleDoc.ts");
		const { withArtboard } = await load("/src/doc/artboard.ts");
		const { exportDoc } = await load("/src/render/exports/index.ts");
		const pixelsOf = async (doc: unknown, scale: number, time: number) => {
			const blob = await exportDoc(doc, { format: "png", scale, time });
			const picture = await createImageBitmap(blob);
			const canvas = new OffscreenCanvas(picture.width, picture.height);
			const ctx = canvas.getContext("2d", { willReadFrequently: true });
			ctx?.drawImage(picture, 0, 0);

			return ctx?.getImageData(0, 0, picture.width, picture.height) as ImageData;
		};
		/** The share of pixels that differ to the eye, and by how much all of them do on average. */
		const compare = (a: ImageData, b: ImageData, left = 0, top = 0) => {
			let off = 0;
			let sum = 0;

			for (let y = 0; y < a.height; y++) {
				for (let x = 0; x < a.width; x++) {
					const i = (y * a.width + x) * 4;
					const j = ((y + top) * b.width + x + left) * 4;
					let most = 0;

					for (let c = 0; c < 4; c++) {
						most = Math.max(most, Math.abs(a.data[i + c] - b.data[j + c]));
					}

					sum += most;
					off += most > 24 ? 1 : 0;
				}
			}

			const count = a.width * a.height;

			return { off: off / count, mean: sum / count };
		};
		const docs = [
			...STARTERS.map((starter: { name: string; create: () => unknown }) => ({
				name: starter.name,
				doc: starter.create(),
			})),
			{ name: "A bit of everything", doc: everything() },
		];
		const found: { name: string; how: string; off: number; mean: number; isSameSize: boolean }[] =
			[];

		for (const { name, doc } of docs) {
			const time = Math.round(doc.animation.duration * 0.37 * 24) / 24;
			// No larger than a screen, so a template 1920 wide doesn't take a minute.
			const by = Math.max(doc.width, doc.height) > 1000 ? 0.5 : 2;
			const wanted = await pixelsOf(doc, by, time);
			const scaled = await pixelsOf(scaleDoc(doc, by).doc, 1, time);
			found.push({
				name,
				how: `×${by}`,
				isSameSize: wanted.width === scaled.width && wanted.height === scaled.height,
				...compare(wanted, scaled),
			});
			// The background's own pattern is the artboard's, laid from its corner, so it's left out.
			const plain = { ...doc, background: { ...doc.background, pattern: "none" } };
			const box = { minX: -48, minY: -32, maxX: doc.width + 20, maxY: doc.height + 10 };
			const grown = await pixelsOf(withArtboard(plain, box).doc, 1, time);
			found.push({
				name,
				how: "grown",
				isSameSize: true,
				...compare(await pixelsOf(plain, 1, time), grown, 48, 32),
			});
		}

		return found;
	});
	expect(results.filter((one) => !one.isSameSize)).toEqual([]);
	expect(results.filter((one) => one.off > 0.0005 || one.mean > 0.5)).toEqual([]);
});

test("a large size picked for the artboard is all in view, a tiny one is brought close, and one that fits leaves the zoom", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) => s.select({ ...s.selection, shapeIds: [] }));
	const pick = async (name: string) => {
		await page.getByRole("combobox", { name: "Preset" }).click();
		await page.getByRole("option", { name, exact: true }).click();
	};
	const look = () =>
		read(page, ({ view, doc, viewportSize }) => ({
			zoom: view.zoom,
			isAllInView:
				view.x >= 0 &&
				view.y >= 0 &&
				view.x + doc.width * view.zoom <= viewportSize.width &&
				view.y + doc.height * view.zoom <= viewportSize.height,
		}));
	const before = await look();
	expect(before.isAllInView).toBe(true);
	await pick("256 × 256");
	expect((await look()).zoom).toBe(before.zoom);
	await pick("1080 × 1920");
	const after = await look();
	expect(after.isAllInView).toBe(true);
	expect(after.zoom).toBeLessThan(before.zoom);
	// From there a small one would be a speck, so it's brought closer.
	await pick("64 × 64");
	expect((await look()).isAllInView).toBe(true);
	expect((await look()).zoom).toBeGreaterThan(1);
});
