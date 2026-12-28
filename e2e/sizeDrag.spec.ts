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

test("Alt with the right button drags the size of what's drawn next, and leaves what's drawn", async ({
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

	// What's drawn keeps its width: the next line has the new one, in a shape of its own.
	const box = await page.locator("canvas").first().boundingBox();
	const [left, top] = [box?.x ?? 0, box?.y ?? 0];
	const drawLine = async (y: number) => {
		await page.mouse.move(left + 200, top + y);
		await page.mouse.down();
		await page.mouse.move(left + 500, top + y + 60, { steps: 6 });
		await page.mouse.up();
	};
	await drawLine(200);
	const [count, steps] = await read(page, (s) => [s.doc.shapes.length, s.past.length]);
	await dragSize(page, [30, 0], "next");
	expect(await read(page, (s) => s.past.length)).toBe(steps);
	await drawLine(320);
	const { shapes, widths, brushWidth } = await read(page, (s) => ({
		shapes: s.doc.shapes.length,
		widths: s.doc.shapes.slice(-2).map(({ stroke }) => stroke.width),
		brushWidth: s.brush.stroke.width,
	}));
	expect(shapes).toBe(count + 1);
	expect(widths).toEqual([after[0], brushWidth]);
	expect(brushWidth).toBeGreaterThan(after[0]);

	await page.keyboard.press("d");
	await dragSize(page, [30, -60], "dot");
	expect(await read(page, (s) => s.toolOptions.dotSpacing)).toBeGreaterThan(16);
});
