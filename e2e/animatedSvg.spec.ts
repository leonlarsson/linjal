import type { Page } from "@playwright/test";

import type { TDoc } from "#/doc/schema";

import { expect, openEditor, test } from "./editor";

/** A template or a pattern's example, by its id. */
interface ISource {
	starter?: string;
	example?: string;
}

/** Exports it as an animated SVG and puts that on the page, over everything, held still. */
const showAnimatedSvg = (page: Page, source: ISource) =>
	page.evaluate(async ({ starter, example }) => {
		const { exportDoc } = await import("/src/render/exports.ts" as string);
		const { STARTERS } = await import("/src/doc/starters/index.ts" as string);
		const { PATTERN_EXAMPLES } = await import("/src/editor/patternExamples.ts" as string);
		const { DEFAULT_GRID, docOfPicture } = await import("/src/editor/patternLink.ts" as string);
		const isIt = (one: { id: string }) => one.id === (starter ?? example);
		const { settings, motion } = PATTERN_EXAMPLES.find(isIt) ?? {};
		const doc: TDoc = starter
			? STARTERS.find(isIt).create()
			: docOfPicture({ settings, motion, grid: DEFAULT_GRID, width: 1920, height: 1080 });
		const file: Blob = await exportDoc(doc, {
			format: "animatedSvg",
			scale: 1,
			time: 0,
			framesPerSecond: 24,
		});
		const holder = document.createElement("div");
		holder.style.cssText = "position:fixed;inset:0;z-index:99999;background:#fff";
		holder.innerHTML = await file.text();
		document.body.append(holder);
		const root = holder.firstElementChild as SVGSVGElement;
		const scale = Math.min(600 / Math.max(doc.width, doc.height), 1);
		const [width, height] = [Math.round(doc.width * scale), Math.round(doc.height * scale)];
		root.setAttribute("width", String(width));
		root.setAttribute("height", String(height));
		root.pauseAnimations();
		Object.assign(globalThis, { shownSvg: { root, doc, scale } });
		return { width, height, bytes: file.size };
	}, source);

/**
 * How far what the browser shows of it at a moment is from a picture of the document then: how
 * much a channel is off on average, and in the worst square of 8 by 8 pixels, of 255.
 */
const offAt = async (page: Page, size: { width: number; height: number }, share: number) => {
	const time = await page.evaluate((share) => {
		const { root, doc } = (globalThis as never as { shownSvg: { root: SVGSVGElement; doc: TDoc } })
			.shownSvg;
		const time = Math.round(doc.animation.duration * share * 24) / 24;
		root.setCurrentTime(time);
		return time;
	}, share);
	const shot = await page.screenshot({ clip: { x: 0, y: 0, ...size } });
	return page.evaluate(
		async ({ picture, time }) => {
			const { exportDoc } = await import("/src/render/exports.ts" as string);
			const { doc, scale } = (globalThis as never as { shownSvg: { doc: TDoc; scale: number } })
				.shownSvg;
			const drawn: Blob = await exportDoc(doc, { format: "png", scale, time, framesPerSecond: 24 });
			const pixelsOf = async (blob: Blob) => {
				const image = await createImageBitmap(blob);
				const canvas = new OffscreenCanvas(image.width, image.height);
				const ctx = canvas.getContext("2d") as OffscreenCanvasRenderingContext2D;
				ctx.drawImage(image, 0, 0);
				return ctx.getImageData(0, 0, image.width, image.height);
			};
			const bytes = Uint8Array.from(atob(picture), (letter) => letter.charCodeAt(0));
			const [one, other] = [await pixelsOf(new Blob([bytes])), await pixelsOf(drawn)];
			const { width, height } = one;
			let [sum, worst] = [0, 0];
			for (let top = 0; top + 8 <= height; top += 8) {
				for (let left = 0; left + 8 <= width; left += 8) {
					let off = 0;
					for (let y = top; y < top + 8; y++) {
						for (let x = left; x < left + 8; x++) {
							const at = (y * width + x) * 4;
							for (let channel = 0; channel < 3; channel++) {
								off += Math.abs(one.data[at + channel] - other.data[at + channel]);
							}
						}
					}
					sum += off;
					worst = Math.max(worst, off / 192);
				}
			}
			return { mean: sum / (width * height * 3), worst };
		},
		{ picture: shot.toString("base64"), time },
	);
};

for (const [name, source, mostBytes] of [
	["the Prism template", { starter: "prism" }, 200_000],
	["the Light Show template", { starter: "light-show" }, 1_200_000],
	["a pattern that turns", { example: "rotor" }, 40_000],
] as [string, ISource, number][]) {
	test(`an animated SVG of ${name} is the picture the document is, and small`, async ({ page }) => {
		await openEditor(page);
		const { bytes, ...size } = await showAnimatedSvg(page, source);
		expect(bytes).toBeLessThan(mostBytes);
		for (const share of [0, 0.29, 0.5, 0.83]) {
			const { mean, worst } = await offAt(page, size, share);
			expect(mean, `at ${share}`).toBeLessThan(1);
			expect(worst, `at ${share}`).toBeLessThan(25);
		}
	});
}
