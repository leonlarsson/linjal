import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { labOf, lightnessOf, parseColor, type TLab, toHex } from "#/lib/color";
import { clamp, lerp } from "#/lib/math";
import { dot3 } from "#/lib/vector3";

import type { IDrawGroup } from "../display/drawList";
import type { TPattern } from "../patterns/patternSchema";
import type { TBlend } from "../schema/look";

import { boundsOnPage, boxPath, filled, grownBox, type IFinishSheet, laid } from "./finishParts";
import { recolored } from "./finishPlates";
import { BARE_GROUND, colorsSeen, type ISeenColor } from "./finishReading";
import type { TFinish } from "./finishSchema";
import type { IShade } from "./pictureColors";

/**
 * One ink: a picture of any colors as the plate that would print it in a single ink.
 * What there's most of is left as paper.
 */

type TInk = Extract<TFinish, { kind: "ink" }>;

interface ITone {
	at: number;
	share: number;
}

const wayOfMost = (seen: ISeenColor[], whole: number): TLab => {
	const labs = seen.map(({ color, share }) => ({ lab: labOf(color), share: share / whole }));
	const middle = [0, 1, 2].map((i) =>
		labs.reduce((sum, { lab, share }) => sum + lab[i] * share, 0),
	);
	const spread = [0, 1, 2].map((i) =>
		[0, 1, 2].map((j) =>
			labs.reduce(
				(sum, { lab, share }) => sum + (lab[i] - middle[i]) * (lab[j] - middle[j]) * share,
				0,
			),
		),
	);
	let way: TLab = [-1, 0.02, 0.02];

	for (let round = 0; round < 40; round++) {
		const next = spread.map((row) => dot3(row as TLab, way)) as TLab;
		const long = Math.hypot(...next);

		if (long < 1e-9) {
			break;
		}

		way = next.map((one) => one / long) as TLab;
	}

	return way[0] > 0 ? (way.map((one) => -one) as TLab) : way;
};

/** Where on the line so much of the picture lies before. */
const toneAt = (tones: ITone[], share: number) => {
	let sum = 0;

	for (const tone of tones) {
		sum += tone.share;

		if (sum >= share) {
			return tone.at;
		}
	}

	return tones.at(-1)?.at ?? 0;
};

const ONE_COLOR = 0.02;
/** Tones no further apart than this are one, or so great a share of all there is where that's less. */
const ALIKE = 0.05;
const ALIKE_SHARE = 0.2;
const IS_PAPER = 0.08;
const IS_GROUND = 0.3;
/** How thick a coat what's furthest past the ground gets, before it's bent. */
const PAST_GROUND = 0.3;
const USUAL_COVER = 0.62;
const [LEAST_BEND, MOST_BEND] = [0.4, 1.7];

/** How thick a coat each color is, from 0 for paper to 1 for all the ink there is. */
export const coversOf = (
	colors: ISeenColor[],
	bare: number,
	prints: TInk["prints"],
): ((color: string) => number) => {
	const whole = colors.reduce((sum, { share }) => sum + share, 0);

	if (whole <= 0) {
		return () => 1;
	}

	const way = wayOfMost(colors, whole);
	const placeOf = (color: string) => dot3(labOf(color), way);
	const tones = colors
		.map(({ color, share }) => ({ at: placeOf(color), share: share / whole }))
		.sort((one, other) => one.at - other.at);
	let [light, dark] = [toneAt(tones, 0.004), toneAt(tones, 0.996)];

	if (dark - light < ONE_COLOR && bare <= BARE_GROUND) {
		// So few marks on a ground are still what there is to print, not a stray tone to pass over.
		[light, dark] = [tones[0].at, tones[tones.length - 1].at];
	}

	const reach = dark - light;

	if (reach < ONE_COLOR) {
		return () => (bare > BARE_GROUND || prints !== "auto" ? 1 : USUAL_COVER);
	}

	const alike = Math.min(ALIKE, reach * ALIKE_SHARE);
	const near = (at: number, within: number) =>
		tones.filter((tone) => Math.abs(tone.at - at) <= within + 1e-9);
	const amountNear = (at: number, within: number) =>
		near(at, within).reduce((sum, { share }) => sum + share, 0);
	/** Of some tones, the one there's most of within so little of it. */
	const mostOf = (some: ITone[], within: number) =>
		some.reduce(
			(best, { at }) => {
				const amount = amountNear(at, within);

				return amount > best.amount + 1e-9 ? { at, amount } : best;
			},
			{ at: light, amount: 0 },
		);
	const { at: amongMost, amount } = mostOf(tones, alike);
	const most = { at: mostOf(near(amongMost, alike), 0).at, amount };
	const middle = tones.reduce((sum, { at, share }) => sum + at * share, 0);
	const isGround = bare <= BARE_GROUND && most.amount > IS_GROUND;
	const printsDark =
		prints === "auto"
			? isGround
				? dark - most.at >= most.at - light
				: (middle - light) / reach <= 0.56
			: prints === "dark";
	const full = printsDark ? dark : light;
	const edge = printsDark ? light : dark;
	const hasPaper = prints !== "auto" && amountNear(edge, alike) >= IS_PAPER;
	const leavesGround = isGround && !hasPaper && Math.abs(full - most.at) > reach * 0.4;
	const clear = leavesGround ? most.at : edge;
	const none = leavesGround ? alike : 0;
	// A coat can't be thinner than none, so what lies past the ground is a thin one of its own.
	// Left as paper too it would be lost.
	const thicknessAt = (at: number) => {
		const far = Math.max(Math.abs(at - clear) - none, 0);

		return at > clear === full > clear
			? Math.min(far / (Math.abs(full - clear) - none), 1)
			: Math.min(far / reach, 1) * PAST_GROUND;
	};
	const printed = tones
		.map(({ at, share }) => ({ at: thicknessAt(at), share }))
		.filter(({ at }) => at > 0.06)
		.sort((one, other) => one.at - other.at);
	const usual = toneAt(printed, printed.reduce((sum, { share }) => sum + share, 0) / 2);
	const bend = clamp(
		Math.log(USUAL_COVER) / Math.log(clamp(usual, 0.02, 0.98)),
		LEAST_BEND,
		MOST_BEND,
	);

	return (color) => thicknessAt(placeOf(color)) ** bend;
};

/** What a color no place looked at has counts for: hairlines are missed by most of them. */
const UNSEEN_SHARE = 0.002;
const MOST_UNSEEN = 24;

/** The colors with those of the lines and fills that were missed, so the finest line is reckoned with. */
const withUnseen = (seen: ISeenColor[], groups: IDrawGroup[]): ISeenColor[] => {
	const known = new Set(seen.map(({ color }) => color));
	const missed = new Set<string>();

	for (const { fill, stroke } of groups.flatMap((group) => group.items)) {
		for (const paint of [fill?.paint, stroke?.paint]) {
			if (paint?.kind === "solid" && !known.has(paint.color) && missed.size < MOST_UNSEEN) {
				missed.add(paint.color);
			}
		}
	}

	return [...seen, ...[...missed].map((color) => ({ color, share: UNSEEN_SHARE }))];
};

/** So thick a coat of ink on a paper. */
const coatOf = (paper: string, ink: string, cover: number, alpha: number) => {
	const [from, to] = [parseColor(paper), parseColor(ink)];

	return toHex({
		r: lerp(from.r, to.r, cover),
		g: lerp(from.g, to.g, cover),
		b: lerp(from.b, to.b, cover),
		a: alpha,
	});
};

/** What a coat has to be to come out as itself once it's mixed in with its paper by a blend. */
const mixedOnto = (paper: string, coat: string, blend: TBlend) => {
	const [under, wanted] = [parseColor(paper), parseColor(coat)];
	const part = (from: number, to: number) =>
		blend === "multiply"
			? Math.min((to / Math.max(from, 1)) * 255, 255)
			: Math.max(255 - ((255 - to) / Math.max(255 - from, 1)) * 255, 0);

	return toHex({
		r: part(under.r, wanted.r),
		g: part(under.g, wanted.g),
		b: part(under.b, wanted.b),
		a: wanted.a,
	});
};

/** What a picture is judged by for its one ink: its colors, how much there is of each, and what's bare. */
export interface IInkReading {
	colors: ISeenColor[];
	bare: number;
	/** What the places of the picture look like, for pixels to pick their colors from (`shadesIn()`). */
	shades?: IShade[];
}

export const inkReadingOf = (groups: IDrawGroup[], sheet: IFinishSheet): IInkReading => {
	const { colors, bare } = colorsSeen(groups, boundsOnPage(sheet));

	return { colors: withUnseen(colors, groups), bare };
};

/** The picture with every color in it as thick a coat of the one ink as it comes to, on its paper. */
export const inOneInk = (
	groups: IDrawGroup[],
	{ id, color: ink, paperColor, strength, prints }: TInk,
	sheet: IFinishSheet,
): IDrawGroup[] => {
	const { colors, bare } = sheet.atRest ?? inkReadingOf(groups, sheet);
	const coverOf = coversOf(colors, bare, prints);
	const known = new Map<string, string>();
	const isInkDarker = lightnessOf(ink) < lightnessOf(paperColor);
	/** Light that's added goes on as ink, or it's lost on pale paper, and what darkens likewise on dark. */
	const blendOf = (blend: TBlend): TBlend => {
		const isLight = blend === "add" || blend === "screen";

		// Light in a lighter ink shows as it is, and so does what darkens in a darker one.
		if ((!isLight && blend !== "multiply") || isLight !== isInkDarker) {
			return blend;
		}

		// What changes nothing when it's mixed in: as paper it has to go on changing nothing.
		const isPaperNothing = coverOf(blend === "multiply" ? "#ffffff" : "#000000") < 0.5;
		const darkens = isPaperNothing === isInkDarker;

		return darkens === (blend === "multiply") ? blend : darkens ? "multiply" : "screen";
	};

	return [
		laid(sheet, `${id}-paper`, [filled(boxPath(grownBox(sheet.box, 1)), paperColor)]),
		...recolored(groups, (color, _isAdded, blend) => {
			const mixed = blendOf(blend);
			// What was mixed in another way until now has the paper's own color taken out.
			const name = mixed === blend ? color : `${color} ${mixed}`;
			let made = known.get(name);

			if (!made) {
				made = coatOf(paperColor, ink, coverOf(color) * strength, parseColor(color).a);
				made = mixed === blend ? made : mixedOnto(paperColor, made, mixed);
				known.set(name, made);
			}

			return made;
		}).map((group) => ({ ...group, blend: blendOf(group.blend) })),
	];
};

/**
 * A finish that's judged by the picture at rest, as a moving pattern's settings have it at a time.
 * It takes along what the pattern is then, wherever that frame is made and drawn.
 * It's no part of a document or a link.
 */
type TPosedFinish = TFinish & { atRest?: TPatternSettings };

/** The finishes that pick their colors once for a whole loop: an ink its coats, pixels their palette. */
export const goesByRest = ({ kind }: Pick<TFinish, "kind">) =>
	["ink", "pixels", "dither"].includes(kind);

export const atRestOf = (finishes: TFinish[]): TPatternSettings | null =>
	finishes.reduce<TPatternSettings | null>(
		(found, finish) => found ?? (finish as TPosedFinish).atRest ?? null,
		null,
	);

const restOf = new WeakMap<object, TPatternSettings>();

/** Settings as they are at a time, with what they are at rest for the finishes that go by it. */
export const withRestKept = <T extends TPatternSettings>(posed: T, settings: T): T => {
	if (posed === settings || !settings.finishes.some(goesByRest)) {
		return posed;
	}

	const { box: _, ...own } = settings as T & Partial<TPattern>;
	const atRest = restOf.get(settings) ?? ({ ...own, finishes: [] } as unknown as TPatternSettings);
	restOf.set(settings, atRest);

	return {
		...posed,
		finishes: posed.finishes.map((one) => (goesByRest(one) ? { ...one, atRest } : one)),
	};
};

/** Settings without that again, for when they're kept: an edit made on a frame starts from it. */
export const withoutRest = <T extends Pick<TPattern, "finishes">>(settings: T): T =>
	atRestOf(settings.finishes)
		? {
				...settings,
				finishes: settings.finishes.map((one) => {
					const { atRest: _, ...rest } = one as TPosedFinish;

					return rest as TFinish;
				}),
			}
		: settings;
