import {
	hsvToRgb,
	lightnessOf,
	mixColors,
	parseColor,
	rgbToHsv,
	shade,
	toHex,
	withAlpha,
} from "#/lib/color";
import { add, clamp, dot, type IBounds, mod, scale, smooth, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { markColorsOf, throwOfId } from "../shared/shares";

import { gradientBetween, type IPiece, type TPaintFor, WIDEST_LINE } from "./weaveLines";
import { type ILay, type IStrand, layAt, type TWeave } from "./weaveParts";
import { deepened } from "./weaveShades";
import { ofStrand, SALT } from "./weaveStripes";

export interface ISheen {
	along: TVec;
	reach: number;
	/** Shares of the way at which it changes, and how strong it is at one. */
	turns: number[];
	strengthAt: (share: number) => number;
}

/** In how many steps a light goes from nothing to its strongest. */
const SHEEN_STEPS = 6;

/** How far apart the light on the two ways strands run is, as a share of its width, as on silk. */
const SILK = 0.3;

export const sheenOf = (
	box: IBounds,
	{ strength, width, angle, place }: TWeave["shines"][number],
	flow: number,
	sort: number,
): ISheen => {
	const { along, alongReach } = layAt(box, angle);
	// As it leaves at one edge the next comes in at the other, so there's always one on its way.
	const round = Math.max(1, width);
	// To a billionth: whole turns away it's the very same place, whatever the sum left over.
	const middle = mod(
		Math.round((place + sort * SILK * width + mod(flow, 1) * round) * 1e9) / 1e9,
		round,
	);
	const turns = [-round, 0, round].flatMap((lap) =>
		Array.from(
			{ length: SHEEN_STEPS * 2 + 1 },
			(_, k) => middle + lap + (k / SHEEN_STEPS / 2 - 0.5) * width,
		),
	);

	return {
		along,
		reach: alongReach,
		turns,
		strengthAt: (share) => {
			const away = Math.abs(mod(share - middle + round / 2, round) - round / 2) / (width / 2);

			return away < 1 ? strength * (0.5 + 0.5 * Math.cos(away * Math.PI)) : 0;
		},
	};
};

const LIT_BY = 0.3;

/** A color as it is full in the light: brighter first, so a deep one stays as rich, and then paler. */
const litOf = (color: string) => {
	const { a, ...rgb } = parseColor(color);
	const { h, s, v } = rgbToHsv({ ...rgb, a });
	const bright = Math.min(v + LIT_BY, 1);
	const paler = 0.12 + 0.4 * ((v + LIT_BY - bright) / LIT_BY);

	return toHex(hsvToRgb({ h, s: s * (1 - paler), v: bright }, a));
};

/**
 * The colors as they are away from a light.
 * A little deeper the stronger it is, as silk is, so even a white strand has something to be lit from.
 * What's between the strands stays as it is.
 */
export const inHalfLight = (colors: string[], shines: TWeave["shines"]) => {
	const strength = Math.max(0, ...shines.map((one) => one.strength));

	return colors.map((color, i) =>
		i === 0 && colors.length > 1 ? color : deepened(color, strength * 0.18),
	);
};

const madeLit = new Map<string, string>();

/** A color with so much light on it, to the nearest hundredth. */
export const litBy = (color: string, strength: number) => {
	const share = Math.round(strength * 100);

	if (share === 0) {
		return color;
	}

	const key = `${color}${share}`;
	const known = madeLit.get(key);

	if (known) {
		return known;
	}

	if (madeLit.size > 6000) {
		madeLit.clear();
	}

	const made = mixColors(color, litOf(color), share / 100);
	madeLit.set(key, made);

	return made;
};

/** The share of its strength a light has where so many of its goes lie over one another. */
export const strengthOfLevels = (strength: number, levels: number, all: number) =>
	1 - (1 - Math.min(strength, 0.999)) ** (levels / all);

/**
 * Which of a float's shades each go of a light is laid over.
 * It falls on a strand in several, each higher up it, so the ends stay darker than the top.
 */
export const sheenShadesOf = (darks: number) => {
	const goes = Math.min(darks, 6);

	return Array.from({ length: goes }, (_, n) => Math.floor((n * darks) / goes));
};

export const paintOfSheen =
	(sheen: ISheen, middle: TVec, goes: number): TPaintFor =>
	(color, bounds) => {
		const offsets = [0, ...sheen.turns.filter((at) => at > 0 && at < 1).sort((a, b) => a - b), 1];

		return gradientBetween(
			add(middle, scale(sheen.along, -sheen.reach)),
			add(middle, scale(sheen.along, sheen.reach)),
			offsets.map((offset) => ({
				offset,
				color: withAlpha(litOf(color), strengthOfLevels(sheen.strengthAt(offset), 1, goes)),
			})),
			bounds,
		);
	};

export interface IColorStop {
	/** How far along the strand, as a share of its lay's way from end to end. */
	offset: number;
	color: string;
	light: number;
}

/**
 * The color of a streak on a strand.
 * One that would come out the strand's own is a little lighter, or darker on a pale one.
 */
const streakColorOf = (
	color: string,
	choice: TWeave["streaks"][number]["colorFrom"],
	marks: string[],
) => {
	const next = marks[(marks.indexOf(color) + 1) % marks.length];
	const last = marks[marks.length - 1];
	const other = choice === "light" ? color : choice === "last" && last !== color ? last : next;

	return other === color ? shade(color, lightnessOf(color) > 0.86 ? -0.14 : 0.16) : other;
};

/**
 * A place along a strand, moved off the end of a float when it's all but there.
 * So no sliver of another color is left at it.
 */
const offEnds = ({ lap }: ILay, { floats }: IStrand, at: number) => {
	for (const { from, length, period, count } of floats) {
		// Into the last of them that starts before it, where they aren't without end.
		const last = count > 1 ? clamp(Math.floor((at - from) / period), 0, count - 1) * period : 0;
		const into = Number.isFinite(count) ? at - from - last : mod(at - from, period);

		if (into < 0) {
			continue;
		}

		if (into < lap + 0.1) {
			return at - into;
		}

		if (into <= length && into > length - lap - 0.1) {
			return at + length - into;
		}
	}

	return at;
};

/** How far the ease of a soft streak's fade is along, at these shares of it: a line between them. */
const FADE_STEPS = [0, 0.25, 0.5, 0.75, 1];

/**
 * How a strand is colored along itself as the pattern flows and its colors turn.
 * Whether it has streaks, and where, is its own throw, whatever the other strands do.
 */
export const colorsAlong = (
	options: TPattern,
	lay: ILay,
	layIndex: number,
	strand: IStrand,
	sheens: ISheen[],
): IColorStop[] | null => {
	const { weave, seed, flowShift } = options;
	const marks = markColorsOf(options.colors);
	const { next } = strand;
	const turns = [lay.from, lay.to, ...(next ? [next.from, next.to] : [])];
	const streaks = weave.streaks.flatMap((one) => {
		const salt = (throwOfId(one.id) * 16 + layIndex) * 100;
		const isOn = one.strands === "both" || one.strands === (lay.sort === 0 ? "warp" : "weft");

		if (!isOn || ofStrand(seed, SALT.streak + salt, strand.index) >= one.share) {
			return [];
		}

		const places = one.length + one.spacing;
		const period = places * lay.unit;
		// At rest it starts as a strand it crosses does, and a whole turn takes it a whole number of places on.
		// So it's back where it was.
		const thrown = Math.floor(ofStrand(seed, SALT.streakAt + salt, strand.index) * places);
		const gone = mod(flowShift * one.speed, 1) * period;
		const half = (one.length * lay.unit) / 2;
		const middle = (thrown - 0.5) * lay.unit + half + gone;
		const fade = one.softness * half;
		const first = middle - Math.ceil((middle + half - lay.from) / period) * period;

		for (let at = first; at - half < lay.to; at += period) {
			for (const step of fade > 0 ? FADE_STEPS : [0]) {
				turns.push(at - half + step * fade, at + half - step * fade);
			}
		}

		const coverAt = (along: number) => {
			const away = Math.abs(mod(along - middle + period / 2, period) - period / 2);

			return away >= half ? 0 : fade > 0 ? smooth(clamp((half - away) / fade, 0, 1)) : 1;
		};

		return [{ colorFrom: one.colorFrom, coverAt }];
	});

	if (!next && streaks.length === 0) {
		return null;
	}

	const colorAlong = (along: number) => {
		const own = next && along > next.from && along < next.to ? next.color : strand.color;

		return streaks.reduce((color, one) => {
			const cover = one.coverAt(along);

			return cover === 0
				? color
				: mixColors(color, streakColorOf(own, one.colorFrom, marks), cover);
		}, own);
	};
	const lights = sheens.map((sheen) => {
		const slant = dot(lay.along, sheen.along);
		const aside = dot(lay.across, sheen.along) * strand.offset;
		const shareAt = (along: number) => (along * slant + aside) / sheen.reach / 2 + 0.5;

		if (Math.abs(slant) > 1e-3) {
			turns.push(...sheen.turns.map((share) => ((share - 0.5) * 2 * sheen.reach - aside) / slant));
		}

		return (along: number) => sheen.strengthAt(shareAt(along));
	});
	const ends = turns
		.filter((at) => at >= lay.from && at <= lay.to)
		.sort((a, b) => a - b)
		.filter((at, i, all) => i === 0 || at - all[i - 1] > 1e-3);
	const stopAt = (at: number, justBy: number): IColorStop => ({
		offset: clamp((offEnds(lay, strand, at) - lay.from) / (lay.to - lay.from), 0, 1),
		color: colorAlong(at + justBy),
		light: 1 - lights.reduce((dark, lightAt) => dark * (1 - lightAt(at)), 1),
	});
	// Both sides of each place it changes at, so a hard end is hard.
	const stops = ends.slice(0, -1).flatMap((at, i) => {
		const inside = Math.min((ends[i + 1] - at) / 2, 0.01);

		return [stopAt(at, inside), stopAt(ends[i + 1], -inside)];
	});

	return stops.filter((stop, i) => {
		const before = stops[i - 1];

		return !before || stop.offset !== before.offset || stop.color !== before.color;
	});
};

/** How much of a fiber's end a round corner takes, `aside` px from the middle of the strand. */
const cornerCut = (width: number, radius: number, aside: number) => {
	const into = Math.abs(aside) - (width / 2 - radius);

	return into <= 0 ? 0 : radius - Math.sqrt(Math.max(radius ** 2 - into ** 2, 0));
};

const FIBER_STRENGTH = 0.42;

/** Fine lines along a stretch of a strand, darker and lighter than it by turns, each where its own throw puts it. */
export const fibersOf = (
	weave: TWeave,
	seed: number,
	{ lay, layIndex }: IColoredLay,
	strand: IStrand,
	piece: IPiece,
) => {
	// No finer than can be told apart.
	const count = Math.min(weave.fiberCount, Math.floor(strand.width / (2.2 * lay.desktopPx)));

	return Array.from({ length: count }, (_, n): IPiece => {
		const thrown = (what: number) =>
			ofStrand(seed, SALT.fiber + layIndex * 8 + what, strand.index * 64 + n);
		const width = Math.min((strand.width / count) * (0.22 + 0.36 * thrown(0)), WIDEST_LINE);
		const aside = ((n + 0.5 + (thrown(1) - 0.5) * 0.7) / count - 0.5) * strand.width;
		const placed = clamp(aside, (width - strand.width) / 2, (strand.width - width) / 2);
		const cut = cornerCut(strand.width, piece.radius, Math.abs(placed) + width / 2);
		const color = n % 2 === 0 ? deepened(strand.color, 0.9) : shade(strand.color, 0.12);

		return {
			...piece,
			offset: strand.offset + placed,
			from: piece.from + cut,
			length: piece.length - cut * 2,
			width,
			radius: 0,
			color: withAlpha(color, FIBER_STRENGTH * (0.45 + 0.55 * thrown(2))),
		};
	}).filter((fiber) => fiber.length > 0.5 * lay.desktopPx);
};

export interface IColoredLay {
	lay: ILay;
	layIndex: number;
	sheens: ISheen[];
	/** Each strand's colors along itself, or null for those of one color. */
	colors: (IColorStop[] | null)[];
}
