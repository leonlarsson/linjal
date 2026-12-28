import { act, expect, onCanvas, openEditor, read, test } from "./editor";

test("the Snap to grid button shows the grid while it's on and hides it when it's off", async ({
	page,
}) => {
	await openEditor(page);
	const grid = () => read(page, (s) => [s.preferences.snapsToGrid, s.preferences.showsGrid]);
	expect(await grid()).toEqual([false, false]);
	await page.getByRole("button", { name: "Snap to grid" }).click();
	expect(await grid()).toEqual([true, true]);
	await page.getByRole("button", { name: "Snap to grid" }).click();
	expect(await grid()).toEqual([false, false]);
});

test("resizing lands the side that's dragged on a guide, at an angle and with Shift too", async ({
	page,
}) => {
	await openEditor(page);
	const setUp = (rotation: number) =>
		act(
			page,
			(s, turn) => {
				const gem = s.doc.shapes.find((shape) => shape.name === "Gem");

				if (!gem) {
					throw new Error("The gem isn't there.");
				}

				s.openDoc({
					...s.doc,
					shapes: [
						{
							...gem,
							effects: [],
							transform: { ...gem.transform, x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: turn },
						},
					],
					animation: { ...s.doc.animation, tracks: [] },
					guides: [
						{ id: "across", axis: "vertical", position: 430 },
						{ id: "down", axis: "horizontal", position: 440 },
					],
				});
				s.select({ ...s.selection, shapeIds: [gem.id] });
			},
			rotation,
		);
	const box = () =>
		page.evaluate(async () => {
			const { gizmoOf } = await import("/src/editor/canvas/gizmo.ts" as string);
			const { bounds } = gizmoOf(globalThis.__editorStore.getState());

			return bounds as { minX: number; minY: number; maxX: number; maxY: number };
		});
	const dragCorner = async (to: [number, number], key?: "Shift" | "Control" | "Alt") => {
		const { maxX, maxY } = await box();
		const from = await onCanvas(page, [maxX, maxY]);
		const end = await onCanvas(page, to);
		await page.mouse.move(from.x, from.y);
		await page.mouse.down();

		if (key) {
			await page.keyboard.down(key);
		}

		await page.mouse.move(end.x, end.y, { steps: 5 });
		await page.mouse.up();

		if (key) {
			await page.keyboard.up(key);
		}

		return box();
	};

	await setUp(0);
	const before = await box();
	const upright = await dragCorner([426, 437]);
	expect(upright.maxX).toBeCloseTo(430, 2);
	expect(upright.maxY).toBeCloseTo(440, 2);
	expect(upright.minX).toBeCloseTo(before.minX, 2);
	expect(upright.minY).toBeCloseTo(before.minY, 2);

	await setUp(0);
	expect((await dragCorner([426, 437], "Control")).maxX).toBeCloseTo(426, 0);

	// Shift keeps the proportion: one side lands, and the shape isn't pulled out of shape.
	await setUp(0);
	const held = await dragCorner([427, 300], "Shift");
	expect(held.maxX).toBeCloseTo(430, 2);
	expect((held.maxX - held.minX) / (held.maxY - held.minY)).toBeCloseTo(
		(before.maxX - before.minX) / (before.maxY - before.minY),
		3,
	);

	await setUp(0);
	const centered = await dragCorner([427, 380], "Alt");
	expect(centered.maxX).toBeCloseTo(430, 2);
	expect((centered.minX + centered.maxX) / 2).toBeCloseTo((before.minX + before.maxX) / 2, 2);

	// At an angle a side doesn't come where the pointer is, and lands all the same.
	await setUp(30);
	const turned = await box();
	let landed = turned;

	for (let to = 0; to < 60 && Math.abs(landed.maxX - 430) > 0.01; to += 6) {
		await setUp(30);
		landed = await dragCorner([400 + to, turned.maxY + 1]);
	}

	expect(landed.maxX).toBeCloseTo(430, 1);
});

test("a guide is dragged out of a ruler, snapped to, moved, and removed off the canvas", async ({
	page,
}) => {
	await openEditor(page);
	const top = page.getByLabel("Ruler: drag down for a horizontal guide");
	const left = page.getByLabel("Ruler: drag right for a vertical guide");
	const box = await page.locator("canvas").first().boundingBox();
	const rulerBox = await left.boundingBox();

	if (!box || !rulerBox) {
		throw new Error("The canvas and its rulers aren't there.");
	}

	const view = await read(page, (s) => s.view);
	const at = (x: number, y: number) =>
		[box.x + view.x + x * view.zoom, box.y + view.y + y * view.zoom] as const;
	const guides = () =>
		read(page, (s) => s.doc.guides.map((guide) => `${guide.axis} ${guide.position}`));

	await page.mouse.move(rulerBox.x + 8, rulerBox.y + 200);
	await page.mouse.down();
	await page.mouse.move(...at(100.3, 300), { steps: 4 });
	await page.mouse.up();
	expect(await guides()).toEqual(["vertical 100"]);

	const gem = await read(page, (s) => s.doc.shapes.find((shape) => shape.name === "Gem")?.id);
	await act(page, (s, id) => s.select({ ...s.selection, shapeIds: [id as string] }), gem);
	await page.mouse.move(...at(256, 230));
	await page.mouse.down();
	await page.mouse.move(...at(220, 230), { steps: 4 });
	await page.mouse.move(...at(213, 230), { steps: 2 });
	await page.mouse.up();
	expect(
		await read(page, (s) => s.doc.shapes.find((shape) => shape.name === "Gem")?.transform.x),
	).toBe(-40);
	await act(page, (s) => s.select({ ...s.selection, shapeIds: [] }));

	await page.mouse.move(...at(100, 40));
	await page.mouse.down();
	await page.mouse.move(...at(60, 40), { steps: 4 });
	await page.mouse.up();
	expect(await guides()).toEqual(["vertical 60"]);
	await act(page, (s) => s.undo());
	expect(await guides()).toEqual(["vertical 100"]);

	const steps = await read(page, (s) => s.past.length);
	// Long enough after the last press there not to count as one more click of it.
	await page.waitForTimeout(400);
	await page.mouse.dblclick(...at(101, 40));
	const position = page.getByRole("dialog", { name: "Guide position" }).getByLabel("From left");
	await expect(position).toBeFocused();
	expect(await guides()).toEqual(["vertical 100"]);
	await page.keyboard.type("72.5");
	await page.keyboard.press("Enter");
	await expect(position).toHaveCount(0);
	expect(await guides()).toEqual(["vertical 72.5"]);
	expect(await read(page, (s) => s.past.length)).toBe(steps + 1);
	await act(page, (s) => s.undo());
	expect(await guides()).toEqual(["vertical 100"]);

	await act(page, (s) => s.setPreferences({ locksGuides: true }));
	await page.mouse.move(...at(100, 40));
	await page.mouse.down();
	await page.mouse.move(...at(60, 40), { steps: 4 });
	await page.mouse.up();
	expect(await guides()).toEqual(["vertical 100"]);
	await act(page, (s) => s.setPreferences({ locksGuides: false }));

	// Dragged back onto the ruler, it's removed. (Not so soon that the press is a double click.)
	await page.waitForTimeout(400);
	await page.mouse.move(...at(100, 40));
	await page.mouse.down();
	await page.mouse.move(rulerBox.x + 8, rulerBox.y + 100, { steps: 4 });
	await page.mouse.up();
	expect(await guides()).toEqual([]);

	await page.getByRole("menuitem", { name: "View" }).click();
	await page.getByRole("menuitemcheckbox", { name: "Rulers" }).click();
	await expect(top).toHaveCount(0);
});

test("Ctrl+H hides the editor's marks over the artwork, and the bar says so", async ({ page }) => {
	await openEditor(page);
	const gem = await read(page, (s) => s.doc.shapes.find((shape) => shape.name === "Gem")?.id);
	await act(page, (s, id) => s.select({ ...s.selection, shapeIds: [id as string] }), gem);
	// The selection box's corner handle is the accent color; hidden, the pixel there isn't.
	const cornerIsMarked = () =>
		page.evaluate(() => {
			const canvas = document.querySelector("canvas");
			const ctx = canvas?.getContext("2d");
			const state = globalThis.__editorStore.getState();
			const shape = state.doc.shapes.find((one) => one.name === "Gem");

			if (!ctx || !shape) {
				return null;
			}

			const xs = shape.points.map((point) => point.x + shape.transform.x);
			const ys = shape.points.map((point) => point.y + shape.transform.y);
			const ratio = window.devicePixelRatio;
			const x = (state.view.x + Math.min(...xs) * state.view.zoom) * ratio;
			const y = (state.view.y + Math.min(...ys) * state.view.zoom) * ratio;
			const pixels = ctx.getImageData(Math.round(x) - 4, Math.round(y) - 4, 8, 8).data;
			let marked = 0;

			for (let at = 0; at < pixels.length; at += 4) {
				if (pixels[at + 2] > 180 && pixels[at] < 120) {
					marked++;
				}
			}

			return marked > 0;
		});
	await expect.poll(cornerIsMarked).toBe(true);
	await page.keyboard.press("Control+h");
	expect(await read(page, (s) => s.preferences.showsExtras)).toBe(false);
	await expect.poll(cornerIsMarked).toBe(false);
	await page.getByRole("button", { name: "Extras hidden" }).click();
	expect(await read(page, (s) => s.preferences.showsExtras)).toBe(true);
	await expect.poll(cornerIsMarked).toBe(true);
});
