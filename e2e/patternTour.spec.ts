import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("a newcomer is shown around the generator once, by what they do on it", async ({ page }) => {
	await page.goto("/patterns/editor");
	const tour = page.getByRole("region", { name: /^Tour/ });
	const next = tour.getByRole("button", { name: "Next" });
	await expect(tour).toContainText("Press Randomize", { timeout: 30_000 });
	await page.getByRole("button", { name: "Randomize", exact: true }).click();
	await expect(tour).toContainText("This one is");
	await next.click();
	// Another control's change isn't what this step asked for.
	await page.getByRole("button", { name: "Randomize", exact: true }).click();
	await expect(tour).toContainText("Now stay near it");
	await page.getByRole("button", { name: "Remix", exact: true }).click();
	await expect(tour).toContainText("remixed");
	await tour.getByRole("button", { name: "End the tour" }).click();
	await expect(tour).toBeHidden();
	await page.reload();
	await expect(page.getByRole("button", { name: "Randomize", exact: true })).toBeVisible();
	await expect(tour).toBeHidden();
	// And again whenever it's asked for.
	await page.getByRole("button", { name: /^About/ }).click();
	await page.getByRole("button", { name: "Show me around" }).click();
	await expect(tour).toContainText("Press Randomize");
});
