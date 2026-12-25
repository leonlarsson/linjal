import { expect, type Page, test } from "@playwright/test";

import { act, openEditor, read } from "./editor";

/** What the page keeps, which is the link of the pattern in view. */
const kept = (page: Page) =>
	page.evaluate(() => {
		const key = Object.keys(localStorage).find((one) => /pattern/i.test(one) && /page/i.test(one));
		return key ? localStorage.getItem(key) : null;
	});

/** Opens the page on one pattern, not a random one: a few of those can't be turned. */
const openOnSquares = async (page: Page) => {
	const picture = { v: 4, pattern: { kind: "squares", seed: 5 }, width: 480, height: 300 };
	await page.goto(`/patterns#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await expect(page.getByRole("button", { name: "Squares", exact: true })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
};

const undo = (page: Page) => page.getByRole("button", { name: "Undo", exact: true });
const redo = (page: Page) => page.getByRole("button", { name: "Redo", exact: true });

test("the patterns page undoes and redoes throws, drags and typing, a step each", async ({
	page,
}) => {
	await openOnSquares(page);
	await expect.poll(() => kept(page)).toBeTruthy();
	await expect(undo(page)).toBeDisabled();
	await expect(redo(page)).toBeDisabled();
	const start = await kept(page);

	// Two throws are two steps.
	await page.getByRole("button", { name: "Randomize" }).click();
	await expect.poll(() => kept(page)).not.toBe(start);
	const first = await kept(page);
	await page.getByRole("button", { name: "Randomize" }).click();
	await expect.poll(() => kept(page)).not.toBe(first);
	await undo(page).click();
	await expect.poll(() => kept(page)).toBe(first);
	await undo(page).click();
	await expect.poll(() => kept(page)).toBe(start);
	await expect(undo(page)).toBeDisabled();
	await redo(page).click();
	await expect.poll(() => kept(page)).toBe(first);

	// A kind with a Size to drag; the drag is one step however far it goes, and Ctrl+Z takes it
	// back with the slider still holding the keyboard.
	await page.getByRole("tab", { name: "Tilings" }).click();
	await page.getByRole("button", { name: "Squares", exact: true }).click();
	const before = await kept(page);
	const slider = page.getByRole("slider", { name: "Size", exact: true });
	const box = await slider.locator("xpath=..").boundingBox();
	if (!box) {
		throw new Error("no Size slider");
	}
	const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
	await page.mouse.move(x, y);
	await page.mouse.down();
	for (const by of [10, 20, 30, 40]) {
		await page.mouse.move(x + by, y);
	}
	await page.mouse.up();
	await expect.poll(() => kept(page)).not.toBe(before);
	const dragged = await kept(page);
	await page.keyboard.press("Control+z");
	await expect.poll(() => kept(page)).toBe(before);
	await page.keyboard.press("Control+Shift+z");
	await expect.poll(() => kept(page)).toBe(dragged);
	await page.keyboard.press("Control+z");
	await page.keyboard.press("Control+y");
	await expect.poll(() => kept(page)).toBe(dragged);

	// While a field is typed in, Ctrl+Z is the field's own.
	const field = page.getByRole("textbox", { name: "Size" }).first();
	await field.click();
	await field.fill("77");
	await page.keyboard.press("Control+z");
	expect(await kept(page)).toBe(dragged);
	await page.keyboard.press("Escape");
});

test("undoing a motion on the patterns page stops it, and redoing plays it again", async ({
	page,
}) => {
	await openOnSquares(page);
	await page.getByRole("button", { name: /^Motion/ }).click();
	await page.getByRole("button", { name: "Turn", exact: true }).click();
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
	await page.keyboard.press("Control+z");
	await expect(page.getByRole("button", { name: /^(Pause|Play)$/ })).toHaveCount(0);
	await page.keyboard.press("Control+Shift+z");
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
});

test("on a phone Undo and Redo are beside the throws, and nothing in the bars is cut off", async ({
	page,
}) => {
	for (const width of [390, 360, 320]) {
		await page.setViewportSize({ width, height: 780 });
		await page.goto("/patterns/editor");
		await page.getByRole("button", { name: /^Random(ize)?$/ }).click();
		await expect(undo(page)).toBeEnabled();
		for (const name of ["Undo", "Redo", "Search every setting"]) {
			const box = await page.getByRole("button", { name, exact: true }).boundingBox();
			expect(box && box.x >= 0 && box.x + box.width <= width, `${name} at ${width}`).toBe(true);
		}
		await undo(page).click();
		await expect(redo(page)).toBeEnabled();
	}
});

test("the page's steps are still there after a look at the editor", async ({ page }) => {
	await openOnSquares(page);
	const start = await kept(page);
	await page.getByRole("button", { name: "Randomize" }).click();
	await expect.poll(() => kept(page)).not.toBe(start);
	await page.getByRole("link", { name: "Editor" }).click();
	await expect(page).not.toHaveURL(/patterns/);
	await page.getByRole("link", { name: "Patterns", exact: true }).click();
	await expect(undo(page)).toBeEnabled();
	await undo(page).click();
	await expect.poll(() => kept(page)).toBe(start);
});

test("in the editor's pattern dialog Ctrl+Z is for the pattern, not the drawing behind it", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.name = "Changed";
		}),
	);
	const steps = await read(page, (s) => s.past.length);
	await page.keyboard.press("Shift+g");
	const dialog = page.getByRole("dialog", { name: "Generate pattern" });
	const size = dialog.getByRole("slider").first();
	const value = () => size.inputValue();
	const at = await value();
	await size.focus();
	await page.keyboard.press("ArrowRight");
	await expect.poll(value).not.toBe(at);
	await page.keyboard.press("Control+z");
	await expect.poll(value).toBe(at);
	// Nothing left to undo in it, and still not the drawing's turn.
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.past.length)).toBe(steps);
	await dialog.getByRole("button", { name: "Randomize" }).click();
	await expect(dialog.getByRole("button", { name: "Undo", exact: true })).toBeEnabled();
	await dialog.getByRole("button", { name: "Undo", exact: true }).click();
	await expect.poll(value).toBe(at);
	// Closed, the drawing's undo is the editor's again.
	await dialog.getByRole("button", { name: "Cancel" }).click();
	await page.keyboard.press("Control+z");
	await expect.poll(() => read(page, (s) => s.past.length)).toBe(steps - 1);
});
