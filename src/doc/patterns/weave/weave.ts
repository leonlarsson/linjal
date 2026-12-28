import { newId } from "#/doc/ids";
import { makeGroup, newShape } from "#/doc/makers";
import { type TStroke } from "#/doc/schema/look";
import { type TGradientStop } from "#/doc/schema/paint";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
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
import { add, boundsOf, clamp, dot, type IBounds, lerp, mod, scale, type TVec } from "#/lib/math";

import { ownLinePaint, patternStrokeOf } from "../shared/marks";
import {
	backdropOf,
	type IPatternMade,
	markColorsOf,
	middleOf,
	numberedIds,
	QUARTER,
	type TPatternOptions,
	throwOfId,
} from "../shared/parts";

import { hasDraft, showsUnder } from "./weaveDrafts";
import {
	desktopPxOf,
	type ILay,
	type IRun,
	type IStrand,
	layAt,
	passesOf,
	runsOn,
	type TWeave,
} from "./weaveLays";
import { ofStrand, SALT } from "./weaveStripes";

/**
 * Strands going over and under each other, as they lie (`patternWeaveLays.ts`) by the structure
 * they're woven in (`patternWeaveDrafts.ts`).
 *
 * Nothing is cut out of anything: every strand is drawn whole, one lay over the next, and then
 * the floats of the lay that went first are drawn once more, over what was drawn on them. So two
 * pieces of a strand always meet over that same strand, and no hairline shows between them.
 *
 * A float is a thick line, and a strand's floats come again at even steps, so they're one dashed
 * line rather than a shape each: cloth of ten thousand crossings is a few hundred lines, in one
 * shape for each level and shade. A strand that changes color along itself is a shape of its own,
 * those same lines painted with a gradient that runs along it.
 */

/** The most a stroke's width and dashes may be in a document (`StrokeSchema`). */
const WIDEST_LINE = 200;
const LONGEST_DASH = 1000;

/** A corner no rounder than this on a desktop looks square, and drawn square it takes a third of the lines. */
const ROUNDEST_UNSEEN = 1.25;

interface ILine {
	a: TVec;
	b: TVec;
	width: number;
	color: string;
	dash: [number, number] | null;
	isRound: boolean;
}

const kept = (n: number) => Math.round(n * 1000) / 1000 + 0;

/* Shades: a strand is darker where it goes under, and light where it lies highest. */

/** The last few thousand shades worked out: the same strand colors come again at every tone, and in every frame. */
const madeShades = new Map<string, string>();

const shadeOf = (color: string, amount: number) => {
	const key = `${color}${amount.toFixed(4)}`;
	const known = madeShades.get(key);

	if (known) {
		return known;
	}

	if (madeShades.size > 6000) {
		madeShades.clear();
	}

	const made = shade(color, amount);
	madeShades.set(key, made);

	return made;
};

/** A strand's color as deep as it is where it goes under: darker, and as full a color as it was. */
const deepened = (color: string, amount: number) =>
	amount <= 0 ? color : shadeOf(color, -amount * (0.1 + 0.36 * lightnessOf(color)));

/** The tone of a strand where it's under others, seen between them: deeper than where it dips to go there. */
const UNDER_TONE = -0.7;

/** The color a strand has at a tone: 0 as deep as where it goes under, 1 its own, above that lighter. */
const colorAt = (color: string, tone: number, depth: number) =>
	tone > 1 ? shadeOf(color, (tone - 1) * 0.3) : deepened(color, depth * (1 - tone));

/** Where the light falls towards, on the page: from over the left shoulder. */
const LIGHT_WAY: TVec = [0.6, 0.8];

/** One shade of a float: how far in from its ends it starts, and how much of the width it has. */
interface IShade {
	start: number;
	end: number;
	widthShare: number;
	/** How far to the side of the middle, as a share of the width. */
	aside: number;
	/** How round its corners are, as a share of the most they can be. */
	corner: number;
	tone: number;
}

/** How many shades a lay's floats take, and how many of light on top of them: as many as show at its size. */
const shadeCountsOf = (weave: TWeave, lay: ILay) => {
	const step = lay.step / lay.desktopPx;

	return {
		darks:
			weave.depth <= 0
				? 1
				: Math.round(clamp(Math.min((weave.depthReach * step) / 2, weave.depth * 26), 2, 16)),
		lights: weave.gloss <= 0 ? 0 : Math.round(clamp(Math.min(step / 6, weave.gloss * 20), 1, 8)),
	};
};

/**
 * The shades that make a float round off towards its ends and sides, the lowest first: darker
 * further in at the end away from the light, and lit nearer the other.
 */
const shadesOf = (
	weave: TWeave,
	{ darks, lights }: ReturnType<typeof shadeCountsOf>,
	length: number,
	lay: ILay,
): IShade[] => {
	const reach = weave.depthReach * Math.min(length / 2, lay.step * 1.25);
	const roundness = weave.depth > 0 || weave.gloss > 0 ? weave.roundness : 0;
	const [far, side] = [dot(lay.along, LIGHT_WAY) * 0.4, dot(lay.across, LIGHT_WAY) * 0.4];
	const shadeAt = (inset: number, widthShare: number, corner: number, tone: number): IShade => ({
		start: inset * (1 - far),
		end: inset * (1 + far),
		widthShare,
		aside: ((1 - widthShare) / 2) * -side,
		corner,
		tone,
	});
	const shades = Array.from({ length: darks }, (_, k) => {
		const middle = k / darks;

		return shadeAt(
			reach * (1 - Math.sqrt(1 - middle)),
			lerp(1, Math.sqrt(1 - middle ** 2), weave.depth > 0 ? roundness : 0),
			lerp(weave.endRoundness, 1, roundness * Math.min(middle * 2.5, 1)),
			(k + 1) / darks,
		);
	});

	for (let k = 1; k <= lights; k++) {
		// A ribbon is lit right across where it lies highest, a cord in a line along its middle.
		const share = k / (lights + 0.5);
		shades.push(
			shadeAt(
				lerp(reach * 0.9, length / 2, 1 - Math.sqrt(1 - share * 0.92)),
				lerp(1, 0.62 * (1 - share) + 0.1, roundness),
				lerp(weave.endRoundness, 1, roundness),
				1 + (k / lights) * weave.gloss,
			),
		);
	}

	return shades;
};

/* Lines: what strands, and the pieces of them, are drawn with. */

type TRepeated = Pick<ILine, "dash"> & { from: number; to: number };

/**
 * A stretch along a strand that comes again every `period` px, `count` times or all the way from
 * `lo` to `hi`: one dashed line, or a line each where they're few or long.
 */
const repeated = ({ from, length, period, count }: IRun, lo: number, hi: number) => {
	const gap = period - length;
	const lines: TRepeated[] = [];
	const isShort = length <= LONGEST_DASH && gap <= LONGEST_DASH;

	if (Number.isFinite(count)) {
		return count > 2 && isShort
			? [{ from, to: from + (count - 1) * period + length, dash: [length, gap] } as TRepeated]
			: Array.from({ length: count }, (_, n): TRepeated => {
					const at = n === 0 ? from : from + n * period;

					return { from: at, to: at + length, dash: null };
				});
	}

	const hasDashes = (hi - lo) / period > 2.5 && isShort;

	for (
		let n = Math.floor((lo - from) / period);
		from + n * period < hi - Math.min(0.01, length / 2);
		n++
	) {
		const at = from + n * period;

		if (at >= lo && hasDashes) {
			lines.push({ from: at, to: hi, dash: [length, gap] });
			break;
		}

		if (at + length > lo + Math.min(0.01, length / 2)) {
			lines.push({ from: Math.max(at, lo), to: Math.min(at + length, hi), dash: null });
		}
	}

	return lines;
};

/** A stretch of a strand to draw, once or as often as it comes again: where, how wide, and its corners' radius. */
interface IPiece extends IRun {
	/** How far across from the picture's middle it lies. */
	offset: number;
	width: number;
	radius: number;
	color: string;
}

const placeOn = (lay: ILay, middle: TVec, along: number, across: number): TVec => {
	const [x, y] = add(middle, add(scale(lay.along, along), scale(lay.across, across)));

	return [kept(x), kept(y)];
};

const looksSquare = (lay: ILay, { radius }: IPiece) => radius < ROUNDEST_UNSEEN * lay.desktopPx;

/** Lines that together draw a piece of a strand: one, or several side by side where it's very wide or its corners are round. */
const linesOfPiece = (lay: ILay, middle: TVec, piece: IPiece): ILine[] => {
	const { offset, from, length, width, color } = piece;
	const line = (aside: number, inset: number, wide: number, isRound: boolean) => {
		// A dash of no length still shows its round ends.
		const long = Math.max(length - inset * 2, 0.01);
		const runs = repeated({ ...piece, from: from + inset, length: long }, lay.from, lay.to);

		return runs.map(
			(run): ILine => ({
				a: placeOn(lay, middle, run.from, offset + aside),
				b: placeOn(lay, middle, run.to, offset + aside),
				width: kept(wide),
				color,
				dash: run.dash,
				isRound,
			}),
		);
	};
	const radius = looksSquare(lay, piece) ? 0 : Math.min(piece.radius, WIDEST_LINE / 2);
	const body = width - radius * 2;

	if (radius > 0 && body < 0.05) {
		return line(0, radius, width, true);
	}

	const lanes = Math.ceil(body / WIDEST_LINE);
	const wide = lanes === 1 ? body : body / lanes + 1;

	return [
		...Array.from({ length: lanes }, (_, lane) =>
			line(lanes === 1 ? 0 : (lane / (lanes - 1) - 0.5) * (body - wide), 0, wide, false),
		).flat(),
		// Round corners are the round ends of a line along either side.
		...(radius > 0
			? [-1, 1].flatMap((side) => line((side * body) / 2, radius, radius * 2, true))
			: []),
	];
};

/** The points and edges of lines, none of them joined to another. */
const partsOfLines = (
	lines: { a: TVec; b: TVec; color?: string | null; width?: number | null }[],
) => {
	const idOf = numberedIds("w");
	const points: TPoint[] = [];
	const edges = lines.map(({ a, b, color = null, width = null }): TEdge => {
		const [from, to] = [a, b].map(
			([x, y]): TPoint => ({ id: idOf(), x, y, isDot: false, cornerRadius: null }),
		);
		points.push(from, to);

		return {
			id: idOf(),
			a: from.id,
			b: to.id,
			handleA: null,
			handleB: null,
			color,
			width,
			isHidden: false,
		};
	});

	return { points, edges };
};

let plainShape: TShape | null = null;

/**
 * Everything about a shape that's the same for all of a weave's: read through the schema once,
 * since there can be hundreds. Made when first asked for: a server in the Workers runtime may make
 * no id while its code loads, and answers every page with an error if it tries.
 */
const plainShapeOf = () => {
	plainShape ??= newShape({ fill: null });

	return plainShape;
};

const lineShape = (
	name: string,
	parts: Pick<TShape, "points" | "edges">,
	at: IPlace,
	stroke: Partial<TStroke>,
): TShape => ({
	...plainShapeOf(),
	id: newId(),
	name,
	groupId: at.groupId,
	...parts,
	origin: at.middle,
	stroke: { ...plainShapeOf().stroke, enabled: true, join: "round", ...stroke },
});

/** What a strand's lines are painted with, for the box they take up: null for each line's own color. */
type TPaintFor = ((color: string, bounds: IBounds) => TStroke["paint"]) | null;

/** What the strands are drawn into: their group, the box they fill, and its middle. */
interface IPlace {
	groupId: string;
	box: IBounds;
	middle: TVec;
}

/** Whether anything of a line can be seen in the box: strands on the slant run on well past its corners. */
const isSeen = ({ a, b, width }: ILine, { minX, minY, maxX, maxY }: IBounds) => {
	const out = width / 2;

	return (
		Math.max(a[0], b[0]) + out > minX &&
		Math.min(a[0], b[0]) - out < maxX &&
		Math.max(a[1], b[1]) + out > minY &&
		Math.min(a[1], b[1]) - out < maxY
	);
};

/** Lines as shapes, one for all that are dashed alike, each line keeping its own color and width. */
const shapesOfLines = (
	name: string,
	lines: ILine[],
	at: IPlace,
	paintFor: TPaintFor = null,
): TShape[] => {
	const desktopPx = desktopPxOf(at.box);
	const byLook = new Map<string, ILine[]>();

	for (const line of lines) {
		if (!isSeen(line, at.box)) {
			continue;
		}

		// Dashes a hundredth of a px longer look alike, but how far apart they come adds up along a strand.
		const [dash, gap] = (line.dash ?? [0, 0]).map((n) => n / desktopPx);
		const dashes = line.dash ? `${dash.toFixed(2)} of ${(dash + gap).toFixed(4)}` : "";
		const key = `${dashes}|${line.isRound}|${paintFor ? line.color : ""}`;
		const known = byLook.get(key);

		if (known) {
			known.push(line);
		} else {
			byLook.set(key, [line]);
		}
	}

	return [...byLook.values()].map((alike) => {
		const [first] = alike;
		const parts = partsOfLines(
			alike.map((line) => ({
				...line,
				color: line.color === first.color ? null : line.color,
				width: line.width === first.width ? null : line.width,
			})),
		);

		return lineShape(name, parts, at, {
			paint: paintFor
				? paintFor(first.color, boundsOf(parts.points.map(({ x, y }): TVec => [x, y])))
				: { kind: "solid", color: first.color },
			width: first.width,
			cap: first.isRound ? "round" : "butt",
			dashLength: first.dash?.[0] ?? 0,
			dashGap: first.dash?.[1] ?? 0,
		});
	});
};

/** A gradient from one place on the page to another, for lines that take up `bounds`. */
const gradientBetween = (
	from: TVec,
	to: TVec,
	stops: TGradientStop[],
	bounds: IBounds,
): TStroke["paint"] => {
	const way: TVec = [to[0] - from[0], to[1] - from[1]];
	const [width, height] = [bounds.maxX - bounds.minX, bounds.maxY - bounds.minY];
	// Lines all along one another take up no room one way, so the gradient is laid along them:
	// where it's at each end's share of its way.
	const shareAt = (t: number): TVec => {
		if (width < 1e-3) {
			const across = (bounds.minX - from[0]) * way[0];
			const y = Math.abs(way[1]) < 1e-6 ? 0 : (t * dot(way, way) - across) / way[1];

			return [0, (from[1] + y - bounds.minY) / Math.max(height, 1e-3)];
		}

		if (height < 1e-3) {
			const across = (bounds.minY - from[1]) * way[1];
			const x = Math.abs(way[0]) < 1e-6 ? 0 : (t * dot(way, way) - across) / way[0];

			return [(from[0] + x - bounds.minX) / width, 0];
		}

		return [
			(from[0] + way[0] * t - bounds.minX) / width,
			(from[1] + way[1] * t - bounds.minY) / height,
		];
	};

	return {
		kind: "linear",
		stops,
		gradientAngle: 0,
		gradientLine: [shareAt(0), shareAt(1)],
		span: "shape",
	} as TStroke["paint"];
};

/* Light across the whole, which passes over as the pattern flows. */

interface ISheen {
	/** Which way it goes, and how far from the middle the picture reaches that way. */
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

const sheenOf = (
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

/** How much brighter a color is full in the light, of all it could be. */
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
 * The colors as they are away from a light: a little deeper the stronger it is, as silk is, so
 * even a white strand has something to be lit from. What's between the strands stays as it is.
 */
const inHalfLight = (colors: string[], shines: TWeave["shines"]) => {
	const strength = Math.max(0, ...shines.map((one) => one.strength));

	return colors.map((color, i) =>
		i === 0 && colors.length > 1 ? color : deepened(color, strength * 0.18),
	);
};

const madeLit = new Map<string, string>();

/** A color with so much light on it, to the nearest hundredth. */
const litBy = (color: string, strength: number) => {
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
const strengthOfLevels = (strength: number, levels: number, all: number) =>
	1 - (1 - Math.min(strength, 0.999)) ** (levels / all);

/**
 * Which of a float's shades each go of a light is laid over: it falls on a strand in several,
 * each higher up it, so the ends stay darker than the top.
 */
const sheenShadesOf = (darks: number) => {
	const goes = Math.min(darks, 6);

	return Array.from({ length: goes }, (_, n) => Math.floor((n * darks) / goes));
};

const paintOfSheen =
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

/* Streaks: stretches of another color along a strand. */

/** How a strand is colored along itself: at each stop, what color it is and how much light falls on it. */
interface IColorStop {
	/** How far along the strand, as a share of its lay's way from end to end. */
	offset: number;
	color: string;
	light: number;
}

/** The color of a streak on a strand. One that would come out the strand's own is a little lighter, or darker on a pale one. */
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

/** A place along a strand, moved off the end of a float when it's all but there, so no sliver of another color is left at it. */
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
const eased = (t: number) => t * t * (3 - 2 * t);

/**
 * How a strand is colored along itself as the pattern flows and its colors turn, as stops for a
 * gradient, or null when it's one color all along. Whether it has streaks, and where, is its own
 * throw, whatever the other strands do.
 */
const colorsAlong = (
	options: TPatternOptions,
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
		// At rest it starts as a strand it crosses does, and a whole turn takes it a whole number
		// of places on, so it's back where it was.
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

			return away >= half ? 0 : fade > 0 ? eased(clamp((half - away) / fade, 0, 1)) : 1;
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

/* Fibers, and lines round the strands. */

/** How much of a fiber's end a round corner takes, `aside` px from the middle of the strand. */
const cornerCut = (width: number, radius: number, aside: number) => {
	const into = Math.abs(aside) - (width / 2 - radius);

	return into <= 0 ? 0 : radius - Math.sqrt(Math.max(radius ** 2 - into ** 2, 0));
};

/** How strongly the strongest fiber shows. */
const FIBER_STRENGTH = 0.42;

/** Fine lines along a stretch of a strand, darker and lighter than it by turns, each where its own throw puts it. */
const fibersOf = (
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

/**
 * The points and edges of lines all round stretches of strands, with round corners. Each starts
 * midway along a side and ends in the same place without being joined there: closed, it would be
 * a surface, and thousands of those take a second to find and are never filled.
 */
const partsOfLoops = (lay: ILay, middle: TVec, pieces: IPiece[]) => {
	const idOf = numberedIds("w");
	const points: TPoint[] = [];
	const edges: TEdge[] = [];

	for (const { offset, from, length, width, radius } of pieces) {
		const [side, end, bend] = [width / 2, length / 2, radius * QUARTER];
		const pointAt = (along: number, across: number) => {
			const [x, y] = placeOn(lay, middle, from + end + along, offset + across);
			const id = idOf();
			points.push({ id, x, y, isDot: false, cornerRadius: null });

			return id;
		};
		const handle = (along: number, across: number): TVec => {
			const [x, y] = add(scale(lay.along, along), scale(lay.across, across));

			return [kept(x), kept(y)];
		};
		const edgeTo = (a: string, b: string, handleA: TVec | null, handleB: TVec | null) => {
			edges.push({ id: idOf(), a, b, handleA, handleB, color: null, width: null, isHidden: false });

			return b;
		};
		let last = pointAt(0, -side);

		for (const [s, t] of [
			[1, -1],
			[1, 1],
			[-1, 1],
			[-1, -1],
		]) {
			// Along a side into the first and third corners, across an end into the others.
			const isAlong = s === -t;
			const before: TVec = isAlong
				? [s * (end - radius), t * side]
				: [s * end, t * (side - radius)];
			last = edgeTo(last, pointAt(...before), null, null);

			if (radius > 0) {
				const after: TVec = isAlong
					? [s * end, t * (side - radius)]
					: [s * (end - radius), t * side];
				const [out, back] = [handle(s * bend, 0), handle(0, t * bend)];
				last = edgeTo(last, pointAt(...after), isAlong ? out : back, isAlong ? back : out);
			}
		}

		edgeTo(last, pointAt(0, -side), null, null);
	}

	return { points, edges };
};

/** Each time a stretch comes again along its strand, one by one. */
const eachOf = (lay: ILay, piece: IPiece): IPiece[] => {
	const { from, period } = piece;
	const isEndless = !Number.isFinite(piece.count);
	const first = isEndless ? Math.floor((lay.from - from) / period) : 0;
	const count = isEndless ? Math.ceil((lay.to - lay.from) / period) + 1 : piece.count;

	return Array.from({ length: count }, (_, n) => ({
		...piece,
		from: first + n === 0 ? from : from + (first + n) * period,
		count: 1,
	}));
};

/** What lines round strands are drawn with: the pattern's own line, no wider than leaves some of a strand. */
const edgeStrokeOf = (options: TPatternOptions, pieces: IPiece[]): TStroke => {
	const auto = { kind: "solid", color: mixColors(options.colors[0], "#000000", 0.55) } as const;
	const width = pieces.reduce((least, one) => Math.min(least, one.width * 0.45), options.lineWidth);

	return patternStrokeOf({ ...options, lineWidth: width }, ownLinePaint(options, auto));
};

/** Lines round stretches of strands, just inside their edges: down either side where they go under, all round where they end. */
const edgeLinesOf = (
	options: TPatternOptions,
	lay: ILay,
	pieces: IPiece[],
	areClosed: boolean,
	at: IPlace,
): TShape[] => {
	const stroke = edgeStrokeOf(options, pieces);
	const { width, paint } = stroke;
	const inside = pieces.map((piece) => ({ ...piece, width: piece.width - width }));

	if (areClosed) {
		const loops = inside
			.flatMap((piece) => eachOf(lay, piece))
			.map((piece) => ({
				...piece,
				from: piece.from + width / 2,
				length: piece.length - width,
				radius: Math.max(piece.radius - width / 2, 0),
			}))
			.filter((piece) => piece.length > 0);

		return [lineShape(`${lay.name} lines`, partsOfLoops(lay, at.middle, loops), at, stroke)];
	}

	const sides = inside.flatMap((piece) =>
		[-1, 1].map((side) => ({
			...piece,
			offset: piece.offset + (side * piece.width) / 2,
			width,
			radius: 0,
		})),
	);

	if (options.lineStyle === "solid" && paint.kind === "solid") {
		const lines = sides.flatMap((side) =>
			linesOfPiece(lay, at.middle, { ...side, color: paint.color }),
		);

		return shapesOfLines(
			`${lay.name} lines`,
			lines.map((line) => ({ ...line, isRound: options.lineEnds === "round" })),
			at,
		);
	}

	// Dashes of its own: each stretch is a line by itself, since a stroke has one set of them.
	const lines = sides
		.flatMap((side) => eachOf(lay, side))
		.map((side) => ({
			a: placeOn(lay, at.middle, side.from, side.offset),
			b: placeOn(lay, at.middle, side.from + side.length, side.offset),
		}));

	return [lineShape(`${lay.name} lines`, partsOfLines(lines), at, stroke)];
};

/**
 * A lay's strands `line` px smaller all round, for lines that go all the way round each float:
 * the float is drawn whole in the line's color first, and then the strand inside it, which takes
 * one dashed line where outlining each float would take a loop for every one.
 */
const inset = (lay: ILay, line: number): ILay => ({
	...lay,
	strands: lay.strands.map((strand) => ({
		...strand,
		width: strand.width - line * 2,
		floats: strand.floats.map((float) =>
			runsOn(float)
				? float
				: { ...float, from: float.from + line, length: Math.max(float.length - line * 2, 0.01) },
		),
	})),
});

/* All of it together. */

/** A lay with what its strands are colored along themselves, and the lights that fall on it. */
interface IColoredLay {
	lay: ILay;
	layIndex: number;
	sheens: ISheen[];
	/** Each strand's colors along itself, or null for those of one color. */
	colors: (IColorStop[] | null)[];
}

/** What draws a lay, level by level. */
const drawingOf = (options: TPatternOptions, colored: IColoredLay, at: IPlace) => {
	const { weave, seed } = options;
	const { lay, sheens, colors } = colored;
	const { middle } = at;
	type TPiecesOf = (strand: IStrand) => IPiece[];
	/** The lines of every strand of one color. */
	const plain = (from: ILay, piecesOf: TPiecesOf, colorFor: (own: string) => string) =>
		from.strands
			.filter((_, i) => !colors[i])
			.flatMap(piecesOf)
			.flatMap((piece) => linesOfPiece(lay, middle, { ...piece, color: colorFor(piece.color) }));

	return {
		/** The strands' pieces at one tone, with so many of all the goes of the light on those painted along. */
		level: (from: ILay, tone: number, lit: [number, number], piecesOf: TPiecesOf): TShape[] => [
			...shapesOfLines(
				lay.name,
				plain(from, piecesOf, (own) => colorAt(own, tone, weave.depth)),
				at,
			),
			...from.strands.flatMap((strand, i) => {
				const stops = colors[i]?.map(({ offset, color, light }) => ({
					offset,
					color: litBy(colorAt(color, tone, weave.depth), strengthOfLevels(light, ...lit)),
				}));

				if (!stops) {
					return [];
				}

				const [start, end] = [lay.from, lay.to].map((s) => placeOn(lay, middle, s, strand.offset));

				return shapesOfLines(
					`${lay.name}, colored along`,
					piecesOf(strand).flatMap((piece) => linesOfPiece(lay, middle, piece)),
					at,
					(_, bounds) => gradientBetween(start, end, stops, bounds),
				);
			}),
		],
		/** Each light over the strands' pieces, `goes` times as strongly as it is in all. */
		light: (from: ILay, goes: number, piecesOf: TPiecesOf) =>
			sheens.flatMap((sheen) =>
				shapesOfLines(
					`${lay.name} light`,
					plain(
						from,
						(strand) => piecesOf(strand).map((piece) => inOneLine(lay, piece)),
						(own) => own,
					),
					at,
					paintOfSheen(sheen, middle, goes),
				),
			),
		fibers: (from: ILay, piecesOf: TPiecesOf) =>
			weave.fiberCount === 0
				? []
				: shapesOfLines(
						`${lay.name} fibers`,
						from.strands
							.flatMap((strand) =>
								piecesOf(strand).flatMap((piece) => fibersOf(weave, seed, colored, strand, piece)),
							)
							.flatMap((piece) => linesOfPiece(lay, middle, piece)),
						at,
					),
	};
};

/**
 * A piece a single line can draw, near enough: one with corners a little round takes three that
 * overlap, and light laid over it would be twice as strong where they do. So it's round all the
 * way, or square and a little shorter to stay inside the corners.
 */
const inOneLine = (lay: ILay, piece: IPiece): IPiece => {
	const most = Math.min(piece.width, piece.length) / 2;

	if (looksSquare(lay, piece)) {
		return piece;
	}

	if (piece.radius >= most / 2) {
		return { ...piece, radius: most };
	}

	const by = piece.radius * 0.6;

	return { ...piece, radius: 0, from: piece.from + by, length: piece.length - by * 2 };
};

/** A strand from end to end of its lay. */
const wholeOf =
	(lay: ILay) =>
	(strand: IStrand): IPiece[] => [
		{
			offset: strand.offset,
			from: lay.from,
			length: lay.to - lay.from,
			period: Number.POSITIVE_INFINITY,
			count: 1,
			width: strand.width,
			radius: 0,
			color: strand.color,
		},
	];

/** Shade `k` of each float of a strand, by what gives the shades of a float. */
const floatsAt =
	(lay: ILay, k: number, shadesFor: (length: number) => IShade[]) =>
	(strand: IStrand): IPiece[] =>
		strand.floats.map((float) => {
			const { start, end, widthShare, aside, corner } = shadesFor(float.length)[k];
			const width = strand.width * widthShare;
			const offset = strand.offset + aside * strand.width;

			if (runsOn(float)) {
				// It never goes under, so it never dips.
				return { ...wholeOf(lay)(strand)[0], offset, width };
			}

			const length = Math.max(float.length - start - end, 0.01);

			return {
				offset,
				from: float.from + start,
				length,
				period: float.period,
				count: float.count,
				width,
				radius: (corner * Math.min(width, length)) / 2,
				color: strand.color,
			};
		});

/** A lay's floats, over all that crossed them: its shades from the lowest up, then what lies on them. */
const floatsDrawn = (options: TPatternOptions, colored: IColoredLay, at: IPlace): TShape[] => {
	const { weave, hasLines, lineStyle } = options;
	const { lay } = colored;
	const drawing = drawingOf(options, colored, at);
	const counts = shadeCountsOf(weave, lay);
	const made = new Map<number, IShade[]>();
	const shadesFor = (length: number) => {
		const shades = made.get(length) ?? shadesOf(weave, counts, length, lay);
		made.set(length, shades);

		return shades;
	};
	const outer = floatsAt(lay, 0, shadesFor);
	const areClosed = !weave.tucksUnder || weave.endRoundness > 0;
	const stroke = hasLines ? edgeStrokeOf(options, lay.strands.flatMap(outer)) : null;
	// Lines all round each float are the float in their color, and the strand inside it.
	const lineColor =
		areClosed && lineStyle === "solid" && stroke?.paint.kind === "solid"
			? stroke.paint.color
			: null;
	const inside = lineColor && stroke ? inset(lay, stroke.width) : lay;
	const lights = sheenShadesOf(counts.darks);
	const lined = (color: string) => {
		const { a, ...rgb } = parseColor(lineColor ?? color);

		return a < 1 ? mixColors(color, toHex({ ...rgb, a: 1 }), a) : toHex({ ...rgb, a });
	};

	return [
		...(lineColor
			? shapesOfLines(
					`${lay.name} lines`,
					lay.strands
						.flatMap(outer)
						.flatMap((piece) =>
							linesOfPiece(lay, at.middle, { ...piece, color: lined(piece.color) }),
						),
					at,
				)
			: []),
		...shadesFor(lay.step).flatMap(({ tone }, k) =>
			drawing.level(
				inside,
				tone,
				[lights.filter((shadeAt) => shadeAt <= k).length, lights.length],
				floatsAt(lay, k, shadesFor),
			),
		),
		...drawing.fibers(inside, outer),
		...lights.flatMap((k) => drawing.light(inside, lights.length, floatsAt(lay, k, shadesFor))),
		...(hasLines && !lineColor
			? edgeLinesOf(options, lay, lay.strands.flatMap(outer), areClosed, at)
			: []),
	];
};

/** A lay's strands from end to end, as deep as where they go under. */
const strandsDrawn = (options: TPatternOptions, colored: IColoredLay, at: IPlace): TShape[] => {
	const { lay } = colored;
	const drawing = drawingOf(options, colored, at);
	const whole = wholeOf(lay);

	return [
		...drawing.level(lay, UNDER_TONE, [0, 1], whole),
		...drawing.fibers(lay, whole),
		...(options.hasLines ? edgeLinesOf(options, lay, lay.strands.flatMap(whole), false, at) : []),
	];
};

/** A lay as those of its strands that are spun alike, with the settings that draw them: mostly all of it. */
const byFinish = (options: TPatternOptions, colored: IColoredLay) => {
	const { strands } = colored.lay;
	const kindOf = ({ finish }: IStrand) => (finish ? Object.values(finish).join() : "");
	const kinds = strands.map(kindOf);

	return [...new Set(kinds)].map((kind) => {
		const isOfIt = (_: unknown, i: number) => kinds[i] === kind;
		const { finish } = strands[kinds.indexOf(kind)];

		return {
			options: finish ? { ...options, weave: { ...options.weave, ...finish } } : options,
			colored: {
				...colored,
				lay: { ...colored.lay, strands: strands.filter(isOfIt) },
				colors: colored.colors.filter(isOfIt),
			},
		};
	});
};

export const weaveIn = (asked: TPatternOptions): IPatternMade => {
	const { box, weave, flowShift } = asked;
	const options = { ...asked, colors: inHalfLight(asked.colors, weave.shines) };
	const group = makeGroup("Weave");
	const inside = makeGroup("Strands", { parentId: group.id, isClipped: true });
	const at: IPlace = { groupId: inside.id, box, middle: middleOf(box) };
	const passes = passesOf(options);
	const lays = [...new Set(passes.map(({ lay }) => lay))];
	const colored = new Map(
		lays.map((lay, layIndex): [ILay, IColoredLay] => {
			const sheens = weave.shines
				.filter((one) => one.strength > 0)
				.map((one) => sheenOf(box, one, flowShift, Math.min(lay.sort, 1)));
			const colors = lay.strands.map((strand) =>
				colorsAlong(options, lay, layIndex, strand, sheens),
			);

			return [lay, { lay, layIndex, sheens, colors }];
		}),
	);
	// Where nothing shows between the strands they're laid whole all the same, or the ground would
	// show as hairlines where one ends on the next.
	const areLaidWhole = weave.tucksUnder || (hasDraft(options.variant) && !showsUnder(options));
	const strands = passes.flatMap(({ lay, isFloats }) =>
		byFinish(options, colored.get(lay) as IColoredLay).flatMap((one) => {
			if (isFloats) {
				return floatsDrawn(one.options, one.colored, at);
			}

			return areLaidWhole ? strandsDrawn(one.options, one.colored, at) : [];
		}),
	);
	const edge = { ...backdropOf(asked, inside.id), name: "Edge", fill: null };

	return {
		shapes: [backdropOf(asked, group.id), edge, ...strands],
		groups: [group, inside],
	};
};
