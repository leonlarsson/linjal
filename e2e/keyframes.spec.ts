import { act, expect, onCanvas, openEditor, openTab, read, test } from "./editor";
import { click, startBlank } from "./penHands";

test("K sets keyframes, and moving the shape later sets more", async ({ page }) => {
	await openEditor(page);
	await click(page, [256, 300]);
	await page.keyboard.press("k");
	await act(page, (s) => s.setTime(2));
	// Long enough after the click that selected it for the press not to count as a double click.
	await page.waitForTimeout(600);
	const from = await onCanvas(page, [256, 300]);
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(from.x + 60, from.y - 40, { steps: 5 });
	await page.mouse.up();
	const keys = await read(page, (s) =>
		s.doc.animation.tracks
			.filter(
				(track) => track.shapeId === s.selection.shapeIds[0] && track.property === "transform.x",
			)
			.map((track) => track.keys.map((key) => key.time)),
	);
	expect(keys).toEqual([[0, 2]]);
	// Back at the start the shape is where it was: the move was a keyframe, not a new place.
	await act(page, (s) => s.setTime(0));
	expect(
		await read(
			page,
			(s) => s.doc.shapes.find((shape) => shape.id === s.selection.shapeIds[0])?.transform.x,
		),
	).toBe(0);
});

test("a fill is keyframed whole: a color at one keyframe, a gradient at the next", async ({
	page,
}) => {
	await openEditor(page);
	await startBlank(page);
	await page.keyboard.press("r");
	const from = await onCanvas(page, [100, 100]);
	const to = await onCanvas(page, [300, 260]);
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(to.x, to.y, { steps: 5 });
	await page.mouse.up();
	await page.keyboard.press("v");
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes[0].fill = { kind: "solid", color: "#ff3355" };
		}),
	);

	await openTab(page, "Style");
	const fillKeys = page.getByRole("button", { name: "Animate fill", exact: true });
	await expect(fillKeys).toHaveCount(2);
	await fillKeys.last().click();
	await expect(page.getByRole("button", { name: "Remove fill keyframe" })).toHaveCount(2);
	await act(page, (s) => s.setTime(1));
	await page.getByRole("combobox", { name: "Paint" }).last().click();
	await page.getByRole("option", { name: "Linear gradient" }).click();

	const [track] = await read(page, (s) => s.doc.animation.tracks);
	expect(track.property).toBe("fill");
	expect(track.keys.map((key) => (key.value as { kind: string }).kind)).toEqual([
		"solid",
		"linear",
	]);
	expect(await read(page, (s) => s.doc.shapes[0].fill?.kind)).toBe("solid");
	await expect(page.getByRole("button", { name: "Remove fill keyframe" }).first()).toBeVisible();

	// No fill takes the keyframes away with it.
	await page.getByRole("combobox", { name: "Paint" }).last().click();
	await page.getByRole("option", { name: "None" }).click();
	expect(await read(page, (s) => s.doc.animation.tracks)).toHaveLength(0);
	expect(await read(page, (s) => s.doc.shapes[0].fill)).toBeNull();
});

test("keyframes are boxed, copied, given a custom curve and fitted to a shorter loop", async ({
	page,
}) => {
	await openEditor(page);
	await startBlank(page);
	await page.keyboard.press("r");
	const from = await onCanvas(page, [100, 100]);
	const to = await onCanvas(page, [200, 200]);
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(to.x, to.y, { steps: 5 });
	await page.mouse.up();
	await page.keyboard.press("v");
	await page.keyboard.press("k");
	await act(page, (s) => s.setTime(1));
	await page.keyboard.press("k");
	const timesOf = () =>
		read(page, (s) =>
			s.doc.animation.tracks[0].keys.map((key) => Math.round(key.time * 100) / 100),
		);
	expect(await timesOf()).toEqual([0, 1]);

	// A drag across the lanes boxes the keyframes at one second: all five properties' worth.
	const marks = page.locator("[data-key-ids]");
	const last = await marks.last().boundingBox();
	const first = await marks.first().boundingBox();

	if (!first || !last) {
		throw new Error("no keyframes in the timeline");
	}

	await page.mouse.move(first.x + 60, first.y - 4);
	await page.mouse.down();
	await page.mouse.move(last.x + 40, last.y + 20, { steps: 6 });
	await page.mouse.up();
	expect(await read(page, (s) => s.selectedKeyIds.length)).toBe(5);

	await page.keyboard.press("Control+c");
	await act(page, (s) => s.setTime(2));
	await page.keyboard.press("Control+v");
	await expect.poll(timesOf).toEqual([0, 1, 2]);
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(1);

	await page.getByRole("button", { name: /of selected keyframes$/ }).click();
	await page.getByRole("menuitem", { name: /Custom curve/ }).click();
	await page.getByRole("dialog").getByRole("textbox", { name: "Start X" }).fill("0.8");
	await page.getByRole("dialog").getByRole("textbox", { name: "Start X" }).press("Enter");
	await page.getByRole("button", { name: "Apply" }).click();
	const key = await read(page, (s) => s.doc.animation.tracks[0].keys[2]);
	expect(key.ease).toBe("custom");
	expect(key.easeCurve).toEqual([0.8, 0, 0.35, 1]);

	await act(page, (s) =>
		s.commit((doc) => {
			doc.animation.duration = 1;
		}),
	);
	await page.getByRole("button", { name: "Fit 5 keyframes" }).click();
	expect(await timesOf()).toEqual([0, 0.5, 1]);
	await expect(page.getByRole("button", { name: /Fit \d+ keyframe/ })).toHaveCount(0);
});

test("any number or color of a shape takes keyframes: a dash length, an effect's amount", async ({
	page,
}) => {
	await openEditor(page);
	await startBlank(page);
	await page.keyboard.press("r");
	const from = await onCanvas(page, [100, 100]);
	const to = await onCanvas(page, [300, 260]);
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(to.x, to.y, { steps: 5 });
	await page.mouse.up();
	await page.keyboard.press("v");

	await openTab(page, "Style");
	await page.getByRole("button", { name: "Animate dash length", exact: true }).click();
	await act(page, (s) => s.setTime(1));
	const dash = page.getByRole("textbox", { name: "Dash length", exact: true });
	await dash.fill("24");
	await dash.press("Enter");
	await expect(
		page.getByRole("button", { name: "Remove dash length keyframe", exact: true }),
	).toBeVisible();

	await openTab(page, "Effects");
	await page.getByRole("button", { name: "Add effect" }).click();
	await page.getByRole("menuitem", { name: /Pulse/ }).first().click();
	await page.getByRole("button", { name: "Animate pulse amount", exact: true }).click();

	const tracks = await read(page, (s) =>
		s.doc.animation.tracks.map((track) => ({
			property: track.property,
			values: track.keys.map((key) => key.value),
			effectId: s.doc.shapes[0].effects[0].id,
		})),
	);
	expect(tracks[0]).toMatchObject({ property: "stroke.dashLength", values: [0, 24] });
	expect(tracks[1].property).toBe(`effects.${tracks[1].effectId}.amount`);
	// The timeline names them by what they are, not by their path.
	const timeline = page.getByRole("region", { name: "Timeline" });
	await expect(timeline.getByText("Stroke dash length")).toBeVisible();
	await expect(timeline.getByText("Pulse amount")).toBeVisible();
	expect(await read(page, (s) => s.doc.shapes[0].stroke.dashLength)).toBe(0);
});

test("a text's path offset takes keyframes, and the text travels along its line", async ({
	page,
}) => {
	await openEditor(page);
	await startBlank(page);
	await page.keyboard.press("t");
	const at = await onCanvas(page, [256, 120]);
	await page.mouse.click(at.x, at.y);
	const dialog = page.getByRole("dialog");
	await dialog.getByRole("textbox").first().fill("Hello");
	await dialog.getByRole("button", { name: "Place text" }).click();
	await expect.poll(() => read(page, (s) => s.doc.shapes.length)).toBe(1);
	await act(page, (s) =>
		s.commit((doc) => {
			const text = doc.shapes[0];
			doc.shapes.push({
				...structuredClone(JSON.parse(JSON.stringify(text))),
				id: "line",
				name: "Line",
				text: null,
				fill: null,
				surfaces: {},
				points: [
					{ id: "a", x: 60, y: 400, isDot: false, cornerRadius: null },
					{ id: "b", x: 450, y: 400, isDot: false, cornerRadius: null },
				],
				edges: [
					{
						id: "ab",
						a: "a",
						b: "b",
						handleA: [80, -260],
						handleB: [-80, -260],
						color: null,
						width: null,
						isHidden: false,
					},
				],
				origin: [256, 300],
				transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
			});
		}),
	);
	const select = (ids: "all" | "text") =>
		act(
			page,
			(s, which) =>
				s.select({
					shapeIds: which === "all" ? s.doc.shapes.map((shape) => shape.id) : [s.doc.shapes[0].id],
					editingId: null,
					pointIds: [],
					edgeIds: [],
					surfaceKeys: [],
				}),
			ids,
		);
	await select("all");
	await page.getByRole("menuitem", { name: "Object" }).click();
	await page.getByRole("menuitem", { name: "Put text on path" }).click();
	await select("text");
	const outline = await read(page, (s) => JSON.stringify(s.doc.shapes[0].points));

	// A keyframe where it is at the start, another further along a second later.
	await page.getByRole("button", { name: "Animate path offset" }).click();
	await act(page, (s) => s.setTime(1));
	const slider = page.getByRole("slider", { name: "Path offset" });
	await slider.focus();

	for (let step = 0; step < 20; step++) {
		await page.keyboard.press("ArrowRight");
	}

	const keys = await read(
		page,
		(s) =>
			s.doc.animation.tracks
				.find((track) => track.property === "text.onPath.offset")
				?.keys.map((key) => [key.time, key.value]) ?? [],
	);
	expect(keys).toEqual([
		[0, 0],
		[1, 0.2],
	]);
	expect(await read(page, (s) => s.doc.shapes[0].text?.onPath?.offset)).toBe(0);
	expect(await read(page, (s) => JSON.stringify(s.doc.shapes[0].points))).toBe(outline);
	await expect(page.getByText("Path offset", { exact: true })).toHaveCount(2);
});

test("scrubbing keeps the keyframes picked, and new keyframes take the easing chosen for them", async ({
	page,
}) => {
	await openEditor(page);
	await click(page, [256, 300]);
	await page.keyboard.press("k");
	const firstEases = await read(page, (s) =>
		s.doc.animation.tracks
			.filter((track) => track.shapeId === s.selection.shapeIds[0])
			.flatMap((track) => track.keys.map((key) => key.ease)),
	);
	expect(new Set(firstEases)).toEqual(new Set(["easeInOut"]));
	await act(page, (s) =>
		s.setSelectedKeyIds(
			s.doc.animation.tracks
				.filter((track) => track.shapeId === s.selection.shapeIds[0])
				.flatMap((track) => track.keys.map((key) => key.id)),
		),
	);
	const picked = await read(page, (s) => s.selectedKeyIds.length);
	expect(picked).toBeGreaterThan(0);
	const timeline = page.getByLabel("Timeline", { exact: true });
	const ruler = await timeline.locator('[class*="ruler"]').first().boundingBox();

	if (!ruler) {
		throw new Error("no ruler");
	}

	await page.mouse.move(ruler.x + ruler.width * 0.3, ruler.y + ruler.height / 2);
	await page.mouse.down();
	await page.mouse.move(ruler.x + ruler.width * 0.6, ruler.y + ruler.height / 2, { steps: 4 });
	await page.mouse.up();
	expect(await read(page, (s) => s.time)).toBeGreaterThan(0.5);
	expect(await read(page, (s) => s.selectedKeyIds.length)).toBe(picked);
	// With Linear chosen for new keyframes, the next one is linear and the old ones keep theirs.
	await act(page, (s) => s.setDialog("preferences"));
	await page
		.getByRole("dialog")
		.getByLabel(/^Search/)
		.fill("easing");
	await page.getByRole("combobox", { name: "Easing of new keyframes" }).click();
	await page.getByRole("option", { name: "Linear" }).click();
	await act(page, (s) => s.setDialog(null));
	await expect(page.getByRole("dialog")).toBeHidden();
	await page.getByRole("button", { name: "Add keyframe" }).click();
	const eases = await read(page, (s) =>
		s.doc.animation.tracks
			.find(
				(track) => track.shapeId === s.selection.shapeIds[0] && track.property === "transform.x",
			)
			?.keys.map((key) => key.ease),
	);
	expect(eases).toEqual(["easeInOut", "linear"]);
	// A press on a lane with no keyframe under it lets go of them.
	const lane = await timeline.locator('[class*="lane"]').first().boundingBox();

	if (!lane) {
		throw new Error("no lane");
	}

	await page.mouse.click(lane.x + lane.width * 0.9, lane.y + lane.height / 2);
	expect(await read(page, (s) => s.selectedKeyIds.length)).toBe(0);
});

test("Select all takes the keyframes after a press in the timeline, and the shapes after one on the canvas", async ({
	page,
}) => {
	await openEditor(page);
	await click(page, [256, 300]);
	await page.keyboard.press("k");
	await act(page, (s) => s.setTime(1));
	await page.getByRole("button", { name: "Add keyframe" }).click();
	const all = await read(page, (s) =>
		s.doc.animation.tracks
			.filter((track) => track.shapeId === s.selection.shapeIds[0])
			.reduce((count, track) => count + track.keys.length, 0),
	);
	const timeline = page.getByLabel("Timeline", { exact: true });
	const ruler = await timeline.locator('[class*="ruler"]').first().boundingBox();

	if (!ruler) {
		throw new Error("no ruler");
	}

	await page.mouse.click(ruler.x + ruler.width * 0.5, ruler.y + ruler.height / 2);
	await page.keyboard.press("Control+a");
	expect(await read(page, (s) => s.selectedKeyIds.length)).toBe(all);
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(1);
	await page.keyboard.press("Control+Shift+a");
	expect(await read(page, (s) => s.selectedKeyIds.length)).toBe(0);
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(1);
	await page.waitForTimeout(600);
	await click(page, [256, 300]);
	await page.keyboard.press("Control+a");
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(
		await read(page, (s) => s.doc.shapes.length),
	);
	expect(await read(page, (s) => s.selectedKeyIds.length)).toBe(0);
});
