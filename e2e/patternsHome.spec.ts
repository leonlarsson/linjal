import type { Page } from "@playwright/test";

import { PATTERN_KIND_PAGES } from "#/doc/patternPages";

import { expect, test } from "./editor";

const KIND_COUNT = Object.keys(PATTERN_KIND_PAGES).length;

const linkTo = (kind: string) =>
	Buffer.from(
		JSON.stringify({ v: 15, pattern: { kind, seed: 5 }, width: 960, height: 540 }),
	).toString("base64url");

/** The pattern this browser keeps, by its kind, or null for none. */
const kept = (page: Page) =>
	page.evaluate(() => {
		const link = Object.entries(localStorage).find(([key]) => key.endsWith(":patternPage"))?.[1];
		return link
			? JSON.parse(atob(link.replace(/-/g, "+").replace(/_/g, "/"))).pattern
			: (null as { kind: string; colors: string[] } | null);
	});

const isAt = (page: Page, path: string) =>
	expect(page).toHaveURL((url) => url.pathname === path && url.hash === "");

/** The start page is the browser's: what's in hand is known, and its buttons work. */
const isReady = (page: Page) =>
	expect(page.getByRole("region", { name: "Pattern generator" })).not.toHaveAttribute(
		"data-unknown",
	);

const kindInHand = (page: Page) =>
	page.getByRole("group", { name: "Pattern", exact: true }).locator("[aria-pressed=true]");

test("a newcomer works on the pattern right there and takes it along to the generator and back", async ({
	page,
}) => {
	await page.goto("/patterns");
	await isReady(page);
	// Looking at it leaves nothing behind.
	expect(await kept(page)).toBeNull();
	const open = page.getByRole("link", { name: "Open pattern generator" });
	await expect(open).toHaveAttribute("href", /^\/patterns\/edit#\w/);

	await page.getByRole("button", { name: "Ember" }).click();
	await expect(page.locator("main canvas").first()).toBeVisible({ timeout: 20_000 });
	await expect.poll(async () => (await kept(page))?.kind).toBe("isometricCity");
	const colored = await kept(page);
	await page.getByRole("button", { name: "Randomize" }).click();
	await expect.poll(() => kept(page)).not.toEqual(colored);
	await page.getByRole("button", { name: "Undo" }).click();
	await expect.poll(() => kept(page)).toEqual(colored);

	await open.click();
	await isAt(page, "/patterns/edit");
	await expect(kindInHand(page)).toHaveText("Isometric city");
	expect(await kept(page)).toEqual(colored);
	await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeEnabled();

	// Patterns, from the generator, is the start page, which goes on with what's in hand.
	await page.getByRole("link", { name: "Patterns", exact: true }).click();
	await isAt(page, "/patterns");
	await expect(page.getByRole("link", { name: "Continue" })).toHaveAttribute(
		"href",
		"/patterns/edit",
	);
	await page.goBack();
	await isAt(page, "/patterns/edit");
});

test("the start page shows a pattern of one's own at once, never another first", async ({
	page,
}) => {
	await page.goto(`/patterns#${linkTo("weave")}`);
	await expect.poll(async () => (await kept(page))?.kind).toBe("weave");
	await page.goto("/patterns");
	await isReady(page);
	await expect(page.getByRole("link", { name: "Open this pattern: Weave" })).toBeVisible();
	await expect(page.locator("main a > img[srcset]")).toHaveCount(0);
	// Patterns in the top bar elsewhere goes past it, and a reload in the generator stays there.
	await page.goto("/patterns/cubes");
	const patterns = page.getByRole("link", { name: "Patterns", exact: true });
	await expect(patterns).toHaveAttribute("href", "/patterns/edit");
	await patterns.click();
	await isAt(page, "/patterns/edit");
	await page.reload();
	await isAt(page, "/patterns/edit");
	await expect(kindInHand(page)).toHaveText("Weave");
});

test("a pattern after the start page's address opens in the generator, however it gets there", async ({
	page,
}) => {
	const shown: string[] = [];
	await page.exposeFunction("saysShown", (path: string) => shown.push(path));
	// What's ever seen on the way there.
	await page.addInitScript(() => {
		const look = () => {
			const title = document.querySelector("h1");
			if (title && getComputedStyle(title).visibility === "visible") {
				(window as unknown as { saysShown: (path: string) => void }).saysShown(location.pathname);
				return;
			}
			requestAnimationFrame(look);
		};
		requestAnimationFrame(look);
	});
	await page.goto(`/patterns#${linkTo("weave")}`);
	await isAt(page, "/patterns/edit");
	await expect(kindInHand(page)).toHaveText("Weave");
	await expect.poll(() => shown).toEqual(["/patterns/edit"]);
	await expect(page.getByRole("button", { name: "Back to link" })).toBeVisible();

	await page.goto(`/mönster#${linkTo("cubes")}`);
	await isAt(page, "/patterns/edit");
	await expect(kindInHand(page)).toHaveText("Cubes");

	// Pasted into the address bar of the start page itself, which then isn't loaded again.
	await page.goto("/patterns");
	await isReady(page);
	await page.evaluate((link) => {
		location.hash = link;
	}, linkTo("scales"));
	await isAt(page, "/patterns/edit");
	await expect(kindInHand(page)).toHaveText("Scales");
});

test("the start page is all there without scripts, each kind a link to its page", async ({
	browser,
	request,
}) => {
	const html = await (await request.get("/patterns")).text();
	expect(html).toContain("<title>Pattern generator — Linjal</title>");
	expect(html).toContain('<link rel="canonical" href="https://linjal.app/patterns"/>');
	expect(html.match(/href="\/patterns\/[a-z-]+"/g)?.length).toBeGreaterThanOrEqual(KIND_COUNT);
	const context = await browser.newContext({ javaScriptEnabled: false });
	const page = await context.newPage();
	await page.goto("/patterns");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pattern generator");
	await page.getByRole("link", { name: "Sashiko", exact: true }).click();
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sashiko");
	await context.close();
});

test("Show all shows every kind, and coming back finds them out", async ({ page }) => {
	await page.goto("/patterns");
	await isReady(page);
	const kinds = page.getByRole("region", { name: "Kinds" });
	await expect(kinds.getByRole("link")).toHaveCount(12);
	await kinds.getByRole("button", { name: /^Show all/ }).click();
	await expect(kinds.getByRole("link")).toHaveCount(KIND_COUNT);
	await kinds.getByRole("link", { name: "Sashiko" }).click();
	await isAt(page, "/patterns/sashiko");
	await page.goBack();
	await expect(kinds.getByRole("link")).toHaveCount(KIND_COUNT);
});

test("the examples are others at each load, and the same after a look at one and back", async ({
	page,
	request,
}) => {
	const examples = page.locator("#some-examples").getByRole("link");
	await page.goto("/patterns");
	await expect(examples).toHaveCount(4);
	const first = await examples.allTextContents();
	await examples.first().click();
	await expect(page).toHaveURL(/\/patterns\/examples\//);
	await page.goBack();
	await expect(examples).toHaveText(first);
	// That example's page loaded again, and then back.
	await examples.first().click();
	await expect(page).toHaveURL(/\/patterns\/examples\//);
	await page.reload();
	await page.goBack();
	await expect(examples).toHaveText(first);

	await page.reload();
	await expect(examples).toHaveCount(4);
	expect(await examples.allTextContents()).not.toEqual(first);
	// The server sends them, so none is shown only to be swapped for another.
	const html = await (await request.get("/patterns")).text();
	expect(html.match(/<img[^>]*src="\/og-examples\//g)).toHaveLength(4);
});

test("loaded again further down, it's painted whole, there, and with one's own pattern in it", async ({
	page,
}) => {
	await page.goto(`/patterns#${linkTo("scales")}`);
	await expect.poll(async () => (await kept(page))?.kind).toBe("scales");
	await page.goto("/patterns");
	await expect
		.poll(
			() =>
				page.evaluate(() => {
					const of = (name: string) =>
						Object.entries(localStorage).find(([key]) => key.endsWith(name))?.[1];
					const picture = JSON.parse(of(":patternPicture") ?? "null");
					return (
						picture?.of === of(":patternPage") && picture.sets.every(([, src]: string[]) => src)
					);
				}),
			{ timeout: 30_000 },
		)
		.toBe(true);
	await page.addInitScript(() => {
		const painted = { places: [] as string[], picture: "" };
		Object.assign(window, { painted });
		const look = () => {
			const picture = document.querySelector("#pattern-in-hand");
			painted.picture ||= picture ? getComputedStyle(picture, "::before").backgroundImage : "none";
			const place = `${Math.round(scrollY)} of ${document.documentElement.scrollHeight}`;
			if (painted.places.at(-1) !== place) {
				painted.places.push(place);
			}
			requestAnimationFrame(look);
		};
		requestAnimationFrame(look);
	});
	await page.evaluate(() => scrollTo(0, 1e6));
	const place = await page.evaluate(
		() => `${Math.round(scrollY)} of ${document.documentElement.scrollHeight}`,
	);
	for (let time = 0; time < 5; time++) {
		await page.reload();
		await isReady(page);
		const painted = await page.evaluate(
			() => (window as unknown as { painted: { places: string[]; picture: string } }).painted,
		);
		expect(painted.places).toEqual([place]);
		expect(painted.picture).toContain("data:image/webp");
	}
});

test("a set of colors that has its picture keeps it, and its place, whichever is pressed", async ({
	page,
}) => {
	// Colors that are no set's, and nothing said of motion, as in a link from long ago.
	const link = Buffer.from(
		JSON.stringify({
			v: 15,
			pattern: { kind: "cubes", seed: 6, colors: ["#101820", "#e06030", "#f0e0c0"] },
			width: 960,
			height: 540,
		}),
	).toString("base64url");
	await page.goto(`/patterns#${link}`);
	await expect.poll(async () => (await kept(page))?.kind).toBe("cubes");
	await page.goto("/patterns");
	await isReady(page);
	const sets = page.getByRole("group", { name: "Colors" }).getByRole("button");
	const names = () => sets.evaluateAll((all) => all.map((one) => one.getAttribute("aria-label")));
	const before = await names();
	expect(before[0]).toBe("Its own colors");
	await expect(sets.locator("canvas")).toHaveCount(before.length, { timeout: 30_000 });
	for (const place of [2, 5, 0, 7]) {
		// The fewest pictures there are at any moment after the press.
		const fewest = await sets.nth(place).evaluate(async (button) => {
			const field = button.closest("fieldset");
			(button as HTMLElement).click();
			let least = Number.POSITIVE_INFINITY;
			for (let frame = 0; frame < 30; frame++) {
				await new Promise(requestAnimationFrame);
				least = Math.min(least, field?.querySelectorAll("canvas").length ?? 0);
			}
			return least;
		});
		expect(fewest).toBe(before.length);
		await expect(sets.nth(place)).toHaveAttribute("aria-pressed", "true");
	}
	await page.reload();
	await isReady(page);
	expect(await names()).toEqual(before);
});
