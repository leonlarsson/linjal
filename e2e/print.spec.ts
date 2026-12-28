import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";
import type { Page } from "@playwright/test";

import { act, expect, openEditor, test } from "./editor";

/** A red artboard with a blue square on it, whose left side is `left` px in from the edge. */
const makeSquare = async (page: Page, left: number) => {
	const shape = await page.evaluate(async (x) => {
		// Not a path the type checker can follow: the page's own module, from the dev server.
		const makers = "/src/doc/makers.ts";
		const { rectShape } = await import(/* @vite-ignore */ makers);

		return rectShape(x, 50, 100, 100, {
			fill: { kind: "solid", color: "#0000ff" },
		});
	}, left);
	await act(
		page,
		(s, square) =>
			s.commit((doc) => {
				doc.name = "Square";
				doc.width = 400;
				doc.height = 200;
				doc.background.color = "#ff0000";
				doc.animation.tracks = [];
				doc.groups = [];
				doc.shapes = [square];
			}),
		shape,
	);
};

/** All that a PDF says, its packed parts unpacked. */
const textOf = (file: Buffer) => {
	const text = file.toString("latin1");
	const packed = [...text.matchAll(/stream\r?\n/g)]
		.filter(({ index }) => text.slice(index - 3, index) !== "end")
		.map(({ index, 0: word }) => {
			const start = index + word.length;

			return inflateSync(file.subarray(start, text.indexOf("endstream", start))).toString("latin1");
		});

	return [text, ...packed].join("\n");
};

/** A box of the first page, in millimetres. */
const boxOf = (pdf: string, name: string) => {
	const [, numbers = ""] = pdf.match(new RegExp(`/${name} ?\\[([^\\]]+)\\]`)) ?? [];

	return numbers
		.trim()
		.split(/\s+/)
		.map((value) => (Number.parseFloat(value) / 72) * 25.4);
};

test("a drawing goes to a print shop as a PDF with bleed and crop marks", async ({ page }) => {
	await openEditor(page);
	await makeSquare(page, 150);
	await page.keyboard.press("Control+p");
	const dialog = page.getByRole("dialog", { name: "Export" });
	await expect(dialog.getByRole("tab", { name: "PDF" })).toHaveAttribute("aria-selected", "true");
	await expect(dialog.getByRole("button", { name: "Repeat" })).toBeDisabled();
	await dialog.getByRole("combobox", { name: "Paper" }).click();
	await page.getByRole("option", { name: /^A5/ }).click();
	await dialog.getByRole("button", { name: "Fill", exact: true }).click();
	await dialog.getByRole("button", { name: "3 mm" }).click();
	await dialog.getByRole("switch", { name: "Crop marks" }).click();
	await expect(dialog.getByText("All lines and shapes, sharp at any size")).toBeVisible();
	await expect(dialog.getByText(/The drawing ends at its edge/)).toBeHidden();
	const saved = page.waitForEvent("download");
	await dialog.getByRole("button", { name: "Export PDF" }).click();
	const file = await saved;
	expect(file.suggestedFilename()).toBe("Square.pdf");
	const pdf = textOf(await readFile(await file.path()));
	expect(pdf.startsWith("%PDF-")).toBe(true);
	const [trim, bleed] = [boxOf(pdf, "TrimBox"), boxOf(pdf, "BleedBox")];
	// A5 on its side, as the drawing lies, and 3 mm more on each of its sides.
	expect(trim[2] - trim[0]).toBeCloseTo(210, 1);
	expect(trim[3] - trim[1]).toBeCloseTo(148, 1);
	expect(trim[0] - bleed[0]).toBeCloseTo(3, 1);

	// The next one starts on the same paper.
	await expect(dialog).toBeHidden();
	await page.keyboard.press("Control+p");
	await expect(dialog.getByRole("combobox", { name: "Paper" })).toHaveText(/A5/);
	await expect(dialog.getByRole("switch", { name: "Crop marks" })).toBeChecked();
});

test("a drawing that ends at its edge is printed larger for the bleed, and says so", async ({
	page,
}) => {
	await openEditor(page);
	await makeSquare(page, 0);
	await page.keyboard.press("Control+p");
	const dialog = page.getByRole("dialog", { name: "Export" });
	await dialog.getByRole("combobox", { name: "Paper" }).click();
	await page.getByRole("option", { name: "As large as the picture" }).click();
	await dialog.getByRole("button", { name: "3 mm" }).click();
	await expect(dialog.getByText(/The drawing ends at its edge/)).toBeVisible();
	// Going on past it, the same square needs nothing done to it.
	await page.keyboard.press("Escape");
	await makeSquare(page, -50);
	await page.keyboard.press("Control+p");
	await dialog.getByRole("button", { name: "3 mm" }).click();
	await expect(dialog.getByText(/with bleed/)).toBeVisible();
	await expect(dialog.getByText(/The drawing ends at its edge/)).toBeHidden();
});

test("a drawing is printed as a poster over several sheets", async ({ page }) => {
	await openEditor(page);
	await makeSquare(page, 150);
	await page.keyboard.press("Control+p");
	const dialog = page.getByRole("dialog", { name: "Export" });
	await dialog.getByRole("switch", { name: "Poster" }).click();
	await expect(dialog.getByText(/2 × 2 sheets, .* once glued/)).toBeVisible();
	await expect(dialog.getByRole("switch", { name: "Crop marks" })).toBeDisabled();
	await dialog.getByRole("combobox", { name: "Finished size" }).click();
	await page.getByRole("option", { name: /^A2/ }).click();
	await dialog.getByRole("button", { name: "Fill", exact: true }).click();
	await dialog.getByRole("button", { name: "mm", exact: true }).click();
	await expect(dialog.getByText("4 × 2 sheets, 594 × 420 mm once glued")).toBeVisible();
	const saved = page.waitForEvent("download");
	await dialog.getByRole("button", { name: "Export PDF" }).click();
	const pdf = textOf(await readFile(await (await saved).path()));
	expect(pdf.match(/\/Type\/Page\b/g)).toHaveLength(8);

	// The next print is one sheet again, unless it's asked for.
	await expect(dialog).toBeHidden();
	await page.keyboard.press("Control+p");
	await expect(dialog.getByRole("switch", { name: "Poster" })).not.toBeChecked();
});

test("a PNG is made for a real size, and Ctrl+P goes to the PDF beside it", async ({ page }) => {
	await openEditor(page);
	await makeSquare(page, 150);
	await act(page, (s) => s.setDialog("export"));
	const dialog = page.getByRole("dialog", { name: "Export" });
	await dialog.getByRole("tab", { name: "PNG", exact: true }).click();
	await dialog.getByRole("button", { name: "in", exact: true }).click();
	const width = dialog.getByRole("textbox", { name: "Width" });
	await width.fill("100");
	await width.press("Enter");
	await expect(dialog.getByRole("button", { name: "Export PNG" })).toBeDisabled();
	await width.fill("2");
	await width.press("Enter");
	const saved = page.waitForEvent("download");
	await dialog.getByRole("button", { name: "Export PNG" }).click();
	const png = await readFile(await (await saved).path());
	// 2 in of 300 pixels, and 300 to an inch as a file says it: 11811 to a metre.
	expect(png.readUInt32BE(16)).toBe(600);
	expect(png.readUInt32BE(png.indexOf("pHYs") + 4)).toBe(11811);

	await act(page, (s) => s.setDialog("export"));
	await dialog.getByRole("tab", { name: "PNG", exact: true }).click();
	await page.keyboard.press("Control+p");
	await expect(dialog.getByRole("tab", { name: "PDF" })).toHaveAttribute("aria-selected", "true");
});
