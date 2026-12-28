import { act, expect, openEditor, searchSettings, test } from "./editor";
import { openTriangles } from "./patternPages";

test("the inspector is searched by section and by setting", async ({ page }) => {
	await openEditor(page, "/template/neon-street");
	await act(page, (s) => {
		const shape = s.doc.shapes.find((candidate) => candidate.name === "Karaoke tubes");
		s.select({ ...s.selection, shapeIds: shape ? [shape.id] : [] });
	});
	const inspector = page.locator("aside");
	await searchSettings(page, "glow");
	await expect(inspector.getByText("Radius", { exact: true }).first()).toBeVisible();
	await expect(inspector.getByText("Rotation", { exact: true })).toBeHidden();

	await searchSettings(page, "rotation");
	await expect(inspector.getByText("Rotation", { exact: true })).toBeVisible();
	await expect(inspector.getByText("Position", { exact: true })).toBeHidden();

	await searchSettings(page, "zzzz");
	await expect(page.getByText("No matching settings.")).toBeVisible();
	await searchSettings(page, "");
	await page.keyboard.press("Escape");
	await expect(page.getByRole("button", { name: "Search settings" })).toBeVisible();
	await expect(inspector.getByText("Position", { exact: true })).toBeVisible();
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
	const position = fill.getByRole("textbox", { name: "Stop position", exact: true });
	const before = Number(await position.inputValue());
	await fill.getByRole("button", { name: "Reverse", exact: true }).click();
	await expect(position).toHaveValue(String(100 - before));
	await page.getByRole("button", { name: "Add border" }).click();
	await page.getByRole("button", { name: "Add border" }).click();
	const first = page.getByRole("group", { name: "Border 1", exact: true });
	const second = page.getByRole("group", { name: "Border 2", exact: true });
	await expect(second.getByRole("textbox", { name: "Border width", exact: true })).toBeVisible();
	await expect(first.getByRole("textbox")).toHaveCount(0);
	await first.getByRole("button", { name: "Border 1", exact: true }).click();
	await expect(first.getByRole("textbox", { name: "Border width", exact: true })).toBeVisible();
	await expect(second.getByRole("textbox")).toHaveCount(0);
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
