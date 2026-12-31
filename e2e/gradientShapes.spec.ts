import { expect, test } from "./editor";

test("every shape is a picture that moves, and ends its loop as it began it", async ({ page }) => {
	await page.goto("/robots.txt");
	const shapes = await page.evaluate(async () => {
		const { createGradientEngine } = await import("/src/render/gradients/engine.ts" as string);
		const { GRADIENT_SHAPES } = await import("/src/doc/gradients/gradientSchema.ts" as string);
		const { READY_GRADIENTS } = await import("/src/editor/gradients/readyGradients.ts" as string);
		const { withShape } = await import("/src/editor/gradients/gradientThrows.ts" as string);
		const { gradient: plain } = READY_GRADIENTS.find(({ id }: { id: string }) => id === "hot-wire");
		const [width, height] = [96, 60];
		const engine = createGradientEngine(document.createElement("canvas"));
		const canvas = Object.assign(document.createElement("canvas"), { width, height });
		const context = canvas.getContext("2d", { willReadFrequently: true });
		const between = (one: ArrayLike<number>, other: ArrayLike<number>) =>
			Array.from(one).reduce((sum, value, i) => sum + Math.abs(value - other[i]), 0) / one.length;

		return GRADIENT_SHAPES.map((shape: string) => {
			const gradient = {
				...withShape(plain, shape),
				grain: 0,
				bends: [],
				effects: [],
				width,
				height,
			};
			const [begun, halfway, ended] = [0, 0.5, 1].map((time) => {
				engine.draw(gradient, { width, height, time, looks: 2, waits: true });
				context?.drawImage(engine.canvas, 0, 0);

				return context?.getImageData(0, 0, width, height).data ?? [];
			});
			const light = begun.filter((_: number, i: number) => i % 4 === 1);

			return {
				shape,
				contrast: Math.max(...light) - Math.min(...light),
				moved: between(begun, halfway),
				apart: between(begun, ended),
			};
		});
	});
	expect(shapes.filter(({ contrast }: { contrast: number }) => contrast < 60)).toEqual([]);
	expect(shapes.filter(({ moved }: { moved: number }) => moved < 1)).toEqual([]);
	expect(shapes.filter(({ apart }: { apart: number }) => apart > 0.2)).toEqual([]);
});

test("Lens is picked from the shapes, and its rays split into colors as far as they're set to", async ({
	page,
}) => {
	await page.goto("/gradients/editor#lilac-hills");
	await expect(page.getByRole("application", { name: "Gradient" })).toBeVisible();
	await page.getByRole("button", { name: "Shape", exact: true }).click();
	await page.getByRole("button", { name: "Lens", exact: true }).click();
	await page.getByRole("button", { name: "Adjust", exact: true }).click();
	const split = page.getByRole("slider", { name: "Split colors" });
	await split.press("End");
	await expect(split).toHaveAttribute("aria-valuenow", /^1(00)?$/);
	await page.getByRole("button", { name: "Undo" }).click();
	await expect(split).not.toHaveAttribute("aria-valuenow", /^1(00)?$/);
});
