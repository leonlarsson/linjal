import { act, expect, onCanvas, openEditor, openTab, read, test } from "./editor";

test("a stroke takes a width profile by name and by dragging its stops", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes = [];
			doc.groups = [];
			doc.animation.tracks = [];
		}),
	);
	// A line drawn with the pencil.
	await page.keyboard.press("b");
	const start = await onCanvas(page, [60, 250]);
	await page.mouse.move(start.x, start.y);
	await page.mouse.down();

	for (let step = 1; step <= 20; step += 1) {
		const at = await onCanvas(page, [60 + step * 18, 250 + Math.sin(step / 3) * 60]);
		await page.mouse.move(at.x, at.y);
	}

	await page.mouse.up();
	await page.keyboard.press("v");
	await page.keyboard.press("Control+a");
	const profile = () => read(page, (s) => s.doc.shapes[0].stroke.widthProfile);
	const steps = () => read(page, (s) => s.past.length);

	// By name.
	await openTab(page, "Style");
	const select = page.getByRole("combobox", { name: "Profile" });
	await expect(select).toHaveText("Uniform");
	await select.click();
	await page.getByRole("option", { name: "Taper end" }).click();
	expect(await profile()).toEqual([
		[0, 1],
		[0.55, 0.8],
		[1, 0],
	]);
	// It's drawn as a filled outline now, not a stroke.
	await page.keyboard.press("Control+z");
	expect(await profile()).toEqual([]);

	// By hand: Custom starts from one width, with the line's two ends to drag.
	await select.click();
	await page.getByRole("option", { name: "Custom" }).click();
	const stops = page.getByRole("button", { name: /^Width stop at/ });
	await stops.first().scrollIntoViewIfNeeded();
	await expect(stops).toHaveCount(2);
	const before = await steps();
	const first = await stops.first().boundingBox();
	const last = await stops.last().boundingBox();

	if (!first || !last) {
		throw new Error("The profile's handles aren't on screen.");
	}

	const middleY = last.y + last.height / 2 + 18;
	await page.mouse.move(first.x + 4, first.y + 4);
	await page.mouse.down();
	await page.mouse.move(first.x + 4, middleY, { steps: 4 });
	await page.mouse.up();
	expect(await profile()).toEqual([
		[0, 0],
		[1, 1],
	]);
	expect(await steps()).toBe(before + 1);
	await expect(select).toHaveText("Custom");
	// A click on the shape adds a stop at the width the line has there; it's its own undo step.
	await page.mouse.click((first.x + last.x) / 2 + 4, middleY - 2);
	const added = await profile();
	expect(added).toHaveLength(3);
	expect(added[1][0]).toBeCloseTo(0.5, 1);
	expect(added[1][1]).toBeCloseTo(0.5, 1);
	expect(await steps()).toBe(before + 2);
	// A double click takes it away again; the ends stay.
	await stops.nth(1).dblclick();
	expect(await profile()).toHaveLength(2);
	await stops.first().dblclick();
	expect(await profile()).toHaveLength(2);
});
