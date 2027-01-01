import type { Page } from "@playwright/test";

import { act, expect, goToPage, openEditor, read, test } from "./editor";

/** Keeps a document under each of these names, the last one latest, and shows the start page. */
const keepDocs = async (page: Page, names: string[]) => {
	for (const name of names) {
		await openEditor(page, "/", true);
		await page.getByRole("button", { name: "New drawing" }).click();
		await expect.poll(() => read(page, (s) => [s.isHome, s.doc.name])).toEqual([false, "Untitled"]);
		await act(
			page,
			(s, to) =>
				s.commit((doc) => {
					doc.name = to;
				}),
			name,
		);
		await expect(page.getByRole("button", { name: "Autosaved" })).toBeVisible();
		await page.waitForTimeout(600);
	}

	await page.getByRole("menuitem", { name: "File" }).click();
	await page.getByRole("menuitem", { name: "Close" }).click();
	await expect(page.locator("[data-home]")).toBeVisible();
};

const seeThemAll = (page: Page, of: string) =>
	page.getByRole("region", { name: of }).getByRole("link", { name: "See them all" });

test("the start page's pictures lead to their own pages, by the addresses they show", async ({
	page,
}) => {
	await openEditor(page, "/", true);
	const patterns = page.getByRole("region", { name: "Patterns" }).locator("a:has(img)");
	// Four of as many kinds, others at each visit.
	expect(new Set(await patterns.locator("span").allTextContents()).size).toBe(4);
	const address = await patterns.first().getAttribute("href");
	expect(address).toMatch(/^\/patterns\/[a-z-]+\/[a-z-]+$/);
	await patterns.first().click();
	await expect(page).toHaveURL(new RegExp(`${address}$`));
	await page.goBack();
	const gradient = page.getByRole("region", { name: "Gradients" }).locator("a:has(img)");
	await expect(gradient).toHaveAttribute("href", /^\/gradients\/[a-z-]+$/);
	const itsAddress = await gradient.getAttribute("href");
	await gradient.click();
	await expect(page).toHaveURL(new RegExp(`${itsAddress}$`));
	await page.goBack();
	await seeThemAll(page, "Patterns").click();
	await expect(page).toHaveURL(/\/patterns$/);
});

test("the start page leads to the gradients, and to the editor to make one", async ({ page }) => {
	await page.goto("/");
	await seeThemAll(page, "Gradients").click();
	await expect(page).toHaveURL(/\/gradients$/);
	await page.goBack();
	await page.getByRole("link", { name: "Make a gradient" }).click();
	await expect(page).toHaveURL(/\/gradients\/editor/);
});

test("Randomize shows four others, which are still there on coming back", async ({ page }) => {
	await openEditor(page, "/", true);
	const patterns = page.getByRole("region", { name: "Patterns" });
	const pictures = patterns.locator("a img");
	const files = () => pictures.evaluateAll((all) => all.map((one) => one.getAttribute("src")));
	const seen = await files();

	for (let press = 0; press < 3; press++) {
		await patterns.getByRole("button", { name: "Randomize" }).click();
		await expect.poll(files).not.toEqual(seen.slice(-4));
		const now = await files();
		expect(now).toHaveLength(4);
		expect(now.filter((file) => seen.includes(file))).toEqual([]);
		seen.push(...now);
	}

	await patterns.getByRole("link", { name: "See them all" }).click();
	await goToPage(page, "Editor");
	await expect.poll(files).toEqual(seen.slice(-4));
});

test("the start page shows the last document first, and the next one once it's deleted", async ({
	page,
}) => {
	await keepDocs(page, ["Older", "Newer"]);
	const last = page.getByRole("region", { name: "Your last document" });
	const others = page.getByRole("list", { name: "Recent documents" });
	await expect(last.getByRole("heading", { level: 2 })).toHaveText("Newer");
	await expect(others.getByRole("button", { name: /^Older/ })).toBeVisible();
	await last.getByRole("button", { name: "More for Newer" }).click();
	await page.getByRole("menuitem", { name: "Delete…" }).click();
	await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
	await expect(last.getByRole("heading", { level: 2 })).toHaveText("Older");
	await expect(others).toHaveCount(0);
	await last.getByRole("button", { name: "Continue" }).click();
	await expect.poll(() => read(page, (s) => [s.isHome, s.doc.name])).toEqual([false, "Older"]);
});

test("someone new sees a vector and a pixel picture, and each opens as a document", async ({
	page,
}) => {
	await openEditor(page, "/", true);
	const editor = page.getByRole("region", { name: "Editor" });
	await editor.getByRole("button", { name: "Open Lighthouse at dusk, a pixel picture" }).click();
	await expect
		.poll(() => read(page, (s) => [s.isHome, s.doc.name, s.isInPixels]))
		.toEqual([false, "Lighthouse at dusk", true]);
	// Not theirs until it's changed, so the page is as it was.
	await page.getByRole("menuitem", { name: "File" }).click();
	await page.getByRole("menuitem", { name: "Close" }).click();
	await editor.getByRole("button", { name: "Open the Solar System template" }).click();
	await expect
		.poll(() => read(page, (s) => [s.isHome, s.doc.name]))
		.toEqual([false, "Solar System"]);
});

test("all the kept documents are a press away, once there are more than the column holds", async ({
	page,
}) => {
	await keepDocs(page, ["One", "Two", "Three", "Four", "Five"]);
	await page.getByRole("button", { name: "See all 5" }).click();
	const list = page.getByRole("region", { name: "Your documents" });
	await expect(list).toBeInViewport();
	await list.getByRole("button", { name: /^One/ }).click();
	await expect.poll(() => read(page, (s) => [s.isHome, s.doc.name])).toEqual([false, "One"]);
});

test("SVG code pasted from the start page starts a document, and Cancel leaves the page be", async ({
	page,
}) => {
	await openEditor(page, "/", true);
	const openBox = async () => {
		await page.getByRole("menuitem", { name: "File" }).click();
		await page.getByRole("menuitem", { name: "Paste SVG code…" }).click();
	};
	await openBox();
	await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
	await expect(page.getByRole("dialog")).toBeHidden();
	expect(await read(page, (s) => s.isHome)).toBe(true);
	await openBox();
	await page
		.getByRole("textbox", { name: "SVG code" })
		.fill('<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="15" fill="red"/></svg>');
	await page.getByRole("dialog").getByRole("button", { name: "Import" }).click();
	await expect.poll(() => read(page, (s) => [s.isHome, s.doc.shapes.length])).toEqual([false, 1]);
});
