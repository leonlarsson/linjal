import { expect, type Page, test } from "@playwright/test";

import { sliceFromLink } from "#/editor/slice/sliceLink";
import { APP_NAME } from "#/lib/app";

import { read } from "./editor";

/** The page once its picture is drawn, and not only the one that stands in for it. */
const openSlice = async (page: Page) => {
	await page.goto("/patterns/slice");
	await expect(page.locator("#slice-still")).toHaveCount(0, { timeout: 30_000 });
};

const stage = (page: Page) => page.getByRole("main").getByRole("group");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const pieces = (page: Page, count: number) =>
	expect(stage(page)).toHaveAccessibleName(new RegExp(`^Picture of ${count} pieces`));

test("a line drawn across the picture cuts it, by hand and by keys, and each piece is a pattern in the editor", async ({
	page,
}) => {
	await openSlice(page);
	await pieces(page, 2);
	const box = await stage(page).boundingBox();

	if (!box) {
		throw new Error("no picture");
	}

	// Above the cut that's there, so one piece is cut.
	const [y, x] = [box.y + box.height * 0.2, box.x + box.width * 0.3];
	await page.mouse.move(x, box.y + 10);
	await page.mouse.down();
	await page.mouse.move(x + 10, y, { steps: 5 });
	await expect(page.getByRole("status").filter({ hasText: "Let go to cut" })).toBeVisible();
	await page.mouse.up();
	await pieces(page, 3);

	// The same picture is there after a reload, with its undo.
	await openSlice(page);
	await pieces(page, 3);
	await button(page, "Undo").click();
	await pieces(page, 2);

	await stage(page).focus();
	await page.keyboard.press("Enter");
	await page.keyboard.press("Shift+ArrowRight");
	await page.keyboard.press("Enter");
	await expect(stage(page)).not.toHaveAccessibleName(/Picture of 2 pieces|A line/);

	await button(page, "Undo").click();
	await pieces(page, 2);
	await button(page, "Open in editor").click();
	await expect(page).toHaveURL(/\/editor$/);
	await expect
		.poll(
			() =>
				read(page, ({ doc }) => doc.groups.filter((one) => one.pattern && one.isClipped).length),
			// A dev server that hasn't served the editor yet makes it first.
			{ timeout: 30_000 },
		)
		.toBe(2);
});

test("a cut is taken away, and a piece given another pattern or none", async ({ page }) => {
	await openSlice(page);
	await stage(page).focus();
	// The pieces come first, then the cuts.
	await page.keyboard.press("ArrowLeft");
	await button(page, "Remove cut").click();
	await expect(stage(page)).toBeFocused();
	await expect(stage(page)).toHaveAccessibleName(/^Picture of 1 piece/);
	await stage(page).click();
	await button(page, "Shell").click();
	await expect(button(page, "Shell")).toHaveAttribute("aria-pressed", "true");
	await button(page, "Plain color").click();
	await expect(button(page, "Open in pattern generator")).toBeDisabled();
	await page.keyboard.press("Escape");

	// A ring cuts a round window, and that's there to size.
	const box = await stage(page).boundingBox();

	if (!box) {
		throw new Error("no picture");
	}

	const at = (turn: number): [number, number] => [
		box.x + box.width / 2 + Math.cos(turn) * 150,
		box.y + box.height / 2 + Math.sin(turn) * 150,
	];
	await page.mouse.move(...at(0));
	await page.mouse.down();

	for (let step = 1; step <= 24; step++) {
		await page.mouse.move(...at((step / 24) * 6));
	}

	await page.mouse.up();
	await pieces(page, 2);
	await page.keyboard.press("ArrowLeft");
	await expect(page.getByRole("status").filter({ hasText: "This window" })).toBeVisible();
});

test("a pattern that was just sized is dragged from there, not from as it was", async ({
	page,
}) => {
	await openSlice(page);
	const box = await stage(page).boundingBox();

	if (!box) {
		throw new Error("no picture");
	}

	const [x, y] = [box.x + box.width * 0.2, box.y + box.height * 0.3];
	await page.mouse.click(x, y);
	await page.keyboard.down("Control");

	for (let turn = 0; turn < 5; turn++) {
		await page.mouse.wheel(0, -100);
	}

	await page.keyboard.up("Control");
	// At once, before the wheel is known to have rested.
	await page.mouse.down();
	await page.mouse.move(x + 60, y + 40, { steps: 6 });
	await page.mouse.up();
	/** How many times larger than at first the pattern that was pressed is. */
	const grownBy = async () => {
		const kept = await page.evaluate(
			(key) => window.sessionStorage.getItem(key),
			`${APP_NAME.toLowerCase()}:sliceSteps`,
		);
		const { past = [], picture = "" } = JSON.parse(kept ?? "{}");
		const [before, now] = [past[0] ?? picture, picture].map(
			(link) => sliceFromLink(link)?.pieces.map(({ frame }) => frame?.scale ?? 1) ?? [],
		);

		return Math.max(...now.map((size, at) => size / before[at]));
	};
	// Kept once it has rested.
	await page.waitForTimeout(1000);
	expect(await grownBy()).toBeGreaterThan(1.2);
});
