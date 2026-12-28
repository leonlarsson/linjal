import { act, expect, onCanvas, openEditor, openTab, read, test } from "./editor";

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
	await page.keyboard.press("Control+c");
	await page.keyboard.press("Control+v");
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

	await selectShape(secondId);
	await copyKey("kc", 1);
	await page.keyboard.press("Control+v");
	await expect.poll(keysOf).toContainEqual(doc);
	expect((await keysOf()).length).toBe(3);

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

test("the background's settings take keyframes, with a row of their own in the timeline", async ({
	page,
}) => {
	await openEditor(page);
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
	expect(await read(page, (s) => s.doc.background.patternSize)).toBe(size);
	const timeline = page.getByLabel("Timeline", { exact: true });
	await expect(timeline.getByText("Document", { exact: true })).toBeVisible();
	await expect(timeline.getByText("Cell size", { exact: true })).toBeVisible();
});
