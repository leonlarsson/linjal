import { expect, test } from "@playwright/test";

import { act, openEditor, read } from "./editor";

test("a part of the loop is named, plays alone, is dragged longer and is exported alone", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) => {
		s.setPreferences({ isTimelineFolded: false });
		s.commit((doc) => {
			doc.animation.duration = 4;
			doc.animation.framesPerSecond = 24;
			doc.animation.clips = undefined;
		});
		s.setTime(1);
	});
	const clips = () =>
		read(page, (s) => s.doc.animation.clips?.map(({ name, start, end }) => [name, start, end]));
	const menu = page.getByRole("button", { name: "Animation", exact: true });
	await menu.click();
	await page.getByRole("menuitem", { name: /New from the playhead/ }).click();
	const name = page.getByRole("textbox", { name: "Name", exact: true });
	await name.fill("Walk");
	await name.press("Enter");
	expect(await clips()).toEqual([["Walk", 1, 4]]);

	await act(page, (s) => s.setTime(2));
	await menu.click();
	await page.getByRole("menuitem", { name: "End at playhead" }).click();
	expect(await clips()).toEqual([["Walk", 1, 2]]);

	// Round and round in its own second, never outside it.
	await act(page, (s) => s.setPlaying(true));

	for (let i = 0; i < 8; i++) {
		await page.waitForTimeout(200);
		const time = await read(page, (s) => s.time);
		expect(time).toBeGreaterThanOrEqual(1);
		expect(time).toBeLessThan(2);
	}

	await act(page, (s) => s.setPlaying(false));

	// The bar is dragged as it is, and by its end, each as one step.
	const bar = page.getByRole("button", { name: "Walk", exact: true }).last();
	const box = await bar.boundingBox();

	if (!box) {
		throw new Error("no bar");
	}

	const y = box.y + box.height / 2;
	await page.mouse.move(box.x + box.width / 2, y);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width * 1.5, y, { steps: 6 });
	await page.mouse.up();
	expect(await clips()).toEqual([["Walk", 2, 3]]);
	await page.mouse.move(box.x + box.width * 2 - 4, y);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width * 2.5 - 4, y, { steps: 6 });
	await page.mouse.up();
	expect(await clips()).toEqual([["Walk", 2, 3.5]]);
	await act(page, (s) => s.undo());
	expect(await clips()).toEqual([["Walk", 2, 3]]);

	await page.getByRole("button", { name: "Export" }).first().click();
	const dialog = page.getByRole("dialog");
	await dialog.getByRole("tab", { name: "GIF" }).click();
	await dialog.getByRole("combobox", { name: "Animation" }).click();
	await page.getByRole("option", { name: "Walk" }).click();
	await expect(dialog.getByRole("textbox", { name: "From" })).toHaveValue("2");
});
