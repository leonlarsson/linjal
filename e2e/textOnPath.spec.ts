import { act, expect, onCanvas, openEditor, read, test } from "./editor";

type TPage = Parameters<typeof openEditor>[0];

/** An empty artboard with one line drawn by the pen: a hill from left to right. */
const startWithLine = async (page: TPage) => {
	await openEditor(page);
	await act(page, (s) =>
		s.openDoc({ ...s.doc, shapes: [], animation: { ...s.doc.animation, tracks: [] } }),
	);
	await page.keyboard.press("p");
	const a = await onCanvas(page, [60, 380]);
	const b = await onCanvas(page, [256, 200]);
	const c = await onCanvas(page, [450, 380]);
	await page.mouse.click(a.x, a.y);
	await page.mouse.move(b.x, b.y);
	await page.mouse.down();
	await page.mouse.move(b.x + 80, b.y);
	await page.mouse.up();
	await page.mouse.click(c.x, c.y);
	await page.keyboard.press("Enter");
	await page.keyboard.press("Escape");
	await page.keyboard.press("Escape");
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(1);
};

const textOf = (page: TPage) =>
	read(page, (s) => {
		const shape = s.doc.shapes.find((one) => one.text);

		return shape ? { id: shape.id, lineId: shape.text?.onPath?.lineId ?? null } : null;
	});

test("the Text tool clicked on a line sets new text along it, as one undo step", async ({
	page,
}) => {
	await startWithLine(page);
	const lineId = await read(page, (s) => s.doc.shapes[0].id);
	await page.keyboard.press("t");
	const on = await onCanvas(page, [256, 200]);
	await page.mouse.move(on.x, on.y - 2);
	await page.mouse.move(on.x, on.y);
	await page.mouse.click(on.x, on.y);
	const dialog = page.getByRole("dialog", { name: "Text on a path" });
	await expect(dialog).toContainText("Set along");
	await dialog.getByRole("textbox").first().fill("Over the hill");
	await dialog.getByRole("button", { name: "Place text" }).click();
	await expect.poll(async () => (await textOf(page))?.lineId).toBe(lineId);
	// The letters stand on the line: the middle one is near the top of the hill.
	const top = await read(page, (s) => {
		const shape = s.doc.shapes.find((one) => one.text);

		return Math.min(...(shape?.points ?? []).map((point) => point.y + (shape?.transform.y ?? 0)));
	});
	expect(top).toBeGreaterThan(150);
	expect(top).toBeLessThan(215);
	// The text's panel names its line, and the button goes to it.
	const path = page.locator("[data-shape-link]").getByRole("button", { name: "Line", exact: true });
	await expect(path).toBeVisible();
	await path.click();
	expect(await read(page, (s) => s.selection.shapeIds)).toEqual([lineId]);
	// The line's panel names the text it carries, and that goes back.
	await page
		.locator("[data-shape-link]")
		.getByRole("button", { name: "Over the hill", exact: true })
		.click();
	expect(await read(page, (s) => s.selection.shapeIds)).toEqual([(await textOf(page))?.id]);
	// One undo takes the text away whole; the line stays.
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes.map((shape) => shape.id))).toEqual([lineId]);
});

test("a text's Put on path button waits for a click on a line", async ({ page }) => {
	await startWithLine(page);
	const lineId = await read(page, (s) => s.doc.shapes[0].id);
	// Plain text, placed away from the line.
	await page.keyboard.press("t");
	const away = await onCanvas(page, [256, 60]);
	await page.mouse.click(away.x, away.y);
	const dialog = page.getByRole("dialog", { name: "Text", exact: true });
	await dialog.getByRole("textbox").first().fill("Ride");
	await dialog.getByLabel("Size").fill("30");
	await dialog.getByRole("button", { name: "Place text" }).click();
	await expect.poll(async () => (await textOf(page))?.id).toBeTruthy();
	expect((await textOf(page))?.lineId).toBeNull();

	// Escape calls it off and leaves the text selected.
	await page.getByRole("button", { name: "Put on path" }).click();
	expect(await read(page, (s) => s.tool)).toBe("text");
	await expect(page.getByText("Click a line to set the text along it")).toBeVisible();
	await page.keyboard.press("Escape");
	expect(await read(page, (s) => s.tool)).toBe("select");
	expect((await textOf(page))?.lineId).toBeNull();
	expect(await read(page, (s) => s.selection.shapeIds)).toEqual([(await textOf(page))?.id]);

	// A click on the line sets the text along it.
	await page.getByRole("button", { name: "Put on path" }).click();
	const on = await onCanvas(page, [256, 200]);
	await page.mouse.move(on.x, on.y - 2);
	await page.mouse.move(on.x, on.y);
	await page.mouse.click(on.x, on.y);
	await expect.poll(async () => (await textOf(page))?.lineId).toBe(lineId);
	expect(await read(page, (s) => s.tool)).toBe("select");
	await page.waitForTimeout(300);
	// No second text was asked for.
	await expect(page.getByRole("dialog")).toHaveCount(0);
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(2);

	// Released, the two selected together offer it again.
	const middleOfText = () =>
		read(page, (s) => {
			const shape = s.doc.shapes.find((one) => one.text);
			const xs = (shape?.points ?? []).map((point) => point.x + (shape?.transform.x ?? 0));
			const ys = (shape?.points ?? []).map((point) => point.y + (shape?.transform.y ?? 0));

			return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
		});
	const onLine = await middleOfText();
	// Keyframes of its place along the line go with the line; its others stay.
	await act(page, (s) =>
		s.commit((doc) => {
			const shapeId = doc.shapes.find((shape) => shape.text)?.id ?? "";
			const keys = (value: number) => [
				{ id: `k${value}`, time: 0, value, ease: "linear" as const },
			];
			doc.animation.tracks.push(
				{ id: "along", shapeId, property: "text.onPath.offset", keys: keys(0) },
				{ id: "faded", shapeId, property: "opacity", keys: keys(1) },
			);
		}),
	);
	const steps = await read(page, (s) => s.past.length);
	await page.getByRole("button", { name: "Release from path" }).click();
	expect(await read(page, (s) => s.doc.animation.tracks.map((track) => track.property))).toEqual([
		"opacity",
	]);
	expect((await textOf(page))?.lineId).toBeNull();
	// Released, the words stay where they were, in one undo step.
	const released = await middleOfText();
	expect(Math.abs(released[0] - onLine[0])).toBeLessThan(1);
	expect(Math.abs(released[1] - onLine[1])).toBeLessThan(1);
	expect(await read(page, (s) => s.past.length)).toBe(steps + 1);
	await page.keyboard.press("Control+a");
	await page.waitForTimeout(200);
	await page.getByRole("button", { name: "Put text on path" }).click();
	await expect.poll(async () => (await textOf(page))?.lineId).toBe(lineId);
});
