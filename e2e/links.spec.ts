import { act, expect, onCanvas, openEditor, openTab, read, test } from "./editor";

test("linked copies change together, keep their own place, and can be unlinked", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) =>
		s.openDoc({ ...s.doc, shapes: [], animation: { ...s.doc.animation, tracks: [] } }),
	);
	await page.keyboard.press("r");
	const a = await onCanvas(page, [100, 100]);
	const b = await onCanvas(page, [160, 140]);
	await page.mouse.move(a.x, a.y);
	await page.mouse.down();
	await page.mouse.move(b.x, b.y, { steps: 4 });
	await page.mouse.up();
	await page.keyboard.press("v");

	await page.keyboard.press("Control+Alt+d");
	await page.keyboard.press("Control+Alt+d");
	expect(await read(page, (s) => s.doc.shapes.map((shape) => shape.transform.x))).toEqual([
		0, 12, 24,
	]);
	expect(await read(page, (s) => new Set(s.doc.shapes.map((shape) => shape.linkId)).size)).toBe(1);
	await expect(page.locator("[data-layer-linked]")).toHaveCount(3);
	await expect(page.locator("[data-linked-count]")).toHaveText("3");

	const steps = await read(page, (s) => s.past.length);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes[2].points[0].x -= 30;
			doc.shapes[2].stroke.width = 7;
		}),
	);
	const after = await read(page, (s) => ({
		xs: s.doc.shapes.map((shape) => shape.points[0].x),
		widths: s.doc.shapes.map((shape) => shape.stroke.width),
		places: s.doc.shapes.map((shape) => shape.transform.x),
		steps: s.past.length,
	}));
	expect(after.xs).toEqual([70, 70, 70]);
	expect(after.widths).toEqual([7, 7, 7]);
	expect(after.places).toEqual([0, 12, 24]);
	expect(after.steps).toBe(steps + 1);

	await openTab(page, "Style");
	const width = page.getByRole("textbox", { name: "Width", exact: true }).first();
	await width.fill("3");
	await width.press("Enter");
	expect(await read(page, (s) => s.doc.shapes.map((shape) => shape.stroke.width))).toEqual([
		3, 3, 3,
	]);

	await openTab(page, "Shape");
	await page.getByRole("button", { name: "Unlink", exact: true }).click();
	await openTab(page, "Style");
	await width.fill("9");
	await width.press("Enter");
	expect(await read(page, (s) => s.doc.shapes.map((shape) => shape.stroke.width))).toEqual([
		3, 3, 9,
	]);
	await expect(page.locator("[data-layer-linked]")).toHaveCount(2);

	await act(page, (s) =>
		s.select({
			shapeIds: [s.doc.shapes[0].id],
			pointIds: [],
			edgeIds: [],
			surfaceKeys: [],
			editingId: null,
		}),
	);
	await width.blur();
	await page.keyboard.press("Control+d");
	expect(await read(page, (s) => s.doc.shapes[3].linkId)).toBe(null);
});
