import type { Page } from "@playwright/test";

import { act, expect, onCanvas, openEditor, read, test } from "./editor";

const drag = async (page: Page, from: [number, number], to: [number, number]) => {
	const a = await onCanvas(page, from);
	const b = await onCanvas(page, to);
	await page.mouse.move(a.x, a.y);
	await page.mouse.down();
	await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 3 });
	await page.mouse.move(b.x, b.y, { steps: 3 });
	await page.mouse.up();
	// Past the double-click time, so the next press is a press of its own.
	await page.waitForTimeout(650);
};

const fillOf = (page: Page) => read(page, (s) => s.doc.shapes[0].fill);

test("the Gradient tool lays a gradient and moves its ends and stops on the canvas", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes = [];
			doc.groups = [];
			doc.animation.tracks = [];
		}),
	);
	await page.keyboard.press("r");
	await drag(page, [100, 100], [400, 300]);
	// A filled shape lies under the rectangle, which has no fill yet: the drag is still for the
	// rectangle, as it's the one selected.
	await act(page, (s) =>
		s.commit((doc) => {
			const under = structuredClone(JSON.parse(JSON.stringify(doc.shapes[0])));
			under.id = "under";
			under.fill = { kind: "solid", color: "#224466" };
			doc.shapes[0].fill = null;
			doc.shapes.unshift(under);
		}),
	);
	await page.keyboard.press("l");
	await drag(page, [175, 150], [325, 250]);
	expect(await read(page, (s) => s.doc.shapes[0].fill?.kind)).toBe("solid");
	expect(await read(page, (s) => s.doc.shapes[1].fill?.kind)).toBe("linear");
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes.shift();
			doc.shapes[0].fill = { kind: "solid", color: "#ff3366" };
		}),
	);
	expect(await read(page, (s) => s.tool)).toBe("gradient");

	// A drag across the shape: a gradient from where it starts to where it ends, in one undo step.
	const steps = await read(page, (s) => s.past.length);
	await drag(page, [175, 150], [325, 250]);
	let fill = await fillOf(page);
	expect(fill?.kind).toBe("linear");

	if (fill?.kind !== "linear") {
		return;
	}

	expect(fill.stops[0].color).toBe("#ff3366");
	expect(fill.gradientLine?.[0][0]).toBeCloseTo(0.25, 2);
	expect(fill.gradientLine?.[0][1]).toBeCloseTo(0.25, 2);
	expect(fill.gradientLine?.[1][0]).toBeCloseTo(0.75, 2);
	expect(fill.gradientLine?.[1][1]).toBeCloseTo(0.75, 2);
	expect((await read(page, (s) => s.past.length)) - steps).toBe(1);

	// Its end is dragged to the shape's right edge.
	await drag(page, [325, 250], [400, 150]);
	fill = await fillOf(page);
	expect(fill?.kind === "linear" && fill.gradientLine?.[1][0]).toBeCloseTo(1, 2);
	expect(fill?.kind === "linear" && fill.gradientLine?.[1][1]).toBeCloseTo(0.25, 2);
	expect(fill?.kind === "linear" && fill.stops.map((stop) => stop.offset)).toEqual([0, 1]);

	// The last stop sits on that end: dragged inward along the line, it's the stop that moves.
	await drag(page, [400, 150], [340, 150]);
	fill = await fillOf(page);
	expect(fill?.kind === "linear" && fill.gradientLine?.[1][0]).toBeCloseTo(1, 2);
	expect(fill?.kind === "linear" && fill.stops[1].offset).toBeCloseTo(1 - 60 / 225, 2);
	await page.keyboard.press("Control+z");

	// A double click on the line adds a stop there, which then slides along it.
	const middle = await onCanvas(page, [287.5, 150]);
	await page.mouse.dblclick(middle.x, middle.y);
	await page.waitForTimeout(650);
	fill = await fillOf(page);
	expect(fill?.kind === "linear" && fill.stops.length).toBe(3);
	expect(fill?.kind === "linear" && fill.stops[2].offset).toBeCloseTo(0.5, 2);
	expect(await read(page, (s) => s.pickedStop)).toBe(2);
	await drag(page, [287.5, 150], [220, 150]);
	fill = await fillOf(page);
	expect(fill?.kind === "linear" && fill.stops[2].offset).toBeCloseTo(0.2, 2);

	// Dragged well off the line, the stop is taken out.
	await drag(page, [220, 150], [220, 290]);
	fill = await fillOf(page);
	expect(fill?.kind === "linear" && fill.stops.length).toBe(2);

	// As a radial gradient, the same two handles are its middle and its edge.
	await page.getByRole("switch", { name: "Radial" }).click();
	expect((await fillOf(page))?.kind).toBe("radial");
	await drag(page, [250, 200], [175, 150]);
	fill = await fillOf(page);
	expect(fill?.kind === "radial" && fill.gradientCenter[0]).toBeCloseTo(0.25, 2);
	expect(fill?.kind === "radial" && fill.gradientCenter[1]).toBeCloseTo(0.25, 2);
});
