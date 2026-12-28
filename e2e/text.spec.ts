import { act, expect, onCanvas, openEditor, read, test } from "./editor";
import { startBlank } from "./penHands";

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

	await page.getByRole("switch", { name: "Wrap lines" }).click();
	expect(await read(page, (s) => s.doc.shapes[0].text?.boxWidth)).toBeGreaterThan(0);
	expect(await heightOf()).toBeGreaterThan(oneLine * 2);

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
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes[0].text?.onPath)).toBeNull();
	await page.keyboard.press("Control+Shift+z");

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
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes = doc.shapes.filter((shape) => shape.id !== "line");
		}),
	);
	const kept = await middleOf();
	expect(kept.lineId).toBeNull();
	expect(kept.y).toBeCloseTo(moved.y, 3);
	await page.keyboard.press("Control+z");
	// A document from before texts kept where their letters stand on the line.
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
