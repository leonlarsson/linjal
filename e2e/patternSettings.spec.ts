import { expect, patternKind, pickPatternKind, showsAllPatternSettings, test } from "./editor";
import { keptPattern, onCleanPatternsPage, openTriangles } from "./patternPages";

test("the pattern settings' search finds any setting, and kinds by name", async ({ page }) => {
	const picture = { v: 2, pattern: { kind: "contours", seed: 5 }, width: 480, height: 300 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await page.getByRole("button", { name: "Search every setting" }).click();
	await page.keyboard.type("dash");
	await expect(page.getByRole("slider", { name: "Dash length" })).toBeVisible();
	await expect(page.getByRole("slider", { name: "Levels" })).toBeHidden();
	const box = page.getByRole("textbox", { name: "Search settings" });
	await box.fill("hexagon");
	await expect(patternKind(page, "Hexagons")).toBeVisible();
	await box.fill("animate");
	await expect(page.getByRole("button", { name: "Cycle colors" })).toBeVisible();
	await expect(page.getByRole("slider", { name: "Loop length" })).toBeVisible();
	await box.fill("colour");
	await expect(page.getByText("Color set")).toBeVisible();
	await box.fill("zzzz");
	await expect(page.getByText("No matching settings.")).toBeVisible();
	await page.keyboard.press("Escape");
	await page.keyboard.press("Escape");
	await expect(page.getByRole("button", { name: "Randomize" })).toBeVisible();
	await expect(page.getByText("No matching settings.")).toBeHidden();
});

test("a pattern's colors are reordered by dragging their grips", async ({ page }) => {
	await showsAllPatternSettings(page);
	// Not Ridgelines, whose orbs are rows to drag too, or a Botanical, which adds a color to a set.
	await openTriangles(page);
	await page.getByRole("button", { name: "Rust Belt" }).click();
	const colors = () =>
		page
			.locator("[data-grip-row] input")
			.evaluateAll((all) => all.map((one) => (one as HTMLInputElement).value));
	await expect.poll(colors).toEqual(["#190612", "#db0608", "#f5c509", "#2ae77d", "#10578a"]);
	await page.getByRole("button", { name: "Add color" }).scrollIntoViewIfNeeded();
	const grip = await page.getByRole("button", { name: "Drag to reorder color 1" }).boundingBox();
	const third = await page.getByRole("button", { name: "Drag to reorder color 3" }).boundingBox();

	if (!grip || !third) {
		throw new Error("The grips aren't on the page");
	}

	await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
	await page.mouse.down();
	await page.mouse.move(third.x + third.width / 2, third.y + third.height / 2, { steps: 8 });
	await page.mouse.up();
	await expect.poll(colors).toEqual(["#db0608", "#f5c509", "#190612", "#2ae77d", "#10578a"]);
	const from = await page.getByRole("button", { name: "Drag to reorder color 3" }).boundingBox();
	const first = await page.getByRole("button", { name: "Drag to reorder color 1" }).boundingBox();

	if (!from || !first) {
		throw new Error("The grips aren't on the page");
	}

	await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
	await page.mouse.down();
	await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2, { steps: 8 });
	await page.mouse.up();
	await expect.poll(colors).toEqual(["#190612", "#db0608", "#f5c509", "#2ae77d", "#10578a"]);
});

test("a pattern's colors take the shares dragged out on one strip, which follow their colors", async ({
	page,
}) => {
	await showsAllPatternSettings(page);
	// Chevrons, tiled, in red, grey and black, even.
	const link = Buffer.from(
		JSON.stringify({
			pattern: {
				kind: "chevrons",
				coloring: "tiled",
				variant: "down",
				count: 1,
				size: 200,
				colors: ["#d90a26", "#bfbdbb", "#1d1e21"],
			},
			width: 1200,
			height: 800,
		}),
	).toString("base64url");
	await page.goto(`/patterns/editor#${link}`);
	const keptShares = async () => (await keptPattern(page)).pattern?.colorShares;
	const even = page.getByRole("button", { name: "Even shares" });
	await expect(even).toBeDisabled();
	const between = page.getByRole("slider", { name: "Between color 1 and color 2" });
	await between.focus();
	await page.keyboard.press("Shift+ArrowRight");
	await expect(between).toHaveAttribute("aria-valuenow", "43");
	await expect.poll(keptShares).toEqual([1.3, 0.7, 1]);
	// Moving red down a row takes its share with it.
	const red = page.locator("[data-grip-row]").first();
	const grip = await red.getByRole("button", { name: "Drag to reorder color 1" }).boundingBox();
	const second = await page.locator("[data-grip-row]").nth(1).boundingBox();
	await page.mouse.move((grip?.x ?? 0) + 5, (grip?.y ?? 0) + 5);
	await page.mouse.down();
	await page.mouse.move((grip?.x ?? 0) + 5, (second?.y ?? 0) + (second?.height ?? 0) / 2, {
		steps: 4,
	});
	await page.mouse.up();
	await expect.poll(keptShares).toEqual([0.7, 1.3, 1]);
	// Even shares puts them back alike.
	await even.click();
	await expect.poll(keptShares).toEqual([]);
	// A kind tiled by its tiling doesn't go by them, and the strip says so.
	await pickPatternKind(page, "Tilings", "Hexagons");
	await expect(page.getByRole("slider", { name: "Between color 1 and color 2" })).toHaveCount(0);
	await expect(page.locator("[data-why-not]")).toHaveText("Not with Tiled here");
});

test("a pattern's seed is typed as a word or a number, from a right-click on Shuffle or under All", async ({
	page,
}) => {
	await page.goto(
		`/patterns/editor#${Buffer.from(JSON.stringify({ pattern: { kind: "triangles", seed: 5 } })).toString("base64url")}`,
	);
	await onCleanPatternsPage(page);
	const shuffle = page.getByRole("button", { name: /^Shuffle:/ });
	await shuffle.click({ button: "right" });
	const popup = page.getByRole("dialog", { name: "Seed" });
	const typed = popup.getByLabel("Seed", { exact: true });
	await expect(typed).toHaveValue("5");
	// A word is a seed of its own, the same every time, and stays on show.
	// The pattern follows as it's typed, before Enter.
	await typed.clear();
	await typed.pressSequentially("linjal");
	await expect.poll(async () => (await keptPattern(page)).pattern?.seed).toBe(1031979643);
	await expect(typed).toHaveValue("linjal");
	await page.keyboard.press("Escape");
	await expect(popup).toHaveCount(0);
	await page.locator("aside").locator("button", { hasText: /^All/ }).click();
	const field = page.getByLabel("Seed", { exact: true });
	await expect(field).toHaveValue("linjal");
	await shuffle.click();
	await expect(field).toHaveValue("1031979644");
	// A number is that number; nothing typed puts it back.
	await field.fill("42");
	await field.press("Enter");
	await expect.poll(async () => (await keptPattern(page)).pattern?.seed).toBe(42);
	await field.fill("  ");
	await field.press("Enter");
	await expect(field).toHaveValue("42");
});

test("a pattern's line settings fold away while its lines are off, and its gradient's are under Coloring", async ({
	page,
}) => {
	const picture = {
		v: 4,
		pattern: { kind: "hexagons", coloring: "gradient", gradientShape: "radial", hasLines: false },
		width: 960,
		height: 540,
	};
	await showsAllPatternSettings(page);
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	const lines = page.getByRole("switch", { name: "Cell lines" });
	await expect(lines).not.toBeChecked();
	const dashLength = page
		.getByRole("group", { name: "Line style", exact: true })
		.getByRole("slider", { name: "Dash length" });
	await lines.click();
	await expect(dashLength).toBeVisible();
	await expect(dashLength).toBeDisabled();
	const coloring = page.getByRole("group", { name: "Coloring", exact: true });
	await expect(coloring.getByRole("textbox", { name: "Center X" })).toBeVisible();
	await coloring.getByRole("combobox", { name: "Gradient" }).click();
	await page.getByRole("option", { name: "Linear" }).click();
	await expect(coloring.getByRole("textbox", { name: "Center X" })).toHaveCount(0);
	await expect(coloring.getByRole("slider", { name: "Angle" })).toBeEnabled();
	// Off, a search still finds them.
	await lines.click();
	await expect(dashLength).toBeHidden();
	await page.getByRole("button", { name: "Search every setting" }).click();
	await page.getByRole("textbox", { name: "Search settings" }).fill("line width");
	await expect(page.getByRole("slider", { name: "Line width" })).toBeVisible();
});
