import { expect, type Page, test } from "@playwright/test";

import { APP_NAME } from "#/lib/app";

import { openEditor } from "./editor";

/** Where the patterns page keeps the pattern it opens on. */
const KEPT_KEY = `${APP_NAME.toLowerCase()}:patternPage`;

const linkOf = (seed: number, colors: string[]) =>
	Buffer.from(
		JSON.stringify({ v: 15, pattern: { kind: "squares", seed, colors }, width: 480, height: 300 }),
	).toString("base64url");

const keptLink = (page: Page) => page.evaluate((key) => localStorage.getItem(key), KEPT_KEY);

const picture = (page: Page) => page.getByRole("main").locator("canvas").first();
const startAnew = (page: Page) => page.getByRole("button", { name: "Start with a new pattern" });
const undo = (page: Page) => page.getByRole("button", { name: "Undo", exact: true });

test("a pattern that breaks the page can be left, and doesn't come back", async ({ page }) => {
	const good = `/patterns#${linkOf(5, ["#0b0b10", "#e0b341"])}`;
	// No pattern breaks the page by itself, or it'd be mended: one color can't be drawn here.
	await page.addInitScript(() => {
		const { fill } = CanvasRenderingContext2D.prototype;
		CanvasRenderingContext2D.prototype.fill = function (
			this: CanvasRenderingContext2D,
			...how: unknown[]
		) {
			if (this.fillStyle === "#123456" && this.canvas.isConnected) {
				throw new Error("This color can't be drawn");
			}
			fill.apply(this, how as [Path2D, CanvasFillRule?]);
		};
	});
	await page.goto(good);
	await expect.poll(() => keptLink(page)).toBeTruthy();
	const first = await keptLink(page);

	// The picture alone gives way, at a reload too; undo leads out of it.
	await page.goto(`/patterns#${linkOf(5, ["#0b0b10", "#123456"])}`);
	const message = page.getByText("This pattern can't be drawn");
	await expect(message).toBeVisible();
	await expect.poll(() => keptLink(page)).not.toBe(first);
	const broken = await keptLink(page);
	await page.reload();
	await expect(message).toBeVisible();
	await undo(page).click();
	await expect(picture(page)).toBeVisible();
	await expect(message).toBeHidden();
	await page.getByRole("button", { name: "Redo", exact: true }).click();
	await expect(message).toBeVisible();

	// The whole page gives way while it's the pattern that's kept, at every visit.
	await page.addInitScript(
		([key, link]) => {
			const Real = window.ResizeObserver;
			window.ResizeObserver = class extends Real {
				constructor(callback: ResizeObserverCallback) {
					if (localStorage.getItem(key) === link) {
						throw new Error("The kept pattern broke the page");
					}
					super(callback);
				}
			};
		},
		[KEPT_KEY, broken] as const,
	);
	const stopped = page.getByText("The pattern generator stopped working");
	await page.reload();
	await expect(stopped).toBeVisible();
	await page.reload();
	await expect(stopped).toBeVisible();
	expect(
		new URL(
			(await page.getByRole("link", { name: "Report a problem" }).getAttribute("href")) ?? "",
		).searchParams.get("body"),
	).toContain("Page: /patterns/editor\nError: The kept pattern broke the page");
	await startAnew(page).click();
	await expect(picture(page)).toBeVisible();
	await expect(stopped).toBeHidden();
	expect(await keptLink(page)).not.toBe(broken);

	// What's an undo away is the pattern before it, and the next visit opens as ever.
	await undo(page).click();
	await expect.poll(() => keptLink(page)).toBe(first);
	await expect(undo(page)).toBeDisabled();
	await expect(page.getByRole("button", { name: "Back to link" })).toHaveCount(0);
	await page.reload();
	await expect(picture(page)).toBeVisible();
	await expect(stopped).toBeHidden();
});

test("an editor that broke leads to the start page, with the document still kept", async ({
	page,
}) => {
	await openEditor(page);
	await page.evaluate(() => {
		const { doc } = globalThis.__editorStore.getState();
		globalThis.__editorStore.setState({ doc: { ...doc, name: "Kept drawing" } });
	});
	// A setting that isn't there breaks the bar that reads it, and is no part of the document.
	await page.evaluate(() => {
		const state = globalThis.__editorStore.getState();
		const { sidePanelWidth: _, ...preferences } = state.preferences;
		Object.defineProperty(preferences, "sidePanelWidth", {
			get: () => {
				if (globalThis.__editorStore.getState().isHome) {
					return 300;
				}
				throw new Error("The editor broke");
			},
		});
		globalThis.__editorStore.setState({ preferences: preferences as typeof state.preferences });
	});
	await expect(page.getByText("The editor stopped working")).toBeVisible();
	await page.getByRole("button", { name: "Go to the start page" }).click();
	await expect(page.locator("[data-home]")).toBeVisible();
	await expect(page.getByText("Kept drawing").first()).toBeVisible();
	await page.reload();
	await expect(page.locator("[data-home]")).toBeVisible();
});
