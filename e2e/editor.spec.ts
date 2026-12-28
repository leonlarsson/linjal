import { act, expect, onCanvas, openEditor, read, test } from "./editor";
import { click, startBlank } from "./penHands";

test("tool keys work again after a menu was used", async ({ page }) => {
	await openEditor(page);
	await page.getByRole("menuitem", { name: "Select" }).click();
	await page.getByRole("menuitem", { name: /^Select all(?! surfaces)/ }).click();
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(
		await read(page, (s) => s.doc.shapes.length),
	);
	// While a menu fades out it still holds the keyboard; once it's gone the editor has it back.
	await expect(page.getByRole("menu")).toHaveCount(0);
	await page.keyboard.press("p");
	expect(await read(page, (s) => s.tool)).toBe("pen");
});

test("select all, invert and edit points", async ({ page }) => {
	await openEditor(page);
	const total = await read(page, (s) => s.doc.shapes.length);
	await click(page, [256, 300]);
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(1);
	await page.keyboard.press("Control+i");
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(total - 1);
	await page.keyboard.press("Control+i");
	await page.keyboard.press("Tab");
	expect(await read(page, (s) => s.selection.editingId)).not.toBeNull();
	await page.keyboard.press("Control+a");
	expect(await read(page, (s) => s.selection.pointIds.length)).toBeGreaterThan(3);
	await page.keyboard.press("Tab");
	expect(await read(page, (s) => s.selection.editingId)).toBeNull();
});

test("exports a picture and a loop", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.animation.duration = 0.5;
			doc.animation.framesPerSecond = 8;
		}),
	);

	for (const format of ["PNG", "GIF", "Video", "Animated SVG"]) {
		await page.getByRole("button", { name: "Export" }).first().click();
		await page.getByText(format, { exact: true }).first().click();
		const download = page.waitForEvent("download");
		await page.getByRole("button", { name: `Export ${format}` }).click();
		const file = await download;
		expect(file.suggestedFilename()).toMatch(/^Prism\.(png|gif|svg|mp4|webm)$/);
		await expect(page.getByRole("button", { name: `Export ${format}` })).toHaveCount(0);
	}
});

test("cropping to the artboard leaves out what's off it", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			const shape = JSON.parse(JSON.stringify(doc.shapes[0]));
			const spots = [
				[-4000, -4000],
				[4000, -4000],
				[4000, 4000],
				[-4000, 4000],
			];
			shape.id = "spill";
			shape.points = spots.map(([x, y], i) => ({ id: `p${i}`, x, y, isDot: false }));
			shape.edges = spots.map((_, i) => ({
				id: `e${i}`,
				a: `p${i}`,
				b: `p${(i + 1) % 4}`,
				handleA: null,
				handleB: null,
				color: null,
				width: null,
				isHidden: false,
			}));
			shape.surfaces = {};
			shape.fill = { kind: "solid", color: "#ff0000" };
			shape.effects = [];
			shape.transform = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
			doc.shapes.push(shape);
			doc.animation.tracks = [];
		}),
	);
	const cornerColor = () =>
		page.evaluate(() => {
			const canvas = document.querySelector("canvas");
			const pixel = canvas?.getContext("2d")?.getImageData(6, 6, 1, 1).data;

			return pixel ? [pixel[0], pixel[1], pixel[2]] : null;
		});
	await page.waitForTimeout(200);
	expect(await cornerColor()).toEqual([255, 0, 0]);
	await page.getByRole("button", { name: /Crop to artboard/ }).click();
	await page.waitForTimeout(200);
	expect(await read(page, (s) => s.preferences.cropsToArtboard)).toBe(true);
	expect(await cornerColor()).not.toEqual([255, 0, 0]);
});

test("a link to a template opens it, and a wrong one opens the editor as usual", async ({
	page,
}) => {
	await openEditor(page, "/template/neon-street", true);
	await expect(page.getByRole("button", { name: "Edit a copy" })).toBeVisible();
	expect(new URL(page.url()).pathname).toBe("/template/neon-street");
	expect(await read(page, (s) => s.doc.name)).toBe("Neon Street");
	await page.getByRole("button", { name: "Edit a copy" }).click();
	await expect.poll(() => new URL(page.url()).pathname).toBe("/editor");
	// Kept before its key is taken away, or the autosave puts the key back as the page goes.
	await expect
		.poll(() => page.evaluate(() => Object.keys(localStorage).some((key) => key.endsWith(":open"))))
		.toBe(true);
	await page.evaluate(() => localStorage.clear());
	await openEditor(page, "/template/no-such-thing");
	await expect.poll(() => new URL(page.url()).pathname).toBe("/editor");
	expect(await read(page, (s) => s.doc.name)).toBe("Prism");
});

test("a glow draws the same after a larger one as it does by itself", async ({ page }) => {
	await openEditor(page);
	const most = await page.evaluate(async () => {
		const { buildDisplayList } = await import("/src/doc/display/buildDisplayList.ts" as string);
		const { ellipseShape, newDoc } = await import("/src/doc/makers.ts" as string);
		type TRender = (list: unknown, scale: number) => HTMLCanvasElement;
		const pixelsOf = (render: TRender, radius: number) => {
			const circle = ellipseShape(200.3, 200.3, radius, radius, {
				fill: { kind: "solid", color: "#ffffff" },
				stroke: { enabled: false },
				glow: { enabled: true, radius: 14, color: "#ff0000", strength: 1 },
			});
			const doc = newDoc({ name: "Glow", width: 400, height: 400, shapes: [circle] });
			const canvas = render(buildDisplayList(doc, 0), 1);

			return [...(canvas.getContext("2d")?.getImageData(0, 0, 400, 400).data ?? [])];
		};
		// Each a copy of the module, whose spare canvases nothing else has drawn on.
		const { renderToCanvas: alone } = await import(
			"/src/render/canvas/drawCanvas.ts?alone" as string
		);
		const { renderToCanvas: after } = await import(
			"/src/render/canvas/drawCanvas.ts?after" as string
		);
		// From the smallest up on one, and each after a larger one on the other.
		// Of sizes that divide by how much smaller the blur is made, and sizes that don't.
		const sizes = [40, 40.5, 41, 41.5, 42];
		const wanted = sizes.map((radius) => pixelsOf(alone, radius));

		return sizes.map((radius, at) => {
			pixelsOf(after, 71);

			return pixelsOf(after, radius).reduce(
				(largest, value, i) => Math.max(largest, Math.abs(value - wanted[at][i])),
				0,
			);
		});
	});
	expect(most).toEqual([0, 0, 0, 0, 0]);
});

test("with auto-select off, a drag moves the selection wherever it starts", async ({ page }) => {
	await openEditor(page, "/template/neon-street");
	const idOf = (name: string) =>
		page.evaluate(
			(wanted) =>
				(
					globalThis as unknown as {
						__editorStore: { getState: () => { doc: { shapes: { id: string; name: string }[] } } };
					}
				).__editorStore
					.getState()
					.doc.shapes.find((shape) => shape.name === wanted)?.id ?? "",
			name,
		);
	const fish = await idOf("Fish");
	const xOfFish = () =>
		read(page, (s) => s.doc.shapes.find((shape) => shape.name === "Fish")?.transform.x ?? 0);
	// The dark over the whole picture is locked, so a click goes to what's under it.
	const onFish = await onCanvas(page, [912, 208]);
	const dark = await idOf("Dark at the edges");
	await page.mouse.click(onFish.x, onFish.y);
	const picked = await read(page, (s) => s.selection.shapeIds);
	expect(picked.length).toBeGreaterThan(0);
	expect(picked).not.toContain(dark);

	// Only the fish, as picked in the layers; then a drag that starts on something else.
	await act(
		page,
		(s, id) =>
			s.select({ shapeIds: [id], pointIds: [], edgeIds: [], surfaceKeys: [], editingId: null }),
		fish,
	);
	await page.getByRole("switch", { name: "Auto-select" }).click();
	expect(await read(page, (s) => s.preferences.selectsOnClick)).toBe(false);
	const before = await xOfFish();
	const elsewhere = await onCanvas(page, [200, 200]);
	await page.mouse.move(elsewhere.x, elsewhere.y);
	await page.mouse.down();
	await page.mouse.move(elsewhere.x + 30, elsewhere.y, { steps: 4 });
	await page.mouse.up();
	expect(await read(page, (s) => s.selection.shapeIds)).toEqual([fish]);
	expect(await xOfFish()).toBeGreaterThan(before + 5);

	// Ctrl selects for one press.
	// With auto-select back on, a press selects again.
	// Each press lands apart from the last, so none of them counts as a double click.
	const another = await onCanvas(page, [240, 230]);
	await page.keyboard.down("Control");
	await page.mouse.click(another.x, another.y);
	await page.keyboard.up("Control");
	expect(await read(page, (s) => s.selection.shapeIds)).not.toContain(fish);
	await act(
		page,
		(s, id) =>
			s.select({ shapeIds: [id], pointIds: [], edgeIds: [], surfaceKeys: [], editingId: null }),
		fish,
	);
	await page.getByRole("switch", { name: "Auto-select" }).click();
	await page.mouse.click(elsewhere.x, elsewhere.y);
	expect(await read(page, (s) => s.selection.shapeIds)).not.toContain(fish);
	expect((await read(page, (s) => s.selection.shapeIds)).length).toBeGreaterThan(0);
});

test("zoom to selection brings a layer picked in the list to the middle", async ({ page }) => {
	await openEditor(page, "/template/neon-street");
	// Nothing selected: nothing to go to.
	await expect(page.getByRole("button", { name: "Zoom to selection" })).toBeDisabled();
	await page.keyboard.press("Control+f");
	await page.keyboard.type("grilled");
	await page
		.locator("[data-layer-row]")
		.filter({ hasText: "Fish words" })
		.first()
		.locator("button")
		.first()
		.click();
	const before = await read(page, (s) => s.view.zoom);
	await page.getByRole("button", { name: "Zoom to selection" }).click();
	const after = await read(page, (s) => s.view);
	expect(after.zoom).toBeGreaterThan(before * 2);
	const middle = await read(page, (s) => {
		const shape = s.doc.shapes.find((each) => each.name === "Fish words");
		const xs = shape?.points.map((point) => point.x + (shape?.transform.x ?? 0)) ?? [];
		const ys = shape?.points.map((point) => point.y + (shape?.transform.y ?? 0)) ?? [];

		return [
			((Math.min(...xs) + Math.max(...xs)) / 2) * s.view.zoom + s.view.x - s.viewportSize.width / 2,
			((Math.min(...ys) + Math.max(...ys)) / 2) * s.view.zoom +
				s.view.y -
				s.viewportSize.height / 2,
		];
	});
	expect(Math.abs(middle[0])).toBeLessThan(4);
	expect(Math.abs(middle[1])).toBeLessThan(4);
	await page.keyboard.press("Control+0");
	await page.getByLabel("Search layers").blur();
	await page.keyboard.press("Shift+2");
	expect((await read(page, (s) => s.view.zoom)).toFixed(3)).toBe(after.zoom.toFixed(3));
});

test("a selected shape with nothing filled moves when dragged from inside its box", async ({
	page,
}) => {
	await openEditor(page);
	await startBlank(page);
	// A small circle, stroke only.
	await page
		.getByRole("button", { name: /Ellipse/ })
		.first()
		.click();
	const a = await onCanvas(page, [236, 236]);
	const b = await onCanvas(page, [276, 276]);
	await page.mouse.move(a.x, a.y);
	await page.mouse.down();
	await page.mouse.move(b.x, b.y, { steps: 4 });
	await page.mouse.up();
	await page.keyboard.press("v");
	const placeOf = () =>
		read(page, (s) => [s.doc.shapes[0].transform.x, s.doc.shapes[0].transform.y]);
	const scaleOf = () => read(page, (s) => s.doc.shapes[0].transform.scaleX);
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(1);
	const middle = await onCanvas(page, [256, 256]);
	const there = await onCanvas(page, [356, 306]);
	await page.mouse.move(middle.x, middle.y);
	await page.mouse.down();
	await page.mouse.move(there.x, there.y, { steps: 5 });
	await page.mouse.up();
	expect(await placeOf()).toEqual([100, 50]);
	// From the middle of its right side, where a handle would be on a larger shape.
	const side = await onCanvas(page, [376, 306]);
	const back = await onCanvas(page, [276, 256]);
	await page.mouse.move(side.x, side.y);
	await page.mouse.down();
	await page.mouse.move(back.x, back.y, { steps: 5 });
	await page.mouse.up();
	expect(await placeOf()).toEqual([0, 0]);
	expect(await scaleOf()).toBe(1);
	// A click in the empty middle, without moving, still deselects; outside the box a drag boxes.
	await page.mouse.click(middle.x, middle.y);
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(0);
});

test("the pencil with Shift draws straight runs and turns corners, and goes freehand again without it", async ({
	page,
}) => {
	await openEditor(page);
	await page.keyboard.press("b");
	const from = await onCanvas(page, [60, 420]);
	await page.keyboard.down("Shift");
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(from.x + 60, from.y + 3, { steps: 6 });
	await page.mouse.move(from.x + 120, from.y - 4, { steps: 6 });
	await page.mouse.move(from.x + 124, from.y - 60, { steps: 6 });
	await page.mouse.move(from.x + 118, from.y - 120, { steps: 6 });
	await page.mouse.move(from.x + 200, from.y - 124, { steps: 8 });
	await page.mouse.up();
	await page.keyboard.up("Shift");
	const drawn = await read(page, (s) => {
		const shape = s.doc.shapes.find((one) => one.id === s.selection.editingId);

		return shape
			? {
					points: shape.points.map((point) => [Math.round(point.x), Math.round(point.y)]),
					curved: shape.edges.filter((edge) => edge.handleA || edge.handleB).length,
					edges: shape.edges.length,
				}
			: null;
	});
	expect(drawn?.edges).toBe(3);
	expect(drawn?.curved).toBe(0);
	const [a, b, c, d] = drawn?.points ?? [];
	expect(a[1]).toBe(b[1]);
	expect(b[0]).toBe(c[0]);
	expect(c[1]).toBe(d[1]);
});

test("the eyedropper shows the colors under the pointer beside it, and that it took them", async ({
	page,
}) => {
	await openEditor(page);
	await page.keyboard.press("i");
	const sample = () =>
		page.evaluate(async () => {
			const path = "/src/editor/canvas/toolOverlay.ts";
			const { toolOverlay } = await import(/* @vite-ignore */ path);

			return toolOverlay().sample as { fill: string | null; isTaken: boolean } | null;
		});
	const gem = await onCanvas(page, [230, 300]);
	await page.mouse.move(gem.x, gem.y, { steps: 3 });
	expect((await sample())?.fill).toMatch(/^#/);
	expect((await sample())?.isTaken).toBe(false);
	await page.mouse.down();
	expect((await sample())?.isTaken).toBe(true);
	await page.mouse.up();
	const empty = await onCanvas(page, [20, 20]);
	await page.mouse.move(empty.x, empty.y, { steps: 3 });
	const background = await read(page, (s) => s.doc.background.color);
	expect((await sample())?.fill).toBe(background);
	await page.mouse.down();
	await page.mouse.up();
	expect(await read(page, (s) => s.brush.fill)).toEqual({ kind: "solid", color: background });
	// Off the artboard there's nothing to take.
	const outside = await onCanvas(page, [-40, -40]);
	await page.mouse.move(outside.x, outside.y, { steps: 3 });
	expect(await sample()).toBeNull();
});

test("Scale's width and height are linked by the chain between them, and change alone without it", async ({
	page,
}) => {
	await openEditor(page);
	await click(page, [256, 300]);
	const scale = () =>
		read(page, (s) => {
			const shape = s.doc.shapes.find((one) => one.id === s.selection.shapeIds[0]);

			return [shape?.transform.scaleX, shape?.transform.scaleY];
		});
	const width = page.getByRole("textbox", { name: "Scale W" });
	const height = page.getByRole("textbox", { name: "Scale H" });
	await width.fill("150");
	await width.press("Enter");
	expect(await scale()).toEqual([1.5, 1.5]);
	await page.getByRole("button", { name: "Keep proportion" }).click();
	await height.fill("300");
	await height.press("Enter");
	expect(await scale()).toEqual([1.5, 3]);
	// Linked again, the two keep the proportion they have: 1 to 2.
	await page.getByRole("button", { name: "Keep proportion" }).click();
	await width.fill("100");
	await width.press("Enter");
	expect(await scale()).toEqual([1, 2]);
});

test("a number box is dragged to change its number, and a click on it types", async ({ page }) => {
	await openEditor(page);
	await click(page, [256, 300]);
	const rotation = () =>
		read(
			page,
			(s) => s.doc.shapes.find((one) => one.id === s.selection.shapeIds[0])?.transform.rotation,
		);
	const box = page.getByRole("textbox", { name: "Rotation" });
	const at = await box.boundingBox();

	if (!at) {
		throw new Error("no box");
	}

	const y = at.y + at.height / 2;
	await page.mouse.move(at.x + at.width / 2, y);
	await page.mouse.down();
	await page.mouse.move(at.x + at.width / 2 + 40, y, { steps: 8 });
	await page.mouse.up();
	// Two px a step, one degree a step: 40 px is 20 degrees, and the box wasn't put to typing.
	expect(await rotation()).toBe(20);
	await expect(box).not.toBeFocused();
	await box.click();
	await expect(box).toBeFocused();
	await page.keyboard.type("45");
	await page.keyboard.press("Enter");
	expect(await rotation()).toBe(45);
	// Scale's boxes drag too, and the chain keeps them together.
	await box.blur();
	const width = page.getByRole("textbox", { name: "Scale W" });
	const w = await width.boundingBox();

	if (!w) {
		throw new Error("no box");
	}

	await page.mouse.move(w.x + w.width - 10, w.y + w.height / 2);
	await page.mouse.down();
	await page.mouse.move(w.x + w.width + 10, w.y + w.height / 2, { steps: 5 });
	await page.mouse.up();
	const scale = await read(page, (s) => {
		const shape = s.doc.shapes.find((one) => one.id === s.selection.shapeIds[0]);

		return [shape?.transform.scaleX, shape?.transform.scaleY];
	});
	expect(scale[0]).toBeCloseTo(1.1, 5);
	expect(scale[1]).toBeCloseTo(1.1, 5);
});
