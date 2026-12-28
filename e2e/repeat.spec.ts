import { act, expect, onCanvas, openEditor, read, test } from "./editor";

test("a selection is repeated round a point and in a row, with its group", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.openDoc({ ...s.doc, shapes: [], animation: { ...s.doc.animation, tracks: [] } }),
	);
	// A beam of two parts above the middle of the artboard, grouped.
	await page.keyboard.press("r");

	for (const [from, to] of [
		[
			[246, 60],
			[266, 120],
		],
		[
			[250, 130],
			[262, 150],
		],
	] as [number, number][][]) {
		const a = await onCanvas(page, from as [number, number]);
		const b = await onCanvas(page, to as [number, number]);
		await page.mouse.move(a.x, a.y);
		await page.mouse.down();
		await page.mouse.move(b.x, b.y, { steps: 4 });
		await page.mouse.up();
	}

	await page.keyboard.press("v");
	await page.keyboard.press("Control+a");
	await page.keyboard.press("Control+g");
	const object = page.getByRole("menuitem", { name: "Object" });
	await object.click();
	await page.getByRole("menuitem", { name: "Repeat…" }).click();
	const dialog = page.getByRole("dialog", { name: "Repeat" });
	await dialog.getByRole("textbox", { name: "Count" }).fill("4");
	await page.keyboard.press("Tab");
	await page.waitForTimeout(200);
	const steps = await read(page, (s) => s.past.length);
	await dialog.getByRole("button", { name: "Repeat", exact: true }).click();
	const made = await read(page, (s) => ({
		shapes: s.doc.shapes.length,
		groups: s.doc.groups.length,
		// Where each long bar's origin is on the page, and how it's turned.
		bars: s.doc.shapes
			.filter((shape) => Math.abs(shape.points[0].y - shape.points[2].y) > 40)
			.map((shape) => [
				Math.round(shape.origin[0] + shape.transform.x),
				Math.round(shape.origin[1] + shape.transform.y),
				shape.transform.rotation,
			]),
		selected: s.selection.shapeIds.length,
		steps: s.past.length,
	}));
	expect(made.shapes).toBe(8);
	expect(made.groups).toBe(4);
	// Four round the middle (256, 256), a quarter turn apart.
	expect(made.bars).toEqual([
		[256, 90, 0],
		[422, 256, 90],
		[256, 422, 180],
		[90, 256, 270],
	]);
	expect(made.selected).toBe(8);
	expect(made.steps).toBe(steps + 1);
	await page.waitForTimeout(200);

	// In a row: three more to the right of the top one.
	await page.keyboard.press("Control+z");
	await object.click();
	await page.getByRole("menuitem", { name: "Repeat…" }).click();
	await dialog.getByText("Row", { exact: true }).click();
	await dialog.getByRole("textbox", { name: "Count" }).fill("3");
	await dialog.getByRole("textbox", { name: "Step X" }).fill("50");
	await page.keyboard.press("Tab");
	await dialog.getByRole("button", { name: "Repeat", exact: true }).click();
	expect(
		await read(page, (s) =>
			s.doc.shapes
				.filter((shape) => Math.abs(shape.points[0].y - shape.points[2].y) > 40)
				.map((shape) => Math.round(shape.origin[0] + shape.transform.x)),
		),
	).toEqual([256, 306, 356]);
});

test("a repeat that stays live is stamps along a circle, the count a setting", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.openDoc({ ...s.doc, shapes: [], animation: { ...s.doc.animation, tracks: [] } }),
	);
	// A filled bar above the middle of the artboard.
	await page.keyboard.press("r");
	const a = await onCanvas(page, [246, 60]);
	const b = await onCanvas(page, [266, 120]);
	await page.mouse.move(a.x, a.y);
	await page.mouse.down();
	await page.mouse.move(b.x, b.y, { steps: 4 });
	await page.mouse.up();
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes[0].fill = { kind: "solid", color: "#ffcc00" };
		}),
	);
	await page.keyboard.press("v");
	const steps = await read(page, (s) => s.past.length);
	await page.getByRole("menuitem", { name: "Object" }).click();
	await page.getByRole("menuitem", { name: "Repeat…" }).click();
	const dialog = page.getByRole("dialog", { name: "Repeat" });
	await dialog.getByRole("textbox", { name: "Count" }).fill("4");
	await page.keyboard.press("Tab");
	await dialog.getByRole("switch", { name: "Stays live" }).click();
	await expect(dialog.getByRole("switch", { name: "Link copies" })).toBeDisabled();
	await dialog.getByRole("button", { name: "Repeat", exact: true }).click();
	const made = await read(page, (s) => {
		const bar = s.doc.shapes[0];
		const ring = s.doc.shapes.find((shape) => shape.name === "Repeat");

		return {
			count: s.doc.shapes.length,
			isBarHidden: bar.isHidden,
			stamps: ring?.stamps,
			isStroked: ring?.stroke.enabled,
			selected: s.selection.shapeIds,
			ringId: ring?.id,
			barId: bar.id,
			steps: s.past.length,
		};
	});
	expect(made.count).toBe(2);
	expect(made.isBarHidden).toBe(true);
	expect(made.stamps).toMatchObject({
		enabled: true,
		sourceId: made.barId,
		spread: "byCount",
		count: 4,
		turnsWithLine: true,
	});
	expect(made.isStroked).toBe(false);
	expect(made.selected).toEqual([made.ringId]);
	expect(made.steps).toBe(steps + 1);
	// The copies are where a made repeat puts them: the first on the bar, the next a quarter turn
	// round and lying across (only a bar turned a quarter reaches 445, 256).
	const selectsAt = async (at: [number, number]) => {
		await act(page, (s) => s.select({ ...s.selection, shapeIds: [] }));
		const spot = await onCanvas(page, at);
		await page.mouse.click(spot.x, spot.y);

		return read(page, (s) => s.selection.shapeIds);
	};

	for (const at of [
		[256, 70],
		[445, 256],
		[256, 440],
		[67, 256],
	] as [number, number][]) {
		expect(await selectsAt(at)).toEqual([made.ringId]);
	}

	expect(await selectsAt([445, 222])).toEqual([]);
});
