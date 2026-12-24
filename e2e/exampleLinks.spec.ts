import { expect, openExamples, test } from "./editor";

test("an example's page shows it alone and still, with its kind, the next one and a copy to edit", async ({
	page,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await page.goto("/patterns/examples/Canyon");
	await expect(page).toHaveTitle(/^Canyon, a free Ridgeline pattern/);
	expect(new URL(page.url()).pathname).toBe("/patterns/examples/canyon");
	await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
	await expect(page.getByRole("link", { name: "Ridgelines" })).toHaveAttribute(
		"href",
		"/patterns/ridgelines",
	);
	await page.getByRole("button", { name: "Copy link" }).click();
	await expect(page.getByText("Link copied", { exact: true })).toBeVisible();
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
	const next = page.getByRole("link", { name: /^Next example: / });
	const name = (await next.getAttribute("aria-label"))?.replace("Next example: ", "") ?? "";
	await next.click();
	await expect(page).toHaveTitle(new RegExp(`^${name}, `));
	await page.getByRole("link", { name: "Previous example: Canyon" }).click();
	await page.getByRole("button", { name: "Edit a copy" }).click();
	// In the generator just as it came, which has the link to its page too.
	await page.getByRole("button", { name: "More ways to share" }).click();
	await expect(page.getByRole("menuitem", { name: /^Copy link to “Canyon”/ })).toBeEnabled();
	expect(new URL(page.url()).pathname).toBe("/patterns/edit");
});

test("an example's tile is a link to its page, and a plain click still puts it in hand", async ({
	page,
	context,
}) => {
	// An address that means no example goes to all of them.
	await page.goto("/patterns/examples/nope");
	const gallery = page.getByRole("dialog", { name: "Examples" });
	await expect(gallery).toBeVisible();
	const tile = gallery.getByRole("button", { name: /^Volt,/ });
	await expect(tile).toHaveAttribute("href", "/patterns/examples/volt");
	const opened = context.waitForEvent("page");
	await tile.click({ modifiers: ["ControlOrMeta"] });
	const tab = await opened;
	await expect(tab).toHaveTitle(/^Volt, /);
	await tab.close();
	await expect(gallery).toBeVisible();
	await tile.focus();
	await page.keyboard.press("Space");
	await expect(gallery).toHaveCount(0);
	const row = page.getByRole("group", { name: "Examples" });
	const inHand = row.getByRole("button", { name: /^Volt/ });
	await expect(inHand).toHaveAttribute("aria-pressed", "true");
	await expect(inHand).toHaveAttribute("href", "/patterns/examples/volt");
	// The gallery opens by itself once, not each time the page is loaded again.
	await page.reload();
	await openExamples(page);
	await page.keyboard.press("Escape");
	await expect(gallery).toHaveCount(0);
});
