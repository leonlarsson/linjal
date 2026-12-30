import { expect, test } from "./editor";

test("a finish's page plays with the finish on, and opens a pattern with it in the generator", async ({
	page,
	request,
}) => {
	const html = await (await request.get("/patterns/finishes/ascii")).text();
	expect(html).toContain("<title>ASCII art generator — Linjal</title>");
	expect(html).toContain(
		'<link rel="canonical" href="https://linjal.app/patterns/finishes/ascii"/>',
	);
	expect(html).toContain('href="/patterns/finishes/glass"');

	await page.goto("/patterns/finishes/ascii");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("ASCII");
	await expect
		.poll(() =>
			page
				.locator("main img")
				.first()
				.evaluate((one: HTMLImageElement) => one.naturalWidth),
		)
		.toBeGreaterThan(0);
	// Its scripts have run: a button without them does nothing.
	await page.waitForLoadState("networkidle");
	await page.getByRole("button", { name: "Play", exact: true }).click();
	await expect(page.locator("main canvas[data-drawn]")).toBeVisible({ timeout: 20_000 });

	await page.getByRole("link", { name: "Make your own", exact: true }).click();
	await expect(page).toHaveURL(/\/patterns\/generator$/);
	const finishes = () =>
		page.evaluate(() => {
			const [, link = ""] =
				Object.entries(localStorage).find(([key]) => key.endsWith(":patternPage")) ?? [];
			const text = atob(link.replace(/-/g, "+").replace(/_/g, "/"));

			return text && JSON.parse(text).pattern.finishes?.map((one: { kind: string }) => one.kind);
		});
	await expect.poll(finishes).toEqual(["ascii"]);
});

test("an unknown finish leads to all of them", async ({ page }) => {
	await page.goto("/patterns/finishes/nope");
	await expect(page).toHaveURL(/\/patterns\/finishes$/);
	await page.getByRole("link", { name: "Folds", exact: true }).click();
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Folds");
});
