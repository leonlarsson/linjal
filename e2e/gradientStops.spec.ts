import { act, expect, onCanvas, openEditor, openTab, read, test } from "./editor";
import { startBlank } from "./penHands";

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

	// Simplify takes away what makes no difference: a straight blend needs only its ends.
	await editor.getByRole("button", { name: "Simplify" }).click();
	expect((await stopsOf()).length).toBeLessThan(10);

	// With several stops picked, the colour picker recolours them all.
	// Each takes the hue chosen and keeps its own shade.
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

	await page.getByRole("button", { name: "Done" }).click();
	await expect(editor).toHaveCount(0);
	await page.keyboard.press("Control+z");
	expect(await offsets()).toEqual(original.map((stop) => stop.offset));
});
