import {
	act,
	expect,
	onCanvas,
	openEditor,
	openTab,
	patternKind,
	pickPatternKind,
	read,
	showsAllPatternSettings,
	test,
} from "./editor";

test("Generate pattern shows what it would make on the artwork, adds it as a group, and makes it again", async ({
	page,
}) => {
	await showsAllPatternSettings(page);
	await openEditor(page);
	const before = await read(page, (s) => s.doc.shapes.length);
	const made = () => read(page, (s) => s.preview?.shapeCount ?? 0);
	await page.getByRole("menuitem", { name: "Object" }).click();
	await page.getByRole("menuitem", { name: "Generate pattern…" }).click();
	// The preview is on the canvas, not in the document.
	await expect.poll(made).toBe(1);
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(before);
	await pickPatternKind(page, "Layers", "Peaks");
	await expect(patternKind(page, "Peaks")).toHaveAttribute("aria-pressed", "true");
	// A new kind starts from its own size and count, so it's several layers of its own.
	await expect.poll(made).toBeGreaterThan(2);
	const layers = await made();
	await page.getByRole("button", { name: "Add", exact: true }).click();
	await expect(page.getByRole("dialog")).toBeHidden();
	expect(await read(page, (s) => s.preview)).toBeNull();
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(before + layers);
	// It's a group that keeps its settings, selected whole.
	const group = () => read(page, (s) => s.doc.groups.at(-1));
	expect((await group())?.name).toBe("Peaks");
	expect((await group())?.pattern?.kind).toBe("peaks");
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(layers);
	const height = () => read(page, (s) => s.doc.shapes.at(-1)?.points[1].y);
	const first = await height();
	await page.getByRole("button", { name: "Shuffle" }).click();
	expect(await height()).not.toBe(first);
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(before + layers);
	await page.getByRole("button", { name: "Undo" }).click();
	expect(await height()).toBe(first);
	await page.getByRole("button", { name: "Change pattern…" }).filter({ hasText: "Change" }).click();
	await expect(patternKind(page, "Peaks")).toHaveAttribute("aria-pressed", "true");
	await pickPatternKind(page, "Tilings", "Squares");
	await expect.poll(made).toBe(1);
	await page.getByRole("switch", { name: "Cell lines" }).click();
	// Line style comes before the border's, which has the same choices.
	await page.getByText("Dashed", { exact: true }).first().click();
	await page.getByRole("button", { name: "Update" }).click();
	expect(await read(page, (s) => s.doc.shapes.at(-1)?.stroke.dashLength)).toBe(4);
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(before + 1);
	expect((await group())?.name).toBe("Squares");
	expect(await read(page, (s) => s.doc.groups.filter((one) => one.pattern).length)).toBe(1);
	// Cancel leaves nothing behind.
	await act(page, (s) => s.select({ ...s.selection, shapeIds: [] }));
	await act(page, (s) => s.setDialog("pattern"));
	await expect.poll(made).toBe(1);
	// Randomize is a whole new pattern, still only a preview.
	const shown = () =>
		read(page, (s) => JSON.stringify(s.preview?.apply(s.doc).groups.at(-1)?.pattern));
	const settings = await shown();
	await page.getByRole("button", { name: "Randomize" }).click();
	await expect.poll(shown).not.toBe(settings);
	await expect.poll(made).toBeGreaterThan(0);
	await page.getByRole("button", { name: "Cancel" }).click();
	expect(await read(page, (s) => s.preview)).toBeNull();
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(before + 1);
});

test("a generated gradient stays a fill to change: conic, a spiral, flat on each surface", async ({
	page,
}) => {
	await showsAllPatternSettings(page);
	await openEditor(page);
	await act(page, (s) => s.setDialog("pattern"));
	await page.getByRole("combobox", { name: "Gradient" }).click();
	await page.getByRole("option", { name: "Conic" }).click();
	await page.getByRole("button", { name: "Add", exact: true }).click();
	const fill = () => read(page, (s) => s.doc.shapes.at(-1)?.fill);
	expect(await fill()).toMatchObject({ kind: "conic", gradientTurns: 0, perSurface: {} });
	await page.getByRole("button", { name: "Select shapes inside" }).click();
	await page.getByRole("tab", { name: "Style" }).click();
	await expect(page.getByRole("combobox", { name: "Paint" }).last()).toHaveText(/Conic gradient/);
	await page.getByRole("slider", { name: "Spiral" }).focus();
	await page.keyboard.press("ArrowRight");
	expect(await fill()).toMatchObject({ gradientTurns: 0.25 });
	// Off, the gradient runs smoothly through the shape; changing kind keeps the setting.
	await page.getByRole("switch", { name: "Flat per surface" }).click();
	expect((await fill())?.kind === "conic" && (await fill())).toMatchObject({ perSurface: null });
	await page.getByRole("switch", { name: "Flat per surface" }).click();
	await page.getByRole("combobox", { name: "Paint" }).last().click();
	await page.getByRole("option", { name: "Radial gradient" }).click();
	expect(await fill()).toMatchObject({ kind: "radial", perSurface: { variation: 0 } });
});

test("a pattern goes inside the selected shape, which masks it", async ({ page }) => {
	await openEditor(page, "/template/lit-gem");
	const gem = await read(page, (s) => s.doc.shapes.find((shape) => shape.name === "Gem")?.id ?? "");
	await act(page, (s, id) => s.select({ ...s.selection, shapeIds: [id] }), gem);
	await openTab(page, "Style");
	const fill = page.getByRole("button", { name: "Fill with pattern…" });
	await fill.click();
	const inside = page
		.getByRole("group", { name: "Fills" })
		.getByRole("button", { name: "Inside", exact: true });
	await expect(inside).toHaveAttribute("aria-pressed", "true");
	await page.getByRole("button", { name: "Box", exact: true }).click();
	await inside.click();
	await page.getByRole("button", { name: "Add", exact: true }).click();
	const group = await read(page, (s) => s.doc.groups.at(-1));
	expect(group?.isClipped).toBe(true);
	const members = await read(page, (s) => {
		const last = s.doc.groups.at(-1);

		return s.doc.shapes.filter((shape) => shape.groupId === last?.id).map((shape) => shape.name);
	});
	expect(members).toEqual(["Outline", "Triangles"]);
	// It fills the gem's own box, not the artboard.
	const box = group?.pattern?.box;
	expect((box?.maxX ?? 0) - (box?.minX ?? 0)).toBeLessThan(400);
	// It can't go inside several, and the button says why.
	await act(page, (s) =>
		s.select({ ...s.selection, shapeIds: s.doc.shapes.slice(0, 2).map((shape) => shape.id) }),
	);
	await expect(fill).toBeDisabled();
	await fill.hover({ force: true });
	await expect(page.getByText("Select only one shape")).toBeVisible();
});

test("Generate pattern is in the start page's File menu, the tool rail, a key and the right-click menu", async ({
	page,
}) => {
	await openEditor(page, "/", true);
	await page.getByRole("menuitem", { name: "File" }).click();
	await page.getByRole("menuitem", { name: "New" }).click();
	await page.getByRole("menuitem", { name: "Pattern…" }).click();
	await expect(page.getByRole("dialog", { name: "Generate pattern" })).toBeVisible();
	expect(await read(page, (s) => s.doc.name)).toBe("Pattern");
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(0);
	// Shown on the artwork before it's added: a random pattern, one shape or several layers.
	await expect.poll(() => read(page, (s) => s.preview?.shapeCount ?? 0)).toBeGreaterThan(0);
	await page.getByRole("button", { name: "Cancel" }).click();
	await page
		.getByRole("navigation", { name: "Tools" })
		.getByRole("button", { name: /Generate pattern/ })
		.click();
	await expect(page.getByRole("dialog", { name: "Generate pattern" })).toBeVisible();
	await page.getByRole("button", { name: "Cancel" }).click();
	await page.keyboard.press("Shift+G");
	await expect(page.getByRole("dialog", { name: "Generate pattern" })).toBeVisible();
	// With nothing selected, Box and Inside are greyed and say why.
	await page.getByRole("dialog").getByText("Box", { exact: true }).hover({ force: true });
	await expect(page.getByText("Select something on the canvas first.")).toBeVisible();
	await page.getByRole("button", { name: "Cancel" }).click();
	await page.keyboard.press("r");
	const from = await onCanvas(page, [100, 100]);
	const to = await onCanvas(page, [300, 300]);
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(to.x, to.y, { steps: 4 });
	await page.mouse.up();
	await page.keyboard.press("v");
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(1);
	const at = await onCanvas(page, [200, 200]);
	await page.mouse.click(at.x, at.y, { button: "right" });
	await page.getByRole("menuitem", { name: "Fill with pattern…" }).click();
	await expect(page.getByRole("dialog", { name: "Generate pattern" })).toBeVisible();
	await page.getByRole("button", { name: "Add", exact: true }).click();
	expect(await read(page, (s) => s.doc.groups.at(-1)?.isClipped)).toBe(true);
});

test("a pattern's colors come as sets to pick, it keeps a margin, resets, and is remembered", async ({
	page,
}) => {
	await showsAllPatternSettings(page);
	await openEditor(page);
	await page.keyboard.press("Shift+G");
	const dialog = page.getByRole("dialog", { name: "Generate pattern" });
	await dialog.getByRole("button", { name: "Deep sea" }).click();
	await expect(dialog.getByRole("button", { name: "Deep sea" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await dialog.getByRole("slider", { name: "Margin" }).focus();

	for (let step = 0; step < 20; step++) {
		await page.keyboard.press("ArrowRight");
	}

	await dialog.getByRole("button", { name: "Add", exact: true }).click();
	const pattern = () => read(page, (s) => s.doc.groups.at(-1)?.pattern);
	expect((await pattern())?.colors[1]).toBe("#0b4f8a");
	expect((await pattern())?.margin).toBe(20);
	await openEditor(page);
	await page.keyboard.press("Shift+G");
	await expect(dialog.getByRole("button", { name: "Deep sea" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await dialog.getByRole("button", { name: "Reset to the starting settings" }).click();
	await expect(dialog.getByRole("button", { name: "Dusk" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await dialog.getByRole("button", { name: "Cancel" }).click();
});

test("a new pattern clipped to its margin is selected whole, and takes the motion picked for it", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) =>
		s.openDoc({
			...s.doc,
			shapes: [],
			groups: [],
			animation: { ...s.doc.animation, tracks: [] },
		}),
	);
	await page.evaluate(async () => {
		const patterns = await import("/src/editor/commands/patterns.ts" as string);
		const { DEFAULT_PATTERN } = await import("/src/doc/patterns/defaults.ts" as string);
		patterns.applyPattern(
			{ ...DEFAULT_PATTERN, kind: "bubbles", margin: 30, clipsToMargin: true },
			{ target: "artboard", isBehind: false, groupId: null },
			{
				duration: 3,
				tracks: [
					{
						property: "colorOffset",
						keys: [
							{ id: "a", time: 0, value: 0, ease: "linear", easeCurve: null },
							{ id: "b", time: 3, value: 1, ease: "linear", easeCurve: null },
						],
					},
				],
			},
		);
	});
	const made = await read(page, (s) => ({
		isWhole: s.doc.shapes.every((shape) => s.selection.shapeIds.includes(shape.id)),
		patternId: s.doc.groups.find((group) => group.pattern)?.id,
		groupCount: s.doc.groups.length,
		movedIds: s.doc.animation.tracks.map((track) => track.shapeId),
	}));
	expect(made.groupCount).toBe(2);
	expect(made.isWhole).toBe(true);
	expect(made.movedIds).toEqual([made.patternId]);
});

test("with a pattern selected, everything that offers one says Change pattern", async ({
	page,
}) => {
	await openEditor(page);
	const rail = page.getByRole("navigation", { name: "Tools" });
	await expect(rail.getByRole("button", { name: /Generate pattern/ })).toBeVisible();
	await page.keyboard.press("Shift+G");
	await page
		.getByRole("dialog", { name: "Generate pattern" })
		.getByRole("button", { name: "Add", exact: true })
		.click();
	await expect(rail.getByRole("button", { name: /Generate pattern/ })).toHaveCount(0);
	await rail.getByRole("button", { name: /Change pattern/ }).click();
	const dialog = page.getByRole("dialog", { name: "Change pattern" });
	await expect(dialog).toBeVisible();
	await dialog.getByRole("button", { name: "Cancel" }).click();
	await page.getByRole("menuitem", { name: "Object", exact: true }).click();
	await expect(page.getByRole("menuitem", { name: "Change pattern…" })).toBeVisible();
	await page.keyboard.press("Escape");
	const at = await onCanvas(page, [256, 256]);
	await page.mouse.click(at.x, at.y, { button: "right" });
	await expect(page.getByRole("menuitem", { name: "Change pattern…" })).toBeVisible();
	await page.keyboard.press("Escape");
	await page.keyboard.press("ControlOrMeta+k");
	await page.keyboard.type("generate pattern");
	await page.getByRole("option", { name: /Change pattern/ }).click();
	await expect(dialog).toBeVisible();
	await dialog.getByRole("button", { name: "Cancel" }).click();
	// With something else selected it's a new one again.
	await act(page, (s) => s.select({ ...s.selection, shapeIds: [] }));
	await expect(rail.getByRole("button", { name: /Generate pattern/ })).toBeVisible();
});

test("Change pattern on a moving pattern shows it at the playhead, keyframes what's changed there, and keeps the rest", async ({
	page,
}) => {
	test.setTimeout(60_000);
	await showsAllPatternSettings(page, "animate");
	// Hexagons whose size breathes from 50 at the start to 80 at the end of the loop.
	const keys = [
		{ id: "a", time: 0, value: 50, ease: "linear" },
		{ id: "b", time: 4, value: 80, ease: "linear" },
	];
	const picture = {
		v: 2,
		pattern: { kind: "hexagons", seed: 3, size: 50 },
		width: 480,
		height: 300,
		motion: { duration: 4, tracks: [{ property: "size", keys }] },
	};
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await page.getByRole("button", { name: "Open in editor" }).click();
	await expect.poll(() => read(page, (s) => s.doc.animation.tracks.length)).toBe(1);
	// Half way through, the dialog shows the size as it is there, with a diamond that says so.
	await act(page, (s) => {
		const group = s.doc.groups.find((one) => one.pattern);
		s.setTime(2);
		s.select({
			...s.selection,
			shapeIds: s.doc.shapes.filter((one) => one.groupId === group?.id).map((one) => one.id),
		});
	});
	// The pattern's own shape, selected with its group, adds no empty row of its own.
	await expect(page.getByText("Size", { exact: true }).last()).toBeVisible();
	await page.getByRole("button", { name: "Change pattern…" }).filter({ hasText: "Change" }).click();
	const size = page.getByRole("dialog").getByRole("slider", { name: "Size" });
	await expect(size).toHaveAttribute("aria-valuenow", "65");
	await expect(page.getByRole("button", { name: "Add size keyframe" })).toBeVisible();
	// The Loop length is the timeline's here, so it's greyed with why.
	await expect(
		page.getByRole("dialog").getByRole("slider", { name: "Loop length" }),
	).toBeDisabled();
	await size.focus();
	await page.keyboard.press("ArrowRight");
	await page.getByRole("button", { name: "Update" }).click();
	const track = await read(page, (s) =>
		s.doc.animation.tracks.find((one) => one.property === "pattern.size"),
	);
	expect(track?.keys.map((key) => [key.time, key.value])).toEqual([
		[0, 50],
		[2, 66],
		[4, 80],
	]);
	expect(await read(page, (s) => s.doc.groups.find((one) => one.pattern)?.pattern?.size)).toBe(50);
});
