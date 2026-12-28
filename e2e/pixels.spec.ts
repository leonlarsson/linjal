import type { Page } from "@playwright/test";

import type { TBlockLayer, TPlacedBlock } from "#/doc/pixels/schema";

import { act, expect, openEditor, openTab, read, test } from "./editor";

/** Pixel pictures in the editor: the switch, drawing on one, and what an export makes of it. */

const openPixels = async (page: Page) => {
	await page.goto("/pixels");
	// The address is right before the editor is there.
	await page.waitForFunction(() => "__editorStore" in globalThis);
	await expect.poll(() => new URL(page.url()).pathname).toBe("/editor/pixels");
	await expect.poll(() => read(page, (s) => s.isInPixels)).toBe(true);
};

/** Drags along places on the artboard. */
const drag = async (page: Page, places: [number, number][]) => {
	const box = await page.locator("canvas").first().boundingBox();
	const view = await read(page, (s) => s.view);
	const at = ([x, y]: [number, number]) =>
		[(box?.x ?? 0) + x * view.zoom + view.x, (box?.y ?? 0) + y * view.zoom + view.y] as const;
	await page.mouse.move(...at(places[0]));
	await page.mouse.down();

	for (const place of places.slice(1)) {
		await page.mouse.move(...at(place), { steps: 5 });
	}

	await page.mouse.up();
};

const switchTo = (page: Page, name: "Vector" | "Pixels") =>
	page.getByRole("button", { name, exact: true }).first().click();

test("the first stroke makes a picture, and each stroke is one undo step", async ({ page }) => {
	await openPixels(page);
	await drag(page, [
		[200, 200],
		[600, 300],
		[900, 200],
	]);
	const first = await read(page, (s) => [s.past.length, s.doc.shapes.length, s.preview]);
	expect(first).toEqual([1, 1, null]);
	const picture = await read(page, (s) => s.doc.shapes[0].pixels);
	expect([picture?.width, picture?.height]).toEqual([320, 180]);
	await drag(page, [
		[200, 500],
		[900, 500],
	]);
	expect(await read(page, (s) => s.past.length)).toBe(2);
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes[0].pixels)).toEqual(picture);
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(0);
});

test("the canvas shows what the document has after undo, Escape and an undo while drawing", async ({
	page,
}) => {
	await openPixels(page);
	/** Whether anything is painted at a place on the artboard, as the canvas shows it. */
	const isPainted = (place: [number, number]) =>
		page.evaluate((at) => {
			const canvas = document.querySelector("canvas") as HTMLCanvasElement;
			const { view, doc } = globalThis.__editorStore.getState();
			const scale = canvas.width / canvas.getBoundingClientRect().width;
			const colorAt = ([x, y]: number[]) =>
				canvas
					.getContext("2d")
					?.getImageData((x * view.zoom + view.x) * scale, (y * view.zoom + view.y) * scale, 1, 1)
					.data.join();

			return colorAt(at) !== colorAt([doc.width - 60, doc.height - 60]);
		}, place);

	for (let i = 0; i < 4; i++) {
		await page.keyboard.press("]");
	}

	const line = async (y: number, isLetGo = true) => {
		const box = await page.locator("canvas").first().boundingBox();
		const view = await read(page, (s) => s.view);
		const across = (x: number) => (box?.x ?? 0) + x * view.zoom + view.x;
		const down = (box?.y ?? 0) + y * view.zoom + view.y;
		await page.mouse.move(across(300), down);
		await page.mouse.down();
		await page.mouse.move(across(800), down, { steps: 4 });

		if (isLetGo) {
			await page.mouse.up();
		}
	};
	await line(200);
	await line(350);
	await expect.poll(() => isPainted([500, 350])).toBe(true);
	await page.keyboard.press("Control+z");
	await expect.poll(() => isPainted([500, 350])).toBe(false);
	expect(await isPainted([500, 200])).toBe(true);

	await line(350, false);
	await expect.poll(() => isPainted([500, 350])).toBe(true);
	await page.keyboard.press("Escape");
	await page.mouse.up();
	await expect.poll(() => isPainted([500, 350])).toBe(false);

	// Undone with the button held: the stroke goes too, and letting go puts nothing back.
	await line(350, false);
	await act(page, (s) => s.undo());
	await page.mouse.up();
	await expect.poll(() => isPainted([500, 200])).toBe(false);
	expect(await isPainted([500, 350])).toBe(false);
	expect(await read(page, (s) => [s.doc.shapes.length, s.preview])).toEqual([0, null]);
});

test("Escape, Vector and a double click go between the two sets of tools", async ({ page }) => {
	await openPixels(page);
	await page.keyboard.press("r");
	await drag(page, [
		[200, 200],
		[600, 500],
	]);
	// What both kinds of drawing use stays in Pixels, and what's for vector shapes alone isn't there.
	await page.keyboard.press("p");
	expect(await read(page, (s) => [s.isInPixels, s.tool])).toEqual([true, "pixels"]);
	await page.keyboard.press("v");
	expect(await read(page, (s) => [s.isInPixels, s.tool])).toEqual([true, "select"]);
	await expect(page.locator('[data-mode="pixels"]')).toBeVisible();
	await expect(page.getByRole("button", { name: "Align left" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Unite" })).toHaveCount(0);
	await page.keyboard.press("Escape");
	expect(await read(page, (s) => [s.isInPixels, s.tool])).toEqual([false, "select"]);
	await expect(page.getByRole("button", { name: "Unite" })).toBeVisible();
	// The same key is the vector tool's again.
	await page.keyboard.press("r");
	expect(await read(page, (s) => s.tool)).toBe("rect");
	await page.keyboard.press("v");
	const box = await page.locator("canvas").first().boundingBox();
	const view = await read(page, (s) => s.view);
	await page.mouse.dblclick(
		(box?.x ?? 0) + 400 * view.zoom + view.x,
		(box?.y ?? 0) + 350 * view.zoom + view.y,
	);
	await expect.poll(() => read(page, (s) => s.isInPixels)).toBe(true);
	await switchTo(page, "Vector");
	await expect.poll(() => read(page, (s) => s.isInPixels)).toBe(false);
	await expect(page.getByRole("button", { name: "Edit pixels" })).toBeVisible();
});

test("a picture draws for everyone, and exports as sharp as it is", async ({ page, browser }) => {
	await openPixels(page);
	await page.keyboard.press("r");
	await drag(page, [
		[200, 200],
		[600, 500],
	]);
	const doc = await read(page, (s) => s.doc);
	const other = await browser.newPage();
	await openEditor(other);
	await act(other, (s, given) => s.openDoc(given), doc);
	const colors = await other.evaluate(async (given) => {
		const { exportDoc } = await import("/src/render/exports/index.ts" as string);
		const blob: Blob = await exportDoc(given, { format: "png", scale: 1, time: 0 });
		const picture = await createImageBitmap(blob);
		const canvas = new OffscreenCanvas(picture.width, picture.height);
		const context = canvas.getContext("2d");
		context?.drawImage(picture, 0, 0);
		const { data } = context?.getImageData(0, 0, picture.width, picture.height) ?? { data: [] };
		const found = new Set<string>();

		for (let i = 0; i < data.length; i += 4) {
			found.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
		}

		return found.size;
	}, doc);
	// The background and the one color painted: nothing in between.
	expect(colors).toBe(2);
	await other.close();
});

test("Shift draws straight, and Alt with the right button sizes the brush", async ({ page }) => {
	await openPixels(page);
	await page.keyboard.down("Shift");
	await drag(page, [
		[202, 202],
		[500, 260],
		[900, 230],
	]);
	await page.keyboard.up("Shift");
	const box = await page.locator("canvas").first().boundingBox();
	const view = await read(page, (s) => s.view);
	const at = (x: number, y: number) =>
		[(box?.x ?? 0) + x * view.zoom + view.x, (box?.y ?? 0) + y * view.zoom + view.y] as const;
	// Level from where it was pressed: the color is there, and nowhere the pointer went under it.
	const colorAt = async (x: number, y: number) => {
		const [left, top] = at(x, y);
		const clip = { x: Math.round(left), y: Math.round(top), width: 1, height: 1 };

		return (await page.screenshot({ clip })).toString("base64");
	};
	const empty = await colorAt(1000, 600);
	await expect.poll(() => colorAt(700, 202)).not.toBe(empty);
	expect(await colorAt(500, 260)).toBe(empty);

	await page.mouse.move(...at(600, 400));
	await page.keyboard.down("Alt");
	await page.mouse.down({ button: "right" });
	await page.mouse.move(at(600, 400)[0] + 40, at(600, 400)[1] - 60, { steps: 4 });
	await page.mouse.up({ button: "right" });
	await page.keyboard.up("Alt");
	await expect(page.getByRole("menu")).toHaveCount(0);
	await expect(page.getByLabel("Size", { exact: true })).not.toHaveValue("1");
	await expect(page.getByLabel("Hardness", { exact: true })).not.toHaveValue("100");
	expect(await read(page, (s) => s.past.length)).toBe(1);
});

test("a block is placed from the browser, then picked, moved and changed", async ({ page }) => {
	await openPixels(page);
	const browser = page.getByRole("complementary", { name: "Browser" });
	await browser.getByLabel("Search blocks").fill("Autumn oak");
	await browser.getByRole("button", { name: "Autumn oak", exact: true }).click();
	const blocks = () =>
		read(page, (s) =>
			s.doc.shapes.flatMap(
				({ pixels }) =>
					pixels?.layers.flatMap((layer) =>
						layer.kind === "blocks" ? (layer.blocks as TPlacedBlock[]) : [],
					) ?? [],
			),
		);
	await drag(page, [
		[400, 500],
		[402, 500],
	]);
	const [placed] = await blocks();
	expect([placed.block, placed.version]).toEqual(["oak", "autumn"]);
	expect([placed.x, placed.y]).toEqual([100, 125]);

	// Escape hands over to Select, which takes hold of the block and not the whole picture.
	await page.keyboard.press("Escape");
	await drag(page, [
		[400, 490],
		[600, 490],
	]);
	expect((await blocks())[0].x).toBe(150);
	await page.keyboard.press("ArrowRight");
	await page.getByRole("switch", { name: "Flipped" }).click();
	expect((await blocks())[0]).toMatchObject({ x: 151, isFlipped: true });

	// Painted, it's pixels like any others.
	await page.getByRole("button", { name: "Turn into pixels" }).click();
	expect(await blocks()).toEqual([]);
	await page.keyboard.press("Control+z");
	expect(await blocks()).toHaveLength(1);
});

test("a block is picked by its row, moved with Auto-select off, and painted over", async ({
	page,
}) => {
	await openPixels(page);
	const browser = page.getByRole("complementary", { name: "Browser" });
	const layers = page.getByRole("region", { name: "Layers" });

	for (const [name, x] of [
		["Autumn oak", 300],
		["Well", 900],
	] as const) {
		await browser.getByLabel("Search blocks").fill(name);
		await browser.getByRole("button", { name, exact: true }).click();
		await drag(page, [
			[x, 500],
			[x + 2, 500],
		]);
	}

	const picture = () => read(page, (s) => s.doc.shapes[0].pixels);
	const places = async () =>
		(await picture())?.layers.flatMap((layer) =>
			layer.kind === "blocks" ? (layer.blocks as TPlacedBlock[]).map(({ x }) => x) : [],
		);
	expect(await places()).toEqual([75, 225]);
	await layers.getByLabel("Search layers").fill("oak");
	await expect(layers.getByRole("button", { name: "Well" })).toHaveCount(0);
	await layers.getByRole("button", { name: "Autumn oak" }).click();

	// Pressed on the well, and it's the oak that moves.
	await page.getByRole("switch", { name: "Auto-select" }).click();
	await drag(page, [
		[900, 490],
		[940, 490],
	]);
	expect(await places()).toEqual([85, 225]);

	// What works on what's there paints on the block itself, and says so where there's nothing.
	await browser.getByLabel("Search blocks").fill("Recolor");
	await browser.getByRole("button", { name: "Recolor", exact: true }).click();
	await drag(page, [
		[60, 60],
		[80, 60],
	]);
	await expect(page.getByText("Nothing there for Recolor to work on")).toBeVisible();
	expect((await picture())?.layers).toHaveLength(1);
	await drag(page, [
		[890, 490],
		[910, 490],
	]);
	expect((await picture())?.layers.map(({ kind }) => kind)).toEqual(["blocks"]);
	const paints = async () =>
		(await picture())?.layers.flatMap((layer) =>
			layer.kind === "blocks" ? (layer.blocks as TPlacedBlock[]).map((one) => one.paints) : [],
		);
	const [oak, well] = (await paints()) ?? [];
	expect([oak, well?.length]).toEqual([undefined, 1]);

	// It goes where the block goes, and comes off again.
	await layers.getByLabel("Search layers").fill("well");
	await layers.getByRole("button", { name: "Well" }).click();
	await page.keyboard.press("ArrowRight");
	expect(await places()).toEqual([85, 226]);
	expect((await paints())?.[1]).toEqual(well);
	await page.getByRole("button", { name: "Remove paint" }).click();
	expect(await paints()).toEqual([undefined, undefined]);
});

test("a block in hand changes size where it's shown, and paint over a 3D one says where it goes", async ({
	page,
}) => {
	await openPixels(page);
	const browser = page.getByRole("complementary", { name: "Browser" });
	await browser.getByLabel("Search blocks").fill("Outcrop");
	await browser.getByRole("button", { name: /^Outcrop/ }).click();
	const canvas = await page.locator("canvas").first().boundingBox();
	const [x, y] = [
		(canvas?.x ?? 0) + (canvas?.width ?? 0) / 2,
		(canvas?.y ?? 0) + (canvas?.height ?? 0) / 2,
	];
	await page.mouse.move(x, y, { steps: 3 });
	/** The size of the block that's shown but not put down yet. */
	const shownSize = () =>
		read(page, (s) => {
			const doc = s.preview?.apply(s.doc);
			const layers = doc?.shapes.at(-1)?.pixels?.layers ?? [];

			return layers.flatMap((layer) =>
				layer.kind === "blocks" ? (layer.blocks as TPlacedBlock[]).map(({ size }) => size) : [],
			);
		});
	await expect.poll(async () => (await shownSize()).length).toBe(1);
	const [before] = await shownSize();
	await page.keyboard.press("[");
	expect((await shownSize())[0]).toBeLessThan(before);

	await page.mouse.down();
	await page.mouse.up();
	await browser.getByLabel("Search blocks").fill("Pencil");
	await browser.getByRole("button", { name: "Pencil", exact: true }).first().click();
	// It's drawn by a worker, and until it is there's nothing to paint over.
	await expect(async () => {
		await page.mouse.move(x, y - 30);
		await page.mouse.down();
		await page.mouse.move(x + 20, y - 30, { steps: 3 });
		await page.mouse.up();
		await expect(page.getByText("Painting over a 3D block")).toBeVisible({ timeout: 1000 });
	}).toPass();
});

test("a brush has settings of its own, which can be put back", async ({ page }) => {
	await openPixels(page);
	const browser = page.getByRole("complementary", { name: "Browser" });
	await browser.getByLabel("Search blocks").fill("Grass");
	await browser.getByRole("button", { name: "Grass", exact: true }).first().click();
	const height = page.getByRole("textbox", { name: "Height", exact: true });
	const reset = page.getByRole("button", { name: "Reset Grass's settings" });
	await expect(height).toHaveValue("100");
	await expect(reset).toBeDisabled();
	await height.fill("250");
	await height.press("Enter");
	await expect(reset).toBeEnabled();
	await reset.click();
	await expect(height).toHaveValue("100");
});

test("a block of any version shows its settings", async ({ page }) => {
	const errors: string[] = [];
	page.on("pageerror", ({ message }) => errors.push(message));
	await openPixels(page);
	const browser = page.getByRole("complementary", { name: "Browser" });
	await browser.getByLabel("Search blocks").fill("Thatched cottage");
	await browser.getByRole("button", { name: "Thatched cottage", exact: true }).click();
	await openTab(page, "Look");
	await expect(page.getByText("Wall color")).toBeVisible();
	expect(errors).toEqual([]);
});

test("strokes that come to nothing leave one message, the last one's", async ({ page }) => {
	await openPixels(page);
	const browser = page.getByRole("complementary", { name: "Browser" });
	const canvas = await page.locator("canvas").first().boundingBox();
	const [x, y] = [(canvas?.x ?? 0) + 400, (canvas?.y ?? 0) + 300];

	for (const name of ["Ivy", "Ivy", "Snow"]) {
		await browser.getByLabel("Search blocks").fill(name);
		await browser.getByRole("button", { name, exact: true }).first().click();
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 40, y, { steps: 3 });
		await page.mouse.up();
		await expect(page.getByText(new RegExp(`there for ${name}`, "i"))).toBeVisible();
	}

	await expect(page.getByRole("button", { name: "Dismiss", includeHidden: true })).toHaveCount(1);
});

test("a texture shows as picked only with a brush that paints with it", async ({ page }) => {
	await openPixels(page);
	const browser = page.getByRole("complementary", { name: "Browser" });
	await browser.getByLabel("Search blocks").fill("ivy");
	const texture = browser.getByRole("button", { name: "Ivy on brick", exact: true });
	const brush = browser.getByRole("button", { name: "Ivy", exact: true }).first();
	await texture.click();
	await expect(texture).toHaveAttribute("aria-pressed", "true");
	await brush.click();
	await expect(brush).toHaveAttribute("aria-pressed", "true");
	await expect(texture).toHaveAttribute("aria-pressed", "false");
	// Picked with one that takes none, it's painted with by the pencil.
	await texture.click();
	await expect(texture).toHaveAttribute("aria-pressed", "true");
	await expect(brush).toHaveAttribute("aria-pressed", "false");
});

test("a building turns up in the picture once it's made", async ({ page }) => {
	await openPixels(page);
	const browser = page.getByRole("complementary", { name: "Browser" });
	await browser.getByLabel("Search blocks").fill("Chapel");
	await browser.getByRole("button", { name: "Chapel, 3D" }).click();
	await drag(page, [
		[640, 600],
		[642, 600],
	]);
	/** How many pixels of the picture have something on them. */
	const filled = () =>
		page.evaluate(async () => {
			const { pictureOf } = await import("/src/doc/pixels/draw.ts" as string);
			const pixels = globalThis.__editorStore.getState().doc.shapes[0]?.pixels;

			return pixels ? pictureOf(pixels).at.filter((place: number) => place < 0xffff).length : 0;
		});
	await expect.poll(filled).toBeGreaterThan(5000);
});

test("selected pixels move over the rest, are copied, and undo takes them back", async ({
	page,
}) => {
	await openPixels(page);
	await page.keyboard.press("r");
	await drag(page, [
		[200, 200],
		[300, 300],
	]);
	await drag(page, [
		[600, 200],
		[700, 300],
	]);
	const drawn = await read(page, (s) => s.doc.shapes[0].pixels);
	await page.keyboard.press("m");
	await drag(page, [
		[180, 180],
		[320, 320],
	]);
	// Over the other square and on: what it passed over is still there.
	await drag(page, [
		[250, 250],
		[650, 250],
	]);
	await drag(page, [
		[650, 250],
		[950, 250],
	]);
	expect(await read(page, (s) => s.past.length)).toBe(4);
	await page.keyboard.press("Control+c");
	await page.keyboard.press("Control+v");
	// What the system's clipboard holds is asked first, so the paste comes a moment after the key.
	await page.evaluate(() => new Promise((done) => setTimeout(done, 50)));
	await page.keyboard.press("ArrowDown");
	await page.keyboard.press("Delete");
	await page.keyboard.press("Control+z");

	for (let i = 0; i < 3; i++) {
		await page.keyboard.press("Control+z");
	}

	expect(await read(page, (s) => s.doc.shapes[0].pixels)).toEqual(drawn);
	await page.keyboard.press("Escape");
	expect(await read(page, (s) => s.isInPixels)).toBe(true);
	await page.keyboard.press("Escape");
	expect(await read(page, (s) => s.isInPixels)).toBe(false);
});

test("frames are added and drawn on one by one, play, and export one after another", async ({
	page,
}) => {
	await openPixels(page);
	await page.keyboard.press("r");
	await drag(page, [
		[100, 200],
		[300, 400],
	]);
	await page.keyboard.press("Alt+b");
	await drag(page, [
		[700, 200],
		[900, 400],
	]);
	const strip = page.getByRole("region", { name: "Frames" });
	await expect(strip.getByText("Frame 2 of 2")).toBeVisible();
	const made = await read(page, (s) => ({ doc: s.doc, time: s.time }));
	// Two frames of an eighth of a second are the whole loop.
	expect([made.doc.animation.duration, made.time]).toEqual([0.25, 0.125]);
	await page.keyboard.press(",");
	await expect(strip.getByText("Frame 1 of 2")).toBeVisible();
	const seen = await page.evaluate(async (given) => {
		const { exportDoc } = await import("/src/render/exports/index.ts" as string);
		const at = async (doc: unknown, time: number) => {
			const blob: Blob = await exportDoc(doc, { format: "png", scale: 1, time });
			const canvas = new OffscreenCanvas(1280, 720);
			const context = canvas.getContext("2d");
			context?.drawImage(await createImageBitmap(blob), 0, 0);
			const green = (x: number) => context?.getImageData(x, 300, 1, 1).data[1] ?? 0;

			return [green(200) > 90, green(800) > 90];
		};

		return [await at(given, 0), await at(given, 0.13)];
	}, made.doc);
	expect(seen).toEqual([
		[true, false],
		[false, true],
	]);
	await strip.getByRole("button", { name: "Delete frame" }).click();
	await expect(strip).toHaveCount(0);
});

test("a pen pressed harder draws wider", async ({ page }) => {
	await openPixels(page);

	for (let i = 0; i < 9; i++) {
		await page.keyboard.press("]");
	}

	const box = await page.locator("canvas").first().boundingBox();
	const view = await read(page, (s) => s.view);
	const client = await page.context().newCDPSession(page);
	const send = (type: string, x: number, force: number) =>
		client.send("Input.dispatchMouseEvent", {
			type: type as "mouseMoved",
			x: (box?.x ?? 0) + x * view.zoom + view.x,
			y: (box?.y ?? 0) + 300 * view.zoom + view.y,
			button: "left",
			buttons: type === "mouseReleased" ? 0 : 1,
			clickCount: 1,
			pointerType: "pen",
			force,
		});
	await send("mousePressed", 200, 0.05);

	for (let i = 1; i <= 20; i++) {
		await send("mouseMoved", 200 + i * 40, i / 20);
	}

	await send("mouseReleased", 1000, 0);
	const pixels = await read(page, (s) => s.doc.shapes[0].pixels);
	const tallAt = (x: number) =>
		page.evaluate(
			async ({ doc, x }) => {
				const { pictureOf } = await import("/src/doc/pixels/draw.ts" as string);
				const { at, width, height } = pictureOf(doc);

				return Array.from({ length: height }, (_, y) => at[y * width + x]).filter(
					(value) => value !== 0xffff,
				).length;
			},
			{ doc: pixels, x },
		);
	const [light, hard] = [await tallAt(55), await tallAt(240)];
	expect(light).toBeLessThan(4);
	expect(hard).toBeGreaterThan(7);
	await expect(page.getByRole("button", { name: "Pen pressure" })).toBeVisible();
});

test("a drawing is turned into pixels, moving where it moves, and stays under it", async ({
	page,
}) => {
	await openPixels(page);
	await act(page, async (s) => {
		const { STARTERS } = await import("/src/doc/starters/index.ts" as string);
		s.openDoc(STARTERS.find(({ id }: { id: string }) => id === "lit-gem").create());
	});
	const before = await read(page, (s) => s.doc.shapes.length);
	await page.getByRole("menuitem", { name: "Object" }).click();
	await page.getByRole("menuitem", { name: "Turn into pixels…" }).click();
	const dialog = page.getByRole("dialog", { name: "Turn into pixels" });
	const size = dialog.getByRole("textbox", { name: "Pixel size" });
	await size.fill("16");
	await size.press("Enter");
	await dialog.getByRole("button", { name: "Turn into pixels" }).click();
	await expect(dialog).toHaveCount(0, { timeout: 30_000 });
	const made = await read(page, (s) => ({
		shapes: s.doc.shapes.length,
		shown: s.doc.shapes.filter((shape) => !shape.isHidden).map((shape) => !!shape.pixels),
		frames: s.doc.shapes.find((shape) => shape.pixels)?.pixels?.frames.length ?? 0,
	}));
	expect(made.shapes).toBe(before + 1);
	expect(made.shown).toEqual([true]);
	expect(made.frames).toBeGreaterThan(8);
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(before);
});

test("a small picture is started, its pixels are named, and its frames play while it's drawn on", async ({
	page,
}) => {
	await openPixels(page);
	await page.getByRole("combobox", { name: "Picture size" }).click();
	await page.getByRole("option", { name: "32 × 32 pixels" }).click();
	const middle = await read(page, (s) => ({
		x: s.view.x + (s.doc.width / 2 + 2) * s.view.zoom,
		y: s.view.y + (s.doc.height / 2 + 2) * s.view.zoom,
	}));
	const canvas = await page.locator("canvas").first().boundingBox();
	await page.mouse.click((canvas?.x ?? 0) + middle.x, (canvas?.y ?? 0) + middle.y);
	const sizes = await read(page, (s) => [
		s.doc.shapes[0].pixels?.width,
		s.doc.width === s.doc.height,
	]);
	expect(sizes).toEqual([32, true]);
	await expect(page.getByText("16, 16", { exact: true }).last()).toBeVisible();
	await expect(page.getByText("Leaf 5", { exact: true }).last()).toBeVisible();

	await page.getByRole("button", { name: "Add frame" }).first().click();
	const time = await read(page, (s) => s.time);
	await page.getByRole("button", { name: "Play preview" }).click();
	await expect(page.getByRole("button", { name: "Pause preview" })).toBeVisible();
	expect(await read(page, (s) => [s.time, s.isPlaying])).toEqual([time, false]);
});

test("text goes where it's clicked, and exports with a px for each pixel", async ({ page }) => {
	await openPixels(page);
	await page.getByRole("combobox", { name: "Picture size" }).click();
	await page.getByRole("option", { name: "64 × 64 pixels" }).click();
	await expect(page.getByRole("listbox")).toHaveCount(0);
	await page.keyboard.press("t");
	await page.getByRole("textbox", { name: "Text to put down" }).fill("Åre");
	await page.mouse.click(700, 330);
	const { made, wanted, size } = await page.evaluate(async () => {
		const load = (path: string) => import(/* @vite-ignore */ path);
		const { doc } = globalThis.__editorStore.getState();
		const { renderToCanvas } = await load("/src/render/canvas/drawCanvas.ts");
		const { buildDisplayList } = await load("/src/doc/display/buildDisplayList.ts");
		const { pictureOf } = await load("/src/doc/pixels/draw.ts");
		const { pixelSizeIn } = await load("/src/doc/pixels/shape.ts");
		const { pixels } = doc.shapes[0];

		if (!pixels) {
			throw new Error("No picture");
		}

		const canvas = renderToCanvas(buildDisplayList(doc, 0), 1 / pixelSizeIn(doc));
		const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
		const { at } = pictureOf(pixels, pixels.frames[0].id);
		const inked = (i: number) => data[i * 4 + 1] > 100;

		return {
			size: [canvas.width, canvas.height],
			made: Array.from(at as Uint16Array, (_, i) => i).filter(inked),
			wanted: Array.from(at as Uint16Array, (one, i) => (one === 0xffff ? -1 : i)).filter(
				(i) => i >= 0,
			),
		};
	});
	expect(size).toEqual([64, 64]);
	expect(wanted.length).toBeGreaterThan(20);
	expect(made).toEqual(wanted);
});

test("a picture is cropped to what's drawn, and the artboard and undo go with it", async ({
	page,
}) => {
	await openPixels(page);
	await page.getByRole("combobox", { name: "Picture size" }).click();
	await page.getByRole("option", { name: "32 × 32 pixels" }).click();
	await expect(page.getByRole("menu")).toHaveCount(0);
	await page.mouse.click(700, 330);
	const sizes = () => read(page, ({ doc }) => [doc.width, doc.height, doc.shapes[0].pixels?.width]);
	const before = await sizes();
	await openTab(page, "Size");
	await page.getByRole("button", { name: "Resize…" }).click();
	const dialog = page.getByRole("dialog", { name: "Picture size" });
	await dialog.getByRole("button", { name: "What's drawn" }).click();
	await dialog.getByRole("button", { name: "Resize", exact: true }).click();
	expect(await sizes()).toEqual([20, 20, 1]);
	await page.keyboard.press("Control+z");
	expect(await sizes()).toEqual(before);
});

test("a lamp is put in the picture, dragged and taken away, each as one step", async ({ page }) => {
	await openPixels(page);
	await page.mouse.move(640, 300);
	await page.mouse.down();
	await page.mouse.move(700, 330, { steps: 3 });
	await page.mouse.up();
	const lamps = () =>
		read(page, ({ doc }) =>
			doc.shapes[0].pixels?.lights.filter(({ kind }) => kind === "lamp").map(({ x, y }) => [x, y]),
		);
	await page.keyboard.press("y");
	await page.mouse.click(720, 340);
	const [first] = (await lamps()) ?? [];
	expect(first).toBeDefined();
	await page.mouse.move(720, 340);
	await page.mouse.down();
	await page.mouse.move(760, 380, { steps: 4 });
	await page.mouse.up();
	const [moved] = (await lamps()) ?? [];
	expect(moved[0]).toBeGreaterThan(first[0]);
	expect(moved[1]).toBeGreaterThan(first[1]);
	await page.keyboard.press("Control+z");
	expect(await lamps()).toEqual([first]);
	await page.keyboard.press("Delete");
	expect(await lamps()).toEqual([]);
});

test("a brush made of what's selected draws a row of it, and is there after a reload", async ({
	page,
}) => {
	await openPixels(page);
	await page.keyboard.press("b");
	await drag(page, [
		[200, 200],
		[212, 212],
	]);
	await page.keyboard.press("m");
	await drag(page, [
		[190, 190],
		[224, 224],
	]);
	await page.getByRole("button", { name: "Make a brush" }).first().click();
	await page.getByRole("button", { name: "Brushes", exact: true }).click();
	await expect(page.getByRole("button", { name: "Brush 1", exact: true })).toBeVisible();
	await page.keyboard.press("Escape");
	const painted = () =>
		read(page, ({ doc }) => {
			const [layer] = doc.shapes[0].pixels?.layers ?? [];

			return JSON.stringify(layer).length;
		});
	const before = await painted();
	await page.keyboard.press("Escape");
	await drag(page, [
		[300, 300],
		[420, 300],
	]);
	expect(await painted()).toBeGreaterThan(before);
	await expect(page.getByText("Autosaved")).toBeVisible();
	await page.waitForTimeout(800);
	await page.reload();
	// A document of pixels alone opens on the pixel tools.
	await page.getByRole("button", { name: "Brushes", exact: true }).click();
	await expect(page.getByRole("button", { name: "Brush 1", exact: true })).toBeVisible();
});

test("the interface is dressed in pixels in Pixels alone, unless that's turned off", async ({
	page,
}) => {
	const look = () => page.evaluate(() => document.documentElement.dataset.look ?? "usual");
	await openPixels(page);
	await expect.poll(look).toBe("pixels");
	await switchTo(page, "Vector");
	await expect.poll(look).toBe("usual");
	await switchTo(page, "Pixels");
	await expect.poll(look).toBe("pixels");
	await page.getByRole("menuitem", { name: "View" }).click();
	await page.getByRole("menuitemcheckbox", { name: "Pixel look in Pixels" }).click();
	await expect.poll(look).toBe("usual");
	expect(await read(page, (s) => s.isInPixels)).toBe(true);
});

test("a layer is clipped, locked, copied, renamed and merged, and looks the same after", async ({
	page,
}) => {
	await openPixels(page);
	await page.keyboard.press("r");
	await drag(page, [
		[300, 200],
		[700, 500],
	]);
	// The row says that's where paint goes, and its settings are a tab beside the brush's.
	await expect(page.locator("[data-layer-row]").getByText("Drawing here")).toBeVisible();
	await openTab(page, "Layer");
	const layers = () =>
		read(page, (s) => (s.doc.shapes[0].pixels?.layers ?? []).map(({ name }) => name));
	const painted = () =>
		read(page, (s) => JSON.stringify((s.doc.shapes[0].pixels?.layers ?? []).at(-1)));

	// Shading on a layer over it, wider than the shape, shows on the shape alone.
	await page.getByRole("button", { name: "Add layer" }).click();
	await page.getByRole("switch", { name: "Clip to below" }).click();
	await drag(page, [
		[100, 350],
		[900, 450],
	]);
	expect(await read(page, (s) => s.doc.shapes[0].pixels?.layers[1].clipsToBelow)).toBe(true);
	await page.getByRole("button", { name: "Merge down" }).click();
	expect(await layers()).toEqual(["Layer 1"]);
	await page.keyboard.press("Control+z");
	expect(await layers()).toEqual(["Layer 1", "Layer 2"]);

	// Nothing's painted on an empty layer whose empty pixels are locked.
	await page.getByRole("button", { name: "Add layer" }).click();
	await page.getByRole("switch", { name: "Lock empty" }).click();
	const before = await painted();
	await drag(page, [
		[300, 200],
		[700, 500],
	]);
	expect(await painted()).toBe(before);

	await page.getByRole("button", { name: "Layer 3 painted", exact: true }).dblclick();
	await page.getByRole("textbox", { name: "Name of Layer 3" }).fill("Sky");
	await page.keyboard.press("Enter");
	await page.getByRole("button", { name: "Duplicate layer" }).click();
	expect(await layers()).toEqual(["Layer 1", "Sky", "Sky copy", "Layer 2"]);
	await page.getByRole("button", { name: "Lock Sky copy" }).click();
	await expect(page.getByRole("button", { name: "Delete layer" })).toBeDisabled();
});

test("land is painted, added to and carved, each as one step", async ({ page }) => {
	await openPixels(page);
	await page.getByRole("button", { name: /^Land/ }).first().click();
	const lands = () =>
		read(page, (s) =>
			(s.doc.shapes[0]?.pixels?.layers ?? []).flatMap((layer) =>
				((layer.blocks ?? []) as TPlacedBlock[]).map(({ block, sets }) => [block, sets.area]),
			),
		);
	// What it paints comes with the blocks, which are fetched as the tool is first used.
	await expect(async () => {
		await drag(page, [
			[300, 400],
			[700, 400],
		]);
		expect(await lands()).toHaveLength(1);
	}).toPass();
	const [first] = await lands();
	expect(first[0]).toBe("crag");
	await drag(page, [
		[700, 400],
		[800, 300],
	]);
	const [more, ...others] = await lands();
	expect(others).toEqual([]);
	expect(more[1]).not.toBe(first[1]);
	await page.keyboard.down("Alt");
	await drag(page, [
		[500, 480],
		[500, 420],
	]);
	await page.keyboard.up("Alt");
	expect((await lands())[0][1]).not.toBe(more[1]);
	await page.keyboard.press("Control+z");
	expect(await lands()).toEqual([more]);
	// Its colors are picked in the panel, from squares that open under one.
	const grass = () =>
		read(page, (s) =>
			(s.doc.shapes[0]?.pixels?.layers ?? []).flatMap((layer) =>
				((layer.blocks ?? []) as TPlacedBlock[]).map(({ sets }) => sets.grass),
			),
		);
	await openTab(page, "Look");
	await page.getByRole("button", { name: /^Grass: / }).click();
	await page.getByRole("button", { name: "bloom", exact: true }).click();
	expect(await grass()).toEqual(["bloom"]);
	// Escape closes them, and lets go of nothing behind them.
	await page.keyboard.press("Escape");
	await page.keyboard.press("Control+z");
	expect(await lands()).toEqual([more]);
	// Let go of, the next stroke is a piece of its own.
	await page.keyboard.press("Escape");
	await page.getByRole("button", { name: "What to paint" }).click();
	await page.getByRole("menuitemradio", { name: "Clouds" }).click();
	await drag(page, [
		[300, 120],
		[600, 120],
	]);
	expect((await lands()).map(([block]) => block)).toEqual(["crag", "cloud-bank"]);
});

test("a building too large for the picture is placed as large as fits, and steps behind another", async ({
	page,
}) => {
	await openPixels(page);
	const blocks = () =>
		read(page, (s) =>
			(s.doc.shapes[0]?.pixels?.layers ?? []).flatMap((layer) =>
				((layer.blocks ?? []) as TPlacedBlock[]).map(({ block, size }) => ({ block, size })),
			),
		);
	const place = async (name: string) => {
		const browser = page.getByRole("complementary", { name: "Browser" });
		await browser.getByLabel("Search blocks").fill(name);
		await browser.getByRole("button", { name: new RegExp(`^${name}(, 3D)?$`) }).click();
	};
	const putAt = (x: number, y: number) =>
		drag(page, [
			[x, y],
			[x + 2, y],
		]);
	await place("Fairy-tale castle");
	await expect(page.getByRole("slider", { name: "Size" })).not.toHaveValue("100", {
		timeout: 20_000,
	});
	await putAt(640, 600);
	await place("Barrel");
	await putAt(640, 560);
	const [castle, barrel] = await blocks();
	expect(castle.size).toBeLessThan(0.8);
	expect(barrel.size).toBe(1);

	// Until the castle is built there's nothing to see of it, and nothing to go behind.
	await expect
		.poll(() =>
			page.evaluate(async () => {
				const { blockAt } = await import("/src/doc/pixels/layers/blocks.ts" as string);
				const [layer] = globalThis.__editorStore.getState().doc.shapes[0]?.pixels?.layers ?? [];

				return ((layer?.blocks ?? []) as TPlacedBlock[]).every(
					(placed) => blockAt(placed) !== null,
				);
			}),
		)
		.toBe(true);

	// Behind the castle it's covering, picked from the front.
	await page.keyboard.press("Escape");
	await putAt(640, 552);
	await page.keyboard.press("Control+BracketLeft");
	expect((await blocks()).map(({ block }) => block)).toEqual(["barrel", "fairy-castle"]);

	// Another look is built elsewhere, and the last one stands there meanwhile.
	const isShown = await page.evaluate(async () => {
		const { blockAt, areDrawable } = await import("/src/doc/pixels/layers/blocks.ts" as string);
		const layers = globalThis.__editorStore.getState().doc.shapes[0]?.pixels?.layers ?? [];
		const castle = layers
			.flatMap((layer) => (layer.blocks ?? []) as TPlacedBlock[])
			.find(({ block }) => block === "fairy-castle");
		const other = { ...castle, seed: 987 };

		return [areDrawable([other]), blockAt(other) !== null];
	});
	expect(isShown).toEqual([false, true]);

	// It has sides to be seen from, one after another.
	await page.keyboard.press("Escape");
	await putAt(640, 480);
	await page.getByRole("button", { name: "Rotate", exact: true }).click();
	const views = await read(page, (s) =>
		(s.doc.shapes[0]?.pixels?.layers ?? []).flatMap((layer) =>
			((layer.blocks ?? []) as TPlacedBlock[]).map(({ sets }) => sets.turn),
		),
	);
	expect(views).toEqual([undefined, 90]);
});

test("a block moved in a later frame goes there from that frame on, with the steps between filled in", async ({
	page,
}) => {
	await openPixels(page);
	const browser = page.getByRole("complementary", { name: "Browser" });
	await browser.getByLabel("Search blocks").fill("Castle");
	await browser.getByRole("button", { name: "Castle", exact: true }).last().click();
	const canvas = await page.locator("canvas").first().boundingBox();
	const [x, y] = [
		(canvas?.x ?? 0) + (canvas?.width ?? 0) * 0.35,
		(canvas?.y ?? 0) + (canvas?.height ?? 0) * 0.7,
	];
	const across = () =>
		read(page, ({ doc }) =>
			doc.shapes.flatMap(({ pixels }) =>
				(pixels?.layers ?? []).flatMap((layer) =>
					"blocks" in layer
						? (layer.blocks as { x: number; inFrames?: { x: number }[] }[]).map((block) => [
								block.x,
								...(block.inFrames ?? []).map((pose) => pose.x),
							])
						: [],
				),
			),
		);
	await expect(async () => {
		await page.mouse.move(x, y);
		await page.mouse.click(x, y);
		expect(await across()).toHaveLength(1);
	}).toPass();
	await page.keyboard.press("v");
	await page.mouse.click(x, y - 25);
	const add = page.getByRole("button", { name: "Add frame", exact: true }).last();

	for (let i = 0; i < 4; i++) {
		await add.click();
	}

	const [[from]] = await across();
	await page.mouse.move(x, y - 25);
	await page.mouse.down();
	await page.mouse.move(x + 200, y - 25, { steps: 5 });
	await page.mouse.up();
	const [[first, last, ...none]] = await across();
	expect(first).toBe(from);
	expect(last).toBeGreaterThan(from);
	expect(none).toEqual([]);
	await page.getByRole("button", { name: "Fill in between" }).click();
	const [steps] = await across();
	expect(steps).toHaveLength(5);
	expect(steps).toEqual([...steps].sort((a, b) => a - b));
	expect(new Set(steps).size).toBe(5);
	await page.getByRole("button", { name: "Same in all" }).click();
	expect(await across()).toEqual([[last]]);
});

test("ivy marks the edges it hangs from while it's in hand, until that's switched off", async ({
	page,
}) => {
	await openPixels(page);
	const canvas = page.locator("canvas").first();
	await page.getByRole("button", { name: "Pencil", exact: true }).first().click();
	const { x, y } = (await canvas.boundingBox()) ?? { x: 0, y: 0 };
	await page.keyboard.press("b");
	await page.mouse.move(x + 300, y + 300);
	await page.mouse.down();
	await page.mouse.move(x + 500, y + 300, { steps: 6 });
	await page.mouse.up();
	const browser = page.getByRole("complementary", { name: "Browser" });
	await browser.getByLabel("Search blocks").fill("Ivy");
	await browser.getByRole("button", { name: "Ivy", exact: true }).first().click();
	await page.mouse.move(x + 300, y + 500);
	const marked = page.getByRole("switch", { name: "Show edges" });
	const shots: string[] = [];

	for (const _ of [1, 2]) {
		await page.waitForTimeout(300);
		shots.push((await canvas.screenshot()).toString("base64"));
		await page.getByText("Show edges", { exact: true }).click();
		await page.mouse.move(x + 300, y + 500);
	}

	await expect(marked.or(page.getByRole("checkbox", { name: "Show edges" })).first()).toBeVisible();
	expect(shots[0] === shots[1]).toBe(false);
});

test("a turn all the way round brings the frames it needs, and Onion skin goes as it's switched off", async ({
	page,
}) => {
	await openPixels(page);
	const browser = page.getByRole("complementary", { name: "Browser" });
	await browser.getByLabel("Search blocks").fill("Timber house");
	await browser
		.getByRole("button", { name: /^Timber house/ })
		.first()
		.click();
	const canvas = page.locator("canvas").first();
	const { x, y, width, height } = (await canvas.boundingBox()) ?? {
		x: 0,
		y: 0,
		width: 0,
		height: 0,
	};
	const [middle, foot] = [x + width / 2, y + height * 0.7];
	await page.mouse.move(middle, foot);
	await page.waitForTimeout(1500);
	await page.mouse.click(middle, foot);
	await page.keyboard.press("v");
	const turnAll = page.getByRole("button", { name: "Turn all the way", exact: true });
	// There's nothing to pick until the house is built.
	await expect(async () => {
		await page.mouse.click(middle, foot - 30);
		await expect(turnAll).toBeVisible({ timeout: 1000 });
	}).toPass({ timeout: 30000 });
	await turnAll.click();
	const turns = await read(page, ({ doc }) => {
		const pixels = doc.shapes.find((shape) => shape.pixels)?.pixels;
		const layer = pixels?.layers.find(({ kind }) => kind === "blocks") as TBlockLayer | undefined;
		const poses = layer?.blocks[0]?.inFrames ?? [];

		return [pixels?.frames.length, new Set(poses.map(({ sets }) => sets.turn)).size];
	});
	expect(turns).toEqual([24, 23]);

	await page.getByRole("button", { name: "Frame 5", exact: true }).click();
	await page.getByRole("button", { name: "Pencil", exact: true }).click();
	await page.mouse.move(x + 5, y + 5);
	await page.waitForTimeout(1500);
	const shot = async () => (await canvas.screenshot()).toString("base64");
	const withSkin = await shot();
	await page.getByText("Onion skin", { exact: true }).click();
	await expect.poll(async () => (await shot()) !== withSkin).toBe(true);
});

test("a block is resized and turned by its handles, each as one step", async ({ page }) => {
	await openPixels(page);
	const browser = page.getByRole("complementary", { name: "Browser" });
	await browser.getByLabel("Search blocks").fill("Laid table");
	await browser
		.getByRole("button", { name: /^Laid table/ })
		.first()
		.click();
	const { x, y, width, height } = (await page.locator("canvas").first().boundingBox()) ?? {
		x: 0,
		y: 0,
		width: 0,
		height: 0,
	};
	const [middle, foot] = [x + width / 2, y + height * 0.6];
	await page.mouse.move(middle, foot);
	await page.waitForTimeout(500);
	await page.mouse.click(middle, foot);
	await page.keyboard.press("v");
	await page.mouse.click(middle, foot - 15);
	const handles = () =>
		page.evaluate(async () => {
			const { blockGizmoOf } = (await import(
				"/src/editor/pixels/blockGizmo.ts" as string
			)) as typeof import("#/editor/pixels/blockGizmo");
			const state = globalThis.__editorStore.getState();
			const gizmo = blockGizmoOf(state);
			const { zoom, x: left, y: top } = state.view;

			return [gizmo?.turnAt, gizmo?.handles[1].at, gizmo?.center].map((at) => [
				(at?.[0] ?? 0) * zoom + left,
				(at?.[1] ?? 0) * zoom + top,
			]);
		});
	const drag = async (from: number[], to: number[]) => {
		await page.mouse.move(x + from[0], y + from[1]);
		await page.mouse.down();
		await page.mouse.move(x + to[0], y + to[1], { steps: 5 });
		await page.mouse.up();
	};
	const look = () =>
		read(page, ({ doc }) => {
			const layer = doc.shapes[0].pixels?.layers.find(({ kind }) => kind === "blocks");
			const [placed] = (layer as TBlockLayer).blocks;

			return [placed.size, placed.rotation ?? 0];
		});
	const [, corner] = await handles();
	await drag(corner, [corner[0] + 70, corner[1] - 60]);
	const [size] = await look();
	expect(size).toBeGreaterThan(1.5);
	const [turn, , center] = await handles();
	await drag(turn, [center[0] + 80, center[1]]);
	expect(await look()).toEqual([size, 90]);
	await page.keyboard.press("Control+z");
	expect(await look()).toEqual([size, 0]);
	await page.keyboard.press("Control+z");
	expect(await look()).toEqual([1, 0]);
});

test("with every frame picked, a stroke, an erase and a move happen in all of them, each as one step", async ({
	page,
}) => {
	await openPixels(page);
	await drag(page, [
		[200, 200],
		[300, 200],
	]);
	await page.keyboard.press("Alt+n");
	await page.keyboard.press("Alt+n");
	/** How many pixels are painted in each frame, and where the first of them is. */
	const painted = () =>
		page.evaluate(async () => {
			const { pictureOf } = await import("/src/doc/pixels/draw.ts" as string);
			const store = (
				globalThis as unknown as { __editorStore: typeof import("#/editor/store/store").useEditor }
			).__editorStore;
			const pixels = store.getState().doc.shapes[0].pixels;

			return (pixels?.frames ?? []).map(({ id }) => {
				const at = [...pictureOf(pixels, id).at] as number[];

				return [at.filter((one) => one < 0xffff).length, at.findIndex((one) => one < 0xffff)];
			});
		});
	const before = await painted();
	expect(before).toHaveLength(3);
	const steps = await read(page, (s) => s.past.length);

	// In the last frame alone, then in all of them.
	await drag(page, [
		[200, 400],
		[300, 400],
	]);
	const alone = await painted();
	expect(alone.map(([count]) => count > before[0][0])).toEqual([false, false, true]);
	await page.getByRole("switch", { name: "All frames" }).click();
	await expect(page.getByText("3 picked")).toBeVisible();
	await drag(page, [
		[200, 500],
		[300, 500],
	]);
	const all = await painted();
	expect(all.map(([count], i) => count - alone[i][0])).toEqual(
		Array(3).fill(all[0][0] - alone[0][0]),
	);
	expect(all[0][0]).toBeGreaterThan(alone[0][0]);
	expect(await read(page, (s) => s.past.length)).toBe(steps + 2);

	await page.keyboard.press("Control+a");
	await page.keyboard.press("ArrowRight");
	await page.keyboard.press("ArrowRight");
	const moved = await painted();
	expect(moved.map(([count, first]) => [count, first - 2])).toEqual(all);
	await page.keyboard.press("Delete");
	expect((await painted()).map(([count]) => count)).toEqual([0, 0, 0]);

	for (let i = 0; i < 4; i++) {
		await page.keyboard.press("Control+z");
	}

	expect(await painted()).toEqual(alone);

	// A run of two, with Shift.
	await page.getByRole("button", { name: "Frame 1", exact: false }).first().click();
	await page.getByRole("button", { name: "Frame 2" }).click({ modifiers: ["Shift"] });
	await expect(page.getByText("2 picked")).toBeVisible();
	await page.getByRole("button", { name: "Delete picked frames" }).click();
	await expect.poll(async () => (await painted()).length).toBe(1);
});

test("some of the frames are named, stay named as they change, and are exported alone", async ({
	page,
}) => {
	await openPixels(page);
	await drag(page, [
		[200, 200],
		[300, 200],
	]);

	for (let i = 0; i < 3; i++) {
		await page.keyboard.press("Alt+n");
	}

	const clips = () =>
		read(page, (s) => s.doc.shapes[0].pixels?.clips.map((one) => [one.name, one.frameIds.length]));
	await page.getByRole("button", { name: "Frame 3" }).click();
	await page.getByRole("button", { name: "Frame 4" }).click({ modifiers: ["Shift"] });
	await page.getByRole("button", { name: "Animation", exact: true }).click();
	await page.getByRole("menuitem", { name: /New from picked frames/ }).click();
	const name = page.getByRole("textbox", { name: "Name", exact: true });
	await name.fill("Walk");
	await name.press("Enter");
	expect(await clips()).toEqual([["Walk", 2]]);

	// A copy of one of its frames is one of its own.
	await page.getByRole("button", { name: "Frame 3" }).click();
	await page.keyboard.press("Alt+n");
	expect(await clips()).toEqual([["Walk", 3]]);

	await page.getByRole("button", { name: "Export" }).first().click();
	const dialog = page.getByRole("dialog");
	await dialog.getByRole("tab", { name: "Sprite sheet" }).click();
	await dialog.getByRole("combobox", { name: "Animation" }).click();
	await page.getByRole("option", { name: "Walk" }).click();
	await expect(dialog.getByRole("textbox", { name: "From" })).toHaveValue("0.25");
	await expect(dialog.getByText(/^3 frames/).first()).toBeVisible();
});

test("the address follows the switch, so a reload keeps the tools in hand", async ({ page }) => {
	const isIn = async (path: string, isInPixels: boolean) => {
		await expect(page.getByRole("button", { name: "Vector", exact: true }).first()).toBeVisible();
		await expect.poll(() => read(page, (s) => s.isInPixels)).toBe(isInPixels);
		await expect.poll(() => new URL(page.url()).pathname).toBe(path);
	};
	await openPixels(page);
	await drag(page, [
		[200, 200],
		[300, 200],
	]);
	await expect(page.getByText("Autosaved")).toBeVisible();
	await switchTo(page, "Vector");
	await isIn("/editor", false);
	// The drawing is nothing but pixels, which opens among their tools: not on a reload.
	await page.reload();
	await isIn("/editor", false);
	await switchTo(page, "Pixels");
	await isIn("/editor/pixels", true);
	await page.reload();
	await isIn("/editor/pixels", true);
});
