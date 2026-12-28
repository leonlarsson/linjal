import type { Page } from "@playwright/test";

import { act, expect, openEditor, read, showsAllPatternSettings, test } from "./editor";

/** What has the keyboard: what it's called, or null for nothing. */
const focused = (page: Page) =>
	page.evaluate(() => {
		const { activeElement } = document;

		return activeElement === document.body
			? null
			: (activeElement?.getAttribute("aria-label") ?? activeElement?.textContent ?? "");
	});

/** Presses F6 until the keyboard is in a part of the window. */
const goTo = async (page: Page, part: string) => {
	for (let i = 0; i < 9; i++) {
		await page.keyboard.press("F6");

		if (await page.evaluate((selector) => !!document.activeElement?.closest(selector), part)) {
			return;
		}
	}

	throw new Error(`F6 never came to ${part}`);
};

test("the editor is worked with the keyboard alone: drawing, selecting, layers", async ({
	page,
}) => {
	await openEditor(page);
	// Tab goes through the page as anywhere, and never into nothing.
	const stops = new Set<string | null>();

	for (let i = 0; i < 8; i++) {
		await page.keyboard.press("Tab");
		stops.add(await focused(page));
	}

	expect(stops.size).toBeGreaterThan(6);
	expect(stops).not.toContain(null);

	// On the canvas the arrow keys move a crosshair: Shift+Enter holds the button down for a drag.
	await goTo(page, "canvas");
	const before = await read(page, (s) => s.doc.shapes.length);
	await page.keyboard.press("r");
	await page.keyboard.press("Shift+Enter");

	for (let i = 0; i < 6; i++) {
		await page.keyboard.press("Shift+ArrowRight");
		await page.keyboard.press("Shift+ArrowDown");
	}

	await page.keyboard.press("Enter");
	await expect.poll(() => read(page, (s) => s.doc.shapes.length)).toBe(before + 1);
	const drawn = await read(page, (s) => s.selection.shapeIds);
	expect(drawn).toHaveLength(1);

	// With the Select tool they nudge what's selected, and Enter goes into its points.
	await page.keyboard.press("v");
	const placeOf = () =>
		read(page, (s) => s.doc.shapes.find(({ id }) => id === s.selection.shapeIds[0])?.transform.x);
	const from = (await placeOf()) ?? 0;
	await page.keyboard.press("ArrowRight");
	expect(await placeOf()).toBe(from + 1);
	await page.keyboard.press("Enter");
	expect(await read(page, (s) => s.selection.editingId)).toBe(drawn[0]);
	await page.keyboard.press("Escape");

	// In the layers they go from row to row, and what's deleted hands the keyboard to the next.
	await goTo(page, "[data-layer-row]");
	const first = await focused(page);
	await page.keyboard.press("ArrowDown");
	const second = await focused(page);
	expect(second).not.toBe(first);
	await page.keyboard.press("Enter");
	await page.keyboard.press("Delete");
	await expect.poll(() => read(page, (s) => s.doc.shapes.length)).toBe(before);
	await expect.poll(() => focused(page)).not.toBeNull();
	expect(await page.evaluate(() => !!document.activeElement?.closest("[data-layer-row]"))).toBe(
		true,
	);
});

test("after a press of the mouse, Tab still goes in and out of a shape's points", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) => s.select({ shapeIds: [s.doc.shapes[1].id] }));
	const canvas = await page.locator("canvas").first().boundingBox();
	await page.mouse.click((canvas?.x ?? 0) + 4, (canvas?.y ?? 0) + 4, { button: "middle" });
	await act(page, (s) => s.select({ shapeIds: [s.doc.shapes[1].id] }));
	await page.keyboard.press("Tab");
	expect(await read(page, (s) => s.selection.editingId)).not.toBeNull();
	await page.keyboard.press("Tab");
	expect(await read(page, (s) => s.selection.editingId)).toBeNull();
});

test("shortcuts of one key alone can be switched off", async ({ page }) => {
	await openEditor(page);
	await page.keyboard.press("p");
	expect(await read(page, (s) => s.tool)).toBe("pen");
	await act(page, (s) => s.setPreferences({ usesSingleKeys: false }));
	await page.keyboard.press("v");
	expect(await read(page, (s) => s.tool)).toBe("pen");
	await page.keyboard.press("Control+a");
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBeGreaterThan(0);
});

/** The controls on show that nothing names, as a screen reader would list them. */
const nameless = async (page: Page) =>
	(await page.locator("body").ariaSnapshot())
		.split("\n")
		.map((line) => line.trim())
		.filter((line) =>
			/^- (button|link|textbox|combobox|slider|checkbox|switch|radio|tab|menuitem|spinbutton|dialog|img|application)( \[[^\]]*\])*:?$/.test(
				line,
			),
		);

test("every control of every page and dialog has a name", async ({ page }) => {
	test.slow();
	await openEditor(page, "/", true);
	expect(await nameless(page), "start page").toEqual([]);
	await expect(page.locator("h1")).toHaveCount(1);

	await openEditor(page);
	await act(page, (s) => s.select({ shapeIds: [s.doc.shapes[1].id] }));

	for (const tab of ["shape", "style", "motion", "effects"] as const) {
		await act(page, (s, inspectorTab) => s.setPreferences({ inspectorTab }), tab);
		expect(await nameless(page), `editor, ${tab}`).toEqual([]);
	}

	await expect(page.locator("h1")).toHaveCount(1);

	for (const dialog of [
		"new",
		"export",
		"keys",
		"guide",
		"about",
		"preferences",
		"text",
	] as const) {
		await act(page, (s, name) => s.setDialog(name), dialog);
		await page.getByRole("dialog").first().waitFor();
		expect(await nameless(page), `dialog, ${dialog}`).toEqual([]);
		await act(page, (s) => s.setDialog(null));
		await expect(page.getByRole("dialog")).toHaveCount(0);
	}

	await showsAllPatternSettings(page, "animate");

	for (const path of ["/patterns/editor", "/patterns/weave", "/patterns"]) {
		await page.goto(path);
		await page.locator("h1").waitFor();
		await page.locator("canvas").first().waitFor();
		expect(await nameless(page), path).toEqual([]);
		await expect(page.locator("h1")).toHaveCount(1);
	}
});
