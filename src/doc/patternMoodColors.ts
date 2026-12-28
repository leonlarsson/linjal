import { colorOfLab, labOf, mostChromaAt, parseColor, type TLab } from "#/lib/color";
import { clamp, lerp } from "#/lib/math";

/**
 * What two of the moods (`patternMoods.ts`) do to a pattern's colors: Loud draws them apart and
 * makes them strong, Light makes them, or the ground they lie on, lighter. Each has two ends,
 * worked out for the colors as they are, and moves every color the same share of its way to one of
 * them, in OKLab, where even steps look even.
 */

/**
 * What a kind does with its first color. `ground`: the rest lie on it. `cells`: nothing, all the
 * colors are side by side. `page`: nothing either, and it draws no ground: the page, dark until
 * someone picks another, shows between them.
 */
export type TGroundUse = "ground" | "cells" | "page";

/** The two ends of a mood for some colors: all of them where its first word has them, and its second. */
interface IEnds {
	low: TLab[];
	high: TLab[];
	/** How far along some colors are, in whatever this mood goes by. */
	measure: (labs: TLab[]) => number;
}

const chromaOf = ([, A, B]: TLab) => Math.hypot(A, B);
const hueOf = ([, A, B]: TLab) => Math.atan2(B, A);
const labAt = (L: number, chroma: number, hue: number): TLab => [
	L,
	Math.cos(hue) * chroma,
	Math.sin(hue) * chroma,
];
const mixLabs = (from: TLab, to: TLab, share: number): TLab => [
	lerp(from[0], to[0], share),
	lerp(from[1], to[1], share),
	lerp(from[2], to[2], share),
];
const meanOf = (values: number[]) =>
	values.length === 0 ? 0 : values.reduce((sum, one) => sum + one, 0) / values.length;
const apartBy = (one: TLab, other: TLab) =>
	Math.hypot(one[0] - other[0], (one[1] - other[1]) * 1.6, (one[2] - other[2]) * 1.6);

/** From 0 at `from` to 1 at `to`, easing in and out. */
const eased = (value: number, from: number, to: number) => {
	const share = clamp((value - from) / (to - from), 0, 1);

	return share * share * (3 - 2 * share);
};

/** How far apart two hues are, from 0 to pi. */
const hueGap = (one: number, other: number) => {
	const gap = Math.abs(one - other) % (Math.PI * 2);

	return gap > Math.PI ? Math.PI * 2 - gap : gap;
};

/** A paper, an ink or a gray: a color someone would call by no hue, which stays one. */
const isNeutral = (lab: TLab) => {
	const chroma = chromaOf(lab);

	return chroma < 0.035 || (chroma < 0.06 && (lab[0] > 0.9 || lab[0] < 0.25));
};

/** How much of a hue a color has to anyone looking, from 0 (a gray, a paper) to 1. */
const hueShareOf = (lab: TLab) => {
	const isEdge = lab[0] > 0.9 || lab[0] < 0.25;

	return eased(chromaOf(lab), 0.025, isEdge ? 0.085 : 0.075);
};

/** The lightness at which a hue can be strongest: a yellow's is high, a blue's low. */
const strongestAt = (hue: number) => {
	let [best, most] = [0.6, 0];

	for (let L = 0.4; L <= 0.92; L += 0.02) {
		const chroma = mostChromaAt(L, hue);

		if (chroma > most) {
			[best, most] = [L, chroma];
		}
	}

	return best;
};

/** How far a yellow turns to clay on its way from one lightness to another: darker, it'd be olive. */
const turnOfHue = (hue: number, from: number, to: number) => {
	const clay = 0.95;

	if (hue <= clay || hue >= 2.3) {
		return 0;
	}

	return (hue - clay) * Math.min(eased(to, 0.45, 0.92) - eased(from, 0.45, 0.92), 0);
};

/** A color made lighter or darker, as strong for its new lightness as it was for its own. */
const relit = (lab: TLab, L: number, was = lab[0]): TLab => {
	const hue = hueOf(lab);

	if (isNeutral(lab)) {
		return labAt(L, chromaOf(lab), hue);
	}

	const share = Math.min(chromaOf(lab) / Math.max(mostChromaAt(was, hue), 0.01), 1);
	const turned = hue + turnOfHue(hue, was, L);

	return labAt(L, Math.max(chromaOf(lab), mostChromaAt(L, turned) * share * 0.85), turned);
};

/** How strong the colors get at the quiet end, and how far they are from their shared tint. */
const QUIET_CHROMA = 0.07;
const QUIET_TINTS = 0.045;

/**
 * Soft: the colors close to each other and to one tint, so what's left is mostly texture. Colors
 * already that soft stay as they are, so quieted twice is quieted once.
 */
const quietEndOf = (labs: TLab[], use: TGroundUse): TLab[] => {
	const middle = use === "ground" ? labs[0][0] : meanOf(labs.map((lab) => lab[0]));
	const widest = Math.max(...labs.map((lab) => Math.abs(lab[0] - middle)));
	// Marks on a ground keep clear of it: those close to it already stay, and the rest come in.
	const [near, far] = use === "ground" ? [0.13, 0.27] : [0, 0.13];
	const by = widest > far ? (far - near) / (widest - near) : 1;
	const drawnIn = (L: number) => {
		const off = Math.abs(L - middle);

		return off <= near ? L : middle + Math.sign(L - middle) * (near + (off - near) * by);
	};
	const tint = [1, 2].map((axis) => meanOf(labs.map((lab) => lab[axis])));
	const furthest = Math.max(
		...labs.map((lab) => Math.hypot(lab[1] - tint[0], lab[2] - tint[1])),
		0.001,
	);
	const tintBy = Math.min(QUIET_TINTS / furthest, 1);

	return labs.map((lab, index) => {
		const L = drawnIn(lab[0]);

		if (index === 0 && use === "ground") {
			return labAt(L, Math.min(chromaOf(lab), QUIET_CHROMA), hueOf(lab));
		}

		const mixed: TLab = [L, lerp(tint[0], lab[1], tintBy), lerp(tint[1], lab[2], tintBy)];
		const hue = hueOf(mixed) + turnOfHue(hueOf(mixed), lab[0], L);

		return labAt(L, Math.min(chromaOf(mixed), QUIET_CHROMA), hue);
	});
};

/** Strong: every hue at its strongest, the papers white, the inks black, and more between them. */
const loudEndOf = (labs: TLab[], use: TGroundUse): TLab[] => {
	const lights = labs.map((lab) => lab[0]);
	const [darkest, lightest] = [Math.min(...lights), Math.max(...lights)];
	const [low, high] = [use === "page" ? 0.5 : 0.15, 0.96];
	const ground = labs[0][0];
	const stretched = (L: number) => {
		if (use !== "ground") {
			return lightest - darkest < 0.03
				? L
				: lerp(
						Math.min(darkest, low),
						Math.max(lightest, high),
						(L - darkest) / (lightest - darkest),
					);
		}

		// Away from the ground, each side as far as its furthest can go, at most twice as far.
		const furthest = L > ground ? lightest - ground : ground - darkest;
		const room = L > ground ? high - ground : ground - low;

		return ground + (L - ground) * clamp(room / Math.max(furthest, 0.001), 1, 2);
	};

	return labs.map((lab, index) => {
		const hue = hueOf(lab);
		const colored = hueShareOf(lab);
		/** As strong as that lightness lets it be, by as much of a hue as it has. */
		const strong = (L: number, most: number) =>
			labAt(L, lerp(chromaOf(lab), Math.max(mostChromaAt(L, hue) * most, 0), colored), hue);

		if (use === "ground" && index === 0) {
			const full = strong(lab[0], 0.9);

			return chromaOf(full) > chromaOf(lab) ? full : lab;
		}

		const L = stretched(lab[0]);
		// A hue of its own among the others goes to where that hue is strongest. Shades of one hue
		// have only how light they are to tell them apart by, so they keep that.
		const nearest = labs.reduce(
			(least, other, at) =>
				at === index
					? least
					: Math.min(least, lerp(Math.PI, hueGap(hue, hueOf(other)), hueShareOf(other))),
			Math.PI,
		);
		// A deep color stays deep, for the strong ones to stand out from, and a pale one lightish.
		const goes = eased(nearest, 0.12, 0.7) * colored * eased(lab[0], 0.2, 0.55);
		const wanted = lerp(
			lerp(L, clamp(L, 0.28, 0.9), colored * eased(lab[0], 0.2, 0.4)),
			clamp(strongestAt(hue), lab[0] - 0.24, lab[0] + 0.3),
			goes,
		);
		// Never nearer the ground than it was, or than reads well.
		const from = lab[0] - ground;
		const least = Math.min(Math.abs(from), 0.35);
		const isNear = use === "ground" && Math.abs(wanted - ground) < least;
		const clear = isNear ? ground + Math.sign(from || 1) * least : wanted;

		return strong(clear, 0.96);
	});
};

/** How loud colors are: how far they are from each other, and how strong. */
const loudnessIn = (use: TGroundUse) => (labs: TLab[]) => {
	const gaps = labs.flatMap((one, index) =>
		(use === "ground" ? labs.slice(0, 1) : labs.slice(0, index)).map((other) =>
			apartBy(one, other),
		),
	);

	return meanOf(gaps) + meanOf(labs.map(chromaOf)) * 2;
};

/** How light the ground is at the two ends of Dark to Light. */
const DARK_GROUND = 0.15;
const LIGHT_GROUND = 0.97;
/** How dark and how light the cells of a tiling get at its two ends, and how far they spread there. */
const DARK_CELLS = 0.1;
const LIGHT_CELLS = 0.975;
const CELLS_SPREAD = 0.46;

/** All the colors darker, or lighter, in the order they are: a deep version, and a pastel one. */
const shadedEndOf = (labs: TLab[], isLight: boolean): TLab[] => {
	const lights = labs.map((lab) => lab[0]);
	const [darkest, lightest] = [Math.min(...lights), Math.max(...lights)];
	const spread = Math.min(lightest - darkest, CELLS_SPREAD);
	const start = isLight ? LIGHT_CELLS - spread : DARK_CELLS;

	return labs.map((lab) => {
		const L =
			lightest - darkest < 0.001
				? isLight
					? 0.9
					: 0.28
				: start + ((lab[0] - darkest) / (lightest - darkest)) * spread;

		return relit(lab, L);
	});
};

/**
 * The marks of a pattern on a ground that's become light, or dark. They keep their hues and their
 * order, moved so that what stood out most still does. A paper among them that the light ground
 * takes the place of becomes the ink, and so back.
 */
const marksOn = (labs: TLab[], isLight: boolean): TLab[] => {
	const [ground, ...marks] = labs;
	const end = isLight ? LIGHT_GROUND : DARK_GROUND;
	const contrast = Math.max(...marks.map((lab) => Math.abs(lab[0] - ground[0])), 0);
	const partner = marks.reduce((best, lab, index) => {
		const fits = isLight ? lab[0] >= 0.88 && isNeutral(lab) : lab[0] <= 0.32 && isNeutral(lab);
		const beats = best < 0 || (isLight ? lab[0] > marks[best][0] : lab[0] < marks[best][0]);

		return fits && beats ? index : best;
	}, -1);
	const lights = marks.filter((_, index) => index !== partner).map((lab) => lab[0]);
	const [darkest, lightest] = [Math.min(...lights), Math.max(...lights)];
	const reach = clamp(contrast, 0.3, 0.62);
	const near = Math.min(0.16, reach * 0.5);
	const [low, high] = isLight
		? [Math.min(darkest, end - reach), Math.min(lightest, end - near)]
		: [Math.max(darkest, end + near), Math.max(lightest, end + reach)];

	return marks.map((lab, index) => {
		if (index === partner) {
			return labAt(isLight ? 0.24 : 0.94, Math.min(chromaOf(ground), 0.05), hueOf(ground));
		}

		const L =
			lightest - darkest < 0.01
				? isLight
					? low
					: high
				: lerp(low, high, (lab[0] - darkest) / (lightest - darkest));

		return relit(lab, L);
	});
};

const groundEndOf = (labs: TLab[], isLight: boolean): TLab[] => {
	const [ground] = labs;
	const end = isLight ? LIGHT_GROUND : DARK_GROUND;
	const isThere = isLight ? ground[0] >= end : ground[0] <= end;

	if (isThere) {
		return labs;
	}

	const weak = Math.min(chromaOf(ground), isLight ? 0.018 : 0.04);

	return [
		labAt(end, weak, hueOf(ground) + turnOfHue(hueOf(ground), ground[0], end)),
		...marksOn(labs, isLight),
	];
};

const endsOf = (labs: TLab[], mood: "loud" | "light", use: TGroundUse): IEnds => {
	if (mood === "loud") {
		return { low: quietEndOf(labs, use), high: loudEndOf(labs, use), measure: loudnessIn(use) };
	}

	return use === "ground"
		? {
				low: groundEndOf(labs, false),
				high: groundEndOf(labs, true),
				measure: ([ground]) => clamp(ground[0], DARK_GROUND, LIGHT_GROUND),
			}
		: {
				low: shadedEndOf(labs, false),
				high: shadedEndOf(labs, true),
				measure: (all) => meanOf(all.map((lab) => lab[0])),
			};
};

/**
 * How far a ground is from dark to light at each place of the slider: slowly near both ends, where
 * most good grounds are, and quickly past the middle, where nothing stands out from it.
 */
const HURRY = 0.65;
const groundPlaceAt = (mood: number) =>
	mood - (HURRY * Math.sin(mood * Math.PI * 2)) / (Math.PI * 2);
const moodOfGroundPlace = (place: number) => {
	let [low, high] = [0, 1];

	for (let step = 0; step < 30; step++) {
		const middle = (low + high) / 2;

		if (groundPlaceAt(middle) < place) {
			low = middle;
		} else {
			high = middle;
		}
	}

	return (low + high) / 2;
};

/** Where a ground is between the two it can go to, from 0 to 1. */
const placeOfGround = ([ground]: TLab[]) =>
	clamp((ground[0] - DARK_GROUND) / (LIGHT_GROUND - DARK_GROUND), 0, 1);

/** Where colors are between a mood's two ends, from 0 to 1, or null when it has none to go between. */
export const colorMoodOf = (
	colors: string[],
	mood: "loud" | "light",
	use: TGroundUse,
): number | null => {
	const labs = colors.map(labOf);
	const { low, high, measure } = endsOf(labs, mood, use);
	const [from, to] = [measure(low), measure(high)];

	if (mood === "light" && use === "ground") {
		return moodOfGroundPlace(placeOfGround(labs));
	}

	return to - from < 0.04 ? null : clamp((measure(labs) - from) / (to - from), 0, 1);
};

/** A ground part of the way to another, by its own hue, a little stronger midway: a gray is mud. */
const groundBetween = (from: TLab, to: TLab, share: number): TLab => {
	const L = lerp(from[0], to[0], share);
	const middle = 4 * eased(share, 0, 1) * (1 - eased(share, 0, 1));
	const hue = isNeutral(from) && chromaOf(from) < 0.004 ? null : hueOf(from);
	const chroma = lerp(chromaOf(from), chromaOf(to), share) + (hue === null ? 0 : 0.035 * middle);

	return hue === null
		? mixLabs(from, to, share)
		: labAt(L, chroma, hue + turnOfHue(hue, from[0], L));
};

/** The least a mark differs from its ground in lightness while the ground is on its way past it. */
const LEAST_CLEAR = 0.2;

const sideOf = (mark: TLab, ground: TLab, isGroundRising: boolean) =>
	Math.sign(mark[0] - ground[0]) || (isGroundRising ? -1 : 1);

/**
 * The colors while the ground goes from dark to light, or back. The marks it passes change sides
 * all at once, when it's about as far from where they were as from where they're going: a little
 * at a time, they'd be as light as the ground on the way, and gone.
 */
const crossed = (from: TLab[], to: TLab[], share: number): TLab[] => {
	const isRising = to[0][0] > from[0][0];
	const isPassed = from.map(
		(lab, index) =>
			index > 0 && sideOf(lab, from[0], isRising) !== sideOf(to[index], to[0], isRising),
	);
	const turnsAt = meanOf(
		from.flatMap((lab, index) =>
			isPassed[index]
				? [((lab[0] + to[index][0]) / 2 - from[0][0]) / (to[0][0] - from[0][0] || 1)]
				: [],
		),
	);
	const hasTurned = share >= clamp(turnsAt, 0.1, 0.9);
	const ground = groundBetween(from[0], to[0], share);
	const clear = LEAST_CLEAR * Math.min(1, 6 * share * (1 - share));

	return from.map((lab, index) => {
		if (index === 0) {
			return ground;
		}

		const mixed = mixLabs(lab, to[index], share);
		const L = isPassed[index] ? (hasTurned ? to[index][0] : lab[0]) : mixed[0];
		const isAbove =
			(hasTurned ? sideOf(to[index], to[0], isRising) : sideOf(lab, from[0], isRising)) > 0;

		return relit(
			[L, mixed[1], mixed[2]],
			clamp(isAbove ? Math.max(L, ground[0] + clear) : Math.min(L, ground[0] - clear), 0.05, 0.99),
		);
	});
};

/** A share of the slider's way left, as a share of the ground's own. */
const shareForGround = (labs: TLab[], isUp: boolean, share: number) => {
	const place = placeOfGround(labs);
	const mood = moodOfGroundPlace(place);
	const next = groundPlaceAt(isUp ? mood + (1 - mood) * share : mood * (1 - share));
	const left = isUp ? 1 - place : place;

	return left < 0.0001 ? share : clamp(Math.abs(next - place) / left, 0, 1);
};

/** The colors this share of the way to a mood's second word, or to its first. */
export const colorsTowards = (
	colors: string[],
	mood: "loud" | "light",
	use: TGroundUse,
	isUp: boolean,
	share: number,
): string[] => {
	const labs = colors.map(labOf);
	const { low, high } = endsOf(labs, mood, use);
	const end = isUp ? high : low;
	const moved =
		mood === "light" && use === "ground"
			? crossed(labs, end, shareForGround(labs, isUp, share))
			: labs.map((lab, index) => mixLabs(lab, end[index], share));

	return moved.map((lab, index) => colorOfLab(lab, parseColor(colors[index]).a));
};
