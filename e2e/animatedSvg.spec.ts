import type { Page } from "@playwright/test";

import { type TDoc } from "#/doc/schema";

import { expect, openEditor, test } from "./editor";

/** A template or a pattern's example, by its id, or a document as it is. */
interface ISource {
	starter?: string;
	example?: string;
	/** The finishes on an example, by the name of their look. */
	look?: string;
	/** How large an example is. */
	size?: [number, number];
	doc?: object;
}

/** Exports it as an animated SVG and puts that on the page, over everything, held still. */
const showAnimatedSvg = (page: Page, source: ISource) =>
	page.evaluate(
		async ({ starter, example, look, size: [across, down] = [1920, 1080], doc: given }) => {
			const { exportDoc } = await import("/src/render/exports/index.ts" as string);
			const { STARTERS } = await import("/src/doc/starters/index.ts" as string);
			const { PATTERN_EXAMPLES } = await import(
				"/src/editor/examples/patternExamples.ts" as string
			);
			const { DEFAULT_GRID, docOfPicture } = await import(
				"/src/editor/patterns/patternLink.ts" as string
			);
			const { FINISH_LOOKS } = await import("/src/doc/finishes/finishLooks.ts" as string);
			const { DocSchema } = await import("/src/doc/schema/index.ts" as string);
			const isIt = (one: { id: string }) => one.id === (starter ?? example);
			const { settings, motion } = PATTERN_EXAMPLES.find(isIt) ?? {};
			const { finishes } =
				FINISH_LOOKS.find(({ id }: { id: string }) => id === look) ?? settings ?? {};
			const doc: TDoc = given
				? DocSchema.parse(given)
				: starter
					? STARTERS.find(isIt).create()
					: docOfPicture({
							settings: { ...settings, finishes },
							motion,
							grid: DEFAULT_GRID,
							width: across,
							height: down,
						});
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
		},
		source,
	);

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
			const { exportDoc } = await import("/src/render/exports/index.ts" as string);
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

/** A square that glows more than once over, and fades out and back in. */
const GLOWING = {
	id: "glowing",
	width: 480,
	height: 270,
	shapes: [
		{
			id: "square",
			origin: [240, 135],
			points: [
				{ id: "a", x: 180, y: 75 },
				{ id: "b", x: 300, y: 75 },
				{ id: "c", x: 300, y: 195 },
				{ id: "d", x: 180, y: 195 },
			],
			edges: [
				{ id: "ab", a: "a", b: "b" },
				{ id: "bc", a: "b", b: "c" },
				{ id: "cd", a: "c", b: "d" },
				{ id: "da", a: "d", b: "a" },
			],
			fill: { kind: "solid", color: "#ff8844" },
			glow: { enabled: true, color: "#44aaff", radius: 40, strength: 1.7 },
		},
	],
	animation: {
		duration: 2,
		tracks: [
			{
				id: "fading",
				shapeId: "square",
				property: "opacity",
				keys: [
					{ id: "k0", time: 0, value: 0.2 },
					{ id: "k1", time: 1, value: 1 },
					{ id: "k2", time: 2, value: 0.2 },
				],
			},
		],
	},
};

/** A light that goes over a picture inside a mask, and adds to what's under both. */
const MASKED = {
	id: "masked",
	width: 480,
	height: 270,
	shapes: [
		["under", 0, 0, 480, 270, "#203060", "normal"],
		["mask", 90, 40, 300, 190, "#402010", "normal"],
		["light", 60, 80, 200, 110, "#20a050", "screen"],
	].map(([id, x, y, width, height, color, blend]) => {
		const [left, top, right, foot] = [x, y, Number(x) + Number(width), Number(y) + Number(height)];
		const corners = [
			[left, top],
			[right, top],
			[right, foot],
			[left, foot],
		];

		return {
			id,
			blend,
			groupId: id === "under" ? null : "masked",
			points: corners.map(([x, y], i) => ({ id: `p${i}`, x, y })),
			edges: corners.map((_, i) => ({ id: `e${i}`, a: `p${i}`, b: `p${(i + 1) % 4}` })),
			fill: { kind: "solid", color },
		};
	}),
	groups: [{ id: "masked", isClipped: true }],
	animation: {
		duration: 2,
		tracks: [
			{
				id: "going",
				shapeId: "light",
				property: "transform.x",
				keys: [
					{ id: "k0", time: 0, value: 0 },
					{ id: "k1", time: 1, value: 160 },
					{ id: "k2", time: 2, value: 0 },
				],
			},
		],
	},
};

const SMALL: Pick<ISource, "size"> = { size: [480, 270] };

/** Specks fall a little differently in a browser's own picture of them. */
const OFF_BY_SPECKS = 4;

for (const [name, source, mostBytes, mostOff = 1] of [
	["the Prism template", { starter: "prism" }, 200_000],
	["the Light Show template", { starter: "light-show" }, 1_200_000],
	["a pattern that turns", { example: "rotor" }, 40_000],
	["a shape that glows and fades at once", { doc: GLOWING }, 5_000],
	["a light that blends inside a mask", { doc: MASKED }, 5_000],
	["a city by night", { example: "round-the-clock", ...SMALL }, 4_000_000],
	["rows of pixels", { example: "night-crossing", ...SMALL }, 1_000_000],
	[
		"a pattern in window light",
		{ example: "rotor", look: "window", ...SMALL },
		600_000,
		OFF_BY_SPECKS,
	],
	[
		"a pattern in slipped inks",
		{ example: "rotor", look: "inks", ...SMALL },
		600_000,
		OFF_BY_SPECKS,
	],
] as [string, ISource, number, number?][]) {
	test(`an animated SVG of ${name} is the picture the document is, and small`, async ({ page }) => {
		await openEditor(page);
		const { bytes, ...size } = await showAnimatedSvg(page, source);
		expect(bytes).toBeLessThan(mostBytes);

		for (const share of [0, 0.29, 0.5, 0.83]) {
			const { mean, worst } = await offAt(page, size, share);
			expect(mean, `at ${share}`).toBeLessThan(mostOff);
			expect(worst, `at ${share}`).toBeLessThan(25);
		}
	});
}
