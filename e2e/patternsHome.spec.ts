import type { Page } from "@playwright/test";

import { PATTERN_KIND_PAGES } from "#/doc/patterns/pages";

import { expect, goToPage, kindInHand, test } from "./editor";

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

/** An example's own page, on its kind's. */
const ONE_EXAMPLE = /\/patterns\/(?!examples)[^/]+\/[^/]+$/;

const isAt = (page: Page, path: string) =>
	expect(page).toHaveURL((url) => url.pathname === path && url.hash === "");

/** The start page is the browser's: what's in hand is known, and its buttons work. */
const isReady = (page: Page) =>
	expect(page.locator("main > [data-settled]:not([data-unknown])")).toHaveCount(1);

test("a newcomer works on the print right there and takes it along to the generator and back", async ({
	page,
}) => {
	await page.goto("/patterns");
	await isReady(page);
	// Looking at it leaves nothing behind.
	expect(await kept(page)).toBeNull();
	const open = page.getByRole("link", { name: "Open pattern generator" });
	await expect(open).toHaveAttribute("href", /^\/patterns\/generator#\w/);

	// The first presses give ready-made prints, so there's nothing to wait for.
	const wall = () =>
		page.locator("[data-settled]").evaluate((home) => home.style.getPropertyValue("--ground"));
	const before = await wall();
	await page.getByRole("button", { name: "Randomize", exact: true }).click();
	await expect.poll(wall).not.toBe(before);
	await expect.poll(() => kept(page)).not.toBeNull();
	const { kind } = (await kept(page)) ?? {};
	await expect(page.locator("main canvas[data-shown]")).toHaveCount(0);

	await page.getByRole("button", { name: "Ember" }).click();
	await expect(page.locator("main canvas[data-shown]")).toHaveCount(1, { timeout: 20_000 });
	await expect(page.getByRole("button", { name: "Ember" })).toHaveAttribute("aria-pressed", "true");
	const colored = await kept(page);
	expect(colored?.kind).toBe(kind);
	await page.getByRole("button", { name: "Randomize", exact: true }).click();
	await expect.poll(() => kept(page)).not.toEqual(colored);
	await page.getByRole("button", { name: "Undo" }).click();
	await expect.poll(() => kept(page)).toEqual(colored);

	await page.getByRole("link", { name: "Continue with this pattern" }).click();
	await isAt(page, "/patterns/generator");
	expect(await kept(page)).toEqual(colored);
	await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeEnabled();

	// The address says so a moment before the generator shows.
	await expect(kindInHand(page)).toBeVisible();
	// Their start page which goes on with what's in hand.
	await goToPage(page, "Patterns start page");
	await isAt(page, "/patterns");
	await expect(page.getByRole("link", { name: /^Continue/ })).toHaveAttribute(
		"href",
		"/patterns/generator",
	);
	await page.goBack();
	await isAt(page, "/patterns/generator");
});

test("the signs lead to the pages there are to play with patterns on", async ({ page }) => {
	await page.goto("/patterns");
	await isReady(page);
	await expect(page.getByText("Coming soon")).toHaveCount(0);

	for (const name of ["Overprint", "Explore", "Slice"]) {
		await page.getByRole("link", { name: new RegExp(`^${name}:`) }).click();
		await isAt(page, `/patterns/${name.toLowerCase()}`);
		await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
		await page.goBack();
		await isAt(page, "/patterns");
	}
});

test("the print is stretched by its side, stays so, and opens in that shape", async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto("/patterns");
	await isReady(page);
	const print = page.locator("main a:has(canvas)");
	const boxOf = async () => {
		const { width, height } = (await print.boundingBox()) ?? { width: 0, height: 0 };

		return [Math.round(width), Math.round(height)];
	};
	const [wide, tall] = await boxOf();
	const headline = page.getByRole("heading", { level: 1 });
	const words = await headline.boundingBox();

	const side = page.getByRole("separator", { name: "Width of the picture" });
	const { x = 0, y = 0, width = 0 } = (await side.boundingBox()) ?? {};
	await page.mouse.move(x + width / 2, y + 300);
	await page.mouse.down();
	await page.mouse.move(x + width / 2 + 250, y + 300, { steps: 8 });
	await page.mouse.up();
	const narrow = [wide - 250, tall];
	expect(await boxOf()).toEqual(narrow);
	expect(await headline.boundingBox()).toEqual(words);
	await expect(page.locator("main canvas[data-shown]")).toHaveCount(1, { timeout: 20_000 });

	// Another pattern, and the page loaded again, leave it that shape.
	await page.getByRole("button", { name: "Randomize", exact: true }).click();
	expect(await boxOf()).toEqual(narrow);
	await page.reload();
	await isReady(page);
	expect(await boxOf()).toEqual(narrow);

	// The picture is of that shape in the generator too, and a double click puts it back.
	await page.getByRole("link", { name: "Continue with this pattern" }).click();
	await isAt(page, "/patterns/generator");
	await expect(kindInHand(page)).toBeVisible();
	await goToPage(page, "Pattern editor");
	const size = await page.getByRole("button", { name: /^Custom/ }).textContent();
	const [across = 0, down = 1] = (size?.match(/\d+/g) ?? []).map(Number);
	expect(across / down).toBeCloseTo(narrow[0] / narrow[1], 2);
	await page.goBack();
	await page.goBack();
	await isReady(page);
	await page.mouse.dblclick(x + width / 2 + 250, y + 300);
	await expect.poll(boxOf).toEqual([wide, tall]);

	await side.focus();
	await page.keyboard.press("ArrowRight");
	// To the whole px, where it was a share of one more.
	const offBy = async () => Math.abs((await boxOf())[0] - (wide - 16));
	await expect.poll(offBy).toBeLessThanOrEqual(1);

	// Made lower it moves nothing else, and it's as wide as it was.
	const [before] = await boxOf();
	const banner = page.getByRole("region", { name: "Pattern generator" });
	const around = async () => [await banner.boundingBox(), await headline.boundingBox()];
	const still = await around();
	await page.mouse.move(x + width / 2 + 300, y);
	await page.mouse.down();

	for (let down = 20; down <= 200; down += 20) {
		await page.mouse.move(x + width / 2 + 300, y + down);
		expect(await around()).toEqual(still);
	}

	await page.mouse.up();
	expect(await boxOf()).toEqual([before, tall - 200]);
	expect(await around()).toEqual(still);
});

test("the start page shows a pattern of one's own at once, never another first", async ({
	page,
}) => {
	await page.goto(`/patterns/editor#${linkTo("weave")}`);
	await expect.poll(async () => (await kept(page))?.kind).toBe("weave");
	await page.goto("/patterns");
	await isReady(page);
	await expect(page.getByRole("link", { name: "Open this pattern: Weave" })).toBeVisible();
	await expect(page.locator("main a img[srcset]")).toHaveCount(0);
	await expect(page.locator("main canvas[data-shown]")).toHaveCount(1, { timeout: 20_000 });
	// The pages menu elsewhere goes past it, and a reload in the pattern editor stays there.
	await page.goto("/patterns/cubes");
	await goToPage(page, "Pattern editor");
	await isAt(page, "/patterns/editor");
	await page.reload();
	await isAt(page, "/patterns/editor");
	await expect(kindInHand(page)).toHaveText("Weave");
});

test("the light over one's own print is the keyboard's to move, and a mouse on its way to it changes nothing", async ({
	page,
}) => {
	/** Where the light is in what's kept, which says nothing of it while it's as it was thrown. */
	const lightKept = async () => {
		const pattern = (await kept(page)) as { engraving?: { lights: { x: number }[] } } | null;

		return pattern?.engraving?.lights[0].x;
	};
	await page.goto(`/patterns/editor#${linkTo("engraving")}`);
	await expect.poll(async () => (await kept(page))?.kind).toBe("engraving");
	await page.goto("/patterns");
	await isReady(page);
	const across = page.getByRole("slider", { name: "Light, across" });
	const before = Number(await across.inputValue());
	await across.focus();
	await page.keyboard.press("ArrowRight");
	await page.keyboard.press("ArrowRight");
	await expect(across).toHaveValue(String(Math.round(before * 100 + 2) / 100));
	await page.keyboard.press("Home");
	await expect(across).toHaveValue("0");
	await across.blur();
	await expect.poll(lightKept).toBe(0);

	const print = page.getByRole("link", { name: "Open this pattern: Engraving" });
	await print.hover({ position: { x: 300, y: 300 } });
	await print.hover({ position: { x: 320, y: 320 } });
	await print.click({ position: { x: 320, y: 320 } });
	await isAt(page, "/patterns/generator");
	expect(await lightKept()).toBe(0);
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
	await isAt(page, "/patterns/generator");
	await expect(kindInHand(page)).toHaveText("Weave");
	await expect.poll(() => shown).toEqual(["/patterns/generator"]);
	await expect(page.getByRole("button", { name: "Back to link" })).toBeVisible();

	await page.goto(`/mönster#${linkTo("cubes")}`);
	await isAt(page, "/patterns/generator");
	await expect(kindInHand(page)).toHaveText("Cubes");

	// The address the generator had at first.
	await page.goto(`/patterns/edit#${linkTo("weave")}`);
	await isAt(page, "/patterns/generator");
	await expect(kindInHand(page)).toHaveText("Weave");

	// Pasted into the address bar of the start page itself, which then isn't loaded again.
	await page.goto("/patterns");
	await isReady(page);
	await page.evaluate((link) => {
		location.hash = link;
	}, linkTo("scales"));
	await isAt(page, "/patterns/generator");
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
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("An infinite art machine");
	await expect(page.locator("main a img[srcset]")).toBeVisible();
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

test("a word finds kinds among all of them, and is still there coming back", async ({ page }) => {
	await page.goto("/patterns");
	await isReady(page);
	const kinds = page.getByRole("region", { name: "Kinds" });
	const search = kinds.getByRole("textbox", { name: "Search the kinds" });
	await search.fill("banknotes");
	await expect(kinds.getByRole("link")).toHaveText(["Guilloche"]);
	await kinds.getByRole("link").click();
	await isAt(page, "/patterns/guilloche");
	await page.goBack();
	await expect(kinds.getByRole("link")).toHaveText(["Guilloche"]);
	await search.fill("xyzzy");
	await kinds.getByRole("button", { name: "Show all kinds" }).click();
	await expect(kinds.getByRole("link")).toHaveCount(12);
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
	await expect(page).toHaveURL(ONE_EXAMPLE);
	await page.goBack();
	await expect(examples).toHaveText(first);
	// That example's page loaded again, and then back.
	await examples.first().click();
	await expect(page).toHaveURL(ONE_EXAMPLE);
	await page.reload();
	await page.goBack();
	await expect(examples).toHaveText(first);

	await page.reload();
	await expect(examples).toHaveCount(4);
	expect(await examples.allTextContents()).not.toEqual(first);
	// Randomize puts others there, which are those a look at one comes back to.
	await isReady(page);
	const loaded = await examples.allTextContents();
	await page.getByRole("button", { name: "Randomize examples" }).click();
	await expect(examples).not.toHaveText(loaded);
	const others = await examples.allTextContents();
	await examples.first().click();
	await expect(page).toHaveURL(ONE_EXAMPLE);
	await page.goBack();
	await expect(examples).toHaveText(others);
	// The server sends them, so none is shown only to be swapped for another.
	const html = await (await request.get("/patterns")).text();
	expect(html.match(/<img[^>]*src="\/og-examples\//g)).toHaveLength(4);
});

test("all the examples open where the few are, are found there, and Back finds them as they were", async ({
	page,
	request,
}) => {
	const examples = page.locator("#some-examples").getByRole("link");
	const region = page.getByRole("region", { name: "Examples" });
	const tab = (name: string) => region.getByRole("tab", { name });
	await page.goto("/patterns");
	await isReady(page);
	const few = await examples.allTextContents();
	await region.getByRole("button", { name: /^Show all \d+$/ }).click();
	await isAt(page, "/patterns/examples");
	const total = await examples.count();
	expect(total).toBeGreaterThan(100);
	await expect(page.getByRole("dialog")).toHaveCount(0);
	// The row grew: what was in it is where it was, and there's nothing to throw.
	expect((await examples.allTextContents()).slice(0, few.length)).toEqual(few);
	await expect(page.getByRole("button", { name: "Randomize examples" })).toHaveCount(0);

	await tab("Lines").click();
	await region.getByRole("switch", { name: "Moving only" }).click();
	await expect(examples.filter({ hasText: "Canyon" })).toHaveCount(1);
	await region.getByRole("textbox", { name: "Search the examples" }).fill("orange");
	await expect(region.getByRole("status")).toHaveText(new RegExp(`^\\d+ of ${total} examples$`));
	await expect(page).toHaveURL(/family=lines&moving=true&q=orange$/);
	const found = await examples.allTextContents();
	expect(found.length).toBeLessThan(total / 4);
	// By the keyboard: down out of the search, along, and into one.
	await page.keyboard.press("ArrowDown");
	await expect(examples.first()).toBeFocused();
	await page.keyboard.press("ArrowRight");
	await expect(examples.nth(1)).toBeFocused();
	await expect(region.locator("a[tabindex='-1']")).toHaveCount(found.length - 1);
	const { y } = await page.evaluate(() => ({ y: window.scrollY }));
	await page.keyboard.press("Enter");
	await expect(page).toHaveURL(ONE_EXAMPLE);
	await page.goBack();
	await expect(examples).toHaveText(found);
	await expect(tab("Lines")).toHaveAttribute("aria-selected", "true");
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);

	// Nothing found, and the way out of it; then the few again, where the page is.
	await region.getByRole("textbox", { name: "Search the examples" }).fill("nothing like this");
	await region.getByRole("button", { name: "Show all examples" }).click();
	await expect(examples).toHaveCount(total);
	await region.getByRole("button", { name: "Show fewer" }).click();
	await expect(examples).toHaveText(few);
	await isAt(page, "/patterns");

	// It has an address, sent whole and with what's looked for; one that means no example goes to it.
	const html = await (await request.get("/patterns/examples?family=lines")).text();
	expect(html).toContain("<title>Pattern examples");
	expect(html).toContain('href="/patterns/ridgelines/canyon"');
	expect(html).not.toContain('href="/patterns/shards/volt"');
	await page.goto("/patterns/examples/nope");
	await isAt(page, "/patterns/examples");
	await expect(examples).toHaveCount(total);
	await expect(region.getByRole("heading", { name: "Examples" })).toBeInViewport();
});

/** Writes down what's painted of the page while it's loaded: where it is and how it looks, each once. */
const watchPaint = (page: Page) =>
	page.addInitScript(() => {
		const painted: string[] = [];
		Object.assign(window, { painted });
		const look = () => {
			const home = document.querySelector<HTMLElement>("main > [style]");
			const image = home?.querySelector<HTMLImageElement>("a img");
			const strip = [...(home?.querySelectorAll<HTMLElement>("[data-paint]") ?? [])];
			const now = JSON.stringify([
				`${Math.round(scrollY)} of ${document.documentElement.scrollHeight}`,
				home && getComputedStyle(home).visibility,
				home?.style.cssText,
				image?.getAttribute("srcset") || image?.src.slice(0, 60),
				strip.map((one) => [
					one.clientHeight,
					...[...one.children].map((band) => getComputedStyle(band).backgroundColor),
				]),
			]);

			if (painted.at(-1) !== now) {
				painted.push(now);
			}

			requestAnimationFrame(look);
		};
		requestAnimationFrame(look);
	});

const paintedOf = async (page: Page) => {
	await isReady(page);

	return page.evaluate(() => (window as unknown as { painted: string[] }).painted);
};

test("loaded again further down, it's painted whole and there, with one's own pattern on the wall", async ({
	page,
}) => {
	await page.goto(`/patterns/editor#${linkTo("scales")}`);
	await expect.poll(async () => (await kept(page))?.kind).toBe("scales");
	await page.goto("/patterns");
	await expect
		.poll(
			() =>
				page.evaluate(() => {
					const of = (name: string) =>
						Object.entries(localStorage).find(([key]) => key.endsWith(name))?.[1];
					const look = JSON.parse(of(":patternLook") ?? "null");

					return look?.of === of(":patternPage") && look.look.copy.slice(0, 15);
				}),
			{ timeout: 30_000 },
		)
		.toBe("data:image/webp");
	await watchPaint(page);
	await page.evaluate(() => scrollTo(0, 1e6));
	const place = await page.evaluate(
		() => `${Math.round(scrollY)} of ${document.documentElement.scrollHeight}`,
	);

	for (let time = 0; time < 4; time++) {
		await page.reload();
		const painted = await paintedOf(page);
		expect(painted).toHaveLength(1);
		expect(painted[0]).toContain(place);
		expect(painted[0]).toContain('"visible"');
		expect(painted[0]).toContain("data:image/webp");
	}
});

test("a visit keeps its print, however often it's loaded again, from the first paint", async ({
	page,
}) => {
	await watchPaint(page);
	await page.goto("/patterns");
	const [first, ...changes] = await paintedOf(page);
	expect(changes).toEqual([]);
	expect(first).toContain("1440w");

	for (let time = 0; time < 4; time++) {
		await page.reload();
		expect(await paintedOf(page)).toEqual([first]);
	}
});

test("the sets of colors keep their places, whichever is pressed", async ({ page }) => {
	// Colors that are no set's, and nothing said of motion, as in a link from long ago.
	const link = Buffer.from(
		JSON.stringify({
			v: 15,
			pattern: { kind: "cubes", seed: 6, colors: ["#101820", "#e06030", "#f0e0c0"] },
			width: 960,
			height: 540,
		}),
	).toString("base64url");
	await page.goto(`/patterns/editor#${link}`);
	await expect.poll(async () => (await kept(page))?.kind).toBe("cubes");
	await page.goto("/patterns");
	await isReady(page);
	const sets = page.getByRole("group", { name: "Colors" }).getByRole("button");
	const names = () => sets.evaluateAll((all) => all.map((one) => one.getAttribute("aria-label")));
	const before = await names();
	expect(before[0]).toBe("Its own colors");

	for (const place of [2, 5, 0, 7]) {
		await sets.nth(place).click();
		await expect(sets.nth(place)).toHaveAttribute("aria-pressed", "true");
		expect(await names()).toEqual(before);
	}

	await page.reload();
	await isReady(page);
	expect(await names()).toEqual(before);
});
