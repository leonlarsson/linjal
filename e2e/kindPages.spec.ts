import type { Page } from "@playwright/test";

import { expect, test } from "./editor";

/** The kind in hand, as its picture in the column says. */
const kindInHand = (page: Page) =>
	page.getByRole("group", { name: "Pattern" }).locator("[aria-pressed=true]");

const kindOf = (page: Page, name: string) =>
	page.getByRole("group", { name: "Pattern" }).getByRole("button", { name, exact: true });

const undo = (page: Page) => page.getByRole("button", { name: "Undo" });

const linkTo = (kind: string, more: object = {}) =>
	Buffer.from(
		JSON.stringify({ v: 7, pattern: { kind, seed: 5 }, width: 480, height: 270, ...more }),
	).toString("base64url");

/** The pattern this browser keeps for the patterns page. */
const keptKind = (page: Page) =>
	page.evaluate(() => {
		const [, link = ""] =
			Object.entries(window.localStorage).find(([key]) => key.endsWith(":patternPage")) ?? [];
		const text = atob(link.replace(/-/g, "+").replace(/_/g, "/"));
		return text ? (JSON.parse(text).pattern.kind as string) : null;
	});

const isAt = (page: Page, path: string) =>
	expect(page).toHaveURL((url) => url.pathname === path && url.hash === "");

test("a kind's page says what it is, links to the others, and an unknown one is the generator", async ({
	request,
	browser,
}) => {
	const html = await (await request.get("/patterns/weave")).text();
	expect(html).toContain("<title>Weave pattern generator — Linjal</title>");
	expect(html).toContain('<link rel="canonical" href="https://linjal.app/patterns/weave"/>');
	expect(html.match(/rel="canonical"/g)).toHaveLength(1);
	expect(html).toMatch(/<meta name="description" content="Woven cloth[^"]+"\/>/);
	expect(html).toContain('content="https://linjal.app/og-patterns/weave.jpg"');
	expect((await request.get("/og-patterns/weave.jpg")).ok()).toBe(true);

	for (const [path, canonical] of [
		["/patterns/nope", "/patterns"],
		["/patterns/HeatMap", "/patterns/heat-map"],
	]) {
		const answer = await request.get(path);
		expect(answer.ok()).toBe(true);
		expect(new URL(answer.url()).pathname).toBe(canonical);
	}

	const context = await browser.newContext({ javaScriptEnabled: false });
	const page = await context.newPage();
	await page.goto("/patterns");
	await page.getByRole("link", { name: "Herringbone patterns" }).click();
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(
		"Herringbone pattern generator — Linjal",
	);
	await context.close();
});

test("a kind's page opens on that kind, and what was in hand is an undo away", async ({ page }) => {
	await page.goto(`/patterns#${linkTo("triangles")}`);
	await isAt(page, "/patterns");
	await expect.poll(() => keptKind(page)).toBe("triangles");

	await page.goto("/patterns/weave");
	await expect(kindInHand(page)).toHaveText("Weave");
	await expect(
		page.getByRole("group", { name: "Examples" }).getByRole("button", { name: /^Loom/ }),
	).toHaveAttribute("aria-pressed", "true");
	// Only looked at, it takes nothing's place: loaded again, the one before is still a step back.
	await page.reload();
	await expect(kindInHand(page)).toHaveText("Weave");
	expect(await keptKind(page)).toBe("triangles");
	await undo(page).click();
	await expect(kindInHand(page)).toHaveText("Triangles");
	await isAt(page, "/patterns/triangles");
	await page.getByRole("button", { name: "Redo" }).click();
	await isAt(page, "/patterns/weave");
});

test("a kind's page is named by the kind in hand, and loads again on what was made there", async ({
	page,
}) => {
	await page.goto("/");
	await page.goto("/patterns/triangles");
	await expect(kindInHand(page)).toHaveText("Triangles");
	await kindOf(page, "Hexagons").click();
	await isAt(page, "/patterns/hexagons");
	await expect(page).toHaveTitle(/^Hexagon pattern generator/);
	await page.getByRole("button", { name: /^Shuffle/ }).click();
	await expect.poll(() => keptKind(page)).toBe("hexagons");
	await page.reload();
	await expect(kindInHand(page)).toHaveText("Hexagons");
	// It's the one that was made, not the one the page opens with.
	await expect(
		page.getByRole("group", { name: "Examples" }).locator("[aria-pressed=true]"),
	).toHaveCount(0);
	// Two picked in a row, faster than the address follows.
	await kindOf(page, "Cells").click();
	await kindOf(page, "Shards").click();
	await isAt(page, "/patterns/shards");
	await expect(kindInHand(page)).toHaveText("Shards");
	// A grid is of no kind.
	await page.getByText("Grid", { exact: true }).click();
	await isAt(page, "/patterns");
	// Back leaves for where one came from, however many kinds were tried.
	await page.goBack();
	await isAt(page, "/");
});

test("the generator's own address stays as it is, whatever kind is picked", async ({ page }) => {
	await page.goto(`/patterns#${linkTo("triangles")}`);
	await isAt(page, "/patterns");
	await kindOf(page, "Hexagons").click();
	await expect(kindInHand(page)).toHaveText("Hexagons");
	await isAt(page, "/patterns");
});

test("a link's pattern shows on a kind's page too, whichever kind it is", async ({ page }) => {
	await page.goto(`/patterns/weave#${linkTo("squares")}`);
	await isAt(page, "/patterns/squares");
	await expect(kindInHand(page)).toHaveText("Squares");
	await expect(page.getByRole("button", { name: "Back to link" })).toBeVisible();
});
