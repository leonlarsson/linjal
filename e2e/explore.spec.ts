import { expect, type Page, test } from "@playwright/test";

const WALL = "wall-foothills";

const open = async (page: Page, hash = "") => {
	await page.goto(`/patterns/explore${hash}`);
	await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible({ timeout: 30_000 });
};

/** Which pattern is in the middle of the wall it rests at, by its way there. */
const middle = (page: Page) =>
	page.locator("[data-rests] [data-spot=middle] > button").getAttribute("data-tile");

const expectAt = (page: Page, id: string) =>
	expect.poll(() => middle(page), { timeout: 20_000 }).toBe(id);

test("goes into a pattern by the wheel, a click and the keys, and out again the way it came", async ({
	page,
}) => {
	const problems: string[] = [];
	page.on("pageerror", (error) => problems.push(error.message));
	await open(page);
	await expectAt(page, WALL);
	await page.locator("[data-tile='wall-prism']").hover();
	await page.mouse.wheel(0, -100);
	await expectAt(page, "wall-prism");
	await expect(page).toHaveURL(/\/patterns\/explore$/);

	const next = page.locator("[data-tile='wall-prism:1/2']");
	await expect(next).toBeVisible();
	await next.click();
	await expectAt(page, "wall-prism:1/2");
	// The browser's Back is one wall out, and a reload stays where it is.
	await page.goBack();
	await expectAt(page, "wall-prism");
	await page.reload();
	await expectAt(page, "wall-prism");
	await expect(page.locator("[data-tile='wall-prism:1/2']")).toBeVisible({ timeout: 20_000 });

	await page.keyboard.press("ArrowRight");
	await expect(page.locator("[data-tile='wall-prism:1/3']")).toBeFocused();
	await page.keyboard.press("Enter");
	await expectAt(page, "wall-prism:1/3");
	await expect(page.locator("[data-tile='wall-prism:1/3']")).toBeFocused();
	await page.keyboard.press("Escape");
	await expectAt(page, "wall-prism");
	// With Shift an arrow goes there at once.
	await page.keyboard.press("Shift+ArrowRight");
	await expectAt(page, "wall-prism:1/3");
	await page.keyboard.press("Escape");
	await expectAt(page, "wall-prism");
	await page.keyboard.press("Escape");
	await expectAt(page, WALL);
	await expect(page.getByRole("button", { name: "Back", exact: true })).toBeDisabled();
	expect(problems).toEqual([]);
});

test("has only what's asked for round a pattern, from there on in", async ({ page }) => {
	await open(page);
	await page.getByRole("button", { name: /differ in/ }).click();
	await page.getByRole("menuitemradio", { name: "Colors" }).click();
	const near = page.locator(`[data-tile='${WALL}:0-colors/1']`);
	await expect(near).toBeVisible({ timeout: 20_000 });
	await expectAt(page, WALL);
	await near.click();
	await expectAt(page, `${WALL}:0-colors/1`);
	await expect(page.getByRole("button", { name: "differ in: Colors" })).toBeVisible();
	await page.keyboard.press("Escape");
	await expectAt(page, WALL);
});

test("keeps what the six differ in, and all that's further in, on the way forward again", async ({
	page,
}) => {
	await open(page);
	await page.locator("[data-tile='wall-prism']").click();
	await expectAt(page, "wall-prism");
	await page.getByRole("button", { name: /differ in/ }).click();
	await page.getByRole("menuitemradio", { name: "Colors" }).click();
	const near = page.locator("[data-tile^='wall-prism:'][data-tile$='-colors/1']");
	await expect(near).toBeVisible({ timeout: 20_000 });
	await expectAt(page, "wall-prism");
	const id = (await near.getAttribute("data-tile")) ?? "";
	await near.click();
	await expectAt(page, id);
	await page.goBack();
	await expectAt(page, "wall-prism");
	await page.goBack();
	await expectAt(page, WALL);
	await page.goForward();
	await expectAt(page, "wall-prism");
	await expect(page.getByRole("button", { name: "differ in: Colors" })).toBeVisible();
	await expect(page.locator(`[data-tile='${id}']`)).toBeVisible();
	await page.goForward();
	await expectAt(page, id);
});

test("starts from the generator's pattern, and hands back the one that's gone to", async ({
	page,
}) => {
	await page.goto("/patterns/editor");
	await page.getByRole("button", { name: "More ways to go on" }).click({ timeout: 30_000 });
	await page.getByRole("menuitem", { name: /Open in Explore/ }).click();
	await expect(page).toHaveURL(/\/patterns\/explore$/);
	await expect.poll(() => middle(page), { timeout: 20_000 }).toMatch(/^brought-/);
	const near = page.locator("[data-tile^='brought-'][data-tile$='/0']");
	await expect(near).toBeVisible({ timeout: 30_000 });
	await near.click();
	await expect.poll(() => middle(page), { timeout: 20_000 }).toMatch(/\/0$/);
	await page.getByRole("button", { name: "Open in generator" }).click();
	await expect(page).toHaveURL(/\/patterns\/editor/);
});

test("plays the one in the middle when asked, and still takes a click on it", async ({ page }) => {
	await open(page);
	await page.locator("[data-tile='wall-swell']").click();
	await expectAt(page, "wall-swell");
	await page.getByRole("button", { name: "Play" }).click();
	const inMiddle = page.locator("[data-tile='wall-swell']");
	await expect.poll(async () => (await inMiddle.boundingBox())?.width).toBeLessThan(1000);
	// By its place, as the picture that plays lies over it.
	const box = await inMiddle.boundingBox();
	await page.mouse.click((box?.x ?? 0) + 200, (box?.y ?? 0) + 100);
	await expect(inMiddle).toHaveAttribute("data-filled", { timeout: 20_000 });
});
