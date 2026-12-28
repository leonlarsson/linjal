import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";

import { type TDoc } from "#/doc/schema";

import { expect, openEditor, test } from "./editor";

/** Workers that were sent a document to export, and how many of them are gone again. */
interface ICounted {
	started: number;
	stopped: number;
}

/** Counts them; a page told to have none finds that it can't start any. */
const countWorkers = (page: Page) =>
	page.addInitScript(() => {
		const counted: ICounted & { areNone: boolean } = { started: 0, stopped: 0, areNone: false };
		const Real = Worker;
		class Counted extends Real {
			private isExporting = false;
			constructor(...args: ConstructorParameters<typeof Worker>) {
				if (counted.areNone) {
					throw new Error("There are no workers.");
				}

				super(...args);
				const post = this.postMessage.bind(this) as (sent: unknown, moved: Transferable[]) => void;
				this.postMessage = (sent: unknown, moved: unknown = []) => {
					if (typeof sent === "object" && sent !== null && "exporting" in sent) {
						this.isExporting = true;
						counted.started++;
					}

					post(sent, moved as Transferable[]);
				};
			}
			terminate() {
				counted.stopped += this.isExporting ? 1 : 0;
				super.terminate();
			}
		}
		Object.assign(globalThis, { Worker: Counted, counted });
	});

const countedOn = (page: Page) =>
	page.evaluate(() => {
		const { started, stopped } = (globalThis as never as { counted: ICounted }).counted;

		return { started, stopped };
	});

for (const [what, example, format, options] of [
	["a GIF", "mountain-lake", "gif", { scale: 0.25, framesPerSecond: 10 }],
	["a sprite sheet", "goldwork", "spriteSheet", { scale: 0.25 }],
	["an animated SVG", "rush-hour", "animatedSvg", { scale: 1, framesPerSecond: 15 }],
] as const) {
	test(`${what} is the same file whether workers make its frames or the page does`, async ({
		page,
	}) => {
		test.slow();
		await countWorkers(page);
		await openEditor(page);
		const files = await page.evaluate(
			async ({ example, format, options }) => {
				const { exportDoc } = await import("/src/render/exports/index.ts" as string);
				const { PATTERN_EXAMPLES } = await import(
					"/src/editor/examples/patternExamples.ts" as string
				);
				const { DEFAULT_GRID, docOfPicture } = await import(
					"/src/editor/patterns/patternLink.ts" as string
				);
				const { settings, motion } = PATTERN_EXAMPLES.find(
					(one: { id: string }) => one.id === example,
				);
				const doc: TDoc = docOfPicture({
					settings,
					motion,
					grid: DEFAULT_GRID,
					width: 1920,
					height: 1080,
				});
				const { counted } = globalThis as never as { counted: ICounted & { areNone: boolean } };
				const sums: { sum: string; size: number; started: number; stopped: number }[] = [];

				for (const areNone of [false, true]) {
					Object.assign(counted, { areNone, started: 0, stopped: 0 });
					const file: Blob = await exportDoc(doc, {
						format,
						time: 0,
						range: { start: 0, end: 1.5 },
						...options,
					});
					const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
					const sum = [...new Uint8Array(hash)].join();
					const { started, stopped } = counted;
					sums.push({ sum, size: file.size, started, stopped });
				}

				return sums;
			},
			{ example, format, options },
		);
		const [byWorkers, byPage] = files;
		expect(byWorkers.started).toBeGreaterThan(0);
		expect(byWorkers.stopped).toBe(byWorkers.started);
		expect(byPage.started).toBe(0);
		expect(byWorkers.size).toBeGreaterThan(1000);
		expect([byWorkers.size, byWorkers.sum]).toEqual([byPage.size, byPage.sum]);
	});
}

test("Cancel stops an export's workers at once, and the dialog stays", async ({ page }) => {
	test.slow();
	await countWorkers(page);
	const example = JSON.parse(await readFile("examples/patterns/mountain-lake.json", "utf8"));
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(example)).toString("base64url")}`);
	await page.getByRole("button", { name: /^Export/ }).click();
	await page.getByRole("menuitem", { name: /^Export animation/ }).click();
	const dialog = page.getByRole("dialog", { name: "Export" });
	await dialog.getByRole("tab", { name: "GIF" }).click();
	await dialog.getByRole("button", { name: "Export GIF" }).click();
	await expect.poll(async () => (await countedOn(page)).started).toBeGreaterThan(0);
	await dialog.getByRole("button", { name: "Cancel" }).click();
	await expect(dialog.getByRole("button", { name: "Export GIF" })).toBeEnabled();
	const { started, stopped } = await countedOn(page);
	expect(stopped).toBe(started);
});
