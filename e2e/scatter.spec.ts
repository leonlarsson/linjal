import { act, expect, onCanvas, openEditor, read, test } from "./editor";

test("dots are scattered inside a shape and along a line, shown before they're made", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) =>
		s.openDoc({ ...s.doc, shapes: [], animation: { ...s.doc.animation, tracks: [] } }),
	);
	// Nothing selected: the command is there, greyed out.
	const object = page.getByRole("menuitem", { name: "Object" });
	await object.click();
	await expect(page.getByRole("menuitem", { name: "Scatter dots…" })).toBeDisabled();
	await page.keyboard.press("Escape");

	await page
		.getByRole("button", { name: /Ellipse/ })
		.first()
		.click();
	const a = await onCanvas(page, [106, 156]);
	const b = await onCanvas(page, [406, 356]);
	await page.mouse.move(a.x, a.y);
	await page.mouse.down();
	await page.mouse.move(b.x, b.y, { steps: 5 });
	await page.mouse.up();
	await page.keyboard.press("v");
	const ellipse = await read(page, (s) => s.doc.shapes[0].id);

	// Inside the ellipse, in three sizes.
	await object.click();
	await page.getByRole("menuitem", { name: "Scatter dots…" }).click();
	const dialog = page.getByRole("dialog", { name: "Scatter dots" });
	await dialog.getByRole("textbox", { name: "Dots" }).fill("90");
	await dialog.getByRole("textbox", { name: "Sizes" }).fill("3");
	await page.keyboard.press("Tab");
	await page.waitForTimeout(200);
	const steps = await read(page, (s) => s.past.length);
	await dialog.getByRole("button", { name: "Scatter", exact: true }).click();
	const inside = await read(page, (s) => ({
		names: s.doc.shapes.slice(1).map((shape) => shape.name),
		count: s.doc.shapes.slice(1).reduce((sum, shape) => sum + shape.points.length, 0),
		sizes: s.doc.shapes.slice(1).map((shape) => shape.dots.size),
		// Every dot within the ellipse: centre 256, 256, radii 150 and 100.
		areIn: s.doc.shapes
			.slice(1)
			.every((shape) =>
				shape.points.every(
					(point) => ((point.x - 256) / 151) ** 2 + ((point.y - 256) / 101) ** 2 <= 1,
				),
			),
		group: s.doc.groups.map((group) => group.name),
		steps: s.past.length,
	}));
	expect(inside.count).toBe(90);
	expect(inside.names).toEqual(["Dots", "Dots 2", "Dots 3"]);
	expect(new Set(inside.sizes).size).toBe(3);
	expect(inside.areIn).toBe(true);
	expect(inside.group).toEqual(["Scatter"]);
	expect(inside.steps).toBe(steps + 1);

	// Along its line, within the spread.
	await act(
		page,
		(s, id) =>
			s.select({ shapeIds: [id], pointIds: [], edgeIds: [], surfaceKeys: [], editingId: null }),
		ellipse,
	);
	await object.click();
	await page.getByRole("menuitem", { name: "Scatter dots…" }).click();
	await dialog
		.getByRole("radio", { name: "Along line" })
		.or(dialog.getByRole("button", { name: "Along line" }))
		.click();
	await dialog.getByRole("textbox", { name: "Dots" }).fill("60");
	await dialog.getByRole("textbox", { name: "Spread" }).fill("10");
	await page.keyboard.press("Tab");
	await page.waitForTimeout(200);
	await dialog.getByRole("button", { name: "Scatter", exact: true }).click();
	const ring = await read(page, (s) => {
		const shape = s.doc.shapes[s.doc.shapes.length - 1];
		const off = shape.points.map((point) =>
			Math.abs(Math.hypot((point.x - 256) / 150, (point.y - 256) / 100) - 1),
		);

		return { count: shape.points.length, worst: Math.max(...off) };
	});
	expect(ring.count).toBe(60);
	// Ten pixels either side of a line a hundred from the middle at its nearest.
	expect(ring.worst).toBeLessThan(0.12);
});
