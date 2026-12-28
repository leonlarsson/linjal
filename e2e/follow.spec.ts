import { act, expect, onCanvas, openEditor, openTab, read, test } from "./editor";

type TPage = Parameters<typeof openEditor>[0];

const drag = async (page: TPage, from: [number, number], to: [number, number]) => {
	const a = await onCanvas(page, from);
	const b = await onCanvas(page, to);
	await page.mouse.move(a.x, a.y);
	await page.mouse.down();
	await page.mouse.move(b.x, b.y, { steps: 5 });
	await page.mouse.up();
};

test("a shape is set to move along a line by clicking the line", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.openDoc({ ...s.doc, shapes: [], animation: { ...s.doc.animation, tracks: [] } }),
	);
	// An orbit, and a small moon off to the side.
	await page
		.getByRole("button", { name: /Ellipse/ })
		.first()
		.click();
	await drag(page, [56, 156], [456, 356]);
	await drag(page, [20, 20], [50, 50]);
	await page.keyboard.press("v");
	const [orbit, moon] = await read(page, (s) => s.doc.shapes.map((shape) => shape.id));
	expect(await read(page, (s) => s.selection.shapeIds)).toEqual([moon]);

	// Escape calls the pick off.
	await openTab(page, "Motion");
	await page.getByRole("button", { name: "Pick on canvas" }).click();
	await expect(page.getByText("Click the line to move along")).toBeVisible();
	await page.keyboard.press("Escape");
	expect(await read(page, (s) => s.doc.shapes[1].follow)).toBeNull();

	// A click on the orbit's line sets it, as one undo step, and keeps the moon selected.
	const steps = await read(page, (s) => s.past.length);
	await page.getByRole("button", { name: "Pick on canvas" }).click();
	const on = await onCanvas(page, [256, 156]);
	await page.mouse.move(on.x, on.y - 2);
	await page.mouse.move(on.x, on.y);
	await page.mouse.click(on.x, on.y);
	expect(await read(page, (s) => s.doc.shapes[1].follow?.lineId)).toBe(orbit);
	expect(await read(page, (s) => s.past.length)).toBe(steps + 1);
	expect(await read(page, (s) => s.selection.shapeIds)).toEqual([moon]);

	// How it rides is set in the panel.
	await page.getByRole("textbox", { name: "Laps" }).fill("3");
	await page.keyboard.press("Enter");
	await page.getByRole("switch", { name: "Turn with path" }).click();
	expect(await read(page, (s) => s.doc.shapes[1].follow)).toMatchObject({
		lapCount: 3,
		turnsWithLine: true,
	});
	// Halfway through one lap it's at the far side of the orbit.
	await act(page, (s) => s.setTime(s.doc.animation.duration / 6));

	// The panel names the line, and the line can be let go of.
	await expect(page.getByRole("combobox", { name: "Path" })).toHaveText(/Ellipse/);
	// Let go of, it stays where the line had it: its own place takes that up.
	const onPage = () =>
		read(page, (s) => {
			const shape = s.doc.shapes[1];

			return [shape.origin[0] + shape.transform.x, shape.origin[1] + shape.transform.y];
		});
	const before = await onPage();
	await page.getByRole("button", { name: "Release", exact: true }).click();
	expect(await read(page, (s) => s.doc.shapes[1].follow)).toBeNull();
	const after = await onPage();
	expect(Math.hypot(after[0] - before[0], after[1] - before[1])).toBeGreaterThan(50);
});

test("a group rides a line as one", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.openDoc({ ...s.doc, shapes: [], animation: { ...s.doc.animation, tracks: [] } }),
	);
	await page.keyboard.press("p");

	for (const point of [
		[60, 400],
		[450, 400],
	] as [number, number][]) {
		const at = await onCanvas(page, point);
		await page.mouse.click(at.x, at.y);
	}

	await page.keyboard.press("Enter");
	await page.keyboard.press("Escape");
	await page.keyboard.press("Escape");
	await page.keyboard.press("r");
	await drag(page, [100, 100], [160, 140]);
	await drag(page, [120, 150], [140, 190]);
	await page.keyboard.press("v");
	const ids = await read(page, (s) => s.doc.shapes.slice(1).map((shape) => shape.id));
	await act(
		page,
		(s, picked) =>
			s.select({ shapeIds: picked, pointIds: [], edgeIds: [], surfaceKeys: [], editingId: null }),
		ids,
	);
	await page.keyboard.press("Control+g");
	await openTab(page, "Motion");
	await page.getByRole("button", { name: "Pick on canvas" }).click();
	const on = await onCanvas(page, [300, 400]);
	await page.mouse.move(on.x, on.y - 2);
	await page.mouse.move(on.x, on.y);
	await page.mouse.click(on.x, on.y);
	expect(await read(page, (s) => s.doc.groups[0].follow?.lapCount)).toBe(1);
	expect(await read(page, (s) => s.doc.shapes.every((shape) => shape.follow === null))).toBe(true);
});

test("dragging what rides a line slides it along the line", async ({ page }) => {
	await openEditor(page, "/template/solar-system");
	const startBefore = await read(
		page,
		(s) => s.doc.groups.find((each) => each.name === "Earth")?.follow?.startShare,
	);
	const disc = await read(page, (s) => {
		const shape = s.doc.shapes.find((each) => each.name === "Earth");

		return shape
			? [shape.origin[0] + shape.transform.x, shape.origin[1] + shape.transform.y]
			: null;
	});
	expect(disc).not.toBe(null);
	const from = await onCanvas(page, disc as [number, number]);
	await page.keyboard.press("v");
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(from.x + 40, from.y + 4, { steps: 6 });
	await page.mouse.up();
	const after = await read(page, (s) => {
		const group = s.doc.groups.find((each) => each.name === "Earth");
		const shape = s.doc.shapes.find((each) => each.name === "Earth");

		return {
			start: group?.follow?.startShare,
			// Its own place hasn't changed: the line carries it.
			moved: shape ? [shape.transform.x, shape.transform.y] : null,
		};
	});
	expect(after.start).not.toBe(startBefore);
	expect(Math.abs((after.start ?? 0) - (startBefore ?? 0))).toBeLessThan(0.1);
	expect(after.moved).toEqual([0, 0]);
	// One undo puts it back.
	await page.keyboard.press("Control+z");
	expect(
		await read(page, (s) => s.doc.groups.find((each) => each.name === "Earth")?.follow?.startShare),
	).toBe(startBefore);
});

test("a path is chosen by name, and Ctrl while dragging takes a rider off its path", async ({
	page,
}) => {
	await openEditor(page, "/template/solar-system");
	await page
		.locator("[data-layer-row]")
		.filter({ hasText: /^Earth/ })
		.first()
		.click();
	const lineOf = () =>
		read(page, (s) => {
			const follow = s.doc.groups.find((each) => each.name === "Earth")?.follow;

			return follow
				? (s.doc.shapes.find((shape) => shape.id === follow.lineId)?.name ?? null)
				: null;
		});
	// By name: the list is searched as you type.
	await openTab(page, "Motion");
	const path = page.getByRole("combobox", { name: "Path" });
	await expect(path).toHaveText(/Earth's orbit/);
	await path.click();
	await expect(page.getByRole("option").first()).toBeVisible();
	await page.keyboard.type("mars's or");
	await expect(page.getByRole("option")).toHaveCount(1);
	await page.getByRole("option", { name: "Mars's orbit" }).click();
	expect(await lineOf()).toBe("Mars's orbit");
	// The list closes, and the keys are the editor's again.
	await expect(page.getByRole("option")).toHaveCount(0);
	await page.keyboard.press("Control+z");
	expect(await lineOf()).toBe("Earth's orbit");

	// Ctrl while dragging: off the path, and to where the pointer goes.
	const disc = await read(page, (s) => {
		const shape = s.doc.shapes.find((each) => each.name === "Earth");

		return shape ? [shape.origin[0], shape.origin[1]] : [0, 0];
	});
	const from = await onCanvas(page, disc as [number, number]);
	const steps = await read(page, (s) => s.past.length);
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.keyboard.down("Control");
	await page.mouse.move(from.x + 60, from.y - 90, { steps: 6 });
	await page.mouse.up();
	await page.keyboard.up("Control");
	const freed = await read(page, (s) => {
		const shape = s.doc.shapes.find((each) => each.name === "Earth");

		return {
			follow: s.doc.groups.find((each) => each.name === "Earth")?.follow ?? null,
			moved: shape ? [shape.transform.x, shape.transform.y] : null,
			zoom: s.view.zoom,
			steps: s.past.length,
		};
	});
	expect(freed.follow).toBeNull();
	// It went with the pointer, 60 across and 90 up on screen, give or take the first few pixels.
	expect((freed.moved?.[0] ?? 0) * freed.zoom).toBeGreaterThan(45);
	expect((freed.moved?.[1] ?? 0) * freed.zoom).toBeLessThan(-70);
	expect(freed.steps).toBe(steps + 1);
});

test("a rider leaves a trail, and its laps are eased", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.openDoc({ ...s.doc, shapes: [], animation: { ...s.doc.animation, tracks: [] } }),
	);
	await page
		.getByRole("button", { name: /Ellipse/ })
		.first()
		.click();
	await drag(page, [56, 156], [456, 356]);
	await drag(page, [20, 20], [50, 50]);
	await page.keyboard.press("v");
	await openTab(page, "Motion");
	await page.getByRole("button", { name: "Pick on canvas" }).click();
	const on = await onCanvas(page, [256, 156]);
	await page.mouse.move(on.x, on.y - 2);
	await page.mouse.click(on.x, on.y);
	const followNow = () => read(page, (s) => s.doc.shapes[1].follow);

	// Switched off, the trail is its header alone; its switch opens it.
	const length = page.getByRole("textbox", { name: "Size L" });
	await expect(length).toBeHidden();
	const steps = await read(page, (s) => s.past.length);
	await page.getByRole("switch", { name: "Trail" }).click();
	expect((await followNow())?.trail.enabled).toBe(true);
	expect(await read(page, (s) => s.past.length)).toBe(steps + 1);
	await length.fill("200");
	await page.keyboard.press("Enter");
	await page.locator("aside").getByRole("button", { name: "More" }).last().click();
	await page.getByRole("switch", { name: "Stretch with speed" }).click();
	expect((await followNow())?.trail).toMatchObject({
		length: 200,
		stretchesWithSpeed: true,
		tapers: true,
		fades: true,
	});

	// A named ease is picked from the list.
	await page.getByRole("combobox", { name: "Ease" }).click();
	await page.getByRole("option", { name: "Ease in and out" }).click();
	expect((await followNow())?.ease).toBe("easeInOut");

	// Custom opens the curve, which starts from the ease it had, and Apply keeps it.
	await page.getByRole("combobox", { name: "Ease" }).click();
	await page.getByRole("option", { name: "Custom" }).click();
	const dialog = page.getByRole("dialog", { name: "Easing curve" });
	await expect(dialog).toBeVisible();
	await expect(dialog.getByRole("textbox", { name: "Start X" })).toHaveValue("0.65");
	await dialog.getByRole("textbox", { name: "Start Y" }).fill("0.5");
	await page.keyboard.press("Enter");
	await dialog.getByRole("button", { name: "Apply" }).click();
	await expect(dialog).toBeHidden();
	expect(await followNow()).toMatchObject({ ease: "custom", easeCurve: [0.65, 0.5, 0.35, 1] });

	// One undo takes the curve back off.
	await page.keyboard.press("Control+z");
	expect((await followNow())?.ease).toBe("easeInOut");
});
