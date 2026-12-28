import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

import { openMore } from "./editor";

test.use({ storageState: { cookies: [], origins: [] } });

test("a newcomer is shown around the generator once, by what they do on it", async ({ page }) => {
	await page.goto("/patterns/editor");
	const tour = page.getByRole("region", { name: /^Tour/ });
	const next = tour.getByRole("button", { name: "Next" });
	const welcome = page.getByRole("dialog", { name: "Welcome" });
	await expect(welcome).toBeVisible({ timeout: 30_000 });
	await expect(tour).toBeHidden();
	await welcome.getByRole("button", { name: "Show me how" }).click();
	await expect(tour).toContainText("Press Randomize");
	await page.getByRole("button", { name: "Randomize", exact: true }).click();
	await expect(tour).toContainText("This one is");
	await next.click();
	// Another control's change isn't what this step asked for.
	await page.getByRole("button", { name: "Randomize", exact: true }).click();
	await expect(tour).toContainText("Press Remix");
	await page.getByRole("button", { name: "Remix", exact: true }).click();
	await expect(tour).toContainText("Another");
	// On to the last two, past the kinds and a change by hand.
	await next.click();
	await tour.getByRole("button", { name: "Skip" }).click();
	await tour.getByRole("button", { name: "Skip" }).click();
	await expect(tour).toContainText("more ways, like a short link");
	await next.click();
	await expect(tour).toContainText("Export saves it");
	await tour.getByRole("button", { name: "End the tour" }).click();
	await expect(tour).toBeHidden();
	await page.reload();
	await expect(page.getByRole("button", { name: "Randomize", exact: true })).toBeVisible();
	await expect(welcome).toBeHidden();
	await expect(tour).toBeHidden();
	// And again whenever it's asked for.
	await openMore(page);
	await page.getByRole("menuitem", { name: /^About/ }).click();
	await page.getByRole("button", { name: "Show me around" }).click();
	await expect(tour).toContainText("Press Randomize");
});

test("a newcomer who passes over the print on the way is still offered the tour", async ({
	page,
}) => {
	const print = page.getByRole("link", { name: /^Open this pattern/ });
	const drawn = page.locator("main canvas[data-shown]");
	// A few prints don't follow a mouse, and which one hangs there is by chance.
	await expect(async () => {
		// Each time as someone new: a reload hangs the same print again.
		await page.goto("/patterns");
		await page.evaluate(() => {
			window.localStorage.clear();
			window.sessionStorage.clear();
		});
		await page.reload();
		await expect(page.locator("main > [data-settled]:not([data-unknown])")).toHaveCount(1);
		const box = await print.boundingBox();
		const { x, y, width, height } = box ?? { x: 0, y: 0, width: 0, height: 0 };
		await expect(async () => {
			await page.mouse.move(x + width * (0.2 + Math.random() * 0.6), y + height * 0.5);
			await expect(drawn).toHaveCount(1, { timeout: 500 });
		}).toPass({ timeout: 7000 });
	}).toPass({ timeout: 40_000 });
	const open = page.getByRole("link", { name: "Open pattern generator" });
	// The same page all along: the way on isn't swapped for another as it's pressed.
	await page.evaluate(() => Object.assign(window, { isSamePage: true }));
	await open.click();
	// The generator needs none: it's offered once they come to the pattern editor.
	const settings = page.getByRole("button", { name: "Settings", exact: true });
	await expect(settings).toBeVisible({ timeout: 30_000 });
	await expect(page.getByRole("dialog", { name: "Welcome" })).toHaveCount(0);
	await settings.click();
	await page.getByRole("button", { name: "Go to the pattern editor" }).click();
	await expect(page.getByRole("dialog", { name: "Welcome" })).toBeVisible();
	expect(await page.evaluate(() => "isSamePage" in window)).toBe(true);
});

test("a pattern that played in the generator is still once the pattern editor greets", async ({
	page,
}) => {
	// Been in the generator once, so the greeting waits for them; then a link to one that moves.
	await page.goto("/patterns/generator");
	await expect(page.getByRole("button", { name: "Settings", exact: true })).toBeVisible({
		timeout: 30_000,
	});
	const link = readFileSync("examples/patterns/breaking-wave.json").toString("base64url");
	await page.goto("/patterns");
	await page.goto(`/patterns/generator#${link}`);
	await page.getByRole("button", { name: "Play", exact: true }).click({ timeout: 30_000 });
	await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
	await page.getByRole("button", { name: "Settings", exact: true }).click();
	await page.getByRole("button", { name: "Go to the pattern editor" }).click();
	const theirs = page.getByRole("dialog", { name: "Welcome" }).getByAltText("Your pattern");
	await expect(theirs).toBeVisible({ timeout: 30_000 });
	await expect(page.locator("button", { hasText: /^Play$/ })).toHaveCount(1);
	// The one picture, never taken away for another.
	const changes = await theirs.evaluate(async (picture) => {
		let count = 0;
		const watcher = new MutationObserver((records) => {
			count += records.length;
		});
		watcher.observe(picture.parentElement as Element, {
			childList: true,
			subtree: true,
			attributes: true,
		});
		await new Promise((resolve) => setTimeout(resolve, 1500));

		return count;
	});
	expect(changes).toBe(0);
});

test("a refresh goes on with the tour where it was", async ({ page }) => {
	await page.goto("/patterns/editor");
	const tour = page.getByRole("region", { name: /^Tour/ });
	const welcome = page.getByRole("dialog", { name: "Welcome" });
	await expect(welcome).toBeVisible({ timeout: 30_000 });
	await page.reload();
	await welcome.getByRole("button", { name: "Show me how" }).click({ timeout: 30_000 });
	await expect(tour).toContainText("Press Randomize");
	await tour.getByRole("button", { name: "Skip" }).click();
	await expect(tour).toContainText("Press Remix");
	await page.reload();
	await expect(tour).toContainText("Press Remix", { timeout: 30_000 });
	await expect(welcome).toBeHidden();
	await tour.getByRole("button", { name: /End the tour|Close/ }).click();
	await page.reload();
	await expect(page.getByRole("button", { name: "Randomize", exact: true })).toBeVisible();
	await expect(tour).toBeHidden();
});
