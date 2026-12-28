import { act, expect, openEditor, openMore, read, test } from "./editor";

test("Share this document makes a public link that opens the document, and Stop sharing ends it", async ({
	page,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await openEditor(page);
	const name = await read(page, (s) => s.doc.name);
	const shapes = await read(page, (s) => s.doc.shapes.length);
	await page.getByRole("menuitem", { name: "File" }).click();
	await page.getByRole("menuitem", { name: "Share this document…" }).click();
	const dialog = page.getByRole("dialog");
	await expect(dialog.getByText("anyone with the link")).toBeVisible();
	await dialog.getByRole("button", { name: "Create link", exact: true }).click();
	const link = dialog.locator("[data-shared-link]");
	await expect(link).toBeVisible();
	const url = (await link.textContent()) ?? "";
	await dialog.getByRole("button", { name: "Copy link", exact: true }).click();
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);

	// Someone else opens it: the editor starts on that document, under an id of its own.
	const other = await context.newPage();
	await other.goto(new URL(url).pathname);
	await expect(other.getByRole("button", { name: "Edit a copy" })).toBeVisible({ timeout: 20_000 });
	expect(new URL(other.url()).pathname).toBe(new URL(url).pathname);
	await expect
		.poll(() =>
			other.evaluate(
				() =>
					(
						globalThis as unknown as {
							__editorStore?: { getState: () => { doc: { name: string; shapes: unknown[] } } };
						}
					).__editorStore?.getState().doc.name,
			),
		)
		.toBe(name);
	expect(
		await other.evaluate(
			() =>
				(
					globalThis as unknown as {
						__editorStore: { getState: () => { doc: { shapes: unknown[] } } };
					}
				).__editorStore.getState().doc.shapes.length,
		),
	).toBe(shapes);

	// It opens to be looked at, saying whose it is.
	// Edit a copy makes it one's own.
	// It's the first starter, which moves, so it has a scrub bar.
	await expect(other.getByText("made by someone else")).toBeVisible();
	await expect(other.getByRole("slider", { name: "Time" })).toBeVisible();
	await other.getByRole("button", { name: "Edit a copy" }).click();
	await expect(other.getByRole("button", { name: "Edit a copy" })).toBeHidden();
	await expect.poll(() => new URL(other.url()).pathname).toBe("/editor");
	expect(await other.evaluate(() => localStorage.getItem("linjal:open"))).not.toBeNull();

	await dialog.getByRole("button", { name: "Close" }).last().click();
	await page.getByRole("menuitem", { name: "File" }).click();
	await page.getByRole("menuitem", { name: "Share this document…" }).click();
	await expect(dialog.getByText("This document's links")).toBeVisible();
	await dialog.getByRole("button", { name: /^Stop sharing/ }).click();
	await expect(dialog.getByText("This document's links")).toBeHidden();
	const gone = await context.newPage();
	await gone.goto(new URL(url).pathname);
	await expect(gone.getByText("This link doesn't open")).toBeVisible({ timeout: 20_000 });
	await gone.getByRole("button", { name: "Go to the editor" }).click();
	await expect.poll(() => new URL(gone.url()).pathname).toBe("/editor");
	await expect(gone.locator("canvas, [data-home]").first()).toBeVisible();
});

test("a template's link opens it to be looked at: still until it's played, nothing kept, Close goes back", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.name = "Mine";
		}),
	);
	await expect.poll(() => page.evaluate(() => localStorage.getItem("linjal:open"))).not.toBeNull();
	const mine = await read(page, (s) => s.doc.id);
	await openEditor(page, "/template/spectrum", true);
	await expect(page.getByRole("button", { name: "Edit a copy" })).toBeVisible();
	await expect(page.getByText("A template that comes with")).toBeVisible();
	// No menus, tools or panels; the artwork is still until it's played.
	await expect(page.getByRole("menuitem", { name: "File" })).toBeHidden();
	expect(await read(page, (s) => s.isPlaying)).toBe(false);
	await page.getByRole("button", { name: "Play", exact: true }).click();
	await expect.poll(() => read(page, (s) => s.isPlaying)).toBe(true);
	// A drag moves the view and doesn't stop it, and nothing changes in the document.
	const before = await read(page, (s) => ({ view: s.view }));
	const box = await page.locator("canvas").first().boundingBox();
	const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
	const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 80, y + 30, { steps: 4 });
	await page.mouse.up();
	expect(await read(page, (s) => s.view.x)).toBeCloseTo(before.view.x + 80, 0);
	expect(await read(page, (s) => s.isPlaying)).toBe(true);
	expect(await read(page, (s) => s.past.length)).toBe(0);
	await page.getByRole("button", { name: "Fit", exact: true }).click();
	expect(await read(page, (s) => s.view.x)).toBeCloseTo(before.view.x, 0);
	await page.keyboard.press("Space");
	expect(await read(page, (s) => s.isPlaying)).toBe(false);
	await page.getByRole("slider", { name: "Time" }).focus();
	await page.keyboard.press("Home");
	expect(await read(page, (s) => s.time)).toBe(0);
	const frame = () => read(page, (s) => s.time * s.doc.animation.framesPerSecond);
	await page.keyboard.press("ArrowRight");
	await page.keyboard.press("ArrowRight");
	await expect.poll(frame).toBeCloseTo(2, 5);
	await page.keyboard.press("Shift+ArrowRight");
	await expect.poll(frame).toBeCloseTo(12, 5);
	await page.keyboard.press("ArrowLeft");
	await expect.poll(frame).toBeCloseTo(11, 5);
	await page.keyboard.press("End");
	expect(await read(page, (s) => s.time)).toBeGreaterThan(1);
	// Close: back to what was open, and the template was never kept.
	expect(new URL(page.url()).pathname).toBe("/template/spectrum");
	// A reload keeps it: the address is the link.
	await page.reload();
	await expect(page.getByRole("button", { name: "Edit a copy" })).toBeVisible();
	await page.getByRole("button", { name: "Close", exact: true }).click();
	await expect.poll(() => read(page, (s) => s.doc.id)).toBe(mine);
	await expect.poll(() => new URL(page.url()).pathname).toBe("/editor");
	expect(await read(page, (s) => s.viewing)).toBeNull();
	await expect(page.getByRole("menuitem", { name: "File" })).toBeVisible();

	// Again: a double click on the artwork does nothing; Edit a copy opens it in the editor, kept.
	await openEditor(page, "/template/spectrum", true);
	await expect(page.getByRole("button", { name: "Edit a copy" })).toBeVisible();
	await page.mouse.dblclick(x, y);
	expect(await read(page, (s) => s.viewing)).not.toBeNull();
	await page.getByRole("button", { name: "Edit a copy" }).click();
	await expect(page.getByRole("menuitem", { name: "File" })).toBeVisible();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem("linjal:open")))
		.toBe(await read(page, (s) => s.doc.id));
	expect(await read(page, (s) => s.doc.name)).toBe("Spectrum");
});

test("a still drawing's preview has no play button or scrub bar", async ({ page }) => {
	await openEditor(page);
	// A document with nothing that moves, shared and opened by its link.
	const link = await page.evaluate(async () => {
		const { doc } = globalThis.__editorStore.getState();
		const still = {
			...doc,
			shapes: doc.shapes.map((shape) => ({ ...shape, effects: [], follow: null })),
			groups: doc.groups.map((group) => ({ ...group, effects: [], follow: null })),
			animation: { ...doc.animation, tracks: [] },
		};
		const response = await fetch("/api/user-docs?expiresIn=3600", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(still),
		});

		return ((await response.json()) as { url: string }).url;
	});
	await page.goto(new URL(link).pathname);
	await expect(page.getByRole("button", { name: "Edit a copy" })).toBeVisible({ timeout: 20_000 });
	await expect(page.getByRole("button", { name: "Fit", exact: true })).toBeVisible();
	await expect(page.getByRole("slider", { name: "Time" })).toBeHidden();
	await expect(page.getByRole("button", { name: /^(Play|Pause)$/ })).toBeHidden();
	expect(await read(page, (s) => s.isPlaying)).toBe(false);
});

test("a pattern's short link opens it to look at, listed in the share dialog and stopped there", async ({
	page,
	context,
	browser,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await page.goto("/patterns/editor");
	const keptLink = () =>
		page.evaluate(
			() => Object.entries(localStorage).find(([key]) => key.endsWith(":patternPage"))?.[1] ?? "",
		);
	await expect.poll(keptLink).not.toBe("");
	const before = await keptLink();
	// Copy link's arrow offers the short link, made in the dialog, permanent unless another is picked.
	await openMore(page);
	await page.getByRole("menuitem", { name: /Share this pattern/ }).click();
	await expect(page.getByRole("combobox", { name: "Keep it", exact: true })).toHaveText(
		/Permanent/,
	);
	await page.getByRole("button", { name: "Create link", exact: true }).click();
	const url = await page.locator("[data-shared-link]").textContent();
	expect(url).toMatch(/\/p\/[A-Za-z0-9_-]{12}$/);
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
	await expect(page.getByText("it never expires.", { exact: false })).toBeVisible();
	// Another browser opens it to look at, keeping nothing, then edits a copy of it.
	const other = await browser.newContext();
	const visitor = await other.newPage();
	const visitorsLink = () =>
		visitor.evaluate(
			() => Object.entries(localStorage).find(([key]) => key.endsWith(":patternPage"))?.[1] ?? "",
		);
	await visitor.goto(new URL(url ?? "").pathname);
	await expect(visitor.getByRole("button", { name: "Open in generator" })).toBeVisible({
		timeout: 20_000,
	});
	await expect(visitor.getByText(/Shared by link/)).toBeVisible();
	await expect(visitor.getByRole("button", { name: "Randomize" })).toHaveCount(0);
	expect(await visitorsLink()).toBe("");
	await visitor.getByRole("button", { name: "Open in generator" }).click();
	await expect(visitor).toHaveURL(/\/patterns\/generator$/);
	await expect.poll(visitorsLink).toBe(before);
	await expect(visitor.getByRole("button", { name: "Back to link" })).toBeDisabled();
	await other.close();
	await page.getByRole("button", { name: "Close" }).last().click();
	const openDialog = async () => {
		await openMore(page);
		await page.getByRole("menuitem", { name: /Share this pattern/ }).click();
	};
	await openDialog();
	await expect(page.getByText("This pattern's links")).toBeVisible();
	await page.getByRole("button", { name: "Close" }).last().click();
	await page.getByRole("button", { name: "Randomize", exact: true }).click();
	await openDialog();
	await expect(page.getByText("This pattern's links")).toBeHidden();
	await page.getByRole("button", { name: /Other pattern links \(1\)/ }).click();
	await page.getByRole("button", { name: /^Stop sharing/ }).click();
	await expect(page.getByRole("button", { name: /Other pattern links/ })).toHaveCount(0);
});
