import { expect, type Page, test } from "@playwright/test";

import { read } from "./editor";

/** The page once its print is drawn, and not only the picture that stands in for it. */
const openPrint = async (page: Page, hash = "") => {
	await page.goto(`/patterns/overprint${hash}`);
	await expect(page.locator("#print-still")).toHaveCount(0, { timeout: 30_000 });
};

const linkOf = (inks: object[]) =>
	`#${Buffer.from(JSON.stringify({ v: 1, inks })).toString("base64url")}`;

const disc = (id: string, more: object = {}) => ({
	id,
	color: "#f4503a",
	pattern: { kind: "rings", count: 2, center: [0.5, 0.5], colors: ["#ffffff", "#000000"] },
	...more,
});

/** The print the browser keeps, as its link holds it. */
const kept = (page: Page) =>
	page.evaluate(() => {
		const key = Object.keys(localStorage).find((one) => one.endsWith(":overprint"));
		const link = (key && localStorage.getItem(key)) || "";
		const text = atob(link.replaceAll("-", "+").replaceAll("_", "/"));
		return link ? (JSON.parse(text) as { inks: { id: string; x?: number }[] }) : null;
	});

const undo = (page: Page) => page.getByRole("button", { name: "Undo", exact: true });

test("an ink is slid by hand on the print, a step to undo, and is there again after a reload", async ({
	page,
}) => {
	await openPrint(page, linkOf([disc("sun")]));
	await expect(page).toHaveURL(/\/patterns\/overprint$/);
	const box = await page.getByRole("group", { name: /^Sheet/ }).boundingBox();
	if (!box) {
		throw new Error("no print");
	}
	const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 60, y + 40, { steps: 5 });
	await page.mouse.up();
	const place = async () => (await kept(page))?.inks[0].x ?? 0;
	await expect.poll(place).toBeGreaterThan(0.05);
	const slid = await place();
	// It's the one that's picked now, so the arrow keys nudge it.
	await page.keyboard.press("ArrowLeft");
	await expect.poll(place).toBeLessThan(slid);

	await openPrint(page);
	await expect.poll(place).toBeLessThan(slid);
	await undo(page).click();
	await expect.poll(place).toBe(slid);
	await undo(page).click();
	await expect.poll(place).toBe(0);
	await expect(undo(page)).toBeDisabled();
});

test("Delete takes off the ink that's outlined, wherever it was picked", async ({ page }) => {
	await openPrint(page, linkOf([disc("a"), disc("b", { color: "#3563cf" }), disc("c")]));
	const left = async () => (await kept(page))?.inks.map(({ id }) => id).join();
	const plate = page.getByRole("button", { name: /^Blue ink/ });
	await plate.click();
	await page.keyboard.press("Delete");
	await expect.poll(left).toBe("a,c");
	// The keyboard goes on from the one outlined now.
	const next = page.getByRole("button", { name: /^Red 2 ink/ });
	await expect(next).toBeFocused();
	await page.keyboard.press("Delete");
	await expect.poll(left).toBe("a");
	// A pattern picked for it since, and it's still that ink.
	await undo(page).click();
	await undo(page).click();
	await plate.click();
	await page.getByRole("button", { name: "Target", exact: true }).click();
	await page.keyboard.press("Backspace");
	await expect.poll(left).toBe("a,c");
	await page.keyboard.press("Delete");
	await page.keyboard.press("Delete");
	await expect.poll(left).toBe("");
	await expect(
		page.getByRole("button", { name: "Print", exact: true }),
	).toHaveAccessibleDescription(/^No ink/);
});

test("Another leaves the ink that's held, and Back to link brings the link's print back", async ({
	page,
}) => {
	await openPrint(page, linkOf([disc("sun"), disc("moon", { color: "#3563cf", x: 0.1 })]));
	const ids = async () => (await kept(page))?.inks.map(({ id }) => id) ?? [];
	await expect.poll(ids).toEqual(["sun", "moon"]);
	await page.getByRole("button", { name: "Red ink: disc" }).click();
	await page.getByRole("button", { name: "More about the red ink" }).click();
	await page.getByRole("button", { name: "Hold", exact: true }).click();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("button", { name: "Red ink: disc, held" })).toBeVisible();
	await page.getByRole("button", { name: "Another", exact: true }).click();
	await expect.poll(async () => (await ids()).includes("moon")).toBe(false);
	expect(await ids()).toContain("sun");
	await page.getByRole("button", { name: "Back to link" }).click();
	await expect.poll(ids).toEqual(["sun", "moon"]);
});

test("a link that holds no print says so, and leaves what's in hand", async ({ page }) => {
	await openPrint(page, linkOf([disc("sun")]));
	const ids = async () => (await kept(page))?.inks.map(({ id }) => id) ?? [];
	await expect.poll(ids).toEqual(["sun"]);
	const said = page.getByText("There's no print in that link");
	await page.evaluate(() => {
		window.location.hash = "half-of-one";
	});
	await expect(said).toBeVisible();
	await expect(page).toHaveURL(/\/patterns\/overprint$/);
	await page.goto("about:blank");
	await openPrint(page, "#half-of-one");
	await expect(said).toBeVisible();
	expect(await ids()).toEqual(["sun"]);
});

test("a print opens in the editor with each ink a pattern of its own", async ({ page }) => {
	await openPrint(page, linkOf([disc("sun"), disc("moon", { x: 0.2 })]));
	await page.getByRole("button", { name: "Open in editor" }).click();
	await expect(page).toHaveURL(/\/editor$/);
	const patterns = () =>
		read(page, ({ doc }) =>
			doc.groups
				.filter((group) => group.pattern)
				.map((group) => [group.blend, group.pattern?.kind]),
		);
	await expect.poll(patterns, { timeout: 30_000 }).toEqual([
		["multiply", "rings"],
		["multiply", "rings"],
	]);
});

test("the generator's pattern is printed over others", async ({ page }) => {
	const picture = { v: 4, pattern: { kind: "squares", seed: 5 }, width: 480, height: 300 };
	await page.goto(`/patterns#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await page.getByRole("button", { name: "More ways to go on" }).click();
	await page.getByRole("menuitem", { name: /Open in Overprint/ }).click();
	await expect(page).toHaveURL(/\/patterns\/overprint$/);
	await expect(page.getByRole("button", { name: /ink: squares$/ })).toBeVisible();
	await expect(undo(page)).toBeEnabled();
});

test("Print rolls the inks on and hangs the print on the wall, to save or to go on with", async ({
	page,
}) => {
	await openPrint(page, linkOf([disc("sun"), disc("moon", { color: "#3563cf", x: 0.1 })]));
	const print = page.getByRole("button", { name: "Print", exact: true });
	const wall = page.getByRole("region", { name: "Finished print" });
	const save = wall.getByRole("button", { name: /^Saved?$/ });
	await print.click();
	await expect(page.getByText(/^Printing: red and blue/i)).toBeAttached();
	// A phone lying down, turned while the inks go on: the sheet keeps its shape.
	await page.setViewportSize({ width: 568, height: 320 });
	const stretch = () =>
		page
			.locator("canvas")
			.first()
			.evaluate((canvas: HTMLCanvasElement) =>
				Math.abs(canvas.width / canvas.height / (canvas.clientWidth / canvas.clientHeight) - 1),
			);
	await expect.poll(stretch).toBeLessThan(0.02);
	await expect(save).toBeFocused({ timeout: 15_000 });
	for (const name of ["As SVG", "Change it", "Another"]) {
		await expect(wall.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
	}
	await expect(wall.getByText(/^Red and blue on/)).toBeVisible();
	const saved = page.waitForEvent("download");
	await save.click();
	expect((await saved).suggestedFilename()).toBe("Disc.png");
	// What's saved is the sheet; in its frame once that's asked for, and larger by it.
	await expect(wall.getByText("2400 × 3200 px")).toBeAttached();
	await wall.getByRole("switch", { name: "Save with frame" }).click();
	await expect(wall.getByText("2520 × 3320 px")).toBeAttached();
	await expect(save).toBeInViewport({ ratio: 1 });
	await wall.getByRole("button", { name: "Change it" }).click();
	await expect(print).toBeFocused();
	await expect(save).toHaveCount(0);

	// With less motion asked for, it hangs there at once.
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.keyboard.press("p");
	await expect(save).toBeFocused({ timeout: 1_000 });
	await page.keyboard.press("Escape");
	await expect(print).toBeFocused();
});

test("the bar's buttons are side by side on the smallest phone too, and on one lying down", async ({
	page,
}) => {
	await openPrint(page, linkOf([disc("sun")]));
	for (const [width, height] of [
		[320, 800],
		[390, 800],
		[570, 450],
	]) {
		await page.setViewportSize({ width, height });
		await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeVisible();
		const boxes = await page
			.locator("header :is(a, button)")
			.evaluateAll((all) =>
				all.map((one) => one.getBoundingClientRect()).map(({ left, right }) => ({ left, right })),
			);
		const inOrder = boxes.sort((one, other) => one.left - other.left);
		for (const [at, { left, right }] of inOrder.entries()) {
			expect(left).toBeGreaterThanOrEqual(inOrder[at - 1]?.right ?? 0);
			expect(right).toBeLessThanOrEqual(width);
		}
	}
});
