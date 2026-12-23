import { expect, type Page, test } from "@playwright/test";

/** The settings of the pattern the page keeps, read out of its link, and the link itself. */
const kept = (page: Page) =>
	page.evaluate(() => {
		const key = Object.keys(localStorage).find((one) => /pattern/i.test(one) && /page/i.test(one));
		const link = key ? localStorage.getItem(key) : null;
		if (!link) {
			return null;
		}
		const json = atob(link.replaceAll("-", "+").replaceAll("_", "/"));
		return { link, ...JSON.parse(json) } as {
			link: string;
			pattern: { kind: string; seed: number; colors: string[]; size: number };
		};
	});

const linkOf = async (page: Page) => (await kept(page))?.link;

const open = async (page: Page, pattern: object = { kind: "bricks", seed: 5 }) => {
	const picture = { v: 4, pattern, width: 960, height: 540 };
	await page.goto(`/patterns#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await expect.poll(() => linkOf(page)).toBeTruthy();
};

/** Under Simple the moods are folded away until they're wanted. */
const showMoods = (page: Page) => page.getByRole("button", { name: /^Mood/ }).click();

const six = (page: Page) => page.getByRole("group", { name: "Variations" });
const show = (page: Page, view: string) =>
	page.getByRole("button", { name: view, exact: true }).click();
/** All six are drawn, for the pattern now in hand. */
const settled = (page: Page) =>
	expect(six(page)).toHaveAttribute("aria-busy", "false", { timeout: 40_000 });
const namesOf = (page: Page) =>
	six(page)
		.getByRole("button")
		.evaluateAll((all) => all.map((one) => one.getAttribute("aria-label") ?? ""));

test("six variations to choose from: one taken is in hand, in one step to undo, with six of its own", async ({
	page,
}) => {
	test.slow();
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await open(page);
	const start = await linkOf(page);
	// A link is looked at as it came: alone.
	await expect(six(page)).toHaveCount(0);

	await show(page, "Variations");
	await settled(page);
	const names = await namesOf(page);
	expect(names).toHaveLength(6);
	expect(new Set(names).size).toBe(6);
	expect(names.every((name) => name.includes(", "))).toBe(true);
	expect(names[5]).toMatch(/, another kind$/);
	expect(await linkOf(page)).toBe(start);

	// Six more leaves what's in hand alone.
	await page.getByRole("button", { name: "Six more" }).click();
	await expect(six(page)).toHaveAttribute("aria-busy", "true");
	await settled(page);
	const others = await namesOf(page);
	expect(others).not.toEqual(names);
	expect(await linkOf(page)).toBe(start);

	// Another kind, taken: its place keeps the keyboard, and it's said.
	const surprise = six(page).getByRole("button").nth(5);
	await surprise.click();
	const kind = others[5].replace(/, another kind$/, "");
	await expect(page.getByRole("button", { name: kind, exact: true })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await expect(page.getByRole("status").filter({ hasText: "is in hand" })).toContainText(kind);
	await expect(surprise).toBeFocused();
	await settled(page);
	const taken = await linkOf(page);
	expect(taken).not.toBe(start);

	// By its key, too; then back to the first by its picture, two steps at once.
	await page.keyboard.press("1");
	await expect.poll(() => linkOf(page)).not.toBe(taken);
	await settled(page);
	const earlier = page.getByRole("group", { name: "Earlier" }).getByRole("button");
	await expect(earlier).toHaveCount(2);
	await earlier.nth(1).click();
	await expect.poll(() => linkOf(page)).toBe(start);
	await settled(page);
	// The six it was chosen from are there again.
	expect(await namesOf(page)).toEqual(others);
	await expect(page.getByRole("group", { name: "Later" }).getByRole("button")).toHaveCount(2);
	await page.getByRole("button", { name: "Redo", exact: true }).click();
	await expect.poll(() => linkOf(page)).toBe(taken);

	// Which way it's looked at is this browser's, and no link's.
	expect(Object.keys((await kept(page)) ?? {})).not.toContain("view");
	await page.reload();
	await settled(page);
	expect(await linkOf(page)).toBe(taken);
	await show(page, "One");
	await expect(six(page)).toHaveCount(0);
	expect(errors).toEqual([]);
});

test("what's held stays through throws, says so, and is greyed for a grid", async ({ page }) => {
	await open(page);
	const holds = page.getByRole("group", { name: "Hold through throws" });
	const colors = holds.getByRole("button", { name: "Hold colors" });
	await colors.click();
	await expect(colors).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByText("Colors held")).toBeVisible();
	const start = await kept(page);
	for (const name of ["Randomize", "Randomize", "Remix"]) {
		const before = await linkOf(page);
		await page.getByRole("button", { name, exact: true }).click();
		await expect.poll(() => linkOf(page)).not.toBe(before);
		expect((await kept(page))?.pattern.colors).toEqual(start?.pattern.colors);
	}
	// The moods of colors are held with them; those of the layout aren't.
	await showMoods(page);
	await expect(page.getByRole("slider", { name: "Quiet to loud" })).toBeDisabled();
	await expect(page.getByRole("slider", { name: "Dark to light" })).toBeDisabled();

	await holds.getByRole("button", { name: "Hold kind" }).click();
	await holds.getByRole("button", { name: "Hold layout" }).click();
	await expect(page.getByRole("status").filter({ hasText: /^All held/ })).toBeVisible();

	// Kept in this browser, and by no link.
	await page.reload();
	await expect(holds.getByRole("button", { name: "Hold kind" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);

	await show(page, "Grid");
	await expect(holds.getByRole("button", { name: "Hold kind" })).toBeDisabled();
	await show(page, "One");
	await page.getByRole("button", { name: "Release kind" }).click();
	await expect(holds.getByRole("button", { name: "Hold kind" })).toHaveAttribute(
		"aria-pressed",
		"false",
	);

	// Reset starts over: it lets go of the rest too.
	await expect(colors).toHaveAttribute("aria-pressed", "true");
	await page.getByRole("button", { name: /^Reset to the starting settings/ }).click();
	for (const name of ["Hold kind", "Hold colors", "Hold layout"]) {
		await expect(holds.getByRole("button", { name })).toHaveAttribute("aria-pressed", "false");
	}
	await page.reload();
	await expect(colors).toHaveAttribute("aria-pressed", "false");
});

test("the first of the six is always the same settings shuffled, and what was before shows in a wide window", async ({
	page,
}) => {
	test.slow();
	await page.setViewportSize({ width: 1920, height: 950 });
	await open(page, { kind: "waves", size: 160, count: 4, seed: 7 });
	await show(page, "Variations");
	const first = six(page).getByRole("button").first();
	for (let i = 0; i < 3; i++) {
		await settled(page);
		await expect(first).toHaveAccessibleName("Waves, shuffled");
		await page.getByRole("button", { name: "Six more" }).click();
	}
	await settled(page);
	await first.click();
	await expect(page.getByRole("group", { name: "Earlier" }).getByRole("button")).toHaveCount(1);
});

test("a mood dragged changes many settings in one step, and undo puts them all back", async ({
	page,
}) => {
	await open(page);
	await showMoods(page);
	const start = await linkOf(page);
	const size = (await kept(page))?.pattern.size ?? 0;
	const mood = page.getByRole("slider", { name: "Calm to busy" });
	const was = Number(await mood.inputValue());
	const thumb = await mood.locator("xpath=..").boundingBox();
	if (!thumb) {
		throw new Error("no slider");
	}
	const [x, y] = [thumb.x + thumb.width / 2, thumb.y + thumb.height / 2];
	await page.mouse.move(x, y);
	await page.mouse.down();
	for (const by of [6, 12, 18, 24]) {
		await page.mouse.move(x + by, y);
	}
	await page.mouse.up();
	await expect.poll(async () => (await kept(page))?.pattern.size ?? size).toBeLessThan(size);
	expect(Number(await mood.inputValue())).toBeGreaterThan(was);
	await page.getByRole("button", { name: "Undo", exact: true }).click();
	await expect.poll(() => linkOf(page)).toBe(start);
	await expect(mood).toHaveValue(String(was));
	await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeDisabled();

	// By the keyboard, and to its end and back to where it was.
	await mood.focus();
	await page.keyboard.press("ArrowRight");
	await page.keyboard.press("End");
	await expect(mood).toHaveValue("100");
	await expect.poll(() => linkOf(page)).not.toBe(start);
});

test("on a phone the six are round the one in hand, each large enough for a finger", async ({
	page,
}) => {
	test.slow();
	await page.setViewportSize({ width: 390, height: 844 });
	await open(page);
	await show(page, "Variations");
	await settled(page);
	for (const place of await six(page).getByRole("button").all()) {
		const box = await place.boundingBox();
		expect(box?.width ?? 0).toBeGreaterThan(56);
		expect(box?.height ?? 0).toBeGreaterThan(56);
		expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390);
	}
	await expect(page.getByRole("button", { name: "Six more" })).toBeInViewport();
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("nothing is cut off on any phone, and one held sideways has the settings beside it", async ({
	page,
}) => {
	// Opened by a link, so the bar holds Back to link too.
	const pattern = {
		v: 4,
		pattern: { kind: "shards", seed: 5, size: 120 },
		width: 1920,
		height: 1080,
	};
	await page.goto(`/patterns#${Buffer.from(JSON.stringify(pattern)).toString("base64url")}`);
	const editor = page.getByRole("button", { name: "Open in editor" });
	await expect(editor).toBeVisible();
	const picture = page.locator("main canvas").first();
	const settings = page.locator("aside");
	for (const [width, height] of [
		[320, 568],
		[390, 844],
		[568, 320],
		[667, 375],
		[844, 390],
		[1000, 560],
	]) {
		await page.setViewportSize({ width, height });
		// Everything in the bar, and in the column's pinned row, is inside the window.
		const cut = () =>
			page.evaluate(() =>
				[...document.querySelectorAll("header button, header a, aside button[data-block]")]
					.filter((one) => {
						const { left, right } = one.getBoundingClientRect();
						return left < 0 || right > window.innerWidth;
					})
					.map((one) => one.textContent),
			);
		await expect.poll(cut, { message: `${width} × ${height}` }).toEqual([]);
		const [drawn, column] = [await picture.boundingBox(), await settings.boundingBox()];
		const isBeside = !!drawn && !!column && column.x + column.width <= drawn.x + 1;
		expect(isBeside, `${width} × ${height}`).toBe(width > height);
	}
	// Back in a wide window every button has its words again.
	await page.setViewportSize({ width: 1440, height: 900 });
	await expect(page.getByText("Support Linjal")).toBeVisible();
	await expect(page.getByRole("button", { name: "Copy link" })).toHaveText("Copy link");
});
