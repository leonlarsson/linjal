import { hashToUnit } from "#/lib/math";

import { patternKindOf, variantOf, whyLeftOut } from "./kinds/kinds";
import { type TPatternSetting } from "./kinds/kindTypes";
import { drawsLines, linesAreOn } from "./lines";
import { colorMoodOf, colorsTowards, type TGroundUse } from "./moodColors";
import type { TPattern } from "./patternSchema";
import { thrownCountsOf } from "./random";
import { type IOwnNumber, type TPatternMood } from "./settings/kinds";
import { ownPatch, ownSettingsOf, ownValueOf } from "./settings/ownSettings";
import { isAngleOfColors, whyNoLineWidth } from "./settings/whyGreyed";
import { finestSizeIn, SIZE_LIMITS } from "./sizes";

/**
 * Moods: a pattern moved between two words (calm and busy, neat and wild, quiet and loud, dark and
 * light), for someone who knows how it should feel and not which settings do that. A mood is read
 * off the settings as they are, and moving it writes ordinary settings, many at once, each part of
 * the way to where that word is: there's nothing more in a link or a document.
 *
 * How it's worked out: each setting a mood moves has a place from 0 (the first word's end) to 1
 * (the second's), and the mood is where they are on average. Moved up, each goes the same share of
 * its own way left to 1, and down, to 0. So it starts where the pattern is, everything goes one
 * way, and what's read afterwards is what was asked for. A kind added later takes part by what its
 * entry says (`uses`, `randomSizes`, `randomCounts`) and by the `moods` of its own settings.
 */

type TSettings = Omit<TPattern, "box">;

/** The size of the picture a pattern fills, which says how fine its cells can get. */
interface IPictureSize {
	width: number;
	height: number;
}

const USUAL_PICTURE: IPictureSize = { width: 1920, height: 1080 };

export interface IPatternMood {
	id: TPatternMood;
	/** The words at its two ends, and what a pattern moved that way is called. */
	from: string;
	to: string;
	less: string;
	more: string;
	/** What moving it does, for its tooltip. */
	about: string;
	/** What it changes, which is what a hold stops it from. */
	changes: "colors" | "layout";
}

export const PATTERN_MOODS: IPatternMood[] = [
	{
		id: "busy",
		from: "Calm",
		to: "Busy",
		less: "Calmer",
		more: "Busier",
		about: "Fewer and larger, or more and smaller.",
		changes: "layout",
	},
	{
		id: "wild",
		from: "Neat",
		to: "Wild",
		less: "Neater",
		more: "Wilder",
		about: "Even and straight, or irregular, off center and turned.",
		changes: "layout",
	},
	{
		id: "loud",
		from: "Quiet",
		to: "Loud",
		less: "Quieter",
		more: "Louder",
		about: "Colors close together and soft, or far apart and strong.",
		changes: "colors",
	},
	{
		id: "light",
		from: "Dark",
		to: "Light",
		less: "Darker",
		more: "Lighter",
		about: "A dark ground, or a light one, with the other colors keeping clear of it.",
		changes: "colors",
	},
];

export const moodOfId = (id: TPatternMood) =>
	PATTERN_MOODS.find((mood) => mood.id === id) ?? PATTERN_MOODS[0];

/** One setting a mood moves. */
interface IMoodPart {
	/** Where it is on its way: 0 at the first word's end, 1 at the second's; past either is further out. */
	place: number;
	/** How much it counts beside the others in where the mood is. */
	weight: number;
	/** The settings with it somewhere else on its way. */
	at: (settings: TSettings, place: number) => TSettings;
}

/** The way a mood moves the settings any kind can have; the rest it leaves alone. */
const MOOD_WAYS: Record<TPatternMood, Partial<Record<TPatternSetting, 1 | -1>>> = {
	busy: { size: -1, count: 1 },
	wild: { stray: 1, angle: 1, center: 1, twist: 1 },
	loud: {},
	light: {},
};

const round = (value: number, step: number) => Math.round(value / step) * step;
const hundredths = (value: number) => Math.round(value * 100) / 100;

/** A part that runs from one amount to another, by even steps or (a size, a count) by even times. */
const partBetween = (
	value: number,
	[from, to]: [number, number],
	way: 1 | -1,
	weight: number,
	write: (settings: TSettings, value: number) => TSettings,
	isByTimes = false,
): IMoodPart => {
	const scale = isByTimes ? Math.log : (one: number) => one;
	const back = isByTimes ? Math.exp : (one: number) => one;
	const [start, end] = way > 0 ? [scale(from), scale(to)] : [scale(to), scale(from)];

	return {
		place: (scale(value) - start) / (end - start || 1),
		weight,
		at: (settings, place) => write(settings, back(start + place * (end - start))),
	};
};

/** How far off the middle a pattern's center goes, how far its rays curl, and how far it's turned. */
const WILD_CENTER = 0.3;
const WILD_TWIST = 0.9;
const WILD_TURN = 22;

/** The peaks and valleys of a land that has no height of its own: all higher or lower alike. */
const landformsPart = (settings: TSettings, way: 1 | -1): IMoodPart | null => {
	const highest = Math.max(0, ...settings.ridgelines.landforms.map((one) => Math.abs(one.height)));

	if (highest === 0) {
		return null;
	}

	return partBetween(highest, [0.12, 0.95], way, 3, (to, height) => ({
		...to,
		ridgelines: {
			...to.ridgelines,
			landforms: settings.ridgelines.landforms.map((one) => ({
				...one,
				height: hundredths((one.height * height) / highest),
			})),
		},
	}));
};

/** The settings any kind can have that this mood moves on this one. */
const partOf = (
	settings: TSettings,
	setting: TPatternSetting,
	way: 1 | -1,
	picture: IPictureSize,
): IMoodPart | null => {
	const kind = patternKindOf(settings.kind);

	switch (setting) {
		case "size": {
			const [smallest, largest] = kind.randomSizes;
			const [least, limit] = kind.sizeRange ?? SIZE_LIMITS;
			const finest = Math.max(smallest * 0.75, least, finestSizeIn(settings, picture));

			return partBetween(
				settings.size,
				[finest, Math.max(Math.min(largest * 1.7, limit), finest * 1.5)],
				way,
				2,
				(to, size) => ({ ...to, size: Math.max(Math.round(size), least) }),
				true,
			);
		}
		case "count": {
			const [fewest, most] = thrownCountsOf(settings);

			if (fewest === most) {
				// Made with one count: how many there are is another picture, not a busier one.
				return null;
			}

			const [least, limit] = kind.countRange ?? [1, 100];

			return partBetween(
				settings.count,
				[Math.max(Math.round(fewest * 0.6), least), Math.min(Math.round(most * 1.4), limit)],
				way,
				2,
				(to, count) => ({ ...to, count: Math.round(count) }),
				true,
			);
		}
		case "stray":
			return partBetween(settings.stray, [0, 1], way, 3, (to, stray) => ({
				...to,
				stray: hundredths(stray),
			}));
		case "height":
			if (whyLeftOut(settings, "height")) {
				return landformsPart(settings, way);
			}

			return partBetween(settings.height, [0.12, 0.95], way, 3, (to, height) => ({
				...to,
				height: hundredths(height),
			}));
		case "cellGap":
			return partBetween(settings.cellGap, [0, 0.3], way, 1, (to, cellGap) => ({
				...to,
				cellGap: hundredths(cellGap),
			}));
		case "twist": {
			const side = settings.twist < 0 ? -1 : 1;

			return partBetween(Math.abs(settings.twist), [0, WILD_TWIST], way, 1, (to, twist) => ({
				...to,
				twist: hundredths(twist * side),
			}));
		}
		case "center": {
			const [x, y] = [settings.center[0] - 0.5, settings.center[1] - 0.5];
			const off = Math.hypot(x, y);
			// From the middle it goes a way of its own, the same for the same throw.
			const turn = hashToUnit(`center ${settings.seed}`) * Math.PI * 2;
			const [towardsX, towardsY] =
				off > 0.005 ? [x / off, y / off] : [Math.cos(turn), Math.sin(turn)];

			return partBetween(off, [0, WILD_CENTER], way, 1, (to, out) => ({
				...to,
				center: [
					hundredths(Math.min(Math.max(0.5 + towardsX * out, 0), 1)),
					hundredths(Math.min(Math.max(0.5 + towardsY * out, 0), 1)),
				],
			}));
		}
		case "angle": {
			if (isAngleOfColors(settings)) {
				return null;
			}

			// Straight or on the diagonal is neat, whichever is nearer.
			const straight = round(settings.angle, 45);
			const off = settings.angle - straight;
			const side = off < 0 ? -1 : 1;

			return partBetween(Math.abs(off), [0, WILD_TURN], way, 1, (to, turned) => ({
				...to,
				angle: Math.round(straight + turned * side),
			}));
		}
		default:
			return null;
	}
};

/** How far a kind's own setting goes: a little past what's thrown, which is what looks good. */
const reachOf = ({ thrown, thrownOften, min, max }: IOwnNumber): [number, number] | null => {
	if (!thrown) {
		return null;
	}

	const [low, high] = thrown;
	// Something most throws leave off starts from nothing.
	const from = (thrownOften ?? 1) < 1 ? min : low - (high - low) * 0.2;

	return [Math.max(from, min), Math.min(high + (high - low) * 0.15, max)];
};

/** The parts of a mood that only this kind has. */
const ownPartsOf = (settings: TSettings, mood: TPatternMood): IMoodPart[] =>
	ownSettingsOf(settings.kind).flatMap((one) => {
		const way = one.type === "number" ? one.moods?.[mood] : undefined;

		if (one.type !== "number" || !way || one.whyOff?.(settings) || one.isLeftOut?.(settings)) {
			return [];
		}

		const reach = reachOf(one);
		const value = ownValueOf(settings, one.path);

		if (!reach || typeof value !== "number") {
			return [];
		}

		const by = one.by ?? 1;

		return [
			partBetween(value * by, reach, way, 1, (to, shown) => ({
				...to,
				...ownPatch(to, one.path, Math.round((round(shown, one.step) / by) * 1e6) / 1e6),
			})),
		];
	});

/** What a mood moves of this pattern, its colors aside. */
const partsOf = (settings: TSettings, mood: TPatternMood, picture: IPictureSize): IMoodPart[] => {
	const kind = patternKindOf(settings.kind);
	const ways: Partial<Record<TPatternSetting, 1 | -1 | 0>> = {
		...MOOD_WAYS[mood],
		...kind.moods?.[mood],
	};
	const parts = kind.uses.flatMap((setting) => {
		const way = ways[setting];
		const part =
			way && (setting === "height" || !whyLeftOut(settings, setting))
				? partOf(settings, setting, way, picture)
				: null;

		return part ? [part] : [];
	});

	return [...parts, ...ownPartsOf(settings, mood)];
};

const averageOf = (parts: IMoodPart[]) => {
	const whole = parts.reduce((sum, one) => sum + one.weight, 0);

	return (
		parts.reduce((sum, one) => sum + Math.min(Math.max(one.place, 0), 1) * one.weight, 0) / whole
	);
};

/** What a pattern's colors lie on, which says what the color moods do to them. */
const groundUseOf = (settings: Pick<TSettings, "kind" | "variant">): TGroundUse => {
	const { family, variants, ground: usual } = patternKindOf(settings.kind);
	const variant = variantOf(settings);
	const ground = variants?.find((one) => one.value === variant)?.ground ?? usual;

	if (ground === "page") {
		return "page";
	}

	// Drawn as lines alone, bands cover nothing.
	return (ground === "covered" || family === "mesh") && !drawsLines(settings) ? "cells" : "ground";
};

/** The colors that show: a mesh shaded by a light is all its first one. */
const colorsShownOf = ({
	kind,
	coloring,
	colors,
}: Pick<TSettings, "kind" | "coloring" | "colors">) =>
	coloring === "facets" && patternKindOf(kind).uses.includes("coloring")
		? colors.slice(0, 1)
		: colors;

const isOfColors = (mood: TPatternMood): mood is "loud" | "light" =>
	moodOfId(mood).changes === "colors";

/** Why a mood can't do anything for this pattern, or null when it can. */
export const whyMoodIsOff = (
	settings: TSettings,
	mood: TPatternMood,
	picture = USUAL_PICTURE,
): string | null => {
	const { name, ground } = patternKindOf(settings.kind);

	if (mood === "light" && ground === "page") {
		return `${name} have no ground of their own: the page behind them shows.`;
	}

	if (isOfColors(mood)) {
		const shown = colorsShownOf(settings);

		if (colorMoodOf(shown, mood, groundUseOf(settings)) !== null) {
			return null;
		}

		// Another color would change nothing where a light shades the first one alone.
		return shown.length < settings.colors.length
			? "Facets shades the first color alone, and there's too little color in it to change."
			: "There's too little color to change: add one.";
	}

	if (partsOf(settings, mood, picture).length > 0) {
		return null;
	}

	return mood === "wild"
		? `Nothing in ${name} can be irregular: they always lie as they do.`
		: `${name} has no size or number to change.`;
};

/** Where a pattern is on a mood's way, from 0 (its first word) to 1 (its second). */
export const moodOf = (
	settings: TSettings,
	mood: TPatternMood,
	picture = USUAL_PICTURE,
): number => {
	if (isOfColors(mood)) {
		return colorMoodOf(colorsShownOf(settings), mood, groundUseOf(settings)) ?? 0;
	}

	const parts = partsOf(settings, mood, picture);

	return parts.length === 0 ? 0 : averageOf(parts);
};

/** What goes along with a size or a number, for the picture to stay as strong as it was. */
const withFollowers = (from: TSettings, to: TSettings): TSettings => {
	const { uses, moods } = patternKindOf(from.kind);
	let next = to;

	// Marks are a little smaller the more there are, so they fill more of the picture and still
	// have room.
	if (uses.includes("size") && moods?.busy?.size === 0 && from.count !== to.count) {
		const size = from.size * (from.count / to.count) ** 0.35;
		next = { ...next, size: Math.min(Math.max(Math.round(size), SIZE_LIMITS[0]), SIZE_LIMITS[1]) };
	}

	// Lines thin out with the cells they're round, or fine cells drown in them, but not so far
	// that a fine pattern fades away.
	if (
		uses.includes("size") &&
		from.size !== next.size &&
		linesAreOn(from) &&
		!whyNoLineWidth(from)
	) {
		const width = round(from.lineWidth * Math.sqrt(next.size / from.size), 0.5);
		next = {
			...next,
			lineWidth: Math.min(Math.max(width, Math.min(from.lineWidth, 1.5)), 24),
		};
	}

	return next;
};

/**
 * The pattern with a mood moved to `value` (0 to 1). Everything else about it stays: its kind, its
 * seed, and whatever the mood has no say in.
 */
export const withMood = <T extends TSettings>(
	settings: T,
	mood: TPatternMood,
	value: number,
	picture = USUAL_PICTURE,
): T => {
	const now = moodOf(settings, mood, picture);
	const wanted = Math.min(Math.max(value, 0), 1);

	if (whyMoodIsOff(settings, mood, picture) || Math.abs(wanted - now) < 0.0005) {
		return settings;
	}

	const isUp = wanted > now;
	const share = isUp ? (wanted - now) / (1 - now) : (now - wanted) / now;
	const moved = partsOf(settings, mood, picture).reduce<TSettings>((next, part) => {
		// One already past the end it's going to stays there.
		if (isUp ? part.place >= 1 : part.place <= 0) {
			return next;
		}

		return part.at(next, isUp ? part.place + (1 - part.place) * share : part.place * (1 - share));
	}, settings);

	if (isOfColors(mood)) {
		const { colors, lineColor } = settings;
		// A line color picked by hand goes along, as one more color among them.
		const towards = (from: string[]) =>
			colorsTowards(from, mood, groundUseOf(settings), isUp, share);
		const all = towards(lineColor ? [...colors, lineColor] : colors);
		const shown = colorsShownOf(settings);
		// Shaded by a light, the one color that shows goes by itself alone, the rest along with it.
		const first = shown.length < colors.length ? towards(shown) : [];

		return {
			...settings,
			...moved,
			colors: [...first, ...all.slice(first.length, colors.length)],
			lineColor: lineColor ? all[colors.length] : null,
		};
	}

	return { ...settings, ...withFollowers(settings, moved) };
};
