import { act, expect, onCanvas, openEditor, read, test } from "./editor";
import { click, handlesAtFirstPoint, penPress, startBlank, startBlob } from "./penHands";

test("the pen draws lines, a closed loop is a surface, and the bucket fills it", async ({
	page,
}) => {
	await openEditor(page);
	await startBlank(page);
	await page.keyboard.press("p");

	for (const point of [
		[120, 120],
		[380, 140],
		[400, 380],
		[140, 360],
		[120, 120],
	] as [number, number][]) {
		await click(page, point);
	}

	await click(page, [120, 120]);
	await click(page, [400, 380]);
	expect(await read(page, (s) => s.doc.shapes.map((shape) => shape.edges.length))).toEqual([5]);

	await page.keyboard.press("g");
	await click(page, [300, 200]);
	expect(await read(page, (s) => Object.keys(s.doc.shapes[0].surfaces).length)).toBe(1);

	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => Object.keys(s.doc.shapes[0].surfaces).length)).toBe(0);
});

test("subdividing an edge selects only the new point, which a press just beside it drags", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes = [];
			doc.groups = [];
		}),
	);
	await page.keyboard.press("p");
	const a = await onCanvas(page, [100, 256]);
	const b = await onCanvas(page, [400, 256]);
	await page.mouse.click(a.x, a.y);
	await page.waitForTimeout(700);
	await page.mouse.click(b.x, b.y);
	await page.keyboard.press("Escape");
	const edgeId = await read(page, (s) => s.doc.shapes[0].edges[0].id);
	await act(
		page,
		(s, edgeId) => {
			s.setTool("edit");
			s.select({ pointIds: [], edgeIds: [edgeId], surfaceKeys: [] });
		},
		edgeId,
	);
	await page.keyboard.press("u");
	expect(
		await read(page, (s) => [s.selection.pointIds.length, s.selection.edgeIds.length]),
	).toEqual([1, 0]);
	// A press a little to the right of it, still on the line, takes the point and not the line.
	// The ends stay where they were.
	const middle = await onCanvas(page, [250, 256]);
	await page.mouse.move(middle.x + 9, middle.y);
	await page.mouse.down();
	await page.mouse.move(middle.x + 9, middle.y + 60, { steps: 6 });
	await page.mouse.up();
	const ys = await read(page, (s) => s.doc.shapes[0].points.map((point) => Math.round(point.y)));
	expect(ys.filter((y) => y === 256)).toHaveLength(2);
});

test("the pen leaves nothing behind, and Escape steps back to the Select tool", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes = [];
			doc.groups = [];
		}),
	);
	const now = () =>
		read(page, (s) => ({
			tool: s.tool,
			editingId: s.selection.editingId,
			pointCount: s.selection.pointIds.length,
			points: s.doc.shapes.map((shape) => shape.points.length),
		}));
	await page.keyboard.press("p");

	for (const at of [
		[100, 256],
		[400, 256],
	] as [number, number][]) {
		const spot = await onCanvas(page, at);
		await page.mouse.click(spot.x, spot.y);
		await page.waitForTimeout(700);
	}

	// Escape ends the line: still the pen, and no point left marked.
	await page.keyboard.press("Escape");
	expect(await now()).toMatchObject({ tool: "pen", pointCount: 0, points: [2] });

	const stray = await onCanvas(page, [250, 150]);
	await page.mouse.click(stray.x, stray.y);
	expect((await now()).points).toEqual([3]);
	await page.keyboard.press("v");
	expect(await now()).toMatchObject({ tool: "select", editingId: null, points: [2] });

	// With no line in progress, Escape puts the pen down.
	await page.keyboard.press("p");
	await page.keyboard.press("Escape");
	expect(await now()).toMatchObject({ tool: "select", editingId: null });
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(1);
});

test("dragging out of the point a pen line closes on curves the closing stretch", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes = [];
			doc.groups = [];
		}),
	);
	await page.keyboard.press("p");
	const spots: [number, number][] = [
		[100, 100],
		[400, 100],
		[400, 400],
	];

	for (const at of spots) {
		const spot = await onCanvas(page, at);
		await page.mouse.click(spot.x, spot.y);
		await page.waitForTimeout(700);
	}

	const first = await onCanvas(page, [100, 100]);
	await page.mouse.move(first.x, first.y);
	await page.mouse.down();
	await page.mouse.move(first.x - 40, first.y - 40, { steps: 6 });
	await page.mouse.up();
	const shape = await read(page, (s) => s.doc.shapes[0]);
	expect(shape.points).toHaveLength(3);
	expect(shape.edges).toHaveLength(3);
	const closing = shape.edges[2];
	expect(closing.handleA ?? closing.handleB).toBeTruthy();
	// The line is over: the next click starts a new one instead of carrying on.
	const elsewhere = await onCanvas(page, [250, 480]);
	await page.mouse.click(elsewhere.x, elsewhere.y);
	expect(await read(page, (s) => s.doc.shapes[0].edges.length)).toBe(3);
});

test("Smooth lines up the handles of a kinked point drawn with the pen", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes = [];
			doc.groups = [];
		}),
	);
	await page.keyboard.press("p");
	const drag = async (at: [number, number], by: [number, number]) => {
		const spot = await onCanvas(page, at);
		await page.mouse.move(spot.x, spot.y);
		await page.mouse.down();
		await page.mouse.move(spot.x + by[0], spot.y + by[1], { steps: 5 });
		await page.mouse.up();
		await page.waitForTimeout(700);
	};
	await drag([300, 100], [60, 30]);
	await drag([420, 300], [0, 60]);
	await drag([300, 420], [-60, 0]);
	await drag([120, 300], [-30, -70]);
	await drag([300, 100], [40, -50]);

	await page.keyboard.press("a");
	expect(await read(page, (s) => [s.tool, s.selection.editingId !== null])).toEqual(["edit", true]);
	const top = await onCanvas(page, [300, 100]);
	await page.mouse.click(top.x, top.y);
	await page.getByRole("button", { name: "Smooth", exact: true }).first().click();
	const handles = await read(page, (s) => {
		const shape = s.doc.shapes[0];
		const id = shape.points[0].id;

		return shape.edges.flatMap((edge) =>
			edge.a === id ? [edge.handleA] : edge.b === id ? [edge.handleB] : [],
		);
	});
	expect(handles).toHaveLength(2);
	const [first, second] = handles as [number, number][];
	expect(Math.abs(first[0] * second[1] - first[1] * second[0])).toBeLessThan(1);
	expect(first[0] * second[0] + first[1] * second[1]).toBeLessThan(0);
});

test("Smooth mends a corner made of two points on one spot, a doubled edge or a speck of one", async ({
	page,
}) => {
	await openEditor(page);

	for (const fault of ["two points on one spot", "a doubled edge", "a speck of an edge"] as const) {
		// A line down, a corner, a line right: but the corner isn't one plain point.
		await act(
			page,
			(s, fault) =>
				s.commit((doc) => {
					const [shape] = doc.shapes;
					const point = (id: string, x: number, y: number) => ({
						id,
						x,
						y,
						isDot: false,
						cornerRadius: null,
					});
					const edge = (id: string, a: string, b: string) => ({
						...shape.edges[0],
						id,
						a,
						b,
						handleA: null,
						handleB: null,
					});
					const corner2 = fault === "a doubled edge" ? "corner" : "corner2";
					shape.points = [
						point("below", 100, 400),
						point("corner", 100, 200),
						point("right", 300, 100),
						...(fault === "two points on one spot" ? [point("corner2", 100, 200)] : []),
						...(fault === "a speck of an edge" ? [point("corner2", 100.4, 200)] : []),
					];
					shape.edges = [
						edge("down", "below", "corner"),
						edge("up", corner2, "right"),
						...(fault === "a doubled edge" ? [edge("down2", "corner", "below")] : []),
						...(fault === "a speck of an edge" ? [edge("speck", "corner", "corner2")] : []),
					];
					shape.surfaces = {};
					doc.shapes = [shape];
					doc.groups = [];
				}),
			fault,
		);
		await act(page, (s) => {
			const id = s.doc.shapes[0].id;
			s.select({ shapeIds: [id], editingId: id, pointIds: [], edgeIds: [], surfaceKeys: [] });
			s.setTool("edit");
		});
		const corner = await onCanvas(page, [100, 200]);
		// Long enough after the last one, on the same spot, not to be a double click.
		await page.waitForTimeout(650);
		await page.mouse.click(corner.x, corner.y);
		await page.getByRole("button", { name: "Smooth", exact: true }).first().click();
		const shape = await read(page, (s) => s.doc.shapes[0]);
		expect(shape.points, fault).toHaveLength(3);
		expect(shape.edges, fault).toHaveLength(2);
		const [down, up] = shape.edges;
		const into = (down.a === "below" ? down.handleB : down.handleA) as [number, number];
		const out = (up.b === "right" ? up.handleA : up.handleB) as [number, number];
		expect(Math.abs(into[0] * out[1] - into[1] * out[0]), fault).toBeLessThan(1);
		expect(into[0] * out[0] + into[1] * out[1], fault).toBeLessThan(0);
	}
});

test("undo takes a pen point back with its curve, the pen goes on from the one before, and a plain click closes smoothly", async ({
	page,
}) => {
	await startBlob(page);
	await page.keyboard.press("Control+z");
	expect(
		await read(page, (s) => [s.doc.shapes[0].points.length, s.doc.shapes[0].edges.length]),
	).toEqual([3, 2]);
	await penPress(page, [120, 300], [0, -60]);
	await penPress(page, [300, 100]);
	// Closed through the new fourth point, and no edge left pointing at the one that went.
	const shape = await read(page, (s) => s.doc.shapes[0]);
	const ids = shape.points.map((point) => point.id);
	expect(ids).toHaveLength(4);
	expect(shape.edges).toHaveLength(4);

	for (const id of ids) {
		expect(shape.edges.filter((edge) => edge.a === id || edge.b === id)).toHaveLength(2);
	}

	const [first, second] = (await handlesAtFirstPoint(page)) as [number, number][];
	expect(Math.abs(first[0] * second[1] - first[1] * second[0])).toBeLessThan(1);
	expect(first[0] * second[0] + first[1] * second[1]).toBeLessThan(0);
});

test("Alt closes a pen line with a corner", async ({ page }) => {
	await startBlob(page);
	await penPress(page, [300, 100], null, "Alt");
	const handles = await handlesAtFirstPoint(page);
	expect(handles).toHaveLength(2);
	expect(handles.filter((handle) => handle === null)).toHaveLength(1);
});
