import { act, expect, onCanvas, openEditor, openTab, read, test } from "./editor";
import { startBlank } from "./penHands";

test("shapes are united and subtracted from the options bar, and undo brings them back", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes = [];
			doc.groups = [];
		}),
	);
	const draw = async (key: string, from: [number, number], to: [number, number]) => {
		await page.keyboard.press(key);
		const start = await onCanvas(page, from);
		const end = await onCanvas(page, to);
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await page.mouse.move(end.x, end.y, { steps: 5 });
		await page.mouse.up();
	};
	await draw("r", [80, 120], [300, 340]);
	await draw("o", [200, 60], [440, 300]);
	await page.keyboard.press("v");
	// One shape can't be combined: the buttons wait for a second.
	await expect(page.getByRole("button", { name: "Unite", exact: true })).toBeDisabled();
	await page.keyboard.press("Control+a");
	await page.getByRole("button", { name: "Subtract", exact: true }).click();
	let shapes = await read(page, (s) => s.doc.shapes);
	expect(shapes).toHaveLength(1);
	expect(shapes[0].name).toBe("Rectangle");
	expect(shapes[0].edges.some((edge) => edge.handleA !== null)).toBe(true);
	expect(shapes[0].edges.some((edge) => edge.handleA === null && edge.handleB === null)).toBe(true);

	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(2);
	await page.keyboard.press("Control+a");
	await page.keyboard.press("Control+Alt+u");
	shapes = await read(page, (s) => s.doc.shapes);
	expect(shapes).toHaveLength(1);
	expect(await read(page, (s) => s.selection.shapeIds)).toEqual([shapes[0].id]);
});

test("corners are rounded from the panel and by dragging a corner's ring, and stay corners", async ({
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

	// The whole shape, from the panel: still four points, drawn round.
	const field = page.getByRole("textbox", { name: "Corner radius" });
	await field.fill("24");
	await field.press("Enter");
	expect(await read(page, (s) => s.doc.shapes[0].cornerRadius)).toBe(24);
	expect(await read(page, (s) => s.doc.shapes[0].points.length)).toBe(4);

	// One corner, by its ring: at the middle of the round's circle, 14 pixels further in.
	const corner = await read(page, (s) => {
		const [shape] = s.doc.shapes;
		const point = shape.points.reduce((best, one) =>
			one.x + one.y < best.x + best.y ? one : best,
		);

		// Where it is on the page: the rectangle isn't turned or resized, only moved.
		return { id: point.id, x: point.x + shape.transform.x, y: point.y + shape.transform.y };
	});
	await act(page, (s) => s.setTool("edit"));
	await act(page, (s) =>
		s.select({
			pointIds: [
				s.doc.shapes[0].points.reduce((best, one) => (one.x + one.y < best.x + best.y ? one : best))
					.id,
			],
		}),
	);
	const zoom = await read(page, (s) => s.view.zoom);
	const inward = 14 / zoom / Math.SQRT2 + 24;
	const ring = await onCanvas(page, [corner.x + inward, corner.y + inward]);
	const pulled = await onCanvas(page, [corner.x + inward + 30, corner.y + inward + 30]);
	await page.mouse.move(ring.x, ring.y);
	await page.mouse.down();
	await page.mouse.move(pulled.x, pulled.y, { steps: 5 });
	await page.mouse.up();
	// Pulled 30 along each axis into a right angle: 30 more than it had.
	const radii = await read(page, (s) =>
		Object.fromEntries(s.doc.shapes[0].points.map((point) => [point.id, point.cornerRadius])),
	);
	expect(radii[corner.id]).toBe(54);
	expect(Object.values(radii).filter((radius) => radius === null)).toHaveLength(3);
	expect(await read(page, (s) => s.doc.shapes[0].points.length)).toBe(4);
	await page.keyboard.press("Control+z");
	expect(
		await read(page, (s) => s.doc.shapes[0].points.every((point) => point.cornerRadius === null)),
	).toBe(true);
});

test("a stroke becomes an outline, and an outline is offset in a new shape", async ({ page }) => {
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
			doc.shapes[0].stroke.width = 12;
			doc.shapes[0].stroke.join = "miter";
		}),
	);

	// Only a stroke: the rectangle itself becomes the ring its stroke drew, with a hole.
	await page.keyboard.press("Control+Alt+o");
	let [ring] = await read(page, (s) => s.doc.shapes);
	expect(ring.name).toBe("Rectangle");
	expect(ring.points).toHaveLength(8);
	expect(ring.stroke.enabled).toBe(false);
	expect(ring.fill?.kind).toBe("solid");
	expect(Object.values(ring.surfaces)).toEqual([null]);
	await page.keyboard.press("Control+z");
	[ring] = await read(page, (s) => s.doc.shapes);
	expect(ring.points).toHaveLength(4);

	await page.getByRole("menuitem", { name: "Object" }).click();
	await page.getByRole("menuitem", { name: /Offset path/ }).click();
	const dialog = page.getByRole("dialog");
	await dialog.getByRole("textbox", { name: "Distance" }).fill("20");
	await dialog.getByRole("button", { name: "Miter" }).click();
	await dialog.getByRole("button", { name: "Offset", exact: true }).click();
	const shapes = await read(page, (s) => s.doc.shapes);
	expect(shapes.map((shape) => shape.name)).toEqual(["Rectangle offset", "Rectangle"]);
	const widthOf = (shape: (typeof shapes)[number]) => {
		const xs = shape.points.map((point) => point.x);

		return Math.max(...xs) - Math.min(...xs);
	};
	expect(widthOf(shapes[0]) - widthOf(shapes[1])).toBeCloseTo(40, 3);
	expect(await read(page, (s) => s.selection.shapeIds)).toEqual([shapes[0].id]);
});

test("a trimmed stroke is picked only where it's drawn", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.openDoc({ ...s.doc, shapes: [], animation: { ...s.doc.animation, tracks: [] } }),
	);
	await page.keyboard.press("p");
	const a = await onCanvas(page, [100, 200]);
	const b = await onCanvas(page, [400, 200]);
	await page.mouse.click(a.x, a.y);
	await page.mouse.click(b.x, b.y);
	await page.keyboard.press("Enter");
	await page.keyboard.press("v");
	await page.keyboard.press("Control+Shift+a");
	expect(await read(page, (s) => s.doc.shapes[0]?.edges.length)).toBe(1);
	// Only its first half is drawn.
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes[0].stroke.trimEnd = 0.5;
		}),
	);
	const gone = await onCanvas(page, [340, 200]);
	await page.mouse.click(gone.x, gone.y);
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(0);
	const drawn = await onCanvas(page, [180, 200]);
	await page.mouse.click(drawn.x, drawn.y);
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(1);
});

test("a drawn half is mirrored across its flat side, its line can be dragged, and the mirror made real", async ({
	page,
}) => {
	await openEditor(page);
	await startBlank(page);
	await page.keyboard.press("p");

	for (const spot of [
		[256, 160],
		[196, 220],
		[196, 280],
		[256, 340],
		[256, 160],
	] as [number, number][]) {
		const at = await onCanvas(page, spot);
		await page.mouse.click(at.x, at.y);
	}

	await page.keyboard.press("Escape");
	await page.keyboard.press("v");
	await act(page, (s) => s.select({ ...s.selection, shapeIds: [s.doc.shapes[0].id] }));
	await openTab(page, "Effects");
	await page.getByRole("heading", { name: "Symmetry" }).click();
	await page.getByRole("combobox", { name: "Type" }).click();
	await page.getByRole("option", { name: "Mirror horizontal" }).click();
	// The mirror's line went to the flat side by itself, not through the middle of the half.
	const originX = () => read(page, (s) => s.doc.shapes[0].origin[0] + s.doc.shapes[0].transform.x);
	expect(await originX()).toBeCloseTo(256, 3);

	const from = await onCanvas(page, [256, 250]);
	const to = await onCanvas(page, [198, 222]);
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(to.x, to.y, { steps: 5 });
	await page.mouse.up();
	expect(await originX()).toBeCloseTo(196, 3);
	expect(
		await read(page, (s) => s.doc.shapes[0].points[1].x + s.doc.shapes[0].transform.x),
	).toBeCloseTo(196, 3);

	await page.getByRole("button", { name: "Right", exact: true }).click();
	expect(await originX()).toBeCloseTo(256, 3);
	await page.getByRole("button", { name: "Apply symmetry" }).click();
	const whole = await read(page, (s) => ({
		points: s.doc.shapes[0].points.length,
		edges: s.doc.shapes[0].edges.length,
		kind: s.doc.shapes[0].symmetry.kind,
	}));
	expect(whole).toEqual({ points: 6, edges: 7, kind: "none" });
});

test("no surface goes missing when a point is dragged across the shape's other sides", async ({
	page,
}) => {
	await openEditor(page);
	const gem = await read(page, (s) => {
		const shape = s.doc.shapes.find((one) => one.name === "Gem");

		return shape && { id: shape.id, points: shape.points, edges: shape.edges, at: shape.transform };
	});

	if (!gem) {
		throw new Error("No Gem in the first starter");
	}

	await act(
		page,
		(s, id) => {
			s.setPlaying(false);
			s.setTime(0);
			s.select({ shapeIds: [id], editingId: id });
			s.setTool("edit");
		},
		gem.id,
	);
	const surfaces = async () =>
		(await page.getByText(/\d+ surfaces/).textContent())?.match(/\d+ surfaces/)?.[0];
	const before = await surfaces();
	const joined = (id: string) => gem.edges.filter((edge) => edge.a === id || edge.b === id).length;
	const [point] = [...gem.points].sort((a, b) => joined(b.id) - joined(a.id));
	const from = await onCanvas(page, [point.x + gem.at.x, point.y + gem.at.y]);
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(from.x + 90, from.y + 60, { steps: 5 });
	await page.mouse.move(from.x + 230, from.y + 130, { steps: 8 });
	await page.mouse.up();
	const moved = await read(page, (s) => {
		const shape = s.doc.shapes.find((one) => one.name === "Gem");

		return { points: shape?.points, isCrossed: !!shape?.crossing };
	});
	expect(moved.points).not.toEqual(gem.points);
	expect(moved.isCrossed).toBe(true);
	expect(await surfaces()).toBe(before);
	await act(
		page,
		(s, id) => {
			const ring = s.doc.shapes.find((one) => one.name === "Ring");
			s.select({ shapeIds: ring ? [ring.id, id] : [], editingId: null });
		},
		gem.id,
	);
	await page.keyboard.press("Control+j");
	await page.waitForFunction(() =>
		globalThis.__editorStore.getState().doc.shapes.every((one) => one.name !== "Gem"),
	);
	expect(await read(page, (s) => s.doc.shapes.filter((one) => one.crossing).length)).toBe(1);
	await page.keyboard.press("Control+z");
	// Both undone, it's as it was, with nothing kept.
	await page.keyboard.press("Control+z");
	const undone = await read(page, (s) => {
		const shape = s.doc.shapes.find((one) => one.name === "Gem");

		return { points: shape?.points, isCrossed: !!shape?.crossing };
	});
	expect(undone).toEqual({ points: gem.points, isCrossed: false });
});
