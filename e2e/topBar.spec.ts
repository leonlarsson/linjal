import { act, expect, goToPage, openEditor, openMore, test } from "./editor";
import { keptPattern, onCleanPatternsPage } from "./patternPages";

test("the editor's top bar folds as far as it must to fit any window, and unfolds again", async ({
	page,
}) => {
	await openEditor(page, "/template/spotlights");
	const bar = page.getByRole("banner").first();
	const lead = bar.locator("> div").first();

	for (const width of [1600, 1300, 1200, 1100, 1000, 920, 901, 1000, 1100, 1300, 1600]) {
		await page.setViewportSize({ width, height: 800 });
		// Nothing runs off its edge: it's never wider than the window.
		await expect.poll(() => bar.evaluate((one) => one.scrollWidth <= one.clientWidth)).toBe(true);
		const exportButton = await page.getByRole("button", { name: "Export" }).boundingBox();
		expect((exportButton?.x ?? width) + (exportButton?.width ?? 0)).toBeLessThanOrEqual(width);
		const before = await lead.boundingBox();
		const title = await page.getByRole("button", { name: "Spotlights", exact: true }).boundingBox();
		expect(title?.x ?? 0).toBeGreaterThanOrEqual((before?.x ?? 0) + (before?.width ?? 0));
		// And it's never squeezed to make room: the bar folds first.
		const shown = await bar.locator("> h1").first().boundingBox();
		expect(shown?.width ?? 0).toBeGreaterThanOrEqual(120);
	}

	await expect(page.getByRole("menuitem", { name: "Help" })).toBeVisible();
	const title = await page.getByRole("button", { name: "Spotlights", exact: true }).boundingBox();
	expect(Math.abs((title?.x ?? 0) + (title?.width ?? 0) / 2 - 800)).toBeLessThan(2);
});

test("the patterns page's top bar runs across it like the editor's, first on a phone, its name the way back", async ({
	page,
}) => {
	const bar = page
		.getByRole("banner")
		.filter({ has: page.getByRole("heading", { name: "Pattern editor" }) });

	for (const size of [
		{ width: 1440, height: 900 },
		{ width: 390, height: 844 },
	]) {
		await page.setViewportSize(size);
		await page.goto("/patterns/editor");
		await expect(bar).toBeVisible();
		const box = await bar.boundingBox();
		expect(box?.y).toBe(0);
		expect(box?.width).toBe(size.width);
		await expect(bar.getByRole("button", { name: "Open in editor" })).toBeVisible();

		if (size.width > 900) {
			expect(box?.height).toBe(48);
		}
	}

	await bar.getByRole("link", { name: "Linjal", exact: true }).click();
	await page.waitForURL((url) => url.pathname === "/");
});

test("a page's name is a menu of the others, and back", async ({ page }) => {
	await page.goto("/patterns/editor");
	await page.getByRole("heading", { name: "Pattern editor" }).click();
	await page.getByRole("menuitem", { name: /^Slice/ }).click();
	await page.waitForURL((url) => url.pathname === "/patterns/slice");
	await page.getByRole("heading", { name: "Slice" }).click();
	await page.getByRole("menuitem", { name: /^Pattern generator/ }).click();
	await page.waitForURL((url) => url.pathname === "/patterns/generator");
});

test("the pages menu goes to the editor and back to the pattern last shown", async ({ page }) => {
	await page.goto("/patterns/editor");
	await expect(page.getByRole("button", { name: "Open in editor" })).toBeVisible();
	const shown = (await keptPattern(page)).link;
	expect(shown).not.toBe("");
	await page.evaluate(() => {
		const w = window as { emptyFrames?: number };
		w.emptyFrames = 0;
		new MutationObserver(() => {
			if (document.querySelector("[aria-busy='true']")) {
				w.emptyFrames = (w.emptyFrames ?? 0) + 1;
			}
		}).observe(document.body, { childList: true, subtree: true });
	});
	await page.waitForTimeout(600);
	await goToPage(page, "Editor");
	await page.waitForURL((url) => url.pathname === "/");
	// The address changes a moment before the page does.
	await expect(page.getByRole("button", { name: "Start page" })).toBeVisible();
	// Neither way loads the page again: something left on it is still there after.
	await page.evaluate(() => {
		(window as { stayed?: boolean }).stayed = true;
	});
	await goToPage(page, "Pattern editor");
	await onCleanPatternsPage(page);
	expect((await keptPattern(page)).link).toBe(shown);
	await expect(page.getByRole("button", { name: "Open in editor" })).toBeVisible();
	await goToPage(page, "Editor");
	await page.waitForURL((url) => url.pathname === "/");
	expect(await page.evaluate(() => (window as { stayed?: boolean }).stayed)).toBe(true);
	expect(await page.evaluate(() => (window as { emptyFrames?: number }).emptyFrames)).toBe(0);
});

test("About is a splash with the version and where to write, the same on every page", async ({
	page,
}) => {
	const dialog = page.getByRole("dialog", { name: "About Linjal" });
	const looksRight = async () => {
		await expect(
			dialog.getByText("Linjal is free, has no ads, and is made by one developer."),
		).toBeVisible();
		await expect(dialog.getByRole("img", { name: /mark/ })).toBeVisible();
		await expect(dialog.getByText(/^Version \w+ \d+, \d{4} \([0-9a-f]{7}\)$/)).toBeVisible();
		const problem = await dialog
			.getByRole("link", { name: "Report a problem" })
			.getAttribute("href");
		expect(new URL(problem ?? "").pathname).toBe("/leonlarsson/linjal/issues/new");
		expect(new URL(problem ?? "").searchParams.get("body")).toMatch(/Version: .+/);
		await expect(dialog.getByRole("link", { name: "Request a feature" })).toBeVisible();
		await expect(dialog.getByRole("link", { name: "Support Linjal" })).toBeVisible();
		await expect
			.poll(() => dialog.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth))
			.toBeGreaterThan(0);
		await page.keyboard.press("Escape");
		await expect(dialog).toHaveCount(0);
	};
	await page.goto("/");
	await page.getByRole("button", { name: "About", exact: true }).click();
	await looksRight();
	await page.goto("/patterns/editor");
	await openMore(page);
	await page.getByRole("menuitem", { name: "About Linjal" }).click();
	await looksRight();
	await openEditor(page);
	await page.getByRole("menuitem", { name: "Help" }).click();
	await page.getByRole("menuitem", { name: "About Linjal" }).click();
	await looksRight();
	// The pattern generator is a click away, and About isn't left open behind.
	await act(page, (s) => s.setDialog("about"));
	await dialog.getByRole("button", { name: "Open pattern generator" }).click();
	await expect(page).toHaveURL(/\/patterns\/generator$/);
	await expect(dialog).toHaveCount(0);
	await openMore(page);
	await page.getByRole("menuitem", { name: "About Linjal" }).click();
	await expect(dialog.getByRole("button", { name: "Open pattern generator" })).toHaveCount(0);
	await page.keyboard.press("Escape");
	// The page's undo doesn't work behind it, and does once it's closed.
	await page.getByRole("button", { name: "Randomize" }).click();
	const undo = page.getByRole("button", { name: /^Undo/ });
	await expect(undo).toBeEnabled();
	await openMore(page);
	await page.getByRole("menuitem", { name: "About Linjal" }).click();
	await expect(dialog).toBeVisible();
	await page.keyboard.press("Control+z");
	await page.keyboard.press("Escape");
	await expect(dialog).toHaveCount(0);
	await expect(undo).toBeEnabled();
	await page.keyboard.press("Control+z");
	await expect(undo).toBeDisabled();
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/patterns/editor");
	await openMore(page);
	await page.getByRole("menuitem", { name: "About Linjal" }).click();
	const box = await dialog.boundingBox();
	const picture = await dialog.locator("img").boundingBox();
	expect((box?.x ?? -1) >= 0 && (box?.y ?? -1) >= 0).toBe(true);
	expect((box?.y ?? 0) + (box?.height ?? 999)).toBeLessThanOrEqual(844);
	expect(picture?.width ?? 0).toBeGreaterThan(350);
});
