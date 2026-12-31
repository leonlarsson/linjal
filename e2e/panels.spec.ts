import { act, expect, openEditor, openTab, panelTab, read, test } from "./editor";

test("nothing in the side panel runs past its edge, at any width", async ({ page }) => {
	await openEditor(page, "/template/neon-street");
	await act(page, (s) => {
		const shape = s.doc.shapes.find((candidate) => candidate.name === "Karaoke tubes");
		s.select({ ...s.selection, shapeIds: shape ? [shape.id] : [] });
	});

	for (const sidePanelWidth of [276, 356, 480]) {
		await act(page, (s, width) => s.setPreferences({ sidePanelWidth: width }), sidePanelWidth);

		for (const tab of ["Shape", "Style", "Motion", "Effects"] as const) {
			await openTab(page, tab);
			const overflowing = await page.evaluate(() => {
				const side = document.querySelector("aside");

				if (!side) {
					return ["no side panel"];
				}

				const edge = side.getBoundingClientRect().right;

				return [...side.querySelectorAll("*")]
					.filter((element) => {
						const box = element.getBoundingClientRect();

						return box.width > 0 && box.right > edge + 0.5;
					})
					.map((element) => element.className.toString());
			});
			expect(overflowing, `${tab} at ${sidePanelWidth}px`).toEqual([]);
		}
	}
});

test("nothing in the options bar or the timeline's bar is cut off in a narrow window", async ({
	page,
}) => {
	await openEditor(page);
	await page.keyboard.press("Control+a");
	const bars = [
		page.getByRole("region", { name: "Tool options" }).locator("> div"),
		page.getByRole("button", { name: "Add keyframe" }).locator(".."),
	];

	for (const width of [901, 1000, 1120]) {
		await page.setViewportSize({ width, height: 760 });

		for (const bar of bars) {
			await expect
				.poll(() =>
					bar.evaluateAll((all) =>
						Math.max(...all.map((one) => one.scrollWidth - one.clientWidth)),
					),
				)
				.toBe(0);
		}
	}
});

test("panels resize by their edges and remember it", async ({ page }) => {
	await openEditor(page);
	const edge = page.getByRole("separator", { name: "Resize side panel" });
	const box = await edge.boundingBox();

	if (!box) {
		throw new Error("no edge to drag");
	}

	await page.mouse.move(box.x + box.width / 2, box.y + 200);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2 - 100, box.y + 200, { steps: 4 });
	await page.mouse.up();
	expect(await read(page, (s) => s.preferences.sidePanelWidth)).toBe(456);
	const width = await page.evaluate(() => document.querySelector("aside")?.clientWidth);
	expect(width).toBeGreaterThan(448);

	await edge.dblclick();
	expect(await read(page, (s) => s.preferences.sidePanelWidth)).toBe(356);

	await edge.focus();
	await page.keyboard.press("ArrowLeft");
	expect(await read(page, (s) => s.preferences.sidePanelWidth)).toBe(372);

	await page.getByRole("button", { name: "Collapse timeline" }).click();
	await expect(page.getByRole("separator", { name: "Resize timeline" })).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Play" }).first()).toBeVisible();
	await page.getByRole("button", { name: "Expand timeline" }).click();

	await page.getByRole("button", { name: "Collapse layers" }).click();
	await expect(page.getByLabel("Search layers")).toHaveCount(0);
	await page.getByRole("button", { name: "Expand layers" }).click();
	await expect(page.getByLabel("Search layers")).toBeVisible();
});

test("the properties panel has tabs for the document, the brush and what's selected, and says whose are open", async ({
	page,
}) => {
	await openEditor(page);
	const panel = page.locator("aside");
	const tab = (name: Parameters<typeof panelTab>[1]) => panelTab(page, name);
	const pick = (count: number) =>
		act(
			page,
			(s, n) =>
				s.select({
					shapeIds: s.doc.shapes.slice(0, n).map((shape) => shape.id),
					pointIds: [],
					edgeIds: [],
					surfaceKeys: [],
					editingId: null,
				}),
			count,
		);

	// Nothing selected: the document and the brush, and no tabs of a shape.
	await pick(0);
	await expect(tab("Artboard")).toHaveAttribute("aria-selected", "true");
	await expect(tab("Motion")).toHaveCount(0);
	await openTab(page, "New shapes");
	await expect(panel.getByText("New shapes", { exact: true })).toBeVisible();
	await openTab(page, "Artboard");

	await pick(1);
	await openTab(page, "Style");
	await pick(0);
	await expect(tab("Artboard")).toHaveAttribute("aria-selected", "true");
	await pick(1);
	await expect(tab("Style")).toHaveAttribute("aria-selected", "true");
	await expect(panel.getByText("Position", { exact: true })).toBeHidden();
	await openTab(page, "Effects");
	expect(await read(page, (s) => s.preferences.inspectorTab)).toBe("effects");
	await openTab(page, "Shape");
	await expect(panel.getByText("Position", { exact: true })).toBeVisible();

	await openTab(page, "Style");
	await expect(panel.getByText("Radius", { exact: true })).toBeHidden();
	await panel.getByRole("switch", { name: "Glow" }).click();
	expect(await read(page, (s) => s.doc.shapes[0].glow.enabled)).toBe(true);
	await expect(panel.getByText("Radius", { exact: true })).toBeVisible();
	await page.keyboard.press("Control+z");

	const name = await read(page, (s) => s.doc.shapes[0].name);
	await panel.getByRole("button", { name, exact: true }).last().click();
	const box = page.getByRole("textbox", { name: "Name" });
	await box.fill("Renamed here");
	await box.press("Enter");
	expect(await read(page, (s) => s.doc.shapes[0].name)).toBe("Renamed here");

	await expect(tab("Effects").getByRole("img", { name: /./ })).toHaveCount(0);
	await openTab(page, "Effects");
	await panel.getByRole("button", { name: "Add effect" }).first().click();
	await page.getByRole("menuitem", { name: /Spin/ }).click();
	await expect(tab("Effects").getByRole("img")).toHaveCount(1);

	// With a pen in hand and nothing selected, the brush is what's shown.
	await openTab(page, "Shape");
	await pick(0);
	await page.locator("canvas").first().hover();
	await page.keyboard.press("p");
	await expect(tab("New shapes")).toHaveAttribute("aria-selected", "true");
	await page.keyboard.press("v");

	// Every tab is in sight however low the panel: down its side, or along its top where that's too short.
	await pick(1);
	await act(page, (s) => s.setPreferences({ sidePanelWidth: 276 }));
	const strip = panel.getByRole("tablist", { name: "Settings" });

	for (const [height, orientation] of [
		[900, "vertical"],
		[560, "horizontal"],
	] as const) {
		await page.setViewportSize({ width: 1280, height });
		await expect(strip).toHaveAttribute("data-orientation", orientation);
		expect(
			await strip.evaluate(
				(list) => list.scrollWidth <= list.clientWidth && list.scrollHeight <= list.clientHeight,
			),
			`${height}px tall`,
		).toBe(true);
	}
});

test("a greyed setting says why on its control as well as its name", async ({ page }) => {
	const link = Buffer.from(
		JSON.stringify({
			v: 2,
			pattern: { kind: "truchet", variant: "lines", lineStyle: "dotted" },
			width: 800,
			height: 600,
		}),
	).toString("base64url");
	await page.goto(`/patterns/editor#${link}`);
	const side = page.locator("aside");
	await side.locator("button", { hasText: /^All/ }).click();
	// Dash length is greyed for dots: pointing at its slider, not only its name, says why.
	await side.getByRole("slider", { name: "Dash length" }).hover({ force: true });
	await expect(page.getByText("Only dashed lines have dashes. Choose Dashed.")).toBeVisible();
});

test("the artboard size in the status bar opens the document's settings", async ({ page }) => {
	await openEditor(page);
	const gem = await read(page, (s) => s.doc.shapes.find((shape) => shape.name === "Gem")?.id);
	await act(page, (s, id) => s.select({ ...s.selection, shapeIds: [id as string] }), gem);
	await act(page, (s) => s.setPreferences({ showsInspector: false, inspectorTab: "style" }));
	await page.getByRole("button", { name: /Artboard\s*512 × 512/ }).click();
	expect(await read(page, (s) => s.selection.shapeIds)).toEqual([]);
	await expect(panelTab(page, "Artboard")).toHaveAttribute("aria-selected", "true");
	await expect(page.getByText("Preset")).toBeVisible();

	// With a pen in hand too, whose own settings would show otherwise.
	await page.locator("canvas").first().hover();
	await page.keyboard.press("p");
	await expect(panelTab(page, "New shapes")).toHaveAttribute("aria-selected", "true");
	await page.getByRole("button", { name: /Artboard\s*512 × 512/ }).click();
	await expect(panelTab(page, "Artboard")).toHaveAttribute("aria-selected", "true");
});

test("a glow's color is Auto until one is picked, in one undo step, and can go back", async ({
	page,
}) => {
	await openEditor(page, "/template/lit-gem");
	await act(page, (state) => {
		state.commit((doc) => {
			doc.shapes[0].glow.enabled = true;
			doc.shapes[0].glow.color = null;
		});
		state.select({ shapeIds: [state.doc.shapes[0].id] });
		state.setPreferences({ inspectorTab: "style" });
	});
	const color = () => read(page, (state) => state.doc.shapes[0].glow.color);
	const field = page.getByRole("textbox", { name: "Glow color", exact: true });
	await expect(field).toHaveAttribute("placeholder", "Auto");
	await field.fill("#ff0000");
	await field.press("Enter");
	expect(await color()).toBe("#ff0000");
	await page.getByRole("button", { name: "Undo" }).click();
	expect(await color()).toBeNull();
	await page.getByRole("button", { name: "Redo" }).click();
	await page.getByRole("button", { name: "Animate glow color", exact: true }).click();
	await page.getByRole("button", { name: "Back to Auto" }).click();
	expect(await color()).toBeNull();
	expect(
		await read(page, (state) =>
			state.doc.animation.tracks.some((track) => track.property === "glow.color"),
		),
	).toBe(false);
	await expect(field).toHaveAttribute("placeholder", "Auto");
});

test("the words beside a switch in the options bar work it too", async ({ page }) => {
	await openEditor(page);
	const autoSelect = page.getByRole("switch", { name: "Auto-select" });
	const wasOn = await read(page, (s) => s.preferences.selectsOnClick);
	const words = page.getByText("Auto-select", { exact: true });
	await words.click();
	await expect(autoSelect).toBeChecked({ checked: !wasOn });
	await words.click({ position: { x: 1, y: 8 } });
	await expect(autoSelect).toBeChecked({ checked: wasOn });

	await act(page, (s) => s.setTool("artboard"));
	const scales = page.getByRole("switch", { name: "Scale artwork" }).first();
	await page.getByText("Scale artwork", { exact: true }).first().click();
	await expect(scales).toBeChecked();
	await page.mouse.move(600, 500);
	await page.getByText("Scale artwork", { exact: true }).first().hover();
	await expect(page.getByText(/^The artwork gets larger or smaller/)).toBeVisible();
});
