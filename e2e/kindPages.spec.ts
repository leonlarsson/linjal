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

	// What the server sends says it all: the name, what it is, and the ways on, with no scripts run.
	const context = await browser.newContext({ javaScriptEnabled: false });
	const page = await context.newPage();
	await page.goto("/patterns");
	await page.getByRole("link", { name: "Herringbone patterns" }).click();
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Herringbone");
	await expect(page.getByText(/^Herringbone as on a parquet floor/)).toBeVisible();
	await expect(page.getByRole("link", { name: "Make your own", exact: true })).toHaveAttribute(
		"href",
		/^\/patterns#\w/,
	);
	const others = page.getByRole("navigation", { name: "Other kinds" });
	await others.getByRole("link").nth(1).click();
	await isAt(page, "/patterns/chevrons");
	await context.close();
});

/** The page is in hand: its large picture is drawn, which only the browser does. */
const isDrawn = (page: Page) => expect(page.locator("main canvas[data-drawn]")).toBeVisible();

/** Which of the pictures under the large one play. */
const playingTiles = (page: Page) =>
	page.evaluate(() =>
		[...document.querySelectorAll<HTMLElement>("[data-example]")]
			.filter((tile) => tile.querySelector("canvas"))
			.map((tile) => tile.dataset.example),
	);

const toTiles = (page: Page) =>
	page
		.locator("[data-moves]")
		.first()
		.evaluate((tile) => tile.scrollIntoView({ block: "center" }));

test("a kind's page is read by the keyboard: it scrolls at once, and its pictures come in order", async ({
	page,
}) => {
	await page.goto("/patterns/weave");
	await isDrawn(page);
	await page.keyboard.press("PageDown");
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
	await page.getByRole("button", { name: "Pause", exact: true }).focus();
	const names = ["Make your own", "Make your own from Fireflies, which moves"];
	for (const name of names) {
		await page.keyboard.press("Tab");
		await expect(page.getByRole("link", { name, exact: true })).toBeFocused();
	}
	await expect.poll(() => playingTiles(page)).toEqual(["fireflies"]);
});

test.describe("with a finger", () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	test("one moving picture plays at a time, and none once it's paused", async ({ page }) => {
		await page.goto("/patterns/cubes");
		await isDrawn(page);
		await toTiles(page);
		await expect.poll(() => playingTiles(page), { timeout: 20_000 }).toEqual(["prism"]);

		await page.goto("/patterns/weave");
		await isDrawn(page);
		await page.getByRole("button", { name: "Pause", exact: true }).tap();
		await toTiles(page);
		await expect(page.locator("[data-moves] img").first()).toBeVisible();
		await page.waitForTimeout(1200);
		expect(await playingTiles(page)).toEqual([]);
	});

	test("nothing plays by itself where less motion is asked for", async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto("/patterns/weave");
		await isDrawn(page);
		await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
		await toTiles(page);
		await expect(page.locator("[data-moves] img").first()).toBeVisible();
		await page.waitForTimeout(1200);
		expect(await playingTiles(page)).toEqual([]);
	});
});

test("Make your own opens the page's picture in the generator, what was in hand one undo back", async ({
	page,
}) => {
	await page.goto(`/patterns#${linkTo("triangles")}`);
	await expect.poll(() => keptKind(page)).toBe("triangles");
	await page.goto("/patterns/weave");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Weave");
	// Looking at it takes nothing's place.
	expect(await keptKind(page)).toBe("triangles");
	await isDrawn(page);
	await page.getByRole("link", { name: "Make your own", exact: true }).click();
	await isAt(page, "/patterns");
	await expect(
		page.getByRole("group", { name: "Examples" }).getByRole("button", { name: /^Loom/ }),
	).toHaveAttribute("aria-pressed", "true");
	// It's one the site offered, not a link to go back to: undo has what there was.
	await expect(page.getByRole("button", { name: "Back to link" })).toHaveCount(0);
	await undo(page).click();
	await expect(kindInHand(page)).toHaveText("Triangles");
	await expect(undo(page)).toBeDisabled();

	// Back is the page again, and each picture on it opens as it's shown.
	await page.goBack();
	await page.getByRole("link", { name: "Make your own from Fireflies" }).click();
	await isAt(page, "/patterns");
	await expect(
		page.getByRole("group", { name: "Examples" }).getByRole("button", { name: /^Fireflies/ }),
	).toHaveAttribute("aria-pressed", "true");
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

test("the generator's address and title never change, whatever is done there", async ({ page }) => {
	await page.goto("/");
	await page.goto(`/patterns#${linkTo("triangles")}`);
	await isAt(page, "/patterns");
	const visited: string[] = [];
	page.on("framenavigated", (frame) => visited.push(new URL(frame.url()).pathname));
	await patternKind(page, "Hexagons").click();
	await expect(kindInHand(page)).toHaveText("Hexagons");
	await page.getByRole("button", { name: "Randomize" }).click({ clickCount: 3 });
	await undo(page).click();
	await page.getByText("Grid", { exact: true }).click();
	await expect.poll(() => keptKind(page)).not.toBe("triangles");
	await isAt(page, "/patterns");
	await expect(page).toHaveTitle("Pattern generator — Linjal");
	expect(visited).toEqual([]);
	await page.goBack();
	await isAt(page, "/");
});

test("a pattern after a kind's address opens in the generator", async ({ page }) => {
	await page.goto(`/patterns/weave#${linkTo("squares")}`);
	await isAt(page, "/patterns");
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

test("the generator loaded again has the pattern in hand, with its undo and redo", async ({
	page,
}) => {
	await page.goto(`/patterns#${linkTo("triangles")}`);
	await expect(kindInHand(page)).toHaveText("Triangles");
	await patternKind(page, "Hexagons").click();
	await expect.poll(() => keptKind(page)).toBe("hexagons");
	const picked = await keptLink(page);
	await shuffle(page);
	await expect.poll(() => keptLink(page)).not.toBe(picked);
	const latest = await keptLink(page);
	await undo(page).click();
	await expect.poll(() => keptLink(page)).toBe(picked);

	// At once, before anything has rested.
	await page.reload();
	await expect(kindInHand(page)).toHaveText("Hexagons");
	expect(await keptLink(page)).toBe(picked);
	await redo(page).click();
	await expect.poll(() => keptLink(page)).toBe(latest);
	await undo(page).click();
	await undo(page).click();
	await expect(kindInHand(page)).toHaveText("Triangles");
	await expect(undo(page)).toBeDisabled();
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
