import { expect, showsAllPatternSettings, test } from "./editor";

test.use({ hasPatternSectionsOpen: false });

const LINK = Buffer.from(
	JSON.stringify({ v: 29, pattern: { kind: "waves", seed: 5 }, width: 1920, height: 1080 }),
).toString("base64url");

test("the pattern editor's sections start folded but for the first, and stay as they're left", async ({
	page,
}) => {
	await showsAllPatternSettings(page);
	await page.goto(`/patterns/editor#${LINK}`);
	const head = (name: RegExp) => page.locator("section").getByRole("button", { name });
	const isOpen = (name: RegExp, open: boolean) =>
		expect(head(name)).toHaveAttribute("aria-expanded", `${open}`);
	await isOpen(/^Pattern/, true);
	await isOpen(/^Layout/, true);
	await isOpen(/^Colors/, true);
	await isOpen(/^Frame\s*None/, false);

	// The lines' switch opens them, and they fold while it's on.
	await isOpen(/^Outlines\s*Off/, false);
	await expect(async () => {
		await page.getByRole("switch", { name: "Outlines" }).click();
		await expect(page.getByRole("switch", { name: "Outlines" })).toBeChecked({ timeout: 1000 });
	}).toPass();
	await isOpen(/^Outlines/, true);
	await head(/^Outlines/).click();
	await isOpen(/^Outlines\s*Solid/, false);

	await page.getByRole("button", { name: "Unfold all" }).click();
	await expect(page.locator('section button[aria-expanded="false"] h3')).toHaveCount(0);
	await page.getByRole("button", { name: "Fold all" }).click();
	await expect(page.locator('section button[aria-expanded="true"] h3')).toHaveCount(0);

	await page.reload();
	await isOpen(/^Layout\s*Bands/, false);
});
