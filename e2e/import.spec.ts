import { act, expect, openEditor, read, test } from "./editor";

type TPage = Parameters<typeof openEditor>[0];

const startBlank = (page: TPage) =>
	act(page, (s) =>
		s.openDoc({ ...s.doc, shapes: [], animation: { ...s.doc.animation, tracks: [] } }),
	);

/** A small drawing that uses what SVGs from other tools use. */
const DRAWING = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
	<defs>
		<style>.warm { fill: #ff8800; stroke: none }</style>
		<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#3366ff"/>
			<stop offset="1" stop-color="rgb(0, 200, 150)" stop-opacity="0.5"/>
		</linearGradient>
		<circle id="bead" cx="0" cy="0" r="1" fill="tomato" stroke="none"/>
	</defs>
	<path id="ring" fill="#222222" stroke="none" fill-rule="evenodd" d="M2 2h20v20H2z M8 8h8v8H8z"/>
	<g transform="translate(12 12) rotate(45)">
		<rect class="warm" x="-2" y="-2" width="4" height="4" rx="1"/>
	</g>
	<circle cx="12" cy="12" r="10"/>
	<polyline points="4,12 9,17 20,6"/>
	<ellipse cx="12" cy="20" rx="6" ry="2" style="fill: url(#sky); stroke: none"/>
	<use xlink:href="#bead" x="3" y="3"/>
	<text x="2" y="12">hello</text>
	<path d="M0 0h4" display="none"/>
</svg>`;

const importFile = async (
	page: TPage,
	file: { name: string; mimeType: string; buffer: Buffer },
) => {
	await page.getByRole("menuitem", { name: "File" }).click();
	const chooser = page.waitForEvent("filechooser");
	await page.getByRole("menuitem", { name: /^Import/ }).click();
	await (await chooser).setFiles(file);
};

test("an SVG comes in as shapes that can be edited and animated", async ({ page }) => {
	await openEditor(page);
	await startBlank(page);
	await importFile(page, {
		name: "drawing.svg",
		mimeType: "image/svg+xml",
		buffer: Buffer.from(DRAWING),
	});
	await expect.poll(() => read(page, (s) => s.doc.shapes.length)).toBe(6);
	const shapes = await read(page, (s) => s.doc.shapes);
	const [ring, square, circle, tick, ellipse, bead] = shapes;

	// Named after its id; the fill is the shape's own, and its hole is a surface kept empty.
	expect(ring.name).toBe("ring");
	expect(ring.fill).toEqual({ kind: "solid", color: "#222222" });
	expect(Object.values(ring.surfaces)).toEqual([null]);
	expect(ring.stroke.enabled).toBe(false);

	// A class rule from the style sheet, a group's transform, rounded corners.
	expect(square.fill).toEqual({ kind: "solid", color: "#ff8800" });
	expect(square.points).toHaveLength(8);

	// The drawing's own line: the brush's colour for currentColor, fitted to the artboard.
	const { width, height, brushColor } = await read(page, (s) => ({
		width: s.doc.width,
		height: s.doc.height,
		brushColor: s.brush.stroke.paint.kind === "solid" ? s.brush.stroke.paint.color : "",
	}));
	const fit = Math.min((width * 0.8) / 24, (height * 0.8) / 24);
	expect(circle.fill).toBeNull();
	expect(circle.stroke.enabled).toBe(true);
	expect(circle.stroke.paint).toEqual({ kind: "solid", color: brushColor });
	expect(circle.stroke.width).toBeCloseTo(2 * fit, 3);
	expect(circle.stroke.cap).toBe("round");
	expect(circle.origin[0]).toBeCloseTo(width / 2, 3);
	expect(circle.origin[1]).toBeCloseTo(height / 2, 3);

	// An open line stays open.
	expect(tick.points).toHaveLength(3);
	expect(tick.edges).toHaveLength(2);

	expect(ellipse.fill?.kind).toBe("linear");

	if (ellipse.fill?.kind === "linear") {
		expect(ellipse.fill.gradientAngle).toBe(90);
		expect(ellipse.fill.stops[1].color).toBe("#00c89680");
	}

	// A <use> draws what it points at, where it says.
	expect(bead.fill).toEqual({ kind: "solid", color: "#ff6347" });
	expect(bead.origin[0]).toBeCloseTo((width - 24 * fit) / 2 + 3 * fit, 3);

	// The text was left out, and said so.
	await expect(page.getByText(/Skipped 1 unsupported element/)).toBeVisible();

	// What came in is selected, and animates like anything else.
	expect(await read(page, (s) => s.selection.shapeIds.length)).toBe(6);
	await page.keyboard.press("k");
	expect(await read(page, (s) => s.doc.animation.tracks.length)).toBeGreaterThan(0);

	// One undo takes the whole import (and its keyframes) back out.
	await page.keyboard.press("Control+z");
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(0);
});

/** A one-page PDF: a ring with a hole in CMYK black, a red line, and a line of text. */
const pdfOf = () => {
	const content =
		"0 0 0 1 k 10 10 m 90 10 l 90 90 l 10 90 l h 30 30 m 70 30 l 70 70 l 30 70 l h f* 1 0 0 RG 4 w 0 0 m 100 100 l S BT /F1 12 Tf (Hi) Tj ET";
	const objects = [
		"<< /Type /Catalog /Pages 2 0 R >>",
		"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
		"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Contents 4 0 R >>",
		`<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
	];

	return Buffer.from(
		`%PDF-1.5\n${objects.map((object, i) => `${i + 1} 0 obj\n${object}\nendobj\n`).join("")}trailer\n<< /Root 1 0 R >>\n%%EOF\n`,
	);
};

test("a PDF, or an .ai file holding one, comes in as shapes", async ({ page }) => {
	await openEditor(page);
	await startBlank(page);
	await importFile(page, { name: "mark.ai", mimeType: "application/postscript", buffer: pdfOf() });
	await expect.poll(() => read(page, (s) => s.doc.shapes.length)).toBe(2);
	const [ring, line] = await read(page, (s) => s.doc.shapes);
	expect(ring.fill).toEqual({ kind: "solid", color: "#000000" });
	expect(Object.values(ring.surfaces)).toEqual([null]);
	expect(line.stroke.enabled).toBe(true);
	expect(line.stroke.paint).toEqual({ kind: "solid", color: "#ff0000" });
	// The text is left out, and the notice says so.
	await expect(page.getByText("Skipped 1 unsupported element")).toBeVisible();

	// An EPS can't be read, and is told apart from other files.
	await importFile(page, {
		name: "mark.eps",
		mimeType: "application/postscript",
		buffer: Buffer.from("%!PS-Adobe-3.0 EPSF-3.0"),
	});
	await expect(page.getByText("EPS can't be read")).toBeVisible();
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(2);
});

test("an image file is refused: documents hold drawings only", async ({ page }) => {
	await openEditor(page);
	await startBlank(page);
	// A one-pixel PNG.
	const before = await read(page, (s) => s.doc.shapes.length);
	await importFile(page, {
		name: "swatch.png",
		mimeType: "image/png",
		buffer: Buffer.from(
			"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==",
			"base64",
		),
	});
	await expect(page.getByText("Images can't be imported")).toBeVisible();
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(before);
});

test("the guide opens from Help, and playback runs between frames unless told not to", async ({
	page,
}) => {
	await openEditor(page);
	await page.keyboard.press("F1");
	await expect(page.getByRole("dialog")).toContainText("Start here");
	await page.getByRole("tab", { name: "Make an icon" }).click();
	await expect(page.getByRole("dialog")).toContainText("An artboard the icon's size");
	await page.keyboard.press("Escape");
	await expect(page.getByRole("dialog")).toHaveCount(0);

	const fps = await read(page, (s) => s.doc.animation.framesPerSecond);
	const isOnFrame = (time: number) => Math.abs(time * fps - Math.round(time * fps)) < 1e-6;
	const sample = async () => {
		const times: number[] = [];

		for (let i = 0; i < 12; i++) {
			await page.waitForTimeout(35);
			times.push(await read(page, (s) => s.time));
		}

		return times;
	};
	await page.keyboard.press("Space");
	expect((await sample()).some((time) => !isOnFrame(time))).toBe(true);
	// Pausing puts the playhead back on a frame.
	await page.keyboard.press("Space");
	expect(isOnFrame(await read(page, (s) => s.time))).toBe(true);

	await act(page, (s) => s.setPreferences({ playsInFrames: true }));
	await page.keyboard.press("Space");
	expect((await sample()).every(isOnFrame)).toBe(true);
	await page.keyboard.press("Space");
});

test("a path of several pieces splits into a shape for each, and a saved document opens again", async ({
	page,
}) => {
	// A browser that can't write to files: Save downloads, Open asks for a file.
	await page.addInitScript(() => {
		Reflect.deleteProperty(window, "showSaveFilePicker");
		Reflect.deleteProperty(window, "showOpenFilePicker");
	});
	await openEditor(page);
	await startBlank(page);
	// Two squares and a ring in one path: the ring's hole stays with it.
	await importFile(page, {
		name: "pieces.svg",
		mimeType: "image/svg+xml",
		buffer: Buffer.from(
			'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 30"><path fill="#ff8800" fill-rule="evenodd" d="M0 0h20v20H0z M30 0h20v20H30z M60 0h30v30H60z M70 10h10v10H70z"/></svg>',
		),
	});
	await expect.poll(() => read(page, (s) => s.doc.shapes.length)).toBe(1);
	await page.getByRole("menuitem", { name: "Object" }).click();
	await page.getByRole("menuitem", { name: /^Split shape/ }).click();
	await expect.poll(() => read(page, (s) => s.doc.shapes.length)).toBe(3);
	const parts = await read(page, (s) => s.doc.shapes);
	expect(parts.map((part) => part.points.length)).toEqual([4, 4, 8]);
	// Every part keeps the fill, and the ring keeps its hole empty.
	expect(parts.every((part) => part.fill?.kind === "solid")).toBe(true);
	expect(Object.values(parts[2].surfaces)).toEqual([null]);
	expect(Object.keys(parts[0].surfaces)).toHaveLength(0);
	// Each part turns around its own middle.
	expect(parts[0].origin[0]).toBeLessThan(parts[1].origin[0]);
	// One undo puts the whole back.
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(1);
	await page.keyboard.press("Control+Shift+z");

	// Saved to a file and opened in a fresh document, it's the same.
	const saving = page.waitForEvent("download");
	await page.keyboard.press("Control+s");
	const path = await (await saving).path();
	await startBlank(page);
	const chooser = page.waitForEvent("filechooser");
	await page.keyboard.press("Control+o");
	await (await chooser).setFiles(path);
	// No question: the document in hand stays kept in the browser.
	await expect.poll(() => read(page, (s) => s.doc.shapes.length)).toBe(3);
});

test("typed text is a shape of its own that can be retyped, then turned into letters", async ({
	page,
}) => {
	await openEditor(page);
	await startBlank(page);
	await page.keyboard.press("t");
	const box = await page.locator("canvas").first().boundingBox();
	const view = await read(page, (s) => s.view);
	const spot = {
		x: (box?.x ?? 0) + 200 * view.zoom + view.x,
		y: (box?.y ?? 0) + 300 * view.zoom + view.y,
	};
	await page.mouse.click(spot.x, spot.y);
	const text = page.getByRole("dialog").getByRole("textbox", { name: "Text", exact: true });
	await expect(text).toBeFocused();
	// Typing goes into the box: none of it reaches the editor's single-key shortcuts.
	await text.fill("");
	await page.keyboard.type("Go big\nör");
	expect(await read(page, (s) => s.tool)).toBe("text");
	expect(await read(page, (s) => s.isPlaying)).toBe(false);
	await page.getByRole("button", { name: "Place text" }).click();
	await expect.poll(() => read(page, (s) => s.doc.shapes.length)).toBe(1);
	let [shape] = await read(page, (s) => s.doc.shapes);
	expect(shape.text?.content).toBe("Go big\nör");
	expect(shape.name).toBe("Go big ör");
	// One fill for all of it, with the holes of o, b, g and ö kept empty.
	expect(shape.fill?.kind).toBe("solid");
	expect(Object.values(shape.surfaces).filter((paint) => paint === null)).toHaveLength(4);
	expect(shape.stroke.enabled).toBe(false);
	// Placed, selected, and the keys are the editor's again.
	expect(await read(page, (s) => s.selection.shapeIds)).toEqual([shape.id]);
	expect(await read(page, (s) => s.tool)).toBe("select");

	// Its words are retyped in the inspector, and the outline follows.
	const pointCount = shape.points.length;
	const words = page.getByRole("textbox", { name: "Text", exact: true });
	await words.fill("Go");
	await expect.poll(() => read(page, (s) => s.doc.shapes[0].text?.content)).toBe("Go");
	[shape] = await read(page, (s) => s.doc.shapes);
	expect(shape.points.length).toBeLessThan(pointCount);
	expect(shape.name).toBe("Go");

	// A double click opens the words, not the points; neither does the key for point editing.
	const middle = await read(page, (s) => {
		const [only] = s.doc.shapes;

		return [only.origin[0] + only.transform.x, only.origin[1] + only.transform.y];
	});
	const blank = {
		x: (box?.x ?? 0) + 20 * view.zoom + view.x,
		y: (box?.y ?? 0) + 20 * view.zoom + view.y,
	};
	await page.mouse.click(blank.x, blank.y);
	await page.waitForTimeout(700);
	// On the stem of the G, left of the text's middle.
	const g = await read(page, (s) => {
		const [only] = s.doc.shapes;
		const left = Math.min(...only.points.map((point) => point.x));

		return left + only.transform.x + 4;
	});
	// (A little below the middle, clear of the handle on the selection's side.)
	await page.mouse.dblclick(
		(box?.x ?? 0) + g * view.zoom + view.x,
		(box?.y ?? 0) + (middle[1] + 12) * view.zoom + view.y,
	);
	await expect(page.getByRole("dialog")).toContainText("Edit text");
	await page.getByRole("dialog").getByRole("textbox", { name: "Text", exact: true }).fill("Goo");
	await page.getByRole("button", { name: "Update text" }).click();
	await expect.poll(() => read(page, (s) => s.doc.shapes[0].text?.content)).toBe("Goo");
	await page.keyboard.press("Tab");
	expect(await read(page, (s) => s.selection.editingId)).toBeNull();
	await expect(page.getByText("Text has no points to edit")).toBeVisible();

	// Converted, each letter is a plain shape in a group, looking as it did.
	await page.getByRole("button", { name: "Convert to shapes" }).click();
	await expect.poll(() => read(page, (s) => s.doc.shapes.length)).toBe(3);
	const letters = await read(page, (s) => s.doc.shapes);
	expect(letters.map((letter) => letter.name).join("")).toBe("Goo");
	expect(letters.every((letter) => letter.text === null && letter.groupId !== null)).toBe(true);
	expect(await read(page, (s) => s.doc.groups.map((group) => group.name))).toEqual(["Goo"]);
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes.map((one) => one.text?.content))).toEqual(["Goo"]);
});

/** A paste as the browser delivers it: text on the clipboard, or a file. */
const paste = (page: Parameters<typeof openEditor>[0], text: string, fileName?: string) =>
	page.evaluate(
		([content, name]) => {
			const data = new DataTransfer();

			if (name) {
				data.items.add(new File([content], name, { type: "image/svg+xml" }));
			} else {
				data.setData("text/plain", content);
			}

			window.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, cancelable: true }));
		},
		[text, fileName ?? ""] as const,
	);

test("SVG code pasted on the canvas comes in, from HTML, as a file, or typed into the box", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) => s.openDoc({ ...s.doc, shapes: [], groups: [] }));
	const names = () => read(page, (s) => s.doc.shapes.map((shape) => shape.name).length);

	// Copied out of a page: no namespace, HTML around it.
	await paste(
		page,
		'<div><svg viewBox="0 0 10 10"><rect width="4" height="4"/><circle cx="7" cy="7" r="2"/></svg></div>',
	);
	await expect.poll(names).toBe(2);
	expect(await read(page, (s) => s.doc.groups.map((group) => group.name))).toEqual(["Pasted SVG"]);

	await paste(page, '<path d="M0 0 L10 10"/>');
	await expect.poll(names).toBe(3);

	await paste(
		page,
		'<svg xmlns="http://www.w3.org/2000/svg"><rect width="2" height="2"/></svg>',
		"tile.svg",
	);
	await expect.poll(names).toBe(4);

	// Text that isn't an SVG changes nothing.
	await paste(page, "just some words");
	await page.waitForTimeout(200);
	expect(await names()).toBe(4);

	await page.getByRole("menuitem", { name: "File" }).click();
	await page.getByRole("menuitem", { name: /Paste SVG code/ }).click();
	const dialog = page.getByRole("dialog");
	await expect(dialog.getByRole("button", { name: "Import" })).toBeDisabled();
	await dialog.getByLabel("SVG code").fill('<svg><polygon points="0,0 8,0 4,6"/></svg>');
	await dialog.getByRole("button", { name: "Import" }).click();
	await expect.poll(names).toBe(5);
});

test("copied shapes go to the clipboard as SVG, and paste back as themselves", async ({
	page,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await openEditor(page);
	const count = await read(page, (s) => s.doc.shapes.length);
	await act(page, (s) => s.select({ ...s.selection, shapeIds: [s.doc.shapes[0].id] }));
	await page.locator("canvas").first().hover();
	await page.keyboard.press("Control+c");
	const copied = await page.evaluate(() => navigator.clipboard.readText());
	expect(copied.startsWith("<svg")).toBe(true);

	// The real key: the browser's paste carries that SVG, and it's known as our own.
	await page.keyboard.press("Control+v");
	await expect.poll(() => read(page, (s) => s.doc.shapes.length)).toBe(count + 1);
	await page.waitForTimeout(300);
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(count + 1);
	expect(await read(page, (s) => s.doc.groups.some((group) => group.name === "Pasted SVG"))).toBe(
		false,
	);
});

test("an SVG's own groups and clip paths come in as groups and masks", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) => s.openDoc({ ...s.doc, shapes: [], groups: [] }));
	await paste(
		page,
		[
			'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">',
			'<defs><clipPath id="window"><circle cx="50" cy="50" r="30"/></clipPath></defs>',
			'<g id="sign"><rect id="board" width="100" height="100" fill="#222"/>',
			'<g id="lights" clip-path="url(#window)"><rect id="a" width="60" height="60" fill="#f00"/><rect id="b" x="40" y="40" width="60" height="60" fill="#0f0"/></g>',
			// A wrapper around one thing is no group.
			'<g id="wrapper"><circle id="dot" cx="10" cy="10" r="4"/></g>',
			"</g></svg>",
		].join(""),
	);
	await expect.poll(() => read(page, (s) => s.doc.shapes.length)).toBe(5);
	const { groups, shapes } = await read(page, (s) => ({
		groups: s.doc.groups.map((group) => ({
			name: group.name,
			in: s.doc.groups.find((other) => other.id === group.parentId)?.name ?? null,
			isClipped: group.isClipped,
		})),
		shapes: s.doc.shapes.map((shape) => ({
			name: shape.name,
			in: s.doc.groups.find((group) => group.id === shape.groupId)?.name ?? null,
		})),
	}));
	expect(groups).toEqual([
		{ name: "Pasted SVG", in: null, isClipped: false },
		{ name: "lights", in: "sign", isClipped: true },
		{ name: "sign", in: "Pasted SVG", isClipped: false },
	]);
	expect(shapes).toEqual([
		{ name: "board", in: "sign" },
		// The clip path is the clipped group's bottom shape.
		{ name: "Mask", in: "lights" },
		{ name: "a", in: "lights" },
		{ name: "b", in: "lights" },
		{ name: "dot", in: "sign" },
	]);
});

test("an SVG's gradients lie where the file has them", async ({ page }) => {
	await openEditor(page);
	await act(page, (s) => s.openDoc({ ...s.doc, shapes: [], groups: [] }));
	await paste(
		page,
		`<svg viewBox="0 0 100 100"><defs>
			<linearGradient id="a" gradientUnits="userSpaceOnUse" x1="20" y1="10" x2="60" y2="10"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient>
			<linearGradient id="b" x1="0" y1="0.5" x2="0.5" y2="0.5"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient>
			<radialGradient id="c" gradientUnits="userSpaceOnUse" cx="30" cy="30" r="10"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></radialGradient>
		</defs>
		<rect x="10" y="10" width="80" height="40" fill="url(#a)"/>
		<rect x="10" y="50" width="40" height="40" fill="url(#b)" transform="translate(5 0)"/>
		<rect x="10" y="10" width="80" height="80" fill="url(#c)"/></svg>`,
	);
	await expect.poll(() => read(page, (s) => s.doc.shapes.length)).toBe(3);
	const fills = await read(page, (s) =>
		s.doc.shapes.map((shape) => shape.fill ?? Object.values(shape.surfaces)[0]),
	);
	const [a, b, c] = fills;
	// Lengths in the drawing's own space, however the drawing was resized to fit.
	expect(a?.kind === "linear" && a.gradientLine?.[0][0]).toBeCloseTo(0.125, 3);
	expect(a?.kind === "linear" && a.gradientLine?.[1][0]).toBeCloseTo(0.625, 3);
	expect(a?.kind === "linear" && a.gradientLine?.[0][1]).toBeCloseTo(0, 3);
	// Shares of the shape's own box.
	expect(b?.kind === "linear" && b.gradientLine).toEqual([
		[0, 0.5],
		[0.5, 0.5],
	]);
	expect(c?.kind === "radial" && c.gradientCenter[0]).toBeCloseTo(0.25, 3);
	expect(c?.kind === "radial" && c.gradientCenter[1]).toBeCloseTo(0.25, 3);
	expect(c?.kind === "radial" && c.gradientRadius).toBeCloseTo(0.125, 3);
});
