import { act, expect, openEditor, read, test } from "./editor";

/**
 * A pattern too heavy to be made and drawn at each frame plays by pictures that workers make
 * (`render/playing/patternPlayer.ts`), and the document it's in stays as it is.
 */

test("a busy pattern plays by pictures, and is its own shapes again once it's pressed", async ({
	page,
}) => {
	test.slow();
	await page.addInitScript(() => {
		const counted = globalThis as unknown as { picturesDrawn: number };
		counted.picturesDrawn = 0;
		const { drawImage } = CanvasRenderingContext2D.prototype;
		CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]) {
			if (args[0] instanceof ImageBitmap) {
				counted.picturesDrawn += 1;
			}

			return Reflect.apply(drawImage, this, args);
		};
	});
	await openEditor(page);
	await page.evaluate(async () => {
		const { newDoc } = await import("/src/doc/makers.ts" as string);
		const { DEFAULT_PATTERN } = await import("/src/doc/patterns/defaults.ts" as string);
		const { withPatternAdded } = await import("/src/doc/patterns/remake.ts" as string);
		const box = { minX: 0, minY: 0, maxX: 1280, maxY: 720 };
		const settings = { ...DEFAULT_PATTERN, kind: "isometricCity", box };
		const added = withPatternAdded(newDoc(), settings, false);
		const doc = newDoc({ shapes: added.shapes, groups: added.groups });
		const keys = [
			{ id: "a", time: 0, value: 0, ease: "linear" },
			{ id: "b", time: 1, value: 1, ease: "linear" },
		];
		const track = { id: "t", shapeId: added.groups[0].id, property: "pattern.flowShift", keys };
		doc.animation = { ...doc.animation, duration: 1, tracks: [track] };
		globalThis.__editorStore.getState().openDoc(doc);
	});
	const before = await read(page, (s) => s.doc.shapes.map(({ id }) => id));
	const drawn = () =>
		page.evaluate(() => (globalThis as unknown as { picturesDrawn: number }).picturesDrawn);

	await act(page, (s) => s.setPlaying(true));
	await expect.poll(drawn, { timeout: 60_000 }).toBeGreaterThan(5);
	expect(await read(page, (s) => s.doc.shapes.map(({ id }) => id))).toEqual(before);

	const canvas = await page.locator("canvas").first().boundingBox();
	await page.mouse.click(
		(canvas?.x ?? 0) + (canvas?.width ?? 0) / 2,
		(canvas?.y ?? 0) + (canvas?.height ?? 0) / 2,
	);
	expect(await read(page, (s) => s.isPlaying)).toBe(false);
	// The whole pattern, as a click on one selects it.
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(before.length);
	// Drawn from its shapes: nothing on the canvas is a picture of a frame any more.
	await page.waitForTimeout(600);
	const rested = await drawn();
	await act(page, (s) => s.setView({ ...s.view, x: s.view.x + 5 }));
	await page.waitForTimeout(200);
	expect(await drawn()).toBe(rested);
});
