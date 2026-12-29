import type { Page } from "@playwright/test";

import { expect, test } from "./editor";

const PICTURE = {
	v: 9,
	pattern: { kind: "squares", seed: 5, colors: ["#fff4df", "#d8291c", "#14213d"] },
	width: 480,
	height: 300,
};

/**
 * How far the picture on the page is from what an export of it with this look would be.
 * By squares, since the page may put it half a pixel off.
 */
const offFrom = (page: Page, lookId: string | null) =>
	page.evaluate(
		async ([json, id]) => {
			const { FINISH_LOOKS } = await import("/src/doc/finishes/finishLooks.ts" as string);
			const { DEFAULT_GRID, pictureOfHeld } = await import(
				"/src/editor/patterns/patternLink.ts" as string
			);
			const { DEFAULT_PATTERN } = await import("/src/doc/patterns/defaults.ts" as string);
			const { listOfPicture } = await import("/src/render/pictures/pictureList.ts" as string);
			const { renderToCanvas } = await import("/src/render/canvas/drawCanvas.ts" as string);
			const picture = pictureOfHeld(JSON.parse(json as string), {
				settings: DEFAULT_PATTERN,
				grid: DEFAULT_GRID,
			});
			const finishes = FINISH_LOOKS.find((look: { id: string }) => look.id === id)?.finishes ?? [];
			const { width, height } = picture;
			const wanted: HTMLCanvasElement = renderToCanvas(
				listOfPicture({ ...picture, settings: { ...picture.settings, finishes } }),
				1,
			);
			const shown = document.querySelector<HTMLCanvasElement>('canvas[aria-label="The pattern"]');

			if (!shown) {
				return 255;
			}

			const [left, top] = [(shown.width - width) / 2, (shown.height - height) / 2].map(Math.round);
			const [one, other] = [
				shown.getContext("2d")?.getImageData(left, top, width, height).data,
				wanted.getContext("2d")?.getImageData(0, 0, width, height).data,
			];
			let most = 0;

			for (let y = 20; y < height - 20; y += 20) {
				for (let x = 20; x < width - 20; x += 20) {
					for (let channel = 0; channel < 3; channel++) {
						let sum = 0;

						for (let i = 0; i < 400; i++) {
							const at = ((y + Math.floor(i / 20)) * width + x + (i % 20)) * 4 + channel;
							sum += (one?.[at] ?? 0) - (other?.[at] ?? 255);
						}

						most = Math.max(most, Math.abs(sum) / 400);
					}
				}
			}

			return most;
		},
		[JSON.stringify(PICTURE), lookId],
	);

test("a look is drawn on the page as it's saved, and undo takes it off again", async ({ page }) => {
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(PICTURE)).toString("base64url")}`);
	await expect(page.getByRole("button", { name: "Squares", exact: true })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await page.keyboard.press("Control+1");
	await expect.poll(() => offFrom(page, null), { timeout: 20_000 }).toBeLessThan(5);

	for (const [name, id] of [
		["Old poster", "poster"],
		["Slipped inks", "inks"],
		["Ribbed glass", "glass"],
		["Fish scales", "glassScales"],
	]) {
		await page.getByRole("button", { name, exact: true }).click();
		await expect.poll(() => offFrom(page, id), { timeout: 20_000 }).toBeLessThan(5);
		expect(await offFrom(page, null)).toBeGreaterThan(15);
	}

	await page.getByRole("button", { name: "Undo" }).click();
	await expect.poll(() => offFrom(page, "glass"), { timeout: 20_000 }).toBeLessThan(5);
	await page.getByRole("button", { name: "Undo" }).click();
	await expect.poll(() => offFrom(page, "inks"), { timeout: 20_000 }).toBeLessThan(5);
	await page.getByRole("button", { name: "Undo" }).click();
	await expect.poll(() => offFrom(page, "poster"), { timeout: 20_000 }).toBeLessThan(5);
	await page.getByRole("button", { name: "Undo" }).click();
	await expect.poll(() => offFrom(page, null), { timeout: 20_000 }).toBeLessThan(5);
});

test("every glass looks the same with a graphics card and without one", async ({
	page,
	context,
}) => {
	const without = await context.newPage();
	await without.addInitScript(() => {
		const contextOf = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...given: never) {
			return given[0] === "webgl2" ? null : contextOf.apply(this, given);
		} as typeof contextOf;
	});
	/** The colors of each glass in squares of 20 px, whether a graphics card drew it or not. */
	const colorsOn = async (on: Page) => {
		await on.goto("/kit");

		return on.evaluate(async () => {
			const { FINISH_LOOKS } = await import("/src/doc/finishes/finishLooks.ts" as string);
			const { randomPattern } = await import("/src/doc/patterns/random.ts" as string);
			const { listOfPicture } = await import("/src/render/pictures/pictureList.ts" as string);
			const { renderToCanvas } = await import("/src/render/canvas/drawCanvas.ts" as string);
			const { DEFAULT_GRID } = await import("/src/editor/patterns/patternLink.ts" as string);
			const looks = FINISH_LOOKS.filter(({ id }: { id: string }) => id.startsWith("glass"));

			return looks.map(({ id, finishes }: { id: string; finishes: object[] }) => {
				const drawn: HTMLCanvasElement = renderToCanvas(
					listOfPicture({
						width: 960,
						height: 540,
						settings: { ...randomPattern(7, "wash"), finishes },
						grid: DEFAULT_GRID,
					}),
					1,
				);
				const small = document.createElement("canvas");
				small.width = 48;
				small.height = 27;
				const ctx = small.getContext("2d");

				if (ctx) {
					ctx.imageSmoothingQuality = "high";
					ctx.drawImage(drawn, 0, 0, 48, 27);
				}

				return { id, colors: [...(ctx?.getImageData(0, 0, 48, 27).data ?? [])] };
			});
		});
	};
	const [withCard, withNone] = [await colorsOn(page), await colorsOn(without)];
	expect(withCard.length).toBeGreaterThan(8);

	for (const [i, { id, colors }] of withCard.entries()) {
		const apart = colors.map((color: number, at: number) =>
			Math.abs(color - withNone[i].colors[at]),
		);
		const mean = apart.reduce((sum: number, one: number) => sum + one, 0) / apart.length;
		expect(mean, id).toBeLessThan(3);
	}
});
