import { allInLoop } from "#/doc/gradients/gradientLoop";
import type {
	TGradient,
	TGradientEffectKind,
	TGradientShape,
} from "#/doc/gradients/gradientSchema";
import { labOf, type TLab } from "#/lib/color";
import { clamp, lerp, seededRandom, turnBetween } from "#/lib/math";
import { newSeed } from "#/lib/newSeed";

import { anotherGradient, inColorsOf } from "./gradientThrows";
import { SMOOTH_GRADIENTS } from "./readyGradients";

/** What moves alike, so one becomes the other as if it had only changed its mind. */
type TKin = "soft" | "flowing" | "lines" | "layers" | "round" | "glass";

interface ICharacter {
	/** How much there is going on in it, 0 to 1. */
	strength: number;
	/** Which of its colors it mostly is: where on the way from dark to light. */
	tone: number;
	/** How long it takes to sway there and back, in seconds: those that move far take longer. */
	seconds: number;
	kin: TKin;
}

const character = (strength: number, tone: number, seconds: number, kin: TKin): ICharacter => ({
	strength,
	tone,
	seconds,
	kin,
});

/** Measured on every arrangement Randomize gives, all in the same colors. */
const CHARACTERS: Partial<Record<TGradientShape, ICharacter>> = {
	bloom: character(0.1, 0.58, 28, "soft"),
	mesh: character(0.15, 0.41, 28, "soft"),
	fade: character(0.2, 0.47, 28, "soft"),
	shore: character(0.15, 0.56, 28, "soft"),
	veil: character(0.3, 0.62, 34, "glass"),
	haze: character(0.35, 0.46, 38, "layers"),
	orbit: character(0.35, 0.13, 28, "round"),
	gleam: character(0.4, 0.36, 30, "flowing"),
	nacre: character(0.4, 0.34, 46, "flowing"),
	// Only as the one it starts from, or in its loop: see `belongs`.
	carafe: character(0.4, 0.51, 34, "glass"),
	clouds: character(0.45, 0.29, 32, "layers"),
	ring: character(0.45, 0.13, 28, "round"),
	cocoon: character(0.45, 0.34, 32, "layers"),
	dunes: character(0.45, 0.54, 36, "layers"),
	sheets: character(0.45, 0.26, 36, "layers"),
	aurora: character(0.5, 0.28, 38, "lines"),
	plume: character(0.5, 0.2, 34, "lines"),
	lens: character(0.55, 0.2, 40, "glass"),
	fringe: character(0.55, 0.17, 44, "lines"),
	drape: character(0.6, 0.24, 54, "flowing"),
	strata: character(0.6, 0.28, 52, "layers"),
	smoke: character(0.6, 0.28, 58, "flowing"),
	pool: character(0.6, 0.29, 42, "glass"),
	cords: character(0.65, 0.17, 48, "lines"),
	echo: character(0.65, 0.15, 34, "round"),
	delta: character(0.65, 0.27, 56, "lines"),
	ink: character(0.7, 0.43, 74, "flowing"),
	beams: character(0.7, 0.24, 30, "lines"),
	pleats: character(0.8, 0.23, 58, "lines"),
	ember: character(0.8, 0.28, 68, "flowing"),
	strands: character(0.85, 0.27, 50, "lines"),
	sunburst: character(0.85, 0.31, 30, "round"),
	mercury: character(0.9, 0.45, 72, "flowing"),
};

const characterOf = (shape: TGradientShape) =>
	CHARACTERS[shape] ?? character(0.5, 0.35, 44, "flowing");

/** How long a gradient takes to sway there and back when it's left on for an evening, in seconds. */
export const swaySecondsOf = ({ shape }: Pick<TGradient, "shape">) => characterOf(shape).seconds;

/** How strong each one is that comes, in turn: a few calm ones, then one to look up for. */
const RHYTHM = [0.35, 0.6, 0.85, 0.4, 0.15, 0.5, 0.7, 0.25, 0.9, 0.45, 0.6, 0.2];

/** What may lie over one: what leaves its light as smooth as it was, also halfway to the next. */
const ALLOWED: TGradientEffectKind[] = ["depth", "stars", "halo", "strayLight", "rays"];

/** How light mercury may be: its dark edges are hard lines in light colors. */
const LIGHTEST_MERCURY = 0.68;

/** What looks like a scratch across it, or like a heap of lines, with another shape in the picture. */
const BEST_ALONE: TGradientShape[] = ["clouds", "cords"];

/** Whether another shape in the picture lies calmly with the first: one that melts into it leaves it in pieces. */
const goTogether = ({ shape, moreShapes }: TGradient) =>
	moreShapes.every(
		(one) => one.meets !== "melt" && ![shape, one.shape].some((each) => BEST_ALONE.includes(each)),
	);

/** How many places along its colors two are held against each other. */
const PLACES = [0, 0.2, 0.4, 0.6, 0.8, 1];

/** One it could go on to, and what's known of it before anything is drawn. */
interface IComing {
	/** The same for the same picture. */
	name: string;
	/** The same for one arrangement, whatever its colors. */
	arrangement: string;
	gradient: TGradient;
	colors: TLab[];
	strength: number;
	/** How light it is as a whole, and how far from gray. */
	lightness: number;
	color: number;
}

const labAt = (stops: { at: number; lab: TLab }[], at: number): TLab => {
	const next = Math.max(
		stops.findIndex((stop) => stop.at >= at),
		0,
	);
	const [from, to] = [
		stops[Math.max(next - 1, 0)],
		stops[next].at < at ? stops.at(-1) : stops[next],
	];
	const end = to ?? from;
	const by = end.at > from.at ? clamp((at - from.at) / (end.at - from.at), 0, 1) : 1;

	return [0, 1, 2].map((i) => lerp(from.lab[i], end.lab[i], by)) as TLab;
};

/** How much each of `PLACES` counts for one that mostly is of a tone. */
const countsAt = (tone: number) => PLACES.map((at) => Math.exp(-(((at - tone) / 0.4) ** 2)));

const averageBy = (counts: number[], values: number[]) =>
	values.reduce((sum, value, i) => sum + value * counts[i], 0) /
	counts.reduce((sum, count) => sum + count, 0);

const seenAs = (gradient: TGradient): IComing => {
	const stops = [...gradient.colors]
		.sort((one, other) => one.at - other.at)
		.map(({ at, color }) => ({ at, lab: labOf(color) }));
	const { strength, tone } = characterOf(gradient.shape);
	const arrangement = `${gradient.shape} ${gradient.seed}`;
	const colors = PLACES.map((at) => labAt(stops, at));

	return {
		name: `${arrangement} ${gradient.colors.map(({ color }) => color).join("")}`,
		arrangement,
		gradient,
		colors,
		strength: clamp(strength + (gradient.folds + gradient.detail - 0.9) * 0.15, 0, 1),
		lightness: labAt(stops, tone)[0],
		color: averageBy(
			countsAt(tone),
			colors.map(([, a, b]) => Math.hypot(a, b)),
		),
	};
};

/** How far apart the colors of two are to the eye, most of all in what there's most of. */
const farApart = (one: IComing, other: IComing) => {
	const tone = (characterOf(one.gradient.shape).tone + characterOf(other.gradient.shape).tone) / 2;
	const far = one.colors.map((a, i) => {
		const b = other.colors[i];

		return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
	});

	return averageBy(countsAt(tone), far);
};

/**
 * Whether one is flowing color and nothing else, all of it still good halfway to another.
 * Half of all carafes have a hard dark edge.
 */
const belongs = (gradient: TGradient) =>
	gradient.shape !== "carafe" &&
	gradient.bends.length === 0 &&
	gradient.ribbons.length === 0 &&
	gradient.others.length === 0 &&
	goTogether(gradient) &&
	gradient.effects.every(({ kind }) => ALLOWED.includes(kind));

/** As it goes on for hours it goes on to another, and not into itself. */
const madeForIt = (gradient: TGradient): TGradient => ({ ...gradient, zoom: 0, rewind: 0 });

const isSoft = ({ gradient, lightness }: IComing) =>
	gradient.shape !== "mercury" || lightness <= LIGHTEST_MERCURY;

/** How far from the first one's colors is still near them. */
const NEAR = 0.11;
/** How far one turns on its way to the next without that being a turn of its own, in degrees. */
const STILL_CALM = 25;
/** How far from gray its colors have to be, taken together. */
const DULL = 0.07;
/** How far apart colors are that look like the same ones again. */
const SAME = 0.06;
/** How many new ones are kept to choose from, beside the ready-made. */
const MOST_THROWN = 90;
/** How many of the last ones no shape comes again in, and no colors like theirs. */
const SHAPES_APART = 6;
const COLORS_APART = 7;
/** How many it knows it has shown: more than two days of them, half a minute each. */
const MOST_REMEMBERED = 6000;
/** One of the best few comes, so nothing always follows the same. */
const BEST = 4;

/** The ready-made ones that belong, as they're seen: worked out once, before the first is asked for. */
let readySeen: IComing[] | null = null;

const readyOnes = () => {
	readySeen ??= SMOOTH_GRADIENTS.map(({ gradient }) => madeForIt(gradient))
		.filter(belongs)
		.map(seenAs)
		.filter(isSoft);

	return readySeen;
};

/**
 * Chooses what a gradient goes on to, and then to, without an end and without coming by again.
 * One that's in a loop goes on through that first.
 */
export const createRoam = (first: TGradient, seed = newSeed()) => {
	const chance = seededRandom(seed);
	const [home, ...own] = allInLoop(first).map((one) => seenAs({ ...one, others: [], place: 0 }));
	/** All a new one has from the first: with its kept colors, each of them would have those too. */
	const size = { width: first.width, height: first.height, shape: first.shape };
	const shown = new Set([home.name]);
	/** Those that were last, the latest first. */
	let last = [home];
	let staysNear = false;
	let ready = readyOnes();
	let thrown: IComing[] = [];
	let beat = Math.floor(chance() * RHYTHM.length);

	const isNear = (one: IComing) => farApart(home, one) < NEAR;
	const throwOne = () => {
		const made = madeForIt(anotherGradient(size, Math.floor(chance() * 1e9)));

		if (!belongs(made)) {
			return;
		}

		const one = seenAs(made);
		const own = staysNear && !isNear(one) ? inColorsOf(made, home.gradient) : made;
		const kept = own === made ? one : own && seenAs(own);

		if (kept && isSoft(kept) && !shown.has(kept.name)) {
			thrown.push(kept);
		}
	};
	/** What there is against going on to one from the last. */
	const against = (one: IComing, wanted: number) => {
		const [now] = last;
		const far = farApart(now, one);
		const isKin = characterOf(now.gradient.shape).kin === characterOf(one.gradient.shape).kin;
		const lighter = Math.abs(one.lightness - now.lightness);
		const turned = Math.abs(turnBetween(now.gradient.turn, one.gradient.turn));
		const much =
			far * (isKin ? 1.6 : 2.4) +
			Math.abs(one.strength - wanted) * 0.8 +
			Math.max(lighter - 0.12, 0) * 2 +
			// On its way there the whole picture turns, which is only calm where that's not far.
			Math.max(turned - STILL_CALM, 0) / 60 +
			Math.max(one.lightness - 0.72, 0) * 1.5;

		if (staysNear) {
			return much;
		}

		// Colors come by again only once others were there, and gray ones only follow someone's own gray.
		const isBack = last.slice(1).some((before) => farApart(before, one) < SAME);

		return much + (isBack ? 0.3 : 0) + (far < SAME / 2 ? 0.2 : 0) + (one.color < DULL ? 1 : 0);
	};
	const chosen = () => {
		for (let i = 0; i < 200 && thrown.length < BEST; i++) {
			throwOne();
		}

		const arrangements = new Set(last.map(({ arrangement }) => arrangement));
		const newOnes = () =>
			[...thrown, ...ready].filter(
				({ name, arrangement }) => !shown.has(name) && !arrangements.has(arrangement),
			);
		let all = newOnes();

		if (all.length === 0) {
			// All there is near its colors was there: from now on it may come again.
			shown.clear();
			all = newOnes();
		}

		const shapes = last.slice(0, SHAPES_APART).map(({ gradient }) => gradient.shape);
		const apart = all.filter(({ gradient }) => !shapes.includes(gradient.shape));
		const wanted = RHYTHM[beat++ % RHYTHM.length];
		const best = (apart.length >= BEST ? apart : all)
			.map((one) => ({ one, much: against(one, wanted) }))
			.sort((a, b) => a.much - b.much)
			.slice(0, BEST);

		return (
			best[Math.floor(chance() * best.length)]?.one ?? seenAs(madeForIt(anotherGradient(size)))
		);
	};

	return {
		/** Throws a few more to choose from, and says whether there are enough: a little at a time, between frames. */
		gather: () => {
			for (let i = 0; i < 6 && thrown.length < MOST_THROWN; i++) {
				throwOne();
			}

			return thrown.length >= MOST_THROWN;
		},
		/** The next one, in the size of the first. */
		next: (): TGradient => {
			const one = own.shift() ?? chosen();
			thrown = thrown.filter((each) => each !== one);
			last = [one, ...last].slice(0, COLORS_APART);
			shown.add(one.name);

			if (shown.size > MOST_REMEMBERED) {
				const [oldest] = shown;
				shown.delete(oldest);
			}

			return { ...one.gradient, width: first.width, height: first.height };
		},
		/** Takes back the last one it chose, which was never shown. */
		takeBack: () => {
			const [one, ...before] = last;
			shown.delete(one.name);
			last = before;
		},
		/** Whether it stays near the colors it began with, or goes anywhere. */
		stayNear: (stays: boolean) => {
			staysNear = stays;
			thrown = [];
			ready = stays ? readyOnes().filter(isNear) : readyOnes();
		},
	};
};
