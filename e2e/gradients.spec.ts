import { readFile } from "node:fs/promises";
import type { Locator, Page } from "@playwright/test";

import {
	GRADIENTS_ARE_LISTED,
	GRADIENTS_CAN_BE_SHARED,
	GRADIENTS_CAN_HAVE_TEXT,
} from "../src/lib/app";

import { expect, test } from "./editor";

/** The gradient this browser keeps, or null for none. */
const kept = (page: Page) =>
	page.evaluate(() => {
		const link = Object.entries(localStorage).find(([key]) => key.endsWith(":gradient"))?.[1];

		return link ? JSON.parse(atob(link.replace(/-/g, "+").replace(/_/g, "/"))) : null;
	});

/** A piece of the page once it's drawn as smooth as it gets. */
const settled = async (page: Page, x: number, y: number) => {
	let last: Buffer = Buffer.alloc(0);

	await expect(async () => {
		const before = last;
		await page.waitForTimeout(400);
		last = await page.screenshot({ clip: { x, y, width: 120, height: 90 } });
		expect(last.equals(before)).toBe(true);
	}).toPass();

	return last;
};

const undoAll = async (page: Page) => {
	const undo = page.getByRole("button", { name: "Undo" });

	while (await undo.isEnabled()) {
		await undo.click();
	}
};

test("the start page is there without scripts, and each gradient on it has a page that opens it in the editor", async ({
	page,
	request,
}) => {
	const html = await (await request.get("/gradients")).text();
	expect(html).toContain('<link rel="canonical" href="https://linjal.app/gradients"/>');
	expect(html).toContain("/gradients/curtain-call.webp");
	expect((await request.get("/og-gradients.jpg")).ok()).toBe(true);

	await page.goto("/gradients");
	// A page the server sends is there before a press on it is heard.
	await expect(async () => {
		await page.getByRole("button", { name: "Sky", exact: true }).click();
		await expect(page.getByRole("link", { name: /Opera curtain/ })).toHaveCount(0, {
			timeout: 500,
		});
	}).toPass();
	await page.getByRole("link", { name: /Low orbit/ }).click();
	await expect(page).toHaveURL(/\/gradients\/low-orbit$/);
	await expect(page.getByRole("heading", { name: "Low orbit", level: 1 })).toBeVisible();
	await page.getByRole("button", { name: "Open in editor" }).click();
	await expect(page).toHaveURL(/\/gradients\/editor/);
	await expect(page.getByRole("button", { name: "Low orbit" })).toBeVisible();
	await expect(page.getByRole("application", { name: "Gradient" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Copy link" })).toBeEnabled({
		enabled: GRADIENTS_CAN_BE_SHARED,
	});
});

test("all the gradients open where the few are, are found there, and Back finds them as they were", async ({
	page,
	request,
}) => {
	const examples = page.getByRole("region", { name: "Examples" });
	const tiles = examples.locator("[data-example]");
	const search = examples.getByRole("textbox", { name: "Search the gradients" });
	await page.goto("/gradients");
	const few = await tiles.count();
	await examples.getByRole("link", { name: /^Show all \d+$/ }).click();
	await expect(page).toHaveURL(/\/gradients\/examples$/);
	await expect.poll(() => tiles.count()).toBeGreaterThan(few * 10);

	// A row up or down goes by where they lie, since the first is as large as four.
	await expect(async () => {
		// The page is there before it hears a key.
		await search.press("ArrowDown");
		await expect(tiles.first()).toBeFocused({ timeout: 500 });
	}).toPass();
	await page.keyboard.press("ArrowRight");
	const { y: from } = (await page.locator(":focus").boundingBox()) ?? { y: 0 };
	await page.keyboard.press("ArrowDown");
	const { y: to } = (await page.locator(":focus").boundingBox()) ?? { y: 0 };
	expect(to).toBeGreaterThan(from);

	// The page is one to scroll, by the wheel as well.
	const scrolled = await page.evaluate(() => window.scrollY);
	await page.mouse.move(600, 600);
	await page.mouse.wheel(0, 500);
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrolled + 300);

	// The few again, and a word typed there opens the wall by itself.
	await examples.getByRole("link", { name: "Show fewer" }).click();
	await expect(page).toHaveURL(/\/gradients$/);
	await expect(tiles).toHaveCount(few);
	await search.pressSequentially("orange");
	await examples.getByRole("button", { name: "Glass", exact: true }).click();
	await expect(page).toHaveURL(/\/gradients\/examples\?look=glass&q=orange$/);
	const found = await tiles.allTextContents();
	expect(found.length).toBeGreaterThan(8);
	await tiles.nth(8).scrollIntoViewIfNeeded();
	// Where a page is scrolled to is written down a moment after it is.
	await page.waitForTimeout(300);
	const names = [found[8], found[9]].map((name) => ({ name, level: 1 }));
	await tiles.nth(8).click();
	await expect(page.getByRole("heading", names[0])).toBeVisible();
	// The next is the next of those found, in the last one's place in the history.
	await page.keyboard.press("ArrowRight");
	await expect(page.getByRole("heading", names[1])).toBeVisible();
	await page.getByRole("link", { name: "All examples" }).click();
	await expect(tiles).toHaveText(found);
	await expect(search).toHaveValue("orange");
	await expect(tiles.nth(8)).toBeInViewport();
	await page.goBack();
	await expect(page).toHaveURL(/\/gradients$/);
	await expect(tiles).toHaveCount(few);

	// Its address is sent whole and with what's looked for, and opens at them.
	const html = await (await request.get("/gradients/examples?look=sky")).text();
	expect(html).toContain('href="/gradients/low-orbit"');
	expect(html).not.toContain('href="/gradients/opera-curtain"');
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/gradients/examples?look=glass");
	await expect(examples.getByRole("heading", { name: "Examples" })).toBeInViewport();
	await expect(examples.getByRole("button", { name: "Glass", exact: true })).toBeInViewport();
});

test("a gradient's page says what it is, and what's done to it there comes along to the editor", async ({
	page,
	request,
}) => {
	const html = await (await request.get("/gradients/pink-lemonade")).text();
	expect(html).toContain("<title>Pink lemonade, a free gradient");
	expect(html).toContain("https://linjal.app/og-gradients/pink-lemonade.jpg");
	expect((await request.get("/og-gradients/pink-lemonade.jpg")).ok()).toBe(true);
	await page.goto("/gradients/nope");
	await expect(page).toHaveURL(/\/gradients\/examples$/);

	await page.goto("/gradients/pink-lemonade");
	const undo = page.getByRole("button", { name: "Undo" });
	await expect(page.getByRole("application", { name: "Gradient" })).toBeVisible();
	await expect(undo).toBeDisabled();
	await page.mouse.move(500, 300);
	await page.mouse.down();
	await page.mouse.move(760, 380, { steps: 8 });
	await page.mouse.up();
	await expect(undo).toBeEnabled();
	await page.getByRole("button", { name: "Open in editor" }).click();
	await expect(page).toHaveURL(/\/gradients\/editor/);
	await expect.poll(async () => (await kept(page))?.bends?.length).toBe(1);
});

test("a loop has a page too, with the gradients it goes through, and opens in the editor whole", async ({
	page,
}) => {
	await page.goto("/gradients");
	await page.getByRole("link", { name: "Day at sea" }).click();
	await expect(page).toHaveURL(/\/gradients\/day-at-sea$/);
	await expect(page.getByRole("application", { name: "Gradient" })).toBeVisible();
	await expect(page.getByRole("region", { name: "In this loop" }).getByRole("link")).toHaveCount(4);
	await page.keyboard.press("ArrowRight");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Slow fire");
	await page.getByRole("button", { name: "Open in editor" }).click();
	await expect(page).toHaveURL(/\/gradients\/editor/);
	await expect(page.getByRole("toolbar", { name: "Loop" }).locator("[aria-pressed]")).toHaveCount(
		4,
	);
});

test("a gradient is shared by a short link, which opens it to be looked at", async ({
	page,
	context,
	request,
}) => {
	if (!GRADIENTS_CAN_BE_SHARED) {
		for (const path of ["/g/AAAAAAAAAAAA", "/g/AAAAAAAAAAAA/picture", "/api/user-gradients"]) {
			expect((await request.get(path)).status(), path).toBe(404);
		}

		expect((await request.post("/api/user-gradients", { data: {} })).status()).toBe(404);

		return;
	}

	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await page.goto("/gradients/editor#cold-tap");
	await page.getByRole("button", { name: "More" }).click();
	await page.getByRole("menuitem", { name: "Share this gradient…" }).click();
	await page.getByRole("button", { name: "Create link" }).click();
	const link = await page.locator("[data-shared-link]").innerText();
	expect(link).toMatch(/\/g\/[\w-]{12}$/);
	const html = await (await request.get(link)).text();
	expect(html).toContain(`${new URL(link).pathname}/picture`);
	expect((await request.get(`${link}/picture`)).headers()["content-type"]).toBe("image/png");
	await page.goto(link);
	await expect(page.getByRole("heading", { name: "Cold tap", level: 1 })).toBeVisible();
	await page.getByRole("button", { name: "Open in editor" }).click();
	await expect(page).toHaveURL(/\/gradients\/editor/);
});

test("a browser that can't draw gradients says so, and why what needs them is off", async ({
	page,
}) => {
	await page.addInitScript(() => {
		const { getContext } = HTMLCanvasElement.prototype;
		HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string) {
			return kind === "webgl2" ? null : getContext.call(this, kind as "2d");
		} as typeof getContext;
	});
	await page.goto("/gradients");

	for (const name of ["Play", "Randomize", "From a picture…"]) {
		await expect(page.getByRole("button", { name })).toHaveAccessibleDescription(/can't draw/);
	}

	await page.getByRole("button", { name: "Open in editor" }).click();
	await expect(page.getByText("This browser can't draw gradients")).toBeVisible();
	await expect(page.getByRole("button", { name: "Export" })).toHaveAccessibleDescription(
		/can't draw/,
	);
});

test("on a phone on its side the start page's title and buttons are in sight", async ({ page }) => {
	await page.setViewportSize({ width: 844, height: 390 });
	await page.goto("/gradients");
	await expect(page.getByRole("heading", { name: "Gradients" })).toBeInViewport({ ratio: 1 });
	await expect(page.getByRole("button", { name: "Open in editor" })).toBeInViewport({ ratio: 1 });
});

test("a gradient has the sky's colors at an hour, or goes on with the clock", async ({ page }) => {
	await page.clock.install({ time: new Date("2026-06-01T12:00:00") });
	await page.goto("/gradients/editor#koi-pond");
	await page.getByRole("button", { name: "Colors", exact: true }).click();
	const darkest = page
		.getByRole("group", { name: "Colors", exact: true })
		.getByRole("button")
		.first();
	const hour = page.getByRole("slider", { name: "Time of day" });
	await hour.focus();
	await page.keyboard.press("Home");
	await expect(darkest).toHaveAccessibleName(/#02030d/);
	const follows = page.getByRole("switch", { name: "Follow the clock" });
	await follows.click();
	await expect(darkest).toHaveAccessibleName(/#0a3f9c/);
	await page.clock.fastForward("08:00:00");
	await expect(darkest).toHaveAccessibleName(/#0b0a2e/);
	await page.getByRole("button", { name: "Reverse" }).click();
	await expect(follows).not.toBeChecked();
	await page.getByRole("button", { name: "Loop the day" }).click();
	await expect(page.getByRole("toolbar", { name: "Loop" }).locator("[aria-pressed]")).toHaveCount(
		6,
	);
});

test("the gradients are left out of menus and search until they're listed", async ({
	page,
	request,
}) => {
	for (const address of [
		"/gradients",
		"/gradients/examples",
		"/gradients/low-orbit",
		"/gradients/editor",
	]) {
		const html = await (await request.get(address)).text();
		expect(html.includes('content="noindex, nofollow"'), address).toBe(!GRADIENTS_ARE_LISTED);
	}

	for (const address of ["/editor", "/patterns/overprint", "/llms.txt"]) {
		const text = await (await request.get(address)).text();
		expect(text.includes("/gradients"), address).toBe(GRADIENTS_ARE_LISTED);
	}

	await page.goto("/patterns");
	const pages = page.getByRole("navigation", { name: "Pages" }).getByRole("button");
	await expect(async () => {
		await pages.click();
		await expect(page.getByRole("menuitem", { name: "Patterns start page" })).toBeVisible({
			timeout: 500,
		});
	}).toPass();
	await expect(page.getByRole("menuitem", { name: "Gradients start page" })).toHaveCount(
		GRADIENTS_ARE_LISTED ? 1 : 0,
	);
	// Whoever has the address finds their way between its pages.
	await page.goto("/gradients");
	await expect(async () => {
		await pages.click();
		await expect(page.getByRole("menuitem", { name: "Gradient editor" })).toBeVisible({
			timeout: 500,
		});
	}).toPass();
});

test("the start page's gradient plays on while it's stirred, and each change is undone", async ({
	page,
}) => {
	await page.goto("/gradients");
	const undo = page.getByRole("button", { name: "Undo" });
	const pause = page.getByRole("button", { name: "Pause", exact: true });
	const room = page.getByRole("application", { name: "Gradient" });
	await expect(room).toBeVisible();
	await expect(undo).toBeDisabled();
	await page.getByRole("button", { name: "Play", exact: true }).click();
	// Playing it changes nothing about it.
	await expect(undo).toBeDisabled();

	await page.mouse.move(500, 300);
	await page.mouse.down();
	await page.mouse.move(760, 380, { steps: 8 });
	await page.mouse.up();
	await expect(pause).toBeVisible();
	await expect(undo).toBeEnabled();

	await page.getByRole("button", { name: "Randomize" }).click();
	await undo.click();
	await expect(undo).toBeEnabled();
	await page.keyboard.press("ControlOrMeta+z");
	await expect(undo).toBeDisabled();
	await expect(pause).toBeVisible();
});

test("a gradient is pulled by hand and by the keyboard, a step of undo each time", async ({
	page,
}) => {
	await page.goto("/gradients/editor#lilac-hills");
	const stage = page.getByRole("application", { name: "Gradient" });
	await expect(stage).toBeVisible();
	const box = (await stage.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
	const [x, y] = [box.x + box.width * 0.3, box.y + box.height * 0.4];
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 90, y + 40, { steps: 4 });
	await page.mouse.up();
	await expect.poll(async () => (await kept(page))?.bends?.length).toBe(1);

	await stage.focus();
	await page.keyboard.press("Enter");
	await page.keyboard.press("ArrowRight");
	await expect.poll(async () => (await kept(page))?.bends?.length).toBe(2);
	await page.keyboard.press("Delete");
	await expect.poll(async () => (await kept(page))?.bends?.length).toBe(1);

	await undoAll(page);
	await expect.poll(async () => (await kept(page))?.bends?.length ?? 0).toBe(0);
});

test("a gradient is stirred, and a drop goes in the middle of the one it's put on", async ({
	page,
}) => {
	await page.goto("/gradients/editor#lilac-hills");
	const stage = page.getByRole("application", { name: "Gradient" });
	await expect(stage).toBeVisible();
	const box = (await stage.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
	const [x, y] = [box.x + box.width * 0.3, box.y + box.height * 0.4];
	await page.getByRole("button", { name: "Stir", exact: true }).click();
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 200, y + 40, { steps: 12 });
	await page.mouse.up();
	await expect.poll(async () => (await kept(page))?.bends?.[0]?.kind).toBe("stir");
	expect((await kept(page)).bends[0].path.length).toBeGreaterThan(0);

	// A second press where there's a drop goes in the middle of it.
	await page.getByRole("button", { name: "Drop", exact: true }).click();
	await page.mouse.click(x + 300, y + 60);
	await expect.poll(async () => (await kept(page))?.bends?.length).toBe(2);
	await page.mouse.click(x + 303, y + 62);
	await expect.poll(async () => (await kept(page))?.bends?.length).toBe(3);
	const [first, second] = (await kept(page)).bends.slice(1);
	expect([second.kind, second.x, second.y]).toEqual(["drop", first.x, first.y]);

	await undoAll(page);
	await expect.poll(async () => (await kept(page))?.bends?.length ?? 0).toBe(0);
});

test("a loop goes through several gradients, and any of them can be taken in hand", async ({
	page,
}) => {
	await page.goto("/gradients/editor#lilac-hills");
	await page.getByRole("button", { name: "Add to loop" }).click();
	const strip = page.getByRole("toolbar", { name: "Loop" });
	await expect(strip.getByRole("button", { pressed: true })).toHaveAccessibleName(/^2: /);
	await strip.getByRole("button", { name: "1: Lilac hills", exact: true }).click();
	await expect.poll(async () => (await kept(page))?.others?.length).toBe(1);
	const { seed } = await kept(page);

	// Only the one in hand is thrown anew.
	await page.getByRole("button", { name: "Shuffle" }).click();
	await expect.poll(async () => (await kept(page))?.seed).not.toBe(seed);
	expect((await kept(page)).others).toHaveLength(1);

	await strip.getByRole("button", { name: "Remove from loop" }).click();
	await expect(page.getByRole("button", { name: "Add to loop" })).toHaveText("Add to loop");
	await expect.poll(async () => (await kept(page))?.others ?? []).toHaveLength(0);
});

test("changing one of a loop while it plays goes to that one, to see what's changed", async ({
	page,
}) => {
	await page.goto("/gradients/editor#lilac-hills");
	await page.getByRole("button", { name: "Add to loop" }).click();
	await page.getByRole("button", { name: "Play", exact: true }).click();
	await page.getByRole("button", { name: "Adjust", exact: true }).click();
	const pause = page.getByRole("button", { name: "Pause", exact: true });

	// How long it takes is only seen as it plays.
	await page.getByRole("textbox", { name: "Loop length" }).fill("20");
	await page.keyboard.press("Enter");
	await expect.poll(async () => (await kept(page))?.loopSeconds).toBe(20);
	await page.getByRole("button", { name: /^Time and speed of 1: .*, 10 s, 1×$/ }).click();
	await page.getByRole("combobox", { name: "Speed" }).click();
	await page.getByRole("option", { name: "0.5×" }).click();
	await expect.poll(async () => (await kept(page))?.others?.[0].speed).toBe(0.5);
	expect((await kept(page))?.speed ?? 1).toBe(1);
	await page.getByRole("textbox", { name: "Time", exact: true }).fill("4");
	await page.keyboard.press("Enter");
	await expect.poll(async () => (await kept(page))?.loopSeconds).toBe(14);
	await page.keyboard.press("Escape");
	await expect(
		page.getByRole("button", { name: /^Time and speed of 1: .*, 4 s, 0.5×$/ }),
	).toBeVisible();
	await expect(
		page.getByRole("button", { name: /^Time and speed of 2: .*, 10 s, 1×$/ }),
	).toBeVisible();
	await expect(pause).toBeVisible();
	await page.getByRole("textbox", { name: "Contrast" }).fill("20");
	await page.keyboard.press("Enter");
	await expect(pause).toHaveCount(0);
});

test("one of a loop is dragged to another place, or moved there with the arrow keys", async ({
	page,
}) => {
	await page.goto("/gradients/editor#lilac-hills");
	await page.getByRole("button", { name: "Add to loop" }).click();
	const strip = page.getByRole("toolbar", { name: "Loop" });
	const box = await strip.getByRole("button", { name: /^1: / }).boundingBox();
	const at = [(box?.x ?? 0) + 30, (box?.y ?? 0) + 20] as const;
	await page.mouse.move(...at);
	await page.mouse.down();
	await page.mouse.move(at[0] + 90, at[1], { steps: 6 });
	await page.mouse.up();
	await expect(strip.getByRole("button", { name: /^2: Lilac hills$/ })).toBeVisible();
	await strip.getByRole("button", { name: /^2: Lilac hills$/ }).focus();
	await page.keyboard.press("ArrowLeft");
	await expect(strip.getByRole("button", { name: /^1: Lilac hills$/ })).toBeFocused();
});

test("what's open on a phone covers nothing else, and leaves the picture in sight", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 667 });
	await page.goto("/gradients/editor#dahlia");
	const boxOf = async (locator: Locator) => {
		const box = await locator.boundingBox();

		return { top: box?.y ?? 0, bottom: (box?.y ?? 0) + (box?.height ?? 0) };
	};
	const bar = page.getByRole("region", { name: "Gradient" });
	const tab = (name: string) => bar.getByRole("button", { name, exact: true });
	const { top } = await boxOf(tab("Pattern"));

	for (const [name, tiles, settings] of [
		["Effects", "Effects", "Lamp"],
		["Pattern", "Patterns", "Pattern"],
	]) {
		await tab(name).click();
		const tile = page.getByRole("group", { name: tiles }).getByRole("button").nth(1);
		await tile.click();
		await expect(tile).toBeInViewport({ ratio: 0.9 });
		const [shelf, set, title, tabs] = await Promise.all(
			[
				page.locator("#gradient-shelf"),
				page.getByRole("group", { name: settings, exact: true }).locator(".."),
				bar.getByRole("button", { name: "Dahlia" }),
				tab(name),
			].map(boxOf),
		);
		expect(title.bottom).toBeLessThanOrEqual(shelf.top);
		expect(set.top).toBeGreaterThan(shelf.top);
		expect(set.bottom).toBeLessThanOrEqual(shelf.bottom);
		expect(shelf.bottom).toBeLessThanOrEqual(tabs.top);
		// What was pressed is still under the finger, and a third of the screen is the picture's.
		expect(tabs.top).toBe(top);
		expect(title.top).toBeGreaterThan(667 / 3);
	}
});

test("the colors of a mesh are put where they're wanted, and a picture becomes one", async ({
	page,
}) => {
	await page.goto("/gradients/editor#lilac-hills");
	await expect(page.getByRole("button", { name: "Place" })).toBeDisabled();
	await page.getByRole("button", { name: "Shape", exact: true }).click();
	await page.getByRole("button", { name: "Mesh", exact: true }).click();
	await page.keyboard.press("Escape");
	await expect.poll(async () => (await kept(page))?.shape).toBe("mesh");

	// The first press on one of them writes down where all of them are.
	const first = page.getByRole("button", { name: /^Color 1 of 10/ });
	await first.focus();
	await page.keyboard.press("ArrowRight");
	await expect.poll(async () => (await kept(page))?.spots?.length).toBe(10);
	await page.keyboard.press("Delete");
	await expect.poll(async () => (await kept(page))?.spots?.length).toBe(9);

	await page.keyboard.press("Escape");
	const chooser = page.waitForEvent("filechooser");
	await page.getByRole("button", { name: "From a picture…" }).click();
	await (await chooser).setFiles("public/gradients/dahlia.webp");
	await expect.poll(async () => (await kept(page))?.spots?.length).toBeGreaterThan(15);
	await page.getByRole("button", { name: "Undo" }).click();
	await expect.poll(async () => (await kept(page))?.spots?.length).toBe(9);
});

test("a gradient is chosen from its variations, a step of undo each time", async ({ page }) => {
	await page.goto("/gradients/editor#lilac-hills");
	await page.getByRole("button", { name: "Variations" }).click();
	const other = page.getByRole("button", { name: "Variation 3, other colors" });
	await expect(other).toBeVisible();
	await other.click();
	await expect.poll(async () => (await kept(page))?.colors?.[0].color).toBeTruthy();
	const effectCount = async () => (await kept(page))?.effects?.length ?? 0;
	expect(await effectCount()).toBe(0);

	await page.keyboard.press("2");
	await expect.poll(effectCount).toBe(1);
	await page.getByRole("button", { name: "Undo" }).click();
	await expect.poll(effectCount).toBe(0);

	await other.hover();
	await page.getByRole("button", { name: "Mix with the one in the middle" }).nth(2).click();
	await expect(page.getByRole("button", { name: /^Mix$/ })).toHaveAttribute("aria-pressed", "true");
	await page.keyboard.press("Escape");
	await expect(page.getByRole("button", { name: "Add to loop" })).toBeVisible();
});

test("one with depth is looked at from where the pointer is", async ({ page }) => {
	await page.goto("/gradients/editor#lilac-hills");
	const effects = page.getByRole("button", { name: "Effects" });
	await expect(effects).toBeVisible();

	/** A piece of the picture once it's drawn as smooth as it gets, with the pointer elsewhere. */
	const seenFrom = async (x: number) => {
		await page.mouse.move(x, 300);

		return settled(page, 500, 260);
	};
	expect((await seenFrom(40)).equals(await seenFrom(1200))).toBe(true);

	await effects.click();
	await page.getByRole("button", { name: "Depth" }).click();
	await expect.poll(async () => (await kept(page))?.effects?.[0]?.kind).toBe("depth");
	await effects.click();
	expect((await seenFrom(40)).equals(await seenFrom(1200))).toBe(false);
});

test("a still one is drawn anew when its colors or the window change", async ({ page }) => {
	await page.goto("/gradients/editor#lilac-hills");
	await expect(page.getByRole("application", { name: "Gradient" })).toBeVisible();
	const first = await settled(page, 300, 200);
	await page.getByRole("button", { name: "Recolor" }).click();
	const recolored = await settled(page, 300, 200);
	expect(recolored.equals(first)).toBe(false);
	await page.getByRole("button", { name: "Undo" }).click();
	expect((await settled(page, 300, 200)).equals(recolored)).toBe(false);
	await page.setViewportSize({ width: 1000, height: 640 });
	const resized = await settled(page, 300, 200);
	await page.reload();
	await expect(page.getByRole("application", { name: "Gradient" })).toBeVisible();
	expect((await settled(page, 300, 200)).equals(resized)).toBe(true);
});

test("a gradient gets a second shape, which meets the first in several ways, a step of undo each", async ({
	page,
}) => {
	await page.goto("/gradients/editor#cold-tap");
	await expect(page.getByRole("application", { name: "Gradient" })).toBeVisible();
	const secondNow = async () => (await kept(page))?.moreShapes?.[0];

	await page.getByRole("button", { name: "Shape", exact: true }).click();
	const first = await settled(page, 300, 200);
	await page.getByRole("button", { name: "Second shape" }).click();
	const tiles = page.getByRole("group", { name: "Second shapes" });
	await tiles.getByRole("button", { name: "Drape" }).click();
	await expect.poll(async () => (await secondNow())?.shape).toBe("drape");
	expect((await settled(page, 300, 200)).equals(first)).toBe(false);

	const settings = page.getByRole("group", { name: "Drape", exact: true });
	await settings.getByRole("button", { name: "Melt" }).click();
	await expect.poll(async () => (await secondNow())?.meets).toBe("melt");
	await settings.getByRole("slider", { name: "Amount" }).press("End");
	await expect.poll(async () => (await secondNow())?.amount).toBe(1);
	await settings.getByRole("button", { name: "Swap" }).click();
	await expect.poll(async () => (await secondNow())?.shape).toBe("mercury");
	// A link leaves out the shape that goes without saying.
	expect((await kept(page)).shape ?? "drape").toBe("drape");

	const undo = page.getByRole("button", { name: "Undo" });
	await undo.click();
	await expect.poll(async () => (await secondNow())?.shape).toBe("drape");
	await undo.click();
	await expect.poll(async () => (await secondNow())?.amount).toBeLessThan(1);
	await settings.getByRole("button", { name: "Remove" }).click();
	await expect(settings).toHaveCount(0);
	expect((await settled(page, 300, 200)).equals(first)).toBe(true);
});

test("a color that's kept stays through other colors, and palettes are made round it", async ({
	page,
}) => {
	await page.goto("/gradients/editor#lilac-hills");
	await expect(page.getByRole("application", { name: "Gradient" })).toBeVisible();
	await page.getByRole("button", { name: "Colors", exact: true }).click();
	const own = page.getByRole("textbox", { name: "Your colors" });
	const inHand = page.getByRole("button", { name: /^Color #0a9396.*kept$/ });
	await own.fill("rgb(10 147 150)");
	await own.press("Enter");
	await expect(own).toHaveValue("#0a9396");
	await expect(inHand).toBeVisible();

	const sets = page.getByRole("group", { name: "Own color sets" }).getByRole("button");
	expect(await sets.count()).toBeGreaterThanOrEqual(12);
	await sets.nth(3).click();
	await expect(sets.nth(3)).toHaveAttribute("aria-pressed", "true");
	await expect(inHand).toBeVisible();

	for (const name of ["Recolor", "Randomize"]) {
		await page.getByRole("button", { name }).click();
		await expect(inHand).toBeVisible();
	}

	await inHand.press("k");
	await expect(inHand).toHaveCount(0);
	await expect(own).toHaveValue("");
	await expect(sets).toHaveCount(0);
	await page.getByRole("button", { name: "Undo", exact: true }).click();
	await expect(inHand).toBeVisible();
});

test("colors pasted on the page become the gradient's, and are copied as CSS", async ({
	page,
	context,
	browserName,
}) => {
	test.skip(browserName !== "chromium", "Only Chromium lets a test read the clipboard.");
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await page.goto("/gradients/editor#lilac-hills");
	await expect(page.getByRole("application", { name: "Gradient" })).toBeVisible();
	await page.evaluate(() => navigator.clipboard.writeText("12224f, #a8e6cf hsl(0 100% 50%)"));
	await page.keyboard.press("ControlOrMeta+v");
	const colors = page.getByRole("group", { name: "Colors", exact: true }).getByRole("button");
	await expect(colors).toHaveCount(3);
	await expect(colors.nth(0)).toHaveAccessibleName(/#12224f, 0%/);
	await expect(colors.nth(1)).toHaveAccessibleName(/#a8e6cf, 50%/);
	await expect(colors.nth(2)).toHaveAccessibleName(/#ff0000, 100%/);

	await page.getByRole("button", { name: "Colors", exact: true }).click();
	await page.getByRole("button", { name: "Copy colors" }).click();
	await page.getByRole("menuitem", { name: "CSS variables" }).click();
	await expect
		.poll(() => page.evaluate(() => navigator.clipboard.readText()))
		.toBe("--color-1: #12224f;\n--color-2: #a8e6cf;\n--color-3: #ff0000;");
});

test("a gradient is seen through a pattern, which goes to Patterns and back", async ({ page }) => {
	await page.goto("/gradients/editor#lilac-hills");
	await page.getByRole("button", { name: "Pattern", exact: true }).click();
	await page.getByRole("button", { name: "Hexagons" }).click();
	await expect.poll(async () => (await kept(page))?.effects?.[0]?.pattern).toBe("hexagons");

	await page.getByRole("button", { name: "Open in Patterns" }).click();
	await expect(page).toHaveURL(/patterns\/generator/);
	await expect(page.getByRole("button", { name: "Remix" })).toBeVisible();
	await expect(page.getByRole("button", { name: /Hexagons/ }).first()).toBeVisible();

	await page.getByRole("button", { name: "More", exact: true }).click();
	const back = page.getByRole("menuitem", { name: /Open in Gradients/ });

	if (!GRADIENTS_ARE_LISTED) {
		await expect(page.getByRole("menuitem", { name: /Open in Overprint/ })).toBeVisible();
		await expect(back).toHaveCount(0);

		return;
	}

	await back.click();
	await expect(page).toHaveURL(/gradients\/editor/);
	// Its own pattern now, as a link, and the first of those to choose from.
	await expect
		.poll(async () => (await kept(page))?.effects?.[0]?.pattern.length ?? 0)
		.toBeGreaterThan(100);
	await page.getByRole("button", { name: "Pattern", exact: true }).click();
	await expect(page.getByRole("button", { name: "Your pattern" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
});

test("a gradient is exported at the size and quality that's chosen", async ({ page }) => {
	await page.goto("/gradients/editor#lilac-hills");
	await page.getByRole("button", { name: "Export", exact: true }).click();
	const dialog = page.getByRole("dialog", { name: "Export" });
	await dialog.getByRole("tab", { name: "Video" }).click();
	await expect(dialog.getByRole("combobox", { name: "Quality" })).toHaveText("Highest");
	await dialog.getByRole("tab", { name: "Picture" }).click();
	await dialog.getByRole("combobox", { name: "Size" }).click();
	await page.getByRole("option", { name: /^1×/ }).click();
	const download = page.waitForEvent("download");
	await dialog.getByRole("combobox", { name: "Format" }).click();
	await page.getByRole("option", { name: "WebP" }).click();
	await dialog.getByRole("button", { name: "Export WebP" }).click();
	expect((await download).suggestedFilename()).toBe("Lilac-hills.webp");
	await expect(dialog).toHaveCount(0);
});

test("a picture is saved with the stronger colors a gradient has", async ({ page }) => {
	await page.goto("/gradients/editor#koi-pond");
	const saved = async () => {
		await page.getByRole("button", { name: "Export", exact: true }).click();
		const download = page.waitForEvent("download");
		await page.getByRole("button", { name: "Export PNG" }).click();
		const path = await (await download).path();

		return (await readFile(path)).subarray(0, 400).toString("latin1");
	};
	expect(await saved()).not.toContain("iCCP");
	await page.evaluate(async () => {
		const [links, all] = await Promise.all([
			import("/src/editor/gradients/gradientLink.ts" as string),
			import("/src/editor/gradients/readyGradients.ts" as string),
		]);
		const [{ gradient }] = all.READY_GRADIENTS;
		window.location.hash = links.gradientToLink({ ...gradient, vividness: 0.8 });
	});
	await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
	expect(await saved()).toContain("iCCP");
});

test("a time lapse can be exported once something was done to a gradient", async ({ page }) => {
	await page.goto("/gradients/editor#koi-pond");
	const showing = async () => {
		await page.getByRole("button", { name: "Export" }).click();
		await page.getByRole("tab", { name: "Video" }).click();
		await page.getByRole("combobox", { name: "Shows" }).click();
	};
	await showing();
	await expect(page.getByRole("option", { name: /^Time lapse/ })).toBeDisabled();
	await page.keyboard.press("Escape");
	await page.getByRole("button", { name: "Cancel" }).click();
	await page.getByRole("button", { name: "Recolor" }).click();
	await showing();
	await page.getByRole("option", { name: "Time lapse" }).click();
	await expect(page.getByText("720 frames at 60 fps, 12 s")).toBeVisible();
});

test("the preview of a video and of a GIF plays, and stops when it's paused", async ({ page }) => {
	await page.goto("/gradients/editor#lilac-hills");
	await page.getByRole("button", { name: "Export", exact: true }).click();
	const dialog = page.getByRole("dialog", { name: "Export" });
	const seen = () =>
		dialog.locator("canvas").evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL());

	for (const format of ["Video", "GIF"]) {
		await dialog.getByRole("tab", { name: format }).click();
		const first = await seen();
		await expect.poll(seen).not.toBe(first);
		await dialog.getByRole("button", { name: "Pause" }).click();
		await expect(dialog.getByRole("button", { name: "Play" })).toBeVisible();
		const still = await seen();
		await page.waitForTimeout(400);
		expect(await seen()).toBe(still);
	}
});

test("a gradient is exported in many shapes at once, without those left out", async ({ page }) => {
	await page.goto("/gradients/editor#lilac-hills");
	await page.getByRole("button", { name: "Export", exact: true }).click();
	const dialog = page.getByRole("dialog", { name: "Export" });
	await dialog.getByRole("tab", { name: "Set" }).click();
	const sizes = dialog.getByRole("group", { name: "Sizes" }).getByRole("button");

	for (const size of await sizes.all()) {
		await size.click();
	}

	await expect(dialog.getByRole("button", { name: "Export 0 pictures" })).toBeDisabled();
	await dialog.getByRole("button", { name: "Banner" }).click();
	await dialog.getByRole("button", { name: "Link preview" }).click();
	const download = page.waitForEvent("download");
	await dialog.getByRole("button", { name: "Export 2 pictures" }).click();
	const file = await download;
	expect(file.suggestedFilename()).toBe("Lilac-hills.zip");
	const zip = (await readFile(await file.path())).toString("latin1");
	expect(zip).toContain("Lilac-hills-Banner-1500x500.png");
	expect(zip).toContain("Lilac-hills-Link-preview-1200x630.png");
	expect(zip).not.toContain("Lilac-hills-Square");
});

test("a gradient is saved and found again, and has the whole screen to itself", async ({
	page,
}) => {
	await page.goto("/gradients/editor#lilac-hills");
	const picture = page.getByRole("application", { name: "Gradient" });
	await expect(picture).toBeVisible();
	await page.keyboard.press("ControlOrMeta+s");
	await expect(page.getByText("Gradient saved")).toBeVisible();

	await page.keyboard.press("f");
	await expect(page.getByRole("button", { name: "Randomize" })).toBeHidden();
	await expect(page.getByRole("button", { name: "Leave full screen" })).toBeAttached();
	await page.keyboard.press("f");
	await page.getByRole("button", { name: "Randomize" }).click();

	await page.goto("/gradients");
	const saved = page.getByRole("region", { name: "Saved" });
	await saved.getByRole("link", { name: "Lilac hills" }).click();
	await expect(picture).toBeVisible();
	await page.getByRole("button", { name: /Lilac hills/ }).click();
	await page.getByRole("tab", { name: "Saved 1" }).click();
	await page.getByRole("button", { name: "Remove Lilac hills" }).click();
	await expect(page.getByRole("tab", { name: "Saved", exact: true })).toBeDisabled();
	await page.getByRole("button", { name: "Undo" }).last().click();
	await expect(page.getByRole("tab", { name: "Saved 1" })).toBeEnabled();

	await page.getByRole("tab", { name: "All" }).click();
	const search = page.getByRole("textbox", { name: "Search the gradients" });
	await search.fill("petals blue");
	await expect(page.getByRole("button", { name: "Dahlia", exact: true })).toBeVisible();
	await expect(page.getByRole("button", { name: "Lilac hills", exact: true })).toBeHidden();
	await search.fill("nothing like it");
	await page.getByRole("button", { name: "Show all gradients" }).click();
	await expect(page.getByRole("button", { name: "Lilac hills", exact: true })).toBeAttached();
});

test("a gradient roams into another over the whole screen, which is kept and opened in the editor", async ({
	page,
}) => {
	await page.goto("/gradients/editor#lilac-hills");
	const name = page.getByRole("button", { name: /Lilac hills/ });
	await expect(name).toBeVisible();
	const button = (label: string) => page.getByRole("button", { name: label, exact: true });
	await button("Roam").click();
	const bar = page.getByRole("toolbar", { name: "Roam" });
	await expect(button("Pause")).toBeVisible();
	await button("30 s").click();
	await bar.getByText("Similar colors").click();
	await page.keyboard.press("ControlOrMeta+s");
	await expect(button("Saved")).toBeAttached();

	// The one that was saved isn't the one that's there anymore.
	await page.keyboard.press("ArrowRight");
	await expect(button("Save this one")).toBeAttached({ timeout: 15_000 });
	await expect(bar).toHaveCSS("opacity", "0");
	await page.keyboard.press("Space");
	await expect(bar).toHaveCSS("opacity", "1");
	await expect(button("Play")).toBeVisible();

	await page.keyboard.press("Enter");
	await expect(bar).toBeHidden();
	await expect(name).toBeHidden();
	await button("Undo").click();
	await expect(name).toBeVisible();

	// What was chosen is there the next time, and Escape goes back to the one in hand.
	await button("Roam").click();
	await expect(button("30 s")).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByRole("switch", { name: "Similar colors" })).toBeChecked();
	await page.keyboard.press("Escape");
	await expect(bar).toBeHidden();
	await expect(name).toBeVisible();
});

test("the start page's gradient roams from one button, and opens in the editor from there", async ({
	page,
}) => {
	await page.goto("/gradients");
	const roam = page.getByRole("button", { name: "Roam", exact: true });
	const bar = page.getByRole("toolbar", { name: "Roam" });
	// A page the server sends is there before a press on it is heard.
	await expect(async () => {
		await roam.click();
		await expect(bar).toBeVisible({ timeout: 500 });
	}).toPass();
	// By its key, since without a graphics card the bar hides before it can be pressed.
	await page.keyboard.press("Enter");
	await expect(page).toHaveURL(/\/gradients\/editor/);
	await expect(page.getByRole("application", { name: "Gradient" })).toBeVisible();
	await expect(bar).toBeHidden();
});

/** A song of a few seconds with a beat twice a second, as a file. */
const songFile = (seconds: number) => {
	const rate = 8000;
	const samples = Buffer.alloc(44 + seconds * rate * 2);
	samples.write("RIFF", 0);
	samples.writeUInt32LE(samples.length - 8, 4);
	samples.write("WAVEfmt ", 8);
	samples.writeUInt32LE(16, 16);
	samples.writeUInt16LE(1, 20);
	samples.writeUInt16LE(1, 22);
	samples.writeUInt32LE(rate, 24);
	samples.writeUInt32LE(rate * 2, 28);
	samples.writeUInt16LE(2, 32);
	samples.writeUInt16LE(16, 34);
	samples.write("data", 36);
	samples.writeUInt32LE(samples.length - 44, 40);

	for (let i = 0; i < seconds * rate; i++) {
		const time = (i / rate) % 0.5;
		const wave = Math.sin(2 * Math.PI * 60 * time) * Math.exp(-time * 12);
		samples.writeInt16LE(Math.round(wave * 30000), 44 + i * 2);
	}

	return { name: "Two steps.wav", mimeType: "audio/wav", buffer: samples };
};

test("a gradient moves to a song, still until it's played, and is itself again without it", async ({
	page,
}) => {
	await page.goto("/gradients/editor#lilac-hills");
	await expect(page.getByRole("application", { name: "Gradient" })).toBeVisible();
	const before = await settled(page, 300, 300);
	const chooser = page.waitForEvent("filechooser");
	await page.getByRole("button", { name: "Move to a song…" }).click();
	await (await chooser).setFiles(songFile(6));

	const song = page.getByRole("slider", { name: "Song" });
	await expect(song).toHaveAttribute("aria-valuetext", "0:00");
	await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
	await song.press("ArrowRight");
	await expect(song).toHaveAttribute("aria-valuetext", "0:02");
	expect((await settled(page, 300, 300)).equals(before)).toBe(false);

	await page.getByRole("button", { name: "Export", exact: true }).click();
	await page.getByRole("tab", { name: "Video" }).click();
	await expect(page.getByRole("combobox", { name: "Song" })).toHaveText("All of it (0:06)");
	await page.getByRole("button", { name: "Cancel" }).click();

	await page.getByRole("button", { name: "Remove Two steps" }).click();
	await expect(song).toHaveCount(0);
	expect((await settled(page, 300, 300)).equals(before)).toBe(true);
});

test("a ribbon is drawn by hand and by the keyboard, and joined where it comes back to its beginning", async ({
	page,
}) => {
	await page.goto("/gradients/editor#lilac-hills");
	const stage = page.getByRole("application", { name: "Gradient" });
	await expect(stage).toBeVisible();
	const box = (await stage.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
	const [x, y] = [box.x + box.width * 0.5, box.y + box.height * 0.4];
	const ribbonsNow = async () => (await kept(page))?.ribbons ?? [];
	await page.getByRole("button", { name: "Draw", exact: true }).click();
	await page.mouse.move(x + 150, y);
	await page.mouse.down();

	for (let i = 1; i <= 24; i++) {
		const angle = (i / 24) * Math.PI * 2;
		await page.mouse.move(x + 150 * Math.cos(angle), y + 120 * Math.sin(angle));
	}

	await page.mouse.up();
	await expect.poll(async () => (await ribbonsNow())[0]?.isClosed).toBe(true);
	expect((await kept(page)).bends ?? []).toEqual([]);

	// The bar has the one just drawn.
	const [{ tone = 0.5 }] = await ribbonsNow();
	await page.getByRole("slider", { name: "Color" }).press("ArrowRight");
	await expect.poll(async () => (await ribbonsNow())[0]?.tone).toBeGreaterThan(tone);

	await stage.press("Enter");
	await expect.poll(async () => (await ribbonsNow()).length).toBe(2);
	await page.getByRole("button", { name: "Ribbon 1 of 2" }).press("Delete");
	await expect.poll(async () => (await ribbonsNow()).length).toBe(1);
	await undoAll(page);
	await expect.poll(async () => (await ribbonsNow()).length).toBe(0);
});

test("a word is written as it's typed, and over one that's there", async ({ page }) => {
	test.skip(!GRADIENTS_CAN_HAVE_TEXT, "Text can't be written yet");
	await page.goto("/gradients/editor#incense");
	const textsNow = async () =>
		((await kept(page))?.ribbons ?? []).map(({ text }: { text?: string }) => text);
	await page.getByRole("button", { name: "Draw", exact: true }).click();
	const field = page.getByRole("textbox", { name: "Text" });
	await field.pressSequentially("dream");
	await field.press("Enter");
	await expect.poll(textsNow).toEqual(["dream"]);
	await page.keyboard.press("Control+z");
	await expect.poll(textsNow).toEqual([]);
	await page.keyboard.press("Control+Shift+z");
	await expect.poll(textsNow).toEqual(["dream"]);

	// With another tool and back, what's written is in hand again.
	await page.getByRole("button", { name: "Stretch", exact: true }).click();
	await page.getByRole("button", { name: "Draw", exact: true }).click();
	await expect(field).toHaveValue("dream");
	await field.fill("morning");
	await field.press("Enter");
	await expect.poll(textsNow).toEqual(["morning"]);
});

test("an effect's tile shows its settings, and the checkbox on it turns it on and off", async ({
	page,
}) => {
	await page.goto("/gradients/editor#lilac-hills");
	await page.getByRole("button", { name: "Effects" }).click();
	const tile = (name: string) => page.getByRole("button", { name, exact: true });
	const box = (name: string) => page.getByRole("checkbox", { name: `${name} on` });
	const settings = (name: string) => page.getByRole("group", { name, exact: true });
	const effects = async () =>
		(await kept(page))?.effects?.map(({ kind, size }: { kind: string; size: number }) => [
			kind,
			size,
		]) ?? [];
	await tile("Downpour").click();
	await settings("Downpour").getByRole("slider", { name: "Size" }).press("End");
	await box("Puddle").click();
	await expect.poll(effects).toEqual([
		["downpour", 1],
		["puddle", 0.5],
	]);
	await expect(settings("Puddle")).toBeVisible();

	await tile("Downpour").click();
	await tile("Downpour").click();
	await expect(settings("Downpour")).toBeVisible();
	await expect(box("Downpour")).toBeChecked();

	await box("Downpour").click();
	await expect.poll(effects).toEqual([["puddle", 0.5]]);
	await expect(box("Downpour")).not.toBeChecked();
	await box("Downpour").press("Space");
	await expect.poll(effects).toEqual([
		["puddle", 0.5],
		["downpour", 1],
	]);
});

test("a lamp is moved over the picture by hand and by the keyboard, and lights it from there", async ({
	page,
}) => {
	await page.goto("/gradients/editor#lilac-hills");
	const effects = page.getByRole("button", { name: "Effects" });
	await effects.click();
	await page.getByRole("button", { name: "Lamps", exact: true }).click();
	const lampNow = async () => (await kept(page))?.effects?.[0]?.lamps?.[0];
	await expect.poll(async () => (await lampNow())?.color).toBe("#ffd19a");
	const first = await lampNow();

	const lamp = page.getByRole("button", { name: "Lamp 1 of 1" });
	const box = await lamp.boundingBox();
	const [x, y] = [(box?.x ?? 0) + 14, (box?.y ?? 0) + 14];
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 200, y + 40, { steps: 4 });
	await page.mouse.up();
	await expect.poll(async () => (await lampNow())?.x).toBeGreaterThan(first.x + 0.2);
	expect((await kept(page)).bends ?? []).toEqual([]);

	const moved = await lampNow();
	await lamp.press("Shift+ArrowLeft");
	await expect.poll(async () => (await lampNow())?.x).toBeCloseTo(moved.x - 0.2);
	await lamp.press("Delete");
	await expect(lamp).toHaveCount(0);
	await page.getByRole("button", { name: "Undo" }).click();
	await expect(lamp).toBeVisible();
});

test("what's in focus is moved, widened and turned over the picture, by hand and by the keyboard", async ({
	page,
}) => {
	await page.goto("/gradients/editor#neon-sign");
	await page.getByRole("button", { name: "Effects" }).click();
	await page.getByRole("button", { name: "Focus", exact: true }).click();
	const focusNow = async () => (await kept(page))?.effects?.[0];
	await expect.poll(async () => (await focusNow())?.places).toHaveLength(1);
	const first = await focusNow();

	const mark = page.getByRole("button", { name: "Focus 1 of 1" });
	const box = await mark.boundingBox();
	const [x, y] = [(box?.x ?? 0) + 14, (box?.y ?? 0) + 14];
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x - 200, y - 90, { steps: 4 });
	await page.mouse.up();
	await expect.poll(async () => (await focusNow())?.places[0].x).toBeLessThan(-0.2);
	expect((await kept(page)).bends ?? []).toEqual([]);

	const moved = await focusNow();
	await mark.press("Shift+ArrowRight");
	await expect
		.poll(async () => (await focusNow())?.places[0].x)
		.toBeCloseTo(moved.places[0].x + 0.2);
	await mark.press("]");
	await expect.poll(async () => (await focusNow())?.size).toBeGreaterThan(first.size);

	await page.getByRole("button", { name: "Line", exact: true }).click();
	await mark.press(",");
	await expect.poll(async () => (await focusNow())?.angle).toBe(6);
	await mark.press("Delete");
	await expect(mark).toHaveCount(0);
	await page.getByRole("button", { name: "Undo" }).click();
	await expect(mark).toBeVisible();
});

test("a trail is the same at rest as when it was played up to that moment", async ({ page }) => {
	await page.goto("/robots.txt");
	const apart = await page.evaluate(async () => {
		const { createGradientEngine } = await import("/src/render/gradients/engine.ts" as string);
		const { READY_GRADIENTS } = await import("/src/editor/gradients/readyGradients.ts" as string);
		const [width, height, looks] = [120, 76, 64];
		const ready = READY_GRADIENTS.find(({ id }: { id: string }) => id === "fun-fair");
		const gradient = { ...ready.gradient, grain: 0 };
		const engine = createGradientEngine(document.createElement("canvas"));
		const pixels = () => {
			const canvas = Object.assign(document.createElement("canvas"), { width, height });
			const context = canvas.getContext("2d");
			context?.drawImage(engine.canvas, 0, 0);

			return context?.getImageData(0, 0, width, height).data ?? [];
		};
		const drawn = (given: typeof gradient, time: number, more = {}) => {
			engine.draw(given, { width, height, time, looks, waits: true, ...more });

			return pixels();
		};
		const between = (one: ArrayLike<number>, other: ArrayLike<number>) =>
			Array.from(one).reduce((sum, value, i) => sum + Math.abs(value - other[i]), 0) / one.length;

		const rest = drawn(gradient, 0.5);
		const without = drawn({ ...gradient, effects: [] }, 0.5);
		drawn(gradient, 0.1);

		for (let i = 1; i <= 20; i++) {
			const since = 0.1 + (i - 1) / 50;
			drawn(gradient, 0.1 + i / 50, { since, hasLooked: looks, looks: 4 });
		}

		return { played: between(rest, pixels()), without: between(rest, without) };
	});
	expect(apart.without).toBeGreaterThan(3);
	expect(apart.played).toBeLessThan(1);
});

test("whatever falls or runs over a gradient is back where it was as its loop ends", async ({
	page,
}) => {
	await page.goto("/robots.txt");
	const apart = await page.evaluate(async () => {
		const { createGradientEngine } = await import("/src/render/gradients/engine.ts" as string);
		const { OVER_KINDS } = await import("/src/render/gradients/over/index.ts" as string);
		const { READY_GRADIENTS } = await import("/src/editor/gradients/readyGradients.ts" as string);
		const { withEffect } = await import("/src/editor/gradients/effects.ts" as string);
		const [width, height] = [160, 100];
		const ready = { ...READY_GRADIENTS[0].gradient, ribbons: [], grain: 0, loopSeconds: 7 };
		const engine = createGradientEngine(document.createElement("canvas"));
		const canvas = Object.assign(document.createElement("canvas"), { width, height });
		const context = canvas.getContext("2d", { willReadFrequently: true });

		return (OVER_KINDS as string[]).map((kind) => {
			const gradient = withEffect(ready, kind, { amount: 0.7 });
			const [start, end] = [0.00001, 0.99999].map((time) => {
				engine.draw(gradient, { width, height, time, looks: 1, waits: true });
				context?.drawImage(engine.canvas, 0, 0);

				return Array.from(context?.getImageData(0, 0, width, height).data ?? []);
			});
			const sum = start.reduce((all, value, i) => all + Math.abs(value - end[i]), 0);

			return { kind, by: sum / start.length };
		});
	});
	expect(apart.filter(({ by }) => by > 0.2)).toEqual([]);
});
