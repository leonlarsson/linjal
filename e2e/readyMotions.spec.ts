import { act, expect, openEditor, read, test } from "./editor";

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
