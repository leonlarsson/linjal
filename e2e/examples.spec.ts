import type { Page } from "@playwright/test";

import { act, expect, openEditor, openExamples, pickExample, read, test } from "./editor";

/** The patterns page, opened on a pattern of a kind. */
const openPatterns = async (page: Page, kind = "waves", more: object = {}) => {
	const picture = { v: 4, pattern: { kind, seed: 5 }, width: 480, height: 270, ...more };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await expect(page.getByRole("button", { name: /^Show all \d+$/ })).toBeVisible();
};

const rowOf = (page: Page) => page.getByRole("group", { name: "Examples" });

/** The kind in hand on the patterns page, as its picture says. */
const kindInHand = (page: Page) =>
	page.getByRole("group", { name: "Pattern" }).locator("[aria-pressed=true]");

test("an example is picked from all of them by eye, and undo takes it back", async ({ page }) => {
	await openPatterns(page);
	// Beside the kinds, the kind in hand's own, no more than a row.
	await expect(rowOf(page).getByRole("button", { name: /^Valley/ })).toBeVisible();
	expect(await rowOf(page).locator("[aria-pressed]").count()).toBeLessThanOrEqual(4);
	const gallery = await openExamples(page);
	const tiles = gallery.locator("[data-example]");
	const all = await tiles.count();
	// All of them are still pictures; those that can also move can be had alone.
	const onlyMoving = gallery.getByRole("switch", { name: "Moving only" });
	await onlyMoving.click();
	await expect(tiles.first()).toHaveAttribute("data-moves", "true");
	await expect(gallery.locator("[data-example]:not([data-moves])")).toHaveCount(0);
	await onlyMoving.click();
	await expect(tiles).toHaveCount(all);
	// By family, and searched by a color on top of that.
	await gallery.getByRole("tab", { name: "Tilings" }).click();
	await expect(gallery.getByRole("button", { name: /^Volt,/ })).toBeVisible();
	await expect(gallery.getByRole("button", { name: /^Kelp,/ })).toHaveCount(0);
	await gallery.getByRole("textbox", { name: "Search the examples" }).fill("green black");
	await expect(gallery.getByRole("button", { name: /^Volt,/ })).toBeVisible();
	await expect(gallery.getByRole("button", { name: /^Honeycomb,/ })).toHaveCount(0);
	await gallery.getByRole("button", { name: /^Volt,/ }).click();
	await expect(gallery).toHaveCount(0);
	await expect(kindInHand(page)).toHaveText("Shards");
	await expect(rowOf(page).getByRole("button", { name: /^Volt/ })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await page.keyboard.press("ControlOrMeta+z");
	await expect(kindInHand(page)).toHaveText("Waves");
	// Opened again to try the next, it's as it was left.
	await openExamples(page);
	await expect(gallery.getByRole("textbox", { name: "Search the examples" })).toHaveValue(
		"green black",
	);
	await gallery.getByRole("textbox", { name: "Search the examples" }).fill("nothing like this");
	await gallery.getByRole("button", { name: "Show all examples" }).click();
	await expect(tiles).toHaveCount(all);
});

test("an example replaces what's held too, and says so first", async ({ page }) => {
	await openPatterns(page);
	await page.getByRole("button", { name: "Hold kind" }).click();
	await page.getByRole("button", { name: "Hold colors" }).click();
	const gallery = await openExamples(page);
	await expect(gallery).toContainText("even the kind and colors you hold");
	await gallery.getByRole("button", { name: /^Pebbles,/ }).click();
	await expect(kindInHand(page)).toHaveText("Bubbles");
	await expect(rowOf(page).getByRole("button", { name: /^Pebbles/ })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await expect(page.getByRole("switch", { name: "Repeats" })).toBeChecked();
});

test("the examples are looked through and picked with the keyboard alone", async ({ page }) => {
	await openPatterns(page);
	const gallery = await openExamples(page);
	const search = gallery.getByRole("textbox", { name: "Search the examples" });
	await search.focus();
	await page.keyboard.press("ArrowDown");
	const tiles = gallery.locator("[data-example]");
	await expect(tiles.nth(0)).toBeFocused();
	await page.keyboard.press("ArrowRight");
	await expect(tiles.nth(1)).toBeFocused();
	await page.keyboard.press("ArrowLeft");
	await expect(tiles.nth(0)).toBeFocused();
	// Down goes to the one under it, however many there are across.
	const place = await tiles.nth(0).boundingBox();
	await page.keyboard.press("ArrowDown");
	const under = await gallery.locator("[data-example]:focus").boundingBox();
	expect(under?.x).toBe(place?.x);
	expect(under?.y).toBeGreaterThan(place?.y ?? 0);
	await page.keyboard.press("End");
	await expect(tiles.last()).toBeFocused();
	await expect(tiles.last()).toBeInViewport();
	// Held, a moving one plays.
	await search.fill("vortex");
	await expect(tiles.first()).toContainText("Vortex");
	await page.keyboard.press("ArrowDown");
	await expect(gallery.locator("canvas[data-playing]")).toHaveCount(1);
	await page.keyboard.press("Enter");
	await expect(gallery).toHaveCount(0);
	await expect(kindInHand(page)).toHaveText("Rays");
	await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
});

test("one example plays at a time, while it's pointed at, unless less motion is asked for", async ({
	page,
}) => {
	await openPatterns(page);
	const gallery = await openExamples(page);
	await gallery.getByRole("switch", { name: "Moving only" }).click();
	const playing = gallery.locator("canvas");
	await expect(playing).toHaveCount(0);
	const shown = gallery.locator("[data-example]");
	await shown.nth(0).hover();
	await expect(shown.nth(0).locator("canvas[data-playing]")).toHaveCount(1);
	await shown.nth(1).hover();
	await expect(shown.nth(1).locator("canvas[data-playing]")).toHaveCount(1);
	await expect(playing).toHaveCount(1);
	await gallery.getByRole("textbox", { name: "Search the examples" }).hover();
	await expect(playing).toHaveCount(0);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await shown.nth(0).hover();
	await page.waitForTimeout(500);
	await expect(playing).toHaveCount(0);
});

test("only the pictures near the view are made, and those made are kept", async ({ page }) => {
	await page.setViewportSize({ width: 900, height: 500 });
	await openPatterns(page);
	const gallery = await openExamples(page);
	const tiles = gallery.locator("[data-example]");
	const pictures = gallery.locator("[data-example] img");
	await expect(tiles.nth(0).locator("img")).toBeVisible();
	await page.waitForTimeout(1500);
	expect(await pictures.count()).toBeLessThan((await tiles.count()) / 2);
	const first = await tiles.nth(0).locator("img").getAttribute("src");
	await tiles.last().scrollIntoViewIfNeeded();
	await expect(tiles.last().locator("img")).toBeVisible();
	await expect(tiles.nth(0).locator("img")).toHaveCount(0);
	await tiles.nth(0).scrollIntoViewIfNeeded();
	await expect(tiles.nth(0).locator("img")).toHaveAttribute("src", first ?? "");
});

test("a kind with no examples says so, and a grid's tile takes one without its motion", async ({
	page,
}) => {
	// Every kind has one, as a kind only just added may not: its file is made one of another's.
	await page.route("**/examples/patterns/kiln.json*", (route) =>
		route.fulfill({
			contentType: "text/javascript",
			body: 'export default { pattern: { kind: "waves" } };',
		}),
	);
	await openPatterns(page, "bricks");
	await expect(rowOf(page)).toContainText("None of Bricks yet");
	await page.unroute("**/examples/patterns/kiln.json*");
	await openPatterns(page, "waves");
	await page.getByText("Grid", { exact: true }).click();
	// The picture's middle is the gap between two tiles; a little up and to the left is a tile.
	const picture = await page.getByLabel(/^The patterns/).boundingBox();
	await page.mouse.click(
		(picture?.x ?? 0) + (picture?.width ?? 0) / 2 - 60,
		(picture?.y ?? 0) + (picture?.height ?? 0) / 2,
	);
	await expect(page.getByText(/^Tile \d+$/)).toBeVisible();
	const gallery = await openExamples(page);
	await expect(gallery).toContainText("tiles don't move");
	await gallery.getByRole("button", { name: /^Portal,/ }).click();
	await expect(kindInHand(page)).toHaveText("Rings");
	await expect(page.getByRole("button", { name: "Pause" })).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Back to random" })).toBeEnabled();
});

test("in the editor an example is previewed on the artwork and moves with the document's loop", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) => s.setDialog("pattern"));
	await pickExample(page, "Prism");
	await expect(page.getByRole("dialog", { name: "Generate pattern" })).toBeVisible();
	await page.getByRole("button", { name: "Add", exact: true }).click();
	const made = await read(page, (s) => ({
		kind: s.doc.groups.at(-1)?.pattern?.kind,
		ends: s.doc.animation.tracks.map((track) => track.keys.at(-1)?.time),
		duration: s.doc.animation.duration,
	}));
	expect(made.kind).toBe("cubes");
	expect(made.ends).toContain(made.duration);
});

test.describe("on a phone", () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	test("the gallery is two pictures across, plays none by itself and takes a tap", async ({
		page,
	}) => {
		await openPatterns(page);
		await page.getByRole("button", { name: /^Show all \d+$/ }).tap();
		const gallery = page.getByRole("dialog", { name: "Examples" });
		const tiles = gallery.locator("[data-example]");
		const [one, two, three] = await Promise.all([0, 1, 2].map((n) => tiles.nth(n).boundingBox()));
		expect(one?.y).toBe(two?.y);
		expect(three?.y).toBeGreaterThan(one?.y ?? 0);
		await page.waitForTimeout(1200);
		await expect(gallery.locator("canvas[data-playing]")).toHaveCount(0);
		// Nothing in it is wider than the phone.
		expect(
			await gallery.evaluate((box) => {
				const { right } = box.getBoundingClientRect();

				return [...box.querySelectorAll("button, input")].filter(
					(part) => part.getBoundingClientRect().right > right,
				).length;
			}),
		).toBe(0);
		// "Doodle, Flow": which comes second changes as examples are added.
		const [, kind] = ((await tiles.nth(1).getAttribute("aria-label")) ?? "").split(", ");
		await tiles.nth(1).tap();
		await expect(gallery).toHaveCount(0);
		await expect(kindInHand(page)).toHaveText(kind);
	});
});
