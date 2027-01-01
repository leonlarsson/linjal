import type { TMetro } from "#/doc/patterns/metro/metroSchema";
import type { TMidCentury } from "#/doc/patterns/midCentury/midCenturySchema";

import { expect, pickPatternKind, read, test } from "./editor";
import { keptPattern, onCleanPatternsPage } from "./patternPages";

test("Heat map and Dither are picked, changed by settings of their own, move, and open in the editor", async ({
	page,
}) => {
	const picture = { v: 3, pattern: { kind: "waves", hasLines: false }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const settings = async () => (await keptPattern(page)).pattern;
	await page.getByText("All", { exact: true }).last().click();

	await pickPatternKind(page, "Lines", "Heat map");
	await page.getByText("Hexes", { exact: true }).click();
	await expect
		.poll(settings)
		.toMatchObject({ kind: "heatmap", heat: { grounds: [{ style: "hexagons" }] } });
	await page.getByRole("button", { name: "Add hotspot" }).click();
	const across = page
		.locator("section")
		.filter({ has: page.getByRole("heading", { name: "Hotspots" }) })
		.getByRole("slider", { name: "Across" });
	await across.focus();
	await page.keyboard.press("ArrowRight");
	await expect
		.poll(settings)
		.toMatchObject({ heat: { points: [{ id: "p1", x: 0.51, y: 0.5, pull: 0.7 }] } });
	await expect(
		page
			.getByRole("group", { name: "Hotspot 1", exact: true })
			.getByRole("slider", { name: "Across" }),
	).toBeVisible();
	const row = page.getByRole("button", { name: "Hotspot 1", exact: true });
	await row.click();
	await expect(row).toHaveAttribute("aria-expanded", "false");
	await expect(across).toHaveCount(0);
	await row.click();
	await expect(across).toBeVisible();
	await expect(
		page
			.getByRole("group", { name: "Ground", exact: true })
			.getByRole("slider", { name: "Ground tint", exact: true }),
	).toBeVisible();
	await expect(page.getByRole("button", { name: "Add connection" })).toBeDisabled();
	await page.getByRole("button", { name: "Add hotspot" }).click();
	await page.getByRole("button", { name: "Add connection" }).click();
	await page.getByText("Wavy", { exact: true }).click();
	await expect
		.poll(settings)
		.toMatchObject({ heat: { connections: [{ pointIds: ["p1", "p2"], route: "wavy" }] } });
	await page.getByRole("button", { name: "Remove hotspot 1" }).click();
	await expect.poll(settings).toMatchObject({ heat: { points: [{ id: "p2" }], connections: [] } });
	await page.getByRole("button", { name: "Remove hotspot 1" }).click();
	await expect.poll(settings).toMatchObject({ heat: { points: [] } });
	// Its own settings say why when they do nothing, and are there only for it.
	await page
		.getByRole("group", { name: "Ground", exact: true })
		.getByRole("button", { name: "None", exact: true })
		.click();
	await expect(page.getByRole("slider", { name: "Cell size" })).toBeDisabled();
	await page.getByRole("button", { name: "Flow", exact: true }).last().click();
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

	await pickPatternKind(page, "Scattered", "Dither");
	await expect(page.getByRole("slider", { name: "Cell size" })).toHaveCount(0);
	await page.getByRole("slider", { name: "Brightness" }).focus();
	await page.keyboard.press("ArrowRight");
	await expect.poll(settings).toMatchObject({ kind: "dither", dither: { brightness: 0.01 } });

	await page.getByRole("button", { name: "Open in editor" }).click();
	await page.waitForURL((url) => url.pathname === "/editor");
	await expect
		.poll(() => read(page, (state) => state.doc.groups.map((group) => group.pattern?.kind)))
		.toEqual(["dither"]);
});

test("Sashiko is pieced from patches under Simple, sewn by settings of its own, and stitches itself", async ({
	page,
}) => {
	const picture = { v: 5, pattern: { kind: "waves", hasLines: false }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const settings = async () => (await keptPattern(page)).pattern;
	await pickPatternKind(page, "Lines", "Sashiko");
	await expect.poll(settings).toMatchObject({ kind: "sashiko", angle: 0 });
	await page.getByRole("slider", { name: "Patches" }).focus();
	await page.keyboard.press("ArrowRight");
	await page.keyboard.press("ArrowRight");
	await expect.poll(settings).toMatchObject({ sashiko: { patchCount: 3 } });
	const madeFor = page.getByRole("group", { name: "Made for Sashiko" });
	await madeFor.getByRole("button", { name: "Mended" }).click();
	await expect.poll(settings).toMatchObject({ colors: expect.arrayContaining(["#22355c"]) });

	await page.getByText("All", { exact: true }).last().click();
	// Its stitches are its own, so a line style has nothing to do; how large mends are waits for some.
	await expect(page.getByRole("slider", { name: "Dash length" })).toBeDisabled();
	await expect(page.getByRole("slider", { name: "Mend size" })).toBeDisabled();
	await page.getByRole("slider", { name: "Mends", exact: true }).focus();
	await page.keyboard.press("ArrowRight");
	await expect(page.getByRole("slider", { name: "Mend size" })).toBeEnabled();
	await page.getByText("Whip", { exact: true }).click();
	await expect
		.poll(settings)
		.toMatchObject({ sashiko: { mends: [{ count: 1 }], seams: [{ style: "whip" }] } });
	await page.getByRole("slider", { name: "Motif count" }).focus();
	await page.keyboard.press("Home");
	await page.keyboard.press("ArrowRight");
	await page.getByRole("button", { name: "List dealt" }).click();
	await expect(page.getByRole("slider", { name: "Motif count" })).toBeDisabled();
	await expect(page.getByRole("combobox", { name: "Style" })).toBeEnabled();
	await page.getByRole("button", { name: "Add motif" }).click();
	await page.getByRole("button", { name: "Remove motif 2" }).click();
	await page.getByRole("slider", { name: "Turn", exact: true }).focus();
	await page.keyboard.press("ArrowRight");
	await expect.poll(settings).toMatchObject({
		sashiko: {
			motifs: [
				{ id: "m1", turn: 0 },
				{ id: "m3", turn: 1 },
			],
		},
	});
	await page.getByRole("button", { name: "Back to dealt" }).click();
	await expect(page.getByRole("combobox", { name: "Style" })).toBeEnabled();
	await page.getByRole("button", { name: "March", exact: true }).last().click();
	await page.getByRole("button", { name: "Flow", exact: true }).last().click();
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

	await page.getByRole("button", { name: "Open in editor" }).click();
	await page.waitForURL((url) => url.pathname === "/editor");
	await expect
		.poll(() => read(page, (state) => state.doc.groups.map((group) => group.pattern?.kind)))
		.toEqual(["sashiko"]);
});

test("Weave is drawn crossing by crossing, by the pointer and the keyboard, takes its colors in order, moves, and opens in the editor", async ({
	page,
}) => {
	const picture = {
		v: 7,
		pattern: { kind: "waves", colors: ["#101010", "#ff0000", "#00ff00"], hasLines: false },
		width: 960,
		height: 540,
	};
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const settings = async () => (await keptPattern(page)).pattern;
	await pickPatternKind(page, "Layers", "Weave");
	await expect.poll(settings).toMatchObject({ kind: "weave", angle: 0 });
	await page
		.getByRole("group", { name: "Made for Weave" })
		.getByRole("button", { name: "Rattan" })
		.click();

	await page.getByRole("combobox", { name: "Style", exact: true }).click();
	await page.getByRole("option", { name: "Own draft" }).click();
	const crossings = page.getByRole("group", { name: "Crossings" }).getByRole("button");
	await expect(crossings).toHaveCount(16);
	const drawn = async () => {
		const weave = (await settings())?.weave as { ownDraft?: string[] } | undefined;

		return weave?.ownDraft?.join(" ");
	};
	await expect(crossings.nth(1)).toHaveAttribute("aria-pressed", "true");
	await crossings.nth(1).click();
	await expect(crossings.nth(1)).toHaveAttribute("aria-pressed", "false");
	await expect.poll(drawn).toBe("1000 0110 0011 1001");
	// A drag turns every crossing it goes over the way the first one went.
	const from = await crossings.nth(4).boundingBox();
	const to = await crossings.nth(7).boundingBox();

	if (!from || !to) {
		throw new Error("No crossings");
	}

	await page.mouse.move(from.x + 5, from.y + 5);
	await page.mouse.down();
	await page.mouse.move(to.x + 5, to.y + 5, { steps: 10 });
	await page.mouse.up();
	await expect.poll(drawn).toBe("1000 1111 0011 1001");
	await expect(page.getByText(/never goes under/)).toBeVisible();
	await page.keyboard.press("ArrowLeft");
	await page.keyboard.press("Space");
	await expect.poll(drawn).toBe("1000 1101 0011 1001");
	await expect(page.getByText(/never goes under/)).toBeHidden();
	await page.getByRole("combobox", { name: "Draft" }).click();
	await page.getByRole("option", { name: "Rosepath" }).click();
	await expect(crossings).not.toHaveCount(16);
	await page.getByRole("combobox", { name: "Draft" }).click();
	await page.getByRole("option", { name: "Custom" }).click();
	await expect.poll(drawn).toBe("1000 1101 0011 1001");

	await page.getByText("All", { exact: true }).last().click();
	await page.getByRole("combobox", { name: "Warp colors" }).click();
	await page.getByRole("option", { name: "Tartan" }).click();
	await expect.poll(settings).toMatchObject({ variant: "own", weave: { warpOrder: "tartan" } });
	// Cane has a structure of its own, so there's nothing to draw.
	await page.getByRole("combobox", { name: "Style", exact: true }).click();
	await page.getByRole("option", { name: "Cane", exact: true }).click();
	await expect(crossings.first()).toBeDisabled();
	await expect(page.getByRole("slider", { name: "Weft width" })).toBeDisabled();
	await page.getByRole("button", { name: "Flow", exact: true }).last().click();
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

	await page.getByRole("button", { name: "Open in editor" }).click();
	await page.waitForURL((url) => url.pathname === "/editor");
	await expect
		.poll(() =>
			read(page, (state) =>
				state.doc.groups.flatMap((group) => (group.pattern ? [group.pattern.kind] : [])),
			),
		)
		.toEqual(["weave"]);
});

test("One line keeps to its room by Thickness, draws a shape, is drawn and taken back, and opens in the editor", async ({
	page,
}) => {
	const picture = { v: 8, pattern: { kind: "waves", hasLines: false }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const settings = async () => (await keptPattern(page)).pattern;
	await pickPatternKind(page, "Lines", "One line");
	await page.getByRole("slider", { name: "Thickness" }).focus();
	await page.keyboard.press("ArrowRight");
	await expect.poll(settings).toMatchObject({ kind: "oneLine", oneLine: { thickness: 0.51 } });
	await page.getByRole("button", { name: "Add shape" }).click();
	await page.getByRole("menuitem", { name: "Heart" }).click();
	await expect.poll(settings).toMatchObject({ oneLine: { focuses: [{ shape: "heart" }] } });

	const madeFor = page.getByRole("group", { name: "Made for One line" });
	const [first] = await madeFor.getByRole("button").all();
	await first.click();
	await expect(first).toHaveAttribute("aria-pressed", "true");

	await page.getByText("All", { exact: true }).last().click();
	// Its own thickness takes Line width's place, and what does nothing yet is left out.
	await expect(page.getByRole("slider", { name: "Thickness", exact: true })).toBeVisible();
	await expect(page.getByRole("slider", { name: "Line width", exact: true })).toHaveCount(0);
	await expect(page.getByRole("slider", { name: "Keys", exact: true })).toHaveCount(0);
	await page.getByRole("combobox", { name: "Style", exact: true }).click();
	await page.getByRole("option", { name: "Keys" }).click();
	await expect(page.getByRole("slider", { name: "Keys", exact: true })).toBeEnabled();
	await expect.poll(settings).toMatchObject({ variant: "keys" });

	// Flow has nothing to run along it until it has pulses; Draw always has the line.
	await expect(page.getByRole("button", { name: "Flow", exact: true }).last()).toBeDisabled();
	await page.getByRole("button", { name: "Draw", exact: true }).click();
	await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
	await expect
		.poll(async () => (await keptPattern(page)).motion?.tracks)
		.toMatchObject([{ property: "oneLine.drawShift" }]);

	await page.getByRole("button", { name: "Pause" }).click();
	await page.getByRole("button", { name: "Open in editor" }).click();
	await page.waitForURL((url) => url.pathname === "/editor");
	await expect
		.poll(() =>
			read(page, (state) =>
				state.doc.groups.flatMap((group) => (group.pattern ? [group.pattern.kind] : [])),
			),
		)
		.toEqual(["oneLine"]);
	const walked = await read(page, (state) => {
		const edges = state.doc.shapes.find(({ name }) => name === "Line")?.edges ?? [];
		const left = new Set(edges);
		let here = edges[0]?.a;

		for (let next = edges[0]; next; ) {
			left.delete(next);
			here = next.a === here ? next.b : next.a;
			const on = [...left].filter(({ a, b }) => a === here || b === here);

			if (on.length > 1) {
				return "it branches";
			}

			next = on[0];
		}

		return edges.length > 20 && left.size === 0 ? "one line" : `${left.size} edges apart`;
	});
	expect(walked).toBe("one line");
});

test("Mid-century's shapes are added, dragged on the picture and taken away", async ({ page }) => {
	const picture = {
		v: 36,
		pattern: { kind: "midCentury", variant: "hills", count: 4, angle: 0 },
		width: 960,
		height: 540,
	};
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const own = async () => (await keptPattern(page)).pattern?.midCentury as TMidCentury;

	await page.getByRole("button", { name: "Add shape" }).click();
	await page.getByRole("menuitem", { name: "Star" }).click();
	// What the style laid out stays, and is a list of one's own from then on.
	await expect.poll(async () => (await own()).dealsPieces).toBe(false);
	const { pieces } = await own();
	const last = pieces[pieces.length - 1];
	expect(last.shape).toBe("star");

	const handle = page.getByRole("button", { name: "Star on the picture" });
	const box = await handle.boundingBox();

	if (!box) {
		throw new Error("The new star has no handle.");
	}

	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 30, { steps: 5 });
	await page.mouse.up();
	await expect
		.poll(async () => (await own()).pieces.find(({ id }) => id === last.id)?.x)
		.toBeGreaterThan(last.x);

	await page.getByRole("button", { name: `Remove star ${pieces.length}` }).click();
	await expect.poll(async () => (await own()).pieces.length).toBe(pieces.length - 1);
});

test("A Metro's hubs are dragged, added and removed, and a line of one's own goes through them", async ({
	page,
}) => {
	const picture = { v: 38, pattern: { kind: "metro", seed: 3 }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const metro = async () =>
		((await keptPattern(page)).pattern as { metro?: Partial<TMetro> } | undefined)?.metro;
	await page.getByText("All", { exact: true }).last().click();

	await page.getByRole("button", { name: "Add hub" }).click();
	await expect.poll(async () => (await metro())?.dealsHubs).toBe(false);
	const many = (await metro())?.hubs?.length ?? 0;
	expect(many).toBeGreaterThan(1);

	await page.getByRole("button", { name: "Add line" }).click();
	await expect.poll(async () => (await metro())?.lines?.[0]?.hubIds).toHaveLength(2);
	await page.getByRole("button", { name: "Go on to another hub" }).click();
	await expect.poll(async () => (await metro())?.lines?.[0]?.hubIds).toHaveLength(3);

	await page.getByRole("button", { name: "Add river" }).click();
	await expect.poll(async () => (await metro())?.rivers).toHaveLength(1);

	await page.getByRole("button", { name: "Place on picture" }).first().click();
	const first = page.getByRole("button", { name: "Hub 1 on the picture" });
	await first.hover();
	const box = await page.getByLabel("The pattern", { exact: true }).boundingBox();
	await page.mouse.down();
	await page.mouse.move((box?.x ?? 0) + 90, (box?.y ?? 0) + 80, { steps: 4 });
	await page.mouse.up();
	await expect.poll(async () => (await metro())?.hubs?.[0]?.x).toBeLessThan(0.2);
	await page.keyboard.press("Delete");
	await expect.poll(async () => (await metro())?.hubs?.length).toBe(many - 1);
	await page.keyboard.press("Escape");
});
