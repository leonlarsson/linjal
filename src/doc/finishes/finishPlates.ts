import { lightnessOf, parseColor, toHex } from "#/lib/color";
import {
	around,
	degToRad,
	invert,
	multiply,
	rotation,
	scaling,
	seededRandom,
	TAU,
	type TVec,
	translation,
} from "#/lib/math";

import { type IDrawGroup, type IDrawItem, type IDrawLayer, type IPrint } from "../display/drawList";
import type { TResolvedPaint } from "../look/paint";
import { withFlatPixels } from "../pixels/flat";
import { type TGradientStop } from "../schema/paint";

import { boxPath, filled, grownBox, type IFinishSheet, laid, sheetCut } from "./finishParts";
import { BARE_GROUND } from "./finishReading";
import { type TFinish } from "./finishSchema";

/**
 * A misprint: the picture taken apart into the plates it would be printed from, each laid down a
 * little out of place. On light paper every plate darkens what's under it, as ink does; on dark
 * paper every plate lights it, as pale ink on a dark stock does. With the plates in their places
 * they make the very picture again, so what shows is only how far out they are: ink over ink
 * where two meet, a sliver of paper where they part.
 */

type TMisprint = Extract<TFinish, { kind: "misprint" }>;

/** How much of the light each of red, green and blue a place lets through: 1 all, 0 none. */
type TTones = [number, number, number];

const CLEAR: TTones = [1, 1, 1];
/** What a clear place is told by: less than this short of it can't be seen. */
const NEAR_CLEAR = 0.985;
const isClear = (tones: TTones) => tones.every((tone) => tone >= NEAR_CLEAR);

const channelsOf = (color: string): TTones => {
	const { r, g, b } = parseColor(color);

	return [r / 255, g / 255, b / 255];
};

/** Paper darker than this is printed on with pale ink. */
const DARK_PAPER = 0.5;
/** What's under a picture that has no ground that could be paper: pale, or dark for a dark one. */
const PLAIN_PAPERS = { pale: "#fbf8f1", dark: "#0b0a0e" };

/** Whether a color can be the paper: with only ink on it, any other has to come out of it still. */
const isPaper = (color: string) => {
	const tones = channelsOf(color);

	return Math.min(...tones) > 0.72 || Math.max(...tones) < 0.4;
};

/** How much lighter or darker than its ground something has to be to be missed when it's lost. */
const MISSED = 0.1;

/**
 * Whether something in a picture would be lost on paper of its ground's color. Ink only darkens, so
 * a cloud would be, in its sky; and pale ink on dark paper only lightens, so a hill would, at night.
 */
const losesOn = (ground: string, groups: IDrawGroup[], { colors }: IFinishSheet) => {
	const light = lightnessOf(ground);
	const all = new Set(colors);

	for (const { fill, stroke } of groups.flatMap((group) => group.items)) {
		for (const paint of [fill?.paint, stroke?.paint]) {
			if (paint?.kind === "solid") {
				all.add(paint.color);
			}
		}
	}

	return [...all].some((color) =>
		light < DARK_PAPER ? lightnessOf(color) < light - MISSED : lightnessOf(color) > light + MISSED,
	);
};

/** The color that lies under everything, where one does: a first shape right across the picture. */
const groundOf = (groups: IDrawGroup[], sheet: IFinishSheet): string | null => {
	const first = groups.at(0);
	const item = first?.items.at(0);

	if (item?.fill?.paint.kind !== "solid" || (first?.opacity ?? 0) < 1) {
		return null;
	}

	const { box, matrix } = sheet;
	const spots = item.path.flatMap((segment): TVec[] =>
		segment[0] === "M" || segment[0] === "L" ? [[segment[1], segment[2]]] : [],
	);
	const [a, b, c, d, e, f] = item.matrix;
	const [x, y] = [0, 1].map((axis) =>
		spots.map(([px, py]) => (axis === 0 ? a * px + c * py + e : b * px + d * py + f)),
	);
	const reach = (values: number[]) => [Math.min(...values), Math.max(...values)];

	if (spots.length === 0 || spots.length > 12) {
		return null;
	}

	const [left, right] = reach(x);
	const [top, bottom] = reach(y);
	const width = (box.maxX - box.minX) * matrix[0];
	const height = (box.maxY - box.minY) * matrix[3];

	return right - left >= width * 0.98 && bottom - top >= height * 0.98
		? item.fill.paint.color
		: null;
};

/** How a color is made from the plates: what each lets through, and back to a color to draw. */
interface IPress {
	paper: string;
	isDark: boolean;
	count: number;
	/** The plates a color is on, or for three inks how much of each channel is each one's share. */
	platesOf: ((tones: TTones) => TTones[]) | null;
	shares: TTones[];
}

const apart = (one: TTones, other: TTones) =>
	Math.hypot(one[0] - other[0], one[1] - other[1], one[2] - other[2]);

/** Colors no further apart than this are one ink: two near blacks on a plate each would part in white. */
const SAME_INK = 0.16;
const oneOfEach = (inks: TTones[]) =>
	inks.filter((ink, i) => !inks.slice(0, i).some((one) => apart(one, ink) < SAME_INK));

const lerpTones = (from: TTones, to: TTones, share: number): TTones => [
	from[0] + (to[0] - from[0]) * share,
	from[1] + (to[1] - from[1]) * share,
	from[2] + (to[2] - from[2]) * share,
];

/** How far a color is from the nearest tint of an ink. */
const offTintsOf = (ink: TTones, tones: TTones) => {
	let [along, whole] = [0, 0];

	for (let i = 0; i < 3; i++) {
		along += (tones[i] - 1) * (ink[i] - 1);
		whole += (ink[i] - 1) ** 2;
	}

	return apart(tones, lerpTones(CLEAR, ink, Math.min(Math.max(along / (whole || 1), 0), 1)));
};

/** The darkest a plate that prints only a part of a color is taken to be, so its part can be told. */
const LEAST_TONE = 0.02;

/**
 * What each ink's plate prints of a color: all of it on one plate where the color is that ink, or
 * near it, and shared between those it's as near to, so that together they are it. As a color goes
 * from one ink to another it goes from plate to plate little by little: where it changed over at
 * once, a shaded hill would have a crack along it.
 */
const ownPlates =
	(inks: TTones[]) =>
	(tones: TTones): TTones[] => {
		if (isClear(tones) || inks.length === 0) {
			return inks.map(() => CLEAR);
		}

		const near = inks.map(
			(ink) => 1 / (offTintsOf(ink, tones) + 0.3 * apart(ink, tones) + 0.004) ** 2.6,
		);
		const all = near.reduce((sum, one) => sum + one, 0);

		return near.map((one): TTones => {
			const share = one / all;

			return share > 0.98
				? tones
				: (tones.map((tone) => Math.max(tone, LEAST_TONE) ** share) as TTones);
		});
	};

/** How much of its light a color keeps back, as a way in red, green and blue: how strong isn't told. */
const wayOf = (tones: TTones): TTones => {
	const kept = tones.map((tone) => -Math.log(Math.max(tone, 0.02))) as TTones;
	const far = Math.hypot(...kept) || 1;

	return kept.map((one) => one / far) as TTones;
};

/** Three inks of nobody's in particular, for a picture that has fewer colors of its own. */
const QUIET_INKS = ["#2f7f86", "#b5566a", "#c39a3c"].map((color) => wayOf(channelsOf(color)));

/**
 * Three inks for a picture that lean towards the colors it has, those furthest from each other, so
 * what shows where they part is its own colors too. For each, how much of what's kept back of red,
 * green and blue is its share: they add up to all of it, so in their places they make the picture.
 */
const threeInks = (inks: TTones[]): TTones[] => {
	const ways = inks.filter((tones) => Math.min(...tones) < 0.8).map(wayOf);
	const picked: TTones[] = [];
	const offOf = (way: TTones) =>
		Math.min(2, ...picked.map((one) => Math.hypot(...one.map((value, i) => value - way[i]))));

	for (const pool of [ways, QUIET_INKS]) {
		while (picked.length < 3) {
			const furthest = [...pool].sort((one, other) => offOf(other) - offOf(one)).at(0);

			if (!furthest || offOf(furthest) < 0.35) {
				break;
			}

			picked.push(furthest);
		}
	}

	while (picked.length < 3) {
		picked.push(QUIET_INKS[picked.length]);
	}

	const strong = picked.map((way) => way.map((value) => 0.2 + value ** 2) as TTones);
	const all = [0, 1, 2].map((i) => strong[0][i] + strong[1][i] + strong[2][i]);

	return strong.map((ink) => ink.map((value, i) => value / all[i]) as TTones);
};

/** How many values a print's curve has. */
const CURVE_VALUES = 65;

/** What becomes of a channel in the print of an ink that keeps back `share` of it. */
const curveOf = (share: number, paper: number, isDark: boolean): number[] =>
	Array.from({ length: CURVE_VALUES }, (_, i) => {
		const value = i / (CURVE_VALUES - 1);
		const tone = isDark ? (1 - value) / Math.max(1 - paper, 0.004) : value / Math.max(paper, 0.004);
		const through = (LEAST_TONE + (1 - LEAST_TONE) * Math.min(tone, 1)) ** share;

		return Math.round((isDark ? 1 - through : through) * 1e4) / 1e4;
	});

/** The most plates there are for a picture's own colors: past that, three inks make them all. */
const MOST_PLATES = 8;

/**
 * The paper for a picture: its own ground where that can be paper, or what's seen between its marks
 * where it has none, else a plain one. Which of the two plain ones goes by its colors put together,
 * which stay the same while they turn, so the paper never changes over in the middle of a loop.
 */
const paperFor = (groups: IDrawGroup[], sheet: IFinishSheet, bare: number): string => {
	const ground = groundOf(groups, sheet) ?? (bare > BARE_GROUND ? sheet.ground : null);

	if (ground && isPaper(ground) && !losesOn(ground, groups, sheet)) {
		return ground;
	}

	const tones = sheet.colors.map(channelsOf);
	const [r, g, b] = [0, 1, 2].map(
		(i) => (tones.reduce((sum, one) => sum + one[i], 0) / Math.max(tones.length, 1)) * 255,
	);

	return lightnessOf(toHex({ r, g, b, a: 1 })) > 0.58 ? PLAIN_PAPERS.pale : PLAIN_PAPERS.dark;
};

const pressOf = (
	finish: TMisprint,
	groups: IDrawGroup[],
	sheet: IFinishSheet,
	bare: number,
): IPress => {
	const paper = finish.paperColor ?? paperFor(groups, sheet, bare);
	const isDark = lightnessOf(paper) < DARK_PAPER;
	const under = channelsOf(paper);
	const inks = sheet.colors
		.map((color) => tonesOn(channelsOf(color), under, isDark))
		.filter((tones) => !isClear(tones));
	const own = oneOfEach(inks);

	return finish.inks === "three" || own.length > MOST_PLATES
		? { paper, isDark, count: 3, platesOf: null, shares: threeInks(inks) }
		: { paper, isDark, count: own.length, platesOf: ownPlates(own), shares: [] };
};

/** What has to be let through over the paper for a color to come out. */
const tonesOn = (color: TTones, paper: TTones, isDark: boolean): TTones =>
	color.map((value, i) =>
		Math.min(
			isDark ? (1 - value) / Math.max(1 - paper[i], 0.004) : value / Math.max(paper[i], 0.004),
			1,
		),
	) as TTones;

/** A gradient's stops with more of them, so what's worked out for each holds between them too. */
const FINER = 6;
const finerStops = (stops: TGradientStop[]): TGradientStop[] => {
	const sorted = [...stops].sort((a, b) => a.offset - b.offset);

	return sorted.flatMap((stop, i) => {
		const next = sorted[i + 1];

		if (!next || next.offset - stop.offset < 1e-6 || next.color === stop.color) {
			return [stop];
		}

		const [a, b] = [parseColor(stop.color), parseColor(next.color)];

		return Array.from({ length: FINER }, (_, k) => {
			const t = k / FINER;

			return {
				offset: stop.offset + (next.offset - stop.offset) * t,
				color: toHex({
					r: a.r + (b.r - a.r) * t,
					g: a.g + (b.g - a.g) * t,
					b: a.b + (b.b - a.b) * t,
					a: a.a + (b.a - a.a) * t,
				}),
			};
		});
	});
};

const inkedPaint = (
	paint: TResolvedPaint,
	inked: (color: string) => string,
	known: Map<string, TGradientStop[]>,
): TResolvedPaint => {
	switch (paint.kind) {
		case "solid":
			return { kind: "solid", color: inked(paint.color) };
		case "specks":
			return { ...paint, color: inked(paint.color) };
		case "pixels":
			// Plain lines by now (`withFlatPixels()`).
			return paint;
		case "grain":
			return {
				...paint,
				color: inked(paint.color),
				backgroundColor: paint.backgroundColor && inked(paint.backgroundColor),
			};
		default: {
			// Thousands of threads each have a gradient of their own place, in the same few colors.
			const key = paint.stops.map(({ offset, color }) => `${offset} ${color}`).join();
			let stops = known.get(key);

			if (!stops) {
				stops = finerStops(paint.stops).map((stop) => ({ ...stop, color: inked(stop.color) }));
				known.set(key, stops);
			}

			return { ...paint, stops };
		}
	}
};

/** Items in other colors, each paint worked out once however many items share it. */
export const recolored = (
	groups: IDrawGroup[],
	inked: (color: string, isAdded: boolean) => string,
): IDrawGroup[] => {
	const known = [false, true].map(() => ({
		paints: new Map<TResolvedPaint, TResolvedPaint>(),
		stops: new Map<string, TGradientStop[]>(),
	}));

	return withFlatPixels(groups).map((group) => {
		const isAdded = group.blend === "add" || group.blend === "screen";
		const { paints, stops } = known[isAdded ? 1 : 0];
		const paintOf = (paint: TResolvedPaint) => {
			let made = paints.get(paint);

			if (!made) {
				made = inkedPaint(paint, (color) => inked(color, isAdded), stops);
				paints.set(paint, made);
			}

			return made;
		};

		return {
			...group,
			glow: group.glow && {
				...group.glow,
				color: group.glow.color && inked(group.glow.color, isAdded),
			},
			items: group.items.map(
				(item): IDrawItem => ({
					...item,
					...(item.fill && { fill: { ...item.fill, paint: paintOf(item.fill.paint) } }),
					...(item.stroke && { stroke: { ...item.stroke, paint: paintOf(item.stroke.paint) } }),
				}),
			),
		};
	});
};

/** Where each plate lies: as the finish says, or dealt round a circle from its seed. */
const placesOf = (finish: TMisprint, count: number) => {
	if (finish.plates.length > 0) {
		return Array.from({ length: count }, (_, i) => finish.plates[i % finish.plates.length]);
	}

	const random = seededRandom(finish.seed * 7919 + 11);
	const start = random() * TAU;

	return Array.from({ length: count }, (_, i) => {
		// Each a good part of a turn on from the last, so no two lie the same way.
		const way = start + i * TAU * 0.382 + (random() - 0.5) * 0.5;
		const far = 0.62 + random() * 0.38;

		return { x: Math.cos(way) * far, y: Math.sin(way) * far, turn: (random() - 0.5) * 0.12 };
	});
};

export const misprinted = (
	groups: IDrawGroup[],
	finish: TMisprint,
	sheet: IFinishSheet,
	/** How much of the picture nothing is drawn on. */
	bare: number,
): IDrawGroup[] => {
	if (finish.shift === 0 || groups.length === 0) {
		return groups;
	}

	const { box, unit, matrix } = sheet;
	const press = pressOf(finish, groups, sheet, bare);
	const { paper, isDark, platesOf: separate } = press;
	const under = channelsOf(paper);
	const middle: TVec = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	const places = placesOf(finish, press.count);
	const shift = finish.shift * unit;
	// Everything is printed a hair larger, so no plate leaves the picture's edge bare.
	const [halfWidth, halfHeight] = [middle[0] - box.minX, middle[1] - box.minY];
	const bleed = places.reduce((most, { x, y, turn }) => {
		const swing = Math.abs(Math.sin(degToRad(turn)));

		return Math.max(
			most,
			(Math.abs(x) * shift + halfHeight * swing) / halfWidth,
			(Math.abs(y) * shift + halfWidth * swing) / halfHeight,
		);
	}, 0);
	const depth = sheet.layers.length;
	const cut = boxPath(box);
	const movedBy = ({ x, y, turn }: (typeof places)[number]) =>
		multiply(
			matrix,
			multiply(
				multiply(
					translation(x * shift, y * shift),
					around(middle, multiply(rotation(degToRad(turn)), scaling(1 + bleed, 1 + bleed))),
				),
				invert(matrix),
			),
		);
	const paperUnder = laid(sheet, `${finish.id}-paper`, [filled(cut, paper)]);
	const blend = isDark ? "screen" : "multiply";

	if (!separate) {
		// The picture as it is, put down in one ink after the other: what each keeps back of a color
		// goes by red, green and blue alone, so it can be told of what's drawn.
		const layer: IDrawLayer = {
			id: `${sheet.id}:${finish.id}`,
			opacity: 1,
			blend,
			clips: sheetCut(sheet),
			prints: places.map((place, k) => ({
				matrix: movedBy(place),
				curves: press.shares[k].map((share, i) =>
					curveOf(share, under[i], isDark),
				) as IPrint["curves"],
			})),
		};

		return [
			paperUnder,
			laid(sheet, `${finish.id}-ground`, [filled(boxPath(grownBox(box, 1)), paper)], {
				layers: [layer],
			}),
			...groups.map((group) => ({
				...group,
				layers: [
					...(group.layers ?? []).slice(0, depth),
					layer,
					...(group.layers ?? []).slice(depth),
				],
			})),
		];
	}

	const known = new Map<string, TTones[]>();
	const platesOf = (color: string, isAdded: boolean) => {
		const key = isAdded ? `+${color}` : color;
		let made = known.get(key);

		if (!made) {
			made = separate(tonesOn(channelsOf(color), isAdded ? [0, 0, 0] : under, isDark));
			known.set(key, made);
		}

		return made;
	};
	const made: IDrawGroup[] = [paperUnder];
	places.forEach((place, k) => {
		const layer: IDrawLayer = {
			id: `${sheet.id}:${finish.id}:${k}`,
			opacity: 1,
			blend,
			clips: sheetCut(sheet),
		};
		const inkOf = (color: string, isAdded: boolean) => {
			const tones = platesOf(color, isAdded)[k];
			const [r, g, b] = tones.map((tone) => (isDark ? 1 - tone : tone) * 255);

			return toHex({ r, g, b, a: parseColor(color).a });
		};
		const moved = movedBy(place);
		const printed = recolored(groups, inkOf);
		made.push(
			laid(
				sheet,
				`${finish.id}-${k}`,
				[filled(boxPath(grownBox(box, 1)), isDark ? "#000000" : "#ffffff")],
				{
					layers: [layer],
				},
			),
			...printed.map((group) => ({
				...group,
				shapeId: `${group.shapeId}:${finish.id}-${k}`,
				drawnWithId: sheet.id,
				layers: [
					...(group.layers ?? []).slice(0, depth),
					layer,
					...(group.layers ?? []).slice(depth).map((one) => ({ ...one, id: `${one.id}:${k}` })),
				],
				items: group.items.map((item) => ({ ...item, matrix: multiply(moved, item.matrix) })),
			})),
		);
	});

	return made;
};
