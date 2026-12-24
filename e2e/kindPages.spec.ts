import type { Page } from "@playwright/test";

import { expect, patternKind, test } from "./editor";

/** The kind in hand, as its picture in the column says. */
const kindInHand = (page: Page) =>
	page.getByRole("group", { name: "Pattern" }).locator("[aria-pressed=true]");

const undo = (page: Page) => page.getByRole("button", { name: "Undo", exact: true });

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
	await page.getByRole("button", { name: "Redo", exact: true }).click();
	await isAt(page, "/patterns/weave");
});

test("a kind's page is named by the kind in hand, and loads again on what was made there", async ({
	page,
}) => {
	await page.goto("/");
	await page.goto("/patterns/triangles");
	await expect(kindInHand(page)).toHaveText("Triangles");
	await patternKind(page, "Hexagons").click();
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
	await patternKind(page, "Cells").click();
	await patternKind(page, "Shards").click();
	await isAt(page, "/patterns/shards");
	await expect(kindInHand(page)).toHaveText("Shards");
	// Randomize pressed again and again: the address waits for the last one.
	const visited: string[] = [];
	page.on("framenavigated", (frame) => visited.push(new URL(frame.url()).pathname));
	await page.getByRole("button", { name: "Randomize" }).click({ clickCount: 6, delay: 20 });
	const last = await kindInHand(page).getAttribute("href");
	await isAt(page, last ?? "");
	expect(visited.length).toBeLessThanOrEqual(1);
	// A grid is of no kind.
	await page.getByText("Grid", { exact: true }).click();
	await isAt(page, "/patterns");
	// Back leaves for where one came from, however many kinds were tried.
	await page.goBack();
	await isAt(page, "/");
});

test("a kind's picture is a link to its page, and a plain click only picks it", async ({
	page,
	context,
}) => {
	await page.goto(`/patterns#${linkTo("triangles")}`);
	const hexagons = patternKind(page, "Hexagons");
	await expect(hexagons).toHaveAttribute("href", "/patterns/hexagons");
	for (const how of [{ modifiers: ["ControlOrMeta" as const] }, { button: "middle" as const }]) {
		const [tab] = await Promise.all([context.waitForEvent("page"), hexagons.click(how)]);
		await isAt(tab, "/patterns/hexagons");
		await tab.close();
	}
	await expect(kindInHand(page)).toHaveText("Triangles");
	await expect(undo(page)).toBeDisabled();

	// A plain click goes nowhere and is one step. So is Space, as on any button.
	const visited = await page.evaluate(() => window.history.length);
	await hexagons.click();
	await expect(kindInHand(page)).toHaveText("Hexagons");
	await patternKind(page, "Cells").focus();
	await page.keyboard.press("Space");
	await expect(kindInHand(page)).toHaveText("Cells");
	await isAt(page, "/patterns");
	expect(await page.evaluate(() => window.history.length)).toBe(visited);
	await undo(page).click();
	await expect(kindInHand(page)).toHaveText("Hexagons");
	await undo(page).click();
	await expect(kindInHand(page)).toHaveText("Triangles");
	await expect(undo(page)).toBeDisabled();
});

test("Copy link's menu has the link to the kind's page, greyed for a grid", async ({
	page,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await page.goto(`/patterns#${linkTo("wash")}`);
	const more = page.getByRole("button", { name: "More ways to share" });
	await more.click();
	await page.getByRole("menuitem", { name: /^Copy link to the Color wash page/ }).click();
	await expect(page.getByText("Link copied", { exact: true })).toBeVisible();
	const copied = await page.evaluate(() => navigator.clipboard.readText());
	expect(copied).toBe(new URL("/patterns/color-wash", page.url()).href);
	await page.getByText("Grid", { exact: true }).click();
	await more.click();
	await expect(
		page.getByRole("menuitem", { name: /^Copy link to the kind's page/ }),
	).toBeDisabled();
});

test("the generator's own address stays as it is, whatever kind is picked", async ({ page }) => {
	await page.goto(`/patterns#${linkTo("triangles")}`);
	await isAt(page, "/patterns");
	await patternKind(page, "Hexagons").click();
	await expect(kindInHand(page)).toHaveText("Hexagons");
	await isAt(page, "/patterns");
});

test("a link's pattern shows on a kind's page too, whichever kind it is", async ({ page }) => {
	await page.goto(`/patterns/weave#${linkTo("squares")}`);
	await isAt(page, "/patterns/squares");
	await expect(kindInHand(page)).toHaveText("Squares");
	await expect(page.getByRole("button", { name: "Back to link" })).toBeVisible();
});

/** The pattern this browser keeps for a new tab, exactly. */
const keptLink = (page: Page) =>
	page.evaluate(
		() => Object.entries(window.localStorage).find(([key]) => key.endsWith(":patternPage"))?.[1],
	);

const redo = (page: Page) => page.getByRole("button", { name: "Redo", exact: true });

const shuffle = (page: Page) => page.getByRole("button", { name: /^Shuffle/ }).click();

test("a kind's page loaded again has what was made there in hand, and one's own before it", async ({
	page,
}) => {
	// A pattern of one's own.
	await page.goto(`/patterns#${linkTo("triangles")}`);
	await expect(kindInHand(page)).toHaveText("Triangles");
	await shuffle(page);
	await expect(undo(page)).toBeEnabled();
	const own = await keptLink(page);

	await page.goto("/patterns/weave");
	await expect(kindInHand(page)).toHaveText("Weave");
	const slider = page.getByRole("slider", { name: "Size" });
	await slider.focus();
	await page.keyboard.press("ArrowRight");
	await expect.poll(() => keptKind(page)).toBe("weave");
	const changed = await keptLink(page);
	await shuffle(page);
	await expect.poll(() => keptLink(page)).not.toBe(changed);
	const latest = await keptLink(page);
	await undo(page).click();
	await expect.poll(() => keptLink(page)).toBe(changed);

	// At once, before anything has rested.
	await page.reload();
	await expect(kindInHand(page)).toHaveText("Weave");
	await isAt(page, "/patterns/weave");
	expect(await keptLink(page)).toBe(changed);
	await redo(page).click();
	await expect.poll(() => keptLink(page)).toBe(latest);
	await undo(page).click();
	await undo(page).click();
	await undo(page).click();
	await expect.poll(() => keptLink(page)).toBe(own);
	// And before that, the link it was made from.
	await undo(page).click();
	await expect.poll(() => keptLink(page)).not.toBe(own);
	await expect(undo(page)).toBeDisabled();
});

test("a kind picked just before the page is loaded again is the one in hand", async ({ page }) => {
	await page.goto("/patterns/weave");
	await patternKind(page, "Plaid").click();
	await expect(kindInHand(page)).toHaveText("Plaid");
	await page.reload();
	await expect(kindInHand(page)).toHaveText("Plaid");
	await isAt(page, "/patterns/plaid");
	await undo(page).click();
	await isAt(page, "/patterns/weave");
});

test("a link leaves what was in hand an undo away, and Back to link outlives a reload", async ({
	page,
}) => {
	await page.goto(`/patterns#${linkTo("triangles")}`);
	await expect.poll(() => keptKind(page)).toBe("triangles");
	await page.goto("/");
	await page.goto(`/patterns#${linkTo("squares")}`);
	await expect(kindInHand(page)).toHaveText("Squares");
	const back = page.getByRole("button", { name: "Back to link" });
	await expect(back).toBeDisabled();
	await shuffle(page);
	await expect(back).toBeEnabled();

	await page.reload();
	await expect(kindInHand(page)).toHaveText("Squares");
	await back.click();
	await expect(back).toBeDisabled();
	for (const _ of ["Back to link", "Shuffle", "the link"]) {
		await undo(page).click();
	}
	await expect(kindInHand(page)).toHaveText("Triangles");
	await expect(undo(page)).toBeDisabled();
});

test("a new visit to a kind's page opens on its example, with one's own of that kind before it", async ({
	page,
	context,
}) => {
	await page.goto(`/patterns/weave#${linkTo("weave")}`);
	await expect.poll(() => keptKind(page)).toBe("weave");
	const own = await keptLink(page);
	const loom = (tab: Page) =>
		tab.getByRole("group", { name: "Examples" }).getByRole("button", { name: /^Loom/ });
	await expect(loom(page)).toHaveAttribute("aria-pressed", "false");

	const tab = await context.newPage();
	await tab.goto("/patterns/weave");
	await expect(loom(tab)).toHaveAttribute("aria-pressed", "true");
	expect(await keptLink(tab)).toBe(own);
	await undo(tab).click();
	await expect(loom(tab)).toHaveAttribute("aria-pressed", "false");
	await expect(undo(tab)).toBeDisabled();

	// In the same tab too, by way of another page.
	await page.goto("/");
	await page.goto("/patterns/weave");
	await expect(loom(page)).toHaveAttribute("aria-pressed", "true");
	await undo(page).click();
	await expect(loom(page)).toHaveAttribute("aria-pressed", "false");
	await expect.poll(() => keptLink(page)).toBe(own);
});

test("two tabs each come back to their own, and a new one opens on the one last kept", async ({
	page,
	context,
}) => {
	await page.goto(`/patterns#${linkTo("triangles")}`);
	await expect.poll(() => keptKind(page)).toBe("triangles");
	const other = await context.newPage();
	await other.goto(`/patterns#${linkTo("squares")}`);
	await expect.poll(() => keptKind(other)).toBe("squares");

	await page.reload();
	await expect(kindInHand(page)).toHaveText("Triangles");
	await other.reload();
	await expect(kindInHand(other)).toHaveText("Squares");
	await expect.poll(() => keptKind(other)).toBe("squares");

	const fresh = await context.newPage();
	await fresh.goto("/patterns");
	await expect(kindInHand(fresh)).toHaveText("Squares");
	await expect(undo(fresh)).toBeDisabled();
});
