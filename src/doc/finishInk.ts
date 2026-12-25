import { labOf, parseColor, type TLab, toHex } from "#/lib/color";
import { clamp, lerp } from "#/lib/math";

import type { IDrawGroup } from "./displayList";
import { boundsOnPage, type IFinishSheet } from "./finishParts";
import { recolored } from "./finishPlates";
import { BARE_GROUND, colorsSeen, type ISeenColor } from "./finishReading";
import type { TFinish } from "./schema";

/**
 * One ink: a picture of any colors as the plate that would print it in a single ink, every color a
 * thinner or thicker coat of it. What there's most of is left as paper, since a plate that covers
 * the whole sheet prints nothing anyone can see, and what's left is spread over all the ink can do.
 *
 * What a color comes to goes by a line through the picture's own colors, the way they differ most:
 * mostly from light to dark, but two colors as light as each other are still told apart.
 */

type TInk = Extract<TFinish, { kind: "ink" }>;

/** One color of the picture, by where it is on that line and how much of the picture it is. */
interface ITone {
	at: number;
	share: number;
}

const dot = (one: TLab, other: TLab) => one[0] * other[0] + one[1] * other[1] + one[2] * other[2];

/** The way colors differ most, as a direction in OKLab that points to the dark. */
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
		const next = spread.map((row) => dot(row as TLab, way)) as TLab;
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

/** Tones no further apart than this are taken for one when what there's most of is looked for. */
const ALIKE = 0.05;
/** A tone there's this much of is a ground, whichever tones there are to either side of it. */
const IS_GROUND = 0.3;
/** How thick a coat what's furthest past the ground gets, before it's bent. */
const PAST_GROUND = 0.3;
/** How thick the coat is in the middle of what's printed, and how far it's bent to be. */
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
	const placeOf = (color: string) => dot(labOf(color), way);
	const tones = colors
		.map(({ color, share }) => ({ at: placeOf(color), share: share / whole }))
		.sort((one, other) => one.at - other.at);
	const [light, dark] = [toneAt(tones, 0.004), toneAt(tones, 0.996)];
	const reach = dark - light;
	if (reach < 0.02) {
		// One color alone: all of it prints, on whatever is bare.
		return () => (bare > BARE_GROUND || prints !== "auto" ? 1 : USUAL_COVER);
	}
	const amountNear = (at: number) =>
		tones.reduce((sum, tone) => sum + (Math.abs(tone.at - at) <= ALIKE ? tone.share : 0), 0);
	const most = tones.reduce(
		(best, { at }) => {
			const amount = amountNear(at);
			return amount > best.amount + 1e-9 ? { at, amount } : best;
		},
		{ at: light, amount: 0 },
	);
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
	const clear = isGround && Math.abs(full - most.at) > reach * 0.4 ? most.at : edge;
	// A coat can't be thinner than none, so what lies past the ground is a thin one of its own:
	// left as paper too it would be lost.
	const thicknessAt = (at: number) => {
		const coat = (at - clear) / (full - clear);
		return coat >= 0 ? Math.min(coat, 1) : Math.min(Math.abs(at - clear) / reach, 1) * PAST_GROUND;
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

/**
 * So thick a coat of ink on a paper. A thin one is less of the ink, not a paler ink: what's in
 * between is as far between the two as there's ink, channel by channel, as light through it is.
 */
const coatOf = (paper: string, ink: string, cover: number, alpha: number) => {
	const [from, to] = [parseColor(paper), parseColor(ink)];
	return toHex({
		r: lerp(from.r, to.r, cover),
		g: lerp(from.g, to.g, cover),
		b: lerp(from.b, to.b, cover),
		a: alpha,
	});
};

/** The picture with every color in it as thick a coat of the one ink as it comes to. */
export const inOneInk = (
	groups: IDrawGroup[],
	{ color: ink, paperColor, strength, prints }: TInk,
	sheet: IFinishSheet,
): IDrawGroup[] => {
	const { colors, bare } = colorsSeen(groups, boundsOnPage(sheet));
	const coverOf = coversOf(withUnseen(colors, groups), bare, prints);
	const known = new Map<string, string>();
	return recolored(groups, (color) => {
		let made = known.get(color);
		if (!made) {
			made = coatOf(paperColor, ink, coverOf(color) * strength, parseColor(color).a);
			known.set(color, made);
		}
		return made;
	});
};
