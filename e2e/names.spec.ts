import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";

import { expect, read, test } from "./editor";

const word = (page: Page) => page.getByLabel("Word", { exact: true }).first();
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** What's typed gets its own picture a moment after typing rests; the address then says so. */
const type = async (page: Page, text: string) => {
	await word(page).fill(text);
	await expect(page).toHaveURL(new RegExp(`/name#${encodeURIComponent(text)}$`));
};

test("the names page opens still on a name, ready to be typed over", async ({ page }) => {
	await page.goto("/name");
	await expect(word(page)).toBeFocused();
	await expect(word(page)).not.toHaveValue("");
	await expect(button(page, "Play")).toHaveCount(0);
	await page.keyboard.type("Zoë");
	await expect(page).toHaveURL(/\/name#Zo%C3%AB$/);
});

test("a word is changed as any pattern is, and its link holds what was changed", async ({
	page,
}) => {
	await page.goto("/name#Anna");
	await expect(word(page)).toHaveValue("Anna");
	await button(page, "Sticker").click();
	await expect(button(page, "Sticker")).toHaveAttribute("aria-pressed", "true");
	await expect(page).toHaveURL(/#.{200,}/);
	await page.reload();
	await expect(word(page)).toHaveValue("Anna");
	await expect(button(page, "Sticker")).toHaveAttribute("aria-pressed", "true");
});

test("a word is kept out of the title and of what the browser keeps", async ({ page }) => {
	await page.goto("/name");
	await type(page, "Siobhan");
	await page.goto("/patterns");
	await button(page, "Randomize").waitFor();
	const kept = await page.evaluate(() =>
		Object.values(localStorage).map((value) => {
			try {
				return `${value}${atob(value.replace(/-/g, "+").replace(/_/g, "/"))}`;
			} catch {
				return value;
			}
		}),
	);
	expect(kept.join()).not.toContain("Siobhan");
	expect(await page.title()).not.toContain("Siobhan");
});

test("a word opens in the editor as real text, with its pattern live", async ({ page }) => {
	await page.goto("/name#Anna");
	await button(page, "Clear").click();
	await button(page, "Open in editor").click();
	await expect
		.poll(() =>
			read(page, (s) => ({
				texts: s.doc.shapes.filter((shape) => shape.text).length,
				words: s.doc.groups.flatMap((group) => group.pattern?.words ?? []).map((one) => one.text),
			})),
		)
		.toEqual({ texts: 1, words: ["Anna"] });
});

test("a word is saved as a PNG", async ({ page }) => {
	await page.goto("/name#Anna");
	await expect(word(page)).toHaveValue("Anna");
	await button(page, "Export").click();
	const saved = page.waitForEvent("download");
	await page.getByRole("menuitem", { name: /PNG/ }).first().click();
	expect(
		readFileSync(await (await saved).path())
			.subarray(1, 4)
			.toString(),
	).toBe("PNG");
});
