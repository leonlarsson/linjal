import { expect, type Page, test } from "@playwright/test";

/** What the page keeps, which is the link of the pattern in view. */
const kept = (page: Page) =>
	page.evaluate(() => {
		const key = Object.keys(localStorage).find((one) => /pattern/i.test(one) && /page/i.test(one));
		return key ? localStorage.getItem(key) : null;
	});

const undo = (page: Page) => page.getByRole("button", { name: "Undo" });
const redo = (page: Page) => page.getByRole("button", { name: "Redo" });

test("the patterns page undoes and redoes throws, drags and typing, a step each", async ({
	page,
}) => {
	await page.goto("/patterns");
	await expect(page.getByRole("button", { name: "Randomize" })).toBeVisible();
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
	const slider = page.getByRole("slider", { name: "Size" });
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
	await page.goto("/patterns");
	await page.getByRole("tab", { name: "Tilings" }).click();
	await page.getByRole("button", { name: "Squares", exact: true }).click();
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
		await page.goto("/patterns");
		await page.getByRole("button", { name: /^Random(ize)?$/ }).click();
		await expect(undo(page)).toBeEnabled();
		for (const name of ["Undo", "Redo", "Search every setting"]) {
			const box = await page.getByRole("button", { name }).boundingBox();
			expect(box && box.x >= 0 && box.x + box.width <= width, `${name} at ${width}`).toBe(true);
		}
		await undo(page).click();
		await expect(redo(page)).toBeEnabled();
	}
});
