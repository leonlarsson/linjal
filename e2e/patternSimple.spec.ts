import { expect, test } from "@playwright/test";

import { goToPage } from "./editor";

test("the generator is a pattern, its colors and the throws, and every setting a press away", async ({
	page,
}) => {
	await page.goto("/patterns/generator");
	const bar = page.getByRole("region", { name: "Pattern", exact: true });
	const name = bar.locator('button[data-tour="kinds"]');
	await expect(name).toBeVisible({ timeout: 30_000 });
	await expect(page.locator("aside")).toHaveCount(0);
	// Another kind by its picture, and one after that: they stay out till they're put away.
	await name.click();
	const shelf = bar.getByRole("group", { name: "Patterns" });
	await shelf.getByRole("button", { name: "Hexagons", exact: true }).click();
	await expect(name).toContainText("Hexagons");
	await shelf.getByRole("button", { name: "Waves", exact: true }).click();
	await expect(name).toContainText("Waves");
	// A word finds some. Escape empties the search first, then leaves it, and then puts them away.
	const search = bar.getByRole("textbox", { name: "Search the patterns" });
	await search.fill("banknotes");
	await expect(shelf.getByRole("button")).toHaveText(["Guilloche"]);
	await search.press("Escape");
	await expect(search).toHaveValue("");
	await expect(shelf).toBeVisible();
	await page.keyboard.press("Escape");
	await page.keyboard.press("Escape");
	await expect(shelf).toBeHidden();
	// Its colors: the set pressed is the one in use, and Shuffle leaves both alone.
	const set = bar.getByRole("group", { name: "Colors" }).getByRole("button").nth(2);
	await set.click();
	await expect(set).toHaveAttribute("aria-pressed", "true");
	await bar.getByRole("button", { name: "Shuffle" }).click();
	await expect(set).toHaveAttribute("aria-pressed", "true");
	await bar.getByRole("button", { name: "Remix" }).click();
	await expect(name).toContainText("Waves");
	await bar.getByRole("button", { name: "Randomize" }).click();
	await expect(name).not.toContainText("Waves");
	await page.getByRole("button", { name: "Undo", exact: true }).click();
	await expect(name).toContainText("Waves");
	// A few settings of its own, right there, for this pattern alone.
	await bar.getByRole("button", { name: "Settings" }).click();
	const settings = page.getByRole("dialog", { name: "Pattern settings" });
	const layers = settings.getByRole("slider", { name: "Layers" });
	await layers.focus();
	await page.keyboard.press("ArrowRight");
	await expect(layers).not.toHaveValue("5");
	await expect(settings.getByText("Randomize")).toHaveCount(0);
	// To the pattern editor and back, with the same pattern and its steps, each its own address.
	await settings.getByRole("button", { name: "Go to the pattern editor" }).click();
	await expect(page).toHaveURL(/\/patterns\/editor$/);
	await expect(page.locator("aside")).toBeVisible();
	await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeEnabled();
	await expect(page.getByRole("button", { name: "Waves", exact: true })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	// A pattern gone to from elsewhere opens in the generator, whichever was used last.
	await page.goto("/patterns/cubes");
	await page.locator('a[href^="/patterns/generator#"]').first().click();
	await expect(page).toHaveURL(/\/patterns\/generator$/);
	await page.goBack();
	await goToPage(page, "Pattern editor");
	await goToPage(page, "Pattern generator");
	await expect(page).toHaveURL(/\/patterns\/generator$/);
	await expect(name).toBeVisible();
});

for (const [width, height] of [
	[390, 844],
	[320, 568],
	[844, 390],
]) {
	test(`on a phone ${width} wide the simple view fits, each button large enough for a thumb`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height });
		await page.goto("/patterns/generator");
		const bar = page.getByRole("region", { name: "Pattern", exact: true });
		await expect(bar.getByRole("button", { name: "Randomize" })).toBeVisible({ timeout: 30_000 });
		const least = width < height ? 44 : 36;
		const fits = async () => {
			const sizes = await bar.evaluate((element) =>
				[...element.querySelectorAll("button")]
					.filter((one) => !one.closest("fieldset"))
					.map((one) => {
						const box = one.getBoundingClientRect();
						const text = one.querySelector("span:last-of-type");

						return {
							words: one.textContent,
							// A low one is pressed from a little over and under it too.
							height: Math.max(
								box.height,
								Number.parseFloat(getComputedStyle(one, "::after").height) || 0,
							),
							isIn: box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight,
							// Words kept for a screen reader alone, beside an icon, are a dot on the screen.
							isWhole: !text || text.clientWidth <= 1 || text.scrollWidth <= text.clientWidth + 1,
						};
					}),
			);

			for (const size of sizes) {
				expect(size.height, size.words).toBeGreaterThanOrEqual(least);
				expect(size.isIn, size.words).toBe(true);
				expect(size.isWhole, size.words).toBe(true);
			}

			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
			// The picture keeps a fair share of the window.
			const picture = await page.locator("main canvas").first().boundingBox();
			expect(picture?.height ?? 0).toBeGreaterThan(height * 0.3);
		};
		await fits();
		await bar.locator('button[data-tour="kinds"]').click();
		await expect(bar.getByRole("button", { name: "Weave", exact: true })).toBeAttached();

		if (width === 390) {
			await fits();
		}
	});
}

test("on a phone a throw fits the phone, unless its size was picked, and saves no loop", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const link = Buffer.from(
		JSON.stringify({ v: 17, pattern: { kind: "waves", seed: 5 }, width: 1920, height: 1080 }),
	).toString("base64url");
	await page.goto(`/patterns#${link}`);
	await expect(page).toHaveURL(/\/patterns\/generator$/);
	const bar = page.getByRole("region", { name: "Pattern", exact: true });
	const size = page.getByRole("combobox", { name: "Image size" });
	await bar.getByRole("button", { name: "Randomize" }).click();
	await bar.getByRole("button", { name: "Settings" }).click();
	await expect(size).toContainText("1080 × 1920");
	await size.click();
	await page.getByRole("option", { name: /^Desktop/ }).click();
	await page.keyboard.press("Escape");
	await bar.getByRole("button", { name: "Randomize" }).click();
	await bar.getByRole("button", { name: "Settings" }).click();
	await expect(size).toContainText("1920 × 1080");
	await page.keyboard.press("Escape");
	await page.getByRole("button", { name: "Export", exact: true }).click();
	await expect(page.getByRole("menuitem", { name: /^Print/ })).toBeVisible();
	await expect(page.getByRole("menuitem", { name: /^Export animation/ })).toHaveCount(0);
});

test("the generator's shelves try examples, finishes and motions on the pattern in hand", async ({
	page,
}) => {
	const link = Buffer.from(
		JSON.stringify({ v: 29, pattern: { kind: "rays", seed: 5 }, width: 1920, height: 1080 }),
	).toString("base64url");
	await page.goto(`/patterns/generator#${link}`);
	const bar = page.getByRole("region", { name: "Pattern", exact: true });
	const shelf = (name: string) => bar.getByRole("button", { name, exact: true });
	await expect(page).toHaveURL(/\/generator$/, { timeout: 30_000 });
	await shelf("Motion").click();
	// Still first, then what can move it. A motion switched on plays, and its play bar is in reach.
	await shelf("Turn").click();
	await page.getByRole("button", { name: "Pause" }).click();
	await expect(shelf("Turn")).toHaveAttribute("aria-pressed", "true");

	// A finish leaves it moving.
	await shelf("Finish").click();
	await expect(shelf("Turn")).toHaveCount(0);
	await shelf("Halftone").click();
	await expect(shelf("Halftone")).toHaveAttribute("aria-pressed", "true");
	await shelf("Motion").click();
	await expect(shelf("Turn")).toHaveAttribute("aria-pressed", "true");
	// Each button says what of it is on, whichever is out.
	await expect(shelf("Finish")).toHaveAccessibleDescription("Halftone");
	await expect(shelf("Motion")).toHaveAccessibleDescription("Turn");

	// Settings says what's on, and leads to where it's changed.
	await bar.getByRole("button", { name: "Settings" }).click();
	await expect(page.getByRole("button", { name: "Motion: Turn" })).toBeVisible();
	await page.getByRole("button", { name: "Finish: Halftone" }).click();
	await expect(shelf("Halftone")).toBeVisible();
	await expect(page.getByRole("button", { name: "Motion: Turn" })).toHaveCount(0);

	// An example is a whole pattern, waiting to be played; the shelf stays out for the next.
	await shelf("Examples").click();
	await bar.getByLabel("Search the examples").fill("vortex");
	const vortex = bar.locator("[aria-pressed]", { hasText: "Vortex" });
	await vortex.click();
	await expect(vortex).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
	await page.getByRole("button", { name: "Undo" }).click();
	await expect(vortex).toHaveAttribute("aria-pressed", "false");
	await shelf("Examples").click();
	await expect(vortex).toHaveCount(0);
});

test("on a phone what's out is one of a row of four, till Done", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 800 });
	const link = Buffer.from(
		JSON.stringify({ v: 29, pattern: { kind: "weave", seed: 5 }, width: 1920, height: 1080 }),
	).toString("base64url");
	await page.goto(`/patterns/generator#${link}`);
	const bar = page.getByRole("region", { name: "Pattern", exact: true });
	const one = (name: string) => bar.getByRole("button", { name, exact: true });
	await one("Finish").click();
	await expect(one("Finish")).toHaveAttribute("aria-expanded", "true");
	await one("Patterns").click();
	await expect(one("Finish")).toHaveAttribute("aria-expanded", "false");
	// It opens at the one in hand, far down the list.
	await expect(one("Weave")).toBeInViewport({ ratio: 1 });
	// Pressed again it stays, as a tab does.
	await one("Patterns").click();
	await expect(bar.getByRole("group", { name: "Patterns" })).toBeVisible();
	await one("Examples").click();
	const examples = bar.getByRole("group", { name: "Examples" });
	await examples.hover();
	await expect(async () => {
		await page.mouse.wheel(0, 300);
		await expect
			.poll(() => examples.evaluate((tiles) => tiles.parentElement?.scrollTop), { timeout: 1000 })
			.toBeGreaterThan(100);
	}).toPass();
	await one("Done").click();
	await expect(examples).toBeHidden();
	await expect(bar.getByRole("button", { name: "Randomize" })).toBeVisible();
});

test("a link that can't be read says so, and what was in hand stays", async ({ page }) => {
	await page.goto("/patterns/generator");
	const name = page.locator('button[data-tour="kinds"] > :last-child');
	await expect(name).toBeVisible();
	const before = await name.textContent();
	const said = page.getByText("There's no pattern in that link");
	// Loaded with it, then pasted into the address bar of the page already open.
	await page.goto("/patterns");
	await page.goto("/patterns/generator#eyJwYXR0ZXJu");
	await expect(said).toBeVisible();
	await page.reload();
	await expect(said).toBeHidden();
	await page.evaluate(() => {
		window.location.hash = "eyJwYXR0ZXJu";
	});
	await expect(said).toBeVisible();
	await expect(page).toHaveURL(/\/patterns\/generator$/);
	await expect(name).toHaveText(before ?? "");
});
