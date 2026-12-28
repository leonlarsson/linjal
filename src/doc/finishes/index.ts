import { lightnessOf, parseColor, toHex, withAlpha } from "#/lib/color";
import { clamp, degToRad, mod, seededRandom, type TVec } from "#/lib/math";

import { type IDrawGroup, type IDrawItem, type IDrawLayer } from "../display/drawList";
import { SPECK_ACROSS, SPECK_TILE } from "../look/specks";
import { noiseField } from "../patterns/shared/parts";

import { readForTyping, typed, typingGrid } from "./finishAscii";
import { behindGlass } from "./finishGlass";
import { inOneInk } from "./finishInk";
import { lightOver } from "./finishLight";
import {
	boundsOnPage,
	boxPath,
	easedStops,
	filled,
	type IFinishSheet,
	laid,
	sheetCut,
	smoothstep,
	strewn,
} from "./finishParts";
import { type IPrintedIn, inPixels, pixelGrid, readForPixels, shadesIn } from "./finishPixels";
import { misprinted, recolored } from "./finishPlates";
import { shareSeen } from "./finishReading";
import { type TFinish, type TFinishKind } from "./finishSchema";
import { screened } from "./finishScreen";
import { splitApart } from "./finishSplit";

/**
 * Finishes: a list of things done to a whole picture once it's drawn, in order, each to what the
 * one before it left. They work on what's drawn and not on what the picture was made from, so any
 * kind of picture takes any of them, and everything that draws or saves one agrees on them.
 */

/** One that only lies over the picture, whatever the picture is: what it lays there. */
type TOverlay<K extends TFinishKind> = (
	finish: Extract<TFinish, { kind: K }>,
	sheet: IFinishSheet,
) => IDrawGroup[];

/** How many throws of specks one turn of a grain's `shift` goes through. */
export const GRAIN_THROWS = 12;

const grainOver: TOverlay<"grain"> = (finish, sheet) => {
	const { strength, size, balance, seed, shift } = finish;

	if (strength === 0) {
		return [];
	}

	const { box, unit } = sheet;
	const place = Math.max(size * unit, 0.75) / SPECK_ACROSS;
	const side = place * SPECK_TILE;
	const now = mod(Math.floor(shift * GRAIN_THROWS + 1e-6), GRAIN_THROWS);
	const grainOf = (color: string, share: number, own: number): IDrawItem => {
		// Each throw is the same tile somewhere else, so grain that lives costs nothing more.
		const random = seededRandom(seed * 131 + now * 17 + own);

		return filled(boxPath(box), {
			kind: "specks",
			tile: "fine",
			seed,
			color: withAlpha(color, clamp(strength * share, 0, 1)),
			cover: 0.5,
			isSoft: true,
			size: place,
			x: box.minX - random() * side,
			y: box.minY - random() * side,
		});
	};
	const lightShare = clamp((1 - balance) * 2, 0, 1);
	const darkShare = clamp(balance * 2, 0, 1);

	return [
		laid(sheet, `${finish.id}-dark`, [grainOf("#1d1626", darkShare, 1)], { blend: "multiply" }),
		laid(sheet, `${finish.id}-light`, [grainOf("#fff4e2", lightShare * 0.8, 2)], {
			blend: "screen",
		}),
	];
};

/**
 * What a glow lays over a picture: its light parts again, and what they throw round them. It goes
 * by the picture as it was, so what shines has light of its own that no shade laid before takes.
 */
const glowOver = (
	picture: IDrawGroup[],
	finish: Extract<TFinish, { kind: "glow" }>,
	sheet: IFinishSheet,
): IDrawGroup[] => {
	if (finish.strength === 0) {
		return [];
	}

	const shineAt = (color: string) =>
		smoothstep(finish.from - 0.22, finish.from + 0.18, lightnessOf(color));
	const shineOf = (color: string) => {
		const { r, g, b, a } = parseColor(color);
		const by = shineAt(color);

		return toHex({ r: r * by, g: g * by, b: b * by, a });
	};
	// Light is seen where there's dark round it: the more of a picture shines, the less it glows.
	const { seen, bare } = shareSeen(picture, boundsOnPage(sheet), (color) => ({
		value: shineAt(color),
		alpha: parseColor(color).a,
	}));
	const shining = seen + bare * (sheet.ground ? shineAt(sheet.ground) : 0);
	const strength = finish.strength * (1 - shining) ** 1.6;

	if (strength < 0.01) {
		return [];
	}

	const depth = sheet.layers.length;
	const lit = recolored(picture, shineOf);
	const shines = [
		{ name: "itself", opacity: Math.min(finish.strength * (1 - shining ** 2) * 0.7, 1), blur: 0 },
		...Array.from({ length: Math.ceil(strength) }, (_, copy) => ({
			name: String(copy),
			opacity: Math.min(strength - copy, 1),
			blur: finish.reach * sheet.unit,
		})),
	];

	return shines.flatMap(({ name, opacity, blur }) => {
		const layer: IDrawLayer = {
			id: `${sheet.id}:${finish.id}:${name}`,
			opacity,
			blend: "screen",
			...(blur > 0 && { blur }),
			clips: sheetCut(sheet),
		};

		return lit.map((group) => ({
			...group,
			shapeId: `${group.shapeId}:${finish.id}`,
			drawnWithId: sheet.id,
			layers: [
				...(group.layers ?? []).slice(0, depth),
				layer,
				...(group.layers ?? [])
					.slice(depth)
					.map((one) => ({ ...one, id: `${one.id}:${finish.id}` })),
			],
		}));
	});
};

/** How the names of what shows bare paper end. */
const BARE = "-bare";

const wearOver: TOverlay<"wear"> = (finish, sheet) => {
	const { amount, size, patchiness, edges, color, seed } = finish;

	if (amount === 0) {
		return [];
	}

	const { box, unit } = sheet;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const wide = noiseField(seed + 77, 340 * unit, 0.9);
	const near = noiseField(seed + 501, 60 * unit, 0.8);
	const coverAt = (x: number, y: number) => {
		const toEdge =
			Math.min(x - box.minX, y - box.minY, box.maxX - x, box.maxY - y) / Math.min(width, height);
		const patch = wide(x, y) * 0.65 + near(x, y) * 0.35;
		const gathered = clamp((patch - 0.4) * 3.2, 0, 1) ** 1.6;
		const edge = Math.max(1 - Math.max(toEdge, 0) / 0.14, 0) ** 2 * edges * (0.35 + patch * 1.1);

		return clamp(
			amount * (0.42 * (patchiness * gathered + (1 - patchiness) * 0.4) + edge * 0.55),
			0,
			0.92,
		);
	};
	const items = strewn(sheet, {
		tile: "worn",
		seed,
		color,
		size: (size * unit) / 6,
		step: 14 * unit,
		depths: 14,
		coverAt,
	});

	return items.length > 0 ? [laid(sheet, `${finish.id}${BARE}`, items)] : [];
};

const foldsOver: TOverlay<"folds"> = (finish, sheet) => {
	const { strength, columns, rows, wear, color, seed, creases } = finish;

	if (strength === 0) {
		return [];
	}

	const { box, unit } = sheet;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const random = seededRandom(seed * 15485863 + 3);
	const between = (count: number) => Array.from({ length: count - 1 }, (_, i) => (i + 1) / count);
	const lines = [
		...between(columns).map((x) => ({ x, y: 0.5, turn: 90, strength: 1 })),
		...between(rows).map((y) => ({ x: 0.5, y, turn: 0, strength: 1 })),
		...creases,
	].map((line, i) => {
		// Nobody folds quite straight.
		const way = degToRad(line.turn + (random() - 0.5) * 0.5);

		return {
			at: [box.minX + width * line.x, box.minY + height * line.y] as TVec,
			across: [-Math.sin(way), Math.cos(way)] as TVec,
			deep: strength * line.strength,
			side: i % 2 === 0 ? 1 : -1,
		};
	});
	const all = boxPath(box);
	const shadeOf = (
		line: (typeof lines)[number],
		side: number,
		tone: string,
		spans: [number, number][],
	) =>
		spans.map(([far, alpha]): IDrawItem => {
			const [x1, y1] = line.at;
			const reach = far * unit * side;

			return filled(all, {
				kind: "linear",
				x1,
				y1,
				x2: x1 + line.across[0] * reach,
				y2: y1 + line.across[1] * reach,
				stops: [
					{ offset: 0, color: withAlpha(tone, 0) },
					{ offset: 1e-5, color: withAlpha(tone, clamp(alpha * line.deep, 0, 1)) },
					...easedStops(
						(share) => withAlpha(tone, clamp(alpha * line.deep, 0, 1) * (1 - share) ** 2.6),
						10,
					).slice(1),
				],
			});
		});
	const made = [
		laid(
			sheet,
			`${finish.id}-shade`,
			lines.flatMap((line) => [
				...shadeOf(line, line.side, "#191320", [
					[210, 0.4],
					[14, 0.4],
				]),
				...shadeOf(line, -line.side, "#191320", [[2.2, 0.3]]),
			]),
			{ blend: "multiply" },
		),
		laid(
			sheet,
			`${finish.id}-light`,
			lines.flatMap((line) =>
				shadeOf(line, -line.side, "#fff4e0", [
					[170, 0.13],
					[10, 0.22],
				]),
			),
			{ blend: "screen" },
		),
	];

	if (wear === 0) {
		return made;
	}

	// The ink cracks off along each ridge, here and there, and most where two of them cross.
	const land = noiseField(seed * 13 + 5, 70 * unit, 0.9);
	const coverAt = (x: number, y: number) => {
		let [on, crossed] = [0, 0];

		for (const { at, across, deep } of lines) {
			const off = Math.abs((x - at[0]) * across[0] + (y - at[1]) * across[1]) / unit;
			on = Math.max(on, Math.max(1 - off / 7, 0) * Math.min(deep * 1.6, 1));
			crossed += Math.max(1 - off / 26, 0);
		}

		if (on === 0 && crossed < 1.05) {
			return 0;
		}

		const patch = clamp((land(x, y) - 0.38) * 3.5, 0.12, 1);

		return clamp((on * patch * 0.85 + Math.max(crossed - 1, 0) * 0.8) * wear * 1.3, 0, 0.95);
	};
	const cracks = strewn(sheet, {
		tile: "worn",
		seed: seed + 3,
		color,
		size: unit * 0.9,
		step: 4 * unit,
		depths: 6,
		coverAt,
	});

	return cracks.length > 0 ? [...made, laid(sheet, `${finish.id}${BARE}`, cracks)] : made;
};

const OVERLAYS: {
	[K in Exclude<
		TFinishKind,
		"ink" | "misprint" | "glow" | "split" | "pixels" | "ascii" | "screen" | "glass"
	>]: TOverlay<K>;
} = {
	grain: grainOver,
	light: lightOver,
	wear: wearOver,
	folds: foldsOver,
};

/**
 * What was laid last, by all it goes by. A picture that moves under a finish that doesn't has the
 * same made once for every frame, and so has one whose other finishes are being set.
 */
const laidLast = new Map<string, IDrawGroup[]>();
const MOST_LAID = 32;

const overlayOf = (
	finish: Extract<TFinish, { kind: keyof typeof OVERLAYS }>,
	sheet: IFinishSheet,
): IDrawGroup[] => {
	const key = JSON.stringify([finish, { ...sheet, colors: [], ground: null }]);
	let made = laidLast.get(key);

	if (!made) {
		made = (OVERLAYS[finish.kind] as TOverlay<TFinishKind>)(finish, sheet);

		if (laidLast.size >= MOST_LAID) {
			laidLast.delete(laidLast.keys().next().value as string);
		}
	}

	// Those used last are kept longest.
	laidLast.delete(key);
	laidLast.set(key, made);

	return made;
};

/** What was made of a picture itself last (its plates, its glow), and of what, the latest last. */
const madeLast: { key: string; of: IDrawGroup[]; made: unknown }[] = [];
const MOST_MADE = 6;

/** What `make` makes of these very groups, made once while they and all else it `goesBy` are the same. */
const madeOnce = <T>(goesBy: unknown[], groups: IDrawGroup[], make: () => T): T => {
	const key = JSON.stringify(goesBy);
	const at = madeLast.findIndex(
		(one) =>
			one.key === key &&
			one.of.length === groups.length &&
			one.of.every((group, i) => group === groups[i]),
	);
	const [kept] = at < 0 ? [{ key, of: groups, made: make() }] : madeLast.splice(at, 1);
	madeLast.push(kept);
	madeLast.splice(0, madeLast.length - MOST_MADE);

	return kept.made as T;
};

/** How light a picture is as a whole, from 0 to 1, and how much of it nothing is drawn on. */
const readingOf = (groups: IDrawGroup[], sheet: IFinishSheet) =>
	madeOnce(["reading", sheet], groups, () => {
		const { seen, bare } = shareSeen(groups, boundsOnPage(sheet), (color) => ({
			value: lightnessOf(color),
			alpha: parseColor(color).a,
		}));

		return { light: seen + bare * (sheet.ground ? lightnessOf(sheet.ground) : 1), bare };
	});

/** Bare paper in a dark picture is all anyone sees, so there's less of it: how strongly it shows. */
const paperShown = (color: string, light: number) =>
	1 - 0.5 * smoothstep(0.35, 0.75, lightnessOf(color) - light);

/** The picture brought into its one ink, where it has one. */
const inked = (groups: IDrawGroup[], finishes: TFinish[], sheet: IFinishSheet) =>
	finishes.reduce(
		(drawn, finish) =>
			finish.kind === "ink"
				? madeOnce([finish, sheet], drawn, () => inOneInk(drawn, finish, sheet))
				: drawn,
		groups,
	);

/** What the picture was printed on, where a finish says so. */
const paperOf = (finishes: TFinish[]) =>
	finishes.reduce<string | null>(
		(paper, one) =>
			(one.kind === "ink" || one.kind === "misprint" ? one.paperColor : null) ?? paper,
		null,
	);

/** The picture printed in its plates, each a little out of place. */
const inPlates = (groups: IDrawGroup[], finishes: TFinish[], sheet: IFinishSheet) =>
	finishes.reduce(
		(drawn, finish) =>
			finish.kind === "misprint"
				? madeOnce([finish, sheet], drawn, () =>
						misprinted(drawn, finish, sheet, readingOf(drawn, sheet).bare),
					)
				: drawn,
		groups,
	);

/** What one ink has made of the picture's colors, where a finish says so. */
const printedIn = (finishes: TFinish[]) =>
	finishes.reduce<IPrintedIn | null>(
		(found, one) => (one.kind === "ink" ? { paper: one.paperColor, ink: one.color } : found),
		null,
	);

/** Finishes without what's turned off, kept, so the same list is the same object and nothing is made twice. */
const shownFinishes = new WeakMap<TFinish[], TFinish[]>();

const shownOf = (finishes: TFinish[]) => {
	if (
		!finishes.some(
			(one) => one.isHidden || (one.kind === "light" && one.lamps.some((lamp) => lamp.isHidden)),
		)
	) {
		return finishes;
	}

	const known = shownFinishes.get(finishes);

	if (known) {
		return known;
	}

	const shown = finishes
		.filter((one) => !one.isHidden)
		.map((one) =>
			one.kind === "light" ? { ...one, lamps: one.lamps.filter((lamp) => !lamp.isHidden) } : one,
		);
	shownFinishes.set(finishes, shown);

	return shown;
};

/**
 * A picture with its finishes: what was drawn, and what each of them made of it in turn. Two of
 * them print the picture itself, so they go before the rest wherever they are in the list, since
 * light that falls on a print, or a fold in it, isn't printed: the ink first, as it says what color
 * everything is, then the plates that color is printed in. What was printed is what
 * comes apart in its colors, pixels are made of that, and characters typed of it,
 * and a screen shows what there is by then, for the same reason before all that falls on its glass, and ribbed
 * glass stands in front of all of these. A glow is the picture's own light, over what's
 * there, or the screen's where it's shown on one.
 */
export const withFinishes = (
	groups: IDrawGroup[],
	all: TFinish[],
	sheet: IFinishSheet,
): IDrawGroup[] => {
	const finishes = shownOf(all);
	const printed = inPlates(inked(groups, finishes, sheet), finishes, sheet);
	const split = finishes.reduce(
		(drawn, finish) =>
			finish.kind === "split"
				? madeOnce([finish, sheet], drawn, () => splitApart(drawn, finish, sheet))
				: drawn,
		printed,
	);
	const pixeled = finishes.reduce(
		(drawn, finish) =>
			finish.kind === "pixels"
				? madeOnce([finish, sheet, printedIn(finishes)], drawn, () => {
						// Read once while the picture is the same, whatever else is changed about its pixels.
						const grid = pixelGrid(finish, sheet);
						const seen = madeOnce(["pixels", grid, sheet], drawn, () =>
							readForPixels(drawn, grid, sheet),
						);
						const shadesNow = () =>
							madeOnce(["shades", sheet], drawn, () => shadesIn(drawn, sheet));

						return inPixels(seen, grid, finish, sheet, shadesNow, printedIn(finishes));
					})
				: drawn,
		split,
	);
	const written = finishes.reduce(
		(drawn, finish) =>
			finish.kind === "ascii"
				? madeOnce([finish, sheet, paperOf(finishes)], drawn, () => {
						// Read once while the picture is the same, whatever else is changed about its typing.
						const grid = typingGrid(finish, sheet);
						const seen = madeOnce(["typing", grid, sheet], drawn, () =>
							readForTyping(drawn, grid, sheet),
						);

						return typed(seen, grid, finish, sheet, paperOf(finishes));
					})
				: drawn,
		pixeled,
	);
	const shown = finishes.reduce(
		(drawn, finish) =>
			finish.kind === "screen"
				? madeOnce([finish, sheet], drawn, () => screened(drawn, finish, sheet))
				: drawn,
		written,
	);
	const seen = finishes.reduce(
		(drawn, finish) =>
			finish.kind === "glass"
				? madeOnce([finish, sheet], drawn, () => behindGlass(drawn, finish, sheet))
				: drawn,
		shown,
	);
	const picture = seen === split ? groups : seen;

	return finishes.reduce((drawn, finish) => {
		switch (finish.kind) {
			case "ink":
			case "misprint":
			case "split":
			case "pixels":
			case "ascii":
			case "screen":
			case "glass":
				return drawn;
			case "glow":
				return [
					...drawn,
					...madeOnce([finish, sheet], picture, () => glowOver(picture, finish, sheet)),
				];
			case "wear":
			case "folds": {
				const opacity = paperShown(finish.color, readingOf(picture, sheet).light);

				return [
					...drawn,
					...overlayOf(finish, sheet).map((group) =>
						group.shapeId.endsWith(BARE) ? { ...group, opacity } : group,
					),
				];
			}
			default:
				return [...drawn, ...overlayOf(finish, sheet)];
		}
	}, seen);
};
