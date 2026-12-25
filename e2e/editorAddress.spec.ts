import type { Page } from "@playwright/test";

import { act, expect, openEditor, read, test } from "./editor";

/** The start page is at `/` and the open document at `/editor`, however one gets to either. */

const isAt = (page: Page, path: string) =>
	expect.poll(() => new URL(page.url()).pathname).toBe(path);

const home = (page: Page) => page.locator("[data-home]");

const nameIt = (page: Page, name: string) =>
	act(
		page,
		(s, to) =>
			s.commit((doc) => {
				doc.name = to;
			}),
		name,
	);

/** Starts a blank document from the start page and has it kept. */
const startNamed = async (page: Page, name: string) => {
	await page.getByRole("button", { name: "New", exact: true }).click();
	await isAt(page, "/editor");
	await nameIt(page, name);
	await expect(page.getByRole("button", { name: "Autosaved" })).toBeVisible();
	await expect
		.poll(() => page.evaluate(() => Object.keys(localStorage).some((key) => key.endsWith(":open"))))
		.toBe(true);
};

test("the start page and the open document each have an address", async ({ page }) => {
	// With nothing open the editor's address is the start page's.
	await page.goto("/editor");
	await isAt(page, "/");
	await expect(home(page)).toBeVisible();
	await startNamed(page, "Mine");

	// The mark, Back and Forward go between them, and the document stays as it was, undo and all.
	await page.getByRole("link", { name: "Linjal", exact: true }).click();
	await isAt(page, "/");
	await expect(home(page)).toBeVisible();
	await expect(page.getByRole("region", { name: "Your last document" })).toBeVisible();
	await page.goBack();
	await isAt(page, "/editor");
	await expect(home(page)).toBeHidden();
	expect(await read(page, (s) => [s.doc.name, s.past.length])).toEqual(["Mine", 1]);
	await page.goBack();
	await isAt(page, "/");
	await expect(home(page)).toBeVisible();
	await page.goForward();
	await expect(home(page)).toBeHidden();

	// A reload stays where it was, in either place.
	await page.reload();
	await expect(page.getByRole("menuitem", { name: "File" })).toBeVisible();
	await expect.poll(() => read(page, (s) => [s.isHome, s.doc.name])).toEqual([false, "Mine"]);
	await isAt(page, "/editor");
	await page
		.getByRole("navigation", { name: "Pages" })
		.getByRole("link", { name: "Editor" })
		.click();
	await isAt(page, "/");
	await page.reload();
	await expect(home(page)).toBeVisible();
	await page
		.getByRole("button", { name: /^Continue/ })
		.first()
		.click();
	await isAt(page, "/editor");
	expect(await read(page, (s) => [s.isHome, s.doc.name])).toEqual([false, "Mine"]);
});

test("Editor on the patterns pages leads to the open document, or to the start page", async ({
	page,
}) => {
	const editorHalf = page
		.getByRole("navigation", { name: "Pages" })
		.getByRole("link", { name: "Editor" });
	await page.goto("/patterns");
	await expect(editorHalf).toHaveAttribute("href", "/");
	await editorHalf.click();
	await expect(home(page)).toBeVisible();
	await startNamed(page, "Mine");
	await page.goto("/patterns/slice");
	await expect(editorHalf).toHaveAttribute("href", "/editor");
	await editorHalf.click();
	await isAt(page, "/editor");
	await expect.poll(() => read(page, (s) => s.doc.name)).toBe("Mine");
	await expect(page.getByRole("menuitem", { name: "File" })).toBeVisible();
	// And back to the page the patterns were left on.
	await page
		.getByRole("navigation", { name: "Pages" })
		.getByRole("link", { name: "Patterns" })
		.click();
	await isAt(page, "/patterns/slice");
});

test("Editor on the start page starts a drawing when nothing is open", async ({ page }) => {
	await page.goto("/");
	await expect(home(page)).toBeVisible();
	await page
		.getByRole("navigation", { name: "Pages" })
		.getByRole("link", { name: "Editor" })
		.click();
	await isAt(page, "/editor");
	await expect(home(page)).toBeHidden();
	expect(await read(page, (s) => s.isHome)).toBe(false);
});

test("closing and deleting lead to the start page, and Back never to an empty editor", async ({
	page,
}) => {
	await page.goto("/");
	await startNamed(page, "Mine");
	await page.getByRole("menuitem", { name: "File" }).click();
	await page.getByRole("menuitem", { name: "Close" }).click();
	await isAt(page, "/");
	await expect(home(page)).toBeVisible();
	await page.goBack();
	await isAt(page, "/");
	await expect(home(page)).toBeVisible();
});

test("a link that's looked at leaves for the document it was opened over", async ({ page }) => {
	await page.goto("/");
	await startNamed(page, "Mine");
	await openEditor(page, "/template/lit-gem", true);
	await page.getByRole("button", { name: "Close", exact: true }).click();
	await isAt(page, "/editor");
	await expect.poll(() => read(page, (s) => [s.isHome, s.doc.name])).toEqual([false, "Mine"]);

	await openEditor(page, "/template/lit-gem", true);
	await page.getByRole("button", { name: "Edit a copy" }).click();
	await isAt(page, "/editor");
	await page.reload();
	await expect(page.getByRole("menuitem", { name: "File" })).toBeVisible();
	await expect.poll(() => read(page, (s) => [s.isHome, s.viewing])).toEqual([false, null]);
});
