import type { Page } from "@playwright/test";

import { act, expect, openEditor, read, test } from "./editor";

/** Keeps a document under each of these names, the last one latest, and shows the start page. */
const keepDocs = async (page: Page, names: string[]) => {
	for (const name of names) {
		await openEditor(page, "/", true);
		if (await read(page, (s) => s.isHome)) {
			await page.getByRole("button", { name: "New", exact: true }).click();
		} else {
			await act(page, (s) => s.setDialog("new"));
			await page.getByRole("button", { name: /^Create/ }).click();
			await expect(page.getByRole("dialog")).toBeHidden();
		}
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

const drawLine = async (page: Page) => {
	const canvas = page.getByRole("region", { name: "Draw a line" }).locator("canvas").last();
	const box = await canvas.boundingBox();
	const at = (share: number) =>
		[
			(box?.x ?? 0) + (box?.width ?? 0) * (0.25 + share * 0.4),
			(box?.y ?? 0) + (box?.height ?? 0) * (0.4 + 0.15 * Math.sin(share * 6)),
		] as const;
	await page.mouse.move(...at(0));
	await page.mouse.down();
	for (let step = 1; step <= 20; step++) {
		await page.mouse.move(...at(step / 20));
	}
	await page.mouse.up();
};

test("a line drawn on the start page becomes heat maps, and opens in the editor as drawn", async ({
	page,
}) => {
	await openEditor(page, "/", true);
	await drawLine(page);
	const made = page.getByRole("link", { name: /^Open Heat map, .+ in pattern generator$/ });
	await expect(made).toHaveCount(4);
	// Each opens as the pattern it is, and the lines are still there on coming back.
	await made.first().click();
	await page.waitForURL((url) => url.pathname === "/patterns/editor" && url.hash === "");
	await expect(
		page
			.getByRole("group", { name: "Pattern", exact: true })
			.getByRole("button", { name: "Heat map", exact: true }),
	).toHaveAttribute("aria-pressed", "true");
	await page.goBack();
	await expect(made).toHaveCount(4);
	// Undone, the ready-made ones are back; done again, the heat maps.
	await page.getByRole("button", { name: "Undo" }).click();
	await expect(made).toHaveCount(0);
	await page.getByRole("button", { name: "Redo" }).click();
	await expect(made).toHaveCount(4);
	await page.getByRole("button", { name: "Open in editor" }).click();
	await expect.poll(() => read(page, (s) => s.isHome)).toBe(false);
	expect(await read(page, (s) => s.doc.shapes.length)).toBeGreaterThan(0);
	// It's a document of one's own at once, kept without another change.
	const name = await read(page, (s) => s.doc.name);
	await openEditor(page, "/", true);
	expect(await read(page, (s) => [s.isHome, s.doc.name])).toEqual([false, name]);
});

test("what turns by itself in the place to draw can be paused, and turned again", async ({
	page,
}) => {
	await openEditor(page, "/", true);
	const turning = () =>
		page.evaluate(
			() => document.getAnimations().filter((one) => one.playState === "running").length,
		);
	const pause = page.getByRole("button", { name: "Pause", exact: true });
	const play = page.getByRole("button", { name: "Play", exact: true });
	await drawLine(page);
	await expect.poll(turning).toBeGreaterThan(0);
	await pause.click();
	await expect.poll(turning).toBe(0);
	await play.click();
	await expect.poll(turning).toBeGreaterThan(0);
	// Come to rest by itself, it can go once more.
	await page.evaluate(() => {
		for (const one of document.getAnimations()) {
			one.finish();
		}
	});
	await play.click();
	await expect(pause).toBeVisible();
	await expect.poll(turning).toBeGreaterThan(0);
});

test("a pattern on the start page opens in the pattern generator", async ({ page }) => {
	await openEditor(page, "/", true);
	await page.getByRole("link", { name: "Open Contours in pattern generator" }).click();
	await page.waitForURL((url) => url.pathname === "/patterns/editor" && url.hash === "");
	await expect(
		page
			.getByRole("group", { name: "Pattern", exact: true })
			.getByRole("button", { name: "Contours", exact: true }),
	).toHaveAttribute("aria-pressed", "true");
	// It's one the site offered, not a link to go back to. Another from there is a step of its own.
	await expect(page.getByRole("button", { name: "Back to link" })).toHaveCount(0);
	await page.getByRole("link", { name: "Editor", exact: true }).click();
	await page.getByRole("link", { name: "Open Flow in pattern generator" }).click();
	const kindInHand = page
		.getByRole("group", { name: "Pattern", exact: true })
		.locator("[aria-pressed=true]");
	await expect(kindInHand).toHaveText("Flow");
	await page.getByRole("button", { name: "Undo", exact: true }).click();
	await expect(kindInHand).toHaveText("Contours");
});

test("the start page shows the last document first, and the next one once it's deleted", async ({
	page,
}) => {
	await keepDocs(page, ["Older", "Newer"]);
	const last = page.getByRole("region", { name: "Your last document" });
	const others = page.getByRole("region", { name: "Other documents" });
	await expect(last.getByRole("heading", { level: 1 })).toHaveText("Newer");
	await expect(others.getByRole("button", { name: /^Older/ })).toBeVisible();
	await last.getByRole("button", { name: "More for Newer" }).click();
	await page.getByRole("menuitem", { name: "Delete…" }).click();
	await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
	await expect(last.getByRole("heading", { level: 1 })).toHaveText("Older");
	await expect(others).toHaveCount(0);
	await last.getByRole("button", { name: "Continue" }).click();
	await expect.poll(() => read(page, (s) => [s.isHome, s.doc.name])).toEqual([false, "Older"]);
	// The place to draw is still there, and the document stays where it is meanwhile.
	await page.getByRole("menuitem", { name: "File" }).click();
	await page.getByRole("menuitem", { name: "Close" }).click();
	await page.getByRole("button", { name: "Draw a line" }).click();
	await expect(page.getByRole("region", { name: "Draw a line" })).toBeVisible();
	await page.getByRole("button", { name: "Back to Older" }).click();
	await expect(last.getByRole("heading", { level: 1 })).toHaveText("Older");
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
