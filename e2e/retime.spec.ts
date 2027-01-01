import { act, expect, onCanvas, openEditor, read, test } from "./editor";

const lastKeyTime = (page: Parameters<typeof read>[0]) =>
	read(page, (s) =>
		Math.max(...s.doc.animation.tracks.flatMap((track) => track.keys.map((key) => key.time))),
	);

test("changing the loop's length slows the keyframes with it, unless told not to", async ({
	page,
}) => {
	await openEditor(page);
	// Prism: a three second loop whose last keyframe is at 2.8 s.
	expect(await lastKeyTime(page)).toBeCloseTo(2.8, 3);
	const length = page.getByRole("textbox", { name: "Length", exact: true });
	await length.fill("6");
	await length.press("Enter");
	expect(await read(page, (s) => s.doc.animation.duration)).toBe(6);
	expect(await lastKeyTime(page)).toBeCloseTo(5.6, 3);
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.animation.duration)).toBe(3);
	expect(await lastKeyTime(page)).toBeCloseTo(2.8, 3);
	// Switched off, a longer loop is room after the keyframes.
	await page.getByRole("button", { name: "Stretch keyframes with length" }).click();
	await length.fill("6");
	await length.press("Enter");
	expect(await read(page, (s) => s.doc.animation.duration)).toBe(6);
	expect(await lastKeyTime(page)).toBeCloseTo(2.8, 3);
});

test("the export preview keeps playing at another speed", async ({ page }) => {
	await openEditor(page);
	await page.keyboard.press("Space");
	expect(await read(page, (state) => state.isPlaying)).toBe(true);
	await page.getByRole("button", { name: "Export" }).first().click();
	await page.getByRole("tab", { name: "GIF" }).click();
	await page.getByRole("combobox", { name: "Speed" }).click();
	await page.getByRole("option", { name: "0.5×" }).click();
	const picture = () =>
		page.evaluate(() => {
			const canvas = document.querySelector<HTMLCanvasElement>("[role=dialog] canvas");
			const data = canvas?.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height).data;
			let sum = 0;

			for (let i = 0; data && i < data.length; i += 4) {
				sum = (sum + data[i] * (i % 997)) % 1_000_000_007;
			}

			return sum;
		});
	await page.waitForTimeout(600);
	const first = await picture();
	// Well into the loop, not back at its start.
	await expect
		.poll(async () => {
			await page.waitForTimeout(700);

			return picture();
		})
		.not.toBe(first);
	const later = await picture();
	await page.waitForTimeout(900);
	expect(await picture()).not.toBe(later);
});

test("an animated export can hold a part of the loop, at another speed, and the document stays as it is", async ({
	page,
}) => {
	await openEditor(page);
	// Prism: a three second loop.
	await page.getByRole("button", { name: "Export" }).first().click();
	await page.getByRole("tab", { name: "Animated SVG" }).click();
	const from = page.getByRole("textbox", { name: "From" });
	const to = page.getByRole("textbox", { name: "To", exact: true });
	await expect(to).toHaveValue(/3/);
	await from.fill("1");
	await from.press("Enter");
	await to.fill("2.5");
	await to.press("Enter");
	// A second and a half of it.
	await expect(page.getByText("1.5 s, repeats forever")).toBeVisible();
	await page.getByRole("combobox", { name: "Speed" }).click();
	await page.getByRole("option", { name: "0.5×" }).click();
	await expect(page.getByText("3 s, repeats forever")).toBeVisible();
	const download = page.waitForEvent("download");
	await page.getByRole("button", { name: "Export Animated SVG" }).click();
	const file = await (await download).path();
	const svg = (await import("node:fs")).readFileSync(file, "utf8");
	expect(svg).toMatch(/\b3s\b/);
	expect(await read(page, (s) => s.doc.animation.duration)).toBe(3);
	// The start can't pass the end.
	await page.getByRole("button", { name: "Export" }).first().click();
	await page.getByRole("tab", { name: "GIF" }).click();
	await page.getByRole("textbox", { name: "From" }).fill("9");
	await page.getByRole("textbox", { name: "From" }).press("Tab");
	await expect(page.getByText("frames at", { exact: false })).toContainText("0.1 s");
});

test("selected keyframes repeat to the loop's end, and stretch with Alt", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) =>
		s.openDoc({ ...s.doc, shapes: [], animation: { ...s.doc.animation, tracks: [] } }),
	);
	await page.keyboard.press("r");
	const from = await onCanvas(page, [100, 100]);
	const to = await onCanvas(page, [200, 200]);
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(to.x, to.y, { steps: 5 });
	await page.mouse.up();
	await page.keyboard.press("v");
	await page.keyboard.press("k");
	await act(page, (s) => s.setTime(1));
	await page.keyboard.press("k");
	const timesOf = () =>
		read(page, (s) =>
			s.doc.animation.tracks[0].keys.map((key) => Math.round(key.time * 100) / 100),
		);
	expect(await timesOf()).toEqual([0, 1]);
	const animation = page.getByRole("menuitem", { name: "Animation" });
	// Nothing selected: the commands are there, greyed out.
	await animation.click();
	await expect(page.getByRole("menuitem", { name: "Repeat keyframes to loop end" })).toBeDisabled();
	await page.keyboard.press("Escape");

	await act(page, (s) =>
		s.setSelectedKeyIds(s.doc.animation.tracks.flatMap((track) => track.keys.map((key) => key.id))),
	);
	const steps = await read(page, (s) => s.past.length);
	await animation.click();
	await page.getByRole("menuitem", { name: "Repeat keyframes to loop end" }).click();
	// A three second loop: the second of motion, three times over, as one undo step.
	expect(await timesOf()).toEqual([0, 1, 2, 3]);
	expect(await read(page, (s) => s.past.length)).toBe(steps + 1);
	expect(await read(page, (s) => s.selectedKeyIds.length)).toBe(20);

	const marks = page.locator("[data-key-ids]");
	const first = await marks.first().boundingBox();
	const last = await marks.nth(3).boundingBox();

	if (!first || !last) {
		throw new Error("no keyframes in the timeline");
	}

	const y = last.y + last.height / 2;
	const startX = last.x + last.width / 2;
	const middleX = (first.x + first.width / 2 + startX) / 2;
	await page.keyboard.down("Alt");
	await page.mouse.move(startX, y);
	await page.mouse.down();
	await page.mouse.move(middleX, y, { steps: 6 });
	await expect(page.getByText("Keyframe", { exact: true })).toBeVisible();
	await expect(page.getByText("1.50 s")).toBeVisible();
	await page.mouse.up();
	await page.keyboard.up("Alt");
	await expect(page.getByText("Keyframe", { exact: true })).toHaveCount(0);
	expect(await timesOf()).toEqual([0, 0.5, 1, 1.5]);

	// Reverse keeps the times.
	await animation.click();
	await page.getByRole("menuitem", { name: "Reverse keyframes" }).click();
	expect(await timesOf()).toEqual([0, 0.5, 1, 1.5]);
});

test("Speed plays a loop slower with its keyframes as they are, and its file too", async ({
	page,
}) => {
	await openEditor(page);
	await page.getByRole("button", { name: "Speed, 1×" }).click();
	await page.getByRole("menuitemradio", { name: "0.25×" }).click();
	expect(await read(page, (s) => [s.doc.animation.speed, s.doc.animation.duration])).toEqual([
		0.25, 3,
	]);
	expect(await lastKeyTime(page)).toBeCloseTo(2.8, 3);
	const played = await page.evaluate(async () => {
		const state = globalThis.__editorStore.getState;
		state().setTime(0);
		state().setPlaying(true);
		const began = performance.now();
		await new Promise((done) => setTimeout(done, 1500));
		const { time } = state();

		return time / ((performance.now() - began) / 1000);
	});
	expect(played).toBeGreaterThan(0.1);
	expect(played).toBeLessThan(0.3);
	await page.getByRole("button", { name: "Export" }).first().click();
	await page.getByRole("tab", { name: "GIF" }).click();
	await expect(page.getByText(/12 s/).first()).toBeVisible();
	await page.keyboard.press("Escape");
	await page.keyboard.press("Control+z");
	await expect(page.getByRole("button", { name: "Speed, 1×" })).toBeVisible();
});
