import { expect, type Page, test } from "@playwright/test";

const openOn = async (page: Page, pattern: object) => {
	const picture = { v: 15, pattern: { seed: 5, ...pattern }, width: 480, height: 300 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await expect(page.getByLabel("The pattern", { exact: true })).toBeVisible();
};

const undo = (page: Page) => page.getByRole("button", { name: "Undo", exact: true });
const cropButton = (page: Page) => page.getByRole("button", { name: /^Crop( ·.*)?$/ });
const zoom = (page: Page) => page.getByRole("slider", { name: "Zoom of the pattern" });

const middleOf = async (page: Page, selector: string) => {
	const box = await page.locator(selector).boundingBox();

	if (!box) {
		throw new Error(`no ${selector}`);
	}

	return [box.x + box.width / 2, box.y + box.height / 2];
};

const drag = async (page: Page, [x, y]: number[], [dx, dy]: number[]) => {
	await page.mouse.move(x, y);
	await page.mouse.down();

	for (const share of [0.3, 0.6, 1]) {
		await page.mouse.move(x + dx * share, y + dy * share);
	}

	await page.mouse.up();
};

test("a pattern is cropped by dragging it and its corners, as one step", async ({ page }) => {
	await openOn(page, { kind: "ridgelines" });
	await cropButton(page).click();

	// The line under the picture is the crop's alone: one zoom, and neither handles nor views.
	await expect(page.getByRole("button", { name: "Zoom in" })).toHaveCount(0);
	await expect(page.getByLabel("Handles on the picture")).toHaveCount(0);
	await expect(zoom(page)).toHaveAttribute("aria-valuetext", "100%");

	// A corner pulled halfway in: that part fills the frame.
	const frame = await page.getByLabel("Crop the pattern").locator("div").first().boundingBox();
	const corner = await middleOf(page, '[data-corner="1,1"]');
	await drag(page, corner, [-(frame?.width ?? 0) / 2, -(frame?.height ?? 0) / 2]);
	await expect(zoom(page)).toHaveAttribute("aria-valuetext", /^(19\d|20\d)%$/);
	await drag(page, await middleOf(page, '[aria-label="Crop the pattern"]'), [-60, -20]);
	await page.getByRole("slider", { name: "Rotation of the pattern" }).press("ArrowRight");
	await page.getByRole("button", { name: "Done", exact: true }).click();

	await expect(cropButton(page)).toHaveText(/· 1°$/);
	await expect(cropButton(page)).toBeFocused();
	await page.keyboard.press("Control+z");
	await expect(cropButton(page)).toHaveText("Crop");
	await expect(undo(page)).toBeDisabled();
});

test("Escape leaves a crop as it was, with nothing to undo", async ({ page }) => {
	await openOn(page, { kind: "hexagons" });
	await cropButton(page).click();
	await expect(page.getByLabel("Crop the pattern")).toBeFocused();
	await page.keyboard.press("+");
	await page.keyboard.press("ArrowLeft");
	await expect(zoom(page)).toHaveAttribute("aria-valuetext", "110%");
	await page.keyboard.press("Escape");
	await expect(cropButton(page)).toHaveText("Crop");
	await expect(undo(page)).toBeDisabled();
});

test("Crop says why where there's no one pattern to crop, and handles are the zoom's to show", async ({
	page,
}) => {
	await openOn(page, { kind: "squares" });
	await page.getByRole("button", { name: "Variations", exact: true }).click();
	await expect(cropButton(page)).toBeDisabled();
	await page.getByRole("button", { name: "One", exact: true }).click();
	await expect(page.getByLabel("Size on the picture")).toHaveCount(1);
	await page.getByRole("button", { name: /^Zoom, / }).click();
	await page.getByRole("menuitemcheckbox", { name: "Show handles" }).click();
	await expect(page.getByLabel("Size on the picture")).toHaveCount(0);
});
