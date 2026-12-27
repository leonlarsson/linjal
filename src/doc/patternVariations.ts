import { colorOfLab, labOf } from "#/lib/color";
import { hashToUnit, seededRandom } from "#/lib/math";

import {
	NOTHING_HELD,
	randomPatternFor,
	shuffled,
	type THeld,
	thrownFrom,
	withFrameOf,
	withHeld,
} from "./patternHolds";
import { moodOf, moodOfId, PATTERN_MOODS, whyMoodIsOff, withMood } from "./patternMoods";
import type { TPatternMood } from "./patternOwnSettings";
import { isRepeating, whyNoRepeat, whyNoRoundGradient } from "./patternRepeats";
import { withSkyKeptInSight, withSkyPlacedAnew } from "./patternSky";
import {
	colorSetPatch,
	colorSetsFor,
	colorsFor,
	MARK_SHAPE_NAMES,
	PATTERN_COLOR_SETS,
	patternKindOf,
	randomColors,
	type TPatternOptions,
	variantOf,
	whyNoStyle,
	withVariant,
} from "./patterns";
import {
	type IPictureLook,
	isNearlyBlank,
	isNearlySame,
	lookDistance,
	richnessOf,
} from "./pictureLook";

/**
 * Six variations of a pattern, to choose from instead of setting anything: three close to it and
 * three further off, each a different kind of step, so there's always a safe one and a surprise.
 * All of them come from the pattern, a seed and what's held, so the same three give the same six.
 *
 * Each place has a list of steps it can take, tried in turn: a step says what it changes, in the
 * words it's shown with. `pickVariations()` asks for a look at each (a small render, which it
 * leaves to whoever calls it) and tries again for one that's too like the pattern in hand or
 * another of the six, or has too little in it.
 */

type TSettings = Omit<TPatternOptions, "box">;

export interface IPatternVariation {
	settings: TSettings;
	/** What's different, as its caption: "Busier", "Ember colors", "Herringbone". */
	change: string;
	/** The mood it's a step of, and which way, for the next six to go on from. */
	step?: IMoodStep;
}

export interface IMoodStep {
	mood: TPatternMood;
	isUp: boolean;
}

/** What all six can be told to differ in alone, instead of a bit of all. */
export const VARIATION_WAYS = ["colors", "layout", "mood", "kind"] as const;
export type TVariationWay = (typeof VARIATION_WAYS)[number];

export interface IVariationOptions {
	/** Which throw of six it is. */
	seed: number;
	held?: THeld;
	/** The size of the picture it fills. */
	picture?: { width: number; height: number };
	/** The step the pattern in hand was reached by: one of the six goes on the same way. */
	last?: IMoodStep;
	/** What the sixes before this one offered, in their words, when none of them was taken. */
	passed?: string[];
	/** There's little to see in the pattern in hand, so steps go towards more. */
	isSparse?: boolean;
	/**
	 * For going somewhere: the first is a step like the others, not the same settings arranged anew,
	 * and none is nearly blank or next to the same as another.
	 */
	hasNoShuffle?: boolean;
	/** The one thing they all differ in. Without it each place has a step of its own. */
	differsIn?: TVariationWay;
}

export const VARIATION_COUNT = 6;
/** How many of them, the first, are close to the pattern in hand; the rest are further off. */
export const NEAR_COUNT = 3;

/** Every mood both ways, those that look least alike next to each other. */
const MOOD_STEPS: IMoodStep[] = [
	{ mood: "busy", isUp: true },
	{ mood: "light", isUp: false },
	{ mood: "wild", isUp: true },
	{ mood: "loud", isUp: true },
	{ mood: "busy", isUp: false },
	{ mood: "light", isUp: true },
	{ mood: "loud", isUp: false },
	{ mood: "wild", isUp: false },
];

/** What a place can do at one try, or null when it can't do that for this pattern. */
type TStep = (random: () => number) => IPatternVariation | null;

const pickFrom = <T>(from: readonly T[], random: () => number) =>
	from[Math.floor(random() * from.length)];

const newSeed = (random: () => number) => 1 + Math.floor(random() * 9998);

/** Colors with the strongest that's neither dark nor pale put first. */
const strongestFirst = (colors: string[]) => {
	const worth = (color: string) => {
		const [L, a, b] = labOf(color);
		return Math.hypot(a, b) - Math.abs(L - 0.65) * 0.6;
	};
	const [first] = [...colors].sort((one, other) => worth(other) - worth(one));
	const rest = [...colors];
	rest.splice(colors.indexOf(first), 1);
	return [first, ...rest];
};

/** The pattern, in colors made for its kind where only those suit it. */
const inColorsThatSuit = (settings: TSettings, random: () => number): TSettings => {
	const { colorSets = [], suitsOwnColorsAlone } = patternKindOf(settings.kind);
	const isSuited =
		!suitsOwnColorsAlone ||
		colorSets.some(({ colors }) => colors.join() === settings.colors.join());
	return isSuited
		? settings
		: { ...settings, ...colorSetPatch(settings, pickFrom(colorSets, random)) };
};

/** How many ways of arranging it anew the first place looks at before it takes the best of them. */
const SHUFFLE_TRIES = 4;

const stepsFor = (settings: TSettings, options: IVariationOptions) => {
	const {
		held = NOTHING_HELD,
		picture,
		last,
		isSparse = false,
		hasNoShuffle = false,
		differsIn,
	} = options;
	const kind = patternKindOf(settings.kind);

	const shuffle = (random: () => number): IPatternVariation => ({
		settings: shuffled(settings, newSeed(random), picture),
		change: "Shuffled",
	});

	/** Part of the way to one of a mood's words, whichever there's more room towards. */
	const moodStep =
		(ids: TPatternMood[], by: number, given?: IMoodStep): TStep =>
		(random) => {
			const open = ids.filter(
				(id) => !held[moodOfId(id).changes] && !whyMoodIsOff(settings, id, picture),
			);
			if (open.length === 0) {
				return null;
			}
			const mood = given?.mood ?? pickFrom(open, random);
			if (!open.includes(mood)) {
				return null;
			}
			const now = moodOf(settings, mood, picture);
			const wantsMore = isSparse && mood !== "light";
			const isUp = given?.isUp ?? (wantsMore || random() < 1 - now);
			const room = isUp ? 1 - now : now;
			if (room < 0.12) {
				return null;
			}
			const amount = Math.min(by * (0.85 + random() * 0.4), room);
			const { less, more } = moodOfId(mood);
			return {
				settings: withSkyKeptInSight(
					settings,
					withHeld(
						settings,
						withMood(settings, mood, isUp ? now + amount : now - amount, picture),
						held,
					),
					picture,
				),
				change: isUp ? more : less,
				step: { mood, isUp },
			};
		};

	const isGroundLight = labOf(settings.colors[0])[0] > 0.6;
	const isSame = (colors: string[]) => colors.join() === settings.colors.join();

	/** Colors that go together, mostly on a ground as light or as dark as it has. */
	const otherColors =
		(keepsGround: boolean): TStep =>
		(random) => {
			if (held.colors) {
				return null;
			}
			const sets = [
				...(kind.colorSets ?? []),
				...(kind.colorSets ?? []),
				...(kind.suitsOwnColorsAlone ? [] : colorSetsFor(kind.id)),
				...(kind.suitsOwnColorsAlone ? [] : PATTERN_COLOR_SETS).map((set) => ({
					...set,
					colors: colorsFor(kind.id, [...set.colors].reverse()),
				})),
			].filter(
				({ colors }) =>
					!isSame(colors) &&
					(!keepsGround || kind.suitsOwnColorsAlone || labOf(colors[0])[0] > 0.6 === isGroundLight),
			);
			const set =
				sets.length === 0
					? {
							name: "",
							colors: colorsFor(kind.id, randomColors(Math.floor(random() * 1e6))),
						}
					: pickFrom(sets, random);
			return {
				settings: { ...settings, ...colorSetPatch(settings, set), lineColor: null },
				change: set.name ? `${set.name} colors` : "Other colors",
			};
		};

	/** The same colors, as light and as strong beside each other, all turned to other hues. */
	const otherHues: TStep = (random) => {
		const labs = settings.colors.map(labOf);
		const strongest = Math.max(...labs.map(([, a, b]) => Math.hypot(a, b)));
		if (held.colors || kind.suitsOwnColorsAlone || strongest < 0.06) {
			return null;
		}
		const turn = (Math.PI / 180) * (60 + random() * 240);
		const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
		const colors = labs.map(([L, a, b]) => colorOfLab([L, a * cos - b * sin, a * sin + b * cos]));
		return { settings: { ...settings, colors, lineColor: null }, change: "Other hues" };
	};

	/** The same colors with another of them for the ground. */
	const turnedRound: TStep = () =>
		held.colors || kind.suitsOwnColorsAlone || settings.colors.length < 2
			? null
			: {
					settings: { ...settings, colors: [...settings.colors].reverse(), colorShares: [] },
					change: "Colors reversed",
				};

	/** Another of the kind's own takes on itself, or another shape for its marks. */
	const otherStyle: TStep = (random) => {
		if (held.kind) {
			return null;
		}
		const now = variantOf(settings);
		const styles = (kind.variants ?? []).filter(
			(one) =>
				!one.isForOldLinks &&
				!one.isMadeByHand &&
				// With motifs chosen by hand, a style changes nothing.
				!whyNoStyle(settings) &&
				one.value !== (now || kind.variants?.[0].value) &&
				!(isRepeating(settings) && whyNoRepeat({ ...settings, variant: one.value })),
		);
		const marks = (kind.markShapes ?? []).filter((one) => one !== settings.markShape);
		const style = styles.length > 0 && (marks.length === 0 || random() < 0.65);
		if (style) {
			const { value, label } = pickFrom(styles, random);
			// Some styles bring colors, a size and lines of their own, unless those are held.
			const styled = {
				...withVariant(settings, value),
				...(held.colors && { colors: settings.colors }),
				...(held.layout && {
					size: settings.size,
					count: settings.count,
					lineWidth: settings.lineWidth,
				}),
			};
			return {
				settings: withSkyPlacedAnew(styled, picture),
				change: label,
			};
		}
		if (marks.length === 0) {
			return null;
		}
		const markShape = pickFrom(marks, random);
		return {
			settings: { ...settings, markShape },
			change: `${MARK_SHAPE_NAMES[markShape]} marks`,
		};
	};

	/** The same cells with their colors laid another way. */
	const otherColoring: TStep = (random) => {
		if (held.colors || !kind.uses.includes("coloring")) {
			return null;
		}
		const ways = [
			{ coloring: "gradient", gradientShape: "linear", change: "Gradient" },
			{ coloring: "gradient", gradientShape: "radial", change: "Radial gradient" },
			{ coloring: "gradient", gradientShape: "spiral", change: "Spiral gradient" },
			{ coloring: "palette", gradientShape: "linear", change: "Mixed colors" },
			{ coloring: "tiled", gradientShape: "linear", change: "Tiled colors" },
			{ coloring: "facets", gradientShape: "linear", change: "Facets" },
		] as const;
		const { change, ...way } = pickFrom(
			ways.filter(
				(one) =>
					(one.coloring !== settings.coloring ||
						(one.coloring === "gradient" && one.gradientShape !== settings.gradientShape)) &&
					!whyNoRoundGradient({ ...settings, gradientShape: one.gradientShape }),
			),
			random,
		);
		// Light on facets falls on the first color alone: the strongest shows it best, and the usual
		// first one, the darkest, would leave next to nothing to see.
		const colors = way.coloring === "facets" ? strongestFirst(settings.colors) : settings.colors;
		return { settings: { ...settings, ...way, colors }, change };
	};

	/** The same kind and colors with everything else thrown again. */
	const otherLayout: TStep = (random) =>
		held.layout
			? null
			: {
					settings: withFrameOf(
						settings,
						thrownFrom(
							settings,
							Math.floor(random() * 1e9),
							{ ...held, kind: true, colors: true },
							true,
							picture,
						),
					),
					change: "Another layout",
				};

	/** Another kind, in the colors in hand or in its own. */
	const otherKind =
		(keepsColors: boolean): TStep =>
		(random) => {
			if (held.kind) {
				return null;
			}
			let thrown = randomPatternFor(settings, Math.floor(random() * 1e9));
			for (let tries = 0; thrown.kind === settings.kind && tries < 20; tries++) {
				thrown = randomPatternFor(settings, Math.floor(random() * 1e9));
			}
			const kept = withHeld(settings, thrown, { ...held, colors: held.colors || keepsColors });
			return {
				settings: withFrameOf(settings, held.colors ? kept : inColorsThatSuit(kept, random)),
				change: patternKindOf(thrown.kind).name,
			};
		};

	const thrownAnew = (random: () => number) =>
		thrownFrom(settings, Math.floor(random() * 1e9), held, true, picture);

	/** The same kind with its colors and layout both thrown. */
	const remix: TStep = (random) =>
		held.layout && held.colors
			? null
			: {
					settings: withFrameOf(
						settings,
						held.colors ? thrownAnew(random) : inColorsThatSuit(thrownAnew(random), random),
					),
					change: "Remixed",
				};

	const layoutMoods: TPatternMood[] = PATTERN_MOODS.flatMap((mood) =>
		mood.changes === "layout" ? [mood.id] : [],
	);
	const colorMoods: TPatternMood[] = PATTERN_MOODS.flatMap((mood) =>
		mood.changes === "colors" ? [mood.id] : [],
	);
	/** One of these, in an order of its own each time. */
	const oneOf =
		(...steps: TStep[]): TStep =>
		(random) => {
			const start = Math.floor(random() * steps.length);
			for (let i = 0; i < steps.length; i++) {
				const made = steps[(start + i) % steps.length](random);
				if (made) {
					return made;
				}
			}
			return null;
		};
	const goingOn = last ? [moodStep([last.mood], 0.3, last)] : [];
	// Each place's steps in the order they're tried, near ones in the first three places. The last
	// ones are what's left when most is held or a kind has little to vary.
	const places: TStep[][] = [
		// The first is always the same settings arranged anew, so it's known what's there. Only a
		// pattern that's arranged the same every time, as plain hexagons are, has a small step instead.
		hasNoShuffle
			? [
					oneOf(moodStep(["busy"], 0.4), moodStep(["wild"], 0.45)),
					otherLayout,
					moodStep(layoutMoods, 0.55),
					otherLayout,
					moodStep(["loud"], 0.4),
				]
			: [
					...Array.from({ length: SHUFFLE_TRIES }, () => shuffle),
					oneOf(moodStep(layoutMoods, 0.2), moodStep(["loud"], 0.25)),
					moodStep(layoutMoods, 0.26),
					moodStep(colorMoods, 0.15),
				],
		[
			...goingOn,
			oneOf(moodStep(layoutMoods, 0.32), moodStep(layoutMoods, 0.36), otherLayout),
			moodStep(layoutMoods, 0.45),
			otherLayout,
			moodStep(colorMoods, 0.3),
		],
		[
			moodStep(colorMoods, 0.34),
			moodStep(colorMoods, 0.5),
			moodStep(layoutMoods, 0.5),
			otherLayout,
			otherStyle,
		],
		[
			oneOf(otherColors(true), otherColors(true), otherColors(true), otherHues),
			oneOf(otherColors(true), turnedRound),
			otherColors(false),
			otherLayout,
			otherStyle,
		],
		[
			oneOf(otherStyle, otherStyle, otherColoring),
			oneOf(otherColoring, otherStyle),
			otherStyle,
			otherLayout,
			otherColors(false),
		],
		[otherKind(true), otherKind(false), otherKind(true), remix, otherLayout, otherColors(false)],
	];
	const ways: Record<TVariationWay, TStep[]> = {
		colors: [
			otherColors(true),
			otherColors(false),
			otherHues,
			otherColors(true),
			turnedRound,
			otherColors(true),
		],
		layout: [otherStyle, otherLayout, otherLayout, otherStyle, otherLayout, shuffle],
		mood: MOOD_STEPS.map((step) => moodStep([step.mood], 0.42, step)),
		kind: [otherKind(true)],
	};
	return {
		// Each place begins further down the same list, so they're unlike each other from the first try.
		places: differsIn
			? places.map((_, place) => {
					const steps = ways[differsIn];
					const from = place % steps.length;
					return [...steps.slice(from), ...steps.slice(0, from)];
				})
			: places,
		shuffle,
	};
};

/** How many tries a place gets before the best of what was passed over is taken. */
const MOST_TRIES = 7;

/** For going somewhere, how many more tries at another kind a place has that found nothing. */
const ELSEWHERE_TRIES = 8;

/** What a place comes up with at a try, the same every time. */
export const variationAt = (
	settings: TSettings,
	options: IVariationOptions,
	place: number,
	attempt: number,
): IPatternVariation => {
	const { places, shuffle } = stepsFor(settings, options);
	const random = seededRandom(
		Math.floor(
			hashToUnit(`${JSON.stringify(settings)} ${options.seed} ${place} ${attempt}`) * 0xffffffff,
		),
	);
	const steps = places[place];
	// A step that can't be taken gives its turn to the next, so no try is wasted; with
	// everything held, what's left is another throw of the seed.
	for (let i = 0; i < steps.length; i++) {
		const made = steps[(attempt + i) % steps.length](random);
		if (made) {
			return made;
		}
	}
	return shuffle(random);
};

/** How different each has to look from the pattern in hand, and from the others of the six. */
const LEAST_APART = [0.15, 0.2, 0.2, 0.2, 0.2, 0.4];
/** The same where all six differ in one thing, so no place is a surprise or a safe one. */
const LEAST_APART_IN_ONE = 0.18;
/** These say nothing two of them couldn't both be, where the layout is what's asked for. */
const SAYS_LITTLE = ["Another layout", "Shuffled"];
/** Any less apart than this, two look the same. */
const SAME_LOOK = 0.03;
/** How different the first, the safe one, may be from the pattern in hand, if there's a choice. */
const MOST_APART = 0.8;
/** How much there has to be to see in each (`richnessOf()`); a surprise has to be worth a look. */
const LEAST_RICH = [0.45, 0.45, 0.45, 0.45, 0.45, 0.7];

interface ITried {
	/** The place it was made for. */
	place: number;
	variation: IPatternVariation;
	look: IPictureLook;
	/** The least it differs from the pattern in hand and those taken before it. */
	apart: number;
	rich: number;
}

/** Whether a step of a mood shows as one: called lighter, a picture that got darker is a mistake. */
const isWhatItSays = ({ variation: { step }, look }: ITried, inHand: IPictureLook) => {
	const way = step?.isUp ? 1 : -1;
	return step?.mood === "light"
		? (look.light - inHand.light) * way > 0.02
		: step?.mood === "loud"
			? (look.contrast - inHand.contrast) * way > 0
			: true;
};

/**
 * The six, each looked at before it's taken: `lookAt` renders one small and reads it. All the
 * places still open try at once, and are settled in order, near ones first, each as soon as those
 * before it are, so what comes out never depends on which render was done first. `onTaken` hears of each as it's settled. A
 * place nothing else is left for, when all is held and the seed changes nothing, stays null.
 */
export const pickVariations = async (
	settings: TSettings,
	options: IVariationOptions,
	lookAt: (settings: TSettings) => Promise<IPictureLook>,
	onTaken?: (place: number, variation: IPatternVariation | null) => void,
): Promise<(IPatternVariation | null)[]> => {
	const inHand = await lookAt(settings);
	const isSparse = richnessOf(inHand) < 0.6;
	const taken: (ITried | null)[] = Array.from({ length: VARIATION_COUNT }, () => null);
	const passed = new Set(options.passed);
	/** What was tried and not taken, for a place that finds nothing better. */
	const spare: ITried[] = [];
	const apartFrom = (look: IPictureLook) =>
		Math.min(
			...[inHand, ...taken.flatMap((one) => (one ? [one.look] : []))].map((other) =>
				lookDistance(look, other),
			),
		);
	// A pattern that's sparse or quiet on purpose has variations nearly as sparse, never more so.
	const { differsIn } = options;
	const leastRich = LEAST_RICH.map((least) =>
		Math.min(differsIn ? LEAST_RICH[0] : least, richnessOf(inHand) * 0.9),
	);
	const leastApart = LEAST_APART.map((least) => (differsIn ? LEAST_APART_IN_ONE : least));
	const mostApart = differsIn ? Number.POSITIVE_INFINITY : MOST_APART;
	const isTaken = ({ look }: ITried) => taken.some((other) => other?.look === look);
	// Two that say the same of themselves aren't two suggestions, however different they look.
	const isSaid = ({ variation }: ITried) =>
		!(differsIn === "layout" && SAYS_LITTLE.includes(variation.change)) &&
		taken.some((other) => other?.variation.change === variation.change);
	// Going from one to the next, a dull picture leads to six more, and one that's the same as what
	// it was gone to from is no way on: neither is ever shown, however few others came up.
	// The colors of a few thin lines are still those of a few thin lines.
	const isAsBlank = !!differsIn && differsIn !== "kind" && isNearlyBlank(inHand);
	const isWorthGoing = ({ look }: ITried) =>
		!options.hasNoShuffle ||
		((!isNearlyBlank(look) || isAsBlank) &&
			![inHand, ...taken.flatMap((one) => (one ? [one.look] : []))].some((other) =>
				isNearlySame(look, other),
			));
	const isGood = (one: ITried, place: number, attempt: number) =>
		isWorthGoing(one) &&
		one.apart >= leastApart[place] &&
		one.rich >= leastRich[place] &&
		(place > 0 || one.apart <= mostApart) &&
		!isSaid(one) &&
		// Passed over a moment ago, a set of colors or a kind isn't offered again at once.
		!(attempt < MOST_TRIES / 2 && place >= NEAR_COUNT && passed.has(one.variation.change)) &&
		isWhatItSays(one, inHand);
	const worthOf = (one: ITried, place: number) =>
		Math.min(one.apart / leastApart[place], 1) +
		Math.min(one.rich / leastRich[place], 1) -
		(place === 0 && one.apart > mostApart ? 0.5 : 0) -
		(isSaid(one) ? 0.9 : 0) -
		// Too little to see in it is worse than too like another.
		(one.rich < leastRich[place] * 0.7 ? 0.5 : 0) -
		// A step close to the pattern stays among the close ones.
		(differsIn || one.place < NEAR_COUNT === place < NEAR_COUNT ? 0 : 0.6) -
		// The first is the safe one: another kind there is worse than one that's too like or too bare.
		(place === 0 && one.variation.settings.kind !== settings.kind ? 2 : 0) -
		(isWhatItSays(one, inHand) ? 0 : 1);
	const take = (place: number, one: ITried | null) => {
		taken[place] = one;
		onTaken?.(place, one?.variation ?? null);
	};
	/** The best of what was tried and not taken that isn't one of the pictures there already. */
	const bestSpareFor = (place: number, from: ITried[]) =>
		from
			.map((other) => ({ ...other, apart: apartFrom(other.look) }))
			.filter((other) => other.apart > SAME_LOOK && !isTaken(other) && isWorthGoing(other))
			.sort((a, b) => worthOf(b, place) - worthOf(a, place))[0] ?? null;
	const mostTries = options.hasNoShuffle ? MOST_TRIES + ELSEWHERE_TRIES : MOST_TRIES;
	for (let attempt = 0; attempt < mostTries && !taken.every(Boolean); attempt++) {
		if (attempt === SHUFFLE_TRIES && !taken[0] && !differsIn) {
			const shuffled = bestSpareFor(
				0,
				spare.filter((one) => one.place === 0),
			);
			if (shuffled) {
				take(0, shuffled);
			}
		}
		// Where they all differ in one thing, a smaller step in that comes before one in anything else.
		if (differsIn && attempt === MOST_TRIES) {
			for (const [place, one] of taken.entries()) {
				const best = one ? null : bestSpareFor(place, spare);
				if (best) {
					take(place, best);
				}
			}
		}
		const open = taken.flatMap((one, place) => (one ? [] : [place]));
		const tried = open.map((place) => {
			// Where nothing near is worth going to, another kind is.
			const [from, turn] =
				attempt < MOST_TRIES
					? [place, attempt]
					: [VARIATION_COUNT - 1, MOST_TRIES + place + (attempt - MOST_TRIES) * VARIATION_COUNT];
			const variation = variationAt(
				settings,
				{
					...options,
					isSparse,
					differsIn: differsIn && attempt >= MOST_TRIES ? "kind" : differsIn,
				},
				from,
				turn,
			);
			const looked = lookAt(variation.settings);
			// Left unread when one before it can't be made; that one's failure is told already.
			looked.catch(() => {});
			return { place, variation, looked };
		});
		for (const { place, variation, looked } of tried) {
			const look = await looked;
			const made = { place, variation, look, apart: apartFrom(look), rich: richnessOf(look) };
			if (isGood(made, place, attempt)) {
				take(place, made);
			} else {
				spare.push(made);
			}
		}
	}
	// What's still open takes the best that came up anywhere, if that's anything but the same again.
	for (const [place, one] of taken.entries()) {
		if (!one) {
			const best = bestSpareFor(place, spare);
			take(place, best);
		}
	}
	return taken.map((one) => one?.variation ?? null);
};
