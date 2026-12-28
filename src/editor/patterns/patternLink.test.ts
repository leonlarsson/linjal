import { describe, expect, it } from "vitest";

import { checkDoc } from "#/doc/checking/check";
import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { FinishesSchema, FinishSchema } from "#/doc/finishes/finishSchema";
import { finishSettingsOf, newFinish } from "#/doc/finishes/finishSettings";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { partsOfStyle } from "#/doc/patterns/guilloche/guillocheLook";
import { randomPatternFor } from "#/doc/patterns/holds";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import { PATTERN_MOTIONS } from "#/doc/patterns/motion/presets";
import { startingTune } from "#/doc/patterns/motion/usingPresets";
import { randomPattern } from "#/doc/patterns/random";
import { ownPatch, ownSettingsOf } from "#/doc/patterns/settings/ownSettings";
import { startingSettingsOf } from "#/doc/patterns/settings/simple";
import { whyNoRepeat } from "#/doc/patterns/shared/repeats";
import { agentIndex, EXAMPLE_PATTERN } from "#/lib/agentGuide";

import {
	DEFAULT_GRID,
	docOfPicture,
	gridTilesOf,
	MOST_PICTURE_SIDE,
	PATTERN_LINK_VERSION,
	patternFromLink,
	patternToLink,
	remixedGrid,
	shuffledGrid,
	tileAloneOf,
	tileSettingsOf,
	wholeSizeOf,
} from "./patternLink";

const FALLBACK = { settings: DEFAULT_PATTERN, grid: DEFAULT_GRID, width: 1920, height: 1080 };

describe("a pattern in a link", () => {
	it("comes back as it went in, whatever its settings", () => {
		for (let seed = 1; seed <= 20; seed++) {
			const grid = { ...DEFAULT_GRID, enabled: seed % 2 === 0, columns: 1 + (seed % 6), seed };
			const picture = { settings: randomPattern(seed), grid, width: 800 + seed, height: 600 };
			const link = patternToLink(picture);
			expect(link).toMatch(/^[\w-]+$/);
			expect(patternFromLink(`#${link}`, FALLBACK)).toEqual(picture);
		}
	});

	it("says nothing of a weave's other finishes until it has one", () => {
		const settings = randomPattern(3, "weave");
		const picture = { ...FALLBACK, settings };
		const said = (link: string) => JSON.parse(atob(link.replace(/-/g, "+").replace(/_/g, "/")));
		const plain = patternToLink(picture);
		expect(Object.keys(said(plain).pattern.weave)).not.toContain("finishes");
		expect(patternFromLink(`#${plain}`, FALLBACK)).toEqual(picture);
		const finishes = [{ ...settings.weave.finishes[0], share: 0.1 }];
		const spun = { ...picture, settings: { ...settings, weave: { ...settings.weave, finishes } } };
		expect(patternFromLink(`#${patternToLink(spun)}`, FALLBACK)).toEqual(spun);
	});

	it("has a guilloche's parts by its style where it names none, and none where it says so", () => {
		const opened = (guilloche?: object) => {
			const pattern = { kind: "guilloche", variant: "dial", ...(guilloche && { guilloche }) };
			const link = btoa(JSON.stringify({ v: PATTERN_LINK_VERSION, pattern }));

			return patternFromLink(link, FALLBACK)?.settings.guilloche;
		};
		const { fields, ribbons, rosettes, borders } = partsOfStyle("dial");
		expect(opened()).toMatchObject({ fields, ribbons, rosettes, borders });
		expect(opened({ swell: 0.5 })).toMatchObject({ swell: 0.5, rosettes });
		expect(opened({ rosettes: [] })).toMatchObject({ rosettes: [], ribbons: [] });
	});

	it.each(PATTERN_KINDS)("keeps every setting only $id goes by, whatever it's set to", ({ id }) => {
		const start = startingSettingsOf(id);

		for (const one of ownSettingsOf(id)) {
			const values =
				one.type === "number"
					? [one.min / (one.by ?? 1), one.max / (one.by ?? 1)]
					: one.type === "choice"
						? one.options.map((option) => option.value)
						: one.type === "color"
							? [null, one.autoColor]
							: [true, false];

			for (const value of values) {
				const settings = { ...start, ...ownPatch(start, one.path, value) };
				const picture = { settings, grid: DEFAULT_GRID, width: 960, height: 540 };
				const read = patternFromLink(`#${patternToLink(picture)}`, FALLBACK);
				expect(read, `${one.path} ${value}`).toEqual(picture);
			}
		}
	});

	it("is nothing when the link holds none, and stays within what a picture can be", () => {
		expect(patternFromLink("", FALLBACK)).toBeNull();
		expect(patternFromLink("#not a pattern", FALLBACK)).toBeNull();
		expect(patternFromLink(`#${btoa('{"pattern":{"kind":"nonsense"}}')}`, FALLBACK)).toBeNull();
		// Settings a link leaves out take their defaults, and a size out of range is brought in.
		const held = patternFromLink(
			`#${btoa('{"pattern":{"kind":"waves"},"width":99999,"height":2}')}`,
			FALLBACK,
		);
		expect(held?.settings).toEqual({ ...DEFAULT_PATTERN, kind: "waves" });
		expect(held).toMatchObject({ width: MOST_PICTURE_SIDE, height: 16 });
	});

	it("opens at the size it asks for, up to 8K, and keeps its shape past that", () => {
		const sizeOf = (width: number, height: number) => {
			const { settings, grid } = FALLBACK;
			const read = patternFromLink(patternToLink({ settings, grid, width, height }), FALLBACK);

			return read && [read.width, read.height];
		};
		expect(sizeOf(7680, 4320)).toEqual([7680, 4320]);
		expect(sizeOf(15360, 8640)).toEqual([8192, 4608]);
		expect(sizeOf(4500, 9000)).toEqual([4096, 8192]);
	});

	// Four grids of twenty patterns, which a busy computer takes its time over.
	it("makes a grid of random patterns, one to a tile, each inside its tile", {
		timeout: 20_000,
	}, () => {
		const grid = { ...DEFAULT_GRID, enabled: true, columns: 5, rows: 4, gap: 20 };
		const doc = docOfPicture({ settings: DEFAULT_PATTERN, grid, width: 1000, height: 800 });
		// A pattern may have groups of its own inside it.
		const tiles = doc.groups.filter((group) => group.parentId === null);
		expect(tiles).toHaveLength(20);
		expect(new Set(doc.groups.map((group) => group.id)).size).toBe(doc.groups.length);
		expect(new Set(doc.shapes.map((shape) => shape.id)).size).toBe(doc.shapes.length);

		for (const group of tiles) {
			const box = group.pattern?.box;
			expect(box && box.minX >= 20 && box.maxX <= 980 && box.minY >= 20 && box.maxY <= 780).toBe(
				true,
			);
		}

		// The same seed is the same picture, and another seed another.
		const kinds = (seed: number) =>
			docOfPicture({ settings: DEFAULT_PATTERN, grid: { ...grid, seed }, width: 1000, height: 800 })
				.groups.map((group) => `${group.pattern?.kind}${group.pattern?.seed}`)
				.join();
		expect(kinds(3)).toBe(kinds(3));
		expect(kinds(3)).not.toBe(kinds(4));
	});

	it("takes a tile alone at the size it has in its tile, grown to the picture", () => {
		const grid = { ...DEFAULT_GRID, enabled: true, columns: 6, rows: 6, gap: 0 };
		const picture = { settings: DEFAULT_PATTERN, grid, width: 1200, height: 1200 };
		const [tile] = gridTilesOf(picture);
		const alone = tileAloneOf(picture, 0);
		// A tile is a sixth of the picture across, so what's in it is six times larger alone.
		expect(alone.size).toBe(Math.round(tile.size * 6));
		expect(alone.kind).toBe(tile.kind);
		expect(alone.seed).toBe(tile.seed);
	});

	it("sizes a grid by the whole picture or by each tile", () => {
		const grid = { ...DEFAULT_GRID, enabled: true, columns: 3, rows: 2, gap: 10 };
		const picture = { settings: DEFAULT_PATTERN, grid, width: 400, height: 300 };
		expect(wholeSizeOf(picture)).toEqual({ width: 400, height: 300 });
		const each = { ...picture, grid: { ...grid, sizesEachTile: true } };
		expect(wholeSizeOf(each)).toEqual({ width: 3 * 400 + 4 * 10, height: 2 * 300 + 3 * 10 });
		const [tile] = gridTilesOf(each);
		expect([tile.box.maxX - tile.box.minX, tile.box.maxY - tile.box.minY]).toEqual([400, 300]);
		expect(docOfPicture(each).width).toBe(1240);
		// One pattern alone is the size given, whatever the grid says.
		expect(wholeSizeOf({ ...each, grid: { ...each.grid, enabled: false } }).width).toBe(400);
	});
});

describe("finishes in a link", () => {
	it.each(FinishSchema.options.map(({ shape }) => shape.kind.value))(
		"come back as they were, with every choice there is: %s",
		(kind) => {
			const finish = newFinish([], kind);
			const chosen = finishSettingsOf(finish, true).flatMap((setting) =>
				setting.type === "choice"
					? setting.options.map(({ value }) => ({ ...finish, [setting.path]: value }))
					: [],
			);

			for (const finishes of [finish, ...chosen].map((one) => FinishesSchema.parse([one]))) {
				const picture = { ...FALLBACK, settings: { ...DEFAULT_PATTERN, finishes } };
				const read = patternFromLink(patternToLink(picture), FALLBACK);
				expect(read?.settings.finishes, JSON.stringify(finishes)).toEqual(finishes);
			}
		},
	);
});

describe("colors in a link from elsewhere", () => {
	const linkOf = (held: object) => Buffer.from(JSON.stringify(held)).toString("base64url");

	it("are read as CSS writes them, for every kind", () => {
		const looks = { size: 90, hasLines: true, seed: 3 };

		for (const { id: kind } of PATTERN_KINDS) {
			const written = { kind, ...looks, colors: ["#123", "red", "#fff", "rgb(0, 0, 255)"] };
			const stored = { kind, ...looks, colors: ["#112233", "#ff0000", "#ffffff", "#0000ff"] };
			const size = { v: PATTERN_LINK_VERSION, width: 320, height: 240 };
			const read = patternFromLink(
				linkOf({ ...size, pattern: { ...written, lineColor: "#0f0" } }),
				FALLBACK,
			);
			expect(read, kind).toEqual(
				patternFromLink(
					linkOf({ ...size, pattern: { ...stored, lineColor: "#00ff00" } }),
					FALLBACK,
				),
			);
			expect(read && buildDisplayList(docOfPicture(read), 0).groups.length, kind).toBeGreaterThan(
				0,
			);
		}
	});

	it("are read wherever a link has one", () => {
		const read = patternFromLink(
			linkOf({
				v: PATTERN_LINK_VERSION,
				pattern: {
					kind: "waves",
					margin: 20,
					marginPaint: { kind: "solid", color: "#eee" },
					borders: [{ color: "gold" }],
				},
				grid: {
					backgroundColor: "white",
					ownTiles: { 1: { kind: "rings", colors: ["#000", "#f00"] } },
				},
				motion: {
					duration: 2,
					tracks: [
						{
							property: "colors.0",
							keys: [
								{ id: "a", time: 0, value: "#000" },
								{ id: "b", time: 1, value: "red" },
							],
						},
					],
				},
			}),
			FALLBACK,
		);
		expect(read?.settings.marginPaint).toEqual({ kind: "solid", color: "#eeeeee" });
		expect(read?.settings.borders[0].color).toBe("#ffd700");
		expect(read?.grid.backgroundColor).toBe("#ffffff");
		expect(read?.grid.ownTiles[1].colors).toEqual(["#000000", "#ff0000"]);
		expect(read?.motion?.tracks[0].keys.map((key) => key.value)).toEqual(["#000000", "#ff0000"]);
	});
});

describe("a link's version", () => {
	it("is written into every new link, which comes back as it went in", () => {
		const picture = { ...FALLBACK, settings: { ...DEFAULT_PATTERN, kind: "chevrons" as const } };
		const link = patternToLink(picture);
		expect(JSON.parse(atob(link.replace(/-/g, "+").replace(/_/g, "/"))).v).toBe(
			PATTERN_LINK_VERSION,
		);
		expect(patternFromLink(`#${link}`, FALLBACK)).toEqual(picture);
	});
});

describe("the agents' guide", () => {
	it("writes its example link for this version of the generator", () => {
		expect(EXAMPLE_PATTERN.v).toBe(PATTERN_LINK_VERSION);
	});

	it("says how large a picture can be", () => {
		expect(agentIndex("https://linjal.app", [], [])).toContain(
			`in pixels, 16 to ${MOST_PICTURE_SIDE}`,
		);
	});
});

describe("links from before Chevrons changed (version 0)", () => {
	// As links were written then, and as older copies of other apps still write them: every
	// setting but `colorShares`, which came after, and no `v`.
	const { colorShares: _left, ...settingsThen } = DEFAULT_PATTERN;
	const linkOf = (held: object) =>
		btoa(JSON.stringify(held)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
	const opened = (held: object) => patternFromLink(linkOf(held), FALLBACK)?.settings;
	const chevronsThen = { ...settingsThen, kind: "chevrons", size: 60, variant: "" };

	it("draw their Chevrons as they were, in the Classic style", () => {
		expect(opened({ pattern: chevronsThen, width: 800, height: 600 })?.variant).toBe("classic");
	});

	it("leave links that say a version, or have shares, as they are", () => {
		expect(opened({ v: 1, pattern: chevronsThen })?.variant).toBe("");
		expect(opened({ pattern: { ...chevronsThen, colorShares: [] } })?.variant).toBe("");
		expect(
			opened({ pattern: { ...chevronsThen, variant: "down", colorShares: [] } })?.variant,
		).toBe("down");
	});

	it("leave Up and Down as they are, which only the new Chevrons have", () => {
		expect(opened({ pattern: { ...chevronsThen, variant: "down" } })?.variant).toBe("down");
		expect(opened({ pattern: { ...chevronsThen, variant: "up" } })?.variant).toBe("up");
	});

	it("leave every other kind as it is", () => {
		expect(opened({ pattern: { ...settingsThen, kind: "stripes" } })?.variant).toBe("");
	});
});

describe("a tile that repeats", () => {
	it("says so in its link, and any other pattern's link is as it always was", () => {
		const heldBy = (link: string) => JSON.parse(Buffer.from(link, "base64url").toString()).pattern;
		const plain = heldBy(patternToLink(FALLBACK));
		expect(plain).not.toHaveProperty("repeats");
		expect(plain).not.toHaveProperty("repeatLayout");
		const settings = { ...DEFAULT_PATTERN, repeats: true, repeatLayout: "halfDrop" as const };
		const picture = { ...FALLBACK, settings, width: 512, height: 512 };
		const link = patternToLink(picture);
		expect(heldBy(link)).toMatchObject({ repeats: true, repeatLayout: "halfDrop" });
		expect(patternFromLink(link, FALLBACK)).toMatchObject(picture);
	});

	it("is what a program's link asks for by the guide's own words", () => {
		const guide = agentIndex("https://example.com", [], []);
		expect(guide).toContain('`"repeats": true`');
		const asked = { v: 4, pattern: { kind: "scales", repeats: true }, width: 512, height: 512 };
		const link = Buffer.from(JSON.stringify(asked)).toString("base64url");
		const { settings, width, height } = patternFromLink(link, FALLBACK) ?? FALLBACK;
		expect([settings.repeats, settings.repeatLayout, width, height]).toEqual([
			true,
			"straight",
			512,
			512,
		]);
	});

	it("stays one, laid as it was, through every throw", () => {
		const { repeats, repeatLayout } = { repeats: true, repeatLayout: "brick" as const };

		for (let i = 0; i < 40; i++) {
			const thrown = randomPatternFor({ repeats, repeatLayout }, i * 977);
			expect(thrown).toMatchObject({ repeats, repeatLayout });
			expect(whyNoRepeat(thrown), thrown.kind).toBeNull();
		}

		// Remix keeps its kind, and stays off the older styles of it that can't.
		for (let i = 0; i < 60; i++) {
			expect(whyNoRepeat(randomPatternFor({ repeats, repeatLayout }, i, "contours"))).toBeNull();
		}

		expect(randomPatternFor({ repeats, repeatLayout }, 1, "penrose").kind).toBe("penrose");
		expect(randomPatternFor({ repeats: false, repeatLayout: "straight" }, 1).repeats).toBe(false);
	});
});

describe("a grid's throws", () => {
	// Of older kinds, so that a new one that keeps more than its seed when shuffled isn't dealt here.
	const grid = { ...DEFAULT_GRID, enabled: true, columns: 3, rows: 2, kindsAsOf: 18 };
	it("remix every tile, each keeping its kind", () => {
		const remixed = remixedGrid({ ...FALLBACK, grid }, 42);

		for (let index = 0; index < 6; index++) {
			const before = tileSettingsOf(grid, index);
			const after = tileSettingsOf(remixed, index);
			expect(after.kind).toBe(before.kind);
			expect(after).not.toEqual(before);
		}
	});

	it("shuffle every tile, keeping all but its seed", () => {
		const shuffled = shuffledGrid({ ...FALLBACK, grid });

		for (let index = 0; index < 6; index++) {
			const before = tileSettingsOf(grid, index);
			expect(tileSettingsOf(shuffled, index)).toEqual({ ...before, seed: before.seed + 1 });
		}
	});
});

describe("a pattern that moves", () => {
	it("is a document whose pattern group's settings have keyframes, which checks clean", () => {
		const settings = {
			...DEFAULT_PATTERN,
			kind: "contours" as const,
			hasLines: true,
			lineStyle: "dashed" as const,
		};
		const march = PATTERN_MOTIONS.find((one) => one.id === "march");
		const motion = {
			duration: 3,
			tracks: march ? [march.trackFor(settings, 3, startingTune(march, settings))] : [],
		};
		const doc = docOfPicture({ settings, grid: DEFAULT_GRID, width: 400, height: 300, motion });
		expect(doc.animation.duration).toBe(3);
		expect(doc.animation.tracks.map((track) => track.property)).toEqual(["pattern.lineDashOffset"]);
		expect(doc.animation.tracks[0].shapeId).toBe(doc.groups[0].id);
		const report = checkDoc(doc);
		expect(report.errors).toEqual([]);
		expect(report.warnings).toEqual([]);
	});
});

describe("a moving pattern's link", () => {
	it("carries its motion, and a still one's link is as it always was", () => {
		const settings = { ...DEFAULT_PATTERN, kind: "bubbles" as const };
		const cycle = PATTERN_MOTIONS.find((one) => one.id === "cycle");
		const motion = {
			duration: 6,
			tracks: cycle ? [cycle.trackFor(settings, 6, startingTune(cycle, settings))] : [],
		};
		const picture = { ...FALLBACK, settings, motion };
		expect(patternFromLink(patternToLink(picture), FALLBACK)?.motion).toEqual(motion);
		const still = { ...FALLBACK, settings };
		expect(patternToLink({ ...still, motion: { duration: 4, tracks: [] } })).toBe(
			patternToLink(still),
		);
		expect(patternFromLink(patternToLink(still), FALLBACK)?.motion).toBeUndefined();
		// A motion that can't be read is left out, and the pattern still opens.
		const held = JSON.parse(atob(patternToLink(still).replace(/-/g, "+").replace(/_/g, "/")));
		const broken = btoa(JSON.stringify({ ...held, motion: { tracks: "no" } }));
		expect(patternFromLink(broken, FALLBACK)?.motion).toBeUndefined();
		expect(patternFromLink(broken, FALLBACK)?.settings.kind).toBe("bubbles");
	});
});
