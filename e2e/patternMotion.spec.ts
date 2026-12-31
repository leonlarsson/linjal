import {
	act,
	expect,
	openEditor,
	pickExample,
	read,
	showsAllPatternSettings,
	test,
	unfold,
} from "./editor";

test("a pattern moves on the patterns page: a preset plays, greyed where it can't, kept in its link and exported", async ({
	page,
	context,
}) => {
	test.setTimeout(90_000);
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	const picture = {
		v: 2,
		pattern: { kind: "contours", variant: "bands", hasLines: true, lineStyle: "dashed", seed: 5 },
		width: 480,
		height: 300,
	};
	const hash = Buffer.from(JSON.stringify(picture)).toString("base64url");
	await page.goto(`/patterns/editor#${hash}`);
	const motion = page.getByRole("button", { name: /^Motion/ });
	await motion.click();
	await expect(motion).toHaveText("MotionStill");
	await expect(page.getByRole("button", { name: "Still", exact: true })).toHaveCount(0);
	await motion.click();
	// Still until a motion is picked: no play bar, and the moving exports greyed.
	await expect(page.getByRole("button", { name: "Still", exact: true })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await expect(page.getByRole("slider", { name: "Time" })).toHaveCount(0);
	// Contours has no angle, so Turn says why instead.
	const turn = page.getByRole("button", { name: "Turn" });
	await expect(turn).toHaveAttribute("aria-disabled", "true");
	await turn.hover();
	await expect(page.getByText("This kind has no angle.")).toBeVisible();
	await page.getByRole("button", { name: "March" }).click();
	await expect(page.getByRole("button", { name: "March" })).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
	await page.getByRole("button", { name: "Copy link" }).click();
	const link = await page.evaluate(() => navigator.clipboard.readText());
	const held = JSON.parse(Buffer.from(link.split("#")[1], "base64url").toString());
	expect(held.motion.tracks[0].property).toBe("lineDashOffset");
	// A reload keeps it moving; under Animate, the dash offset shows its keyframes.
	await showsAllPatternSettings(page, "animate");
	await page.reload();
	await expect(page.getByRole("button", { name: "March" })).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByRole("button", { name: /dash offset keyframe/ })).toBeVisible();
	await page.getByText("All", { exact: true }).last().click();
	await expect(page.getByRole("button", { name: /dash offset keyframe/ })).toHaveCount(0);
	await page.getByText("Animate", { exact: true }).last().click();
	await page.getByRole("button", { name: "Cycle colors" }).click();
	await expect(page.getByRole("button", { name: "March" })).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByRole("button", { name: "Cycle colors" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await expect(page.getByRole("slider", { name: "March speed" })).toBeVisible();
	await expect(page.getByRole("slider", { name: "Cycle colors speed" })).toBeVisible();
	await page.getByRole("button", { name: "Cycle colors" }).click();
	await expect(page.getByRole("slider", { name: "Cycle colors speed" })).toHaveCount(0);
	await expect(page.getByRole("button", { name: "March" })).toHaveAttribute("aria-pressed", "true");
	await page.getByRole("button", { name: "Export", exact: true }).click();
	await page.getByRole("menuitem", { name: /^Export animation/ }).click();
	const download = page.waitForEvent("download", { timeout: 60_000 });
	await page.getByRole("button", { name: "Export GIF" }).click();
	expect((await download).suggestedFilename()).toMatch(/\.gif$/);
	// Still, it's greyed, saying why.
	await page.getByRole("button", { name: "Still", exact: true }).click();
	await page.getByRole("button", { name: "Export", exact: true }).click();
	await expect(page.getByRole("menuitem", { name: /^Export animation/ })).toHaveAttribute(
		"aria-disabled",
		"true",
	);
	const support = page.getByRole("menuitem", { name: /^Support Linjal/ });
	await expect(support).toHaveAttribute("href", /buymeacoffee\.com/);
	await expect(support).toHaveAttribute("target", "_blank");
});

test("a moving example is put in hand with one click on the patterns page, to change from there", async ({
	page,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	const picture = { v: 2, pattern: { kind: "rings", seed: 5 }, width: 480, height: 300 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await unfold(page, /^Motion/);
	// One click: the example's pattern and motion, still until it's played, and its link carries both.
	await pickExample(page, "Prism");
	const examples = page.getByRole("group", { name: "Examples" });
	const prism = examples.getByRole("button", { name: "Prism" });
	await expect(prism).toHaveAttribute("aria-pressed", "true");
	await page.getByRole("button", { name: "Play", exact: true }).click();
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
	// Its angle turns as it plays, and every kind's picture still gets drawn.
	await expect
		.poll(() =>
			page
				.getByRole("group", { name: "Pattern" })
				.locator("canvas")
				.evaluateAll((all) => all.filter((one) => (one as HTMLCanvasElement).width === 300).length),
		)
		.toBe(0);
	await page.getByRole("button", { name: "Copy link" }).click();
	const link = await page.evaluate(() => navigator.clipboard.readText());
	const held = JSON.parse(Buffer.from(link.split("#")[1], "base64url").toString());
	expect(held.pattern.kind).toBe("cubes");
	expect(held.motion.tracks.map((track: { property: string }) => track.property)).toEqual([
		"angle",
	]);
	// Turn is what moves it, and a click turns that off and on again.
	const turn = page.getByRole("button", { name: "Turn", exact: true });
	await expect(turn).toHaveAttribute("aria-pressed", "true");
	await expect(turn).not.toHaveAttribute("aria-disabled", "true");
	await turn.click();
	await expect(turn).toHaveAttribute("aria-pressed", "false");
	await turn.click();
	await expect(turn).toHaveAttribute("aria-pressed", "true");
	// Changed, it's the pattern's own: still moving, no longer the example as it came.
	await page.getByRole("button", { name: "Shuffle" }).click();
	await expect(prism).toHaveAttribute("aria-pressed", "false");
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
	// While one plays, another example is still too, until it's played.
	await pickExample(page, "Circuit");
	await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
	await pickExample(page, "Ember");
	await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
	await page.getByRole("button", { name: /^Motion/ }).click();
	await expect(page.getByRole("button", { name: /^Motion/ })).toHaveText("MotionDrift");
	await page.reload();
	await expect(examples).toBeVisible();
	await expect(page.getByRole("group", { name: "Motion" })).toHaveCount(0);
});

test("what plays behind the export dialog waits while it's open, then plays on", async ({
	page,
}) => {
	const picture = {
		v: 3,
		pattern: { kind: "rings", seed: 5 },
		motion: {
			duration: 20,
			tracks: [
				{
					property: "colorOffset",
					keys: [
						{ id: "a", time: 0, value: 0, ease: "linear" },
						{ id: "b", time: 20, value: 1, ease: "linear" },
					],
				},
			],
		},
		width: 480,
		height: 300,
	};
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	// A link someone sent is still until it's played.
	await page.getByRole("button", { name: "Play", exact: true }).click();
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
	const clock = page.getByText(/^[\d.]+ \/ 20\.0 s$/);
	const running = await clock.textContent();
	await expect(clock).not.toHaveText(running ?? "");
	await page.getByRole("button", { name: "Export" }).click();
	await page.getByRole("menuitem", { name: /animation/ }).click();
	await expect(page.getByRole("dialog")).toBeVisible();
	const held = await clock.textContent();
	await page.waitForTimeout(500);
	await expect(clock).toHaveText(held ?? "");
	await page.keyboard.press("Escape");
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
	await expect(clock).not.toHaveText(held ?? "");

	await openEditor(page, "/template/neon-street");
	await act(page, (s) => s.setPlaying(true));
	await act(page, (s) => s.setDialog("export"));
	await expect.poll(() => read(page, (s) => s.isPlaying)).toBe(false);
	await page.keyboard.press("Escape");
	await expect.poll(() => read(page, (s) => s.isPlaying)).toBe(true);
});

test("what plays waits while a setting is dragged, plays on after, and never stops for one click", async ({
	page,
}) => {
	const keys = [0, 1].map((value) => ({ id: `${value}`, time: value * 20, value, ease: "linear" }));
	const picture = {
		v: 3,
		pattern: { kind: "rings", seed: 5 },
		motion: { duration: 20, tracks: [{ property: "colorOffset", keys }] },
		width: 480,
		height: 300,
	};
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await page.getByRole("button", { name: "Play", exact: true }).click();
	const clock = page.getByText(/^[\d.]+ \/ 20\.0 s$/);
	await expect(clock).not.toHaveText("0.0 / 20.0 s");
	await page.getByRole("slider", { name: "Irregular" }).focus();
	/** The times seen while so many steps are taken, 40 ms apart, and in the second after. */
	const timesOver = (steps: number) =>
		clock.evaluate(async (shown, steps) => {
			const wait = (time: number) => new Promise((done) => setTimeout(done, time));
			const during = new Set<string | null>();

			for (let step = 0; step < steps; step++) {
				document.activeElement?.dispatchEvent(
					new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
				);
				await wait(40);

				if (step > 2) {
					during.add(shown.textContent);
				}
			}

			const after = new Set<string | null>();

			for (let look = 0; look < 20; look++) {
				await wait(50);
				after.add(shown.textContent);
			}

			return { during: during.size, after: after.size };
		}, steps);
	const dragged = await timesOver(20);
	expect(dragged.during).toBe(1);
	expect(dragged.after).toBeGreaterThan(3);
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
	expect((await timesOver(1)).after).toBeGreaterThan(7);
});

test("a still pattern is made to move by hand: a first keyframe stays, and a change later adds another", async ({
	page,
}) => {
	test.setTimeout(90_000);
	await showsAllPatternSettings(page, "animate");
	const hash = Buffer.from(
		JSON.stringify({ v: 4, pattern: { kind: "triangles", size: 60 }, width: 480, height: 300 }),
	).toString("base64url");
	await page.goto(`/patterns/editor#${hash}`);
	const size = page.getByRole("slider", { name: "Size", exact: true });
	const time = page.getByRole("slider", { name: "Time" });
	const add = page.getByRole("button", { name: "Add size keyframe" });
	const remove = page.getByRole("button", { name: "Remove size keyframe" });
	const start = page.getByRole("button", { name: "Animate size", exact: true });
	await start.click({ timeout: 30_000 });
	// It's kept, and the time slider is there to go somewhere else in the loop.
	await expect(remove).toBeVisible();
	await expect(time).toBeVisible();
	// One moves nothing, so it waits at the start instead of playing.
	await expect(page.getByRole("button", { name: "Pause" })).toHaveCount(0);
	await time.press("End");
	await expect(add).toBeVisible();
	const before = await size.inputValue();
	await size.press("ArrowRight");
	await expect(remove).toBeVisible();
	await time.press("Home");
	await expect(size).toHaveValue(before);
	// One taken away leaves one, which moves nothing: the size holds still again.
	await remove.click();
	await expect(time).toHaveCount(0);
	await expect(start).toBeVisible();
});

test("Randomize drops a moving pattern's own keyframes and keeps its presets", async ({ page }) => {
	const picture = { v: 2, pattern: { kind: "rings", seed: 5 }, width: 480, height: 300 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	const motion = page.getByRole("button", { name: /^Motion/ });
	await unfold(page, /^Motion/);
	await pickExample(page, "Vortex");
	await motion.click();
	await expect(motion).toHaveText("MotionCycle colors, Keyframes");
	await motion.click();
	await page.getByRole("button", { name: "Show Animate" }).click();
	await expect(page.getByRole("slider", { name: "Loop length" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Show Animate" })).toHaveCount(0);
	// Thrown again, the keyframes would pull the new pattern back.
	await page.getByRole("button", { name: "Randomize" }).click();
	await motion.click();
	await expect(motion).toHaveText(/^Motion(Cycle colors|Still)$/);
});

test("a motion's speed goes under once round, by the keys, typed or dragged", async ({ page }) => {
	const picture = { v: 4, pattern: { kind: "contours", seed: 5 }, width: 480, height: 300 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await showsAllPatternSettings(page, "animate");
	await page.reload();
	await page.getByRole("button", { name: "Drift", exact: true }).click();
	const slider = page.getByRole("slider", { name: "Drift speed" });
	const box = page.getByRole("textbox", { name: "Drift speed" });
	// The slider itself is in its thumb, and that in its track.
	const track = slider.locator("xpath=../..");
	await expect(slider).toHaveAttribute("aria-valuetext", "1 ×");
	await slider.focus();
	await page.keyboard.press("ArrowLeft");
	await expect(box).toHaveValue("0.75");
	await page.keyboard.press("End");
	await expect(box).toHaveValue("8");
	await page.keyboard.press("Home");
	await expect(slider).toHaveAttribute("aria-valuetext", "0.25 ×");
	await box.click();
	await page.keyboard.press("ArrowUp");
	await expect(box).toHaveValue("0.5");
	await box.fill("3");
	await page.keyboard.press("Tab");
	await expect(slider).toHaveAttribute("aria-valuetext", "3 ×");
	const place = await track.boundingBox();

	if (!place) {
		throw new Error("no speed slider");
	}

	await page.mouse.click(place.x + 2, place.y + place.height / 2);
	await expect(box).toHaveValue("0.25");
	await expect(page.getByRole("button", { name: "Drift", exact: true })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	// What goes out and back already has none.
	await page.getByRole("button", { name: "Breathe", exact: true }).click();
	const breathe = page.getByRole("slider", { name: "Breathe speed" });
	await breathe.focus();
	await page.keyboard.press("Home");
	await expect(breathe).toHaveAttribute("aria-valuetext", "1 ×");
});
