import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";

import { act, expect, read, test } from "./editor";

const field = (page: Page) => page.getByLabel("A name or any word");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** The picture as it's drawn, once it has stopped changing: what's typed takes a moment to be made. */
const picture = async (page: Page) => {
	const now = () =>
		page
			.locator("main canvas")
			.first()
			.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
	let last = "";
	await expect
		.poll(
			async () => {
				const was = last;
				last = await now();
				return last === was && last.length > 5000;
			},
			{ intervals: [500], timeout: 30_000 },
		)
		.toBe(true);
	return last;
};

/** Opens the page with nothing moving by itself, so a picture is the same picture twice. */
const openStill = async (page: Page, path: string) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(path);
	await page.locator("main canvas").first().waitFor();
};

test("a word typed is a picture at once, the same one for that word every time", async ({
	page,
}) => {
	await openStill(page, "/name");
	// It never opens empty.
	await expect(field(page)).not.toHaveValue("");
	const first = await picture(page);
	await field(page).fill("Ottilia");
	await expect(page).toHaveURL(/\/name#Ottilia$/);
	await expect.poll(() => picture(page)).not.toBe(first);
	const own = await picture(page);

	// Letter by letter, in other capitals and with spaces round it: the same word.
	await field(page).fill("");
	expect(await picture(page)).toBe(own);
	await field(page).pressSequentially("  oTTILIA ", { delay: 40 });
	await expect(page).toHaveURL(/#oTTILIA$/);
	await expect.poll(() => picture(page)).toBe(own);

	// Opened by its link, in a page of its own.
	const other = await page.context().newPage();
	await openStill(other, "/name#ottilia");
	await expect(field(other)).toHaveValue("ottilia");
	expect(await picture(other)).toBe(own);
	await other.close();
});

test("each word has more pictures and looks, all kept by its link", async ({ page }) => {
	await openStill(page, "/name#Ottilia");
	const own = await picture(page);
	await expect(button(page, "Back to its own look")).toBeDisabled();
	await button(page, "Another look").click();
	await expect(page).toHaveURL(/#Ottilia\/2$/);
	await expect.poll(() => picture(page)).not.toBe(own);
	await button(page, "Repeated").click();
	await expect(page).toHaveURL(/#Ottilia\/2\/repeated$/);
	await expect(button(page, "Repeated")).toHaveAttribute("aria-pressed", "true");
	const second = await picture(page);
	await page.reload();
	await expect.poll(() => picture(page)).toBe(second);
	await button(page, "Back to its own look").click();
	await expect(page).toHaveURL(/#Ottilia$/);
	await expect.poll(() => picture(page)).toBe(own);

	// A link put in the address bar of the page that's open.
	await page.evaluate(() => {
		window.location.hash = "#Ottilia/2/repeated";
	});
	await expect.poll(() => picture(page)).toBe(second);
});

test("the word stays in the browser: in the address after the #, and nowhere else", async ({
	page,
}) => {
	const sent: string[] = [];
	page.on("request", (request) => sent.push(`${request.url()} ${request.postData() ?? ""}`));
	await openStill(page, "/name");
	await field(page).fill("Quillon");
	await expect(page).toHaveURL(/#Quillon$/);
	await picture(page);
	await button(page, "Another look").click();
	await expect(page).toHaveURL(/#Quillon\/2$/);
	expect(sent.length).toBeGreaterThan(0);
	expect(sent.filter((one) => /quillon/i.test(one))).toEqual([]);
	const kept = await page.evaluate(() => [
		document.title,
		document.head.innerHTML,
		JSON.stringify({ ...localStorage }),
		JSON.stringify({ ...sessionStorage }),
	]);
	expect(kept.filter((one) => /quillon/i.test(one))).toEqual([]);
});

test("a word is saved as a wallpaper, and opens in the editor as text and a pattern", async ({
	page,
}) => {
	await openStill(page, "/name#Ottilia/filled");
	await picture(page);
	await button(page, "Save").click();
	const download = page.waitForEvent("download");
	await page.getByRole("menuitem", { name: /^Phone wallpaper/ }).click();
	const file = await download;
	expect(file.suggestedFilename()).toBe("ottilia-phone.png");
	const png = readFileSync(await file.path());
	// A PNG's size is said right after its name.
	expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1290, 2796]);

	await button(page, "Open in editor").click();
	await page.waitForURL((url) => url.pathname === "/");
	// The address changes first, and the editor then opens what it was handed: a dev server that
	// has just started takes a while to have the editor ready.
	await expect
		.poll(
			() =>
				read(page, (state) => ({
					texts: state.doc.shapes.flatMap((shape) => (shape.text ? [shape.text.content] : [])),
					patterns: state.doc.groups.filter((group) => group.pattern).length,
					moves: state.doc.animation.tracks.length > 0,
				})),
			{ timeout: 30_000 },
		)
		.toEqual({ texts: ["OTTILIA"], patterns: 2, moves: true });
});

test("in the editor the word is retyped in all its bands at once, as one undo step", async ({
	page,
}) => {
	await openStill(page, "/name#Łukasz/clear");
	await picture(page);
	await button(page, "Open in editor").click();
	await page.waitForURL((url) => url.pathname === "/");
	const words = () =>
		read(page, (state) =>
			state.doc.shapes.flatMap((shape) => (shape.text ? [shape.text.content] : [])),
		);
	await expect.poll(async () => (await words()).length, { timeout: 30_000 }).toBeGreaterThan(1);
	const before = await words();
	expect(new Set(before)).toEqual(new Set(["ŁUKASZ"]));
	await act(page, (state) =>
		state.select({
			shapeIds: state.doc.shapes.filter((shape) => shape.text).map((shape) => shape.id),
		}),
	);
	await page.getByRole("textbox", { name: "Text", exact: true }).fill("ŻÓŁĆ");
	await expect.poll(async () => [...new Set(await words())]).toEqual(["ŻÓŁĆ"]);
	await page.getByRole("button", { name: "Undo" }).click();
	await expect.poll(words).toEqual(before);
});

test("a word whose letters no font has is its pattern, and the page says so", async ({ page }) => {
	await openStill(page, "/name#愛");
	await expect(page.getByRole("status").filter({ hasText: "There are no letters" })).toBeVisible();
	await picture(page);
	await field(page).fill("Mia 🎉");
	await expect(
		page.getByRole("status").filter({ hasText: "🎉 can't be drawn here" }),
	).toBeVisible();
	await field(page).fill("Mia");
	await expect(page.getByText(/can't be drawn|no letters/)).toHaveCount(0);
});

test("it plays by itself once it's left alone, and Play stops it", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/name#Ottilia");
	const at = page.getByRole("slider", { name: "Time" });
	const time = async () => Number(await at.getAttribute("aria-valuenow"));
	await expect.poll(time, { timeout: 30_000 }).toBeGreaterThan(0.2);
	await button(page, "Pause").click();
	const stopped = await time();
	await page.waitForTimeout(500);
	expect(await time()).toBe(stopped);
	await expect(button(page, "Play")).toBeVisible();

	// Then the arrow keys take it on and back a hundredth of a second at a time, and leave the
	// word's other pictures alone.
	await at.focus();
	let last = stopped;
	for (let press = 0; press < 3; press++) {
		await page.keyboard.press("ArrowRight");
		await expect.poll(time).toBeGreaterThan(last);
		last = await time();
	}
	expect(last - stopped).toBeLessThan(0.05);
	await page.keyboard.press("ArrowLeft");
	await expect.poll(time).toBeLessThan(last);
	await page.waitForTimeout(500);
	await expect(page).toHaveURL(/#Ottilia$/);
});

test("there's never a picture without its word, not between two of them either", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	// Letters that are a while coming, as on a slow connection.
	await page.route(/\.woff/, async (route) => {
		await new Promise((resolve) => setTimeout(resolve, 1500));
		await route.continue();
	});
	const [shown, leaving] = [0, 1].map((nth) => page.locator("main canvas").nth(nth));
	const room = () =>
		shown.evaluate((canvas) => getComputedStyle(canvas.parentElement ?? canvas).backgroundColor);
	await page.goto("/name#Søren/1/clear");
	await shown.waitFor();
	const bare = await room();
	// Nothing's drawn yet, and the room isn't colored as if it were.
	expect(await shown.evaluate((canvas: HTMLCanvasElement) => canvas.width)).toBe(300);
	await expect
		.poll(() => shown.evaluate((canvas: HTMLCanvasElement) => canvas.width), { timeout: 30_000 })
		.not.toBe(300);
	expect(await room()).toBe(bare);

	// The one before is wiped away: fading into the next, light letters would pass through the
	// color of what's round them on their way to dark ones.
	const seen = leaving.evaluate(async (canvas) => {
		const looks: { opacity: string; clip: string }[] = [];
		const until = performance.now() + 3000;
		while (performance.now() < until) {
			await new Promise(requestAnimationFrame);
			const { opacity, clipPath } = getComputedStyle(canvas);
			looks.push({ opacity, clip: clipPath });
		}
		return looks;
	});
	await button(page, "Another look").click();
	const looks = await seen;
	expect([...new Set(looks.map(({ opacity }) => opacity))]).toEqual(["1"]);
	expect(new Set(looks.map(({ clip }) => clip)).size).toBeGreaterThan(1);
	expect(looks.at(-1)?.clip).toContain("100%");
});

test("a still saved while it plays is of a moment the word reads best at", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	// Bands run out from under these letters: three times a loop there's a quiet one round them.
	await page.goto("/name#Søren/2/clear");
	const at = page.getByRole("slider", { name: "Time" });
	const time = async () => Number(await at.getAttribute("aria-valuenow"));
	await expect.poll(time, { timeout: 30_000 }).toBeGreaterThan(0.5);
	await button(page, "Save").click();
	const best = [0, 8 / 3, 16 / 3];
	await expect
		.poll(async () => {
			const now = await time();
			return Math.min(...best.map((one) => Math.abs(one - now)));
		})
		.toBeLessThan(0.051);
	const held = await time();
	await page.waitForTimeout(400);
	expect(await time()).toBe(held);
	await page.keyboard.press("Escape");
	await expect.poll(time).not.toBe(held);
});

test.describe("on a phone", () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	test("the picture stays in view over the keyboard, and a swipe goes to the next", async ({
		page,
	}) => {
		// A browser's keyboard isn't there to open, so its room is taken as one takes it.
		await page.addInitScript(() => {
			const area = new EventTarget();
			let height: number | null = null;
			Object.defineProperties(area, {
				height: { get: () => height ?? window.innerHeight },
				width: { get: () => window.innerWidth },
				offsetTop: { get: () => 0 },
				scale: { get: () => 1 },
			});
			Object.defineProperty(window, "visualViewport", { get: () => area });
			window.addEventListener("keyboard", (event) => {
				height = (event as CustomEvent<number | null>).detail;
				area.dispatchEvent(new Event("resize"));
			});
		});
		await openStill(page, "/name#Ottilia");
		await picture(page);
		const keyboard = (height: number | null) =>
			page.evaluate(
				(detail) => window.dispatchEvent(new CustomEvent("keyboard", { detail })),
				height,
			);
		const boxOf = async () => {
			const box = await page.locator("main").boundingBox();
			if (!box) {
				throw new Error("no picture");
			}
			return box;
		};
		await field(page).tap();
		await keyboard(420);
		await expect(button(page, "Save")).toHaveCount(0);
		await expect(field(page)).toBeVisible();
		await expect.poll(async () => (await boxOf()).height).toBeGreaterThan(200);
		const typing = await boxOf();
		expect(typing.y + typing.height).toBeLessThanOrEqual(421);

		await field(page).press("Enter");
		await expect(field(page)).not.toBeFocused();
		await keyboard(null);
		await expect(button(page, "Save")).toBeVisible();
		const { x, y, width, height } = await boxOf();
		await page.mouse.move(x + width * 0.8, y + height / 2);
		await page.mouse.down();
		await page.mouse.move(x + width * 0.2, y + height / 2 + 8, { steps: 4 });
		await page.mouse.up();
		await expect(page).toHaveURL(/#Ottilia\/2$/);
		// Nothing runs off its sides.
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
	});

	test("the picture goes to another app as a file, and so does its video", async ({ page }) => {
		// The share sheet is the phone's own: what's handed to it is kept here instead.
		await page.addInitScript(() => {
			navigator.canShare = () => true;
			navigator.share = async (data) => {
				document.body.dataset.shared = (data?.files ?? [])
					.map((file) => `${file.name} ${file.type}`)
					.join();
			};
		});
		await openStill(page, "/name#Ottilia");
		await picture(page);
		await button(page, "Save").tap();
		await page.getByRole("menuitem", { name: /^Share picture/ }).tap();
		await expect(page.locator("body")).toHaveAttribute("data-shared", "picture.png image/png", {
			timeout: 30_000,
		});

		await button(page, "Save").tap();
		await page.getByRole("menuitem", { name: /^Share video/ }).tap();
		const dialog = page.getByRole("dialog", { name: "Share video" });
		await expect(dialog.getByRole("button", { name: /^Making… [1-9]/ })).toBeDisabled({
			timeout: 30_000,
		});
		await dialog.getByRole("button", { name: "Cancel" }).tap();
		await expect(dialog).toHaveCount(0);
	});
});
