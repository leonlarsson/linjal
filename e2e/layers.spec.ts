import { act, expect, onCanvas, openEditor, read, test } from "./editor";

test("a text is found by the words it says", async ({ page }) => {
	await openEditor(page, "/template/neon-street");
	const total = await read(page, (s) => s.doc.shapes.length);
	await page.keyboard.press("Control+f");
	await page.keyboard.type("grilled");
	await expect(page.getByText(`1 of ${total}`)).toBeVisible();
	const row = page.locator("[data-layer-row]").filter({ hasText: "Fish words" }).first();
	await expect(row).toBeVisible();
	// Its row says the words beside the name, and gives them up before it spills when narrow.
	await expect(row.locator("[data-layer-words]")).toHaveText("GRILLED EEL");
	await act(page, (s) => s.setPreferences({ sidePanelWidth: 200 }));
	expect(await row.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(
		true,
	);
	await page.getByLabel("Search layers").blur();
	await page.keyboard.press("Control+k");
	await page.keyboard.type("grilled eel");
	await expect(page.getByRole("option", { name: /Fish words/ })).toBeVisible();
});

test("the layers are searched by name", async ({ page }) => {
	await openEditor(page, "/template/neon-street");
	const total = await read(page, (s) => s.doc.shapes.length);
	const named = await read(
		page,
		(s) => s.doc.shapes.filter((shape) => shape.name.toLowerCase().includes("lantern")).length,
	);
	// Only the rows in view are drawn, however many shapes there are.
	expect(await page.locator("[data-layer-row]").count()).toBeLessThan(80);

	await page.keyboard.press("Control+f");
	await expect(page.getByLabel("Search layers")).toBeFocused();
	await page.keyboard.type("lantern");
	await expect(page.getByText(`${named} of ${total}`)).toBeVisible();
	await page.getByRole("button", { name: "Select matching layers" }).click();
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(named);

	await page.getByLabel("Search layers").press("Escape");
	await expect(page.getByLabel("Search layers")).toHaveValue("");
});

test("a layer's row says whether it has keyframes or effects, and a folded group's says it for what's inside", async ({
	page,
}) => {
	await openEditor(page);
	const ids = await read(page, (s) => s.doc.shapes.slice(0, 2).map((shape) => shape.id));
	await act(
		page,
		(s, [first, second]: string[]) =>
			s.openDoc({
				...s.doc,
				shapes: s.doc.shapes
					.filter((shape) => shape.id === first || shape.id === second)
					.map((shape) => ({
						...shape,
						name: shape.id === first ? "Keyed" : "Looped",
						effects:
							shape.id === first
								? []
								: s.doc.shapes
										.flatMap((one) => one.effects)
										.slice(0, 1)
										.map((one) => ({ ...one, enabled: true })),
					})),
				animation: {
					...s.doc.animation,
					tracks: [
						{
							id: "t",
							shapeId: first,
							property: "opacity",
							keys: [{ id: "k", time: 0, value: 1, ease: "linear" }],
						},
					],
				},
			}),
		ids,
	);
	const rows = page.locator("[data-layer-row]");
	const markOf = (name: string) => rows.filter({ hasText: name }).getByRole("img");
	await expect(markOf("Keyed")).toHaveAccessibleName("Keyframes");
	await expect(markOf("Looped")).toHaveAccessibleName("Effects");
	await page.keyboard.press("Control+a");
	await page.keyboard.press("Control+g");
	const group = page.locator("[data-group-row]");
	const groupId = await read(page, (s) => s.doc.groups[0].id);
	await act(page, (s, id) => s.setGroupUnfolded(id as string, true), groupId);
	await expect(rows).toHaveCount(3);
	await expect(group.getByRole("img")).toHaveCount(0);
	await act(page, (s, id) => s.setGroupUnfolded(id as string, false), groupId);
	await expect(rows).toHaveCount(1);
	await expect(group.getByRole("img")).toHaveAccessibleName("Keyframes and effects in this group");
});

test("pointing at a layer outlines it on the canvas", async ({ page }) => {
	await openEditor(page, "/template/neon-street");
	await page.keyboard.press("Control+f");
	await page.keyboard.type("karaoke frame");
	const canvas = page.locator("canvas").first().locator("..");
	const seen = async () => (await canvas.screenshot()).toString("base64");
	// The pointer somewhere that outlines nothing, and the picture once it's drawn as fine as it gets.
	await page.mouse.move(5, 5);
	let plain = "";
	await expect
		.poll(async () => {
			const last = plain;
			plain = await seen();

			return plain === last;
		})
		.toBe(true);
	await page.locator("[data-layer-row]").filter({ hasText: "Karaoke frame" }).hover();
	await expect.poll(async () => (await seen()) === plain).toBe(false);
	await page.mouse.move(5, 5);
	await expect.poll(async () => (await seen()) === plain).toBe(true);
});

test("drawn shapes are told apart by number, and one name names several", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.openDoc({ ...s.doc, shapes: [], animation: { ...s.doc.animation, tracks: [] } }),
	);
	await page
		.getByRole("button", { name: /Rectangle/ })
		.first()
		.click();

	for (const y of [100, 200, 300]) {
		const from = await onCanvas(page, [100, y]);
		const to = await onCanvas(page, [300, y + 50]);
		await page.mouse.move(from.x, from.y);
		await page.mouse.down();
		await page.mouse.move(to.x, to.y, { steps: 3 });
		await page.mouse.up();
	}

	expect(await read(page, (s) => s.doc.shapes.map((shape) => shape.name))).toEqual([
		"Rectangle",
		"Rectangle 2",
		"Rectangle 3",
	]);
	await page.keyboard.press("v");
	await page.keyboard.press("Control+a");
	await page.locator("aside").getByRole("button", { name: "3 selected" }).click();
	const name = page.getByRole("textbox", { name: "Name" });
	await expect(name).toHaveValue("Rectangle");
	await name.fill("Band");
	await name.press("Enter");
	expect(await read(page, (s) => s.doc.shapes.map((shape) => shape.name))).toEqual([
		"Band 3",
		"Band 2",
		"Band 1",
	]);
	const steps = await read(page, (s) => s.past.length);
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes[0].name)).toBe("Rectangle");
	expect(await read(page, (s) => s.past.length)).toBe(steps - 1);
});
