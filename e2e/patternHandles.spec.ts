import { expect, type Page, test } from "@playwright/test";

const undo = (page: Page) => page.getByRole("button", { name: "Undo", exact: true });

const openOn = async (page: Page, pattern: object) => {
	const picture = { v: 4, pattern: { seed: 5, ...pattern }, width: 480, height: 300 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await expect(page.getByLabel("The pattern", { exact: true })).toBeVisible();
};

/** Moves the pointer onto a handle on the picture, which that brings out, and says where it is. */
const reach = async (page: Page, name: string) => {
	const picture = await page.getByLabel("The pattern", { exact: true }).boundingBox();
	const box = await page.getByLabel(name).boundingBox();

	if (!picture || !box) {
		throw new Error(`no ${name}`);
	}

	await page.mouse.move(picture.x + 30, picture.y + 30);
	const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
	await page.mouse.move(x, y);

	return [x, y];
};

test("a pattern is sized by the handle on its picture, a drag at a time", async ({ page }) => {
	await openOn(page, { kind: "squares", size: 40 });
	const field = page.getByRole("slider", { name: "Size", exact: true });
	const handle = page.getByRole("slider", { name: "Size on the picture" });
	await expect(field).toHaveAttribute("aria-valuenow", "40");
	await expect(handle).toHaveAttribute("aria-valuenow", "40");

	// Marks alone, until one's pointed at.
	await expect(handle).toHaveText("");
	const [x, y] = await reach(page, "Size on the picture");
	await expect(handle).toHaveText("Size 40 px");

	// Pulled out it gets larger, as the field says too, and it's one step however far it goes.
	await page.mouse.down();

	for (const by of [6, 12, 18, 24]) {
		await page.mouse.move(x + by, y - by / 2);
	}

	await page.mouse.up();
	const size = async () => Number(await field.getAttribute("aria-valuenow"));
	await expect.poll(size).toBeGreaterThan(44);
	expect(await handle.getAttribute("aria-valuenow")).toBe(String(await size()));
	await undo(page).click();
	await expect.poll(size).toBe(40);
	await expect(undo(page)).toBeDisabled();

	// Escape drops a drag: it's as it was, with nothing to undo.
	const [fromX, fromY] = await reach(page, "Size on the picture");
	await page.mouse.down();
	await page.mouse.move(fromX + 12, fromY - 6);
	await page.mouse.move(fromX + 24, fromY - 12);
	await expect.poll(size).toBeGreaterThan(44);
	await page.keyboard.press("Escape");
	await expect.poll(size).toBe(40);
	await page.mouse.up();
	await expect(undo(page)).toBeDisabled();
});

test("of many things on a picture, those near the pointer are taken hold of", async ({ page }) => {
	const points = Array.from({ length: 20 }, (_, i) => ({
		id: `p${i}`,
		x: 0.1 + (i % 5) * 0.2,
		y: 0.14 + Math.floor(i / 5) * 0.24,
	}));
	await openOn(page, { kind: "heatmap", count: 20, heat: { points } });
	const rings = page.locator('[data-grip^="hotspots "]');
	await expect(rings).toHaveCount(20);
	await reach(page, "Hotspot 1 on the picture");
	await expect(page.locator('[data-grip^="hotspots "][data-near]')).toHaveCount(5);
	await expect(rings.nth(0)).toHaveCSS("opacity", "1");
	await expect(rings.nth(19)).toHaveCSS("opacity", "0");
	await reach(page, "Hotspot 20 on the picture");
	await expect(rings.nth(19)).toHaveCSS("opacity", "1");
	await expect(rings.nth(0)).toHaveCSS("opacity", "0");
});
