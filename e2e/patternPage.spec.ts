import { expect, goToPage, kindInHand, patternKind, pickPatternKind, read, test } from "./editor";
import { keptPattern, onCleanPatternsPage } from "./patternPages";

test("the patterns page makes a pattern, keeps it in its link, saves it and opens it in the editor", async ({
	page,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await page.goto("/patterns/editor");
	await expect(page.getByRole("heading", { name: "Pattern editor" })).toBeVisible();
	// Not opened by a link, so there's no link to go back to.
	await expect(page.getByRole("button", { name: "Back to link" })).toHaveCount(0);
	await pickPatternKind(page, "Tilings", "Hexagons");
	await page.getByRole("button", { name: "Deep sea" }).click();
	await page.getByRole("button", { name: /\d+ × \d+$/ }).click();
	await page.getByRole("combobox", { name: "Preset" }).click();
	await page.getByRole("option", { name: "Square · 1080 × 1080" }).click();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("button", { name: /Square · 1080 × 1080$/ })).toBeVisible();
	// Copy link holds the pattern: opened again, after another one was shown, it's the same one.
	await page.getByRole("button", { name: "Copy link" }).click();
	const link = await page.evaluate(() => navigator.clipboard.readText());
	await pickPatternKind(page, "Tilings", "Squares");
	await page.goto("about:blank");
	await page.goto(link);
	await expect(kindInHand(page)).toHaveText("Hexagons");
	await goToPage(page, "Pattern editor");
	await expect(patternKind(page, "Hexagons")).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByRole("button", { name: "Deep sea" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	// Changed after, Back to link puts it back as the link had it; until then there's nothing to undo.
	const backToLink = page.getByRole("button", { name: "Back to link" });
	await expect(backToLink).toBeDisabled();
	await pickPatternKind(page, "Tilings", "Squares");
	await backToLink.click();
	await expect(patternKind(page, "Hexagons")).toHaveAttribute("aria-pressed", "true");
	await expect(backToLink).toBeDisabled();
	const download = page.waitForEvent("download");
	await page.getByRole("button", { name: "Export" }).click();
	await page.getByRole("menuitem", { name: /^SVG/ }).click();
	expect((await download).suggestedFilename()).toBe("Hexagons.svg");
	// And goes into the editor as a document with the pattern as a group that can still be changed.
	await page.getByRole("button", { name: "Open in editor" }).click();
	await page.locator("canvas").first().waitFor();
	await page.waitForFunction(() => globalThis.__editorStore?.getState().doc.groups.length === 1);
	expect(await read(page, (s) => [s.doc.width, s.doc.height])).toEqual([1080, 1080]);
	expect(await read(page, (s) => s.doc.groups[0].pattern?.kind)).toBe("hexagons");
});

test("the line under a moving pattern's picture fits, its play bar on a row of its own where it's narrow", async ({
	page,
}) => {
	const keys = [0, 1].map((value) => ({ id: `k${value}`, time: value * 4, value, ease: "linear" }));
	const picture = {
		v: 3,
		pattern: { kind: "rings" },
		motion: { duration: 4, tracks: [{ property: "colorOffset", keys }] },
		width: 1920,
		height: 1080,
	};
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	const line = page.locator("main footer");

	for (const [width, isNarrow] of [
		[1440, false],
		[980, true],
		[690, true],
		[390, true],
		[340, true],
	] as const) {
		await page.setViewportSize({ width, height: 800 });
		const boxOf = async (name: string) => {
			const box = await line.getByRole("button", { name }).boundingBox();

			return { x: 0, y: 0, width: 0, height: 0, ...box };
		};
		const shows = line.getByRole("radiogroup", { name: "Shows" }).or(line.getByLabel("Shows"));
		await expect(shows.first()).toBeVisible();
		await expect
			.poll(async () => (await boxOf("Play")).y < (await boxOf("1920")).y - 20)
			.toBe(isNarrow);
		const switched = { x: 0, y: 0, width: 0, height: 0, ...(await shows.first().boundingBox()) };
		const play = await boxOf("Play");
		const isApart =
			play.x >= switched.x + switched.width ||
			play.y + play.height <= switched.y ||
			play.y >= switched.y + switched.height;
		expect(isApart).toBe(true);
	}

	await line.getByText("Grid", { exact: true }).click();
	await expect(line.getByRole("button", { name: "Play" })).toHaveCount(0);
});

test("the patterns page's Copy link and Export show they worked without changing size", async ({
	page,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await page.goto("/patterns/editor");
	const link = page.getByRole("button", { name: "Copy link" });
	const exporting = page.getByRole("button", { name: "Export" });
	const sizeOf = (button: typeof link) =>
		button.evaluate((one) => {
			const { width, height } = one.getBoundingClientRect();

			return [Math.round(width), Math.round(height)];
		});
	const [linkSize, exportSize] = [await sizeOf(link), await sizeOf(exporting)];
	await link.click();
	await expect(link).toHaveAttribute("data-done", "true");
	expect(await sizeOf(link)).toEqual(linkSize);
	const download = page.waitForEvent("download");
	await exporting.click();
	await page.getByRole("menuitem", { name: /^PNG/ }).first().click();
	await download;
	await expect(exporting).toHaveAttribute("data-done", "true");
	expect(await sizeOf(exporting)).toEqual(exportSize);
	await expect(exporting).not.toHaveAttribute("data-done", "true", { timeout: 4000 });
});

test("the pattern editor shows every setting, and the generator keeps what it leaves out", async ({
	page,
}) => {
	// Colors no set has, and a frame: both are kept when they aren't shown.
	const link = Buffer.from(
		JSON.stringify({
			v: 1,
			pattern: { kind: "peaks", colors: ["#112233", "#aa5533", "#ffeecc"], margin: 40 },
			width: 800,
			height: 600,
		}),
	).toString("base64url");
	await page.goto(`/patterns/editor#${link}`);
	const side = page.locator("aside");
	await expect(side.getByText("Color 1")).toBeVisible();
	await expect(side.getByText("Margin", { exact: true })).toBeVisible();
	await expect(side.getByText("Simple", { exact: true })).toHaveCount(0);
	await goToPage(page, "Pattern generator");
	await expect(page).toHaveURL(/\/patterns\/generator$/);
	await expect(side).toHaveCount(0);
	await page.getByRole("button", { name: "Settings", exact: true }).click();
	await page.getByRole("button", { name: "Go to the pattern editor" }).click();
	await expect(side.getByRole("slider", { name: "Margin" })).toHaveValue("40");

	// A group folds away, and stays so at the next visit.
	await side.getByRole("button", { name: "Colors", exact: true }).click();
	await expect(side.getByText("Color 1")).toHaveCount(0);
	await page.reload();
	await expect(side.getByText("Margin", { exact: true })).toBeVisible();
	await expect(side.getByText("Color 1")).toHaveCount(0);
});

test("the patterns page fills a picture with a grid of random patterns, in a column that keeps its width", async ({
	page,
}) => {
	await page.goto("/patterns/editor");
	// A kind with more settings brings a scrollbar: the fields don't move for it, and no label is cut.
	const custom = page
		.locator("aside")
		.getByText(/^Color set/)
		.last();
	const widths = new Set<number>();

	for (let turn = 0; turn < 8; turn++) {
		await page.getByRole("button", { name: "Randomize" }).click();
		widths.add(await custom.evaluate((label) => Math.round(label.getBoundingClientRect().width)));
		expect(await custom.evaluate((label) => label.scrollWidth <= label.clientWidth)).toBe(true);
	}

	expect(widths.size).toBe(1);
	await page.getByRole("button", { name: "Grid", exact: true }).click();
	await page.getByRole("button", { name: "Randomize all" }).click();
	await expect(page.getByRole("button", { name: "Randomize", exact: true })).toHaveCount(0);
	const resetGrid = page.getByRole("button", { name: /^Reset the grid's/ });
	await expect(resetGrid).toBeDisabled();
	await page
		.getByRole("spinbutton", { name: "Gap" })
		.or(page.getByRole("textbox", { name: "Gap" }))
		.first()
		.fill("40");
	await page.keyboard.press("Enter");
	await resetGrid.click();
	await expect(resetGrid).toBeDisabled();
	await expect(page.getByText("Each pattern is 460 × 339 px.")).toBeVisible();
	await page.getByRole("button", { name: /\d+ × \d+$/ }).click();
	await page.getByText("Each pattern", { exact: true }).click();
	await page.keyboard.press("Escape");
	await expect(page.getByText("The whole image is 7760 × 3304 px.")).toBeVisible();
	await page.getByRole("button", { name: "Export" }).click();
	await expect(page.getByRole("menuitem", { name: /^PNG at 4×/ })).toHaveAttribute(
		"aria-disabled",
		"true",
	);
	await page.keyboard.press("Escape");
	await page.getByRole("button", { name: /\d+ × \d+$/ }).click();
	await page.getByText("Whole grid", { exact: true }).click();
	await page.keyboard.press("Escape");
	const picture = await page.locator("canvas[data-picks]").boundingBox();

	if (!picture) {
		throw new Error("no picture");
	}

	await page.mouse.click(picture.x + picture.width * 0.4, picture.y + picture.height * 0.5);
	await expect(page.getByText("Tile 6", { exact: true })).toBeVisible();
	await expect(page.getByRole("button", { name: "Back to random" })).toBeDisabled();
	await pickPatternKind(page, "Layers", "Rings");
	await expect(page.getByRole("button", { name: "Back to random" })).toBeEnabled();
	await page.getByRole("button", { name: "Back", exact: true }).click();
	await expect(page.getByRole("button", { name: "Randomize all" })).toBeVisible();
	// The grid is kept in this browser, and goes into the editor as a group to a tile.
	const address = page.url();
	await page.goto("about:blank");
	await page.goto(address);
	await expect(page.getByRole("button", { name: "Randomize all" })).toBeVisible();
	await page.getByRole("button", { name: "Open in editor" }).click();
	// Some kinds have a group of their own inside the pattern's, so it's patterns that are counted.
	await page.waitForFunction(
		() =>
			globalThis.__editorStore?.getState().doc.groups.filter((group) => group.pattern).length ===
			12,
	);
	expect(
		await read(page, (s) => s.doc.groups.filter((group) => group.pattern)[5].pattern?.kind),
	).toBe("rings");
	await page.goto(address);
	await expect(page.getByRole("button", { name: "Randomize all" })).toBeVisible();
	await page
		.locator("canvas[data-picks]")
		.click({ position: { x: picture.width * 0.4, y: picture.height * 0.5 } });
	await page.getByRole("button", { name: "Use alone" }).click();
	await expect(patternKind(page, "Rings")).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByRole("button", { name: "Randomize all" })).toHaveCount(0);
	await page.getByRole("button", { name: "Open in editor" }).click();
	await page.waitForFunction(() => globalThis.__editorStore?.getState().doc.groups.length === 1);
	expect(await read(page, (s) => s.doc.groups[0].pattern?.kind)).toBe("rings");
});

test("the patterns page keeps its address clean: the pattern is kept here, Copy link makes the link, and a shared one is taken in", async ({
	page,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	// Nothing kept yet: a pattern thrown at random, kept, with nothing after the address.
	await page.goto("/patterns/editor");
	await expect(page.getByRole("button", { name: "Open in editor" })).toBeVisible();
	await onCleanPatternsPage(page);
	const first = await keptPattern(page);
	expect(first.link).not.toBe("");
	await page.reload();
	await onCleanPatternsPage(page);
	await expect.poll(async () => (await keptPattern(page)).pattern).toEqual(first.pattern);
	// Copy link is the only place the long link is made.
	await page.getByRole("button", { name: "Copy link" }).click();
	const copied = await page.evaluate(() => navigator.clipboard.readText());
	expect(copied).toMatch(/\/patterns#[\w-]+$/);
	expect(JSON.parse(Buffer.from(copied.split("#")[1], "base64url").toString()).pattern).toEqual(
		first.pattern,
	);
	// Someone's shared link: shown, kept in place of the one before, and taken off the address.
	const shared = Buffer.from(
		JSON.stringify({ pattern: { kind: "chevrons", seed: 77, colors: ["#d90a26", "#1d1e21"] } }),
	).toString("base64url");
	await page.goto("about:blank");
	await page.goto(`/patterns/editor#${shared}`);
	await onCleanPatternsPage(page);
	await expect(patternKind(page, "Chevrons")).toHaveAttribute("aria-pressed", "true");
	await expect
		.poll(async () => (await keptPattern(page)).pattern)
		.toMatchObject({ kind: "chevrons", seed: 77, colors: ["#d90a26", "#1d1e21"] });
});

test("the patterns page's picture zooms towards the pointer, drags, and fits again", async ({
	page,
}) => {
	// A grid without fine bars (as the first one has): those differ by more once drawn finer.
	const picture = {
		v: 4,
		pattern: { kind: "waves" },
		grid: { seed: 3 },
		width: 1920,
		height: 1080,
	};
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const zoom = page.getByRole("button", { name: /^Zoom, / });
	const fit = page.getByRole("button", { name: "Fit", exact: true });
	await expect(fit).toBeDisabled();
	const fitted = (await zoom.textContent()) ?? "";
	const box = await page.getByLabel("The pattern", { exact: true }).boundingBox();

	if (!box) {
		throw new Error("no picture");
	}

	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.wheel(0, -300);
	await expect(zoom).not.toHaveText(fitted);
	expect(Number.parseInt((await zoom.textContent()) ?? "", 10)).toBeGreaterThan(
		Number.parseInt(fitted, 10),
	);
	await zoom.click();
	await page.getByRole("menuitem", { name: "200%" }).click();
	await expect(zoom).toHaveText("200%");
	await page.getByRole("button", { name: "Zoom in" }).click();
	await expect(zoom).toHaveText("250%");
	await page.mouse.move(box.x + 200, box.y + 200);
	await page.mouse.down();
	await page.mouse.move(box.x + 300, box.y + 260, { steps: 4 });
	await page.mouse.up();
	await expect(zoom).toHaveText("250%");
	await fit.click();
	await expect(zoom).toHaveText(fitted);
	await expect(fit).toBeDisabled();
	// A grid's tiles are the same patterns after zooming in and back: none is thrown again.
	await page.getByRole("button", { name: "Grid", exact: true }).click();
	const blocks = () =>
		page.evaluate(() => {
			const canvas = document.querySelector("canvas[data-picks]") as HTMLCanvasElement;
			const ctx = canvas.getContext("2d");
			// The mean color of a block in each of a 12 by 9 lattice of places.
			const means: number[] = [];

			for (let row = 1; row < 9; row++) {
				for (let column = 1; column < 12; column++) {
					const data = ctx?.getImageData(
						Math.round((canvas.width * column) / 12) - 15,
						Math.round((canvas.height * row) / 9) - 15,
						30,
						30,
					).data;
					let sum = 0;

					for (let at = 0; data && at < data.length; at++) {
						sum += data[at];
					}

					means.push(sum / (data?.length ?? 1));
				}
			}

			return means;
		});
	await page.waitForTimeout(1200);
	const asMade = await blocks();
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);

	for (let turn = 0; turn < 6; turn++) {
		await page.mouse.wheel(0, -100);
	}

	await page.waitForTimeout(600);
	await fit.click();
	await page.waitForTimeout(1200);
	const afterZoom = await blocks();
	expect(Math.max(...asMade.map((mean, at) => Math.abs(mean - afterZoom[at])))).toBeLessThan(6);
	// A tile is still picked by a click while zoomed in, and a drag picks none.
	await zoom.click();
	await page.getByRole("menuitem", { name: "100%" }).click();
	await page.mouse.move(box.x + 200, box.y + 200);
	await page.mouse.down();
	await page.mouse.move(box.x + 260, box.y + 240, { steps: 4 });
	await page.mouse.up();
	await expect(page.getByRole("button", { name: "Randomize all" })).toBeVisible();
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await expect(page.getByRole("button", { name: "Back to random" })).toBeVisible();
});

test("Open in editor works after the editor was already visited in the same tab", async ({
	page,
}) => {
	// The patterns page, over to the editor (the start page, nothing being open), and back.
	await page.goto("/patterns/editor");
	await goToPage(page, "Editor");
	await expect(page.locator("[data-home]")).toBeVisible();
	await page.goBack();
	await pickPatternKind(page, "Layers", "Rings");
	await page.getByRole("button", { name: "Open in editor" }).click();
	await page.waitForFunction(() => globalThis.__editorStore?.getState().doc.name === "Rings");
	await expect(page.locator("[data-home]")).toHaveCount(0);
	expect(await read(page, (s) => [s.isHome, s.doc.groups[0]?.pattern?.kind])).toEqual([
		false,
		"rings",
	]);
});
