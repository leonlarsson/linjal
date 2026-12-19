import { act, expect, onCanvas, openEditor, openTab, read, test } from "./editor";

test("shapes group, fold, hide and ungroup, and undo takes it back", async ({ page }) => {
	await openEditor(page);
	const total = await read(page, (s) => s.doc.shapes.length);
	expect(total).toBeGreaterThan(2);
	// The bottom shape and the top one: grouping brings them together under the top.
	await act(page, (s) => {
		const shapes = s.doc.shapes;
		s.select({ ...s.selection, shapeIds: [shapes[0].id, shapes[shapes.length - 1].id] });
	});
	const [bottomId, topId] = await read(page, (s) => s.selection.shapeIds);
	await page.locator("canvas").first().hover();
	await page.keyboard.press("Control+g");
	expect(await read(page, (s) => s.doc.groups.length)).toBe(1);
	expect(await read(page, (s) => s.doc.shapes.slice(-2).map((shape) => shape.id))).toEqual([
		bottomId,
		topId,
	]);
	const group = page.locator("[data-group-row]");
	await expect(group).toHaveCount(1);
	await expect(group).toContainText("Group 1");

	// Folded, its shapes take no rows; hiding it hides them all.
	const rows = page.locator("[data-layer-row]");
	const open = await rows.count();
	await page.getByRole("button", { name: "Collapse Group 1" }).click();
	await expect(rows).toHaveCount(open - 2);
	await group.hover();
	await page.getByRole("button", { name: "Hide Group 1" }).click();
	expect(await read(page, (s) => s.doc.shapes.filter((shape) => shape.isHidden).length)).toBe(2);
	await page.getByRole("button", { name: "Show Group 1" }).click();

	// Its row picks every shape in it.
	await act(page, (s) => s.select({ ...s.selection, shapeIds: [] }));
	await group.getByRole("button", { name: "Group 1", exact: true }).click();
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(2);

	await page.locator("canvas").first().hover();
	await page.keyboard.press("Control+Shift+g");
	expect(await read(page, (s) => s.doc.groups.length)).toBe(0);
	expect(await read(page, (s) => s.doc.shapes.every((shape) => shape.groupId === null))).toBe(true);

	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.groups.length)).toBe(1);
});

test("a click on the canvas takes the whole group, and Ctrl takes one shape", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.openDoc({
			...s.doc,
			groups: [
				{
					id: "g",
					name: "Pair",
					parentId: null,
					isClipped: false,
					opacity: 1,
					blend: "normal",
					transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
					effects: [],
					follow: null,
					pattern: null,
				},
			],
			animation: { ...s.doc.animation, tracks: [] },
			shapes: [0, 1].map((at) => ({
				...s.doc.shapes[0],
				id: `box${at}`,
				name: `Box ${at}`,
				groupId: "g",
				isHidden: false,
				isLocked: false,
				effects: [],
				follow: null,
				pattern: null,
				symmetry: { ...s.doc.shapes[0].symmetry, enabled: false },
				transform: { ...s.doc.shapes[0].transform, x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
				origin: [0, 0] as [number, number],
				fill: { kind: "solid" as const, color: "#ff0000" },
				surfaces: {},
				points: [
					{ id: "a", x: 40 + at * 200, y: 40, isDot: false, cornerRadius: null },
					{ id: "b", x: 140 + at * 200, y: 40, isDot: false, cornerRadius: null },
					{ id: "c", x: 140 + at * 200, y: 140, isDot: false, cornerRadius: null },
					{ id: "d", x: 40 + at * 200, y: 140, isDot: false, cornerRadius: null },
				],
				edges: [
					["a", "b"],
					["b", "c"],
					["c", "d"],
					["d", "a"],
				].map(([a, b]) => ({
					...s.doc.shapes[0].edges[0],
					id: a + b,
					a,
					b,
					handleA: null,
					handleB: null,
				})),
			})),
		}),
	);
	await page.keyboard.press("v");
	const first = await onCanvas(page, [90, 90]);
	await page.mouse.click(first.x, first.y);
	expect(await read(page, (s) => s.selection.shapeIds)).toEqual(["box0", "box1"]);

	await page.keyboard.press("Escape");
	await page.keyboard.down("Control");
	await page.mouse.click(first.x, first.y);
	await page.keyboard.up("Control");
	expect(await read(page, (s) => s.selection.shapeIds)).toEqual(["box0"]);
	// Picked alone, its group opens in the list to show it.
	await expect(page.locator("[data-layer-row][data-selected]")).toContainText("Box 0");
});

test("the street starter comes in groups", async ({ page }) => {
	await openEditor(page, "/template/neon-street");
	const groups = await read(page, (s) => s.doc.groups.length);
	expect(groups).toBeGreaterThan(40);
	await page.getByLabel("Search layers").fill("karaoke");
	// The street is kept in stretches, and a thing's group lies inside one of them.
	await expect(page.locator("[data-group-row]").first()).toContainText("By the stall");
	await expect(page.locator("[data-group-row]").filter({ hasText: "Karaoke" })).toBeVisible();
});

test("what's under another shape is reached by Alt+click, keys and the right-click menu", async ({
	page,
}) => {
	await openEditor(page);
	// Three squares on top of each other.
	await act(page, (s) =>
		s.openDoc({
			...s.doc,
			groups: [],
			animation: { ...s.doc.animation, tracks: [] },
			shapes: ["Bottom", "Middle", "Top"].map((name) => ({
				...s.doc.shapes[0],
				id: name,
				name,
				groupId: null,
				isHidden: false,
				isLocked: false,
				effects: [],
				follow: null,
				pattern: null,
				symmetry: { ...s.doc.shapes[0].symmetry, enabled: false },
				transform: { ...s.doc.shapes[0].transform, x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
				origin: [0, 0] as [number, number],
				fill: { kind: "solid" as const, color: "#ff0000" },
				surfaces: {},
				points: [
					{ id: "a", x: 40, y: 40, isDot: false, cornerRadius: null },
					{ id: "b", x: 140, y: 40, isDot: false, cornerRadius: null },
					{ id: "c", x: 140, y: 140, isDot: false, cornerRadius: null },
					{ id: "d", x: 40, y: 140, isDot: false, cornerRadius: null },
				],
				edges: [
					["a", "b"],
					["b", "c"],
					["c", "d"],
					["d", "a"],
				].map(([a, b]) => ({
					...s.doc.shapes[0].edges[0],
					id: a + b,
					a,
					b,
					handleA: null,
					handleB: null,
				})),
			})),
		}),
	);
	await page.keyboard.press("v");
	const at = await onCanvas(page, [90, 90]);
	const selected = () => read(page, (s) => s.selection.shapeIds);
	await page.mouse.click(at.x, at.y);
	expect(await selected()).toEqual(["Top"]);

	await page.keyboard.down("Alt");
	await page.mouse.click(at.x, at.y);
	expect(await selected()).toEqual(["Middle"]);
	await page.mouse.click(at.x, at.y);
	expect(await selected()).toEqual(["Bottom"]);
	await page.mouse.click(at.x, at.y);
	expect(await selected()).toEqual(["Top"]);
	// Nothing was copied by clicking.
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(3);

	// Alt + drag still moves a copy.
	await page.mouse.move(at.x, at.y);
	await page.mouse.down();
	await page.mouse.move(at.x + 40, at.y + 10, { steps: 4 });
	await page.mouse.up();
	await page.keyboard.up("Alt");
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(4);
	await page.keyboard.press("Control+z");
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(3);

	// Long enough after the last click that this one isn't the second of a double click.
	await page.waitForTimeout(700);
	await page.mouse.click(at.x, at.y);
	await page.keyboard.press("[");
	expect(await selected()).toEqual(["Middle"]);
	await page.keyboard.press("]");
	expect(await selected()).toEqual(["Top"]);

	await page.waitForTimeout(700);
	await page.mouse.click(at.x, at.y, { button: "right" });
	await page.getByRole("menuitem", { name: "Select under pointer" }).click();
	await page.getByRole("menuitem", { name: "Bottom" }).click();
	expect(await selected()).toEqual(["Bottom"]);
});

test("a clipping mask hides what's outside the bottom shape, and groups go inside groups", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) => s.openDoc({ ...s.doc, shapes: [], groups: [] }));
	const draw = async (key: string, from: [number, number], to: [number, number]) => {
		await page.keyboard.press(key);
		const start = await onCanvas(page, from);
		const end = await onCanvas(page, to);
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await page.mouse.move(end.x, end.y, { steps: 5 });
		await page.mouse.up();
	};
	await draw("o", [150, 150], [350, 350]);
	await draw("r", [60, 200], [300, 300]);
	await draw("r", [200, 60], [300, 300]);
	await page.keyboard.press("v");
	await act(page, (s) =>
		s.commit((doc) => {
			for (const shape of doc.shapes) {
				shape.fill = { kind: "solid", color: "#ff0000" };
			}
		}),
	);
	await page.keyboard.press("Control+a");
	await page.keyboard.press("Control+Alt+m");
	expect(await read(page, (s) => s.doc.groups.map((group) => group.isClipped))).toEqual([true]);
	await expect(page.locator("[data-layer-row]").filter({ hasText: "mask" })).toContainText(
		"Ellipse",
	);

	// What the mask cuts away can't be clicked; what it leaves can, and takes the group.
	await page.keyboard.press("Escape");
	const cut = await onCanvas(page, [75, 250]);
	await page.mouse.click(cut.x, cut.y);
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(0);
	await page.waitForTimeout(700);
	const kept = await onCanvas(page, [200, 250]);
	await page.mouse.click(kept.x, kept.y);
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(3);

	// The two rectangles as a group of their own, inside the clipped one.
	await act(page, (s) => s.select({ shapeIds: s.doc.shapes.slice(1).map((shape) => shape.id) }));
	await page.locator("canvas").first().hover();
	await page.keyboard.press("Control+g");
	const tree = () =>
		read(page, (s) =>
			s.doc.groups.map((group) => [
				group.name,
				s.doc.groups.find((other) => other.id === group.parentId)?.name ?? null,
			]),
		);
	expect(await tree()).toEqual([
		["Group 1", null],
		["Group 2", "Group 1"],
	]);
	await expect(page.locator("[data-group-row]")).toHaveCount(2);

	// A copy of the whole brings its inner group and its mask along.
	await page.keyboard.press("Escape");
	await page.waitForTimeout(700);
	await page.mouse.click(kept.x, kept.y);
	await page.keyboard.press("Control+d");
	expect(await tree()).toEqual([
		["Group 1", null],
		["Group 2", "Group 1"],
		["Group 1 copy", null],
		["Group 2", "Group 1 copy"],
	]);
	expect(await read(page, (s) => s.doc.groups.filter((group) => group.isClipped).length)).toBe(2);

	// Ungroup takes the outer group apart and leaves the inner one; release keeps the group.
	await page.keyboard.press("Control+Shift+g");
	expect((await tree()).at(-1)).toEqual(["Group 2", null]);
	await page.keyboard.press("Control+z");
	await page.keyboard.press("Control+a");
	await page.keyboard.press("Control+Alt+Shift+m");
	expect(await read(page, (s) => s.doc.groups.some((group) => group.isClipped))).toBe(false);
	expect(await read(page, (s) => s.doc.groups.length)).toBe(4);
});

test("a double click steps into a group, where only its shapes are picked and new ones join it", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes = [];
			doc.groups = [];
			doc.animation.tracks = [];
		}),
	);
	const draw = async (key: string, x: number, y: number) => {
		await page.keyboard.press(key);
		const from = await onCanvas(page, [x, y]);
		const to = await onCanvas(page, [x + 80, y + 80]);
		await page.mouse.move(from.x, from.y);
		await page.mouse.down();
		await page.mouse.move(to.x, to.y, { steps: 4 });
		await page.mouse.up();
	};
	await draw("r", 60, 60);
	await draw("o", 160, 60);
	await draw("r", 60, 200);
	await draw("o", 300, 300);
	await page.keyboard.press("v");
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes.forEach((shape, at) => {
				shape.name = ["A", "B", "C", "D"][at];
				shape.fill = { kind: "solid", color: "#ff5577" };
			});
		}),
	);
	const pick = (count: number) =>
		act(
			page,
			(s, count) =>
				s.select({
					shapeIds: s.doc.shapes.slice(0, count).map((shape) => shape.id),
					editingId: null,
					pointIds: [],
					edgeIds: [],
					surfaceKeys: [],
				}),
			count,
		);
	// A and B in a group, that group and C in another; D is loose.
	await pick(2);
	await page.keyboard.press("Control+g");
	await pick(3);
	await page.keyboard.press("Control+g");
	await page.keyboard.press("Escape");
	const now = () =>
		read(page, (s) => ({
			inside: s.doc.groups.find((group) => group.id === s.enteredGroupId)?.name ?? null,
			selected: s.selection.shapeIds
				.map((id) => s.doc.shapes.find((shape) => shape.id === id)?.name)
				.sort(),
			isEditing: s.selection.editingId !== null,
		}));
	const a = await onCanvas(page, [100, 100]);
	const c = await onCanvas(page, [100, 240]);
	const d = await onCanvas(page, [340, 340]);
	const nothing = await onCanvas(page, [450, 60]);

	// A click takes the outer group; a double click steps into it and takes the inner one.
	await page.mouse.click(a.x, a.y);
	expect(await now()).toEqual({ inside: null, selected: ["A", "B", "C"], isEditing: false });
	await page.waitForTimeout(700);
	await page.mouse.dblclick(a.x, a.y);
	expect(await now()).toEqual({ inside: "Group 2", selected: ["A", "B"], isEditing: false });
	await expect(page.getByRole("button", { name: "Exit group" })).toBeVisible();

	// A click on what's outside steps out and takes it.
	await page.waitForTimeout(700);
	await page.mouse.click(d.x, d.y);
	expect(await now()).toEqual({ inside: null, selected: ["D"], isEditing: false });
	await page.waitForTimeout(700);
	await page.mouse.dblclick(a.x, a.y);
	expect((await now()).inside).toBe("Group 2");
	// What's inside is picked by itself.
	await page.waitForTimeout(700);
	await page.mouse.click(c.x, c.y);
	expect(await now()).toEqual({ inside: "Group 2", selected: ["C"], isEditing: false });

	// One more double click goes into the inner group, and another into the shape's points.
	await page.waitForTimeout(700);
	await page.mouse.dblclick(a.x, a.y);
	expect(await now()).toEqual({ inside: "Group 1", selected: ["A"], isEditing: false });
	await page.waitForTimeout(700);
	await page.mouse.dblclick(a.x, a.y);
	expect(await now()).toEqual({ inside: "Group 1", selected: ["A"], isEditing: true });
	await page.keyboard.press("Escape");
	expect(await now()).toEqual({ inside: "Group 1", selected: ["A"], isEditing: false });

	// A shape drawn in here is in this group.
	await draw("r", 380, 100);
	await page.keyboard.press("v");
	expect(
		await read(page, (s) => {
			const made = s.doc.shapes.find((shape) => shape.name === "Rectangle");
			return s.doc.groups.find((group) => group.id === made?.groupId)?.name;
		}),
	).toBe("Group 1");

	// Escape: one group out at a time, leaving the group just left selected.
	await page.keyboard.press("Escape");
	expect(await now()).toEqual({
		inside: "Group 2",
		selected: ["A", "B", "Rectangle"],
		isEditing: false,
	});
	// A click on nothing steps all the way out.
	await page.waitForTimeout(700);
	await page.mouse.click(nothing.x, nothing.y);
	expect((await now()).inside).toBeNull();

	// Picking a layer outside the group steps out of it.
	await page.waitForTimeout(700);
	await page.mouse.dblclick(a.x, a.y);
	expect((await now()).inside).toBe("Group 2");
	await page.getByRole("button", { name: "D", exact: true }).click();
	expect(await now()).toEqual({ inside: null, selected: ["D"], isEditing: false });
});

test("a whole group has an opacity, a blend and effects of its own", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) => {
		const shapes = s.doc.shapes;
		s.select({ ...s.selection, shapeIds: [shapes[0].id, shapes[1].id] });
	});
	await page.locator("canvas").first().hover();
	await page.keyboard.press("Control+g");
	// The whole group is selected: the inspector is about the group.
	await openTab(page, "Style");
	const opacity = page.getByRole("textbox", { name: "Opacity" }).first();
	await opacity.fill("40");
	await opacity.press("Enter");
	await opacity.blur();
	await openTab(page, "Effects");
	await page.getByRole("button", { name: "Add effect" }).first().click();
	await page.getByRole("menuitem", { name: /Spin/ }).click();
	const [group] = await read(page, (s) => s.doc.groups);
	expect(group.opacity).toBeCloseTo(0.4);
	expect(group.effects.map((effect) => effect.kind)).toEqual(["spin"]);
	// The shapes themselves are untouched.
	expect(await read(page, (s) => s.doc.shapes.slice(-2).map((shape) => shape.opacity))).toEqual([
		1, 1,
	]);
	expect(
		await read(page, (s) => s.doc.shapes.slice(-2).map((shape) => shape.effects.length)),
	).toEqual([0, 0]);

	// A group's panel is the group's alone; its button steps in with every shape in it selected.
	const panel = page.locator("aside");
	await expect(panel.getByText("Symmetry", { exact: true })).toBeHidden();
	await openTab(page, "Style");
	await expect(panel.getByRole("switch", { name: "Stroke" })).toHaveCount(0);
	await openTab(page, "Shape");
	await panel.getByRole("button", { name: "Select shapes inside" }).click();
	expect(await read(page, (s) => [s.selection.shapeIds.length, s.enteredGroupId !== null])).toEqual(
		[2, true],
	);
	await openTab(page, "Style");
	await expect(panel.getByRole("switch", { name: "Stroke" })).toBeVisible();
	await expect(panel.getByText(`In ${group.name}`)).toBeVisible();
	await openTab(page, "Effects");
	const counts = () =>
		read(page, (s) =>
			s.doc.shapes.filter((shape) => shape.groupId !== null).map((shape) => shape.effects.length),
		);
	const before = await counts();
	await page.getByRole("button", { name: "Add effect" }).first().click();
	await page.getByRole("menuitem", { name: /Pulse/ }).click();
	expect(await counts()).toEqual(before.map((count) => count + 1));
	expect((await read(page, (s) => s.doc.groups))[0].effects).toHaveLength(1);
	// Select all, stepped in, is everything in the group and nothing else.
	await page.locator("canvas").first().hover();
	await act(page, (s) => s.select({ ...s.selection, shapeIds: [s.selection.shapeIds[0]] }));
	await page.keyboard.press("Control+a");
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(2);
	expect(await read(page, (s) => s.doc.shapes.length)).toBeGreaterThan(2);
});

test("outline view, solo, hiding and locking by key, and selecting what shapes share", async ({
	page,
}) => {
	await openEditor(page);
	const names = () =>
		read(page, (s) =>
			s.selection.shapeIds.map((id) => s.doc.shapes.find((shape) => shape.id === id)?.name),
		);
	await page.locator("canvas").first().hover();
	const inside = await onCanvas(page, [256, 180]);

	// Outline view: nothing is filled, so a click inside the gem's facets finds no fill to take.
	await page.keyboard.press("Alt+o");
	expect(await read(page, (s) => s.preferences.showsOutlines)).toBe(true);
	await page.mouse.click(inside.x, inside.y);
	expect(await names()).toEqual([]);
	await page.getByRole("button", { name: "Outline view" }).click();
	expect(await read(page, (s) => s.preferences.showsOutlines)).toBe(false);
	await page.waitForTimeout(650);
	await page.mouse.click(inside.x, inside.y);
	expect(await names()).toEqual(["Gem"]);

	// Solo: only the gem is on the canvas, so a click beside it finds nothing; the document is untouched.
	await page.keyboard.press("Alt+s");
	expect(await read(page, (s) => s.soloIds?.length)).toBe(1);
	expect(await read(page, (s) => s.doc.shapes.filter((shape) => shape.isHidden).length)).toBe(0);
	const beside = await onCanvas(page, [200, 360]);
	await page.waitForTimeout(650);
	await page.mouse.click(beside.x, beside.y);
	expect(await names()).toEqual([]);
	await page.getByRole("button", { name: "Solo" }).click();
	expect(await read(page, (s) => s.soloIds)).toBeNull();
	await page.waitForTimeout(650);
	await page.mouse.click(beside.x, beside.y);
	expect(await names()).toEqual(["Halftone"]);

	// Hide others and show all, each one undo step.
	const total = await read(page, (s) => s.doc.shapes.length);
	const steps = await read(page, (s) => s.past.length);
	await page.keyboard.press("Alt+Shift+h");
	expect(await read(page, (s) => s.doc.shapes.filter((shape) => shape.isHidden).length)).toBe(
		total - 1,
	);
	expect(await read(page, (s) => s.past.length)).toBe(steps + 1);
	await page.keyboard.press("Control+Alt+h");
	expect(await read(page, (s) => s.doc.shapes.filter((shape) => shape.isHidden).length)).toBe(0);
	await page.keyboard.press("Alt+l");
	expect(await read(page, (s) => s.doc.shapes.filter((shape) => shape.isLocked).length)).toBe(1);
	await page.keyboard.press("Control+Alt+l");
	expect(await read(page, (s) => s.doc.shapes.filter((shape) => shape.isLocked).length)).toBe(0);

	// Select same fill: the four sparks share one.
	await act(page, (s) =>
		s.select({
			...s.selection,
			shapeIds: [s.doc.shapes.find((shape) => shape.name === "Spark 1")?.id ?? ""],
		}),
	);
	await page.getByRole("menuitem", { name: "Select", exact: true }).click();
	await page.getByRole("menuitem", { name: "Select same" }).click();
	await page.getByRole("menuitem", { name: "Fill", exact: true }).click();
	expect((await names()).sort()).toEqual(["Spark 1", "Spark 2", "Spark 3", "Spark 4"]);
});

test("a shape in a group that an effect has turned still follows the pointer", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes = [];
			doc.groups = [];
			doc.animation.tracks = [];
		}),
	);
	const rectangle = async (x: number, y: number) => {
		await page.keyboard.press("r");
		const from = await onCanvas(page, [x, y]);
		const to = await onCanvas(page, [x + 60, y + 60]);
		await page.mouse.move(from.x, from.y);
		await page.mouse.down();
		await page.mouse.move(to.x, to.y, { steps: 3 });
		await page.mouse.up();
	};
	await rectangle(100, 100);
	await rectangle(300, 100);
	await page.keyboard.press("v");
	// Grouped, with a spin a quarter of the way round at the playhead.
	await act(page, (s) =>
		s.commit((doc) => {
			doc.groups.push({
				id: "g",
				name: "Pair",
				parentId: null,
				isClipped: false,
				opacity: 1,
				blend: "normal",
				transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
				follow: null,
				pattern: null,
				effects: [
					{
						id: "spin",
						kind: "spin",
						enabled: true,
						amount: 1,
						cycleCount: 1,
						phase: 0,
						angle: 90,
						waveLength: 120,
					},
				],
			});
			for (const shape of doc.shapes) {
				shape.groupId = "g";
				shape.fill = { kind: "solid", color: "#ff3366" };
			}
		}),
	);
	await act(page, (s) => s.setTime(s.doc.animation.duration / 4));
	await act(page, (s) => s.enterGroup("g"));
	await act(page, (s) => s.select({ ...s.selection, shapeIds: [s.doc.shapes[0].id] }));
	// The first rectangle is drawn a quarter turn round the pair's middle: at (230, 30).
	const grab = await onCanvas(page, [230, 30]);
	const drop = await onCanvas(page, [230, 70]);
	await page.mouse.move(grab.x, grab.y);
	await page.mouse.down();
	await page.mouse.move(grab.x, (grab.y + drop.y) / 2, { steps: 2 });
	await page.mouse.move(drop.x, drop.y, { steps: 2 });
	await page.mouse.up();
	// It went where the pointer took it: down the page by 40, so a click there finds it, and
	// one where it was finds nothing.
	const picked = () => read(page, (s) => s.selection.shapeIds.length);
	await page.waitForTimeout(650);
	const empty = await onCanvas(page, [20, 480]);
	await page.mouse.click(empty.x, empty.y);
	await act(page, (s) => s.enterGroup("g"));
	expect(await picked()).toBe(0);
	await page.waitForTimeout(650);
	const there = await onCanvas(page, [230, 95]);
	await page.mouse.click(there.x, there.y);
	expect(await picked()).toBe(1);
	expect(await read(page, (s) => s.selection.shapeIds[0] === s.doc.shapes[0].id)).toBe(true);
});

test("a group's opacity takes keyframes, shows in the timeline, and goes with the group", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) =>
		s.select({
			...s.selection,
			shapeIds: s.doc.shapes
				.filter((shape) => ["Gem", "Halftone"].includes(shape.name))
				.map((shape) => shape.id),
		}),
	);
	await page.locator("canvas").first().hover();
	await page.keyboard.press("Control+g");
	await openTab(page, "Style");
	await page.getByRole("button", { name: "Animate group opacity" }).click();
	await act(page, (s) => s.setTime(1.5));
	const opacity = page.getByRole("textbox", { name: "Opacity" }).first();
	await opacity.fill("20");
	await opacity.press("Enter");
	await opacity.blur();
	const keys = () =>
		read(page, (s) =>
			s.doc.animation.tracks
				.filter((track) => s.doc.groups.some((group) => group.id === track.shapeId))
				.map((track) => track.keys.map((key) => [key.time, key.value])),
		);
	// A second keyframe at the playhead; the group's own opacity is left as it was.
	expect(await keys()).toEqual([
		[
			[0, 1],
			[1.5, 0.2],
		],
	]);
	expect(await read(page, (s) => s.doc.groups[0].opacity)).toBe(1);
	// Halfway between them the field shows the value in between.
	await act(page, (s) => s.setTime(0.75));
	await expect(opacity).toHaveValue("60");
	// The group has a row of its own in the timeline.
	const timeline = page.getByRole("region", { name: "Timeline" });
	await expect(timeline.getByRole("button", { name: "Group 1" })).toBeVisible();
	await expect(timeline.getByText("Opacity")).toBeVisible();
	// Ungrouped, its keyframes go with it; undo brings both back.
	await page.locator("canvas").first().hover();
	await page.keyboard.press("Control+Shift+g");
	expect(await keys()).toEqual([]);
	await page.keyboard.press("Control+z");
	expect((await keys())[0]).toHaveLength(2);
});

test("a group's position, rotation and scale take keyframes and move its shapes as one", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) =>
		s.select({
			...s.selection,
			shapeIds: s.doc.shapes
				.filter((shape) => ["Gem", "Halftone"].includes(shape.name))
				.map((shape) => shape.id),
		}),
	);
	await page.locator("canvas").first().hover();
	await page.keyboard.press("Control+g");
	await page.getByRole("button", { name: "Animate group rotation" }).click();
	await act(page, (s) => s.setTime(1.5));
	const rotation = page.getByRole("textbox", { name: "Rotation" }).first();
	await rotation.fill("90");
	await rotation.press("Enter");
	await rotation.blur();
	const tracks = () =>
		read(page, (s) =>
			s.doc.animation.tracks
				.filter((track) => s.doc.groups.some((group) => group.id === track.shapeId))
				.map((track) => [track.property, track.keys.map((key) => [key.time, key.value])]),
		);
	expect(await tracks()).toEqual([
		[
			"transform.rotation",
			[
				[0, 0],
				[1.5, 90],
			],
		],
	]);
	// The group's own value stays at rest: the keyframes hold the turn.
	expect(await read(page, (s) => s.doc.groups[0].transform.rotation)).toBe(0);
	await act(page, (s) => s.setTime(0.75));
	await expect(rotation).toHaveValue(/^45/);
	const timeline = page.getByRole("region", { name: "Timeline" });
	await expect(timeline.getByText("Rotation")).toBeVisible();
	// Without keyframes a value is the group's own, and undo takes it back.
	const x = page.getByRole("textbox", { name: "X" }).first();
	await x.fill("24");
	await x.press("Enter");
	await x.blur();
	expect(await read(page, (s) => s.doc.groups[0].transform.x)).toBe(24);
	await page.locator("canvas").first().hover();
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.groups[0].transform.x)).toBe(0);
});
