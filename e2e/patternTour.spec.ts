import { expect, test } from "@playwright/test";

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
	await page.getByRole("button", { name: "Copy link", exact: true }).click();
	await expect(tour).toContainText("paste it anywhere");
	await next.click();
	await expect(tour).toContainText("Export saves it");
	await tour.getByRole("button", { name: "End the tour" }).click();
	await expect(tour).toBeHidden();
	await page.reload();
	await expect(page.getByRole("button", { name: "Randomize", exact: true })).toBeVisible();
	await expect(welcome).toBeHidden();
	await expect(tour).toBeHidden();
	// And again whenever it's asked for.
	await page.getByRole("button", { name: /^About/ }).click();
	await page.getByRole("button", { name: "Show me around" }).click();
	await expect(tour).toContainText("Press Randomize");
});
