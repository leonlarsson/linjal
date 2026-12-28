import { act, expect, openEditor, openTab, read, test } from "./editor";

test("the command palette runs commands and finds layers", async ({ page }) => {
	await openEditor(page, "/template/neon-street");
	const box = page.getByRole("combobox");
	await page.keyboard.press("Control+k");
	await expect(box).toBeFocused();
	await box.fill("crop to");
	await expect(page.getByRole("option")).toHaveCount(2);
	await page.keyboard.press("Enter");
	await expect.poll(() => read(page, (s) => s.preferences.cropsToArtboard)).toBe(true);
	expect(await read(page, (s) => s.dialog)).toBe(null);

	await page.getByRole("button", { name: "Search commands" }).click();
	await expect(box).toBeFocused();
	await box.fill("karaoke tubes");
	await expect(page.getByRole("option")).toHaveCount(2);
	await page.keyboard.press("Enter");
	await expect
		.poll(() =>
			read(page, (s) => s.doc.shapes.find((shape) => shape.id === s.selection.shapeIds[0])?.name),
		)
		.toBe("Karaoke tubes");

	await openTab(page, "Shape");
	await page.getByRole("button", { name: "Search commands" }).click();
	await box.fill("trim");
	await page.getByRole("option", { name: "Find “trim” in settings" }).click();
	const inspector = page.locator("aside");
	await expect(inspector.getByPlaceholder("Search settings")).toHaveValue("trim");
	await expect(inspector.getByText("Trim", { exact: true }).first()).toBeVisible();

	await page.keyboard.press("Control+k");
	await box.fill("near street");
	const option = page.getByRole("option", { name: "Near street" });
	await expect(option.first()).toContainText("Group");
	await page.keyboard.press("Enter");
	await expect.poll(() => read(page, (s) => s.selection.shapeIds.length)).toBeGreaterThan(10);
	await expect(page.locator("[data-group-row][data-selected]")).toContainText("Near street");
});

test("the editor's shortcuts stand down behind a dialog, and undoing works beside one", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) => s.select({ shapeIds: [s.doc.shapes[0].id] }));
	const state = () =>
		read(page, (s) => ({
			count: s.doc.shapes.length,
			tool: s.tool,
			editing: s.selection.editingId,
			selected: s.selection.shapeIds.length,
		}));
	const before = await state();

	await act(page, (s) => s.setDialog("export"));
	const dialog = page.getByRole("dialog", { name: "Export" });
	await dialog.getByRole("tab", { name: "GIF" }).click();
	const main = dialog.getByRole("button", { name: "Export GIF" });

	for (let i = 0; i < 25 && !(await main.evaluate((el) => el === document.activeElement)); i++) {
		await page.keyboard.press("Tab");
	}

	await expect(main).toBeFocused();

	for (const key of ["Delete", "Control+d", "p", "Control+a"]) {
		await page.keyboard.press(key);
	}

	expect(await state()).toEqual(before);
	// The Escape that closes it doesn't let go of what's selected as well.
	await page.keyboard.press("Escape");
	await expect(dialog).toHaveCount(0);
	expect(await state()).toEqual(before);
	await page.keyboard.press("Control+d");
	await expect.poll(async () => (await state()).count).toBe(before.count + 1);

	// Beside a dialog that shows its settings on the artwork, only undoing and zooming work.
	await act(page, (s) => s.setDialog("repeat"));
	const beside = page.getByRole("dialog");
	await beside.getByRole("button", { name: "Cancel" }).focus();
	await page.keyboard.press("Delete");
	expect((await state()).count).toBe(before.count + 1);
	await page.keyboard.press("Control+z");
	await expect.poll(async () => (await state()).count).toBe(before.count);
	await page.keyboard.press("Escape");
	await expect(beside).toHaveCount(0);

	// They're still listed while the list itself is what's open.
	await act(page, (s) => s.setDialog("keys"));
	await expect(page.getByRole("dialog").getByText("Toggle point editing")).toBeVisible();
	await expect(
		page.getByRole("dialog").getByText("Duplicate", { exact: true }).first(),
	).toBeVisible();
});

test("Ctrl+Z works in the editor with a slider just dragged", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.select({ ...s.selection, shapeIds: [s.doc.shapes[1]?.id].filter((id) => id !== undefined) }),
	);
	await page.getByRole("tab", { name: "Style" }).click();
	const box = await page.locator("input[type=range]").first().locator("xpath=..").boundingBox();

	if (!box) {
		throw new Error("no slider");
	}

	const steps = await read(page, (s) => s.past.length);
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2 + 25, box.y + box.height / 2, { steps: 4 });
	await page.mouse.up();
	expect(await read(page, (s) => s.past.length)).toBe(steps + 1);
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.past.length)).toBe(steps);
	await page.keyboard.press("Space");
	await expect.poll(() => read(page, (s) => s.isPlaying)).toBe(true);
	await page.keyboard.press("Space");
	await expect.poll(() => read(page, (s) => s.isPlaying)).toBe(false);
});

test("Space on a focused button or switch works that, and doesn't play", async ({ page }) => {
	await openEditor(page);
	const isPlaying = () => read(page, (s) => s.isPlaying);
	const autoSelect = page.getByRole("switch", { name: "Auto-select" });
	await expect(autoSelect).toBeChecked();
	await autoSelect.focus();
	await page.keyboard.press("Space");
	await expect(autoSelect).not.toBeChecked();
	expect(await isPlaying()).toBe(false);
	await page.getByRole("button", { name: "Export" }).first().focus();
	await page.keyboard.press("Space");
	await expect(page.getByRole("dialog", { name: "Export" })).toBeVisible();
	expect(await isPlaying()).toBe(false);
});
