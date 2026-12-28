import { act, expect, onCanvas, openEditor, openTab, read, test } from "./editor";

type TPage = Parameters<typeof openEditor>[0];

/** An empty artboard, a filled star at the top left and a straight line across from 100 to 400. */
const setUp = async (page: TPage) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes = [];
			doc.groups = [];
		}),
	);
	await page.locator("canvas").first().hover();
	await page.keyboard.press("s");
	const from = await onCanvas(page, [40, 40]);
	const to = await onCanvas(page, [80, 80]);
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(to.x, to.y, { steps: 5 });
	await page.mouse.up();
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes[0].fill = { kind: "solid", color: "#ffcc00" };
		}),
	);
	await page.keyboard.press("p");

	for (const at of [
		[100, 300],
		[400, 300],
	] as [number, number][]) {
		const spot = await onCanvas(page, at);
		await page.mouse.click(spot.x, spot.y);
		await page.waitForTimeout(350);
	}

	await page.keyboard.press("Escape");
	await page.keyboard.press("v");
	expect(await read(page, (s) => s.doc.shapes.map((shape) => shape.name))).toEqual([
		"Star",
		"Line",
	]);
};

const line = (page: TPage) =>
	read(page, (s) => {
		const shape = s.doc.shapes.find((each) => each.name === "Line");

		return shape ? { stamps: shape.stamps, isStroked: shape.stroke.enabled, id: shape.id } : null;
	});
const starId = (page: TPage) =>
	read(page, (s) => s.doc.shapes.find((shape) => shape.name === "Star")?.id ?? "");

test("a line takes copies of a shape along it, set in the panel, clicked, and expanded", async ({
	page,
}) => {
	await setUp(page);
	await page.keyboard.press("Control+a");
	await page.getByRole("menuitem", { name: "Object" }).click();
	await page.getByRole("menuitem", { name: "Stamp along line" }).click();
	// The line is stamped with the star, in its stroke's place, spaced a little wider than the star.
	const stamped = await line(page);
	expect(stamped?.stamps).toMatchObject({ enabled: true, sourceId: await starId(page) });
	expect(stamped?.isStroked).toBe(false);
	expect(stamped?.stamps.spacing).toBeGreaterThan(40);
	expect(await read(page, (s) => s.selection.shapeIds)).toEqual([stamped?.id]);

	// Set in the panel: three of them, sitting 40 to the right of the line (below it, going right).
	await openTab(page, "Style");
	const panel = page.locator("aside");
	await expect(panel.getByRole("combobox", { name: "Shape" })).toHaveText(/Star/);
	await panel.getByRole("button", { name: "Count" }).click();
	const count = panel.getByRole("textbox", { name: "Count" });
	await count.fill("3");
	await count.press("Enter");
	await panel.getByRole("button", { name: "More" }).first().click();
	const offset = panel.getByRole("textbox", { name: "Offset" });
	await offset.fill("40");
	await offset.press("Enter");
	expect((await line(page))?.stamps).toMatchObject({ spread: "byCount", count: 3, offset: 40 });

	// A click on a stamp, away from the line, takes the line.
	await act(page, (s) => s.select({ ...s.selection, shapeIds: [] }));
	const onStamp = await onCanvas(page, [250, 340]);
	await page.mouse.click(onStamp.x, onStamp.y);
	expect(await read(page, (s) => s.selection.shapeIds)).toEqual([stamped?.id]);

	// Expanded, each stamp is a linked copy of the star in a group of its own, and the line
	// keeps its stamps switched off.
	await page.getByRole("menuitem", { name: "Object" }).click();
	await page.getByRole("menuitem", { name: "Expand stamps" }).click();
	const made = await read(page, (s) => {
		const star = s.doc.shapes.find((shape) => shape.name === "Star");
		const group = s.doc.groups.find((each) => each.name === "Line stamps");
		const copies = s.doc.shapes.filter((shape) => shape.groupId === group?.id);

		return {
			count: copies.length,
			isLinked: copies.every((copy) => copy.linkId !== null && copy.linkId === star?.linkId),
			places: copies.map((copy) => [
				Math.round(copy.origin[0] + copy.transform.x),
				Math.round(copy.origin[1] + copy.transform.y),
			]),
		};
	});
	expect(made.count).toBe(3);
	// Where the stamps were drawn: the star's middle 40 below the line at its start, middle and end.
	expect(made.places.map(([x]) => x)).toEqual([100, 250, 400]);
	expect(made.places.every(([, y]) => Math.abs(y - 340) <= 3)).toBe(true);
	expect(made.isLinked).toBe(true);
	expect((await line(page))?.stamps.enabled).toBe(false);
	await page.keyboard.press("Control+z");
	expect((await line(page))?.stamps.enabled).toBe(true);
});

test("stamps take the stroke's place, and a shape is picked on the canvas", async ({ page }) => {
	await setUp(page);
	const pathId = (await line(page))?.id ?? "";
	await act(page, (s, id) => s.select({ ...s.selection, shapeIds: [id] }), pathId);
	await openTab(page, "Style");
	const panel = page.locator("aside");
	// Switched on with nothing chosen yet, the line keeps its stroke.
	await panel.getByRole("switch", { name: "Stamps" }).click();
	expect(await line(page)).toMatchObject({
		isStroked: true,
		stamps: { enabled: true, sourceId: "" },
	});
	await panel.getByRole("button", { name: "Pick on canvas" }).click();
	expect(await read(page, (s) => s.status)).toMatch(/Click the shape to stamp/);
	// The line itself can't be picked; the star can.
	const onLine = await onCanvas(page, [250, 300]);
	await page.mouse.click(onLine.x, onLine.y);
	expect((await line(page))?.stamps.sourceId).toBe("");
	await panel.getByRole("button", { name: "Pick on canvas" }).click();
	const onStar = await onCanvas(page, [60, 60]);
	await page.mouse.click(onStar.x, onStar.y);
	expect(await line(page)).toMatchObject({
		isStroked: false,
		stamps: { enabled: true, sourceId: await starId(page) },
	});
	expect(await read(page, (s) => s.selection.shapeIds)).toEqual([pathId]);
	// Switched off, the stroke comes back.
	await panel.getByRole("switch", { name: "Stamps" }).click();
	expect(await line(page)).toMatchObject({ isStroked: true, stamps: { enabled: false } });
});

test("the brush paints with a shape", async ({ page }) => {
	await setUp(page);
	await act(page, (s) => s.select({ ...s.selection, shapeIds: [] }));
	await openTab(page, "New shapes");
	const panel = page.locator("aside");
	await expect(panel.getByText("New shapes", { exact: true })).toBeVisible();
	await panel.getByRole("switch", { name: "Stamps" }).click();
	await panel.getByRole("combobox", { name: "Shape" }).click();
	await page.getByRole("option", { name: "Star" }).click();
	expect(
		await read(page, (s) => ({
			stamps: s.brush.stamps.sourceId,
			isStroked: s.brush.stroke.enabled,
		})),
	).toEqual({ stamps: await starId(page), isStroked: false });
	// Once the list has closed, so the tool's key reaches the editor.
	await expect(page.getByRole("listbox")).toHaveCount(0);
	// A line drawn now is stamped with the star.
	await page.locator("canvas").first().hover();
	await page.keyboard.press("b");
	const from = await onCanvas(page, [100, 420]);
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();

	for (let x = 120; x <= 420; x += 20) {
		const at = await onCanvas(page, [x, 420 + ((x / 20) % 2) * 6]);
		await page.mouse.move(at.x, at.y);
	}

	await page.mouse.up();
	const drawn = await read(page, (s) => {
		const shape = s.doc.shapes.at(-1);

		return {
			stamps: shape?.stamps.sourceId,
			isStamped: shape?.stamps.enabled,
			isStroked: shape?.stroke.enabled,
		};
	});
	expect(drawn).toEqual({ stamps: await starId(page), isStamped: true, isStroked: false });
	// And a click of the Dot tool, with nothing in hand, places one.
	await act(page, (s) =>
		s.select({ shapeIds: [], pointIds: [], edgeIds: [], surfaceKeys: [], editingId: null }),
	);
	await page.keyboard.press("d");
	const spot = await onCanvas(page, [250, 200]);
	await page.mouse.click(spot.x, spot.y);
	const placed = await read(page, (s) => {
		const shape = s.doc.shapes.at(-1);

		return {
			name: shape?.name,
			isStamped: shape?.stamps.enabled,
			showsDots: shape?.dots.enabled,
			pointCount: shape?.points.length,
		};
	});
	expect(placed).toEqual({ name: "Stamps", isStamped: true, showsDots: false, pointCount: 1 });
});
