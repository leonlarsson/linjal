import { expect, type Page, test } from "@playwright/test";

import { TRAIL_KEY } from "#/editor/explore/exploreInHand";
import { APP_NAME } from "#/lib/app";
import { PRINT_KEY } from "#/lib/keptPrint";
import { SLICE_KEY } from "#/lib/keptSlice";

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

/** Has a page break as it's drawn for as long as what it keeps under a key is this. */
const breakOver = (page: Page, key: string, kept: string) =>
	page.addInitScript(
		([where, broken]) => {
			const Real = window.ResizeObserver;
			window.ResizeObserver = class extends Real {
				constructor(callback: ResizeObserverCallback) {
					if ([localStorage, sessionStorage].some((kept) => kept.getItem(where) === broken)) {
						throw new Error("What's kept broke the page");
					}

					super(callback);
				}
			};
		},
		[key, kept] as const,
	);

/** What a page to play on keeps under a key, once it's there. */
const keptUnder = async (
	page: Page,
	key: string,
	where: "localStorage" | "sessionStorage" = "localStorage",
) => {
	const read = () => page.evaluate(([at, from]) => window[at].getItem(from), [where, key] as const);
	await expect.poll(read, { timeout: 30_000 }).toBeTruthy();

	return (await read()) ?? "";
};

test("a pattern that breaks the page can be left, and doesn't come back", async ({ page }) => {
	const good = `/patterns/editor#${linkOf(5, ["#0b0b10", "#e0b341"])}`;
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
	await page.goto(`/patterns/editor#${linkOf(5, ["#0b0b10", "#123456"])}`);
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
	await breakOver(page, KEPT_KEY, broken ?? "");
	const stopped = page.getByText("The pattern generator stopped working");
	await page.reload();
	await expect(stopped).toBeVisible();
	await page.reload();
	await expect(stopped).toBeVisible();
	expect(
		new URL(
			(await page.getByRole("link", { name: "Report a problem" }).getAttribute("href")) ?? "",
		).searchParams.get("body"),
	).toContain("Page: /patterns/editor\nError: What's kept broke the page");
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

for (const { name, address, key, noun } of [
	{ name: "Overprint", address: "/patterns/overprint", key: PRINT_KEY, noun: "print" },
	{ name: "Slice", address: "/patterns/slice", key: SLICE_KEY, noun: "picture" },
]) {
	test(`a ${noun} that breaks ${name} can be left, and doesn't come back`, async ({ page }) => {
		await page.goto(address);
		const broken = await keptUnder(page, key);
		await breakOver(page, key, broken);
		await page.reload();
		const stopped = page.getByText(`${name} stopped working`);
		await expect(stopped).toBeVisible();
		await page.getByRole("button", { name: `Start with a new ${noun}` }).click();
		await expect(stopped).toBeHidden();
		await expect.poll(() => keptUnder(page, key)).not.toBe(broken);
		await page.reload();
		await expect(page.getByRole("button", { name: "Open in editor" })).toBeVisible();
		await expect(stopped).toBeHidden();
	});
}

test("walls that break Explore can be left for the first one", async ({ page }) => {
	await page.goto(`/patterns/explore#${linkOf(5, ["#0b0b10", "#e0b341"])}`);
	const trail = await keptUnder(page, TRAIL_KEY, "sessionStorage");
	await breakOver(page, TRAIL_KEY, trail);
	await page.reload();
	const stopped = page.getByText("Explore stopped working");
	await expect(stopped).toBeVisible();
	await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();
	await page.getByRole("button", { name: "Start over" }).click();
	await expect(stopped).toBeHidden();
	await expect(page.getByText(/scroll to go into it/)).toBeVisible();
	await page.reload();
	await expect(page.getByText(/scroll to go into it/)).toBeVisible();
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
