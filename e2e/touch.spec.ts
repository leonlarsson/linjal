import type { CDPSession, Page } from "@playwright/test";

import { act, expect, onCanvas, openEditor, read, test } from "./editor";

test.use({ hasTouch: true });

type TFinger = { x: number; y: number; id: number };

/** Fingers on the screen, as the browser gets them from a touch screen. */
const fingers = async (page: Page) => {
	const session: CDPSession = await page.context().newCDPSession(page);
	const send = (type: "touchStart" | "touchMove" | "touchEnd", touchPoints: TFinger[]) =>
		session.send("Input.dispatchTouchEvent", { type, touchPoints });

	return { send };
};

test("two fingers zoom and move the view, and leave the artwork alone", async ({ page }) => {
	await openEditor(page);
	const touch = await fingers(page);
	const before = await read(page, (s) => ({ view: s.view, doc: s.doc, steps: s.past.length }));
	const middle = await onCanvas(page, [256, 256]);
	const a = { x: middle.x - 50, y: middle.y, id: 1 };
	const b = { x: middle.x + 50, y: middle.y, id: 2 };
	await touch.send("touchStart", [a]);
	await touch.send("touchStart", [a, b]);

	// Spread to twice as far apart, around the same middle.
	for (let step = 1; step <= 5; step += 1) {
		await touch.send("touchMove", [
			{ ...a, x: a.x - step * 10 },
			{ ...b, x: b.x + step * 10 },
		]);
	}

	await expect
		.poll(async () => (await read(page, (s) => s.view.zoom)) / before.view.zoom)
		.toBeCloseTo(2, 1);
	const zoomed = await read(page, (s) => s.view);
	// The spot between the fingers hasn't moved on the page.
	const still = await onCanvas(page, [256, 256]);
	expect(still.x).toBeCloseTo(middle.x, 0);
	expect(still.y).toBeCloseTo(middle.y, 0);
	// Both fingers moving the same way move the view.
	await touch.send("touchMove", [
		{ ...a, x: a.x - 50, y: a.y + 40 },
		{ ...b, x: b.x + 50, y: b.y + 40 },
	]);
	await expect.poll(async () => (await read(page, (s) => s.view.y)) - zoomed.y).toBeCloseTo(40, 0);
	// One finger lifting doesn't turn the other into a drag.
	await touch.send("touchEnd", [{ ...a, x: a.x - 50, y: a.y + 40 }]);
	await touch.send("touchMove", [{ ...a, x: a.x + 80, y: a.y + 90 }]);
	await touch.send("touchEnd", []);
	const after = await read(page, (s) => ({ doc: s.doc, steps: s.past.length }));
	expect(after.steps).toBe(before.steps);
	expect(after.doc).toEqual(before.doc);
});

test("a finger taps to select, drags to move and draws with the pencil", async ({ page }) => {
	await openEditor(page);
	const touch = await fingers(page);
	const gem = await read(page, (s) => {
		const shape = s.doc.shapes.find((one) => one.name === "Gem");

		return { id: shape?.id ?? "", x: shape?.transform.x ?? 0 };
	});
	await act(page, (s) => s.select({ ...s.selection, shapeIds: [] }));
	const on = await onCanvas(page, [256, 300]);
	// A tap selects what's under the finger.
	await touch.send("touchStart", [{ ...on, id: 1 }]);
	await touch.send("touchEnd", []);
	await expect.poll(() => read(page, (s) => s.selection.shapeIds)).toEqual([gem.id]);
	// A drag moves it.
	await page.waitForTimeout(600);
	await touch.send("touchStart", [{ ...on, id: 1 }]);

	for (let step = 1; step <= 6; step += 1) {
		await touch.send("touchMove", [{ x: on.x + step * 10, y: on.y, id: 1 }]);
	}

	await touch.send("touchEnd", []);
	const zoom = await read(page, (s) => s.view.zoom);
	await expect
		.poll(() => read(page, (s) => s.doc.shapes.find((one) => one.name === "Gem")?.transform.x ?? 0))
		.toBeCloseTo(gem.x + 60 / zoom, 0);
	// The pencil draws along the finger's path.
	await page.keyboard.press("b");
	const count = await read(page, (s) => s.doc.shapes.length);
	const from = await onCanvas(page, [60, 60]);
	await touch.send("touchStart", [{ ...from, id: 1 }]);

	for (let step = 1; step <= 8; step += 1) {
		await touch.send("touchMove", [{ x: from.x + step * 12, y: from.y + (step % 2) * 14, id: 1 }]);
	}

	await touch.send("touchEnd", []);
	await expect.poll(() => read(page, (s) => s.doc.shapes.length)).toBe(count + 1);
});

test("on a phone the canvas takes the window and the panels share a sheet", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await openEditor(page);
	const canvas = page.locator("canvas").first();
	const closed = await canvas.boundingBox();
	// The canvas is as wide as the window, less the tools.
	expect(closed?.width).toBeGreaterThan(330);
	expect(closed?.height).toBeGreaterThan(600);
	// No panel is open until its tab is tapped.
	await expect(page.getByRole("searchbox", { name: "Search layers" })).toHaveCount(0);
	const middle = () =>
		read(page, (s) => [
			(s.viewportSize.width / 2 - s.view.x) / s.view.zoom,
			(s.viewportSize.height / 2 - s.view.y) / s.view.zoom,
		]);
	const before = await middle();
	await page.getByRole("button", { name: "Layers", exact: true }).click();
	await expect(page.getByRole("button", { name: "Gem", exact: true })).toBeVisible();
	const open = await canvas.boundingBox();
	expect(open?.height).toBeLessThan((closed?.height ?? 0) - 200);
	// What was in the middle of the canvas still is.
	const after = await middle();
	expect(after[0]).toBeCloseTo(before[0], 0);
	expect(after[1]).toBeCloseTo(before[1], 0);
	// The other panels take the sheet's place, and tapping the open tab closes it.
	await page.getByRole("button", { name: "Timeline", exact: true }).click();
	await expect(page.getByRole("region", { name: "Timeline" })).toBeVisible();
	await page.getByRole("button", { name: "Inspector", exact: true }).click();
	await expect(page.getByRole("region", { name: "Timeline" })).toHaveCount(0);
	await page.getByRole("button", { name: "Inspector", exact: true }).click();
	await expect.poll(async () => (await canvas.boundingBox())?.height).toBe(closed?.height);
	// Nothing runs past the window's edge.
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("on a phone nothing in the bars is off screen", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await openEditor(page);
	const isOnScreen = async (locator: ReturnType<typeof page.locator>) => {
		const box = await locator.boundingBox();

		return (
			box !== null &&
			box.x >= 0 &&
			box.y >= 0 &&
			box.x + box.width <= 390 &&
			box.y + box.height <= 844
		);
	};
	// The menus are one button, each a submenu of it.
	await page.getByRole("button", { name: "Menu", exact: true }).click();

	for (const name of ["File", "Edit", "Select", "Object", "Points", "View", "Animation", "Help"]) {
		expect(await isOnScreen(page.getByRole("menuitem", { name, exact: true }))).toBe(true);
	}

	await page.getByRole("menuitem", { name: "Select", exact: true }).click();
	await page.getByRole("menuitem", { name: /^Select all\s*Ctrl/ }).click();
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBeGreaterThan(0);
	// The options bar wraps: its last setting and the snapping buttons are in reach.
	expect(
		await isOnScreen(page.getByRole("button", { name: "Edit points", exact: true }).last()),
	).toBe(true);
	expect(await isOnScreen(page.getByRole("button", { name: "Snap to grid" }))).toBe(true);
	// With a panel open the rail is short: every tool is still there, in more columns.
	await page.getByRole("button", { name: "Timeline", exact: true }).click();
	const tools = page.getByRole("navigation", { name: "Tools" }).getByRole("button");
	const count = await tools.count();
	expect(count).toBeGreaterThan(15);

	for (let i = 0; i < count; i++) {
		expect(await isOnScreen(tools.nth(i))).toBe(true);
	}

	// And the timeline's whole bar, its search included.
	expect(await isOnScreen(page.getByRole("textbox", { name: "Search tracks" }))).toBe(true);
	expect(await isOnScreen(page.getByRole("textbox", { name: "FPS" }))).toBe(true);
	// The canvas keeps most of the width.
	expect((await page.locator("canvas").first().boundingBox())?.width).toBeGreaterThan(250);
});

test("on a phone, Preferences keeps Reset all and Delete everything under the settings", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 780 });
	await openEditor(page);
	await act(page, (s) => s.setDialog("preferences"));
	const window = page.getByRole("dialog");
	await expect(window.getByRole("button", { name: "Reset all" })).toBeVisible();
	await window.getByRole("button", { name: "Delete everything" }).click();
	await expect(page.getByRole("alertdialog")).toContainText("Delete everything?");
});

test("two fingers zoom the patterns page's picture, and pick no tile", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 800 });
	await page.goto("/patterns/editor");
	await page.getByRole("button", { name: "Grid", exact: true }).click();
	const touch = await fingers(page);
	const zoomShown = async () =>
		Number.parseInt((await page.getByRole("button", { name: /^Zoom, / }).textContent()) ?? "", 10);
	const before = await zoomShown();
	const box = await page.locator("canvas[data-picks]").boundingBox();

	if (!box) {
		throw new Error("No picture");
	}

	const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
	const a = { x: middle.x - 40, y: middle.y, id: 1 };
	const b = { x: middle.x + 40, y: middle.y, id: 2 };
	await touch.send("touchStart", [a]);
	await touch.send("touchStart", [a, b]);

	for (let step = 1; step <= 4; step += 1) {
		await touch.send("touchMove", [
			{ ...a, x: a.x - step * 10 },
			{ ...b, x: b.x + step * 10 },
		]);
	}

	// The zoom is shown as a whole percent, so it's about twice what it was.
	await expect.poll(async () => Math.abs((await zoomShown()) / before - 2)).toBeLessThan(0.15);
	// Lifting one finger and then the other is neither a drag nor a click on a tile.
	await touch.send("touchEnd", [{ ...a, x: a.x - 40 }]);
	await touch.send("touchEnd", []);
	await expect(page.getByRole("button", { name: "Randomize all" })).toBeVisible();
});
