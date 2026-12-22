import { readFile, stat } from "node:fs/promises";
import type { Page } from "@playwright/test";

import type { TDoc } from "#/doc/schema";
import type { TPlayback } from "#/render/exportLoops";

import { act, expect, openEditor, test } from "./editor";

/** A two-second loop on a small artboard, whose background goes red, blue and back to red. */
const makeLoop = (page: Page, closes = true) =>
	act(
		page,
		(s, isClosed) =>
			s.commit((doc) => {
				doc.shapes = [];
				doc.groups = [];
				doc.width = 64;
				doc.height = 48;
				doc.background.color = "#ff0000";
				doc.background.pattern = "none";
				doc.animation.duration = 2;
				doc.animation.framesPerSecond = 10;
				doc.animation.tracks = [
					{
						id: "color",
						shapeId: "document",
						property: "background.color",
						keys: [
							{ id: "a", time: 0, value: "#ff0000", ease: "linear" },
							{ id: "b", time: 1, value: "#0000ff", ease: "linear" },
							{ id: "c", time: 2, value: isClosed ? "#ff0000" : "#0000ff", ease: "linear" },
						],
					},
				];
			}),
		closes,
	);

/** A GIF of the open document, read back: how long each frame shows, and its color in the middle. */
const gifOf = (
	page: Page,
	options: {
		loops?: number;
		isTransparent?: boolean;
		range?: { start: number; end: number; playback?: TPlayback };
	},
) =>
	page.evaluate(async ({ loops, isTransparent = false, range }) => {
		const { exportDoc } = await import("/src/render/exports.ts" as string);
		const { doc: open } = globalThis.__editorStore.getState();
		const doc = { ...open, background: { ...open.background, isTransparent } };
		const blob: Blob = await exportDoc(doc, {
			format: "gif",
			scale: 1,
			time: 0,
			framesPerSecond: 10,
			loops,
			range,
		});
		const decoder = new ImageDecoder({ data: await blob.arrayBuffer(), type: "image/gif" });
		await decoder.tracks.ready;
		await decoder.completed;
		const track = decoder.tracks.selectedTrack as ImageTrack;
		const canvas = new OffscreenCanvas(64, 48);
		const ctx = canvas.getContext("2d") as OffscreenCanvasRenderingContext2D;
		const frames: string[] = [];
		let seconds = 0;
		for (let frameIndex = 0; frameIndex < track.frameCount; frameIndex++) {
			const { image } = await decoder.decode({ frameIndex });
			seconds += (image.duration ?? 0) / 1_000_000;
			ctx.clearRect(0, 0, 64, 48);
			ctx.drawImage(image, 0, 0);
			frames.push([...ctx.getImageData(32, 24, 1, 1).data].join());
			image.close();
		}
		return {
			frames,
			seconds: Math.round(seconds * 1000) / 1000,
			repeats: track.repetitionCount === Number.POSITIVE_INFINITY,
			size: blob.size,
		};
	}, options);

test("a GIF holds its loop as many times as asked, each the same as the first", async ({
	page,
}) => {
	await openEditor(page);
	await makeLoop(page);
	const once = await gifOf(page, {});
	expect(once.frames).toHaveLength(20);
	expect(once.seconds).toBe(2);
	expect(new Set(once.frames).size).toBeGreaterThan(5);
	const thrice = await gifOf(page, { loops: 3 });
	expect(thrice.frames).toEqual([...once.frames, ...once.frames, ...once.frames]);
	expect(thrice.seconds).toBe(6);
	// It still repeats by itself after that.
	expect(thrice.repeats).toBe(true);
	const seeThrough = await gifOf(page, { loops: 2, isTransparent: true });
	expect(seeThrough.frames).toHaveLength(40);
	expect(new Set(seeThrough.frames)).toEqual(new Set(["0,0,0,0"]));
});

test("a video holds its loop as many times as asked, each frame in its place", async ({ page }) => {
	await openEditor(page);
	await makeLoop(page);
	const videoOf = (loops: number, end: number) =>
		page.evaluate(
			async ([loops, end]) => {
				const { exportDoc } = await import("/src/render/exports.ts" as string);
				const { doc } = globalThis.__editorStore.getState();
				const blob: Blob = await exportDoc(doc, {
					format: "video",
					scale: 1,
					time: 0,
					framesPerSecond: 30,
					range: { start: 0, end },
					loops,
				});
				// The copy the app uses, as its own code names it: a second one complains.
				const code = await (await fetch("/src/render/exports.ts")).text();
				const library = /import\("([^"]*mediabunny[^"]*)"\)/.exec(code)?.[1] ?? "";
				const { ALL_FORMATS, BlobSource, CanvasSink, Input } = await import(library);
				const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(blob) });
				const track = await input.getPrimaryVideoTrack();
				const frames: { at: number; color: number[] }[] = [];
				for await (const { canvas, timestamp } of new CanvasSink(track).canvases()) {
					const ctx = canvas.getContext("2d");
					const [r, , b] = ctx.getImageData(32, 24, 1, 1).data;
					frames.push({ at: timestamp, color: [r, b] });
				}
				return { frames, seconds: await input.computeDuration() };
			},
			[loops, end],
		);
	const once = await videoOf(1, 2);
	expect(once.frames).toHaveLength(60);
	const thrice = await videoOf(3, 2);
	expect(thrice.frames).toHaveLength(180);
	expect(thrice.seconds).toBeCloseTo(6, 1);
	thrice.frames.forEach(({ at, color }, index) => {
		expect(at).toBeCloseTo(index / 30, 2);
		expect(color).toEqual(once.frames[index % 60].color);
	});
	// A part whose frames don't come out even keeps them all, in order.
	const uneven = await videoOf(7, 1.517);
	expect(uneven.frames).toHaveLength(7 * 46);
	uneven.frames.forEach(({ at }, index) => {
		expect(at).toBeCloseTo(index / 30, 2);
	});
});

test("the export dialog takes a number of loops or a length, and always makes whole loops", async ({
	page,
}) => {
	await openEditor(page);
	await makeLoop(page);
	await act(page, (s) => s.setDialog("export"));
	const dialog = page.getByRole("dialog", { name: "Export" });
	await dialog.getByRole("tab", { name: "Video" }).click();
	const loops = dialog.getByRole("textbox", { name: "Loops" });
	const length = dialog.getByRole("textbox", { name: "Total length" });
	await expect(loops).toHaveValue("1");
	await expect(length).toHaveValue("2");

	// Typed, a length goes to the nearest whole loops, and the box says what it came to.
	await length.fill("15");
	await length.press("Enter");
	await expect(loops).toHaveValue("8");
	await expect(length).toHaveValue("16");
	await expect(dialog.getByText("960 frames at 60 fps, 16 s")).toBeVisible();
	await expect(dialog.getByText("8 loops of 2 s")).toBeVisible();
	// Again, to the same whole loops: the box doesn't keep what was typed.
	await length.fill("15.4");
	await length.blur();
	await expect(length).toHaveValue("16");

	// A length stays as the loop gets slower, with as many loops as it takes.
	await dialog.getByRole("combobox", { name: "Speed" }).click();
	await page.getByRole("option", { name: "0.5×" }).click();
	await expect(loops).toHaveValue("4");
	await expect(length).toHaveValue("16");

	// A number of loops stays that number.
	await loops.fill("3");
	await loops.press("Enter");
	await expect(length).toHaveValue("12");
	await dialog.getByRole("combobox", { name: "Speed" }).click();
	await page.getByRole("option", { name: "1× (as made)" }).click();
	await expect(loops).toHaveValue("3");
	await expect(length).toHaveValue("6");

	// The loop closes, so there's nothing to say; half of it ends on another picture.
	const jump = dialog.getByText(
		"The end doesn't match the start, so it jumps each time it repeats.",
	);
	await expect(jump).toHaveCount(0);
	await dialog.getByRole("textbox", { name: "To", exact: true }).fill("1");
	await dialog.getByRole("textbox", { name: "To", exact: true }).press("Enter");
	await expect(jump).toBeVisible();
	await loops.fill("1");
	await loops.press("Enter");
	await expect(jump).toHaveCount(0);

	// What repeats by itself holds one loop, and says so.
	await dialog.getByRole("tab", { name: "Animated SVG" }).click();
	await expect(loops).toBeDisabled();
	await expect(length).toBeDisabled();
	await dialog.getByRole("tab", { name: "GIF" }).click();
	await expect(loops).toBeEnabled();
});

test("Support Linjal is a quiet link in the export dialog, and cuts nothing short on a phone", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) => s.setDialog("export"));
	const dialog = page.getByRole("dialog", { name: "Export" });
	const link = dialog.getByRole("link", { name: "Support Linjal" });
	await expect(link).toHaveAttribute("href", /buymeacoffee\.com/);
	await expect(link).toHaveAttribute("target", "_blank");
	// What it comes to and where it leads are said before it's pressed.
	await link.hover();
	await expect(page.getByText("Buy the developer a coffee")).toBeVisible();
	await expect(page.getByText("On buymeacoffee.com")).toBeVisible();
	await dialog.getByRole("tab", { name: "Animated SVG" }).click();
	for (const width of [1280, 390, 320]) {
		await page.setViewportSize({ width, height: 800 });
		await expect(link).toBeVisible();
		for (const name of ["Cancel", "Copy as PNG", "Export animated SVG"]) {
			const isCut = await dialog
				.getByRole("button", { name })
				.evaluate((button) =>
					[button, ...button.querySelectorAll("*")].some(
						(part) => part.scrollWidth > part.clientWidth + 1 && part.clientWidth > 0,
					),
				);
			expect(isCut, `${name} at ${width} px`).toBe(false);
		}
	}
});

test("a video is smaller at a lower quality, and as long", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) => s.setDialog("export"));
	const dialog = page.getByRole("dialog", { name: "Export" });
	const quality = dialog.getByRole("combobox", { name: "Quality" });
	await dialog.getByRole("tab", { name: "GIF" }).click();
	await expect(quality).toHaveCount(0);
	await dialog.getByRole("tab", { name: "Video" }).click();
	await expect(quality).toHaveText("Best");
	await dialog.getByRole("textbox", { name: "To", exact: true }).fill("0.5");
	const sizeAt = async (name: string) => {
		if ((await dialog.count()) === 0) {
			await act(page, (s) => s.setDialog("export"));
			await dialog.getByRole("tab", { name: "Video" }).click();
			await dialog.getByRole("textbox", { name: "To", exact: true }).fill("0.5");
		}
		await quality.click();
		await page.getByRole("option", { name }).click();
		await expect(dialog.getByText("30 frames at 60 fps, 0.5 s")).toBeVisible();
		const download = page.waitForEvent("download");
		await dialog.getByRole("button", { name: "Export video" }).click();
		const { size } = await stat(await (await download).path());
		await expect(dialog).toHaveCount(0);
		return size;
	};
	const best = await sizeAt("Best");
	const low = await sizeAt("Low");
	expect(low).toBeGreaterThan(0);
	expect(low).toBeLessThan(best * 0.6);
});

test("an animated SVG is made at the frame rate picked for it, and never shows nothing", async ({
	page,
}) => {
	await openEditor(page);
	await makeLoop(page);
	await act(page, (s) => s.setDialog("export"));
	const dialog = page.getByRole("dialog", { name: "Export" });
	await dialog.getByRole("tab", { name: "Animated SVG" }).click();
	// It starts on the document's own rate.
	await expect(dialog.getByText("20 frames at 10 fps, 2 s, repeats forever")).toBeVisible();
	await dialog.getByRole("combobox", { name: "Frame rate" }).click();
	await page.getByRole("option", { name: "60 fps" }).click();
	await expect(dialog.getByText("120 frames at 60 fps, 2 s, repeats forever")).toBeVisible();
	const download = page.waitForEvent("download");
	await dialog.getByRole("button", { name: "Export animated SVG" }).click();
	const svg = await readFile(await (await download).path(), "utf8");
	const shown = await page.evaluate((text) => {
		const holder = document.createElement("div");
		holder.innerHTML = text;
		document.body.append(holder);
		const frames = [...holder.querySelectorAll(".f")];
		const animations = holder.getAnimations({ subtree: true });
		for (const animation of animations) {
			animation.pause();
		}
		// The second time round, when every frame has begun.
		let blankCount = 0;
		for (let time = 2000; time < 4000; time += 1.7) {
			for (const animation of animations) {
				animation.currentTime = time;
			}
			if (!frames.some((frame) => getComputedStyle(frame).visibility === "visible")) {
				blankCount++;
			}
		}
		holder.remove();
		return { frameCount: frames.length, blankCount };
	}, svg);
	expect(shown).toEqual({ frameCount: 120, blankCount: 0 });
});

test("a loop is said to jump only when its ends look different", async ({ page }) => {
	await openEditor(page);
	const starters = await page.evaluate(async () => {
		const { closesOnItself } = await import("/src/render/exports.ts" as string);
		const { STARTERS } = await import("/src/doc/starters/index.ts" as string);
		return (STARTERS as { id: string; create: () => TDoc }[]).map(({ id, create }) => {
			const doc = create();
			const { duration } = doc.animation;
			return {
				id,
				whole: closesOnItself(doc, { start: 0, end: duration }) as boolean,
				half: closesOnItself(doc, { start: 0, end: duration / 2 }) as boolean,
			};
		});
	});
	// Every starter loops without a jump.
	expect(starters.filter((each) => !each.whole)).toEqual([]);
	const half = (id: string) => starters.find((each) => each.id === id)?.half;
	expect(half("light-show")).toBe(false);
	// Half of Spectrum is a loop of its own.
	expect(half("spectrum")).toBe(true);
});

for (const format of ["GIF", "Video", "Animated SVG", "Sprite sheet"]) {
	test(`Cancel stops an export of a ${format.toLowerCase()}, and leaves its settings`, async ({
		page,
	}) => {
		await openEditor(page);
		// Long enough that it can't be done before Cancel is pressed.
		await act(page, (s) => {
			s.openDoc({ ...s.doc, animation: { ...s.doc.animation, duration: 30 } });
			s.setDialog("export");
		});
		const dialog = page.getByRole("dialog", { name: "Export" });
		await dialog.getByRole("tab", { name: format }).click();
		await dialog.getByRole("combobox", { name: "Speed" }).click();
		await page.getByRole("option", { name: "2×" }).click();
		let isSaved = false;
		page.on("download", () => {
			isSaved = true;
		});
		await dialog.getByRole("button", { name: /^Export / }).click();
		await expect(dialog.getByRole("button", { name: /^Exporting… \d+%$/ })).toBeVisible();
		// Nothing can be changed under it meanwhile.
		await expect(dialog.getByRole("tab", { name: "PNG" })).toBeDisabled();
		await dialog.getByRole("button", { name: "Cancel" }).click();
		await expect(dialog.getByRole("button", { name: /^Export (?!…)/ })).toBeEnabled();
		await expect(dialog.getByRole("combobox", { name: "Speed" })).toHaveText("2×");
		await expect(page.getByText("Export failed")).toHaveCount(0);
		expect(isSaved).toBe(false);
		// Pressed again it closes the dialog, as ever.
		await dialog.getByRole("button", { name: "Cancel" }).click();
		await expect(dialog).toHaveCount(0);
	});
}

test("an end of the part put past the other, and a length between two loops, say what they come to", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) => s.setDialog("export"));
	const dialog = page.getByRole("dialog", { name: "Export" });
	await dialog.getByRole("tab", { name: "GIF" }).click();
	const box = (name: string) => dialog.getByRole("textbox", { name, exact: true });
	const jumps = dialog.getByText(/it jumps each time it repeats/);
	await expect(jumps).toHaveCount(0);
	await box("To").fill("1.3");
	await page.keyboard.press("Enter");
	// A GIF repeats by itself, so a part of the loop jumps even once.
	await expect(jumps).toBeVisible();
	await box("From").fill("2");
	await page.keyboard.press("Enter");
	await expect(box("To")).toHaveValue("3");
	await expect(box("From")).toHaveValue("2");
	await box("From").fill("0");
	await page.keyboard.press("Enter");
	await box("To").fill("3");
	await page.keyboard.press("Enter");
	await expect(jumps).toHaveCount(0);
	await box("Total length").fill("10");
	await page.keyboard.press("Enter");
	await expect(box("Total length")).toHaveValue("9");
	await expect(dialog.getByText("3 loops of 3 s, the nearest to 10 s")).toBeVisible();
	await box("Loops").fill("2");
	await page.keyboard.press("Enter");
	await expect(dialog.getByText("2 loops of 3 s", { exact: true })).toBeVisible();
});

test("the export dialog guesses at no size, and the real one is said once the file is made", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) => {
		s.openDoc({ ...s.doc, width: 1920, height: 1080 });
		s.setDialog("export");
	});
	const dialog = page.getByRole("dialog", { name: "Export" });
	for (const name of ["GIF", "Animated SVG", "Video"]) {
		await dialog.getByRole("tab", { name }).click();
		await expect(dialog.getByText(/fps, 3 s/)).toBeVisible();
		await expect(dialog.getByText(/about|large/i)).toHaveCount(0);
	}
	const download = page.waitForEvent("download");
	await dialog.getByRole("tab", { name: "PNG" }).click();
	await dialog.getByRole("button", { name: "Export PNG" }).click();
	await download;
	await expect(page.getByText(/^[\d.]+ (kB|MB)$/)).toBeVisible();
});

test("a part played back and forth comes home the way it went, in every format", async ({
	page,
}) => {
	await openEditor(page);
	// Red to blue in its first second, and it stays blue: played as it is, it never comes home.
	await makeLoop(page, false);
	const range = { start: 0, end: 1, playback: "backAndForth" as const };
	const gif = await gifOf(page, { range });
	// Out and home: each end shows once, and the rest twice, in the other order.
	expect(gif.frames).toHaveLength(20);
	expect(gif.seconds).toBe(2);
	expect(gif.frames.slice(11)).toEqual(gif.frames.slice(1, 10).reverse());
	expect(gif.frames[10]).not.toBe(gif.frames[0]);
	const others = await page.evaluate(async (range) => {
		const { exportDoc, sheetLayoutOf, spanOf } = await import("/src/render/exports.ts" as string);
		const { doc } = globalThis.__editorStore.getState();
		const options = { scale: 1, time: 0, framesPerSecond: 10, range };
		const svg: Blob = await exportDoc(doc, { ...options, format: "animatedSvg" });
		const video = document.createElement("video");
		video.src = URL.createObjectURL(
			await exportDoc(doc, { ...options, format: "video", framesPerSecond: 30, loops: 3 }),
		);
		await new Promise((resolve) => video.addEventListener("loadedmetadata", resolve));
		const text = await svg.text();
		return {
			svgFrames: text.split('class="f"').length - 1,
			svgSeconds: /animation:f ([\d.]+)s/.exec(text)?.[1],
			videoSeconds: video.duration,
			perSecond: doc.animation.framesPerSecond,
			sheetFrames: sheetLayoutOf(doc, spanOf(doc, range)).count,
		};
	}, range);
	expect(others.svgFrames).toBe(20);
	expect(others.svgSeconds).toBe("2");
	expect(others.videoSeconds).toBeCloseTo(6, 1);
	expect(others.sheetFrames).toBe(2 * others.perSecond);
});

test("a large GIF shows the color of a flash too short to be among the frames it keeps", async ({
	page,
}) => {
	await openEditor(page);
	await makeLoop(page);
	const { frames, shares, drawn } = await page.evaluate(async () => {
		const { exportDoc } = await import("/src/render/exports.ts" as string);
		const { framesToHold } = await import("/src/render/gifFrames.ts" as string);
		const { doc: open } = globalThis.__editorStore.getState();
		const [width, height] = [1920, 1080];
		// Which of the 40 frames are kept at full size: the flash is in one that isn't.
		const kept: Set<number> = framesToHold(40, width * height * 4);
		const flashAt = [...Array(40).keys()].find((frame) => frame > 10 && !kept.has(frame)) ?? -1;
		const color = (id: string, time: number, value: string) => ({ id, time, value, ease: "hold" });
		const doc = {
			...open,
			width,
			height,
			animation: {
				...open.animation,
				tracks: [
					{
						...open.animation.tracks[0],
						keys: [
							color("a", 0, "#102030"),
							color("b", (flashAt - 0.5) / 20, "#ff2a00"),
							color("c", (flashAt + 0.5) / 20, "#102030"),
						],
					},
				],
			},
		};
		const shares: number[] = [];
		const blob: Blob = await exportDoc(doc, {
			format: "gif",
			scale: 1,
			time: 0,
			framesPerSecond: 20,
			onProgress: (share: number) => shares.push(share),
		});
		const decoder = new ImageDecoder({ data: await blob.arrayBuffer(), type: "image/gif" });
		await decoder.tracks.ready;
		const ctx = new OffscreenCanvas(1, 1).getContext("2d") as OffscreenCanvasRenderingContext2D;
		const frames: number[][] = [];
		for (const frameIndex of [flashAt - 1, flashAt, flashAt + 1]) {
			const { image } = await decoder.decode({ frameIndex });
			ctx.drawImage(image, 0, 0);
			frames.push([...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3));
			image.close();
		}
		return { frames, shares, drawn: kept.size };
	});
	expect(drawn).toBe(16);
	const near = (color: number[], wanted: number[]) =>
		Math.max(...color.map((part, i) => Math.abs(part - wanted[i])));
	expect(near(frames[0], [16, 32, 48])).toBeLessThan(9);
	expect(near(frames[1], [255, 42, 0])).toBeLessThan(9);
	expect(near(frames[2], [16, 32, 48])).toBeLessThan(9);
	// The bar only goes forward, and ends full.
	expect(shares).toEqual([...shares].sort((a, b) => a - b));
	expect(shares.at(-1)).toBe(1);
});

test("a GIF played back and forth draws no frame of the way home, and Cancel stops one early", async ({
	page,
}) => {
	await openEditor(page);
	await makeLoop(page);
	const { sizes, stoppedAfter } = await page.evaluate(async () => {
		const { exportDoc } = await import("/src/render/exports.ts" as string);
		const { doc } = globalThis.__editorStore.getState();
		const options = { format: "gif", scale: 1, time: 0, framesPerSecond: 10 };
		const read = CanvasRenderingContext2D.prototype.getImageData;
		const sizes: number[] = [];
		for (const playback of ["loop", "backAndForth"]) {
			let drawn = 0;
			CanvasRenderingContext2D.prototype.getImageData = function (...args) {
				drawn++;
				return read.apply(this, args);
			};
			await exportDoc(doc, { ...options, range: { start: 0, end: 1, playback }, loops: 3 });
			sizes.push(drawn);
		}
		CanvasRenderingContext2D.prototype.getImageData = read;
		const stop = new AbortController();
		let steps = 0;
		const stoppedAfter: number = await exportDoc(doc, {
			...options,
			signal: stop.signal,
			onProgress: () => {
				steps++;
				if (steps === 3) {
					stop.abort();
				}
			},
		}).then(
			() => -1,
			() => steps,
		);
		return { sizes, stoppedAfter };
	});
	// Ten frames of a second, and back and forth the eleventh too, where it turns.
	expect(sizes).toEqual([10, 11]);
	expect(stoppedAfter).toBe(3);
});

test("a part that jumps is closed from its warning, by going back and forth or by the whole loop", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) => s.setDialog("export"));
	const dialog = page.getByRole("dialog", { name: "Export" });
	await dialog.getByRole("tab", { name: "GIF" }).click();
	const jumps = dialog.getByText(/it jumps each time it repeats/);
	const to = dialog.getByRole("textbox", { name: "To", exact: true });
	const playback = (name: string) =>
		dialog.getByRole("group", { name: "Playback" }).getByRole("button", { name, exact: true });
	await to.fill("1.3");
	await page.keyboard.press("Enter");
	await expect(jumps).toBeVisible();
	await dialog.getByRole("button", { name: "Play back and forth" }).click();
	await expect(jumps).toHaveCount(0);
	await expect(playback("Back and forth")).toHaveAttribute("aria-pressed", "true");
	await expect(to).toHaveValue("1.3");
	await expect(dialog.getByText("66 frames at 25 fps, 2.6 s, repeats forever")).toBeVisible();
	await playback("Loop").click();
	await expect(jumps).toBeVisible();
	// By the keyboard too, which goes on from the setting the button changed.
	await dialog.getByRole("button", { name: "Play once" }).focus();
	await page.keyboard.press("Enter");
	await expect(jumps).toHaveCount(0);
	await expect(playback("Once")).toBeFocused();
	await expect(playback("Once")).toHaveAttribute("aria-pressed", "true");
	await expect(dialog.getByText("34 frames at 25 fps, 1.3 s, plays once")).toBeVisible();
	await expect(dialog.getByRole("textbox", { name: "Loops" })).toBeDisabled();
	await playback("Loop").click();
	await dialog.getByRole("button", { name: "Use whole loop" }).click();
	await expect(jumps).toHaveCount(0);
	await expect(to).toHaveValue("3");
	await expect(playback("Loop")).toHaveAttribute("aria-pressed", "true");
	// The button that was pressed is gone, and the keyboard still works.
	await page.keyboard.press("Escape");
	await expect(dialog).toHaveCount(0);
});

test("an animation that doesn't end where it starts plays once, and stops on its very end", async ({
	page,
}) => {
	await openEditor(page);
	await makeLoop(page, false);
	const gif = await gifOf(page, { range: { start: 0, end: 1, playback: "once" }, loops: 3 });
	// One more frame than a loop has: the last is the end itself, pure blue.
	expect(gif.frames).toHaveLength(11);
	expect(gif.repeats).toBe(false);
	const [red, , blue] = gif.frames[10].split(",").map(Number);
	expect(red).toBeLessThan(10);
	expect(blue).toBeGreaterThan(245);

	// The dialog sees that by itself, and says so in place of a warning.
	await act(page, (s) => s.setDialog("export"));
	const dialog = page.getByRole("dialog", { name: "Export" });
	const said = dialog.getByText(/so it's set to play once/);
	const jumps = dialog.getByText(/it jumps each time it repeats/);
	await dialog.getByRole("tab", { name: "PNG" }).click();
	await expect(dialog.getByRole("group", { name: "Playback" })).toHaveCount(0);
	await dialog.getByRole("tab", { name: "Animated SVG" }).click();
	await expect(said).toBeVisible();
	await expect(jumps).toHaveCount(0);
	await dialog.getByRole("combobox", { name: "Frame rate" }).click();
	await page.getByRole("option", { name: "15 fps" }).click();
	await expect(dialog.getByText("31 frames at 15 fps, 2 s, plays once")).toBeVisible();
	const download = page.waitForEvent("download");
	await dialog.getByRole("button", { name: "Export animated SVG" }).click();
	const svg = await readFile(await (await download).path(), "utf8");
	// Which frames show at a moment, by the browser's own clock for the file's animations.
	const shown = await page.evaluate((text) => {
		const holder = document.createElement("div");
		holder.innerHTML = text;
		document.body.append(holder);
		const frames = [...holder.querySelectorAll<SVGGElement>(".f")];
		const at = (seconds: number) => {
			for (const animation of holder.getAnimations({ subtree: true })) {
				animation.pause();
				animation.currentTime = seconds * 1000;
			}
			return frames.flatMap((frame, i) =>
				getComputedStyle(frame).visibility === "visible" ? [i] : [],
			);
		};
		const result = [0.01, 1.01, 1.97, 2.01, 9].map(at);
		holder.remove();
		return result;
	}, svg);
	expect(shown).toEqual([[0], [15], [29], [30], [30]]);

	// Asked to loop, it's warned about as any other.
	await act(page, (s) => s.setDialog("export"));
	await dialog.getByRole("tab", { name: "GIF" }).click();
	await dialog.getByRole("button", { name: "Loop", exact: true }).click();
	await expect(jumps).toBeVisible();
	await expect(said).toHaveCount(0);
	await expect(dialog.getByRole("button", { name: "Use whole loop" })).toHaveCount(0);
});

test("a part that loops is set to loop, and a sprite sheet says what it holds", async ({
	page,
}) => {
	await openEditor(page);
	await makeLoop(page, false);
	// Red, blue, red, blue: the whole ends blue, its first two thirds end as they start.
	await act(page, (s) =>
		s.commit((doc) => {
			doc.animation.duration = 3;
			doc.animation.tracks[0].keys = ["#ff0000", "#0000ff", "#ff0000", "#0000ff"].map(
				(value, time) => ({ id: `k${time}`, time, value, ease: "linear" }),
			) as never;
		}),
	);
	await act(page, (s) => s.setDialog("export"));
	const dialog = page.getByRole("dialog", { name: "Export" });
	const pressed = dialog
		.getByRole("group", { name: "Playback" })
		.getByRole("button", { pressed: true });
	await dialog.getByRole("tab", { name: "Sprite sheet" }).click();
	await expect(pressed).toHaveText("Once");
	await expect(dialog.getByRole("status")).toHaveText(
		"The animation doesn't end where it starts, so the sheet includes its last frame.",
	);
	await expect(dialog.getByText(/^31 frames .* ends on the last$/)).toBeVisible();
	await dialog.getByRole("tab", { name: "GIF" }).click();
	const to = dialog.getByRole("textbox", { name: "To", exact: true });
	await to.fill("2");
	await to.press("Enter");
	await expect(pressed).toHaveText("Loop");
	await expect(dialog.getByRole("status")).toHaveText("");
	await to.fill("2.5");
	await to.press("Enter");
	await expect(pressed).toHaveText("Once");
});

test("each way to play says what it does in the format picked, and a greyed number has no drag cursor", async ({
	page,
}) => {
	await openEditor(page);
	await makeLoop(page);
	await act(page, (s) => s.setDialog("export"));
	const dialog = page.getByRole("dialog", { name: "Export" });
	const once = dialog.getByRole("button", { name: "Once", exact: true });
	const loops = dialog.getByRole("textbox", { name: "Loops" });
	await dialog.getByRole("tab", { name: "GIF" }).click();
	await expect(loops).toHaveCSS("cursor", "ew-resize");
	await dialog.getByRole("button", { name: "Loop", exact: true }).hover();
	await expect(page.getByText(/^Starts over at the end.*even when Loops is 1\.$/)).toBeVisible();
	await once.click();
	await expect(loops).toBeDisabled();
	await expect(loops).toHaveCSS("cursor", "default");
	await expect(dialog.getByText("Loops", { exact: true })).toHaveCSS("cursor", "default");
	await dialog.getByRole("tab", { name: "Video" }).click();
	await once.hover();
	await expect(page.getByText(/Nearly the same as Loop with 1 loop\.$/)).toBeVisible();
});

test("the export dialog opens on the format last used, for a still drawing and a moving one apart", async ({
	page,
}) => {
	await openEditor(page);
	const dialog = page.getByRole("dialog", { name: "Export" });
	const open = () => act(page, (s) => s.setDialog("export"));
	const tab = (name: string) => dialog.getByRole("tab", { name, exact: true });
	// The first starter moves, so it opens on a format that does.
	await open();
	await expect(tab("GIF")).toHaveAttribute("aria-selected", "true");
	// Looked at and not used, a format isn't kept.
	await tab("Sprite sheet").click();
	await page.keyboard.press("Escape");
	await open();
	await expect(tab("GIF")).toHaveAttribute("aria-selected", "true");
	await tab("SVG").click();
	await Promise.all([
		page.waitForEvent("download"),
		dialog.getByRole("button", { name: "Export SVG" }).click(),
	]);
	await expect(dialog).toHaveCount(0);
	await open();
	await expect(tab("SVG")).toHaveAttribute("aria-selected", "true");
	await page.keyboard.press("Escape");
	// One with nothing that moves has its own.
	await act(page, (s) =>
		s.openDoc({
			...s.doc,
			shapes: s.doc.shapes.slice(0, 1).map((shape) => ({ ...shape, effects: [], follow: null })),
			groups: [],
			animation: { ...s.doc.animation, tracks: [] },
		}),
	);
	await open();
	await expect(tab("PNG")).toHaveAttribute("aria-selected", "true");
});
