import { expect, test, unfold } from "./editor";
import { keptPattern, onCleanPatternsPage } from "./patternPages";

test("hotspots are placed, moved and removed on the picture itself", async ({ page }) => {
	const picture = { v: 3, pattern: { kind: "heatmap", margin: 60 }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const places = async () => {
		const { pattern } = (await keptPattern(page)) as {
			pattern: { heat?: { points?: { x: number; y: number }[] } };
		};
		const points = pattern.heat?.points ?? [];

		return points.map(({ x, y }) => [Math.round(x * 100), Math.round(y * 100)]);
	};
	await page.getByText("All", { exact: true }).last().click();
	const canvas = page.getByLabel("The pattern", { exact: true });
	// Out of the mode, a click on the picture adds nothing. (Its middle has a handle of its own.)
	await canvas.click({ position: { x: 40, y: 40 } });
	await page.getByRole("button", { name: "Place on picture" }).click();
	await expect(page.getByText("Click the picture to add a hotspot")).toBeVisible();
	const middle = async () => {
		const box = await canvas.boundingBox();

		return [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
	};
	const [x, y] = await middle();
	await page.mouse.click(x, y);
	await expect.poll(places).toEqual([[50, 50]]);
	await page.mouse.click(x + 120, y + 40);
	await expect.poll(async () => (await places()).length).toBe(2);
	const first = page.getByRole("button", { name: "Hotspot 1 on the picture" });
	const second = page.getByRole("button", { name: "Hotspot 2 on the picture" });
	await expect(second).toHaveAttribute("aria-pressed", "true");
	await first.hover();
	await page.mouse.down();
	await page.mouse.move(x - 60, y, { steps: 3 });
	await page.mouse.move(x - 2000, y, { steps: 3 });
	await page.mouse.up();
	await expect.poll(async () => (await places())[0]).toEqual([0, 50]);
	await expect(first).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByRole("button", { name: "Hotspot 1", exact: true })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await page.keyboard.press("Delete");
	await expect(second).toHaveCount(0);
	await expect.poll(async () => (await places()).length).toBe(1);
	// A drag past every handle still moves the picture, and places nothing.
	await page.mouse.move(x - 100, y - 60);
	await page.mouse.down();
	await page.mouse.move(x - 40, y - 60, { steps: 3 });
	await page.mouse.up();
	await page.keyboard.press("Escape");
	await expect(first).toHaveCount(0);
	const place = page.getByRole("button", { name: "Place on picture" });
	await expect(place).toBeVisible();
	expect(await places()).toHaveLength(1);

	// A throw is a new picture to look at, so placing ends by itself.
	for (const name of [/^Shuffle/, /^Remix/]) {
		await place.click();
		await expect(first).toBeVisible();
		await page.getByRole("button", { name }).first().click();
		await expect(first).toHaveCount(0);
	}
});

test("suns and moons are added, put in front of each other, placed on the picture and removed", async ({
	page,
}) => {
	const picture = {
		v: 6,
		pattern: { kind: "ridgelines", ridgelines: { orbs: [{ id: "o1", size: 0.5 }] } },
		width: 960,
		height: 540,
	};
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const orbs = async () => {
		const { pattern } = (await keptPattern(page)) as {
			pattern: { ridgelines?: { orbs?: { id: string; x: number; y: number }[] } };
		};

		return pattern.ridgelines?.orbs ?? [];
	};
	const order = async () => (await orbs()).map((orb) => orb.id);
	await page.getByRole("button", { name: "Search every setting" }).click();
	const search = page.getByRole("textbox", { name: "Search settings" });

	for (const word of ["planet", "moon", "sun"]) {
		await search.fill(word);
		await expect(page.getByRole("button", { name: "Add sun or moon" })).toBeVisible();
		await expect(page.getByRole("slider", { name: "Line width" })).toBeHidden();
	}

	await search.fill("");
	// Left empty, the search gives its row back to the throws, and a click that leaves it still lands.
	await page.getByRole("button", { name: "Add sun or moon" }).click();
	await expect.poll(order).toEqual(["o1", "o2"]);
	const rowOf = (place: number) =>
		page.getByRole("button", { name: `Sun or moon ${place}`, exact: true });
	await expect(rowOf(2)).toHaveAttribute("aria-pressed", "true");
	const grip = page.getByRole("button", { name: "Drag to reorder sun or moon 2" });
	const [from, to] = [await grip.boundingBox(), await rowOf(1).boundingBox()];

	if (!from || !to) {
		throw new Error("the rows aren't there");
	}

	await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
	await page.mouse.down();
	await page.mouse.move(from.x + 4, to.y + to.height / 2, { steps: 6 });
	await page.mouse.up();
	await expect.poll(order).toEqual(["o2", "o1"]);

	await page.getByRole("button", { name: "Place on picture, suns and moons" }).click();
	await expect(page.getByText("Click the picture to add a sun or moon")).toBeVisible();
	const box = await page.getByLabel("The pattern", { exact: true }).boundingBox();
	const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
	await page.mouse.click(x + 40, y);
	await expect.poll(async () => (await orbs()).length).toBe(3);
	const placed = page.getByRole("button", { name: "Sun or moon 3 on the picture" });
	await placed.hover();
	await page.mouse.down();
	await page.mouse.move(x, y, { steps: 4 });
	await page.mouse.up();
	await expect.poll(async () => (await orbs())[2]).toMatchObject({ x: 0.5, y: 0.5 });
	await page.keyboard.press("Delete");
	await expect(placed).toHaveCount(0);
	await page.keyboard.press("Escape");
	await expect.poll(order).toEqual(["o2", "o1"]);
	await page.getByRole("button", { name: "Remove sun or moon 2" }).click();
	await page.getByRole("button", { name: "Remove sun or moon 1" }).click();
	await expect
		.poll(async () => (await keptPattern(page)).pattern)
		.toMatchObject({ ridgelines: { orbs: [] } });
	await page.getByRole("button", { name: "Add sun or moon" }).click();
	await expect(rowOf(1)).toHaveAttribute("aria-pressed", "true");
});

test("peaks and valleys are added, placed on the picture and given their heights there", async ({
	page,
}) => {
	const picture = { v: 6, pattern: { kind: "ridgelines" }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const landforms = async () => {
		const { pattern } = (await keptPattern(page)) as {
			pattern: { ridgelines?: { landforms?: { id: string; height: number; x: number }[] } };
		};

		return pattern.ridgelines?.landforms ?? [];
	};
	await page.getByRole("button", { name: "Add valley" }).click();
	await expect(page.getByRole("button", { name: "Valley 2", exact: true })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await page.getByRole("button", { name: "Place on picture, peaks and valleys" }).click();
	await expect(page.getByText("Click the picture to add a peak")).toBeVisible();
	const box = await page.getByLabel("The pattern", { exact: true }).boundingBox();
	const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
	await page.mouse.click(x + 100, y + 20);
	await expect.poll(async () => (await landforms()).length).toBe(3);
	const tip = page.getByRole("button", { name: "Height of peak 3" });
	await tip.hover();
	await page.mouse.down();
	await page.mouse.move(x + 100, y + 90, { steps: 6 });
	await page.mouse.up();
	await expect.poll(async () => (await landforms())[2].height).toBeLessThan(0);
	await expect(page.getByRole("button", { name: "Valley 3 on the picture" })).toBeVisible();
	await page.keyboard.press("Delete");
	await expect.poll(async () => (await landforms()).map((one) => one.id)).toEqual(["p1", "p2"]);
	await page.keyboard.press("Escape");
	await page.getByRole("button", { name: "Remove peak 1" }).click();
	await expect.poll(async () => (await landforms()).map((one) => one.id)).toEqual(["p2"]);
});

test("a low wave is dragged on the picture from where others lie too, and goes alone", async ({
	page,
}) => {
	const pattern = { kind: "ridgelines", variant: "waves", height: 0.05 };
	const picture = { v: 14, pattern, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const waves = async () => {
		const kept = (await keptPattern(page)) as {
			pattern: {
				ridgelines?: { waves?: { id: string; x: number; y: number; height: number }[] };
			};
		};

		return kept.pattern.ridgelines?.waves ?? [];
	};
	await unfold(page, /^Waves/);
	await page.getByRole("button", { name: "Place on picture, waves" }).click();
	// Its height's handle keeps off it, however low it is.
	await page.getByRole("button", { name: "Wave 3 on the picture" }).hover();
	const handle = await page.getByRole("button", { name: "Wave 3 on the picture" }).boundingBox();
	await page.mouse.down();
	await page.mouse.move((handle?.x ?? 0) - 120, (handle?.y ?? 0) + 60, { steps: 6 });
	await page.mouse.up();
	await expect.poll(async () => (await waves())[2]?.x).toBeLessThan(0.45);
	const [first, second, third] = await waves();
	expect([first.x, first.y]).toEqual([second.x, second.y]);
	expect(first.x).toBe(0.5);
	expect(third.height).toBeGreaterThan(0);
});

test("on a tall picture a Guilloche's rosette goes where it's clicked, and its ribbon bends where it's dragged", async ({
	page,
}) => {
	const pattern = { kind: "guilloche", size: 14 };
	const picture = { v: 10, pattern, width: 540, height: 960 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const kept = async () => {
		type TPlaces = { x: number; y: number }[];
		const { pattern } = (await keptPattern(page)) as {
			pattern: { guilloche?: { rosettes: TPlaces; ribbons: { points: TPlaces }[] } };
		};

		return pattern.guilloche;
	};
	const box = await page.getByLabel("The pattern", { exact: true }).boundingBox();
	const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
	const centerOf = async (name: string) => {
		const handle = await page.getByRole("button", { name }).boundingBox();

		return [
			(handle?.x ?? 0) + (handle?.width ?? 0) / 2,
			(handle?.y ?? 0) + (handle?.height ?? 0) / 2,
		];
	};
	await page.getByRole("button", { name: "Place on picture, rosettes" }).click();
	await page.mouse.click(x - 60, y - 140);
	await expect.poll(async () => (await kept())?.rosettes.length).toBe(3);
	const [atX, atY] = await centerOf("rosette 3 on the picture");
	expect(Math.hypot(atX - x + 60, atY - y + 140)).toBeLessThan(3);
	await page.getByRole("button", { name: "Done", exact: true }).click();

	await page.getByRole("button", { name: "All", exact: true }).click();
	await page.getByRole("button", { name: "Place on picture, ribbons" }).click();
	const bend = page.getByRole("button", { name: "Bend in chain ribbon 3 on the picture" });
	await bend.hover();
	await page.mouse.down();
	await page.mouse.move(x + 90, y + 30, { steps: 5 });
	await page.mouse.up();
	const [toX, toY] = await centerOf("Bend in chain ribbon 3 on the picture");
	expect(Math.hypot(toX - x - 90, toY - y - 30)).toBeLessThan(3);
	await page.getByRole("button", { name: "Undo", exact: true }).click();
	await expect.poll(async () => (await kept())?.ribbons[0].points.length ?? 5).toBe(5);
	expect((await kept())?.rosettes).toHaveLength(3);
});

test("a plant whose tip lies on its root is still moved by its root on the picture", async ({
	page,
}) => {
	const plant = { id: "p1", x: 0.5, y: 0.5, tipX: 0.5, tipY: 0.5 };
	const pattern = {
		kind: "botanical",
		variant: "meadow",
		size: 90,
		botanical: { plants: [plant] },
	};
	const picture = { v: 15, pattern, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const root = async () => {
		const { pattern } = (await keptPattern(page)) as {
			pattern: { botanical?: { plants?: { x: number; y: number }[] } };
		};
		const { x = 0, y = 0 } = pattern.botanical?.plants?.[0] ?? {};

		return [x, y];
	};
	await page.getByRole("button", { name: "Place on picture, plants" }).click();
	const box = await page.getByLabel("The pattern", { exact: true }).boundingBox();
	const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x - 160, y + 60, { steps: 5 });
	await page.mouse.up();
	await expect.poll(async () => (await root())[0]).toBeLessThan(0.45);
	expect((await root())[1]).toBeGreaterThan(0.52);
});

test("the arrow keys move a plant's tip any way on the picture, and a peak's up and down", async ({
	page,
}) => {
	const plant = { id: "p1", x: 0.3, y: 0.7, tipX: 0.6, tipY: 0.4 };
	const peak = { id: "p1", x: 0.5, y: 0.5, height: 0.6 };
	const placing = async (pattern: object, list: string) => {
		const picture = { v: 15, pattern, width: 960, height: 540 };
		await page.goto("about:blank");
		await page.goto(
			`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`,
		);
		await onCleanPatternsPage(page);
		await page.getByRole("button", { name: `Place on picture, ${list}` }).click();
	};
	const kept = async () =>
		(await keptPattern(page)).pattern as Record<string, Record<string, object[]>>;
	await placing(
		{ kind: "botanical", variant: "meadow", size: 90, botanical: { plants: [plant] } },
		"plants",
	);
	await page.getByRole("button", { name: "Tip of peony 1" }).focus();
	const { x, y } = plant;
	await page.keyboard.press("ArrowRight");
	await page.keyboard.press("ArrowDown");
	await expect
		.poll(async () => (await kept()).botanical.plants[0])
		.toMatchObject({ x, y, tipX: 0.605, tipY: 0.405 });
	await page.keyboard.press("ArrowLeft");
	await page.keyboard.press("ArrowUp");
	await expect
		.poll(async () => (await kept()).botanical.plants[0])
		.toMatchObject({ x, y, tipX: 0.6, tipY: 0.4 });

	await placing(
		{ kind: "ridgelines", variant: "range", ridgelines: { landforms: [peak] } },
		"peaks and valleys",
	);
	await page.getByRole("button", { name: "Height of peak 1" }).focus();
	await page.keyboard.press("ArrowRight");
	await page.keyboard.press("ArrowUp");
	const placed = async () =>
		(await kept()).ridgelines.landforms[0] as { x: number; y: number; height: number };
	await expect.poll(async () => (await placed()).height).toBeGreaterThan(0.6);
	expect(await placed()).toMatchObject({ x: 0.5, y: 0.5 });
});

test("a bloom of petals is dragged on the picture, and another is added", async ({ page }) => {
	const picture = { v: 37, pattern: { kind: "petals" }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	const blooms = async () =>
		((await keptPattern(page)).pattern?.petals as { blooms: { x: number }[] } | undefined)?.blooms;
	const handle = page.getByRole("button", { name: "Bloom on the picture" });
	const box = await handle.boundingBox();
	const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 120, y + 40, { steps: 5 });
	await page.mouse.up();
	await expect.poll(async () => (await blooms())?.[0]?.x ?? 0).toBeGreaterThan(0.55);

	await unfold(page, /^Blooms/);
	await page.getByRole("button", { name: "Add bloom" }).click();
	await expect.poll(async () => (await blooms())?.length).toBe(2);
});
