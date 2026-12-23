import { act, expect, onCanvas, openEditor, openTab, read, test } from "./editor";

const click = async (page: Parameters<typeof openEditor>[0], point: [number, number]) => {
	const at = await onCanvas(page, point);
	await page.mouse.click(at.x, at.y);
};

/** An empty document, so a test draws on a clean artboard. */
const startBlank = (page: Parameters<typeof openEditor>[0]) =>
	act(page, (s) =>
		s.openDoc({ ...s.doc, shapes: [], animation: { ...s.doc.animation, tracks: [] } }),
	);

test("opens with the starter drawn and its panels", async ({ page }) => {
	await openEditor(page);
	expect(await read(page, (s) => s.doc.shapes.length)).toBeGreaterThan(0);
	await expect(page.getByRole("menuitem", { name: "File" })).toBeVisible();
	await expect(page.getByLabel("Layers", { exact: true })).toBeVisible();
	await expect(page.getByLabel("Timeline", { exact: true })).toBeVisible();
});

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
	// Reaching the first point again ended the line; a new one from it cuts the loop in two.
	await click(page, [120, 120]);
	await click(page, [400, 380]);
	expect(await read(page, (s) => s.doc.shapes.map((shape) => shape.edges.length))).toEqual([5]);

	await page.keyboard.press("g");
	await click(page, [300, 200]);
	expect(await read(page, (s) => Object.keys(s.doc.shapes[0].surfaces).length)).toBe(1);

	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => Object.keys(s.doc.shapes[0].surfaces).length)).toBe(0);
});

test("tool keys work again after a menu was used", async ({ page }) => {
	await openEditor(page);
	await page.getByRole("menuitem", { name: "Select" }).click();
	await page.getByRole("menuitem", { name: /^Select all(?! surfaces)/ }).click();
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(
		await read(page, (s) => s.doc.shapes.length),
	);
	// While a menu fades out it still holds the keyboard; once it's gone the editor has it back.
	await expect(page.getByRole("menu")).toHaveCount(0);
	await page.keyboard.press("p");
	expect(await read(page, (s) => s.tool)).toBe("pen");
});

test("select all, invert and edit points", async ({ page }) => {
	await openEditor(page);
	const total = await read(page, (s) => s.doc.shapes.length);
	await click(page, [256, 300]);
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(1);
	await page.keyboard.press("Control+i");
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(total - 1);
	await page.keyboard.press("Control+i");
	await page.keyboard.press("Tab");
	expect(await read(page, (s) => s.selection.editingId)).not.toBeNull();
	await page.keyboard.press("Control+a");
	expect(await read(page, (s) => s.selection.pointIds.length)).toBeGreaterThan(3);
	await page.keyboard.press("Tab");
	expect(await read(page, (s) => s.selection.editingId)).toBeNull();
});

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

test("exports a picture and a loop", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.animation.duration = 0.5;
			doc.animation.framesPerSecond = 8;
		}),
	);
	for (const format of ["PNG", "GIF", "Video", "Animated SVG"]) {
		await page.getByRole("button", { name: "Export" }).first().click();
		await page.getByText(format, { exact: true }).first().click();
		const download = page.waitForEvent("download");
		await page.getByRole("button", { name: `Export ${format}` }).click();
		const file = await download;
		expect(file.suggestedFilename()).toMatch(/^Prism\.(png|gif|svg|mp4|webm)$/);
		await expect(page.getByRole("button", { name: `Export ${format}` })).toHaveCount(0);
	}
});

test("a GIF and a video are made at the frame rate picked for them", async ({ page }) => {
	await openEditor(page);
	const sizes = await page.evaluate(async () => {
		const { exportDoc } = await import("/src/render/exports.ts" as string);
		const state = globalThis.__editorStore.getState();
		const doc = { ...state.doc, animation: { ...state.doc.animation, duration: 0.5 } };
		const sizeOf = async (format: string, framesPerSecond: number) =>
			(await exportDoc(doc, { format, scale: 0.25, time: 0, framesPerSecond })).size;
		return {
			slowGif: await sizeOf("gif", 10),
			fastGif: await sizeOf("gif", 50),
			video: await sizeOf("video", 60),
			videoType: (await exportDoc(doc, { format: "video", scale: 0.25, time: 0 })).type,
		};
	});
	expect(sizes.slowGif).toBeGreaterThan(0);
	expect(sizes.fastGif).toBeGreaterThan(sizes.slowGif * 2);
	expect(sizes.video).toBeGreaterThan(0);
	expect(sizes.videoType).toMatch(/^video\/(mp4|webm)$/);
});

test("cropping to the artboard leaves out what's off it", async ({ page }) => {
	await openEditor(page);
	// A big square that hangs off the artboard on every side.
	await act(page, (s) =>
		s.commit((doc) => {
			const shape = JSON.parse(JSON.stringify(doc.shapes[0]));
			const spots = [
				[-4000, -4000],
				[4000, -4000],
				[4000, 4000],
				[-4000, 4000],
			];
			shape.id = "spill";
			shape.points = spots.map(([x, y], i) => ({ id: `p${i}`, x, y, isDot: false }));
			shape.edges = spots.map((_, i) => ({
				id: `e${i}`,
				a: `p${i}`,
				b: `p${(i + 1) % 4}`,
				handleA: null,
				handleB: null,
				color: null,
				width: null,
				isHidden: false,
			}));
			shape.surfaces = {};
			shape.fill = { kind: "solid", color: "#ff0000" };
			shape.effects = [];
			shape.transform = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
			doc.shapes.push(shape);
			doc.animation.tracks = [];
		}),
	);
	const cornerColor = () =>
		page.evaluate(() => {
			const canvas = document.querySelector("canvas");
			const pixel = canvas?.getContext("2d")?.getImageData(6, 6, 1, 1).data;
			return pixel ? [pixel[0], pixel[1], pixel[2]] : null;
		});
	await page.waitForTimeout(200);
	expect(await cornerColor()).toEqual([255, 0, 0]);
	await page.getByRole("button", { name: /Crop to artboard/ }).click();
	await page.waitForTimeout(200);
	expect(await read(page, (s) => s.preferences.cropsToArtboard)).toBe(true);
	expect(await cornerColor()).not.toEqual([255, 0, 0]);
});

test("a link to a template opens it, and a wrong one opens the editor as usual", async ({
	page,
}) => {
	await openEditor(page, "/template/neon-street", true);
	// Looked at first, under the link's own address; Edit a copy goes to the editor's.
	await expect(page.getByRole("button", { name: "Edit a copy" })).toBeVisible();
	expect(new URL(page.url()).pathname).toBe("/template/neon-street");
	expect(await read(page, (s) => s.doc.name)).toBe("Neon Street");
	await page.getByRole("button", { name: "Edit a copy" }).click();
	await expect.poll(() => new URL(page.url()).pathname).toBe("/");
	// Kept before its key is taken away, or the autosave puts the key back as the page goes.
	await expect
		.poll(() => page.evaluate(() => Object.keys(localStorage).some((key) => key.endsWith(":open"))))
		.toBe(true);
	await page.evaluate(() => localStorage.clear());
	await openEditor(page, "/template/no-such-thing");
	expect(new URL(page.url()).pathname).toBe("/");
	expect(await read(page, (s) => s.doc.name)).toBe("Prism");
});

test("the Mona Lisa opens as a mesh whose scan sweeps down it", async ({ page }) => {
	await openEditor(page, "/template/mona-lisa");
	const facets = await read(page, (s) => {
		const shape = s.doc.shapes.find((each) => each.name === "Facets");
		return Object.values(shape?.surfaces ?? {}).filter(Boolean).length;
	});
	expect(facets).toBeGreaterThan(2000);
	// The wires light up where a gradient in their stroke is, and it slides down over the loop.
	const lineOf = (time: number) =>
		act(page, (s, at) => s.setTime(at), time).then(() =>
			read(page, (s) => {
				const id = s.doc.shapes.find((shape) => shape.name === "Lit wires")?.id;
				const keys =
					s.doc.animation.tracks.find(
						(each) => each.shapeId === id && each.property === "stroke.paint",
					)?.keys ?? [];
				const [from, to] = [keys[0], keys[keys.length - 1]];
				const yOf = (value: unknown) =>
					(value as { gradientLine: [number, number][] }).gradientLine[1][1];
				const share = (s.time - from.time) / (to.time - from.time);
				return yOf(from.value) + (yOf(to.value) - yOf(from.value)) * share;
			}),
		);
	expect(await lineOf(4)).toBeGreaterThan(await lineOf(1));
});

test("a still export shows the frame picked in the dialog", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) => s.setDialog("export"));
	const dialog = page.getByRole("dialog");
	await dialog.getByRole("tab", { name: "PNG" }).click();
	const frame = dialog.getByRole("textbox", { name: "Frame" });
	await expect(frame).toHaveValue("0");
	await frame.fill("12");
	await frame.press("Enter");
	await expect(frame).toHaveValue("12");
	// A loop has no one frame to pick.
	await dialog.getByText("GIF", { exact: true }).click();
	await expect(dialog.getByRole("textbox", { name: "Frame" })).toHaveCount(0);
});

test("subdividing an edge selects only the new point", async ({ page }) => {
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
	// Dragging it moves it alone: the ends stay where they were.
	const middle = await onCanvas(page, [250, 256]);
	await page.mouse.move(middle.x, middle.y);
	await page.mouse.down();
	await page.mouse.move(middle.x, middle.y + 60, { steps: 6 });
	await page.mouse.up();
	const ys = await read(page, (s) => s.doc.shapes[0].points.map((point) => Math.round(point.y)));
	expect(ys.filter((y) => y === 256)).toHaveLength(2);
});

test("a press just beside a point on a line drags the point, not the line", async ({ page }) => {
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
	await act(page, (s) => s.setTool("edit"));
	const middle = await onCanvas(page, [250, 256]);
	await page.mouse.dblclick(middle.x, middle.y);
	await page.waitForTimeout(700);
	// A little to the right of the new point, still on the line.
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

	// A click that starts another line, then another tool: the lone point goes with the pen.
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
	// Back on the first point: press, drag out, let go.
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
	// A closed curve whose closing stretch arrives at an angle: a kink at the first point.
	await drag([300, 100], [60, 30]);
	await drag([420, 300], [0, 60]);
	await drag([300, 420], [-60, 0]);
	await drag([120, 300], [-30, -70]);
	await drag([300, 100], [40, -50]);

	// Straight from the pen into the points, with the key.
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
	// One straight line through the point, pointing opposite ways.
	expect(Math.abs(first[0] * second[1] - first[1] * second[0])).toBeLessThan(1);
	expect(first[0] * second[0] + first[1] * second[1]).toBeLessThan(0);
});

for (const fault of ["two points on one spot", "a doubled edge", "a speck of an edge"] as const) {
	test(`Smooth mends a corner made of ${fault}`, async ({ page }) => {
		await openEditor(page);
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
		await page.mouse.click(corner.x, corner.y);
		await page.getByRole("button", { name: "Smooth", exact: true }).first().click();
		const shape = await read(page, (s) => s.doc.shapes[0]);
		expect(shape.points).toHaveLength(3);
		expect(shape.edges).toHaveLength(2);
		const [down, up] = shape.edges;
		const into = (down.a === "below" ? down.handleB : down.handleA) as [number, number];
		const out = (up.b === "right" ? up.handleA : up.handleB) as [number, number];
		expect(Math.abs(into[0] * out[1] - into[1] * out[0])).toBeLessThan(1);
		expect(into[0] * out[0] + into[1] * out[1]).toBeLessThan(0);
	});
}

const penPress = async (
	page: Parameters<typeof onCanvas>[0],
	at: [number, number],
	by: [number, number] | null = null,
	modifier: "Alt" | null = null,
) => {
	const spot = await onCanvas(page, at);
	await page.mouse.move(spot.x, spot.y);
	if (modifier) {
		await page.keyboard.down(modifier);
	}
	await page.mouse.down();
	if (by) {
		await page.mouse.move(spot.x + by[0], spot.y + by[1], { steps: 5 });
	}
	await page.mouse.up();
	if (modifier) {
		await page.keyboard.up(modifier);
	}
	await page.waitForTimeout(650);
};

/** The handles at a shape's first point, one for each edge that ends there. */
const handlesAtFirstPoint = (page: Parameters<typeof onCanvas>[0]) =>
	read(page, (s) => {
		const shape = s.doc.shapes[0];
		const id = shape.points[0].id;
		return shape.edges.flatMap((edge) =>
			edge.a === id ? [edge.handleA] : edge.b === id ? [edge.handleB] : [],
		);
	});

const startBlob = async (page: Parameters<typeof onCanvas>[0]) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes = [];
			doc.groups = [];
		}),
	);
	await page.keyboard.press("p");
	await penPress(page, [300, 100], [70, 0]);
	await penPress(page, [420, 300], [0, 50]);
	await penPress(page, [300, 420], [-50, 0]);
	await penPress(page, [120, 300], [0, -60]);
};

test("a pen line closed with a plain click meets its start smoothly", async ({ page }) => {
	await startBlob(page);
	await penPress(page, [300, 100]);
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

test("the pen carries on from the point before after an undo", async ({ page }) => {
	await startBlob(page);
	// One point too many, taken back.
	await penPress(page, [60, 200]);
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes[0].points.length)).toBe(4);
	await penPress(page, [300, 100]);
	const shape = await read(page, (s) => s.doc.shapes[0]);
	const ids = new Set(shape.points.map((point) => point.id));
	// Closed from the fourth point, and no edge left pointing at the point that went.
	expect(shape.edges).toHaveLength(4);
	expect(shape.edges.every((edge) => ids.has(edge.a) && ids.has(edge.b))).toBe(true);
	const last = shape.points[3].id;
	expect(shape.edges.filter((edge) => edge.a === last || edge.b === last)).toHaveLength(2);
});

test("one undo takes back a pen point together with the curve dragged out of it", async ({
	page,
}) => {
	await startBlob(page);
	expect(await read(page, (s) => s.doc.shapes[0].points.length)).toBe(4);
	await page.keyboard.press("Control+z");
	expect(
		await read(page, (s) => [s.doc.shapes[0].points.length, s.doc.shapes[0].edges.length]),
	).toEqual([3, 2]);
});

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
	// The rectangle with a bite out of it: its bitten corner is now an arc.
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
	// The point hasn't moved, and one undo takes the round away.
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

	// Offset path, from the menu: a new, larger shape behind, the original untouched.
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
	// The fill's keyframe button is beside the paint and beside each of its settings that
	// blend: any of them sets the one keyframe.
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
	// The shape's own fill is untouched: the keyframes hold the change.
	expect(await read(page, (s) => s.doc.shapes[0].fill?.kind)).toBe("solid");
	await expect(page.getByRole("button", { name: "Remove fill keyframe" }).first()).toBeVisible();

	// No fill takes the keyframes away with it.
	await page.getByRole("combobox", { name: "Paint" }).last().click();
	await page.getByRole("option", { name: "None" }).click();
	expect(await read(page, (s) => s.doc.animation.tracks)).toHaveLength(0);
	expect(await read(page, (s) => s.doc.shapes[0].fill)).toBeNull();
});

test("a grain fill draws seeded specks, the same in SVG, and a new seed gives new ones", async ({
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
			doc.shapes[0].fill = { kind: "solid", color: "#ffffff" };
			doc.shapes[0].stroke.enabled = false;
		}),
	);

	await openTab(page, "Style");
	await page.getByRole("combobox", { name: "Paint" }).first().click();
	await page.getByRole("option", { name: "Grain" }).click();
	await page.getByRole("switch", { name: "Background" }).first().click();
	expect(await read(page, (s) => s.doc.shapes[0].fill)).toMatchObject({
		kind: "grain",
		color: "#ffffff",
		backgroundColor: "#07080b",
		grainSeed: 1,
	});

	// The artwork as a PNG export draws it: specks of every strength inside the shape.
	const specks = () =>
		page.evaluate(async () => {
			const { buildDisplayList } = await import("/src/doc/displayList.ts" as string);
			const { renderToCanvas } = await import("/src/render/drawCanvas.ts" as string);
			const store = (globalThis as unknown as { __editorStore: { getState: () => { doc: never } } })
				.__editorStore;
			const canvas = renderToCanvas(buildDisplayList(store.getState().doc, 0), 1);
			const data = canvas.getContext("2d")?.getImageData(150, 150, 100, 60).data ?? [];
			const values: number[] = [];
			for (let i = 0; i < data.length; i += 4) {
				values.push(data[i]);
			}
			return values;
		});
	const first = await specks();
	const mean = first.reduce((sum, value) => sum + value, 0) / first.length;
	expect(Math.min(...first)).toBeLessThan(20);
	expect(Math.max(...first)).toBeGreaterThan(80);
	expect(mean).toBeGreaterThan(25);
	expect(mean).toBeLessThan(60);

	const svg = await page.evaluate(async () => {
		const { buildDisplayList } = await import("/src/doc/displayList.ts" as string);
		const { displayListToSvg } = await import("/src/doc/svg.ts" as string);
		const store = (globalThis as unknown as { __editorStore: { getState: () => { doc: never } } })
			.__editorStore;
		return displayListToSvg(buildDisplayList(store.getState().doc, 0));
	});
	expect(svg).toMatch(
		/<pattern [^>]*patternUnits="userSpaceOnUse"[^>]*><image href="data:image\/png;base64,/,
	);

	const seed = page.getByRole("textbox", { name: "Seed" });
	await seed.fill("2");
	await seed.press("Enter");
	await expect.poll(() => read(page, (s) => s.doc.shapes[0].fill)).toMatchObject({ grainSeed: 2 });
	const second = await specks();
	expect(second.filter((value, i) => value !== first[i]).length).toBeGreaterThan(second.length / 2);
});

test("a glow draws the same after a larger one as it does by itself", async ({ page }) => {
	await openEditor(page);
	const most = await page.evaluate(async () => {
		const { buildDisplayList } = await import("/src/doc/displayList.ts" as string);
		const { ellipseShape, newDoc } = await import("/src/doc/makers.ts" as string);
		type TRender = (list: unknown, scale: number) => HTMLCanvasElement;
		const pixelsOf = (render: TRender, radius: number) => {
			const circle = ellipseShape(200.3, 200.3, radius, radius, {
				fill: { kind: "solid", color: "#ffffff" },
				stroke: { enabled: false },
				glow: { enabled: true, radius: 14, color: "#ff0000", strength: 1 },
			});
			const doc = newDoc({ name: "Glow", width: 400, height: 400, shapes: [circle] });
			const canvas = render(buildDisplayList(doc, 0), 1);
			return [...(canvas.getContext("2d")?.getImageData(0, 0, 400, 400).data ?? [])];
		};
		// Each a copy of the module, whose spare canvases nothing else has drawn on.
		const { renderToCanvas: alone } = await import("/src/render/drawCanvas.ts?alone" as string);
		const { renderToCanvas: after } = await import("/src/render/drawCanvas.ts?after" as string);
		// From the smallest up on one, and each after a larger one on the other: of sizes that
		// divide by how much smaller the blur is made, and sizes that don't.
		const sizes = [40, 40.5, 41, 41.5, 42];
		const wanted = sizes.map((radius) => pixelsOf(alone, radius));
		return sizes.map((radius, at) => {
			pixelsOf(after, 71);
			return pixelsOf(after, radius).reduce(
				(largest, value, i) => Math.max(largest, Math.abs(value - wanted[at][i])),
				0,
			);
		});
	});
	expect(most).toEqual([0, 0, 0, 0, 0]);
});

test("a gradient with many stops is zoomed into, stepped through and dragged in the panel", async ({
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
	// Forty stops, crowded into the first tenth, in no particular order.
	await act(page, (s) =>
		s.commit((doc) => {
			const stops = Array.from({ length: 40 }, (_, i) => ({
				offset: ((i * 7) % 40) / 400,
				color: `#${(i * 6).toString(16).padStart(2, "0")}8040`,
			}));
			stops.push({ offset: 1, color: "#ffffff" });
			doc.shapes[0].fill = { kind: "linear", stops, gradientAngle: 0, span: "surface" };
		}),
	);
	await openTab(page, "Style");
	const strip = page.locator("[data-gradient-stops]");
	const stopsOf = () =>
		read(page, (s) => (s.doc.shapes[0].fill as { stops: { offset: number }[] }).stops);

	// Crowded stops are slim ticks; zoomed in, they're far enough apart for swatches.
	const swatches = strip.getByRole("button", { name: /^Stop \d+ at/ });
	expect(await swatches.count()).toBeLessThan(5);
	for (let i = 0; i < 6; i++) {
		await page.getByRole("button", { name: "Zoom in" }).click();
	}
	await expect(strip.getByText("64×")).toBeVisible();
	await expect(page.getByRole("button", { name: "Zoom in" })).toBeDisabled();
	const shown = await strip.locator("[data-stop]").count();
	expect(shown).toBeGreaterThan(2);
	expect(await swatches.count()).toBe(shown);

	// The arrows step along the strip in order, whatever order the stops are kept in.
	await act(page, (s) => s.setPickedStop(0));
	await expect(strip.getByText("Stop 1 of 41")).toBeVisible();
	await page.getByRole("button", { name: "Next stop" }).click();
	await expect(strip.getByText("Stop 2 of 41")).toBeVisible();
	const second = await read(page, (s) => s.pickedStop);
	expect((await stopsOf())[second].offset).toBeCloseTo(0.0025, 4);

	// Dragged at 64×, a stop moves finely, as one undo step.
	const thumb = strip.locator(`[data-stop="${second}"]`);
	const box = await thumb.boundingBox();
	if (!box) {
		throw new Error("no thumb");
	}
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2 + 30, box.y + box.height / 2, { steps: 6 });
	await page.mouse.up();
	const moved = (await stopsOf())[second].offset;
	expect(moved).toBeGreaterThan(0.0025);
	expect(moved).toBeLessThan(0.01);
	await page.keyboard.press("Control+z");
	expect((await stopsOf())[second].offset).toBeCloseTo(0.0025, 4);

	// A double click on the strip opens the gradient editor, on the same stops.
	const zoomOut = page.getByRole("button", { name: "Zoom out" });
	while (await zoomOut.isEnabled()) {
		await zoomOut.click();
	}
	await expect(strip.getByText("1×")).toBeVisible();
	await strip.locator("div").first().dblclick();
	await expect(page.locator("[data-gradient-editor]").getByText("41 stops")).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(page.locator("[data-gradient-editor]")).toHaveCount(0);
});

test("the gradient editor picks, moves, copies, removes and tidies stops on a wide strip", async ({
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
	// A straight blend from black to white, sampled at eleven stops.
	const original = Array.from({ length: 11 }, (_, i) => {
		const level = Math.round((i / 10) * 255)
			.toString(16)
			.padStart(2, "0");
		return { offset: i / 10, color: `#${level}${level}${level}` };
	});
	await act(
		page,
		(s, stops) =>
			s.commit((doc) => {
				doc.shapes[0].fill = { kind: "linear", stops, gradientAngle: 0, span: "surface" };
			}),
		original,
	);
	const stopsOf = () =>
		read(
			page,
			(s) => (s.doc.shapes[0].fill as { stops: { offset: number; color: string }[] }).stops,
		);
	const offsets = async () =>
		(await stopsOf()).map((stop) => Math.round(stop.offset * 10000) / 10000);

	await openTab(page, "Style");
	await page.getByRole("button", { name: "Edit gradient" }).click();
	const editor = page.locator("[data-gradient-editor]");
	await expect(editor.getByText("11 stops")).toBeVisible();
	// Measured once it has finished opening.
	await expect(page.getByRole("dialog", { name: "Gradient" })).not.toHaveAttribute(
		"data-starting-style",
	);
	const strip = editor.locator("div[class*=strip]").first();
	const box = await strip.boundingBox();
	if (!box) {
		throw new Error("no strip");
	}
	const xAt = (offset: number) => box.x + box.width * offset;
	const y = box.y + box.height / 2;

	// A drag across the strip picks the stops it crosses: those at 30%, 40% and 50%.
	await page.mouse.move(xAt(0.25), y);
	await page.mouse.down();
	await page.mouse.move(xAt(0.55), y, { steps: 6 });
	await page.mouse.up();
	await expect(editor.getByText("11 stops, 3 picked")).toBeVisible();

	// Dragging one of them moves all three together.
	const handle = editor.locator('[data-stop="4"]');
	const handleBox = await handle.boundingBox();
	if (!handleBox) {
		throw new Error("no handle");
	}
	const hx = handleBox.x + handleBox.width / 2;
	const hy = handleBox.y + handleBox.height / 2;
	await page.mouse.move(hx, hy);
	await page.mouse.down();
	await page.mouse.move(hx + box.width * 0.05, hy, { steps: 5 });
	await page.mouse.up();
	const moved = await offsets();
	expect(moved.slice(3, 6).map((offset) => Math.round(offset * 100) / 100)).toEqual([
		0.35, 0.45, 0.55,
	]);
	expect(moved[2]).toBe(0.2);

	// The arrow keys nudge them, a tenth of a percent at a time.
	await page.keyboard.press("ArrowLeft");
	expect((await offsets())[4]).toBeCloseTo(moved[4] - 0.001, 4);

	// Alt and a drag leave them where they are and move copies.
	const copyFrom = await handle.boundingBox();
	if (!copyFrom) {
		throw new Error("no handle");
	}
	await page.keyboard.down("Alt");
	await page.mouse.move(copyFrom.x + copyFrom.width / 2, hy);
	await page.mouse.down();
	await page.mouse.move(copyFrom.x + copyFrom.width / 2 + box.width * 0.2, hy, { steps: 5 });
	await page.mouse.up();
	await page.keyboard.up("Alt");
	expect(await stopsOf()).toHaveLength(14);
	await expect(editor.getByText("14 stops, 3 picked")).toBeVisible();

	// Delete takes the picked stops, and only them: the shape stays.
	await page.keyboard.press("Delete");
	expect(await stopsOf()).toHaveLength(11);
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(1);

	// The wheel zooms around the pointer; a double click adds a stop in the gradient's colour.
	await page.mouse.move(xAt(0.9), y);
	await page.mouse.wheel(0, -400);
	await expect(editor.getByText("1×", { exact: true })).toHaveCount(0);
	await editor.getByRole("button", { name: "Fit" }).click();
	const fitted = await strip.boundingBox();
	if (!fitted) {
		throw new Error("no strip");
	}
	await page.mouse.dblclick(fitted.x + fitted.width * 0.95, fitted.y + fitted.height / 2);
	const added = (await stopsOf()).at(-1);
	expect(added?.offset).toBeCloseTo(0.95, 2);
	expect(Number.parseInt(added?.color.slice(1, 3) ?? "0", 16)).toBeGreaterThan(230);

	// Simplify takes away what makes no difference: a straight blend needs only its ends
	// (and the stops that were moved off it).
	await editor.getByRole("button", { name: "Simplify" }).click();
	expect((await stopsOf()).length).toBeLessThan(10);

	// With several stops picked, the colour picker recolours them all: each takes the hue
	// chosen and keeps its own shade.
	await editor.locator("[data-row]").last().click();
	await editor
		.locator("[data-row]")
		.nth(-2)
		.click({ modifiers: ["Shift"] });
	const hue = await editor.locator("[class*=pickerStripControl]").first().boundingBox();
	if (!hue) {
		throw new Error("no hue strip");
	}
	const square = await editor.locator("[class*=pickerSquare]").first().boundingBox();
	if (!square) {
		throw new Error("no colour square");
	}
	await page.mouse.click(square.x + square.width * 0.9, square.y + square.height * 0.2);
	await page.mouse.click(hue.x + hue.width * 0.66, hue.y + hue.height / 2);
	const recolored = (await stopsOf()).slice().sort((a, b) => a.offset - b.offset);
	for (const stop of recolored.slice(-2)) {
		const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(stop.color.slice(at, at + 2), 16));
		expect(b).toBeGreaterThan(r);
		expect(b).toBeGreaterThan(g);
	}
	expect(recolored.at(-1)?.color).not.toBe(recolored.at(-2)?.color);

	// Done closes it; the whole visit undoes in one step.
	await page.getByRole("button", { name: "Done" }).click();
	await expect(editor).toHaveCount(0);
	await page.keyboard.press("Control+z");
	expect(await offsets()).toEqual(original.map((stop) => stop.offset));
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

	// Copy and paste put them at the playhead, and leave the pasted ones selected.
	await page.keyboard.press("Control+c");
	await act(page, (s) => s.setTime(2));
	await page.keyboard.press("Control+v");
	await expect.poll(timesOf).toEqual([0, 1, 2]);
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(1);

	// A curve of their own.
	await page.getByRole("button", { name: "Easing of selected keyframes" }).click();
	await page.getByRole("menuitem", { name: /Custom curve/ }).click();
	await page.getByRole("dialog").getByRole("textbox", { name: "Start X" }).fill("0.8");
	await page.getByRole("dialog").getByRole("textbox", { name: "Start X" }).press("Enter");
	await page.getByRole("button", { name: "Apply" }).click();
	const key = await read(page, (s) => s.doc.animation.tracks[0].keys[2]);
	expect(key.ease).toBe("custom");
	expect(key.easeCurve).toEqual([0.8, 0, 0.35, 1]);

	// A shorter loop strands the last keyframes; fitting squeezes all of them into it.
	await act(page, (s) =>
		s.commit((doc) => {
			doc.animation.duration = 1;
		}),
	);
	await page.getByRole("button", { name: "Fit 5 keyframes" }).click();
	expect(await timesOf()).toEqual([0, 0.5, 1]);
	await expect(page.getByRole("button", { name: /Fit \d+ keyframe/ })).toHaveCount(0);
});

test("text wraps in a box, follows a line, and keeps its font across a reload", async ({
	page,
}) => {
	await openEditor(page);
	await startBlank(page);
	await page.keyboard.press("t");
	const at = await onCanvas(page, [256, 120]);
	await page.mouse.click(at.x, at.y);
	const dialog = page.getByRole("dialog");
	await dialog.getByRole("textbox").first().fill("The quick brown fox jumps over the lazy dog");
	await dialog.getByRole("combobox", { name: "Font" }).click();
	await page.getByRole("option", { name: "Anton" }).click();
	await expect(dialog.getByRole("combobox", { name: "Font" })).toContainText("Anton");
	await dialog.getByRole("button", { name: "Place text" }).click();
	const heightOf = () =>
		read(page, (s) => {
			const ys = s.doc.shapes[0].points.map((point) => point.y);
			return Math.max(...ys) - Math.min(...ys);
		});
	await expect.poll(() => read(page, (s) => s.doc.shapes.length)).toBe(1);
	const oneLine = await heightOf();

	// Wrapping breaks the one line into several.
	await page.getByRole("switch", { name: "Wrap lines" }).click();
	expect(await read(page, (s) => s.doc.shapes[0].text?.boxWidth)).toBeGreaterThan(0);
	expect(await heightOf()).toBeGreaterThan(oneLine * 2);

	// The bar beside the text sets the box's width by dragging, as one undo step.
	const bar = await read(page, (s) => {
		const shape = s.doc.shapes[0];
		const ys = shape.points.map((point) => point.y);
		const edge = (shape.text?.boxWidth ?? 0) / 2;
		return {
			x: shape.transform.x + edge + 14 / s.view.zoom,
			y: shape.transform.y + (Math.min(...ys) + Math.max(...ys)) / 2,
			boxWidth: shape.text?.boxWidth ?? 0,
			steps: s.past.length,
		};
	});
	await page.keyboard.press("v");
	const grab = await onCanvas(page, [bar.x, bar.y]);
	const drop = await onCanvas(page, [bar.x + 30, bar.y]);
	await page.mouse.move(grab.x, grab.y);
	await page.mouse.down();
	await page.mouse.move((grab.x + drop.x) / 2, grab.y, { steps: 2 });
	await page.mouse.move(drop.x, drop.y, { steps: 2 });
	await page.mouse.up();
	// Centered text grows both ways: 30 px at the edge is 60 px of width.
	expect(await read(page, (s) => s.doc.shapes[0].text?.boxWidth)).toBeCloseTo(bar.boxWidth + 60, 0);
	expect(await read(page, (s) => s.past.length)).toBe(bar.steps + 1);
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes[0].text?.boxWidth)).toBe(bar.boxWidth);

	// On a line: the letters follow it, and the text takes the line's place.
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
	await act(page, (s) =>
		s.select({
			shapeIds: s.doc.shapes.map((shape) => shape.id),
			editingId: null,
			pointIds: [],
			edgeIds: [],
			surfaceKeys: [],
		}),
	);
	await page.getByRole("menuitem", { name: "Object" }).click();
	await page.getByRole("menuitem", { name: "Put text on path" }).click();
	const onPath = await read(page, (s) => s.doc.shapes[0]);
	expect(onPath.text?.onPath?.curves).toHaveLength(1);
	expect(onPath.text?.boxWidth).toBeNull();
	expect(onPath.transform.x).toBe(0);
	// It spans the arc now, far wider than the wrapped box.
	const xs = onPath.points.map((point) => point.x);
	expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(300);
	// One undo step takes it off again.
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes[0].text?.onPath)).toBeNull();
	await page.keyboard.press("Control+Shift+z");

	// The text follows its line: moving the line moves the text, in the same undo step.
	const middleOf = () =>
		read(page, (s) => {
			const text = s.doc.shapes[0];
			const ys = text.points.map((point) => point.y);
			return {
				y: (Math.min(...ys) + Math.max(...ys)) / 2,
				x: text.transform.x,
				steps: s.past.length,
				lineId: text.text?.onPath?.lineId,
			};
		});
	const linked = await middleOf();
	expect(linked.lineId).toBe("line");
	await act(page, (s) =>
		s.commit((doc) => {
			const line = doc.shapes.find((shape) => shape.id === "line");
			if (line) {
				line.transform.x += 40;
				for (const point of line.points) {
					point.y += 60;
				}
			}
		}),
	);
	const moved = await middleOf();
	expect(moved.x).toBe(linked.x + 40);
	expect(moved.y).toBeCloseTo(linked.y + 60, 0);
	expect(moved.steps).toBe(linked.steps + 1);
	await page.keyboard.press("Control+z");
	expect((await middleOf()).y).toBeCloseTo(linked.y, 3);
	await page.keyboard.press("Control+Shift+z");
	// Moving the text itself takes its line along: they share a place.
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes[0].transform.y += 25;
		}),
	);
	expect(
		await read(page, (s) => s.doc.shapes.find((shape) => shape.id === "line")?.transform.y),
	).toBe(await read(page, (s) => s.doc.shapes[0].transform.y));
	await page.keyboard.press("Control+z");
	// With the line deleted, the text stays as it was on it.
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes = doc.shapes.filter((shape) => shape.id !== "line");
		}),
	);
	const kept = await middleOf();
	expect(kept.lineId).toBeNull();
	expect(kept.y).toBeCloseTo(moved.y, 3);
	await page.keyboard.press("Control+z");
	// A document from before texts kept where their letters stand on the line: opening it
	// lays the text out again, with nothing to undo.
	await act(page, (s) => {
		const old = structuredClone(s.doc);
		const onPath = old.shapes[0].text?.onPath;
		if (onPath) {
			onPath.letters = [];
			onPath.width = 0;
		}
		s.openDoc(old);
	});
	await expect
		.poll(() => read(page, (s) => s.doc.shapes[0].text?.onPath?.letters.length ?? 0))
		.toBeGreaterThan(0);
	expect(await read(page, (s) => s.past.length)).toBe(0);

	// After a reload the text is still in its font.
	await page.waitForTimeout(800);
	await page.reload();
	await page.waitForFunction(() => "__editorStore" in globalThis);
	// The document it had comes back a moment after the editor does.
	await expect
		.poll(() => read(page, (s) => s.doc.shapes.map((shape) => shape.text?.fontId ?? null)))
		.toEqual(["anton", null]);
	await page.keyboard.press("Escape");
	await act(page, (s) =>
		s.select({
			shapeIds: [s.doc.shapes[0].id],
			editingId: null,
			pointIds: [],
			edgeIds: [],
			surfaceKeys: [],
		}),
	);
	await expect(page.getByRole("combobox", { name: "Font" })).toContainText("Anton");
	await page.getByRole("button", { name: "Release from path" }).click();
	expect(await read(page, (s) => s.doc.shapes[0].text?.onPath)).toBeNull();
});

test("with auto-select off, a drag moves the selection wherever it starts", async ({ page }) => {
	await openEditor(page, "/template/neon-street");
	const idOf = (name: string) =>
		page.evaluate(
			(wanted) =>
				(
					globalThis as unknown as {
						__editorStore: { getState: () => { doc: { shapes: { id: string; name: string }[] } } };
					}
				).__editorStore
					.getState()
					.doc.shapes.find((shape) => shape.name === wanted)?.id ?? "",
			name,
		);
	const fish = await idOf("Fish");
	const xOfFish = () =>
		read(page, (s) => s.doc.shapes.find((shape) => shape.name === "Fish")?.transform.x ?? 0);
	// The dark over the whole picture is locked, so a click goes to what's under it.
	const onFish = await onCanvas(page, [912, 208]);
	const dark = await idOf("Dark at the edges");
	await page.mouse.click(onFish.x, onFish.y);
	const picked = await read(page, (s) => s.selection.shapeIds);
	expect(picked.length).toBeGreaterThan(0);
	expect(picked).not.toContain(dark);

	// Only the fish, as picked in the layers; then a drag that starts on something else.
	await act(
		page,
		(s, id) =>
			s.select({ shapeIds: [id], pointIds: [], edgeIds: [], surfaceKeys: [], editingId: null }),
		fish,
	);
	await page.getByRole("switch", { name: "Auto-select" }).click();
	expect(await read(page, (s) => s.preferences.selectsOnClick)).toBe(false);
	const before = await xOfFish();
	const elsewhere = await onCanvas(page, [200, 200]);
	await page.mouse.move(elsewhere.x, elsewhere.y);
	await page.mouse.down();
	await page.mouse.move(elsewhere.x + 30, elsewhere.y, { steps: 4 });
	await page.mouse.up();
	expect(await read(page, (s) => s.selection.shapeIds)).toEqual([fish]);
	expect(await xOfFish()).toBeGreaterThan(before + 5);

	// Ctrl selects for one press; with auto-select back on, a press selects again.
	// Each press lands apart from the last, so none of them counts as a double click.
	const another = await onCanvas(page, [240, 230]);
	await page.keyboard.down("Control");
	await page.mouse.click(another.x, another.y);
	await page.keyboard.up("Control");
	expect(await read(page, (s) => s.selection.shapeIds)).not.toContain(fish);
	await act(
		page,
		(s, id) =>
			s.select({ shapeIds: [id], pointIds: [], edgeIds: [], surfaceKeys: [], editingId: null }),
		fish,
	);
	await page.getByRole("switch", { name: "Auto-select" }).click();
	await page.mouse.click(elsewhere.x, elsewhere.y);
	expect(await read(page, (s) => s.selection.shapeIds)).not.toContain(fish);
	expect((await read(page, (s) => s.selection.shapeIds)).length).toBeGreaterThan(0);
});

test("zoom to selection brings a layer picked in the list to the middle", async ({ page }) => {
	await openEditor(page, "/template/neon-street");
	// Nothing selected: nothing to go to.
	await expect(page.getByRole("button", { name: "Zoom to selection" })).toBeDisabled();
	await page.keyboard.press("Control+f");
	await page.keyboard.type("grilled");
	await page
		.locator("[data-layer-row]")
		.filter({ hasText: "Fish words" })
		.first()
		.locator("button")
		.first()
		.click();
	const before = await read(page, (s) => s.view.zoom);
	await page.getByRole("button", { name: "Zoom to selection" }).click();
	const after = await read(page, (s) => s.view);
	expect(after.zoom).toBeGreaterThan(before * 2);
	// The text's middle is in the middle of the canvas.
	const middle = await read(page, (s) => {
		const shape = s.doc.shapes.find((each) => each.name === "Fish words");
		const xs = shape?.points.map((point) => point.x + (shape?.transform.x ?? 0)) ?? [];
		const ys = shape?.points.map((point) => point.y + (shape?.transform.y ?? 0)) ?? [];
		return [
			((Math.min(...xs) + Math.max(...xs)) / 2) * s.view.zoom + s.view.x - s.viewportSize.width / 2,
			((Math.min(...ys) + Math.max(...ys)) / 2) * s.view.zoom +
				s.view.y -
				s.viewportSize.height / 2,
		];
	});
	expect(Math.abs(middle[0])).toBeLessThan(4);
	expect(Math.abs(middle[1])).toBeLessThan(4);
	// The key does the same from the canvas.
	await page.keyboard.press("Control+0");
	await page.getByLabel("Search layers").blur();
	await page.keyboard.press("Shift+2");
	expect((await read(page, (s) => s.view.zoom)).toFixed(3)).toBe(after.zoom.toFixed(3));
});

test("a selected shape with nothing filled moves when dragged from inside its box", async ({
	page,
}) => {
	await openEditor(page);
	await startBlank(page);
	// A small circle, stroke only.
	await page
		.getByRole("button", { name: /Ellipse/ })
		.first()
		.click();
	const a = await onCanvas(page, [236, 236]);
	const b = await onCanvas(page, [276, 276]);
	await page.mouse.move(a.x, a.y);
	await page.mouse.down();
	await page.mouse.move(b.x, b.y, { steps: 4 });
	await page.mouse.up();
	await page.keyboard.press("v");
	const placeOf = () =>
		read(page, (s) => [s.doc.shapes[0].transform.x, s.doc.shapes[0].transform.y]);
	const scaleOf = () => read(page, (s) => s.doc.shapes[0].transform.scaleX);
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(1);
	// From its empty middle.
	const middle = await onCanvas(page, [256, 256]);
	const there = await onCanvas(page, [356, 306]);
	await page.mouse.move(middle.x, middle.y);
	await page.mouse.down();
	await page.mouse.move(there.x, there.y, { steps: 5 });
	await page.mouse.up();
	expect(await placeOf()).toEqual([100, 50]);
	// From the middle of its right side, where a handle would be on a larger shape.
	const side = await onCanvas(page, [376, 306]);
	const back = await onCanvas(page, [276, 256]);
	await page.mouse.move(side.x, side.y);
	await page.mouse.down();
	await page.mouse.move(back.x, back.y, { steps: 5 });
	await page.mouse.up();
	expect(await placeOf()).toEqual([0, 0]);
	expect(await scaleOf()).toBe(1);
	// A click in the empty middle, without moving, still deselects; outside the box a drag boxes.
	await page.mouse.click(middle.x, middle.y);
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(0);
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
	// The stored value is untouched where keyframes hold it: the line is dashed by them alone.
	expect(await read(page, (s) => s.doc.shapes[0].stroke.dashLength)).toBe(0);
});

test("facets shade a shape from a light that is another shape, or from an angle", async ({
	page,
}) => {
	await openEditor(page, "/template/lit-gem");
	await act(page, (s) => s.select({ ...s.selection, shapeIds: [s.doc.shapes[0].id] }));
	await openTab(page, "Style");
	// The lamp is the gem's light: it says so, with how far it reaches.
	await expect(page.getByRole("button", { name: "Remove light Lamp" })).toBeVisible();
	await page.getByRole("button", { name: "Animate light reach", exact: true }).click();
	expect(await read(page, (s) => s.doc.animation.tracks.map((track) => track.property))).toContain(
		"facets.lightReach",
	);
	// Without a light shape it's lit from an angle, which takes keyframes too.
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes[0].facets.lightIds = [];
		}),
	);
	await expect(
		page.getByRole("button", { name: "Animate light angle", exact: true }),
	).toBeVisible();
	await expect(
		page.getByRole("button", { name: "Animate light focus", exact: true }),
	).toBeVisible();
	// Detail works the light out finer than the surfaces, which stay as they are.
	const surfaces = await read(page, (s) => Object.keys(s.doc.shapes[0].surfaces).length);
	await page.getByRole("slider", { name: "Detail" }).focus();
	await page.keyboard.press("ArrowRight");
	await page.keyboard.press("ArrowRight");
	expect(await read(page, (s) => s.doc.shapes[0].facets.detail)).toBe(2);
	expect(await read(page, (s) => Object.keys(s.doc.shapes[0].surfaces).length)).toBe(surfaces);
	// Switched off, the gem is its one color again.
	await page.getByRole("switch", { name: "Facets" }).click();
	expect(await read(page, (s) => s.doc.shapes[0].facets.enabled)).toBe(false);
	// The lamp has settings of its own as a light: what it lights, where it shines from, how strongly.
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes[0].facets.lightIds = [doc.shapes[1].id];
		}),
	);
	await act(page, (s) => s.select({ ...s.selection, shapeIds: [s.doc.shapes[1].id] }));
	await expect(page.getByRole("button", { name: "Gem", exact: true })).toHaveCount(2);
	await page.getByRole("combobox", { name: "Shines from" }).click();
	await page.getByRole("option", { name: "One point" }).click();
	const lamp = await read(page, (s) => s.doc.shapes[1]);
	expect(lamp.light.source).toBe("point");
	expect(lamp.light.pointId).toBe(lamp.points[0].id);
	await page.getByRole("button", { name: "Animate light strength", exact: true }).click();
	expect(await read(page, (s) => s.doc.animation.tracks.map((track) => track.property))).toContain(
		"light.strength",
	);
	// A cone makes it a spotlight, with a direction, a width and a soft edge that take keyframes.
	await page.getByRole("switch", { name: "Cone" }).click();
	expect(await read(page, (s) => s.doc.shapes[1].light.cone.enabled)).toBe(true);
	await page.getByRole("button", { name: "Animate cone direction", exact: true }).click();
	await expect(page.getByRole("button", { name: "Animate cone width", exact: true })).toBeVisible();
	expect(await read(page, (s) => s.doc.animation.tracks.map((track) => track.property))).toContain(
		"light.cone.angle",
	);
});

test("a spotlight's cone is aimed and opened by its handles on the canvas, and reaches as far as it says", async ({
	page,
}) => {
	await openEditor(page, "/template/lit-gem");
	// The lamp stays where it is, as a spotlight.
	await act(page, (s) => {
		s.commit((doc) => {
			doc.animation.tracks = [];
			doc.shapes[1].transform.rotation = 0;
			doc.shapes[1].light.cone.enabled = true;
		});
		s.select({ ...s.selection, shapeIds: [s.doc.shapes[1].id] });
	});
	const cone = () => read(page, (s) => s.doc.shapes[1].light.cone);
	expect(await cone()).toMatchObject({ angle: 0, width: 60, softness: 0.6, beam: 0.25 });
	const [middle, zoom] = await read(page, (s) => {
		const { points } = s.doc.shapes[1];
		const sum = points.reduce((at, point) => [at[0] + point.x, at[1] + point.y], [0, 0]);
		return [[sum[0] / points.length, sum[1] / points.length], s.view.zoom] as const;
	});
	// A handle sits this far from where the cone opens, towards `degrees` round from the right.
	const handleAt = (degrees: number) =>
		onCanvas(page, [
			middle[0] + (Math.cos((degrees * Math.PI) / 180) * 96) / zoom,
			middle[1] + (Math.sin((degrees * Math.PI) / 180) * 96) / zoom,
		]);
	const drag = async (from: number, to: number) => {
		const start = await handleAt(from);
		const end = await handleAt(to);
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await page.mouse.move((start.x + end.x) / 2, (start.y + end.y) / 2);
		await page.mouse.move(end.x, end.y);
		await page.mouse.up();
	};
	// The ring on its middle line aims it: from pointing right to pointing down.
	await drag(0, 90);
	expect((await cone()).angle).toBe(90);
	// A dot on an edge opens it: from 30° off the middle line to 45° off it.
	await drag(120, 135);
	expect((await cone()).width).toBe(90);
	// Neither moved the lamp, and each is one step to undo.
	expect(await read(page, (s) => s.doc.shapes[1].transform)).toMatchObject({ x: 0, y: 0 });
	await page.getByRole("button", { name: "Undo" }).click();
	expect(await cone()).toMatchObject({ angle: 90, width: 60 });
	// Its own reach starts at what it had from the gem, and takes keyframes.
	await openTab(page, "Style");
	const gemReach = await read(page, (s) => s.doc.shapes[0].facets.lightReach);
	await page.getByRole("switch", { name: "Own reach" }).click();
	expect(await read(page, (s) => s.doc.shapes[1].light.reach)).toBe(gemReach);
	await expect(page.getByRole("button", { name: "Animate own reach", exact: true })).toBeVisible();
	await expect(page.getByRole("button", { name: "Animate cone beam", exact: true })).toBeVisible();
});

test("a drawn half is mirrored across its flat side, its line can be dragged, and the mirror made real", async ({
	page,
}) => {
	await openEditor(page);
	await startBlank(page);
	// The left half of a hexagon, its flat side on the right.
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

	// Dragged on the canvas, the line snaps onto the shape's own points.
	const from = await onCanvas(page, [256, 250]);
	const to = await onCanvas(page, [198, 222]);
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(to.x, to.y, { steps: 5 });
	await page.mouse.up();
	expect(await originX()).toBeCloseTo(196, 3);
	// The half itself stayed where it was drawn.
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
	// Six corners, the two on the line shared by both halves.
	expect(whole).toEqual({ points: 6, edges: 7, kind: "none" });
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
	// The keyframes carry it: the document's own start and outline stay as they were.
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
	// Pick the shape's keyframes, then scrub on the ruler: they stay picked.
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
	// The shapes stay as they were: one selected.
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(1);
	await page.keyboard.press("Control+Shift+a");
	expect(await read(page, (s) => s.selectedKeyIds.length)).toBe(0);
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(1);
	// A press on the canvas, and Select all is the shapes again.
	await page.waitForTimeout(600);
	await click(page, [256, 300]);
	await page.keyboard.press("Control+a");
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(
		await read(page, (s) => s.doc.shapes.length),
	);
	expect(await read(page, (s) => s.selectedKeyIds.length)).toBe(0);
});

test("the pencil with Shift draws straight runs and turns corners, and goes freehand again without it", async ({
	page,
}) => {
	await openEditor(page);
	await page.keyboard.press("b");
	const from = await onCanvas(page, [60, 420]);
	await page.keyboard.down("Shift");
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	// Along, a little unsteadily, then up, then along again.
	await page.mouse.move(from.x + 60, from.y + 3, { steps: 6 });
	await page.mouse.move(from.x + 120, from.y - 4, { steps: 6 });
	await page.mouse.move(from.x + 124, from.y - 60, { steps: 6 });
	await page.mouse.move(from.x + 118, from.y - 120, { steps: 6 });
	await page.mouse.move(from.x + 200, from.y - 124, { steps: 8 });
	await page.mouse.up();
	await page.keyboard.up("Shift");
	const drawn = await read(page, (s) => {
		const shape = s.doc.shapes.find((one) => one.id === s.selection.editingId);
		return shape
			? {
					points: shape.points.map((point) => [Math.round(point.x), Math.round(point.y)]),
					curved: shape.edges.filter((edge) => edge.handleA || edge.handleB).length,
					edges: shape.edges.length,
				}
			: null;
	});
	expect(drawn?.edges).toBe(3);
	expect(drawn?.curved).toBe(0);
	const [a, b, c, d] = drawn?.points ?? [];
	expect(a[1]).toBe(b[1]);
	expect(b[0]).toBe(c[0]);
	expect(c[1]).toBe(d[1]);
});

test("the eyedropper shows the colors under the pointer beside it, and that it took them", async ({
	page,
}) => {
	await openEditor(page);
	await page.keyboard.press("i");
	const sample = () =>
		page.evaluate(async () => {
			const path = "/src/editor/toolOverlay.ts";
			const { toolOverlay } = await import(/* @vite-ignore */ path);
			return toolOverlay().sample as { fill: string | null; isTaken: boolean } | null;
		});
	const gem = await onCanvas(page, [230, 300]);
	await page.mouse.move(gem.x, gem.y, { steps: 3 });
	expect((await sample())?.fill).toMatch(/^#/);
	expect((await sample())?.isTaken).toBe(false);
	await page.mouse.down();
	expect((await sample())?.isTaken).toBe(true);
	await page.mouse.up();
	// On the artboard's background it's the background's color, and a click takes it as the fill.
	const empty = await onCanvas(page, [20, 20]);
	await page.mouse.move(empty.x, empty.y, { steps: 3 });
	const background = await read(page, (s) => s.doc.background.color);
	expect((await sample())?.fill).toBe(background);
	await page.mouse.down();
	await page.mouse.up();
	expect(await read(page, (s) => s.brush.fill)).toEqual({ kind: "solid", color: background });
	// Off the artboard there's nothing to take.
	const outside = await onCanvas(page, [-40, -40]);
	await page.mouse.move(outside.x, outside.y, { steps: 3 });
	expect(await sample()).toBeNull();
});

test("Scale's width and height are linked by the chain between them, and change alone without it", async ({
	page,
}) => {
	await openEditor(page);
	await click(page, [256, 300]);
	const scale = () =>
		read(page, (s) => {
			const shape = s.doc.shapes.find((one) => one.id === s.selection.shapeIds[0]);
			return [shape?.transform.scaleX, shape?.transform.scaleY];
		});
	const width = page.getByRole("textbox", { name: "Scale W" });
	const height = page.getByRole("textbox", { name: "Scale H" });
	await width.fill("150");
	await width.press("Enter");
	expect(await scale()).toEqual([1.5, 1.5]);
	// Unlinked, one changes alone.
	await page.getByRole("button", { name: "Keep proportion" }).click();
	await height.fill("300");
	await height.press("Enter");
	expect(await scale()).toEqual([1.5, 3]);
	// Linked again, the two keep the proportion they have: 1 to 2.
	await page.getByRole("button", { name: "Keep proportion" }).click();
	await width.fill("100");
	await width.press("Enter");
	expect(await scale()).toEqual([1, 2]);
});

test("a number box is dragged to change its number, and a click on it types", async ({ page }) => {
	await openEditor(page);
	await click(page, [256, 300]);
	const rotation = () =>
		read(
			page,
			(s) => s.doc.shapes.find((one) => one.id === s.selection.shapeIds[0])?.transform.rotation,
		);
	const box = page.getByRole("textbox", { name: "Rotation" });
	const at = await box.boundingBox();
	if (!at) {
		throw new Error("no box");
	}
	const y = at.y + at.height / 2;
	await page.mouse.move(at.x + at.width / 2, y);
	await page.mouse.down();
	await page.mouse.move(at.x + at.width / 2 + 40, y, { steps: 8 });
	await page.mouse.up();
	// Two px a step, one degree a step: 40 px is 20 degrees, and the box wasn't put to typing.
	expect(await rotation()).toBe(20);
	await expect(box).not.toBeFocused();
	await box.click();
	await expect(box).toBeFocused();
	await page.keyboard.type("45");
	await page.keyboard.press("Enter");
	expect(await rotation()).toBe(45);
	// Scale's boxes drag too, and the chain keeps them together.
	await box.blur();
	const width = page.getByRole("textbox", { name: "Scale W" });
	const w = await width.boundingBox();
	if (!w) {
		throw new Error("no box");
	}
	await page.mouse.move(w.x + w.width - 10, w.y + w.height / 2);
	await page.mouse.down();
	await page.mouse.move(w.x + w.width + 10, w.y + w.height / 2, { steps: 5 });
	await page.mouse.up();
	const scale = await read(page, (s) => {
		const shape = s.doc.shapes.find((one) => one.id === s.selection.shapeIds[0]);
		return [shape?.transform.scaleX, shape?.transform.scaleY];
	});
	expect(scale[0]).toBeCloseTo(1.1, 5);
	expect(scale[1]).toBeCloseTo(1.1, 5);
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
	// The status bar says how many it has.
	const surfaces = async () =>
		(await page.getByText(/\d+ surfaces/).textContent())?.match(/\d+ surfaces/)?.[0];
	const before = await surfaces();
	// The point most sides meet at, taken far out over the others.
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
	// Joined to another shape, its surfaces come along.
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
