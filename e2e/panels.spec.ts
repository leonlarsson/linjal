import type { Page } from "@playwright/test";

import {
	act,
	expect,
	goToPage,
	kindInHand,
	onCanvas,
	openEditor,
	openMore,
	openTab,
	panelTab,
	patternKind,
	pickExample,
	pickPatternKind,
	read,
	searchSettings,
	showsAllPatternSettings,
	test,
	unfold,
} from "./editor";

/** The pattern the patterns page keeps in this browser, as its link, and what it holds. */
const keptPattern = async (page: Page) => {
	const link = await page.evaluate(
		() =>
			Object.entries(window.localStorage).find(([key]) => key.endsWith(":patternPage"))?.[1] ?? "",
	);
	const held = link ? JSON.parse(Buffer.from(link, "base64url").toString()) : null;

	return {
		link,
		pattern: held?.pattern as Record<string, unknown> | undefined,
		motion: held?.motion as { tracks: { property: string }[] } | undefined,
	};
};

/** Waits for the patterns page with nothing after its address. */
const onCleanPatternsPage = (page: Page, path = "/patterns/editor") =>
	page.waitForURL((url) => url.pathname === path && url.hash === "");

/** The patterns page on a kind with no lists or borders of its own: a first visit's can be any. */
const openTriangles = async (page: Page) => {
	const picture = { v: 3, pattern: { kind: "triangles" }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	expect(await keptPattern(page)).toMatchObject({ pattern: { kind: "triangles" } });
};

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

test("a text is found by the words it says", async ({ page }) => {
	await openEditor(page, "/template/neon-street");
	const total = await read(page, (s) => s.doc.shapes.length);
	await page.keyboard.press("Control+f");
	await page.keyboard.type("grilled");
	await expect(page.getByText(`1 of ${total}`)).toBeVisible();
	const row = page.locator("[data-layer-row]").filter({ hasText: "Fish words" }).first();
	await expect(row).toBeVisible();
	// Its row says the words beside the name, and gives them up before it spills when narrow.
	await expect(row.locator("[data-layer-words]")).toHaveText("GRILLED EEL");
	await act(page, (s) => s.setPreferences({ sidePanelWidth: 200 }));
	expect(await row.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(
		true,
	);
	// The command palette finds it the same way.
	await page.getByLabel("Search layers").blur();
	await page.keyboard.press("Control+k");
	await page.keyboard.type("grilled eel");
	await expect(page.getByRole("option", { name: /Fish words/ })).toBeVisible();
});

test("the layers are searched by name", async ({ page }) => {
	await openEditor(page, "/template/neon-street");
	const total = await read(page, (s) => s.doc.shapes.length);
	const named = await read(
		page,
		(s) => s.doc.shapes.filter((shape) => shape.name.toLowerCase().includes("lantern")).length,
	);
	// Only the rows in view are drawn, however many shapes there are.
	expect(await page.locator("[data-layer-row]").count()).toBeLessThan(80);

	await page.keyboard.press("Control+f");
	await expect(page.getByLabel("Search layers")).toBeFocused();
	await page.keyboard.type("lantern");
	await expect(page.getByText(`${named} of ${total}`)).toBeVisible();
	await page.getByRole("button", { name: "Select matching layers" }).click();
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(named);

	await page.getByLabel("Search layers").press("Escape");
	await expect(page.getByLabel("Search layers")).toHaveValue("");
});

test("the inspector is searched by section and by setting", async ({ page }) => {
	await openEditor(page, "/template/neon-street");
	await act(page, (s) => {
		const shape = s.doc.shapes.find((candidate) => candidate.name === "Karaoke tubes");
		s.select({ ...s.selection, shapeIds: shape ? [shape.id] : [] });
	});
	const inspector = page.locator("aside");
	// One search over every tab: Glow is in Style, Rotation in Shape.
	await searchSettings(page, "glow");
	await expect(inspector.getByText("Radius", { exact: true }).first()).toBeVisible();
	await expect(inspector.getByText("Rotation", { exact: true })).toBeHidden();

	await searchSettings(page, "rotation");
	await expect(inspector.getByText("Rotation", { exact: true })).toBeVisible();
	await expect(inspector.getByText("Position", { exact: true })).toBeHidden();

	await searchSettings(page, "zzzz");
	await expect(page.getByText("No matching settings.")).toBeVisible();
	// Emptied and left, the search gives the row back to the name, and the open tab is as it was.
	await searchSettings(page, "");
	await page.keyboard.press("Escape");
	await expect(page.getByRole("button", { name: "Search settings" })).toBeVisible();
	await expect(inspector.getByText("Position", { exact: true })).toBeVisible();
});

test("a layer's row says whether it has keyframes or effects, and a folded group's says it for what's inside", async ({
	page,
}) => {
	await openEditor(page);
	// Two shapes: one with a keyframe, one with an effect.
	const ids = await read(page, (s) => s.doc.shapes.slice(0, 2).map((shape) => shape.id));
	await act(
		page,
		(s, [first, second]: string[]) =>
			s.openDoc({
				...s.doc,
				shapes: s.doc.shapes
					.filter((shape) => shape.id === first || shape.id === second)
					.map((shape) => ({
						...shape,
						name: shape.id === first ? "Keyed" : "Looped",
						effects:
							shape.id === first
								? []
								: s.doc.shapes
										.flatMap((one) => one.effects)
										.slice(0, 1)
										.map((one) => ({ ...one, enabled: true })),
					})),
				animation: {
					...s.doc.animation,
					tracks: [
						{
							id: "t",
							shapeId: first,
							property: "opacity",
							keys: [{ id: "k", time: 0, value: 1, ease: "linear" }],
						},
					],
				},
			}),
		ids,
	);
	const rows = page.locator("[data-layer-row]");
	const markOf = (name: string) => rows.filter({ hasText: name }).getByRole("img");
	await expect(markOf("Keyed")).toHaveAccessibleName("Keyframes");
	await expect(markOf("Looped")).toHaveAccessibleName("Effects");
	// Grouped, the group itself has neither; folded, its row speaks for both.
	await page.keyboard.press("Control+a");
	await page.keyboard.press("Control+g");
	const group = page.locator("[data-group-row]");
	const groupId = await read(page, (s) => s.doc.groups[0].id);
	await act(page, (s, id) => s.setGroupUnfolded(id as string, true), groupId);
	await expect(rows).toHaveCount(3);
	await expect(group.getByRole("img")).toHaveCount(0);
	await act(page, (s, id) => s.setGroupUnfolded(id as string, false), groupId);
	await expect(rows).toHaveCount(1);
	await expect(group.getByRole("img")).toHaveAccessibleName("Keyframes and effects in this group");
});

test("the command palette runs commands and finds layers", async ({ page }) => {
	await openEditor(page, "/template/neon-street");
	const box = page.getByRole("combobox");
	await page.keyboard.press("Control+k");
	await expect(box).toBeFocused();
	await box.fill("crop to");
	// The command, then the settings of that name.
	await expect(page.getByRole("option")).toHaveCount(2);
	await page.keyboard.press("Enter");
	// The command runs once the palette has closed.
	await expect.poll(() => read(page, (s) => s.preferences.cropsToArtboard)).toBe(true);
	expect(await read(page, (s) => s.dialog)).toBe(null);

	await page.getByRole("button", { name: "Search commands" }).click();
	await expect(box).toBeFocused();
	await box.fill("karaoke tubes");
	await expect(page.getByRole("option")).toHaveCount(2);
	await page.keyboard.press("Enter");
	await expect
		.poll(() =>
			read(page, (s) => s.doc.shapes.find((shape) => shape.id === s.selection.shapeIds[0])?.name),
		)
		.toBe("Karaoke tubes");

	// A setting is found from the palette: the inspector's search shows it, whichever tab it's on.
	await openTab(page, "Shape");
	await page.getByRole("button", { name: "Search commands" }).click();
	await box.fill("trim");
	await page.getByRole("option", { name: "Find “trim” in settings" }).click();
	const inspector = page.locator("aside");
	await expect(inspector.getByPlaceholder("Search settings")).toHaveValue("trim");
	await expect(inspector.getByText("Trim", { exact: true }).first()).toBeVisible();

	// A group is found by its name too, and picked whole.
	await page.keyboard.press("Control+k");
	await box.fill("near street");
	const option = page.getByRole("option", { name: "Near street" });
	await expect(option.first()).toContainText("Group");
	await page.keyboard.press("Enter");
	await expect.poll(() => read(page, (s) => s.selection.shapeIds.length)).toBeGreaterThan(10);
	await expect(page.locator("[data-group-row][data-selected]")).toContainText("Near street");
});

test("a first visit gets the start page, and the save status follows the work", async ({
	page,
}) => {
	await openEditor(page, "/", true);
	// The start page, with no document behind it: of the menus File alone.
	const screen = page.locator("[data-home]");
	await expect(screen).toContainText("Templates");
	await expect(page.getByRole("menubar").getByRole("menuitem")).toHaveText(["File"]);
	await expect(page.getByRole("link", { name: "Support Linjal" })).toHaveAttribute(
		"href",
		/buymeacoffee\.com/,
	);

	await screen.getByRole("button", { name: "New Video artboard, 1280 × 720" }).click();
	await expect(screen).toBeHidden();
	expect(await read(page, (s) => [s.doc.width, s.doc.height, s.doc.shapes.length])).toEqual([
		1280, 720, 0,
	]);

	await act(page, (s) =>
		s.commit((doc) => {
			doc.name = "Mine";
		}),
	);
	await expect(page.getByRole("button", { name: "Autosaved" })).toBeVisible();

	// Back again later: the work is there, and nobody asks what to make.
	await page.waitForTimeout(600);
	await openEditor(page, "/editor", true);
	expect(await read(page, (s) => s.doc.name)).toBe("Mine");
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect(page.locator("[data-home]")).toHaveCount(0);

	// Closed, it's still kept, and the start page shows it first.
	await page.getByRole("menuitem", { name: "File" }).click();
	await page.getByRole("menuitem", { name: "Close" }).click();
	await expect(screen.getByRole("heading", { level: 1 })).toHaveText("Mine");
	await screen.getByRole("button", { name: "Continue" }).click();
	await expect.poll(() => read(page, (s) => [s.isHome, s.doc.name])).toEqual([false, "Mine"]);
});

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
	// The kinds are pictures to pick from: layers are several shapes.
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
	// The inspector throws it again, in one step that undoes.
	const height = () => read(page, (s) => s.doc.shapes.at(-1)?.points[1].y);
	const first = await height();
	await page.getByRole("button", { name: "Shuffle" }).click();
	expect(await height()).not.toBe(first);
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(before + layers);
	await page.getByRole("button", { name: "Undo" }).click();
	expect(await height()).toBe(first);
	// Change pattern opens the dialog on its settings, and Update replaces what's in the group.
	// (The panel's own button: the tool rail's says the same.)
	await page.getByRole("button", { name: "Change pattern…" }).filter({ hasText: "Change" }).click();
	await expect(patternKind(page, "Peaks")).toHaveAttribute("aria-pressed", "true");
	await pickPatternKind(page, "Tilings", "Squares");
	await expect.poll(made).toBe(1);
	// A mesh's lines have a width and a style of their own.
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
	// Gradient is under All: Simple, where the dialog starts, leaves it out.
	await showsAllPatternSettings(page);
	await openEditor(page);
	await act(page, (s) => s.setDialog("pattern"));
	await page.getByRole("combobox", { name: "Gradient" }).click();
	await page.getByRole("option", { name: "Conic" }).click();
	await page.getByRole("button", { name: "Add", exact: true }).click();
	const fill = () => read(page, (s) => s.doc.shapes.at(-1)?.fill);
	expect(await fill()).toMatchObject({ kind: "conic", gradientTurns: 0, perSurface: {} });
	// The Style tab has it as an ordinary conic gradient.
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
	// It opens set to go inside; another place is picked and Inside again.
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

test("the New screen shows every template, and a double click on a size starts it", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) => s.setDialog("new"));
	const pictures = page.getByRole("dialog").locator("img");
	expect(await pictures.count()).toBeGreaterThan(1);
	await expect
		.poll(() =>
			pictures.evaluateAll((all) =>
				all.every((picture) => (picture as HTMLImageElement).naturalWidth > 0),
			),
		)
		.toBe(true);

	// A double click on a size starts it at once, and the screen goes.
	await page
		.getByRole("dialog")
		.getByRole("button", { name: /Sprite/ })
		.dblclick();
	await expect(page.getByRole("dialog")).toBeHidden();
	expect(await read(page, (s) => [s.doc.width, s.doc.shapes.length])).toEqual([64, 0]);
});

test("several documents are kept: starting another loses nothing", async ({ page }) => {
	await openEditor(page, "/", true);
	const home = page.locator("[data-home]");
	const screen = page.getByRole("dialog");
	await home.getByRole("button", { name: "New", exact: true }).click();
	await expect(home).toBeHidden();

	// Named from the top bar, and changed: it's kept.
	await page.getByRole("button", { name: "Untitled" }).click();
	await page.getByLabel("Document name").fill("First");
	await page.getByLabel("Document name").press("Enter");
	await expect.poll(() => read(page, (s) => s.doc.name)).toBe("First");
	const firstId = await read(page, (s) => s.doc.id);

	// Another one is started over it, with no question asked.
	await act(page, (s) => s.setDialog("new"));
	await expect(screen).toContainText("First");
	await screen.getByRole("button", { name: /Video/ }).click();
	await screen.getByRole("button", { name: "Create" }).click();
	await expect(screen).toBeHidden();
	await act(page, (s) =>
		s.commit((doc) => {
			doc.name = "Second";
		}),
	);
	expect(await read(page, (s) => s.doc.id)).not.toBe(firstId);

	// Both are listed; the first opens again as it was.
	await act(page, (s) => s.setDialog("new"));
	await expect(screen).toContainText("Second");
	await expect(screen.locator("[data-open]")).toHaveCount(1);
	await screen.getByRole("button", { name: /^First/ }).click();
	await expect.poll(() => read(page, (s) => s.doc.id)).toBe(firstId);
	expect(await read(page, (s) => [s.doc.name, s.doc.width])).toEqual(["First", 512]);

	// Coming back later opens what was open last.
	await page.waitForTimeout(600);
	await openEditor(page, "/editor", true);
	expect(await read(page, (s) => s.doc.name)).toBe("First");

	// A copy, then deleting it after a question.
	await act(page, (s) => s.setDialog("new"));
	await screen.getByRole("button", { name: "Duplicate Second" }).click();
	await expect(screen).toContainText("Second copy");
	await screen.getByRole("button", { name: "Delete Second copy" }).click();
	await page.getByRole("button", { name: "Delete", exact: true }).click();
	await expect(screen).not.toContainText("Second copy");
	await expect(screen).toContainText("Second");
});

test("a document from before there were several is moved into its own slot", async ({ page }) => {
	await openEditor(page);
	const old = await read(page, (s) => ({ ...s.doc, id: "from-before", name: "From before" }));
	await page.evaluate((doc) => {
		localStorage.setItem("linjal:document", JSON.stringify(doc));
	}, old);
	await openEditor(page, "/", true);
	expect(await read(page, (s) => s.doc.name)).toBe("From before");
	expect(await page.evaluate(() => localStorage.getItem("linjal:document"))).toBe(null);
	await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("coming back shows the document that was open, and never another one first", async ({
	page,
}) => {
	await openEditor(page, "/template/neon-street");
	await act(page, (s) =>
		s.commit((doc) => {
			doc.name = "Mine";
		}),
	);
	const count = await read(page, (s) => s.doc.shapes.length);
	await page.waitForTimeout(700);

	// Watches the page from before the app starts: every frame, and every change to the page,
	// notes which document's name is on screen and where the artboard is drawn.
	await page.addInitScript(() => {
		const seen = { names: [] as string[], views: [] as string[], layerCounts: [] as string[] };
		Object.assign(globalThis, { __seen: seen });
		const note = (list: string[], value: string | null | undefined) => {
			if (value && list[list.length - 1] !== value) {
				list.push(value);
			}
		};
		const look = () => {
			note(seen.names, document.querySelector("header button[class*=docName]")?.textContent);
			note(seen.layerCounts, document.querySelector("[aria-label=Layers] header")?.textContent);
			const store = (globalThis as { __editorStore?: { getState: () => { view: unknown } } })
				.__editorStore;

			if (store && document.querySelector("canvas")) {
				note(seen.views, JSON.stringify(store.getState().view));
			}
		};
		new MutationObserver(look).observe(document, {
			childList: true,
			subtree: true,
			characterData: true,
		});
		const everyFrame = () => {
			look();
			requestAnimationFrame(everyFrame);
		};
		requestAnimationFrame(everyFrame);
	});
	await openEditor(page, "/editor", true);
	await page.waitForTimeout(500);
	const seen = await page.evaluate(
		() =>
			(globalThis as unknown as { __seen: Record<"names" | "views" | "layerCounts", string[]> })
				.__seen,
	);
	expect(seen.names).toEqual(["Mine"]);
	expect(seen.layerCounts).toEqual([`Layers${count}`]);
	// The artboard is where it stays from the first frame the canvas exists: no jump.
	expect(seen.views).toHaveLength(1);
	await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("preferences are searched, changed and reset in one window", async ({ page }) => {
	await openEditor(page);
	await page.keyboard.press("Control+,");
	const window = page.getByRole("dialog");
	await expect(window).toContainText("Preferences");
	// A page at a time, until something is searched for.
	await expect(window.getByText("Show New document")).toBeVisible();
	await expect(window.getByText("Snap to grid")).toHaveCount(0);
	await window.getByLabel("Search preferences").fill("snap");
	await expect(window.getByText("Snap to grid")).toBeVisible();
	await expect(window.getByText("Show New document")).toHaveCount(0);
	await window.getByRole("switch", { name: "Snap to grid" }).click();
	expect(await read(page, (s) => s.preferences.snapsToGrid)).toBe(true);

	await window.getByLabel("Search preferences").fill("zzz");
	await expect(window).toContainText("No matching settings.");
	await window.getByRole("button", { name: "Canvas" }).click();
	await window.getByRole("button", { name: "Reset Canvas" }).click();
	expect(await read(page, (s) => s.preferences.snapsToGrid)).toBe(false);
	await expect(window.getByRole("button", { name: "Reset Canvas" })).toBeDisabled();
});

test("the save status opens a menu, and saves only when asked to", async ({ page }) => {
	// A browser that can't write to files: Save downloads.
	await page.addInitScript(() => {
		Reflect.deleteProperty(window, "showSaveFilePicker");
		Reflect.deleteProperty(window, "showOpenFilePicker");
	});
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.name = "Mine";
		}),
	);
	let downloads = 0;
	page.on("download", () => downloads++);
	await page.getByRole("button", { name: "Autosaved" }).click();
	await expect(page.getByRole("menu")).toContainText("Saved in this browser as you work.");
	expect(downloads).toBe(0);
	const saving = page.waitForEvent("download");
	await page.getByRole("menuitem", { name: /^Save(?! as)/ }).click();
	expect((await saving).suggestedFilename()).toContain("Mine");
});

test("Save writes back to the file a document was saved to or opened from", async ({ page }) => {
	// Stand-ins for the browser's file pickers: they hand out real files, from the page's own
	// private folder, so nothing has to be clicked in a window of the browser's.
	await page.addInitScript(() => {
		const picks = { save: 0, open: 0 };
		const fileOf = async (name: string) =>
			(await navigator.storage.getDirectory()).getFileHandle(name, { create: true });
		Object.assign(window, {
			__picks: picks,
			showSaveFilePicker: async (options: { suggestedName: string }) => {
				picks.save += 1;

				return fileOf(options.suggestedName);
			},
			showOpenFilePicker: async () => {
				picks.open += 1;

				return [await fileOf("from-disk.linjal.json")];
			},
		});
	});
	await openEditor(page);
	const nameIn = (file: string) =>
		page.evaluate(async (name) => {
			try {
				const folder = await navigator.storage.getDirectory();
				const handle = await folder.getFileHandle(name);
				const text = await (await handle.getFile()).text();

				return text === "" ? null : (JSON.parse(text).name as string);
			} catch {
				// Not there yet, or being written right now.
				return null;
			}
		}, file);
	const picks = () =>
		page.evaluate(() => (window as unknown as { __picks: { save: number; open: number } }).__picks);
	// Renamed by its field in the top bar, like anyone would.
	const rename = async (name: string) => {
		await page.evaluate((next) => {
			const store = (
				globalThis as unknown as {
					__editorStore: {
						getState: () => { commit: (recipe: (doc: { name: string }) => void) => void };
					};
				}
			).__editorStore;
			store.getState().commit((doc) => {
				doc.name = next;
			});
		}, name);
	};
	await rename("First");
	await page.locator("canvas").first().hover();
	// The first Save asks where; the next goes to that same file without asking.
	await page.keyboard.press("Control+s");
	await expect.poll(() => nameIn("First.linjal.json")).toBe("First");
	await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeVisible();
	await rename("Second");
	await expect(page.getByRole("button", { name: "Autosaved" })).toBeVisible();
	await page.keyboard.press("Control+s");
	await expect.poll(() => nameIn("First.linjal.json")).toBe("Second");
	expect((await picks()).save).toBe(1);
	// The status says which file.
	await page.getByRole("button", { name: "Saved", exact: true }).click();
	await expect(page.getByRole("menu")).toContainText("Saved to First.linjal.json.");
	await page.keyboard.press("Escape");
	// After a reload Save still knows the file.
	await page.waitForTimeout(700);
	await page.reload();
	await page.waitForFunction(() => "__editorStore" in globalThis);
	await page.keyboard.press("Escape");
	await expect.poll(() => read(page, (s) => s.fileName)).toBe("First.linjal.json");
	await rename("Second, later");
	await page.locator("canvas").first().hover();
	await page.keyboard.press("Control+s");
	await expect.poll(() => nameIn("First.linjal.json")).toBe("Second, later");
	expect((await picks()).save).toBe(0);
	// Save as picks another file, and Save follows it there.
	await rename("Third");
	await page.keyboard.press("Control+Shift+s");
	await expect.poll(() => nameIn("Third.linjal.json")).toBe("Third");
	expect(await nameIn("First.linjal.json")).toBe("Second, later");
	// A document opened from a file is saved back to that file.
	await page.evaluate(async () => {
		const folder = await navigator.storage.getDirectory();
		const from = await folder.getFileHandle("Third.linjal.json");
		const text = (await (await from.getFile()).text()).replace('"Third"', '"On disk"');
		const to = await folder.getFileHandle("from-disk.linjal.json", { create: true });
		const writable = await to.createWritable();
		await writable.write(text);
		await writable.close();
	});
	await page.keyboard.press("Control+o");
	await expect.poll(() => read(page, (s) => s.doc.name)).toBe("On disk");
	await expect.poll(() => read(page, (s) => s.fileName)).toBe("from-disk.linjal.json");
	await rename("On disk, changed");
	await page.locator("canvas").first().hover();
	await page.keyboard.press("Control+s");
	await expect.poll(() => nameIn("from-disk.linjal.json")).toBe("On disk, changed");
	// With the preference off, Save downloads a copy and leaves the file alone.
	await act(page, (s) => s.setPreferences({ savesToSameFile: false }));
	await expect.poll(() => read(page, (s) => s.fileName)).toBeNull();
	await rename("Copy only");
	const saving = page.waitForEvent("download");
	await page.keyboard.press("Control+s");
	expect((await saving).suggestedFilename()).toContain("Copy-only");
	expect(await nameIn("from-disk.linjal.json")).toBe("On disk, changed");
	// Back on, Save knows the file again.
	await act(page, (s) => s.setPreferences({ savesToSameFile: true }));
	await expect.poll(() => read(page, (s) => s.fileName)).toBe("from-disk.linjal.json");
});

test("the timeline lists the selected shapes, folds their tracks and searches them", async ({
	page,
}) => {
	await openEditor(page);
	const timeline = page.getByRole("region", { name: "Timeline" });
	const shapeRows = timeline.locator("[data-shape]");
	// Nothing selected: every shape that moves.
	const all = await shapeRows.count();
	expect(all).toBeGreaterThan(3);

	// One selected: only it, and the way to the rest.
	await act(page, (s) =>
		s.select({
			...s.selection,
			shapeIds: [s.doc.shapes.find((shape) => shape.name === "Spark 4")?.id ?? ""],
		}),
	);
	await expect(shapeRows).toHaveCount(1);
	await expect(timeline.getByText("Rotation")).toBeVisible();

	// Its tracks fold away under its own row, which still shows their keyframes.
	await timeline.getByRole("button", { name: "Collapse tracks" }).click();
	await expect(timeline.getByText("Rotation")).toHaveCount(0);
	expect(await shapeRows.first().locator("[data-key-ids]").count()).toBeGreaterThan(0);
	await timeline.getByRole("button", { name: "Expand tracks" }).click();
	await expect(timeline.getByText("Rotation")).toBeVisible();

	// The rest come back by the button under the rows, or the switch beside the search.
	await timeline.getByRole("button", { name: /^Show \d+ more shapes?$/ }).click();
	await expect(shapeRows).toHaveCount(all);
	expect(await read(page, (s) => s.preferences.timelineShowsAll)).toBe(true);

	// A search keeps the rows that match, under their shapes.
	await timeline.getByRole("textbox", { name: "Search tracks" }).fill("rotation");
	await expect(timeline.getByText("Rotation").first()).toBeVisible();
	await expect(timeline.getByText("Scale X")).toHaveCount(0);
	await timeline.getByRole("textbox", { name: "Search tracks" }).fill("nothing like this");
	await expect(timeline.getByText(/No tracks match/)).toBeVisible();
});

test("keyframes of a move pasted onto another shape start from where that shape is", async ({
	page,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await openEditor(page);
	await act(page, (s) => {
		const [first, second] = s.doc.shapes;
		s.commit((doc) => {
			doc.animation.tracks = [
				{
					id: "move",
					shapeId: first.id,
					property: "transform.x",
					keys: [
						{ id: "k1", time: 0, value: first.transform.x, ease: "linear" },
						{ id: "k2", time: 1, value: first.transform.x + 80, ease: "linear" },
					],
				},
			];
			doc.shapes[1].transform.x = 300;
		});
		s.select({ ...s.selection, shapeIds: [first.id] });
		s.setSelectedKeyIds(["k1", "k2"]);
		s.setTime(0);

		return second.id;
	});
	const pasted = () =>
		read(page, (s) =>
			s.doc.animation.tracks
				.find((track) => track.shapeId === s.doc.shapes[1].id && track.property === "transform.x")
				?.keys.map((key) => [key.time, key.value]),
		);
	await page.locator("canvas").first().hover();
	// Tried again if another test's copy got onto the shared clipboard in between.
	await expect(async () => {
		await act(page, (s) => {
			s.select({ ...s.selection, shapeIds: [s.doc.shapes[0].id] });
			s.setSelectedKeyIds(["k1", "k2"]);
		});
		await page.keyboard.press("Control+c");
		await act(page, (s) => s.select({ ...s.selection, shapeIds: [s.doc.shapes[1].id] }));
		await page.keyboard.press("Control+v");
		await expect.poll(pasted, { timeout: 1500 }).toEqual([
			[0, 300],
			[1, 380],
		]);
	}).toPass({ timeout: 12000 });
});

test("the timeline draws only the shapes in view", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) => {
		s.setPreferences({ timelineShowsAll: true });
		s.commit((doc) => {
			const base = JSON.stringify(doc.shapes[0]);

			for (let i = 0; i < 200; i += 1) {
				const copy = JSON.parse(base);
				copy.id = `copy${i}`;
				copy.name = `Copy ${i}`;
				copy.groupId = null;
				doc.shapes.push(copy);
				doc.animation.tracks.push({
					id: `track${i}`,
					shapeId: copy.id,
					property: "transform.x",
					keys: [{ id: `key${i}`, time: 0, value: 0, ease: "linear" }],
				});
			}
		});
	});
	const timeline = page.getByRole("region", { name: "Timeline" });
	const lanes = timeline.locator("[data-shape]");
	expect(await lanes.count()).toBeLessThan(40);
	// Scrolled to the end, the last shapes are there, and the list is as tall as all of them.
	await timeline.getByRole("button", { name: "Copy 199" }).waitFor();
	await timeline
		.locator("[data-shape]")
		.first()
		.evaluate((lane) => {
			const scroller = lane.parentElement?.parentElement?.parentElement;

			if (scroller) {
				scroller.scrollTop = scroller.scrollHeight;
			}
		});
	await expect(timeline.getByRole("button", { name: "Copy 199" })).toHaveCount(0);
	await expect(timeline.getByRole("button", { name: "Ring" })).toBeVisible();
	expect(await lanes.count()).toBeLessThan(40);
});

test("pointing at a layer outlines it on the canvas", async ({ page }) => {
	await openEditor(page, "/template/neon-street");
	await page.keyboard.press("Control+f");
	await page.keyboard.type("karaoke frame");
	// The artwork and what's drawn over it are two canvases: look at both.
	const canvas = page.locator("canvas").first().locator("..");
	// The pointer somewhere that outlines nothing, and the picture as it is then.
	await page.mouse.move(5, 5);
	await page.waitForTimeout(200);
	const plain = (await canvas.screenshot()).toString("base64");
	const row = page.locator("[data-layer-row]").filter({ hasText: "Karaoke frame" });
	await row.hover();
	await page.waitForTimeout(200);
	const pointed = (await canvas.screenshot()).toString("base64");
	expect(pointed).not.toBe(plain);
	// Off the list again, the outline goes.
	await page.mouse.move(5, 5);
	await page.waitForTimeout(200);
	expect((await canvas.screenshot()).toString("base64")).toBe(plain);
});

test("a duplicated group keeps its own keyframes", async ({ page }) => {
	await openEditor(page, "/template/solar-system");
	// Earth rides its orbit without keyframes: give its group some of its own.
	await act(page, (s) =>
		s.commit((doc) => {
			const group = doc.groups.find((one) => one.name === "Earth");
			doc.animation.tracks.push({
				id: "earth-fade",
				shapeId: group?.id ?? "",
				property: "opacity",
				keys: [
					{ id: "fade-a", time: 0, value: 1, ease: "linear" },
					{ id: "fade-b", time: 10, value: 0.5, ease: "linear" },
				],
			});
		}),
	);
	await page
		.locator("[data-layer-row]")
		.filter({ hasText: /^Earth/ })
		.first()
		.click();
	await page.keyboard.press("Control+d");
	// The copy rides the same orbit.
	expect(
		await read(page, (s) =>
			s.doc.groups
				.filter((one) => one.name === "Earth" || one.name.startsWith("Earth copy"))
				.map((group) => group.follow?.lineId),
		),
	).toHaveLength(2);
	// Each group named after the planet, with how many keyframes each of its own tracks holds.
	const earths = () =>
		read(page, (s) =>
			s.doc.groups
				.filter((one) => one.name === "Earth" || one.name.startsWith("Earth copy"))
				.map((group) =>
					s.doc.animation.tracks
						.filter((track) => track.shapeId === group.id)
						.map((track) => `${track.property}:${track.keys.length}`)
						.join(),
				),
		);
	const [original, copy] = await earths();
	expect(original).not.toBe("");
	expect(copy).toBe(original);
	// Copy and paste carries them too.
	await page.keyboard.press("Control+c");
	await page.keyboard.press("Control+v");
	// Pasting waits a moment for the system's clipboard first.
	await expect.poll(earths).toEqual([original, original, original]);
});

test("keyframes are pasted back onto the document or a group, and from one group onto another", async ({
	page,
	context,
}) => {
	// Else Copy can't write to the clipboard, and what another test left there is pasted instead.
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await openEditor(page);
	const selectShape = (id: string) =>
		act(page, (s, one) => s.select({ ...s.selection, shapeIds: [one as string] }), id);
	// Two groups of one shape each, and a keyframe on the first, on its shape and on the background.
	const [firstId, secondId] = await read(page, (s) => s.doc.shapes.map((shape) => shape.id));
	await act(
		page,
		(s, ids: string[]) =>
			s.openDoc({
				...s.doc,
				shapes: s.doc.shapes
					.filter((shape) => ids.includes(shape.id))
					.map((shape) => ({ ...shape, effects: [] })),
				animation: { ...s.doc.animation, tracks: [] },
			}),
		[firstId, secondId],
	);

	for (const id of [firstId, secondId]) {
		await selectShape(id);
		await page.keyboard.press("Control+g");
	}

	const groupOf = (at: number) =>
		read(page, (s) => s.doc.shapes.map((shape) => shape.groupId)).then((ids) => ids[at]);
	const [group, otherGroup] = [await groupOf(0), await groupOf(1)];
	await act(
		page,
		(s, [groupId, shapeId]: (string | null)[]) =>
			s.commit((draft) => {
				const key = (id: string, value: number) => [
					{ id, time: 0, value, ease: "linear" as const },
				];
				draft.animation.tracks = [
					{ id: "a", shapeId: groupId ?? "", property: "opacity", keys: key("ka", 0.5) },
					{ id: "b", shapeId: shapeId ?? "", property: "stroke.width", keys: key("kb", 7) },
					{ id: "c", shapeId: "document", property: "background.patternSize", keys: key("kc", 9) },
				];
			}),
		[group, firstId],
	);
	const copyKey = async (id: string, time: number) => {
		await act(page, (s, key) => s.setSelectedKeyIds([key as string]), id);
		await page.keyboard.press("Control+c");
		await act(page, (s, at) => s.setTime(at as number), time);
	};
	const keysOf = () =>
		read(page, (s) =>
			s.doc.animation.tracks.map((track) => [
				track.shapeId,
				track.property,
				...track.keys.map((key) => key.value),
			]),
		);
	const doc = ["document", "background.patternSize", 9, 9];

	// The document's go back to the document, whatever is selected.
	await selectShape(secondId);
	await copyKey("kc", 1);
	await page.keyboard.press("Control+v");
	await expect.poll(keysOf).toContainEqual(doc);
	expect((await keysOf()).length).toBe(3);

	// A group's go back to it, and a shape's to the shape, with the group they're in selected.
	await selectShape(firstId);
	await copyKey("ka", 1);
	await page.keyboard.press("Control+v");
	await expect.poll(keysOf).toContainEqual([group, "opacity", 0.5, 0.5]);
	await copyKey("kb", 1);
	await page.keyboard.press("Control+v");
	await expect
		.poll(keysOf)
		.toEqual([[group, "opacity", 0.5, 0.5], [firstId, "stroke.width", 7, 7], doc]);

	// Onto another group, those it has a setting for: an opacity, but not a stroke's width.
	await selectShape(secondId);
	await copyKey("kb", 1);
	await page.keyboard.press("Control+v");
	await expect(page.getByText("Nothing pasted")).toBeVisible();
	await copyKey("ka", 1);
	await page.keyboard.press("Control+v");
	await expect.poll(keysOf).toContainEqual([otherGroup, "opacity", 0.5]);
	expect((await keysOf()).length).toBe(4);
});

test("drawn shapes are told apart by number, and one name names several", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.openDoc({ ...s.doc, shapes: [], animation: { ...s.doc.animation, tracks: [] } }),
	);
	await page
		.getByRole("button", { name: /Rectangle/ })
		.first()
		.click();

	for (const y of [100, 200, 300]) {
		const from = await onCanvas(page, [100, y]);
		const to = await onCanvas(page, [300, y + 50]);
		await page.mouse.move(from.x, from.y);
		await page.mouse.down();
		await page.mouse.move(to.x, to.y, { steps: 3 });
		await page.mouse.up();
	}

	expect(await read(page, (s) => s.doc.shapes.map((shape) => shape.name))).toEqual([
		"Rectangle",
		"Rectangle 2",
		"Rectangle 3",
	]);
	// All three selected, one renamed: all are, numbered from the top of the list.
	await page.keyboard.press("v");
	await page.keyboard.press("Control+a");
	// The panel's header names them, and a click on the name renames them.
	await page.locator("aside").getByRole("button", { name: "3 selected" }).click();
	const name = page.getByRole("textbox", { name: "Name" });
	await expect(name).toHaveValue("Rectangle");
	await name.fill("Band");
	await name.press("Enter");
	expect(await read(page, (s) => s.doc.shapes.map((shape) => shape.name))).toEqual([
		"Band 3",
		"Band 2",
		"Band 1",
	]);
	const steps = await read(page, (s) => s.past.length);
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes[0].name)).toBe("Rectangle");
	expect(await read(page, (s) => s.past.length)).toBe(steps - 1);
});

test("a copy dragged out with Alt keeps its keyframes", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.openDoc({ ...s.doc, shapes: [], animation: { ...s.doc.animation, tracks: [] } }),
	);
	await page
		.getByRole("button", { name: /Rectangle/ })
		.first()
		.click();
	const from = await onCanvas(page, [100, 100]);
	const to = await onCanvas(page, [200, 180]);
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(to.x, to.y, { steps: 3 });
	await page.mouse.up();
	await page.keyboard.press("v");
	await page.keyboard.press("k");
	const own = await read(page, (s) => s.doc.animation.tracks.length);
	expect(own).toBeGreaterThan(0);
	const edge = await onCanvas(page, [130, 100]);
	const away = await onCanvas(page, [300, 340]);
	await page.keyboard.down("Alt");
	await page.mouse.move(edge.x, edge.y);
	await page.mouse.down();
	await page.mouse.move(away.x, away.y, { steps: 5 });
	await page.mouse.up();
	await page.keyboard.up("Alt");
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(2);
	const copy = await read(page, (s) => s.doc.shapes[1].id);
	expect(await read(page, (s) => s.doc.animation.tracks.map((track) => track.shapeId))).toContain(
		copy,
	);
	expect(await read(page, (s) => s.doc.animation.tracks.length)).toBe(own * 2);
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

	// A shape: its own tabs open, on the one last left open for a shape.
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

	// A feature that's off is its header alone, and its switch opens it.
	await openTab(page, "Style");
	await expect(panel.getByText("Radius", { exact: true })).toBeHidden();
	await panel.getByRole("switch", { name: "Glow" }).click();
	expect(await read(page, (s) => s.doc.shapes[0].glow.enabled)).toBe(true);
	await expect(panel.getByText("Radius", { exact: true })).toBeVisible();
	await page.keyboard.press("Control+z");

	// The name in the header renames, one shape or several.
	const name = await read(page, (s) => s.doc.shapes[0].name);
	await panel.getByRole("button", { name, exact: true }).last().click();
	const box = page.getByRole("textbox", { name: "Name" });
	await box.fill("Renamed here");
	await box.press("Enter");
	expect(await read(page, (s) => s.doc.shapes[0].name)).toBe("Renamed here");

	// A tab that holds something set is marked.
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

test("Generate pattern is in the start page's File menu, the tool rail, a key and the right-click menu", async ({
	page,
}) => {
	// File → New → Pattern… starts a blank artboard with the generator open on it.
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
	// The rail's button and its key open it too.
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
	// A right click offers to fill the selected shape, and the dialog opens set to go inside it.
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

test("the editor's top bar folds as far as it must to fit any window, and unfolds again", async ({
	page,
}) => {
	await openEditor(page, "/template/spotlights");
	const bar = page.getByRole("banner").first();
	const lead = bar.locator("> div").first();

	for (const width of [1600, 1300, 1200, 1100, 1000, 920, 901, 1000, 1100, 1300, 1600]) {
		await page.setViewportSize({ width, height: 800 });
		// Nothing runs off its edge: it's never wider than the window.
		await expect.poll(() => bar.evaluate((one) => one.scrollWidth <= one.clientWidth)).toBe(true);
		const exportButton = await page.getByRole("button", { name: "Export" }).boundingBox();
		expect((exportButton?.x ?? width) + (exportButton?.width ?? 0)).toBeLessThanOrEqual(width);
		// The title stays clear of the menus.
		const before = await lead.boundingBox();
		const title = await page.getByRole("button", { name: "Spotlights", exact: true }).boundingBox();
		expect(title?.x ?? 0).toBeGreaterThanOrEqual((before?.x ?? 0) + (before?.width ?? 0));
		// And it's never squeezed to make room: the bar folds first.
		const shown = await bar.locator("> h1").first().boundingBox();
		expect(shown?.width ?? 0).toBeGreaterThanOrEqual(120);
	}

	// With room to spare the menus are a row again and the title is in the middle of the window.
	await expect(page.getByRole("menuitem", { name: "Help" })).toBeVisible();
	const title = await page.getByRole("button", { name: "Spotlights", exact: true }).boundingBox();
	expect(Math.abs((title?.x ?? 0) + (title?.width ?? 0) / 2 - 800)).toBeLessThan(2);
});

test("a pattern's colors come as sets to pick, it keeps a margin, resets, and is remembered", async ({
	page,
}) => {
	await showsAllPatternSettings(page);
	await openEditor(page);
	await page.keyboard.press("Shift+G");
	const dialog = page.getByRole("dialog", { name: "Generate pattern" });
	// A set swaps every color at once.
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
	// The next visit starts from what was used last.
	await openEditor(page);
	await page.keyboard.press("Shift+G");
	await expect(dialog.getByRole("button", { name: "Deep sea" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	// Reset puts the starting settings back.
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
	// The palette finds it by either name.
	await page.keyboard.press("ControlOrMeta+k");
	await page.keyboard.type("generate pattern");
	await page.getByRole("option", { name: /Change pattern/ }).click();
	await expect(dialog).toBeVisible();
	await dialog.getByRole("button", { name: "Cancel" }).click();
	// With something else selected it's a new one again.
	await act(page, (s) => s.select({ ...s.selection, shapeIds: [] }));
	await expect(rail.getByRole("button", { name: /Generate pattern/ })).toBeVisible();
});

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
	// The picture's size is set from the line under it.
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
	// It saves as a picture of the size chosen.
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

test("a pattern moves on the patterns page: a preset plays, greyed where it can't, kept in its link and exported", async ({
	page,
	context,
}) => {
	test.setTimeout(90_000);
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	const picture = {
		v: 2,
		pattern: { kind: "contours", variant: "bands", hasLines: true, lineStyle: "dashed", seed: 5 },
		width: 480,
		height: 300,
	};
	const hash = Buffer.from(JSON.stringify(picture)).toString("base64url");
	await page.goto(`/patterns/editor#${hash}`);
	// Folded, Motion says what moves it.
	const motion = page.getByRole("button", { name: /^Motion/ });
	await motion.click();
	await expect(motion).toHaveText("MotionStill");
	await expect(page.getByRole("button", { name: "Still", exact: true })).toHaveCount(0);
	await motion.click();
	// Still until a motion is picked: no play bar, and the moving exports greyed.
	await expect(page.getByRole("button", { name: "Still", exact: true })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await expect(page.getByRole("slider", { name: "Time" })).toHaveCount(0);
	// Contours has no angle, so Turn says why instead.
	const turn = page.getByRole("button", { name: "Turn" });
	await expect(turn).toHaveAttribute("aria-disabled", "true");
	await turn.hover();
	await expect(page.getByText("This kind has no angle.")).toBeVisible();
	// March plays at once, and its link carries it.
	await page.getByRole("button", { name: "March" }).click();
	await expect(page.getByRole("button", { name: "March" })).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
	await page.getByRole("button", { name: "Copy link" }).click();
	const link = await page.evaluate(() => navigator.clipboard.readText());
	const held = JSON.parse(Buffer.from(link.split("#")[1], "base64url").toString());
	expect(held.motion.tracks[0].property).toBe("lineDashOffset");
	// A reload keeps it moving; under Animate, the dash offset shows its keyframes.
	await showsAllPatternSettings(page, "animate");
	await page.reload();
	await expect(page.getByRole("button", { name: "March" })).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByRole("button", { name: /dash offset keyframe/ })).toBeVisible();
	// Under All, none of that: the presets alone.
	await page.getByText("All", { exact: true }).last().click();
	await expect(page.getByRole("button", { name: /dash offset keyframe/ })).toHaveCount(0);
	await page.getByText("Animate", { exact: true }).last().click();
	// Presets stack: Cycle colors joins March, and each has its speed under Animate.
	await page.getByRole("button", { name: "Cycle colors" }).click();
	await expect(page.getByRole("button", { name: "March" })).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByRole("button", { name: "Cycle colors" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await expect(page.getByRole("slider", { name: "March speed" })).toBeVisible();
	await expect(page.getByRole("slider", { name: "Cycle colors speed" })).toBeVisible();
	// Off again, March stays.
	await page.getByRole("button", { name: "Cycle colors" }).click();
	await expect(page.getByRole("slider", { name: "Cycle colors speed" })).toHaveCount(0);
	await expect(page.getByRole("button", { name: "March" })).toHaveAttribute("aria-pressed", "true");
	// Its loop is exported through the export dialog, which opens on GIF for a picture this small.
	await page.getByRole("button", { name: "Export", exact: true }).click();
	await page.getByRole("menuitem", { name: /^Export animation/ }).click();
	const download = page.waitForEvent("download", { timeout: 60_000 });
	await page.getByRole("button", { name: "Export GIF" }).click();
	expect((await download).suggestedFilename()).toMatch(/\.gif$/);
	// Still, it's greyed, saying why.
	await page.getByRole("button", { name: "Still", exact: true }).click();
	await page.getByRole("button", { name: "Export", exact: true }).click();
	await expect(page.getByRole("menuitem", { name: /^Export animation/ })).toHaveAttribute(
		"aria-disabled",
		"true",
	);
	// The menu's last item is the maker's own: a real link, in a tab of its own.
	const support = page.getByRole("menuitem", { name: /^Support Linjal/ });
	await expect(support).toHaveAttribute("href", /buymeacoffee\.com/);
	await expect(support).toHaveAttribute("target", "_blank");
});

test("a moving example is put in hand with one click on the patterns page, to change from there", async ({
	page,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	const picture = { v: 2, pattern: { kind: "rings", seed: 5 }, width: 480, height: 300 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await unfold(page, /^Motion/);
	// One click: the example's pattern and motion, still until it's played, and its link carries both.
	await pickExample(page, "Prism");
	const examples = page.getByRole("group", { name: "Examples" });
	const prism = examples.getByRole("button", { name: "Prism" });
	await expect(prism).toHaveAttribute("aria-pressed", "true");
	await page.getByRole("button", { name: "Play", exact: true }).click();
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
	// Its angle turns as it plays, and every kind's picture still gets drawn (a canvas not yet
	// drawn is the browser's 300 wide).
	await expect
		.poll(() =>
			page
				.getByRole("group", { name: "Pattern" })
				.locator("canvas")
				.evaluateAll((all) => all.filter((one) => (one as HTMLCanvasElement).width === 300).length),
		)
		.toBe(0);
	await page.getByRole("button", { name: "Copy link" }).click();
	const link = await page.evaluate(() => navigator.clipboard.readText());
	const held = JSON.parse(Buffer.from(link.split("#")[1], "base64url").toString());
	expect(held.pattern.kind).toBe("cubes");
	expect(held.motion.tracks.map((track: { property: string }) => track.property)).toEqual([
		"angle",
	]);
	// Turn is what moves it, and a click turns that off and on again.
	const turn = page.getByRole("button", { name: "Turn", exact: true });
	await expect(turn).toHaveAttribute("aria-pressed", "true");
	await expect(turn).not.toHaveAttribute("aria-disabled", "true");
	await turn.click();
	await expect(turn).toHaveAttribute("aria-pressed", "false");
	await turn.click();
	await expect(turn).toHaveAttribute("aria-pressed", "true");
	// Changed, it's the pattern's own: still moving, no longer the example as it came.
	await page.getByRole("button", { name: "Shuffle" }).click();
	await expect(prism).toHaveAttribute("aria-pressed", "false");
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
	// While one plays, another example is still too, until it's played.
	await pickExample(page, "Circuit");
	await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
	await pickExample(page, "Ember");
	await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
	// Folded, its header says what moves it; the fold is remembered.
	await page.getByRole("button", { name: /^Motion/ }).click();
	await expect(page.getByRole("button", { name: /^Motion/ })).toHaveText("MotionDrift");
	await page.reload();
	await expect(examples).toBeVisible();
	await expect(page.getByRole("group", { name: "Motion" })).toHaveCount(0);
});

test("Heat map and Dither are picked, changed by settings of their own, move, and open in the editor", async ({
	page,
}) => {
	const picture = { v: 3, pattern: { kind: "waves", hasLines: false }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const settings = async () => (await keptPattern(page)).pattern;
	await page.getByText("All", { exact: true }).last().click();

	await pickPatternKind(page, "Lines", "Heat map");
	await page.getByText("Hexes", { exact: true }).click();
	await expect
		.poll(settings)
		.toMatchObject({ kind: "heatmap", heat: { grounds: [{ style: "hexagons" }] } });
	// A hotspot placed by hand starts in the middle, and its place is set under it.
	await page.getByRole("button", { name: "Add hotspot" }).click();
	const across = page
		.locator("section")
		.filter({ has: page.getByRole("heading", { name: "Hotspots" }) })
		.getByRole("slider", { name: "Across" });
	await across.focus();
	await page.keyboard.press("ArrowRight");
	await expect
		.poll(settings)
		.toMatchObject({ heat: { points: [{ id: "p1", x: 0.51, y: 0.5, pull: 0.7 }] } });
	await expect(
		page
			.getByRole("group", { name: "Hotspot 1", exact: true })
			.getByRole("slider", { name: "Across" }),
	).toBeVisible();
	// Another click on its row folds them away, and one more brings them back.
	const row = page.getByRole("button", { name: "Hotspot 1", exact: true });
	await row.click();
	await expect(row).toHaveAttribute("aria-expanded", "false");
	await expect(across).toHaveCount(0);
	await row.click();
	await expect(across).toBeVisible();
	// The ground's own settings are the ground's, by its name and each one's own.
	await expect(
		page
			.getByRole("group", { name: "Ground", exact: true })
			.getByRole("slider", { name: "Ground tint", exact: true }),
	).toBeVisible();
	// Two of them can be joined, and a line goes with its hotspot.
	await expect(page.getByRole("button", { name: "Add connection" })).toBeDisabled();
	await page.getByRole("button", { name: "Add hotspot" }).click();
	await page.getByRole("button", { name: "Add connection" }).click();
	await page.getByText("Wavy", { exact: true }).click();
	await expect
		.poll(settings)
		.toMatchObject({ heat: { connections: [{ pointIds: ["p1", "p2"], route: "wavy" }] } });
	await page.getByRole("button", { name: "Remove hotspot 1" }).click();
	await expect.poll(settings).toMatchObject({ heat: { points: [{ id: "p2" }], connections: [] } });
	await page.getByRole("button", { name: "Remove hotspot 1" }).click();
	await expect.poll(settings).toMatchObject({ heat: { points: [] } });
	// Its own settings say why when they do nothing, and are there only for it.
	await page
		.getByRole("group", { name: "Ground", exact: true })
		.getByRole("button", { name: "None", exact: true })
		.click();
	await expect(page.getByRole("slider", { name: "Cell size" })).toBeDisabled();
	await page.getByRole("button", { name: "Flow", exact: true }).last().click();
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

	await pickPatternKind(page, "Scattered", "Dither");
	await expect(page.getByRole("slider", { name: "Cell size" })).toHaveCount(0);
	await page.getByRole("slider", { name: "Brightness" }).focus();
	await page.keyboard.press("ArrowRight");
	await expect.poll(settings).toMatchObject({ kind: "dither", dither: { brightness: 0.01 } });

	await page.getByRole("button", { name: "Open in editor" }).click();
	await page.waitForURL((url) => url.pathname === "/editor");
	await expect
		.poll(() => read(page, (state) => state.doc.groups.map((group) => group.pattern?.kind)))
		.toEqual(["dither"]);
});

test("Nu Industrial is calmed by Fullness under Simple, has a style for each use, moves, and opens in the editor", async ({
	page,
}) => {
	const picture = { v: 4, pattern: { kind: "waves", hasLines: false }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const settings = async () => (await keptPattern(page)).pattern;
	await pickPatternKind(page, "Scattered", "Nu Industrial");
	// How calm or busy it is is one of the few settings Simple shows.
	await page.getByRole("slider", { name: "Fullness" }).focus();
	await page.keyboard.press("ArrowRight");
	await expect
		.poll(settings)
		.toMatchObject({ kind: "nuIndustrial", nuIndustrial: { fullness: 0.16 } });

	// The colors it was made for come before the sets any pattern takes.
	const madeFor = page.getByRole("group", { name: "Made for Nu Industrial" });
	await madeFor.getByRole("button", { name: "Hazmat" }).click();
	await expect(madeFor.getByRole("button", { name: "Hazmat" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await expect.poll(settings).toMatchObject({ colors: expect.arrayContaining(["#c6f432"]) });

	await page.getByText("All", { exact: true }).last().click();
	// A sheet has a large mark to set; a poster has a composition instead.
	await expect(page.getByRole("slider", { name: "Mark size", exact: true })).toBeEnabled();
	await page.getByRole("combobox", { name: "Style", exact: true }).click();
	await page.getByRole("option", { name: "Poster" }).click();
	await expect.poll(settings).toMatchObject({ variant: "poster" });
	await expect(page.getByRole("slider", { name: "Mark size", exact: true })).toBeDisabled();
	await page.getByRole("combobox", { name: "Composition" }).click();
	await page.getByRole("option", { name: "Cropped" }).click();
	await expect.poll(settings).toMatchObject({ nuIndustrial: { composition: "crop" } });
	await page.getByRole("button", { name: "Flow", exact: true }).last().click();
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

	await page.getByRole("button", { name: "Open in editor" }).click();
	await page.waitForURL((url) => url.pathname === "/editor");
	await expect
		.poll(() =>
			read(page, (state) =>
				state.doc.groups.flatMap((group) => (group.pattern ? [group.pattern.kind] : [])),
			),
		)
		.toEqual(["nuIndustrial"]);
});

test("Sashiko is pieced from patches under Simple, sewn by settings of its own, and stitches itself", async ({
	page,
}) => {
	const picture = { v: 5, pattern: { kind: "waves", hasLines: false }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const settings = async () => (await keptPattern(page)).pattern;
	await pickPatternKind(page, "Lines", "Sashiko");
	// It starts along the cloth's own threads, whatever the angle was.
	await expect.poll(settings).toMatchObject({ kind: "sashiko", angle: 0 });
	await page.getByRole("slider", { name: "Patches" }).focus();
	await page.keyboard.press("ArrowRight");
	await page.keyboard.press("ArrowRight");
	await expect.poll(settings).toMatchObject({ sashiko: { patchCount: 3 } });
	const madeFor = page.getByRole("group", { name: "Made for Sashiko" });
	await madeFor.getByRole("button", { name: "Mended" }).click();
	await expect.poll(settings).toMatchObject({ colors: expect.arrayContaining(["#22355c"]) });

	await page.getByText("All", { exact: true }).last().click();
	// Its stitches are its own, so a line style has nothing to do; how large mends are waits for some.
	await expect(page.getByRole("slider", { name: "Dash length" })).toBeDisabled();
	await expect(page.getByRole("slider", { name: "Mend size" })).toBeDisabled();
	await page.getByRole("slider", { name: "Mends", exact: true }).focus();
	await page.keyboard.press("ArrowRight");
	await expect(page.getByRole("slider", { name: "Mend size" })).toBeEnabled();
	await page.getByText("Whip", { exact: true }).click();
	await expect
		.poll(settings)
		.toMatchObject({ sashiko: { mends: [{ count: 1 }], seams: [{ style: "whip" }] } });
	// The motifs it's dealt can be listed, to change one or take it out. Another style deals them anew.
	await page.getByRole("slider", { name: "Motif count" }).focus();
	await page.keyboard.press("Home");
	await page.keyboard.press("ArrowRight");
	await page.getByRole("button", { name: "List dealt" }).click();
	await expect(page.getByRole("slider", { name: "Motif count" })).toBeDisabled();
	await expect(page.getByRole("combobox", { name: "Style" })).toBeEnabled();
	await page.getByRole("button", { name: "Add motif" }).click();
	await page.getByRole("button", { name: "Remove motif 2" }).click();
	await page.getByRole("slider", { name: "Turn", exact: true }).focus();
	await page.keyboard.press("ArrowRight");
	await expect.poll(settings).toMatchObject({
		sashiko: {
			motifs: [
				{ id: "m1", turn: 0 },
				{ id: "m3", turn: 1 },
			],
		},
	});
	await page.getByRole("button", { name: "Back to dealt" }).click();
	await expect(page.getByRole("combobox", { name: "Style" })).toBeEnabled();
	await page.getByRole("button", { name: "March", exact: true }).last().click();
	await page.getByRole("button", { name: "Flow", exact: true }).last().click();
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

	await page.getByRole("button", { name: "Open in editor" }).click();
	await page.waitForURL((url) => url.pathname === "/editor");
	await expect
		.poll(() => read(page, (state) => state.doc.groups.map((group) => group.pattern?.kind)))
		.toEqual(["sashiko"]);
});

test("Ridgelines has suns and a filling, a land for each style, is flown over, and opens in the editor", async ({
	page,
}) => {
	const picture = { v: 6, pattern: { kind: "waves", hasLines: false }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const settings = async () => (await keptPattern(page)).pattern;
	await pickPatternKind(page, "Lines", "Ridgelines");
	const pick = (field: string, option: string) =>
		page
			.getByRole("group", { name: field, exact: true })
			.getByRole("button", { name: option, exact: true })
			.click();
	await page.getByRole("combobox", { name: "Style", exact: true }).click();
	await page.getByRole("option", { name: "Valley", exact: true }).click();
	await pick("Land fill", "Mist");
	// The first sun's settings are out already.
	await page
		.getByRole("group", { name: "Sun or moon 1", exact: true })
		.getByRole("button", { name: "Ring", exact: true })
		.click();
	await expect.poll(settings).toMatchObject({
		kind: "ridgelines",
		variant: "valley",
		ridgelines: { landFill: "mist", orbs: [{ id: "o1", style: "ring" }] },
	});
	const madeFor = page.getByRole("group", { name: "Made for Ridgelines" });
	await madeFor.getByRole("button", { name: "Fjord" }).click();
	await expect.poll(settings).toMatchObject({ colors: expect.arrayContaining(["#1e6b6a"]) });

	await page.getByText("All", { exact: true }).last().click();
	// The peaks' line says that nothing goes by it.
	await expect(page.getByRole("slider", { name: "Color by peaks from" })).toBeDisabled();
	await pick("Color by", "Peaks");
	await expect(page.getByRole("slider", { name: "Color by peaks from" })).toBeEnabled();
	const net = page.getByRole("slider", { name: "Cross lines", exact: true });
	await net.focus();
	await page.keyboard.press("ArrowRight");
	await page.keyboard.press("ArrowRight");
	await expect.poll(settings).toMatchObject({ ridgelines: { crossLineCount: 2 } });

	await page.getByRole("button", { name: "Flow", exact: true }).last().click();
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
	await page.getByRole("button", { name: "Pause" }).click();

	await page.getByRole("button", { name: "Open in editor" }).click();
	await page.waitForURL((url) => url.pathname === "/editor");
	const opened = () =>
		read(page, (state) =>
			state.doc.groups.flatMap((group) =>
				group.pattern
					? [
							{
								kind: group.pattern.kind,
								lines: state.doc.shapes.filter((shape) => shape.name.startsWith("Line ")).length,
								count: group.pattern.count,
								moves: state.doc.animation.tracks.map((track) => track.property),
							},
						]
					: [],
			),
		);
	await expect.poll(async () => (await opened()).length).toBe(1);
	const [land] = await opened();
	expect(land.kind).toBe("ridgelines");
	// Every line is a shape of its own, to be picked and changed.
	expect(land.lines).toBe(land.count);
	expect(land.moves).toEqual(["pattern.flowShift"]);
});

test("Weave is drawn crossing by crossing, by the pointer and the keyboard, takes its colors in order, moves, and opens in the editor", async ({
	page,
}) => {
	const picture = {
		v: 7,
		pattern: { kind: "waves", colors: ["#101010", "#ff0000", "#00ff00"], hasLines: false },
		width: 960,
		height: 540,
	};
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const settings = async () => (await keptPattern(page)).pattern;
	await pickPatternKind(page, "Layers", "Weave");
	await expect.poll(settings).toMatchObject({ kind: "weave", angle: 0 });
	await page
		.getByRole("group", { name: "Made for Weave" })
		.getByRole("button", { name: "Rattan" })
		.click();

	// A draft of one's own shows its crossings under Simple, going on from where it is.
	await page.getByRole("combobox", { name: "Style", exact: true }).click();
	await page.getByRole("option", { name: "Own draft" }).click();
	const crossings = page.getByRole("group", { name: "Crossings" }).getByRole("button");
	await expect(crossings).toHaveCount(16);
	const drawn = async () => {
		const weave = (await settings())?.weave as { ownDraft?: string[] } | undefined;

		return weave?.ownDraft?.join(" ");
	};
	await expect(crossings.nth(1)).toHaveAttribute("aria-pressed", "true");
	await crossings.nth(1).click();
	await expect(crossings.nth(1)).toHaveAttribute("aria-pressed", "false");
	await expect.poll(drawn).toBe("1000 0110 0011 1001");
	// A drag turns every crossing it goes over the way the first one went.
	const from = await crossings.nth(4).boundingBox();
	const to = await crossings.nth(7).boundingBox();

	if (!from || !to) {
		throw new Error("No crossings");
	}

	await page.mouse.move(from.x + 5, from.y + 5);
	await page.mouse.down();
	await page.mouse.move(to.x + 5, to.y + 5, { steps: 10 });
	await page.mouse.up();
	await expect.poll(drawn).toBe("1000 1111 0011 1001");
	await expect(page.getByText(/never goes under/)).toBeVisible();
	await page.keyboard.press("ArrowLeft");
	await page.keyboard.press("Space");
	await expect.poll(drawn).toBe("1000 1101 0011 1001");
	await expect(page.getByText(/never goes under/)).toBeHidden();
	// One of the drafts it comes with, then what the strands' colors do.
	await page.getByRole("combobox", { name: "Draft" }).click();
	await page.getByRole("option", { name: "Rosepath" }).click();
	await expect(crossings).not.toHaveCount(16);
	// Custom goes back to the one drawn by hand.
	await page.getByRole("combobox", { name: "Draft" }).click();
	await page.getByRole("option", { name: "Custom" }).click();
	await expect.poll(drawn).toBe("1000 1101 0011 1001");

	await page.getByText("All", { exact: true }).last().click();
	await page.getByRole("combobox", { name: "Warp colors" }).click();
	await page.getByRole("option", { name: "Tartan" }).click();
	await expect.poll(settings).toMatchObject({ variant: "own", weave: { warpOrder: "tartan" } });
	// Cane has a structure of its own, so there's nothing to draw.
	await page.getByRole("combobox", { name: "Style", exact: true }).click();
	await page.getByRole("option", { name: "Cane", exact: true }).click();
	await expect(crossings.first()).toBeDisabled();
	await expect(page.getByRole("slider", { name: "Weft width" })).toBeDisabled();
	await page.getByRole("button", { name: "Flow", exact: true }).last().click();
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

	await page.getByRole("button", { name: "Open in editor" }).click();
	await page.waitForURL((url) => url.pathname === "/editor");
	await expect
		.poll(() =>
			read(page, (state) =>
				state.doc.groups.flatMap((group) => (group.pattern ? [group.pattern.kind] : [])),
			),
		)
		.toEqual(["weave"]);
});

test("One line keeps to its room by Thickness, draws a shape, is drawn and taken back, and opens in the editor", async ({
	page,
}) => {
	const picture = { v: 8, pattern: { kind: "waves", hasLines: false }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const settings = async () => (await keptPattern(page)).pattern;
	await pickPatternKind(page, "Lines", "One line");
	// How thick it is in the room it has, and the shape it draws, are shown under Simple.
	await page.getByRole("slider", { name: "Thickness" }).focus();
	await page.keyboard.press("ArrowRight");
	await expect.poll(settings).toMatchObject({ kind: "oneLine", oneLine: { thickness: 0.51 } });
	await page.getByRole("button", { name: "Add shape" }).click();
	await page.getByRole("menuitem", { name: "Heart" }).click();
	await expect.poll(settings).toMatchObject({ oneLine: { focuses: [{ shape: "heart" }] } });

	const madeFor = page.getByRole("group", { name: "Made for One line" });
	const [first] = await madeFor.getByRole("button").all();
	await first.click();
	await expect(first).toHaveAttribute("aria-pressed", "true");

	await page.getByText("All", { exact: true }).last().click();
	// Its own thickness takes Line width's place, and what does nothing yet is left out.
	await expect(page.getByRole("slider", { name: "Thickness", exact: true })).toBeVisible();
	await expect(page.getByRole("slider", { name: "Line width", exact: true })).toHaveCount(0);
	await expect(page.getByRole("slider", { name: "Keys", exact: true })).toHaveCount(0);
	await page.getByRole("combobox", { name: "Style", exact: true }).click();
	await page.getByRole("option", { name: "Keys" }).click();
	await expect(page.getByRole("slider", { name: "Keys", exact: true })).toBeEnabled();
	await expect.poll(settings).toMatchObject({ variant: "keys" });

	// Flow has nothing to run along it until it has pulses; Draw always has the line.
	await expect(page.getByRole("button", { name: "Flow", exact: true }).last()).toBeDisabled();
	await page.getByRole("button", { name: "Draw", exact: true }).click();
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
	await expect
		.poll(async () => (await keptPattern(page)).motion?.tracks)
		.toMatchObject([{ property: "oneLine.drawShift" }]);

	await page.getByRole("button", { name: "Pause" }).click();
	await page.getByRole("button", { name: "Open in editor" }).click();
	await page.waitForURL((url) => url.pathname === "/editor");
	await expect
		.poll(() =>
			read(page, (state) =>
				state.doc.groups.flatMap((group) => (group.pattern ? [group.pattern.kind] : [])),
			),
		)
		.toEqual(["oneLine"]);
	// It really is one line: walked from any point on, every edge of it is passed.
	const walked = await read(page, (state) => {
		const edges = state.doc.shapes.find(({ name }) => name === "Line")?.edges ?? [];
		const left = new Set(edges);
		let here = edges[0]?.a;

		for (let next = edges[0]; next; ) {
			left.delete(next);
			here = next.a === here ? next.b : next.a;
			const on = [...left].filter(({ a, b }) => a === here || b === here);

			if (on.length > 1) {
				return "it branches";
			}

			next = on[0];
		}

		return edges.length > 20 && left.size === 0 ? "one line" : `${left.size} edges apart`;
	});
	expect(walked).toBe("one line");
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

	// It works there: a tap on Grid, which was under the play button, makes a grid.
	await line.getByText("Grid", { exact: true }).click();
	await expect(line.getByRole("button", { name: "Play" })).toHaveCount(0);
});

test("hotspots are placed, moved and removed on the picture itself", async ({ page }) => {
	const picture = { v: 3, pattern: { kind: "heatmap", margin: 60 }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const places = async () => {
		const { pattern } = (await keptPattern(page)) as {
			pattern: { heat?: { points?: { x: number; y: number }[] } };
		};
		const points = pattern.heat?.points ?? [];

		return points.map(({ x, y }) => [Math.round(x * 100), Math.round(y * 100)]);
	};
	await page.getByText("All", { exact: true }).last().click();
	const canvas = page.getByLabel("The pattern", { exact: true });
	// Out of the mode, a click on the picture adds nothing. (Its middle has a handle of its own.)
	await canvas.click({ position: { x: 40, y: 40 } });
	await page.getByRole("button", { name: "Place on picture" }).click();
	await expect(page.getByText("Click the picture to add a hotspot")).toBeVisible();
	const middle = async () => {
		const box = await canvas.boundingBox();

		return [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
	};
	const [x, y] = await middle();
	await page.mouse.click(x, y);
	await expect.poll(places).toEqual([[50, 50]]);
	await page.mouse.click(x + 120, y + 40);
	await expect.poll(async () => (await places()).length).toBe(2);
	// A handle is dragged to where it's wanted, as far as the margin; the last one placed is picked.
	const first = page.getByRole("button", { name: "Hotspot 1 on the picture" });
	const second = page.getByRole("button", { name: "Hotspot 2 on the picture" });
	await expect(second).toHaveAttribute("aria-pressed", "true");
	await first.hover();
	await page.mouse.down();
	await page.mouse.move(x - 60, y, { steps: 3 });
	await page.mouse.move(x - 2000, y, { steps: 3 });
	await page.mouse.up();
	await expect.poll(async () => (await places())[0]).toEqual([0, 50]);
	await expect(first).toHaveAttribute("aria-pressed", "true");
	// Picked on the picture, it's picked in the list, whose fields move its handle.
	await expect(page.getByRole("button", { name: "Hotspot 1", exact: true })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await page.keyboard.press("Delete");
	await expect(second).toHaveCount(0);
	await expect.poll(async () => (await places()).length).toBe(1);
	// A drag past every handle still moves the picture, and places nothing.
	await page.mouse.move(x - 100, y - 60);
	await page.mouse.down();
	await page.mouse.move(x - 40, y - 60, { steps: 3 });
	await page.mouse.up();
	await page.keyboard.press("Escape");
	await expect(first).toHaveCount(0);
	const place = page.getByRole("button", { name: "Place on picture" });
	await expect(place).toBeVisible();
	expect(await places()).toHaveLength(1);

	// A throw is a new picture to look at, so placing ends by itself.
	for (const name of [/^Shuffle/, /^Remix/]) {
		await place.click();
		await expect(first).toBeVisible();
		await page.getByRole("button", { name }).first().click();
		await expect(first).toHaveCount(0);
	}
});

test("suns and moons are added, put in front of each other, placed on the picture and removed", async ({
	page,
}) => {
	const picture = {
		v: 6,
		pattern: { kind: "ridgelines", ridgelines: { orbs: [{ id: "o1", size: 0.5 }] } },
		width: 960,
		height: 540,
	};
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const orbs = async () => {
		const { pattern } = (await keptPattern(page)) as {
			pattern: { ridgelines?: { orbs?: { id: string; x: number; y: number }[] } };
		};

		return pattern.ridgelines?.orbs ?? [];
	};
	const order = async () => (await orbs()).map((orb) => orb.id);
	// Someone who looks for a planet finds them, and all three words lead there.
	await page.getByRole("button", { name: "Search every setting" }).click();
	const search = page.getByRole("textbox", { name: "Search settings" });

	for (const word of ["planet", "moon", "sun"]) {
		await search.fill(word);
		await expect(page.getByRole("button", { name: "Add sun or moon" })).toBeVisible();
		await expect(page.getByRole("slider", { name: "Line width" })).toBeHidden();
	}

	await search.fill("");
	// Left empty, the search gives its row back to the throws, and a click that leaves it still lands.
	await page.getByRole("button", { name: "Add sun or moon" }).click();
	await expect.poll(order).toEqual(["o1", "o2"]);
	const rowOf = (place: number) =>
		page.getByRole("button", { name: `Sun or moon ${place}`, exact: true });
	await expect(rowOf(2)).toHaveAttribute("aria-pressed", "true");
	// The nearest is at the top; carried to the bottom, it's behind the other.
	const grip = page.getByRole("button", { name: "Drag to reorder sun or moon 2" });
	const [from, to] = [await grip.boundingBox(), await rowOf(1).boundingBox()];

	if (!from || !to) {
		throw new Error("the rows aren't there");
	}

	await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
	await page.mouse.down();
	await page.mouse.move(from.x + 4, to.y + to.height / 2, { steps: 6 });
	await page.mouse.up();
	await expect.poll(order).toEqual(["o2", "o1"]);

	await page.getByRole("button", { name: "Place on picture, suns and moons" }).click();
	await expect(page.getByText("Click the picture to add a sun or moon")).toBeVisible();
	const box = await page.getByLabel("The pattern", { exact: true }).boundingBox();
	const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
	await page.mouse.click(x + 40, y);
	await expect.poll(async () => (await orbs()).length).toBe(3);
	const placed = page.getByRole("button", { name: "Sun or moon 3 on the picture" });
	await placed.hover();
	await page.mouse.down();
	await page.mouse.move(x, y, { steps: 4 });
	await page.mouse.up();
	await expect.poll(async () => (await orbs())[2]).toMatchObject({ x: 0.5, y: 0.5 });
	await page.keyboard.press("Delete");
	await expect(placed).toHaveCount(0);
	await page.keyboard.press("Escape");
	await expect.poll(order).toEqual(["o2", "o1"]);
	// A bare sky is an empty list, and the first one added stands on the horizon again.
	await page.getByRole("button", { name: "Remove sun or moon 2" }).click();
	await page.getByRole("button", { name: "Remove sun or moon 1" }).click();
	await expect
		.poll(async () => (await keptPattern(page)).pattern)
		.toMatchObject({ ridgelines: { orbs: [] } });
	await page.getByRole("button", { name: "Add sun or moon" }).click();
	await expect(rowOf(1)).toHaveAttribute("aria-pressed", "true");
});

test("peaks and valleys are added, placed on the picture and given their heights there", async ({
	page,
}) => {
	const picture = { v: 6, pattern: { kind: "ridgelines" }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const landforms = async () => {
		const { pattern } = (await keptPattern(page)) as {
			pattern: { ridgelines?: { landforms?: { id: string; height: number; x: number }[] } };
		};

		return pattern.ridgelines?.landforms ?? [];
	};
	await page.getByRole("button", { name: "Add valley" }).click();
	await expect(page.getByRole("button", { name: "Valley 2", exact: true })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await page.getByRole("button", { name: "Place on picture, peaks and valleys" }).click();
	await expect(page.getByText("Click the picture to add a peak")).toBeVisible();
	const box = await page.getByLabel("The pattern", { exact: true }).boundingBox();
	const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
	await page.mouse.click(x + 100, y + 20);
	await expect.poll(async () => (await landforms()).length).toBe(3);
	// The other handle of the one picked is its height, which goes down through the land.
	const tip = page.getByRole("button", { name: "Height of peak 3" });
	await tip.hover();
	await page.mouse.down();
	await page.mouse.move(x + 100, y + 90, { steps: 6 });
	await page.mouse.up();
	await expect.poll(async () => (await landforms())[2].height).toBeLessThan(0);
	await expect(page.getByRole("button", { name: "Valley 3 on the picture" })).toBeVisible();
	await page.keyboard.press("Delete");
	await expect.poll(async () => (await landforms()).map((one) => one.id)).toEqual(["p1", "p2"]);
	await page.keyboard.press("Escape");
	// None is special: the first goes as any does.
	await page.getByRole("button", { name: "Remove peak 1" }).click();
	await expect.poll(async () => (await landforms()).map((one) => one.id)).toEqual(["p2"]);
});

test("a low wave is dragged on the picture from where others lie too, and goes alone", async ({
	page,
}) => {
	const pattern = { kind: "ridgelines", variant: "waves", height: 0.05 };
	const picture = { v: 14, pattern, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const waves = async () => {
		const kept = (await keptPattern(page)) as {
			pattern: {
				ridgelines?: { waves?: { id: string; x: number; y: number; height: number }[] };
			};
		};

		return kept.pattern.ridgelines?.waves ?? [];
	};
	await unfold(page, /^Waves\s*3$/);
	await page.getByRole("button", { name: "Place on picture, waves" }).click();
	// Its height's handle keeps off it, however low it is.
	await page.getByRole("button", { name: "Wave 3 on the picture" }).hover();
	const handle = await page.getByRole("button", { name: "Wave 3 on the picture" }).boundingBox();
	await page.mouse.down();
	await page.mouse.move((handle?.x ?? 0) - 120, (handle?.y ?? 0) + 60, { steps: 6 });
	await page.mouse.up();
	await expect.poll(async () => (await waves())[2]?.x).toBeLessThan(0.45);
	const [first, second, third] = await waves();
	expect([first.x, first.y]).toEqual([second.x, second.y]);
	expect(first.x).toBe(0.5);
	expect(third.height).toBeGreaterThan(0);
});

test("shapes are placed in One line by a click, sized and dragged there, and Remix lets go of them", async ({
	page,
}) => {
	const picture = { v: 8, pattern: { kind: "oneLine" }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const shapes = async () => {
		const { pattern } = (await keptPattern(page)) as {
			pattern: {
				oneLine?: { focuses?: { id: string; shape: string; x: number; y: number; size: number }[] };
			};
		};

		return pattern.oneLine?.focuses ?? [];
	};
	// Under Simple too, which is where most people meet it.
	await page.getByRole("button", { name: "Place on picture, shapes" }).click();
	await expect(page.getByText("Click the picture to add a heart")).toBeVisible();
	await page.getByRole("button", { name: "Star", exact: true }).click();
	const box = await page.getByLabel("The pattern", { exact: true }).boundingBox();
	const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
	await page.mouse.click(x + 120, y + 20);
	await expect.poll(shapes).toMatchObject([{ id: "f1", shape: "star" }]);
	const [{ size }] = await shapes();
	// The diamond is its size, above it as it's low in the picture.
	const tip = page.getByRole("button", { name: "Size of star 1" });
	const from = await tip.boundingBox();
	await tip.hover();
	await page.mouse.down();
	await page.mouse.move((from?.x ?? 0) + 8, (from?.y ?? 0) + 60, { steps: 5 });
	await page.mouse.up();
	await expect.poll(async () => (await shapes())[0].size).toBeLessThan(size - 0.05);
	const placed = page.getByRole("button", { name: "Star 1 on the picture" });
	await placed.hover();
	await page.mouse.down();
	await page.mouse.move(x, y, { steps: 4 });
	await page.mouse.up();
	await expect.poll(async () => (await shapes())[0]).toMatchObject({ x: 0.5, y: 0.5 });
	await page.mouse.click(x - 200, y - 60);
	await expect.poll(async () => (await shapes()).length).toBe(2);
	const kept = await shapes();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("button", { name: /^Done placing/ })).toHaveCount(0);
	await page.getByRole("button", { name: "Remix", exact: true }).click();
	await expect.poll(shapes).not.toEqual(kept);
	await page.getByRole("button", { name: "Undo", exact: true }).click();
	await expect.poll(shapes).toEqual(kept);
	await page.getByRole("button", { name: "Remove star 2" }).click();
	await expect.poll(async () => (await shapes()).length).toBe(1);
});

test("a tunnel is added to Op art on the picture and dragged there, and undone step by step", async ({
	page,
}) => {
	const opArt = { warps: [], overallStrength: 0 };
	const pattern = { kind: "opArt", variant: "tunnel", opArt };
	const picture = { v: 9, pattern, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const kept = async () => {
		const { pattern } = (await keptPattern(page)) as {
			pattern: { opArt?: { overallStrength: number; tunnels: { x: number; y: number }[] } };
		};
		const { overallStrength, tunnels = [] } = pattern.opArt ?? {};

		return { overallStrength, places: tunnels.map(({ x, y }) => [x, y]) };
	};
	await page.getByRole("button", { name: "Place on picture, tunnels" }).click();
	const box = await page.getByLabel("The pattern", { exact: true }).boundingBox();
	const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
	await page.mouse.click(x + 160, y + 60);
	await expect.poll(async () => (await kept()).places.length).toBe(2);
	const added = await kept();
	// It was held flat, where a new one's twist would do nothing.
	expect(added.overallStrength).toBe(1);
	const handle = page.getByRole("button", { name: "Tunnel 2 on the picture" });
	await handle.hover();
	await page.mouse.down();
	await page.mouse.move(x - 160, y - 60, { steps: 5 });
	await page.mouse.up();
	await expect.poll(async () => (await kept()).places[1][0]).toBeLessThan(0.5);
	const undo = page.getByRole("button", { name: "Undo", exact: true });
	await undo.click();
	await expect.poll(kept).toEqual(added);
	await undo.click();
	await expect.poll(kept).toEqual({ overallStrength: 0, places: [[0.5, 0.5]] });
	await expect(handle).toHaveCount(0);
});

test("on a tall picture a Guilloche's rosette goes where it's clicked, and its ribbon bends where it's dragged", async ({
	page,
}) => {
	const pattern = { kind: "guilloche", size: 14 };
	const picture = { v: 10, pattern, width: 540, height: 960 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const kept = async () => {
		type TPlaces = { x: number; y: number }[];
		const { pattern } = (await keptPattern(page)) as {
			pattern: { guilloche?: { rosettes: TPlaces; ribbons: { points: TPlaces }[] } };
		};

		return pattern.guilloche;
	};
	const box = await page.getByLabel("The pattern", { exact: true }).boundingBox();
	const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
	const centerOf = async (name: string) => {
		const handle = await page.getByRole("button", { name }).boundingBox();

		return [
			(handle?.x ?? 0) + (handle?.width ?? 0) / 2,
			(handle?.y ?? 0) + (handle?.height ?? 0) / 2,
		];
	};
	await page.getByRole("button", { name: "Place on picture, rosettes" }).click();
	await page.mouse.click(x - 60, y - 140);
	await expect.poll(async () => (await kept())?.rosettes.length).toBe(3);
	const [atX, atY] = await centerOf("rosette 3 on the picture");
	expect(Math.hypot(atX - x + 60, atY - y + 140)).toBeLessThan(3);
	await page.getByRole("button", { name: "Done", exact: true }).click();

	await page.getByRole("button", { name: "All", exact: true }).click();
	await page.getByRole("button", { name: "Place on picture, ribbons" }).click();
	const bend = page.getByRole("button", { name: "Bend in chain ribbon 3 on the picture" });
	await bend.hover();
	await page.mouse.down();
	await page.mouse.move(x + 90, y + 30, { steps: 5 });
	await page.mouse.up();
	const [toX, toY] = await centerOf("Bend in chain ribbon 3 on the picture");
	expect(Math.hypot(toX - x - 90, toY - y - 30)).toBeLessThan(3);
	await page.getByRole("button", { name: "Undo", exact: true }).click();
	await expect.poll(async () => (await kept())?.ribbons[0].points.length ?? 5).toBe(5);
	expect((await kept())?.rosettes).toHaveLength(3);
});

test("a plant is put in Botanical by a click, drawn out by its tip, and undone step by step", async ({
	page,
}) => {
	const pattern = { kind: "botanical", variant: "meadow", size: 90 };
	const picture = { v: 15, pattern, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const kept = async () => {
		const { pattern } = (await keptPattern(page)) as {
			pattern: { botanical?: { plants?: Record<"x" | "y" | "tipX" | "tipY", number>[] } };
		};
		const { plants = [] } = pattern.botanical ?? {};

		return plants.map(({ x, y, tipX, tipY }) => [x, y, tipX, tipY]);
	};
	await page.getByRole("button", { name: "Place on picture, plants" }).click();
	const box = await page.getByLabel("The pattern", { exact: true }).boundingBox();
	const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
	await page.mouse.click(x - 100, y + 80);
	await expect.poll(async () => (await kept()).length).toBe(1);
	const [[root, foot, tip, top]] = await kept();
	await page.getByRole("button", { name: "Tip of peony 1" }).hover();
	await page.mouse.down();
	await page.mouse.move(x + 200, y - 60, { steps: 5 });
	await page.mouse.up();
	await expect.poll(async () => (await kept())[0][2]).toBeGreaterThan(tip + 0.1);
	expect((await kept())[0].slice(0, 2)).toEqual([root, foot]);
	const undo = page.getByRole("button", { name: "Undo", exact: true });
	await undo.click();
	await expect.poll(kept).toEqual([[root, foot, tip, top]]);
	await undo.click();
	await expect.poll(kept).toEqual([]);
});

test("a plant whose tip lies on its root is still moved by its root on the picture", async ({
	page,
}) => {
	const plant = { id: "p1", x: 0.5, y: 0.5, tipX: 0.5, tipY: 0.5 };
	const pattern = {
		kind: "botanical",
		variant: "meadow",
		size: 90,
		botanical: { plants: [plant] },
	};
	const picture = { v: 15, pattern, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const root = async () => {
		const { pattern } = (await keptPattern(page)) as {
			pattern: { botanical?: { plants?: { x: number; y: number }[] } };
		};
		const { x = 0, y = 0 } = pattern.botanical?.plants?.[0] ?? {};

		return [x, y];
	};
	await page.getByRole("button", { name: "Place on picture, plants" }).click();
	const box = await page.getByLabel("The pattern", { exact: true }).boundingBox();
	const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x - 160, y + 60, { steps: 5 });
	await page.mouse.up();
	await expect.poll(async () => (await root())[0]).toBeLessThan(0.45);
	expect((await root())[1]).toBeGreaterThan(0.52);
});

test("the arrow keys move a plant's tip any way on the picture, and a peak's up and down", async ({
	page,
}) => {
	const plant = { id: "p1", x: 0.3, y: 0.7, tipX: 0.6, tipY: 0.4 };
	const peak = { id: "p1", x: 0.5, y: 0.5, height: 0.6 };
	const placing = async (pattern: object, list: string) => {
		const picture = { v: 15, pattern, width: 960, height: 540 };
		await page.goto("about:blank");
		await page.goto(
			`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`,
		);
		await onCleanPatternsPage(page);
		await page.getByRole("button", { name: `Place on picture, ${list}` }).click();
	};
	const kept = async () =>
		(await keptPattern(page)).pattern as Record<string, Record<string, object[]>>;
	await placing(
		{ kind: "botanical", variant: "meadow", size: 90, botanical: { plants: [plant] } },
		"plants",
	);
	await page.getByRole("button", { name: "Tip of peony 1" }).focus();
	const { x, y } = plant;
	await page.keyboard.press("ArrowRight");
	await page.keyboard.press("ArrowDown");
	await expect
		.poll(async () => (await kept()).botanical.plants[0])
		.toMatchObject({ x, y, tipX: 0.605, tipY: 0.405 });
	await page.keyboard.press("ArrowLeft");
	await page.keyboard.press("ArrowUp");
	await expect
		.poll(async () => (await kept()).botanical.plants[0])
		.toMatchObject({ x, y, tipX: 0.6, tipY: 0.4 });

	await placing(
		{ kind: "ridgelines", variant: "range", ridgelines: { landforms: [peak] } },
		"peaks and valleys",
	);
	await page.getByRole("button", { name: "Height of peak 1" }).focus();
	await page.keyboard.press("ArrowRight");
	await page.keyboard.press("ArrowUp");
	const placed = async () =>
		(await kept()).ridgelines.landforms[0] as { x: number; y: number; height: number };
	await expect.poll(async () => (await placed()).height).toBeGreaterThan(0.6);
	expect(await placed()).toMatchObject({ x: 0.5, y: 0.5 });
});

test("a ball is put in an Engraving on the picture and dragged there, stays when it's shuffled, and is undone", async ({
	page,
}) => {
	const picture = { v: 13, pattern: { kind: "engraving" }, width: 480, height: 270 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const placed = async () => {
		const { pattern } = (await keptPattern(page)) as {
			pattern: { engraving?: { forms: { x: number; y: number; isPlaced: boolean }[] } };
		};
		const forms = pattern.engraving?.forms ?? [];

		return forms.filter(({ isPlaced }) => isPlaced).map(({ x, y }) => [x, y]);
	};
	await page.getByRole("button", { name: "Place on picture, objects" }).click();
	const box = await page.getByLabel("The pattern", { exact: true }).boundingBox();
	const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
	await page.mouse.click(x, y - 150);
	await expect.poll(async () => (await placed()).length).toBe(1);
	const [added] = await placed();
	const handle = page.getByRole("button", { name: "Ball 5 on the picture" });
	await handle.hover();
	await page.mouse.down();
	await page.mouse.move(x - 160, y + 60, { steps: 5 });
	await page.mouse.up();
	await expect.poll(async () => (await placed())[0][0]).toBeLessThan(added[0] - 0.05);
	const [dragged] = await placed();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("button", { name: /^Done placing/ })).toHaveCount(0);
	await page.getByRole("button", { name: /^Shuffle/ }).click();
	await expect.poll(async () => (await placed())[0]).toEqual(dragged);
	const undo = page.getByRole("button", { name: "Undo", exact: true });
	await undo.click();
	await undo.click();
	await expect.poll(async () => (await placed())[0]).toEqual(added);
	await undo.click();
	await expect.poll(async () => (await placed()).length).toBe(0);
});

test("what plays behind the export dialog waits while it's open, then plays on", async ({
	page,
}) => {
	const picture = {
		v: 3,
		pattern: { kind: "rings", seed: 5 },
		motion: {
			duration: 20,
			tracks: [
				{
					property: "colorOffset",
					keys: [
						{ id: "a", time: 0, value: 0, ease: "linear" },
						{ id: "b", time: 20, value: 1, ease: "linear" },
					],
				},
			],
		},
		width: 480,
		height: 300,
	};
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	// A link someone sent is still until it's played.
	await page.getByRole("button", { name: "Play", exact: true }).click();
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
	const clock = page.getByText(/^[\d.]+ \/ 20\.0 s$/);
	const running = await clock.textContent();
	await expect(clock).not.toHaveText(running ?? "");
	await page.getByRole("button", { name: "Export" }).click();
	await page.getByRole("menuitem", { name: /animation/ }).click();
	await expect(page.getByRole("dialog")).toBeVisible();
	const held = await clock.textContent();
	await page.waitForTimeout(500);
	await expect(clock).toHaveText(held ?? "");
	await page.keyboard.press("Escape");
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
	await expect(clock).not.toHaveText(held ?? "");

	// The editor's the same.
	await openEditor(page, "/template/neon-street");
	await act(page, (s) => s.setPlaying(true));
	await act(page, (s) => s.setDialog("export"));
	await expect.poll(() => read(page, (s) => s.isPlaying)).toBe(false);
	await page.keyboard.press("Escape");
	await expect.poll(() => read(page, (s) => s.isPlaying)).toBe(true);
});

test("a still pattern is made to move by hand: a first keyframe stays, and a change later adds another", async ({
	page,
}) => {
	test.setTimeout(90_000);
	await showsAllPatternSettings(page, "animate");
	const hash = Buffer.from(
		JSON.stringify({ v: 4, pattern: { kind: "triangles", size: 60 }, width: 480, height: 300 }),
	).toString("base64url");
	await page.goto(`/patterns/editor#${hash}`);
	const size = page.getByRole("slider", { name: "Size", exact: true });
	const time = page.getByRole("slider", { name: "Time" });
	const add = page.getByRole("button", { name: "Add size keyframe" });
	const remove = page.getByRole("button", { name: "Remove size keyframe" });
	const start = page.getByRole("button", { name: "Animate size", exact: true });
	await start.click({ timeout: 30_000 });
	// It's kept, and the time slider is there to go somewhere else in the loop.
	await expect(remove).toBeVisible();
	await expect(time).toBeVisible();
	// One moves nothing, so it waits at the start instead of playing.
	await expect(page.getByRole("button", { name: "Pause" })).toHaveCount(0);
	await time.press("End");
	await expect(add).toBeVisible();
	const before = await size.inputValue();
	await size.press("ArrowRight");
	await expect(remove).toBeVisible();
	await time.press("Home");
	await expect(size).toHaveValue(before);
	// One taken away leaves one, which moves nothing: the size holds still again.
	await remove.click();
	await expect(time).toHaveCount(0);
	await expect(start).toBeVisible();
});

test("Randomize drops a moving pattern's own keyframes and keeps its presets", async ({ page }) => {
	const picture = { v: 2, pattern: { kind: "rings", seed: 5 }, width: 480, height: 300 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	const motion = page.getByRole("button", { name: /^Motion/ });
	await unfold(page, /^Motion/);
	// Vortex: its own keyframes on the twist, and Cycle colors.
	await pickExample(page, "Vortex");
	await motion.click();
	await expect(motion).toHaveText("MotionCycle colors, Keyframes");
	// Its line at the end leads on to Animate, where the loop's length is.
	await motion.click();
	await page.getByRole("button", { name: "Show Animate" }).click();
	await expect(page.getByRole("slider", { name: "Loop length" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Show Animate" })).toHaveCount(0);
	// Thrown again, the keyframes would pull the new pattern back: they go, and Cycle colors stays
	// wherever the new pattern has colors to turn through (a random one may have too few).
	await page.getByRole("button", { name: "Randomize" }).click();
	await motion.click();
	await expect(motion).toHaveText(/^Motion(Cycle colors|Still)$/);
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
	// Changed there, it's a keyframe at the playhead, and Update writes it to the document.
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
	// And back as it was a moment later.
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

test("the pattern settings' search finds any setting, and kinds by name", async ({ page }) => {
	const picture = { v: 2, pattern: { kind: "contours", seed: 5 }, width: 480, height: 300 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	// The magnifier swaps the throws for the box, which takes the keyboard at once.
	await page.getByRole("button", { name: "Search every setting" }).click();
	await page.keyboard.type("dash");
	await expect(page.getByRole("slider", { name: "Dash length" })).toBeVisible();
	await expect(page.getByRole("slider", { name: "Levels" })).toBeHidden();
	// A kind in another family, by its name.
	const box = page.getByRole("textbox", { name: "Search settings" });
	await box.fill("hexagon");
	await expect(patternKind(page, "Hexagons")).toBeVisible();
	// A section by another word for it: the whole of it.
	await box.fill("animate");
	await expect(page.getByRole("button", { name: "Cycle colors" })).toBeVisible();
	await expect(page.getByRole("slider", { name: "Loop length" })).toBeVisible();
	await box.fill("colour");
	await expect(page.getByText("Color set")).toBeVisible();
	await box.fill("zzzz");
	await expect(page.getByText("No matching settings.")).toBeVisible();
	// Escape empties it, again gives the row back, and Simple is as it was.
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
	// A kind with many settings puts the colours below the window: brought into view to drag.
	await page.getByRole("button", { name: "Add color" }).scrollIntoViewIfNeeded();
	// Dragged onto the third row, it goes there, the colours between moving up.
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
	// And back by dragging it up onto the first row.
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
	// The grid's own settings go back to where they start, greyed while they're there.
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
	// The size is the whole grid's, or each pattern's with the image as large as they add up to.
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
	// A click on a tile opens that one's settings, and what's chosen there is that tile's alone.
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
	// A tile can be taken alone: it becomes the one pattern, across the whole picture.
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

test("each page says what it is to search engines and link previews", async ({ page, request }) => {
	// The server's own answer, which is all a crawler reads.
	const html = await (await request.get("/patterns")).text();
	expect(html).toContain("<title>Pattern generator — Linjal</title>");
	expect(html).toContain('<link rel="canonical" href="https://linjal.app/patterns"/>');
	expect(html).toContain(
		'<meta property="og:image" content="https://linjal.app/og-patterns.jpg"/>',
	);
	expect(html.match(/<meta property="og:image"/g)).toHaveLength(1);

	// The two pages a pattern is made on are found by that address, and shared with pictures of their own.
	for (const [path, image] of [
		["/patterns/generator", "/og-generator.jpg"],
		["/patterns/editor", "/og-pattern-editor.jpg"],
	]) {
		const made = await (await request.get(path)).text();
		expect(made).toContain(`<meta property="og:image" content="https://linjal.app${image}"/>`);
		expect(made).toContain('<link rel="canonical" href="https://linjal.app/patterns"/>');
		expect((await request.get(image)).ok(), image).toBe(true);
	}

	// A chat app edges the preview with the color the page is sent with; a browser's bars go dark.
	expect(html).toContain('<meta name="theme-color" content="#2ff0b4"/>');
	await page.goto("/patterns/editor");
	await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#050608");
	expect(html).toContain('<meta name="twitter:card" content="summary_large_image"/>');
	expect(html).toMatch(/<link rel="preload" href="[^"]+\.woff2" as="font"/);
	expect(html.match(/<meta name="description"/g)).toHaveLength(1);

	for (const path of [
		"/og.jpg",
		"/og-editor.jpg",
		"/og-patterns.jpg",
		"/robots.txt",
		"/sitemap.xml",
		"/site.webmanifest",
	]) {
		expect((await request.get(path)).ok(), path).toBe(true);
	}

	// A template's page is known by its own name and address; one that isn't there is the editor's.
	const template = await (await request.get("/template/neon-street")).text();
	expect(template).toContain("<title>Neon Street template — Linjal</title>");
	expect(template).toContain(
		'content="A rainy street at night with animated neon. A free template',
	);
	expect(template).toContain(
		'<link rel="canonical" href="https://linjal.app/template/neon-street"/>',
	);
	const missing = await (await request.get("/template/nothing-here")).text();
	expect(missing).toContain('<link rel="canonical" href="https://linjal.app"/>');

	// A share link's page may be read, or X draws no preview of it, but it isn't to be indexed.
	const robots = await (await request.get("/robots.txt")).text();

	for (const path of ["/p/", "/d/"]) {
		expect(robots).not.toContain(`Disallow: ${path}`);
		const shared = await (await request.get(`${path}nothing-here`)).text();
		expect(shared).toContain('<meta name="robots" content="noindex, nofollow"/>');
		expect(shared).toMatch(
			/<meta property="og:image" content="https:\/\/linjal\.app\/og[^"]*\.(png|jpg)"\/>/,
		);
	}

	await page.goto("/");
	await expect(page).toHaveTitle("Linjal: SVG editor and animator");
});

test("a page whose scripts don't run says what it is and where else to go", async ({ browser }) => {
	const context = await browser.newContext({ javaScriptEnabled: false });
	const page = await context.newPage();
	await page.goto("/patterns/editor");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pattern editor — Linjal");
	await expect(page.getByText(/^An infinite art machine\. Generate vector art/)).toBeVisible();
	await page.getByRole("link", { name: "Editor" }).click();
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(
		"Linjal: SVG editor and animator",
	);
	await expect(page.getByText(/^A free SVG and vector art editor in the browser/)).toBeVisible();
	await context.close();
});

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
	/** Drags the corner at the bottom right to a place, with a key held or none. */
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
	// The far corner stays where it was.
	expect(upright.minX).toBeCloseTo(before.minX, 2);
	expect(upright.minY).toBeCloseTo(before.minY, 2);

	// Ctrl leaves it where the pointer is.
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

	// Alt, from the center: the side lands, and the center stays.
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

	// Out of the left ruler: a vertical guide where it's let go, on a whole pixel.
	await page.mouse.move(rulerBox.x + 8, rulerBox.y + 200);
	await page.mouse.down();
	await page.mouse.move(...at(100.3, 300), { steps: 4 });
	await page.mouse.up();
	expect(await guides()).toEqual(["vertical 100"]);

	// A shape dragged near it lands a side of its box on it.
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

	// With the Select tool the guide itself is dragged, and undo puts it back.
	await page.mouse.move(...at(100, 40));
	await page.mouse.down();
	await page.mouse.move(...at(60, 40), { steps: 4 });
	await page.mouse.up();
	expect(await guides()).toEqual(["vertical 60"]);
	await act(page, (s) => s.undo());
	expect(await guides()).toEqual(["vertical 100"]);

	// A double click types its position: the guide follows, Enter closes, and it's one undo step.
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

	// Locked, a press on it leaves it alone.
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

	// View → Rulers puts the rulers away.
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

test("Delete everything asks twice, waits three seconds, and starts the browser over", async ({
	page,
}) => {
	// The patterns page's undo steps are this tab's, and go too.
	await page.goto("/patterns/editor");
	const tabSteps = "linjal:patternSteps";
	await expect.poll(() => page.evaluate(() => Object.keys(sessionStorage))).toContain(tabSteps);
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.name = "Mine";
		}),
	);
	await act(page, (s) => s.setPreferences({ gridSize: 40 }));
	await expect(page.getByText("Autosaved")).toBeVisible();
	// The status reads the same before the change is kept: give the autosave its moment.
	await page.waitForTimeout(1500);
	await act(page, (s) => s.setDialog("preferences"));
	await page.getByRole("button", { name: "Delete everything" }).click();
	const question = page.getByRole("alertdialog");
	await expect(question).toContainText("Delete everything?");
	await question.getByRole("button", { name: "Continue" }).click();
	await expect(question).toContainText("1 document and every setting");

	// The last button counts down before it can be pressed, at one width throughout.
	const last = question.getByRole("button", { name: /Delete everything/ });
	await expect(last).toBeDisabled();
	await expect(last).toContainText("(3)");
	// Measured once the dialog has finished opening, in whole pixels.
	await page.waitForTimeout(400);
	const widthOf = async () => Math.round((await last.boundingBox())?.width ?? 0);
	const widthWaiting = await widthOf();
	await expect(last).toBeEnabled({ timeout: 6000 });
	expect(await widthOf()).toBe(widthWaiting);
	await last.click();

	// As on a first visit: the start page, nothing kept, every preference at its default.
	await page.locator("[data-home]").waitFor();
	await expect(page.getByText("Mine")).toHaveCount(0);
	expect(await read(page, (s) => s.preferences.gridSize)).toBe(16);
	expect(await page.evaluate(() => Object.keys(sessionStorage))).not.toContain(tabSteps);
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

test("the background's settings take keyframes, with a row of their own in the timeline", async ({
	page,
}) => {
	await openEditor(page);
	// Prism's background is dots.
	await act(page, (s) => s.select({ ...s.selection, shapeIds: [] }));
	await openTab(page, "Background");
	const size = await read(page, (s) => s.doc.background.patternSize);
	await page.getByRole("button", { name: "Animate cell size" }).click();
	await act(page, (s) => s.setTime(1));
	const slider = page.getByRole("slider", { name: "Cell size" });
	await slider.focus();

	for (let step = 0; step < 12; step++) {
		await page.keyboard.press("ArrowRight");
	}

	const keys = await read(
		page,
		(s) =>
			s.doc.animation.tracks
				.find((track) => track.shapeId === "document")
				?.keys.map((key) => [key.time, key.value]) ?? [],
	);
	expect(keys).toEqual([
		[0, size],
		[1, size + 12],
	]);
	// The document's own value stays; the field shows it as the keyframes have it.
	expect(await read(page, (s) => s.doc.background.patternSize)).toBe(size);
	const timeline = page.getByLabel("Timeline", { exact: true });
	await expect(timeline.getByText("Document", { exact: true })).toBeVisible();
	await expect(timeline.getByText("Cell size", { exact: true })).toBeVisible();
});

test("the patterns page's top bar runs across it like the editor's, first on a phone, its name the way back", async ({
	page,
}) => {
	const bar = page
		.getByRole("banner")
		.filter({ has: page.getByRole("heading", { name: "Pattern editor" }) });

	for (const size of [
		{ width: 1440, height: 900 },
		{ width: 390, height: 844 },
	]) {
		await page.setViewportSize(size);
		await page.goto("/patterns/editor");
		await expect(bar).toBeVisible();
		const box = await bar.boundingBox();
		// Across the whole window, at its top, holding the page's actions.
		expect(box?.y).toBe(0);
		expect(box?.width).toBe(size.width);
		await expect(bar.getByRole("button", { name: "Open in editor" })).toBeVisible();

		if (size.width > 900) {
			// One calm row, the same on every page about patterns.
			expect(box?.height).toBe(48);
		}
	}

	await bar.getByRole("link", { name: "Linjal", exact: true }).click();
	await page.waitForURL((url) => url.pathname === "/");
});

test("a page's name is a menu of the others, and back", async ({ page }) => {
	await page.goto("/patterns/editor");
	await page.getByRole("heading", { name: "Pattern editor" }).click();
	await page.getByRole("menuitem", { name: /^Slice/ }).click();
	await page.waitForURL((url) => url.pathname === "/patterns/slice");
	await page.getByRole("heading", { name: "Slice" }).click();
	await page.getByRole("menuitem", { name: /^Pattern generator/ }).click();
	await page.waitForURL((url) => url.pathname === "/patterns/generator");
});

test("the pages menu goes to the editor and back to the pattern last shown", async ({ page }) => {
	await page.goto("/patterns/editor");
	await expect(page.getByRole("button", { name: "Open in editor" })).toBeVisible();
	const shown = (await keptPattern(page)).link;
	expect(shown).not.toBe("");
	// The editor, each time it's gone to, is there from its first frame: never an empty screen
	// first, even the first time in a visit that began here.
	await page.evaluate(() => {
		const w = window as { emptyFrames?: number };
		w.emptyFrames = 0;
		new MutationObserver(() => {
			if (document.querySelector("[aria-busy='true']")) {
				w.emptyFrames = (w.emptyFrames ?? 0) + 1;
			}
		}).observe(document.body, { childList: true, subtree: true });
	});
	await page.waitForTimeout(600);
	await goToPage(page, "Editor");
	await page.waitForURL((url) => url.pathname === "/");
	// Neither way loads the page again: something left on it is still there after.
	await page.evaluate(() => {
		(window as { stayed?: boolean }).stayed = true;
	});
	await goToPage(page, "Pattern editor");
	await onCleanPatternsPage(page);
	expect((await keptPattern(page)).link).toBe(shown);
	await expect(page.getByRole("button", { name: "Open in editor" })).toBeVisible();
	await goToPage(page, "Editor");
	await page.waitForURL((url) => url.pathname === "/");
	expect(await page.evaluate(() => (window as { stayed?: boolean }).stayed)).toBe(true);
	expect(await page.evaluate(() => (window as { emptyFrames?: number }).emptyFrames)).toBe(0);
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
	// The line between red and grey, ten steps right: red takes what grey gives up.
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
	// A reload, and a visit later, open on it again.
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

test("a pattern's seed is typed as a word or a number, from a right-click on Shuffle or under All", async ({
	page,
}) => {
	await page.goto(
		`/patterns/editor#${Buffer.from(JSON.stringify({ pattern: { kind: "triangles", seed: 5 } })).toString("base64url")}`,
	);
	await onCleanPatternsPage(page);
	const shuffle = page.getByRole("button", { name: /^Shuffle:/ });
	// Beside its field, a right-click on Shuffle opens it in a popup.
	await shuffle.click({ button: "right" });
	const popup = page.getByRole("dialog", { name: "Seed" });
	const typed = popup.getByLabel("Seed", { exact: true });
	await expect(typed).toHaveValue("5");
	// A word is a seed of its own, the same every time, and stays on show; the pattern follows
	// as it's typed, before Enter.
	await typed.clear();
	await typed.pressSequentially("linjal");
	await expect.poll(async () => (await keptPattern(page)).pattern?.seed).toBe(1031979643);
	await expect(typed).toHaveValue("linjal");
	await page.keyboard.press("Escape");
	await expect(popup).toHaveCount(0);
	// Under All it's a field of its own, showing the word typed in the popup.
	await page.locator("aside").locator("button", { hasText: /^All/ }).click();
	const field = page.getByLabel("Seed", { exact: true });
	await expect(field).toHaveValue("linjal");
	// Shuffle steps it, and the number shows.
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
	// A named zoom from the menu, one step with the buttons, and back to fitting.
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

test("/mönster, the patterns page in Swedish, goes on to /patterns with any pattern's link", async ({
	page,
}) => {
	await page.goto("/mönster");
	await expect(page).toHaveURL(/\/patterns$/);
	const shared = Buffer.from(
		JSON.stringify({ pattern: { kind: "stripes", seed: 5, colors: ["#101820", "#f2aa4c"] } }),
	).toString("base64url");
	await page.goto("about:blank");
	await page.goto(`/m%C3%B6nster#${shared}`);
	await onCleanPatternsPage(page, "/patterns/generator");
	await expect
		.poll(async () => (await keptPattern(page)).pattern)
		.toMatchObject({ kind: "stripes", seed: 5 });
});

test("the site tells a program how to link to a pattern, and its example opens that pattern", async ({
	page,
	request,
}) => {
	const index = await (await request.get("/llms.txt")).text();
	const link = index.match(/https?:\/\/\S+\/patterns#[\w-]+/)?.[0] ?? "";
	expect(link).not.toBe("");
	await page.goto(new URL(link).pathname + new URL(link).hash);
	await onCleanPatternsPage(page, "/patterns/generator");
	await expect(page.getByRole("button", { name: /Chevrons/ }).first()).toBeVisible();
	await expect(page.locator("[data-why-not]")).toHaveCount(0);
	await expect
		.poll(async () => (await keptPattern(page)).pattern)
		.toMatchObject({ kind: "chevrons", variant: "down", colorShares: [1.35, 0.45, 1.2] });
});

test("the site tells a program how to draw: an index, the guide, the format, a checker and the templates", async ({
	request,
}) => {
	const index = await (await request.get("/llms.txt")).text();
	expect(index).toContain("/guide.md");
	expect(index).toContain("/schema.json");
	const guide = await request.get("/guide.md");
	expect(guide.headers()["content-type"]).toContain("text/markdown");
	expect(await guide.text()).toContain("# Drawing a document");
	const schema = await (await request.get("/schema.json")).json();
	expect(Object.keys(schema.properties)).toContain("shapes");
	// Every template opens by the checker's own word, and something that isn't a document doesn't.
	const starters: { id: string; document: string }[] = await (
		await request.get("/api/starters")
	).json();
	expect(starters.length).toBeGreaterThan(5);
	const prism = await (await request.get(starters[0].document)).text();
	const checked = await (await request.post("/api/check", { data: prism })).json();
	expect(checked.opens).toBe(true);
	expect(checked.warnings).toEqual([]);
	const refused = await (
		await request.post("/api/check", { data: '{"shapes":[{"id":1}]}' })
	).json();
	expect(refused.opens).toBe(false);
	expect(refused.errors.length).toBeGreaterThan(0);
	expect((await request.post("/api/check", { data: "not json" })).status()).toBe(400);
});

test("Share this document makes a public link that opens the document, and Stop sharing ends it", async ({
	page,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await openEditor(page);
	const name = await read(page, (s) => s.doc.name);
	const shapes = await read(page, (s) => s.doc.shapes.length);
	await page.getByRole("menuitem", { name: "File" }).click();
	await page.getByRole("menuitem", { name: "Share this document…" }).click();
	const dialog = page.getByRole("dialog");
	await expect(dialog.getByText("anyone with the link")).toBeVisible();
	await dialog.getByRole("button", { name: "Create link", exact: true }).click();
	const link = dialog.locator("[data-shared-link]");
	await expect(link).toBeVisible();
	const url = (await link.textContent()) ?? "";
	await dialog.getByRole("button", { name: "Copy link", exact: true }).click();
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);

	// Someone else opens it: the editor starts on that document, under an id of its own.
	const other = await context.newPage();
	await other.goto(new URL(url).pathname);
	await expect(other.getByRole("button", { name: "Edit a copy" })).toBeVisible({ timeout: 20_000 });
	expect(new URL(other.url()).pathname).toBe(new URL(url).pathname);
	await expect
		.poll(() =>
			other.evaluate(
				() =>
					(
						globalThis as unknown as {
							__editorStore?: { getState: () => { doc: { name: string; shapes: unknown[] } } };
						}
					).__editorStore?.getState().doc.name,
			),
		)
		.toBe(name);
	expect(
		await other.evaluate(
			() =>
				(
					globalThis as unknown as {
						__editorStore: { getState: () => { doc: { shapes: unknown[] } } };
					}
				).__editorStore.getState().doc.shapes.length,
		),
	).toBe(shapes);

	// It opens to be looked at, saying whose it is; Edit a copy makes it one's own. It's the first
	// starter, which moves, so it has a scrub bar.
	await expect(other.getByText("made by someone else")).toBeVisible();
	await expect(other.getByRole("slider", { name: "Time" })).toBeVisible();
	await other.getByRole("button", { name: "Edit a copy" }).click();
	await expect(other.getByRole("button", { name: "Edit a copy" })).toBeHidden();
	await expect.poll(() => new URL(other.url()).pathname).toBe("/editor");
	expect(await other.evaluate(() => localStorage.getItem("linjal:open"))).not.toBeNull();

	// Opened again, the dialog lists it as this document's; stopped, it's gone from there.
	await dialog.getByRole("button", { name: "Close" }).last().click();
	await page.getByRole("menuitem", { name: "File" }).click();
	await page.getByRole("menuitem", { name: "Share this document…" }).click();
	await expect(dialog.getByText("This document's links")).toBeVisible();
	await dialog.getByRole("button", { name: /^Stop sharing/ }).click();
	await expect(dialog.getByText("This document's links")).toBeHidden();
	const gone = await context.newPage();
	await gone.goto(new URL(url).pathname);
	await expect(gone.getByText("This link doesn't open")).toBeVisible({ timeout: 20_000 });
	await gone.getByRole("button", { name: "Go to the editor" }).click();
	await expect.poll(() => new URL(gone.url()).pathname).toBe("/editor");
	await expect(gone.locator("canvas, [data-home]").first()).toBeVisible();
});

test("a template's link opens it to be looked at: still until it's played, nothing kept, Close goes back", async ({
	page,
}) => {
	await openEditor(page);
	// Something of one's own open, to come back to.
	await act(page, (s) =>
		s.commit((doc) => {
			doc.name = "Mine";
		}),
	);
	await expect.poll(() => page.evaluate(() => localStorage.getItem("linjal:open"))).not.toBeNull();
	const mine = await read(page, (s) => s.doc.id);
	await openEditor(page, "/template/spectrum", true);
	await expect(page.getByRole("button", { name: "Edit a copy" })).toBeVisible();
	await expect(page.getByText("A template that comes with")).toBeVisible();
	// No menus, tools or panels; the artwork is still until it's played.
	await expect(page.getByRole("menuitem", { name: "File" })).toBeHidden();
	expect(await read(page, (s) => s.isPlaying)).toBe(false);
	await page.getByRole("button", { name: "Play", exact: true }).click();
	await expect.poll(() => read(page, (s) => s.isPlaying)).toBe(true);
	// A drag moves the view and doesn't stop it, and nothing changes in the document.
	const before = await read(page, (s) => ({ view: s.view }));
	const box = await page.locator("canvas").first().boundingBox();
	const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
	const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 80, y + 30, { steps: 4 });
	await page.mouse.up();
	expect(await read(page, (s) => s.view.x)).toBeCloseTo(before.view.x + 80, 0);
	expect(await read(page, (s) => s.isPlaying)).toBe(true);
	expect(await read(page, (s) => s.past.length)).toBe(0);
	// Fit puts the whole artboard back in view.
	await page.getByRole("button", { name: "Fit", exact: true }).click();
	expect(await read(page, (s) => s.view.x)).toBeCloseTo(before.view.x, 0);
	// Space pauses, and the scrub bar moves the time.
	await page.keyboard.press("Space");
	expect(await read(page, (s) => s.isPlaying)).toBe(false);
	await page.getByRole("slider", { name: "Time" }).focus();
	await page.keyboard.press("Home");
	expect(await read(page, (s) => s.time)).toBe(0);
	// An arrow key moves the playhead a frame, with Shift ten.
	const frame = () => read(page, (s) => s.time * s.doc.animation.framesPerSecond);
	await page.keyboard.press("ArrowRight");
	await page.keyboard.press("ArrowRight");
	await expect.poll(frame).toBeCloseTo(2, 5);
	await page.keyboard.press("Shift+ArrowRight");
	await expect.poll(frame).toBeCloseTo(12, 5);
	await page.keyboard.press("ArrowLeft");
	await expect.poll(frame).toBeCloseTo(11, 5);
	await page.keyboard.press("End");
	expect(await read(page, (s) => s.time)).toBeGreaterThan(1);
	// Close: back to what was open, and the template was never kept.
	expect(new URL(page.url()).pathname).toBe("/template/spectrum");
	// A reload keeps it: the address is the link.
	await page.reload();
	await expect(page.getByRole("button", { name: "Edit a copy" })).toBeVisible();
	await page.getByRole("button", { name: "Close", exact: true }).click();
	await expect.poll(() => read(page, (s) => s.doc.id)).toBe(mine);
	await expect.poll(() => new URL(page.url()).pathname).toBe("/editor");
	expect(await read(page, (s) => s.viewing)).toBeNull();
	await expect(page.getByRole("menuitem", { name: "File" })).toBeVisible();

	// Again: a double click on the artwork does nothing; Edit a copy opens it in the editor, kept.
	await openEditor(page, "/template/spectrum", true);
	await expect(page.getByRole("button", { name: "Edit a copy" })).toBeVisible();
	await page.mouse.dblclick(x, y);
	expect(await read(page, (s) => s.viewing)).not.toBeNull();
	await page.getByRole("button", { name: "Edit a copy" }).click();
	await expect(page.getByRole("menuitem", { name: "File" })).toBeVisible();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem("linjal:open")))
		.toBe(await read(page, (s) => s.doc.id));
	expect(await read(page, (s) => s.doc.name)).toBe("Spectrum");
});

test("a still drawing's preview has no play button or scrub bar", async ({ page }) => {
	await openEditor(page);
	// A document with nothing that moves, shared and opened by its link.
	const link = await page.evaluate(async () => {
		const { doc } = globalThis.__editorStore.getState();
		const still = {
			...doc,
			shapes: doc.shapes.map((shape) => ({ ...shape, effects: [], follow: null })),
			groups: doc.groups.map((group) => ({ ...group, effects: [], follow: null })),
			animation: { ...doc.animation, tracks: [] },
		};
		const response = await fetch("/api/user-docs?expiresIn=3600", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(still),
		});

		return ((await response.json()) as { url: string }).url;
	});
	await page.goto(new URL(link).pathname);
	await expect(page.getByRole("button", { name: "Edit a copy" })).toBeVisible({ timeout: 20_000 });
	await expect(page.getByRole("button", { name: "Fit", exact: true })).toBeVisible();
	await expect(page.getByRole("slider", { name: "Time" })).toBeHidden();
	await expect(page.getByRole("button", { name: /^(Play|Pause)$/ })).toBeHidden();
	expect(await read(page, (s) => s.isPlaying)).toBe(false);
});

test("a pattern's short link opens it to look at, listed in the share dialog and stopped there", async ({
	page,
	context,
	browser,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await page.goto("/patterns/editor");
	const keptLink = () =>
		page.evaluate(
			() => Object.entries(localStorage).find(([key]) => key.endsWith(":patternPage"))?.[1] ?? "",
		);
	await expect.poll(keptLink).not.toBe("");
	const before = await keptLink();
	// Copy link's arrow offers the short link, made in the dialog, permanent unless another is picked.
	await openMore(page);
	await page.getByRole("menuitem", { name: /Share this pattern/ }).click();
	await expect(page.getByRole("combobox", { name: "Keep it", exact: true })).toHaveText(
		/Permanent/,
	);
	await page.getByRole("button", { name: "Create link", exact: true }).click();
	const url = await page.locator("[data-shared-link]").textContent();
	expect(url).toMatch(/\/p\/[A-Za-z0-9_-]{12}$/);
	// Made and copied in one go.
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
	await expect(page.getByText("it never expires.", { exact: false })).toBeVisible();
	// Another browser opens it to look at, keeping nothing, then edits a copy of it.
	const other = await browser.newContext();
	const visitor = await other.newPage();
	const visitorsLink = () =>
		visitor.evaluate(
			() => Object.entries(localStorage).find(([key]) => key.endsWith(":patternPage"))?.[1] ?? "",
		);
	await visitor.goto(new URL(url ?? "").pathname);
	await expect(visitor.getByRole("button", { name: "Open in generator" })).toBeVisible({
		timeout: 20_000,
	});
	await expect(visitor.getByText(/Shared by link/)).toBeVisible();
	await expect(visitor.getByRole("button", { name: "Randomize" })).toHaveCount(0);
	expect(await visitorsLink()).toBe("");
	await visitor.getByRole("button", { name: "Open in generator" }).click();
	await expect(visitor).toHaveURL(/\/patterns\/generator$/);
	await expect.poll(visitorsLink).toBe(before);
	await expect(visitor.getByRole("button", { name: "Back to link" })).toBeDisabled();
	await other.close();
	// Reopened on the same pattern, the dialog lists it as this pattern's; changed, the link is
	// folded under the others. It stops with its key.
	await page.getByRole("button", { name: "Close" }).last().click();
	const openDialog = async () => {
		await openMore(page);
		await page.getByRole("menuitem", { name: /Share this pattern/ }).click();
	};
	await openDialog();
	await expect(page.getByText("This pattern's links")).toBeVisible();
	await page.getByRole("button", { name: "Close" }).last().click();
	await page.getByRole("button", { name: "Randomize", exact: true }).click();
	await openDialog();
	await expect(page.getByText("This pattern's links")).toBeHidden();
	await page.getByRole("button", { name: /Other pattern links \(1\)/ }).click();
	await page.getByRole("button", { name: /^Stop sharing/ }).click();
	await expect(page.getByRole("button", { name: /Other pattern links/ })).toHaveCount(0);
});

test("a setting's own settings are grouped under it, and found by its name", async ({ page }) => {
	// Not a Guilloche, which has borders of its own beside the frame's.
	await openTriangles(page);
	await page.getByRole("group", { name: "Settings shown" }).getByText("All").click();
	await page.getByRole("textbox", { name: "Margin", exact: true }).fill("60");
	await page.keyboard.press("Enter");
	await page.getByRole("combobox", { name: "Margin fill" }).click();
	await page.getByRole("option", { name: "Linear gradient" }).click();
	const fill = page.getByRole("group", { name: "Margin fill", exact: true });
	await expect(fill.getByRole("textbox", { name: "Angle", exact: true })).toBeVisible();
	await expect(fill.getByRole("textbox", { name: "Stop color", exact: true })).toBeVisible();
	// The controls stay on the panel's one column; only the labels are set in.
	const leftOf = async (one: ReturnType<typeof page.locator>) =>
		Math.round((await one.boundingBox())?.x ?? 0);
	expect(await leftOf(fill.getByRole("button", { name: "Pick stop color" }))).toBe(
		(await leftOf(fill.getByRole("combobox", { name: "Margin fill" }))) + 3,
	);
	// The first stop's color is at the other end once the gradient is reversed.
	const position = fill.getByRole("textbox", { name: "Stop position", exact: true });
	const before = Number(await position.inputValue());
	await fill.getByRole("button", { name: "Reverse", exact: true }).click();
	await expect(position).toHaveValue(String(100 - before));
	// The picked border's fields are under its own row.
	await page.getByRole("button", { name: "Add border" }).click();
	await page.getByRole("button", { name: "Add border" }).click();
	const first = page.getByRole("group", { name: "Border 1", exact: true });
	const second = page.getByRole("group", { name: "Border 2", exact: true });
	await expect(second.getByRole("textbox", { name: "Border width", exact: true })).toBeVisible();
	await expect(first.getByRole("textbox")).toHaveCount(0);
	await first.getByRole("button", { name: "Border 1", exact: true }).click();
	await expect(first.getByRole("textbox", { name: "Border width", exact: true })).toBeVisible();
	await expect(second.getByRole("textbox")).toHaveCount(0);
	// Searched, a field is shown with the row it belongs to, and found by that row's name as well.
	await page.getByRole("button", { name: "Search every setting" }).click();
	const search = page.getByRole("textbox", { name: "Search settings" });
	await search.fill("position");
	await expect(position).toBeVisible();
	await expect(fill.getByRole("combobox", { name: "Margin fill" })).toBeVisible();
	await expect(fill.getByRole("textbox", { name: "Angle", exact: true })).toBeHidden();
	await search.fill("border width");
	await expect(first.getByRole("textbox", { name: "Border width", exact: true })).toBeVisible();
	await expect(first.getByRole("button", { name: "Border 1", exact: true })).toBeVisible();
	await expect(first.getByRole("textbox", { name: "Border color", exact: true })).toBeHidden();
	await expect(fill).toBeHidden();
	await search.fill("margin fill");
	await expect(fill.getByRole("textbox", { name: "Angle", exact: true })).toBeVisible();
	// The words can be of any level, in any order.
	const stopColor = fill.getByRole("textbox", { name: "Stop color", exact: true });

	for (const words of ["margin fill stop color", "stop color", "color stop"]) {
		await search.fill(words);
		await expect(stopColor).toBeVisible();
		await expect(position).toBeHidden();
		await expect(first).toBeHidden();
	}

	await search.fill("margin fill angle");
	await expect(fill.getByRole("textbox", { name: "Angle", exact: true })).toBeVisible();
	await expect(stopColor).toBeHidden();
	// Color alone finds each with its owner's row.
	await search.fill("color");
	await expect(stopColor).toBeVisible();
	await expect(fill.getByRole("combobox", { name: "Margin fill" })).toBeVisible();
	await expect(first.getByRole("textbox", { name: "Border color", exact: true })).toBeVisible();
	await expect(first.getByRole("button", { name: "Border 1", exact: true })).toBeVisible();
	await expect(second).toBeHidden();
	// A setting that's only there once its owner is on is found by the owner, the way to it.
	await search.fill("frame");
	await fill.getByRole("combobox", { name: "Margin fill" }).click();
	await page.getByRole("option", { name: "None" }).click();
	await search.fill("margin fill color");
	await expect(fill.getByRole("combobox", { name: "Margin fill" })).toBeVisible();
	await search.fill("frame");
	await first.getByRole("button", { name: "Remove border 1" }).click();
	await first.getByRole("button", { name: "Remove border 1" }).click();
	await search.fill("border color");
	await expect(page.getByRole("button", { name: "Add border" })).toBeVisible();
});

test("the inspector's search finds a background's color with its row, on or off", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (state) => {
		const { doc, commit, select, setPreferences, setInspectorQuery } = state;
		const id = doc.shapes[0].id;
		commit((draft) => {
			draft.shapes[0].isLocked = false;
			draft.shapes[0].fill = {
				kind: "dots",
				color: "#ffffff",
				backgroundColor: "#07080b",
				dotSpacing: 8,
				dotSizeShare: 0.7,
				dotSizeShareAtEnd: 0.1,
				fadeAngle: 90,
				gridAngle: 45,
				span: "surface",
			};
		});
		select({ shapeIds: [id] });
		setPreferences({ inspectorTab: "style" });
		setInspectorQuery("background color");
	});
	const group = page.getByRole("group", { name: "Background", exact: true });
	const color = group.getByRole("textbox", { name: "Background color", exact: true });
	const background = group.getByRole("switch", { name: "Background", exact: true });
	await expect(color).toBeVisible();
	await expect(background).toBeVisible();
	await expect(page.getByRole("textbox", { name: "Dot color" })).toBeHidden();
	await background.click();
	await expect(color).toHaveCount(0);
	await expect(background).toBeVisible();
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

test("the inspector's searches find settings under the one they belong to, by their old names too", async ({
	page,
}) => {
	await openEditor(page, "/template/lit-gem");
	await act(page, (state) => {
		state.commit((doc) => {
			const [gem, lamp] = doc.shapes;
			gem.stroke.enabled = true;
			gem.stroke.dashLength = 12;
			gem.stroke.widthProfile = [
				[0, 0.2],
				[1, 1],
			];
			gem.facets.lightIds = [lamp.id];
			lamp.light.cone.enabled = true;
			doc.background.pattern = "dots";
		});
	});
	const finds = async (index: number | null, query: string, owner: string, field: string) => {
		await act(
			page,
			(state, [at, words]) => {
				state.select({ shapeIds: at === null ? [] : [state.doc.shapes[at].id] });
				state.setInspectorQuery(words);
			},
			[index, query] as [number | null, string],
		);
		const group = page.getByRole("group", { name: owner, exact: true });
		await expect(group.getByText(field, { exact: true }).last()).toBeVisible();
		await expect(group.getByText(owner, { exact: true }).first()).toBeVisible();
	};
	await finds(0, "profile shape", "Profile", "Profile shape");
	await finds(0, "gap dash", "Dash length", "Dash gap");
	await finds(1, "cone width", "Cone", "Width");
	await finds(null, "pattern color", "Pattern", "Pattern color");
	await act(page, (state) => {
		state.select({ shapeIds: [state.doc.shapes[0].id] });
		state.setInspectorQuery("light color");
	});
	await expect(
		page
			.getByRole("group", { name: "Lights", exact: true })
			.getByRole("slider", { name: "Light color" }),
	).toBeVisible();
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
	// Keyframed, Auto takes its keyframes with it, or they'd put a color back.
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
	// At their edge as well, up against the switch.
	await words.click({ position: { x: 1, y: 8 } });
	await expect(autoSelect).toBeChecked({ checked: wasOn });

	// The Artboard tool's, whose words also say what it does.
	await act(page, (s) => s.setTool("artboard"));
	const scales = page.getByRole("switch", { name: "Scale artwork" }).first();
	await page.getByText("Scale artwork", { exact: true }).first().click();
	await expect(scales).toBeChecked();
	await page.mouse.move(600, 500);
	await page.getByText("Scale artwork", { exact: true }).first().hover();
	await expect(page.getByText(/^The artwork gets larger or smaller/)).toBeVisible();
});

test("the editor's shortcuts stand down behind a dialog, and undoing works beside one", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) => s.select({ shapeIds: [s.doc.shapes[0].id] }));
	const state = () =>
		read(page, (s) => ({
			count: s.doc.shapes.length,
			tool: s.tool,
			editing: s.selection.editingId,
			selected: s.selection.shapeIds.length,
		}));
	const before = await state();

	await act(page, (s) => s.setDialog("export"));
	const dialog = page.getByRole("dialog", { name: "Export" });
	await dialog.getByRole("tab", { name: "GIF" }).click();
	// Tab moves through it, all the way to its main action.
	const main = dialog.getByRole("button", { name: "Export GIF" });

	for (let i = 0; i < 25 && !(await main.evaluate((el) => el === document.activeElement)); i++) {
		await page.keyboard.press("Tab");
	}

	await expect(main).toBeFocused();

	for (const key of ["Delete", "Control+d", "p", "Control+a"]) {
		await page.keyboard.press(key);
	}

	expect(await state()).toEqual(before);
	// The Escape that closes it doesn't let go of what's selected as well.
	await page.keyboard.press("Escape");
	await expect(dialog).toHaveCount(0);
	expect(await state()).toEqual(before);
	await page.keyboard.press("Control+d");
	await expect.poll(async () => (await state()).count).toBe(before.count + 1);

	// Beside a dialog that shows its settings on the artwork, only undoing and zooming work.
	await act(page, (s) => s.setDialog("repeat"));
	const beside = page.getByRole("dialog");
	await beside.getByRole("button", { name: "Cancel" }).focus();
	await page.keyboard.press("Delete");
	expect((await state()).count).toBe(before.count + 1);
	await page.keyboard.press("Control+z");
	await expect.poll(async () => (await state()).count).toBe(before.count);
	await page.keyboard.press("Escape");
	await expect(beside).toHaveCount(0);

	// They're still listed while the list itself is what's open.
	await act(page, (s) => s.setDialog("keys"));
	await expect(page.getByRole("dialog").getByText("Toggle point editing")).toBeVisible();
	await expect(
		page.getByRole("dialog").getByText("Duplicate", { exact: true }).first(),
	).toBeVisible();
});

test("About is a splash with the version and where to write, the same on every page", async ({
	page,
}) => {
	const dialog = page.getByRole("dialog", { name: "About Linjal" });
	const looksRight = async () => {
		await expect(
			dialog.getByText("Linjal is free, has no ads, and is made by one developer."),
		).toBeVisible();
		await expect(dialog.getByRole("img", { name: /mark/ })).toBeVisible();
		await expect(dialog.getByText(/^Version \w+ \d+, \d{4} \([0-9a-f]{7}\)$/)).toBeVisible();
		const problem = await dialog
			.getByRole("link", { name: "Report a problem" })
			.getAttribute("href");
		expect(new URL(problem ?? "").pathname).toBe("/leonlarsson/linjal/issues/new");
		expect(new URL(problem ?? "").searchParams.get("body")).toMatch(/Version: .+/);
		await expect(dialog.getByRole("link", { name: "Request a feature" })).toBeVisible();
		await expect(dialog.getByRole("link", { name: "Support Linjal" })).toBeVisible();
		await expect
			.poll(() => dialog.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth))
			.toBeGreaterThan(0);
		await page.keyboard.press("Escape");
		await expect(dialog).toHaveCount(0);
	};
	await page.goto("/");
	await page.getByRole("button", { name: "About", exact: true }).click();
	await looksRight();
	await page.goto("/patterns/editor");
	await openMore(page);
	await page.getByRole("menuitem", { name: "About Linjal" }).click();
	await looksRight();
	await openEditor(page);
	await page.getByRole("menuitem", { name: "Help" }).click();
	await page.getByRole("menuitem", { name: "About Linjal" }).click();
	await looksRight();
	// The pattern generator is a click away, and About isn't left open behind.
	await act(page, (s) => s.setDialog("about"));
	await dialog.getByRole("button", { name: "Open pattern generator" }).click();
	await expect(page).toHaveURL(/\/patterns\/generator$/);
	await expect(dialog).toHaveCount(0);
	await openMore(page);
	await page.getByRole("menuitem", { name: "About Linjal" }).click();
	await expect(dialog.getByRole("button", { name: "Open pattern generator" })).toHaveCount(0);
	await page.keyboard.press("Escape");
	// The page's undo doesn't work behind it, and does once it's closed.
	await page.getByRole("button", { name: "Randomize" }).click();
	const undo = page.getByRole("button", { name: /^Undo/ });
	await expect(undo).toBeEnabled();
	await openMore(page);
	await page.getByRole("menuitem", { name: "About Linjal" }).click();
	await expect(dialog).toBeVisible();
	await page.keyboard.press("Control+z");
	await page.keyboard.press("Escape");
	await expect(dialog).toHaveCount(0);
	await expect(undo).toBeEnabled();
	await page.keyboard.press("Control+z");
	await expect(undo).toBeDisabled();
	// On a phone it's whole on the screen, its picture above the words.
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/patterns/editor");
	await openMore(page);
	await page.getByRole("menuitem", { name: "About Linjal" }).click();
	const box = await dialog.boundingBox();
	const picture = await dialog.locator("img").boundingBox();
	expect((box?.x ?? -1) >= 0 && (box?.y ?? -1) >= 0).toBe(true);
	expect((box?.y ?? 0) + (box?.height ?? 999)).toBeLessThanOrEqual(844);
	expect(picture?.width ?? 0).toBeGreaterThan(350);
});

test("Ctrl+Z works in the editor with a slider just dragged", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.select({ ...s.selection, shapeIds: [s.doc.shapes[1]?.id].filter((id) => id !== undefined) }),
	);
	await page.getByRole("tab", { name: "Style" }).click();
	const box = await page.locator("input[type=range]").first().locator("xpath=..").boundingBox();

	if (!box) {
		throw new Error("no slider");
	}

	const steps = await read(page, (s) => s.past.length);
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2 + 25, box.y + box.height / 2, { steps: 4 });
	await page.mouse.up();
	expect(await read(page, (s) => s.past.length)).toBe(steps + 1);
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.past.length)).toBe(steps);
	// And Space plays.
	await page.keyboard.press("Space");
	await expect.poll(() => read(page, (s) => s.isPlaying)).toBe(true);
	await page.keyboard.press("Space");
	await expect.poll(() => read(page, (s) => s.isPlaying)).toBe(false);
});

test("Space on a focused button or switch works that, and doesn't play", async ({ page }) => {
	await openEditor(page);
	const isPlaying = () => read(page, (s) => s.isPlaying);
	const autoSelect = page.getByRole("switch", { name: "Auto-select" });
	await expect(autoSelect).toBeChecked();
	await autoSelect.focus();
	await page.keyboard.press("Space");
	await expect(autoSelect).not.toBeChecked();
	expect(await isPlaying()).toBe(false);
	await page.getByRole("button", { name: "Export" }).first().focus();
	await page.keyboard.press("Space");
	await expect(page.getByRole("dialog", { name: "Export" })).toBeVisible();
	expect(await isPlaying()).toBe(false);
});
