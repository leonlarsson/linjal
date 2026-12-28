import type { Page } from "@playwright/test";

import { act, expect, goToPage, onCanvas, openEditor, read, test } from "./editor";

/**
 * Drawing with symmetry, with a real pointer: what's drawn repeats on the canvas while the
 * button is still down, and is one ordinary shape and one undo step once it's let go.
 */

type TSpot = [number, number];

const CENTER: TSpot = [450, 450];

/** Fits an artboard to the canvas at once, however busy the machine. */
const fitView = (page: Page) =>
	act(page, (s) => {
		const { width, height } = s.viewportSize;
		const zoom = Math.min(width / (s.doc.width + 60), height / (s.doc.height + 60));
		s.setView({
			zoom,
			x: (width - s.doc.width * zoom) / 2,
			y: (height - s.doc.height * zoom) / 2,
		});
	});

/** A dark, empty artboard of 900 × 900, fitted to the canvas. */
const openBlank = async (page: Page) => {
	await openEditor(page);
	await act(page, (s) =>
		s.openDoc({
			...s.doc,
			id: "symmetry",
			width: 900,
			height: 900,
			shapes: [],
			groups: [],
			guides: [],
			background: { ...s.doc.background, color: "#0b0d14", isTransparent: false, pattern: "none" },
			animation: { ...s.doc.animation, tracks: [], duration: 2 },
		}),
	);
	await fitView(page);
};

/** A curve out from near a center, in many small steps, as a hand draws it. */
const curveFrom = ([x, y]: TSpot, size = 1) =>
	Array.from({ length: 41 }, (_, i): TSpot => {
		const share = i / 40;
		const angle = 0.12 + 0.3 * share + 0.08 * Math.sin(share * 9);
		const reach = (120 + 240 * share) * size;

		return [x + reach * Math.sin(angle), y - reach * Math.cos(angle)];
	});
const CURVE = curveFrom(CENTER);

const drawAlong = async (page: Page, spots: TSpot[], letsGo = true) => {
	const from = await onCanvas(page, spots[0]);
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();

	for (const spot of spots.slice(1)) {
		const to = await onCanvas(page, spot);
		await page.mouse.move(to.x, to.y);
	}

	if (letsGo) {
		await page.mouse.up();
	}
};

/** Whether the canvas shows magenta, or near it, within a few px of a place on the artboard. */
const isDrawnAt = async (page: Page, [x, y]: TSpot) => {
	const view = await read(page, (s) => s.view);

	return page.evaluate(
		({ left, top }) => {
			const canvas = document.querySelector("canvas");
			const ctx = canvas?.getContext("2d");

			if (!canvas || !ctx) {
				return false;
			}

			const ratio = canvas.width / canvas.getBoundingClientRect().width;
			const reach = 4;
			const { data } = ctx.getImageData(
				Math.round(left * ratio) - reach,
				Math.round(top * ratio) - reach,
				reach * 2 + 1,
				reach * 2 + 1,
			);

			for (let i = 0; i < data.length; i += 4) {
				if (data[i] > 200 && data[i + 1] < 90 && data[i + 2] > 200) {
					return true;
				}
			}

			return false;
		},
		{ left: x * view.zoom + view.x, top: y * view.zoom + view.y },
	);
};

/** Where a place shows in each copy of an upright kaleidoscope. */
const copiesOf = ([x, y]: TSpot, copyCount: number, center = CENTER): TSpot[] => {
	const [dx, dy] = [x - center[0], y - center[1]];
	const reach = Math.hypot(dx, dy);
	const angle = Math.atan2(dx, -dy);
	const step = (Math.PI * 4) / copyCount;

	return Array.from({ length: copyCount }, (_, i) => {
		// Every other one is its mirror image across the upright line.
		const at = Math.floor(i / 2) * step + (i % 2 === 0 ? angle : -angle);

		return [center[0] + reach * Math.sin(at), center[1] - reach * Math.cos(at)];
	});
};

test("a line repeats round the center while it's drawn, and is one shape and one undo step", async ({
	page,
}) => {
	await openBlank(page);
	await act(page, (s) =>
		s.setBrush({
			stroke: { ...s.brush.stroke, width: 5, paint: { kind: "solid", color: "#ff00ff" } },
		}),
	);
	await page.keyboard.press("Shift+S");
	expect(await read(page, (s) => s.tool)).toBe("pencil");
	await expect(page.getByLabel("Symmetry", { exact: true }).first()).toBeChecked();

	await drawAlong(page, CURVE, false);
	// The button is still down: nothing is in the document yet, and every copy shows already.
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(0);
	const copies = copiesOf(CURVE[24], 12);

	for (const at of copies) {
		await expect.poll(() => isDrawnAt(page, at)).toBe(true);
	}

	await page.mouse.up();
	const drawn = await read(page, (s) => ({
		steps: s.past.length,
		selected: s.selection.shapeIds,
		shapes: s.doc.shapes.map(({ symmetry, origin }) => ({ symmetry, origin })),
	}));
	expect(drawn).toEqual({
		steps: 1,
		selected: [],
		shapes: [{ symmetry: { kind: "radial", copyCount: 12, isMirrored: true }, origin: CENTER }],
	});

	for (const at of copies) {
		await expect.poll(() => isDrawnAt(page, at)).toBe(true);
	}

	await drawAlong(
		page,
		CURVE.map(([x, y]) => [x + 60, y + 30]),
	);
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(2);
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(1);
	await page.keyboard.press("Control+z");
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(0);
});

test("Escape gives up a line, and the pen, shapes and dots repeat too", async ({ page }) => {
	await openBlank(page);
	await page.keyboard.press("Shift+S");
	await drawAlong(page, CURVE, false);
	await page.keyboard.press("Escape");
	await page.mouse.up();
	expect(await read(page, (s) => [s.doc.shapes.length, s.past.length, s.tool])).toEqual([
		0,
		0,
		"pencil",
	]);

	await page.keyboard.press("p");
	// The first point is pulled onto the upright mirror line.
	const corners: TSpot[] = [
		[453, 200],
		[540, 180],
		[520, 330],
	];

	for (const spot of corners) {
		const { x, y } = await onCanvas(page, spot);
		await page.mouse.click(x, y);
	}

	await page.keyboard.press("Enter");
	await page.keyboard.press("o");
	await drawAlong(page, [
		[560, 560],
		[600, 590],
		[640, 640],
	]);
	await page.keyboard.press("d");
	await drawAlong(page, CURVE.slice(0, 20));
	const shapes = await read(page, (s) =>
		s.doc.shapes.map(({ name, points, edges, symmetry, origin }) => ({
			name,
			isDrawn: points.length > 2,
			hasEdges: edges.length > 0,
			kind: symmetry.kind,
			origin,
		})),
	);
	const repeated = { isDrawn: true, kind: "radial", origin: CENTER };
	expect(shapes).toEqual([
		{ ...repeated, name: "Line", hasEdges: true },
		{ ...repeated, name: "Ellipse", hasEdges: true },
		{ ...repeated, name: "Dots", hasEdges: false },
	]);
	// Where the pen's first point is on the page: its shape is turned round the center.
	const startX = await read(page, (s) => {
		const { origin, points, transform } = s.doc.shapes[0];
		const angle = (transform.rotation * Math.PI) / 180;
		const [dx, dy] = [points[0].x - origin[0], points[0].y - origin[1]];

		return origin[0] + dx * Math.cos(angle) - dy * Math.sin(angle);
	});
	expect(startX).toBeCloseTo(CENTER[0], 4);
});

test("it's switched on and off from the Object menu, and the status bar says it's on", async ({
	page,
}) => {
	await openBlank(page);
	const toggle = async () => {
		await page.getByRole("menuitem", { name: "Object" }).click();
		await page.getByRole("menuitemcheckbox", { name: /^Draw with symmetry/ }).click();
	};
	const status = page.getByText("Symmetry repeats what you draw");
	await expect(status).toBeHidden();
	await toggle();
	expect(await read(page, (s) => [s.tool, s.toolOptions.symmetry.enabled])).toEqual([
		"pencil",
		true,
	]);
	await expect(status).toBeVisible();
	await toggle();
	expect(await read(page, (s) => s.toolOptions.symmetry.enabled)).toBe(false);
	await expect(status).toBeHidden();
});

test("the center is moved on the canvas, and lines go round it from then on", async ({ page }) => {
	await openBlank(page);
	await page.keyboard.press("Shift+S");
	await page.getByRole("button", { name: /^Symmetry type, / }).click();
	await page.getByRole("menuitemradio", { name: "Radial" }).click();
	await page.getByRole("button", { name: "Move center" }).click();
	const { x, y } = await onCanvas(page, [250, 300]);
	await page.mouse.click(x, y);
	expect(await read(page, (s) => s.doc.shapes.length)).toBe(0);
	await drawAlong(page, [
		[270, 300],
		[320, 280],
		[360, 330],
		[390, 420],
	]);
	const { origin, symmetry } = await read(page, (s) => s.doc.shapes[0]);
	expect(symmetry).toEqual({ kind: "radial", copyCount: 12, isMirrored: false });
	expect(Math.hypot(origin[0] - 250, origin[1] - 300)).toBeLessThan(1);
});

test("lines take the colors of a set in turn, glow, and turn against each other", async ({
	page,
}) => {
	await openBlank(page);
	await page.keyboard.press("Shift+S");
	await page.getByRole("button", { name: "Line colors" }).click();
	await page.getByRole("button", { name: "Neon" }).click();
	await page.keyboard.press("Escape");
	await page.getByRole("button", { name: "Glow", exact: true }).first().click();
	await page.getByRole("button", { name: "Spin", exact: true }).first().click();
	expect(await read(page, (s) => s.isPlaying)).toBe(true);
	await drawAlong(page, CURVE);
	// What was drawn turns from the moment it's let go.
	expect(await read(page, (s) => s.isPlaying)).toBe(true);
	await drawAlong(
		page,
		CURVE.map(([x, y]) => [x + 40, y + 60]),
	);
	const lines = await read(page, (s) =>
		s.doc.shapes.map(({ stroke, glow, effects }) => ({
			color: stroke.paint.kind === "solid" ? stroke.paint.color : null,
			glows: glow.enabled,
			spin: Math.sign(effects[0]?.amount ?? 0),
		})),
	);
	expect(lines).toEqual([
		{ color: "#00e5ff", glows: true, spin: 1 },
		{ color: "#ff2bd6", glows: true, spin: -1 },
	]);
	await act(page, (s) => s.setPlaying(false));
});

/** Opens a drawing made elsewhere with the mode on, as a page that hands one over does. */
const handOver = (page: Page) =>
	page.evaluate(async () => {
		const { openWithSymmetry } = (await import(
			"/src/editor/commands/symmetryStart.ts" as string
		)) as typeof import("#/editor/commands/symmetryStart");
		const { newDoc } = (await import(
			"/src/doc/makers.ts" as string
		)) as typeof import("#/doc/makers");
		const blank = newDoc();
		await openWithSymmetry(
			newDoc({
				id: "handed-over",
				name: "Handed over",
				width: 1200,
				height: 800,
				background: { ...blank.background, color: "#08090d", isTransparent: false },
			}),
			{
				copyCount: 6,
				center: [700, 420],
				color: "#ff00ff",
				width: 5,
				widthProfile: [
					[0, 0.5],
					[0.4, 1],
					[1, 0.5],
				],
				glow: { enabled: true, radius: 10, strength: 0.8 },
			},
		);
	});

const checkHandedOver = async (page: Page) => {
	await fitView(page);
	const center: TSpot = [700, 420];
	const curve = curveFrom(center, 0.8);
	await drawAlong(page, curve, false);
	const copies = copiesOf(curve[20], 6, center);

	for (const at of copies) {
		await expect.poll(() => isDrawnAt(page, at)).toBe(true);
	}

	await page.mouse.up();
	const shapes = await read(page, (s) =>
		s.doc.shapes.map(({ symmetry, origin, stroke, glow }) => ({
			symmetry,
			origin,
			paint: stroke.paint,
			glow: [glow.enabled, glow.radius, glow.strength],
			stops: stroke.widthProfile.length,
		})),
	);
	expect(shapes).toEqual([
		{
			symmetry: { kind: "radial", copyCount: 6, isMirrored: true },
			origin: center,
			paint: { kind: "solid", color: "#ff00ff" },
			glow: [true, 10, 0.8],
			stops: 3,
		},
	]);

	for (const at of copies) {
		await expect.poll(() => isDrawnAt(page, at)).toBe(true);
	}
};

test("a drawing handed over opens with the next line repeating as asked for", async ({ page }) => {
	await openEditor(page);
	await handOver(page);
	expect(await read(page, (s) => [s.doc.name, s.tool])).toEqual(["Handed over", "pencil"]);
	await checkHandedOver(page);
});

test("a drawing handed over from another page opens the same way, and is kept", async ({
	page,
}) => {
	await page.goto("/patterns/editor");
	await page.getByRole("button", { name: "Randomize" }).first().waitFor();
	await handOver(page);
	await goToPage(page, "Editor");
	await expect.poll(() => read(page, (s) => s.doc.name)).toBe("Handed over");
	await page.waitForFunction(() => globalThis.__editorStore.getState().viewportSize.width > 0);
	await expect.poll(() => read(page, (s) => s.tool)).toBe("pencil");
	await checkHandedOver(page);
	await expect(page.getByText("Autosaved")).toBeVisible();
	await page.waitForTimeout(1000);
	await page.reload();
	await page.waitForFunction(() => globalThis.__editorStore);
	await expect.poll(() => read(page, (s) => s.doc.name)).toBe("Handed over");
});

test("a finger draws it as a mouse does, and all its settings fit on a phone", async ({
	browser,
}) => {
	const context = await browser.newContext({
		viewport: { width: 390, height: 844 },
		hasTouch: true,
	});
	const page = await context.newPage();
	await openBlank(page);
	await act(page, (s) => s.setTool("grid"));
	await page.getByLabel("Symmetry", { exact: true }).first().click();

	for (const name of [/^Symmetry type, /, "Line colors", "Glow", "Spin", "Move center"]) {
		const box = await page.getByRole("button", { name, exact: true }).first().boundingBox();
		expect(box?.x ?? -1, String(name)).toBeGreaterThanOrEqual(0);
		expect((box?.x ?? 0) + (box?.width ?? 0), String(name)).toBeLessThanOrEqual(390);
	}

	await act(page, (s) => s.setTool("pencil"));
	await page.waitForTimeout(200);
	await fitView(page);
	const cdp = await context.newCDPSession(page);
	const spots = await Promise.all(CURVE.map((spot) => onCanvas(page, spot)));
	const touch = (type: "touchStart" | "touchMove" | "touchEnd", at?: { x: number; y: number }) =>
		cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] });
	await touch("touchStart", spots[0]);

	for (const spot of spots.slice(1)) {
		await touch("touchMove", spot);
	}

	await touch("touchEnd");
	await expect
		.poll(() => read(page, (s) => s.doc.shapes.map((shape) => shape.symmetry.kind)))
		.toEqual(["radial"]);
	await context.close();
});
