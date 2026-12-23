import { describe, expect, it } from "vitest";

import { lightnessOf } from "#/lib/color";
import type { TVec } from "#/lib/math";

import { piecesOf, threadsOn } from "./patternCloth";
import { type IMotif, type IMotifLine, MOTIF_IDS, motifOf } from "./patternMotifs";
import { PATTERN_MOTIONS } from "./patternMotion";
import {
	changedUnderAll,
	makePattern,
	patternKindOf,
	randomPattern,
	startingSettingsOf,
	type TPatternOptions,
	whyLineStyleIsOff,
	withKind,
	withPatternRemade,
} from "./patterns";
import { SashikoSchema, type TShape } from "./schema";
import { topologyOf } from "./topology";

const BOX = { minX: 0, minY: 0, maxX: 720, maxY: 480 };
const STYLES = (patternKindOf("sashiko").variants ?? []).map((one) => one.value);

type TSettings = Omit<TPatternOptions, "box">;

const settingsOf = (
	patch: Partial<Omit<TSettings, "sashiko">> = {},
	own: Partial<TSettings["sashiko"]> = {},
): TSettings => {
	const start = startingSettingsOf("sashiko");
	return { ...start, ...patch, sashiko: { ...start.sashiko, ...own } };
};

/** The settings of its own that lists of these make. */
const listsOf = (
	lists: {
		[list in "motifs" | "seams" | "hems" | "mends" | "stripes"]?: { id: string }[];
	},
): Partial<TSettings["sashiko"]> => {
	const made = SashikoSchema.parse(lists);
	return Object.fromEntries(Object.keys(lists).map((name) => [name, made[name as "motifs"]]));
};
const mendsOf = (count: number, more: object = {}) =>
	listsOf({ mends: [{ id: "m1", count, ...more } as { id: string }] });
const hemOf = (rowCount: number) => listsOf({ hems: [{ id: "h1", rowCount } as { id: string }] });
const seamOf = (style: string) => listsOf({ seams: [{ id: "s1", style } as { id: string }] });

/** Sewn as if by machine, so lengths and places can be measured. */
const EVEN = { lengthVariation: 0, wobble: 0, slack: 0 };

const shapesOf = (settings: TSettings) => makePattern({ ...settings, box: BOX }).shapes;

const endsOf = ({ points, edges }: TShape): [TVec, TVec][] => {
	const byId = new Map(points.map((point) => [point.id, point]));
	return edges.map(({ a, b }) => {
		const [from, to] = [byId.get(a), byId.get(b)];
		return [
			[from?.x ?? Number.NaN, from?.y ?? Number.NaN],
			[to?.x ?? Number.NaN, to?.y ?? Number.NaN],
		];
	});
};

/** Every stitch, from the start of its thread to its end (its round ends left out). */
const stitchesOf = (settings: TSettings) =>
	shapesOf(settings)
		.filter((shape) => /^Thread \d/.test(shape.name))
		.flatMap(endsOf);

const lengthOf = ([a, b]: [TVec, TVec]) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Every shape's places, color and how it's stroked, to a thousandth of a px. */
const drawn = (settings: TSettings) =>
	JSON.stringify(
		shapesOf(settings).map(({ points, edges, fill, stroke }) => ({
			points: points.map(({ x, y }) => [x, y]),
			handles: edges.map(({ handleA, handleB }) => [handleA, handleB]),
			fill,
			stroke,
		})),
		(_, value) => (typeof value === "number" ? Math.round(value * 1000) / 1000 + 0 : value),
	);

// ---- What no motif may hold

/** Places close along lines, found again by where they are. */
const placesAlong = (lines: IMotifLine[], [u, v]: IMotif["repeat"], reach: number) => {
	const places: TVec[] = [];
	const step = 0.02;
	for (let i = -reach; i <= reach; i++) {
		for (let j = -reach; j <= reach; j++) {
			for (const { spots } of lines) {
				spots.slice(1).forEach((to, k) => {
					const from = spots[k];
					const pieces = Math.max(
						Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / step),
						1,
					);
					for (let piece = 0; piece <= pieces; piece++) {
						const at = piece / pieces;
						places.push([
							from[0] + (to[0] - from[0]) * at + u[0] * i + v[0] * j,
							from[1] + (to[1] - from[1]) * at + u[1] * i + v[1] * j,
						]);
					}
				});
			}
		}
	}
	return places;
};

/** Asks whether there's a line at a place, from the places along all of them. */
const asksWhere = (places: TVec[]) => {
	const cell = 0.025;
	const found = new Map<number, TVec[]>();
	const keyOf = (cx: number, cy: number) => cx * 100_003 + cy;
	for (const at of places) {
		const key = keyOf(Math.floor(at[0] / cell), Math.floor(at[1] / cell));
		const here = found.get(key);
		if (here) {
			here.push(at);
		} else {
			found.set(key, [at]);
		}
	}
	return ([x, y]: TVec) => {
		const [cx, cy] = [Math.floor(x / cell), Math.floor(y / cell)];
		for (let dx = -1; dx <= 1; dx++) {
			for (let dy = -1; dy <= 1; dy++) {
				const here = found.get(keyOf(cx + dx, cy + dy));
				if (here?.some((at) => Math.hypot(at[0] - x, at[1] - y) < 0.022)) {
					return true;
				}
			}
		}
		return false;
	};
};

/**
 * Whether what's round a place looks the same a quarter turned, but not flipped over any line
 * through it: a hooked cross, or anything that could be taken for one.
 */
const isHookedAt = (middle: TVec, near: TVec[], radius: number, isThere: (at: TVec) => boolean) => {
	const inside = near.filter(([x, y]) => Math.hypot(x, y) < radius);
	const isAt = ([x, y]: TVec) => isThere([x + middle[0], y + middle[1]]);
	if (inside.length < 12 || !inside.every(([x, y]) => isAt([-y, x]))) {
		return false;
	}
	for (let degrees = 0; degrees < 90; degrees++) {
		const twice = (degrees * Math.PI) / 90;
		const [cos, sin] = [Math.cos(twice), Math.sin(twice)];
		if (inside.every(([x, y]) => isAt([x * cos + y * sin, x * sin - y * cos]))) {
			return false;
		}
	}
	return true;
};

/** Where a motif could have a middle to turn round: its lines' ends and middles, and all it repeats by. */
const middlesOf = ({ lines, repeat: [u, v] }: IMotif) => {
	const middles = new Map<string, TVec>();
	const add = (at: TVec) => middles.set(at.map((one) => one.toFixed(3)).join(","), at);
	for (const { spots } of lines) {
		add(spots[0]);
		add(spots[spots.length - 1]);
		const [a, b] = [spots[0], spots[spots.length - 1]];
		add([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
	}
	for (let i = 0; i < 8; i++) {
		for (let j = 0; j < 8; j++) {
			add([(u[0] * i + v[0] * j) / 8, (u[1] * i + v[1] * j) / 8]);
		}
	}
	return [...middles.values()];
};

const hooksIn = (motif: IMotif) => {
	const across = Math.min(Math.hypot(...motif.repeat[0]), Math.hypot(...motif.repeat[1]));
	const radii = [0.18, 0.26, 0.36, 0.5, 0.7].map((share) => share * Math.max(across, 0.4));
	const reach = Math.ceil((radii[radii.length - 1] + 1) / across);
	// All of it, and each sort of line alone, since threads can take their colors by those.
	const parts = [...new Set(motif.lines.map((one) => one.part))];
	const sets = [
		motif.lines,
		...(parts.length > 1
			? parts.map((part) => motif.lines.filter((one) => one.part === part))
			: []),
	];
	const middles = middlesOf(motif);
	const furthest = radii[radii.length - 1];
	return sets.flatMap((lines) => {
		const places = placesAlong(lines, motif.repeat, reach);
		const isThere = asksWhere(places);
		return middles.filter((middle) => {
			const near = places
				.filter(([x, y]) => Math.hypot(x - middle[0], y - middle[1]) < furthest)
				.map(([x, y]): TVec => [x - middle[0], y - middle[1]]);
			return radii.some((radius) => isHookedAt(middle, near, radius, isThere));
		});
	});
};

describe("Sashiko's motifs", () => {
	it("have no place a quarter turn leaves as it was but a flip doesn't", {
		timeout: 60_000,
	}, () => {
		// What's looked for is found where it is: four hooked arms.
		const arms = [0, 1, 2, 3].map((turn): IMotifLine => {
			const [cos, sin] = [Math.cos((turn * Math.PI) / 2), Math.sin((turn * Math.PI) / 2)];
			const spots = [
				[0, 0],
				[0.3, 0],
				[0.3, 0.3],
			].map(([x, y]): TVec => [x * cos - y * sin, x * sin + y * cos]);
			return { spots, part: 0 };
		});
		const fret: IMotif = {
			repeat: [
				[1, 0],
				[0, 1],
			],
			lines: arms,
		};
		expect(hooksIn(fret).length).toBeGreaterThan(0);
		for (const id of MOTIF_IDS) {
			// The steps are thrown from the seed, so many of them are asked.
			for (const seed of id === "steps" ? [1, 2, 3, 4, 5] : [1]) {
				expect(hooksIn(motifOf(id, seed)), `${id} ${seed}`).toEqual([]);
			}
		}
	});

	it("are all offered as styles, the one picked sewn on the first cloth", () => {
		expect(STYLES).toEqual([...MOTIF_IDS]);
		for (const variant of STYLES) {
			const { pieces } = piecesOf({ ...settingsOf({ variant }), box: BOX });
			expect(pieces.map((piece) => piece.motif)).toEqual([variant]);
		}
	});
});

describe("Sashiko's stitches", () => {
	/** How near two straight threads come to one another. */
	const apart = (one: [TVec, TVec], other: [TVec, TVec]) => {
		const toLine = (at: TVec, [a, b]: [TVec, TVec]) => {
			const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
			const along = ((at[0] - a[0]) * dx + (at[1] - a[1]) * dy) / Math.max(dx * dx + dy * dy, 1e-9);
			const t = Math.min(Math.max(along, 0), 1);
			return Math.hypot(at[0] - a[0] - dx * t, at[1] - a[1] - dy * t);
		};
		return Math.min(
			toLine(one[0], other),
			toLine(one[1], other),
			toLine(other[0], one),
			toLine(other[1], one),
		);
	};

	it.each(STYLES)("never touch where lines meet: %s", (variant) => {
		const settings = settingsOf({ variant }, EVEN);
		const middle = stitchesOf(settings).filter(([a]) => a[0] > 200 && a[0] < 460 && a[1] < 300);
		expect(middle.length).toBeGreaterThan(20);
		const near = middle.flatMap((one, i) => middle.slice(i + 1).map((other) => apart(one, other)));
		// A hair of cloth between threads, but where two circles touch and part too slowly for that.
		const least = settings.lineWidth * (variant === "circles" ? 0.65 : 1);
		expect(Math.min(...near)).toBeGreaterThan(least);
	});

	it.each(STYLES)("fit each line a whole number of times, none of them a crumb: %s", (variant) => {
		const settings = settingsOf({ variant }, { ...EVEN, ...hemOf(0) });
		const inside = stitchesOf(settings).filter((stitch) =>
			stitch.every(([x, y]) => x > 20 && y > 20 && x < BOX.maxX - 20 && y < BOX.maxY - 20),
		);
		const lengths = inside.map((stitch) => lengthOf(stitch) + settings.lineWidth);
		const [low, high] = [Math.min(...lengths), Math.max(...lengths)];
		// As long as they're asked to be, a little more or less so they fit.
		expect(low, `${low} to ${high}`).toBeGreaterThan(settings.lineWidth * 1.8);
		expect(high / low).toBeLessThan(2.1);
	});

	it("are left out rather than cut to a crumb at a seam", () => {
		for (const seamStyle of ["running", "whip", "cross", "none"] as const) {
			const settings = settingsOf(
				{},
				{ ...EVEN, patchCount: 9, ...mendsOf(4), ...seamOf(seamStyle) },
			);
			const inside = stitchesOf(settings).filter((stitch) =>
				stitch.every(([x, y]) => x > 5 && y > 5 && x < BOX.maxX - 5 && y < BOX.maxY - 5),
			);
			const crumbs = inside.filter((stitch) => lengthOf(stitch) < settings.lineWidth * 0.5);
			expect(crumbs.length / inside.length, seamStyle).toBeLessThan(0.02);
		}
	});

	it("are never too many: a tiny motif is sewn larger", () => {
		for (const [i, variant] of STYLES.entries()) {
			const { length } = stitchesOf(
				settingsOf({ variant, size: 6 }, { strandCount: i % 2 === 0 ? 1 : 3 }),
			);
			expect(length, variant).toBeGreaterThan(3000);
			expect(length, variant).toBeLessThan(13_000);
		}
	});

	it("lie two and three threads side by side", () => {
		const count = (strandCount: number) => stitchesOf(settingsOf({}, { strandCount })).length;
		// Less the few that lie past the picture's edge.
		expect(count(2) / count(1)).toBeCloseTo(2, 0);
		expect(count(3) / count(1)).toBeCloseTo(3, 0);
	});

	it("keep inside the rows of a hem", () => {
		const settings = settingsOf({}, { ...EVEN, ...hemOf(3) });
		const rows = new Set(
			stitchesOf(settings)
				.filter(([a, b]) => Math.abs(a[1] - b[1]) < 0.01 && a[1] < 60 && a[0] > 200 && a[0] < 500)
				.map(([a]) => a[1].toFixed(1)),
		);
		expect(rows.size).toBeGreaterThanOrEqual(3);
		expect(Math.min(...stitchesOf(settings).flatMap(([a, b]) => [a[1], b[1]]))).toBeGreaterThan(5);
	});
});

describe("Sashiko that moves", () => {
	const moving = (variant: string) =>
		settingsOf(
			{ variant, colors: ["#22355c", "#f3ead7", "#c9553c"] },
			{ patchCount: 3, ...mendsOf(1), ...hemOf(1), threadColoring: "line" },
		);

	it.each(STYLES)("comes back to where it started: %s", { timeout: 30_000 }, (variant) => {
		const settings = moving(variant);
		const still = drawn(settings);
		for (const property of ["flowShift", "lineDashOffset", "colorOffset"] as const) {
			expect(drawn({ ...settings, [property]: 1 }), property).toBe(still);
			expect(drawn({ ...settings, [property]: -2 }), property).toBe(still);
			expect(drawn({ ...settings, [property]: 0.4 }), property).not.toBe(still);
		}
	});

	it.each(["flowShift", "lineDashOffset", "colorOffset"] as const)(
		"never blinks as %s goes: what's sewn changes little by little",
		{ timeout: 60_000 },
		(property) => {
			for (const variant of ["hemp", "waves", "rice"]) {
				const settings = moving(variant);
				const sewnAt = (t: number) => {
					const lengths = stitchesOf({ ...settings, [property]: t }).map(lengthOf);
					return lengths.reduce((sum, length) => sum + length, 0);
				};
				const all = sewnAt(0);
				for (let t = 0; t < 1; t += 0.0625) {
					const change = Math.abs(sewnAt(t + 0.002) - sewnAt(t)) / all;
					expect(change, `${variant} at ${t}`).toBeLessThan(0.02);
				}
			}
		},
	);

	it("is all taken out and sewn again when everything's unpicked at once", () => {
		const settings = settingsOf({}, { unpickedShare: 1 });
		const [full, half] = [0, 0.5].map((flowShift) => stitchesOf({ ...settings, flowShift }).length);
		expect(half).toBeLessThan(full * 0.05);
	});

	it("keeps its cloth as its threads change color", () => {
		const clothOf = (settings: TSettings) =>
			shapesOf(settings)
				.filter((shape) => !/^(Thread|Twist)/.test(shape.name))
				.map((shape) => [shape.name, shape.fill, shape.points.length]);
		const settings = moving("hemp");
		expect(clothOf({ ...settings, colorOffset: 0.4 })).toEqual(clothOf(settings));
	});

	it("marches without a line style, and says which settings its stitches go by", () => {
		const march = PATTERN_MOTIONS.find((one) => one.id === "march");
		expect(march?.whyOff(settingsOf())).toBeNull();
		expect(whyLineStyleIsOff(settingsOf())).toContain("Stitch length");
		expect(whyLineStyleIsOff({ kind: "waves" })).toBeNull();
		const cycle = PATTERN_MOTIONS.find((one) => one.id === "cycle");
		expect(cycle?.whyOff(settingsOf({ colors: ["#22355c", "#f3ead7"] }))).not.toBeNull();
		expect(cycle?.whyOff(settingsOf({ colors: ["#22355c", "#f3ead7", "#c9553c"] }))).toBeNull();
	});
});

describe("Sashiko's cloth", () => {
	const piecesFor = (own: Partial<TSettings["sashiko"]>) =>
		piecesOf({ ...settingsOf({}, own), box: BOX }).pieces;

	it("is only cut further by more patches", () => {
		const keyOf = (outline: TVec[]) =>
			outline.map((at) => at.map((one) => one.toFixed(2)).join(",")).join(" ");
		for (let patchCount = 1; patchCount < 24; patchCount++) {
			const [before, after] = [patchCount, patchCount + 1].map(
				(count) => new Set(piecesFor({ patchCount: count }).map((piece) => keyOf(piece.outline))),
			);
			expect(after.size).toBe(patchCount + 1);
			const gone = [...before].filter((outline) => !after.has(outline));
			expect(gone.length, `${patchCount}`).toBeLessThanOrEqual(1);
		}
	});

	it("keeps its mends where they are as more are sewn on, and as they grow", () => {
		const mends = (own: Partial<TSettings["sashiko"]>) =>
			piecesFor(own).filter((piece) => piece.isMend);
		const [few, many] = [mends(mendsOf(4)), mends(mendsOf(9))];
		expect(few).toHaveLength(4);
		expect(many).toHaveLength(9);
		for (const mend of few) {
			expect(many).toContainEqual(mend);
		}
		const grown = mends(mendsOf(4, { size: 0.4 }));
		expect(grown.map((one) => [one.motif, one.clothColor])).toEqual(
			few.map((one) => [one.motif, one.clothColor]),
		);
	});

	it("fills every patch, one of another color among those round it too", () => {
		const settings = settingsOf(
			{ colors: ["#1d2d52", "#f5eddd"] },
			{ patchCount: 24, accentShare: 0.4 },
		);
		for (let seed = 1; seed <= 20; seed++) {
			const cloths = shapesOf({ ...settings, seed }).filter((shape) => shape.name === "Cloth");
			const { pieces } = piecesOf({ ...settings, seed, box: BOX });
			// Every one is a surface of its own, and none of them a hole in the one beside it.
			const surfaces = cloths.flatMap((shape) => topologyOf(shape).surfaces);
			expect(surfaces, `${seed}`).toHaveLength(pieces.length);
			expect(
				surfaces.flatMap((one) => one.holes),
				`${seed}`,
			).toEqual([]);
		}
	});

	it("is sewn in thread that shows on it, in every set of its own", () => {
		for (const { name, colors } of patternKindOf("sashiko").colorSets ?? []) {
			colors.forEach((cloth, i) => {
				const [first] = threadsOn(colors, i);
				const contrast = Math.abs(lightnessOf(colors[first]) - lightnessOf(cloth));
				expect(contrast, `${name} on ${cloth}`).toBeGreaterThan(0.26);
			});
		}
	});
});

describe("Sashiko's lists", () => {
	const COLORS = ["#22355c", "#f3ead7", "#c9553c", "#9db6cf"];
	const piecesFor = (own: Partial<TSettings["sashiko"]>, seed = 1) =>
		piecesOf({ ...settingsOf({ colors: COLORS, seed }, own), box: BOX }).pieces;
	const item = (id: string, more: object = {}) => ({ id, ...more });
	/** Every stitch that's exactly along one of the box's sides or a seam, by its ends. */
	const sewn = (own: Partial<TSettings["sashiko"]>) =>
		new Set(
			stitchesOf(settingsOf({ colors: COLORS }, { ...EVEN, ...own })).map((stitch) =>
				stitch.map((at) => at.map((one) => one.toFixed(2)).join()).join(" "),
			),
		);
	const without = (some: Set<string>, others: Set<string>) =>
		[...some].filter((one) => !others.has(one));

	it("sew lots of mends one over another, each where it is whichever others there are", () => {
		const large = item("m1", { count: 3, size: 0.4 });
		const small = item("m2", { count: 12, size: 0.08, frayLength: 0 });
		const both = piecesFor({ patchCount: 5, ...listsOf({ mends: [large, small] }) });
		const mends = both.filter((piece) => piece.isMend);
		expect(mends.map((piece) => piece.layer)).toEqual([
			...Array.from({ length: 3 }, () => 1),
			...Array.from({ length: 12 }, () => 2),
		]);
		expect(new Set(mends.map((piece) => piece.index)).size).toBe(15);
		const alone = piecesFor({ patchCount: 5, ...listsOf({ mends: [small] }) });
		const lookOf = ({ layer: _, ...piece }: (typeof mends)[number]) => piece;
		expect(alone.filter((piece) => piece.isMend).map(lookOf)).toEqual(mends.slice(3).map(lookOf));
		// What's sewn on a lower one stops at the one over it.
		const names = shapesOf(
			settingsOf({ colors: COLORS }, { patchCount: 5, ...listsOf({ mends: [large, small] }) }),
		).map((shape) => shape.name);
		const lots = names.filter((name) => name.startsWith("Mends") && !/stripe/i.test(name));
		expect(lots.filter((name, i) => name !== lots[i - 1] && name === "Mends' shade")).toHaveLength(
			2,
		);
	});

	it("run hems one inside another, each where it is whichever others there are", () => {
		const plain = { ...listsOf({ hems: [] }) };
		const outer = item("h1", { rowCount: 1 });
		const inner = item("h2", { rowCount: 2, inset: 0.5, spacing: 2, stitchScale: 0.6 });
		const both = sewn(listsOf({ hems: [outer, inner] }));
		const own = without(sewn(listsOf({ hems: [inner] })), sewn(plain));
		expect(own.length).toBeGreaterThan(150);
		expect(own.filter((one) => !both.has(one))).toEqual([]);
		// The motif stops inside the innermost of them.
		const heights = (hems: { id: string }[]) =>
			stitchesOf(settingsOf({}, { ...EVEN, ...listsOf({ hems }) }))
				.filter(([a, b]) => Math.abs(a[0] - b[0]) < 0.01 && a[0] > 200 && a[0] < 500)
				.flatMap(([a, b]) => [a[1], b[1]]);
		expect(Math.min(...heights([outer, inner]))).toBe(Math.min(...heights([inner])));
		expect(Math.min(...heights([inner]))).toBeGreaterThan(Math.min(...heights([outer])) + 40);
	});

	it("sew seams down in several ways at once", () => {
		const [running, whip] = [item("s1"), item("s2", { style: "whip", threadOffset: 1 })];
		const own = (seams: { id: string }[]) => sewn({ patchCount: 6, ...listsOf({ seams }) });
		const [none, both, whipped] = [own([]), own([running, whip]), own([whip])];
		// The motif keeps clear of every seam, so only what's right on them is compared.
		const over = without(whipped, none);
		const kept = over.filter((one) => both.has(one));
		expect(kept.length).toBeGreaterThan(60);
		expect(without(both, own([running])).length).toBeGreaterThan(60);
	});

	it("cut a piece from two striped cloths as a check, and from either by itself", () => {
		const [up, across] = [
			item("t1", { share: 0.6, direction: "upright" }),
			item("t2", { share: 0.6, direction: "across", spacing: 2, thickness: 0.5 }),
		];
		const cut = (stripes: { id: string }[]) =>
			piecesFor({ patchCount: 24, ...listsOf({ stripes }) }).map((piece) =>
				piece.stripes.map((one) => one.id).join(),
			);
		const [both, first, second] = [cut([up, across]), cut([up]), cut([across])];
		expect(new Set(both)).toEqual(new Set(["", "t1", "t2", "t1,t2"]));
		expect(both).toEqual(both.map((_, i) => [first[i], second[i]].filter(Boolean).join()));
		const striped = shapesOf(
			settingsOf({ colors: COLORS }, { patchCount: 24, ...listsOf({ stripes: [up, across] }) }),
		);
		expect(striped.length).toBeGreaterThan(0);
	});

	it("sew a patchwork with the motifs chosen, as often as each is to come up", () => {
		const motifs = [
			item("m1", { motif: "waves", share: 0.75 }),
			item("m2", { motif: "waves", share: 0.25, scale: 0.5, turn: 45 }),
			item("m3", { motif: "hemp", share: 0 }),
		];
		const pieces = Array.from({ length: 12 }, (_, seed) =>
			piecesFor({ patchCount: 50, turnedShare: 0, ...listsOf({ motifs }) }, seed + 1),
		).flat();
		expect(new Set(pieces.map((piece) => piece.motif))).toEqual(new Set(["waves"]));
		const small = pieces.filter((piece) => piece.motifScale === 0.5);
		expect(small.every((piece) => piece.motifTurn === 45)).toBe(true);
		expect(small.length / pieces.length).toBeGreaterThan(0.2);
		expect(small.length / pieces.length).toBeLessThan(0.3);
	});

	it("change only the pieces sewn with a motif when it's taken away", () => {
		const motifs = ["hemp", "waves", "net", "rice"].map((motif, i) => item(`m${i + 1}`, { motif }));
		const namesOf = (some: { id: string }[]) =>
			piecesFor({ patchCount: 40, ...listsOf({ motifs: some }) }).map((piece) => piece.motif);
		const all = namesOf(motifs);
		const fewer = namesOf(motifs.filter((one) => one.id !== "m2"));
		expect(new Set(all).size).toBe(4);
		all.forEach((motif, i) => {
			if (motif !== "waves") {
				expect(fewer[i]).toBe(motif);
			}
		});
	});

	it("make a chosen motif larger with more stitches in it, not longer ones", () => {
		const longest = (scale: number) => {
			const motifs = [item("m1", { motif: "tortoiseshell", scale })];
			const lengths = stitchesOf(settingsOf({}, { ...EVEN, ...listsOf({ motifs }) })).map(lengthOf);
			return lengths.sort((a, b) => b - a)[Math.floor(lengths.length * 0.1)];
		};
		expect(longest(3) / longest(1)).toBeGreaterThan(0.75);
		expect(longest(3) / longest(1)).toBeLessThan(1.3);
		// One stitch a line grows with it, in thread no thicker than the rest's.
		const rice = shapesOf(
			settingsOf(
				{ lineWidth: 12 },
				listsOf({ motifs: [item("m1", { motif: "rice", scale: 0.4 })] }),
			),
		);
		expect(rice.some((shape) => shape.name.startsWith("Fine thread"))).toBe(true);
	});

	it.each(STYLES)("hold no hooked cross in %s at another size and turn", (motif) => {
		const motifs = [item("m1", { motif, scale: 1.7, turn: 30 })];
		const [piece] = piecesFor(listsOf({ motifs }));
		// Sized and turned as a whole, so what holds of the recipe (above) holds of it.
		expect([piece.motif, piece.motifScale, piece.motifTurn]).toEqual([motif, 1.7, 30]);
	});

	it("draw nothing while they're empty, and never too much when they're full", () => {
		const none = settingsOf(
			{ colors: COLORS },
			{ patchCount: 6, ...listsOf({ mends: [], hems: [], seams: [], stripes: [] }) },
		);
		expect(shapesOf(none).some((shape) => /Mends|Stripe/.test(shape.name))).toBe(false);
		const six = <T extends object>(letter: string, more: (i: number) => T) =>
			Array.from({ length: 6 }, (_, i) => item(`${letter}${i + 1}`, more(i)));
		const full = settingsOf(
			{ colors: COLORS, size: 8 },
			{
				patchCount: 60,
				strandCount: 3,
				...listsOf({
					mends: six("m", () => ({ count: 60, size: 0.06 })),
					hems: six("h", (i) => ({ rowCount: 8, inset: i * 0.5, stitchScale: 0.4 })),
					seams: six("s", (i) => ({ style: i % 2 ? "cross" : "running", stitchScale: 0.4 })),
					stripes: six("t", () => ({ share: 1 })),
				}),
			},
		);
		expect(stitchesOf(full).length).toBeLessThan(40_000);
	});
});

describe("Sashiko among the kinds", () => {
	it("starts upright in thick thread, and leaves both behind for the next kind", () => {
		const start = startingSettingsOf("sashiko");
		expect([start.angle, start.lineWidth]).toEqual([0, 3.5]);
		expect(changedUnderAll(start)).toEqual([]);
		const waves = startingSettingsOf("waves");
		expect(withKind(withKind(waves, "sashiko"), "waves")).toEqual({
			...waves,
			// A set of its own goes along, as it does from any kind.
			colors: waves.colors,
		});
		const turned = { ...withKind(waves, "sashiko"), angle: 12 };
		expect(withKind(turned, "waves").angle).toBe(12);
	});

	it("is thrown in its own colors oftener than not, as one cloth and as many", () => {
		const throws = Array.from({ length: 60 }, (_, seed) => randomPattern(seed + 1, "sashiko"));
		const sets = (patternKindOf("sashiko").colorSets ?? []).map((one) => one.colors.join());
		const own = throws.filter((one) => sets.includes(one.colors.join()));
		expect(own.length).toBeGreaterThan(38);
		const pieced = throws.filter((one) => one.sashiko.patchCount > 1);
		expect(pieced.length).toBeGreaterThan(20);
		expect(pieced.length).toBeLessThan(50);
		expect(new Set(throws.map((one) => one.variant)).size).toBeGreaterThan(10);
	});

	it("is one group in the document, made again in place", () => {
		const options = { ...settingsOf(), box: BOX };
		const made = makePattern(options);
		const [group] = made.groups;
		const again = withPatternRemade(made, group.id, {
			...options,
			sashiko: { ...options.sashiko, patchCount: 5 },
		});
		expect(again.groups.map((one) => one.id)).toEqual([group.id]);
		expect(again.shapes.length).toBeGreaterThan(made.shapes.length);
	});
});
