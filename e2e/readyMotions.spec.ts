import { act, expect, onCanvas, openEditor, read, test } from "./editor";

const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100">
	<circle cx="50" cy="50" r="40" fill="#ff6b4a"/>
	<rect x="110" y="20" width="40" height="60" fill="#224488"/>
	<rect x="170" y="20" width="40" height="60" fill="#224488"/>
	<rect x="230" y="20" width="40" height="60" fill="#224488"/>
</svg>`;

test("an imported logo is given a ready-made motion, which is then changed", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) => {
		const animation = { ...s.doc.animation, tracks: [] };
		s.openDoc({ ...s.doc, shapes: [], groups: [], animation });
	});
	const chooser = page.waitForEvent("filechooser");
	await page.getByRole("menuitem", { name: "File", exact: true }).click();
	await page.getByRole("menuitem", { name: /^Import/ }).click();
	await (await chooser).setFiles({
		name: "logo.svg",
		mimeType: "image/svg+xml",
		buffer: Buffer.from(LOGO),
	});

	// Offered right after, on the drawing itself.
	await page.getByRole("button", { name: "Add motion…" }).click();
	const dialog = page.getByRole("dialog", { name: "Add motion" });
	const pop = dialog.locator('[data-motion="pop"]');
	await expect(pop.locator("canvas")).toHaveJSProperty("width", 108);
	await pop.click();
	await expect(pop).toHaveAttribute("aria-pressed", "true");
	const steps = await read(page, (s) => s.past.length);
	expect(await read(page, (s) => s.doc.animation.tracks.length)).toBe(0);
	await dialog.getByRole("button", { name: "Add", exact: true }).click();
	expect(await read(page, (s) => s.doc.animation.tracks.length)).toBeGreaterThan(3);
	expect(await read(page, (s) => s.past.length)).toBe(steps + 1);

	// Opened again it changes the motion rather than putting a second on top.
	await page.keyboard.press("Shift+K");
	const again = page.getByRole("dialog", { name: "Change motion" });
	await expect(again.locator('[data-motion="pop"]')).toHaveAttribute("aria-pressed", "true");
	await again.locator('[data-motion="rise"]').click();
	await again.getByRole("button", { name: "Update" }).click();
	expect(await read(page, (s) => s.doc.animation.readyMotions?.map((one) => one.motionId))).toEqual(
		["rise"],
	);

	// One undo step each, back to nothing moving.
	await act(page, (s) => s.undo());
	await act(page, (s) => s.undo());
	expect(await read(page, (s) => s.doc.animation.tracks.length)).toBe(0);
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(4);
});

test("a text that's edited keeps moving, letter by letter, in the same undo step", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) => {
		const animation = { ...s.doc.animation, tracks: [] };
		s.openDoc({ ...s.doc, shapes: [], groups: [], animation });
	});
	await page.keyboard.press("t");
	const middle = await onCanvas(page, [256, 256]);
	await page.mouse.click(middle.x, middle.y);
	const dialog = page.getByRole("dialog");
	await dialog.getByRole("textbox").first().fill("Ann");
	await dialog.getByRole("button", { name: "Place text" }).click();
	await page.keyboard.press("Shift+K");
	await dialog.locator('[data-motion="pop"]').click();
	await dialog.getByRole("button", { name: "Add", exact: true }).click();
	const letters = () =>
		read(page, (s) => {
			const moving = new Set(s.doc.animation.tracks.map((track) => track.shapeId));

			return s.doc.shapes
				.filter((shape) => moving.has(shape.id) && !shape.isHidden)
				.map((shape) => shape.name)
				.join("");
		});
	await expect.poll(letters).toBe("Ann");
	const steps = await read(page, (s) => s.past.length);

	// A double click on a letter is one on the text: its words.
	await act(page, (s) => s.setTime(s.doc.animation.duration / 2));
	const stem = await read(page, (s) => {
		const shape = s.doc.shapes.find((one) => one.name === "n" && !one.text);
		const point = shape?.points[0];

		return [
			(shape?.transform.x ?? 0) + (point?.x ?? 0),
			(shape?.transform.y ?? 0) + (point?.y ?? 0),
		];
	});
	const on = await onCanvas(page, [stem[0] + 2, stem[1] - 2]);
	await page.mouse.dblclick(on.x, on.y);
	await dialog.getByRole("textbox").first().fill("Anna");
	await dialog.getByRole("button", { name: "Update text" }).click();
	await expect.poll(letters).toBe("Anna");
	expect(await read(page, (s) => s.past.length)).toBe(steps + 1);

	// Typed over in the panel it's a single letter for a moment, and no letters at all.
	const words = page.locator("aside textarea").first();
	await words.fill("");
	await words.pressSequentially("Jo");
	await expect.poll(letters).toBe("Jo");
	await act(page, (s) => s.undo());
	await expect.poll(letters).toBe("Anna");
});
