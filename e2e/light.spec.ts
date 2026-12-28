import { act, expect, onCanvas, openEditor, openTab, read, test } from "./editor";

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
	await page.getByRole("switch", { name: "Facets" }).click();
	expect(await read(page, (s) => s.doc.shapes[0].facets.enabled)).toBe(false);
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
	await drag(0, 90);
	expect((await cone()).angle).toBe(90);
	// A dot on an edge opens it: from 30° off the middle line to 45° off it.
	await drag(120, 135);
	expect((await cone()).width).toBe(90);
	expect(await read(page, (s) => s.doc.shapes[1].transform)).toMatchObject({ x: 0, y: 0 });
	await page.getByRole("button", { name: "Undo" }).click();
	expect(await cone()).toMatchObject({ angle: 90, width: 60 });
	await openTab(page, "Style");
	const gemReach = await read(page, (s) => s.doc.shapes[0].facets.lightReach);
	await page.getByRole("switch", { name: "Own reach" }).click();
	expect(await read(page, (s) => s.doc.shapes[1].light.reach)).toBe(gemReach);
	await expect(page.getByRole("button", { name: "Animate own reach", exact: true })).toBeVisible();
	await expect(page.getByRole("button", { name: "Animate cone beam", exact: true })).toBeVisible();
});
