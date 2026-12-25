import type { Page } from "@playwright/test";

import { expect, openEditor, read, test } from "./editor";

/** Alt and the right button on the canvas, from one place by so much. */
const dragSize = async (page: Page, [across, down]: [number, number], shot?: string) => {
	const box = await page.locator("canvas").first().boundingBox();
	const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
	await page.mouse.move(x, y);
	await page.keyboard.down("Alt");
	await page.mouse.down({ button: "right" });
	await page.mouse.move(x + across, y + down, { steps: 4 });
	if (shot && process.env.SHOTS) {
		await page.screenshot({ path: `${process.env.SHOTS}/${shot}.png` });
	}
	await page.mouse.up({ button: "right" });
	await page.keyboard.up("Alt");
	await expect(page.getByRole("menu")).toHaveCount(0);
};

test("Alt with the right button drags the size of what's drawn next, or of the shape in hand", async ({
	page,
}) => {
	await openEditor(page);
	await page.keyboard.press("b");
	const before = await read(page, (s) => [s.brush.stroke.width, s.toolOptions.pencilSmoothing]);
	await dragSize(page, [40, -60], "pencil");
	const after = await read(page, (s) => [s.brush.stroke.width, s.toolOptions.pencilSmoothing]);
	expect(after[0]).toBeGreaterThan(before[0]);
	expect(after[1]).toBeGreaterThan(before[1]);
	expect(await read(page, (s) => s.past.length)).toBe(0);

	// A line drawn is then the shape in hand: its own width goes with the brush's, as one step.
	const box = await page.locator("canvas").first().boundingBox();
	await page.mouse.move((box?.x ?? 0) + 200, (box?.y ?? 0) + 200);
	await page.mouse.down();
	await page.mouse.move((box?.x ?? 0) + 500, (box?.y ?? 0) + 260, { steps: 6 });
	await page.mouse.up();
	const steps = await read(page, (s) => s.past.length);
	await dragSize(page, [30, 0], "shape");
	const [width, brushWidth, stepsNow] = await read(page, (s) => [
		s.doc.shapes.find(({ id }) => id === s.selection.editingId)?.stroke.width,
		s.brush.stroke.width,
		s.past.length,
	]);
	expect(width).toBeGreaterThan(after[0]);
	expect(brushWidth).toBe(width);
	expect(stepsNow).toBe(steps + 1);

	await page.keyboard.press("d");
	await dragSize(page, [30, -60], "dot");
	expect(await read(page, (s) => s.toolOptions.dotSpacing)).toBeGreaterThan(16);
});
