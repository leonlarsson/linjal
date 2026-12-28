import type { z } from "zod";

import { isInsidePolygons } from "#/doc/geometry/bezier";
import { makeGroup } from "#/doc/makers";
import {
	type FIGURE_WORDS,
	FIGURES,
	FigureCardSchema,
	type FiguresSchema,
} from "#/doc/patterns/figures/figureSchema";
import { type IBakedFont, LETTERING } from "#/doc/starters/lettering";
import { flattenSubpath, parsePathData } from "#/doc/svg/svgPath";
import { CHARACTER_WIDTH } from "#/doc/text/characters";
import { mixColors } from "#/lib/color";
import { clamp, lerp, mod, seededRandom, type TVec } from "#/lib/math";

import type { IFact } from "../readouts/instruments";
import {
	bendOf,
	cardRectOf,
	fadedInks,
	frameOf,
	heldCards,
	inksOf,
	placesOf,
	rounded,
} from "../shared/cards";
import {
	backdropOf,
	type IPatternMade,
	middleOf,
	type TPatternOptions,
	throwOfId,
} from "../shared/parts";
import { type IRect, makePen, type TPen } from "../shared/pen";

import { FIGURE_SHAPES, figureTurnOf, type IFigureRoom, type TFigure } from "./figureShapes";

/**
 * Figures: posters, each one bold shape in ink on one ground, with a large word and small type
 * that counts what's drawn. A picture holds one card, or many.
 */

export type TFigureCard = z.output<typeof FigureCardSchema>;
type TFigures = z.output<typeof FiguresSchema>;
type TWord = (typeof FIGURE_WORDS)[number];

export const newFigureCard = (id: string) => FigureCardSchema.parse({ id });

const isFigure = (variant: string): variant is TFigure =>
	(FIGURES as readonly string[]).includes(variant);

/** The cards of a Figures: its own, or as its style, layout and seed deal them. */
export const figureCardsIn = ({
	box,
	seed,
	count,
	variant,
	colors,
	figures: own,
}: Pick<TPatternOptions, "box" | "seed" | "count" | "variant" | "colors" | "figures">) => {
	if (!own.dealsCards) {
		return own.cards;
	}

	const aspect = (box.maxX - box.minX) / Math.max(box.maxY - box.minY, 1);
	const chosen = isFigure(variant) ? variant : FIGURES[0];
	// Every other figure comes up once before one comes up twice.
	const deck = FIGURES.filter((figure) => figure !== chosen)
		.map((figure, i) => ({ figure, by: seededRandom(seed * 59 + i * 983 + 7)() }))
		.sort((a, b) => a.by - b.by);
	const accents = Math.max(colors.length - 2, 1);

	return placesOf(own.layout, Math.max(Math.round(count), 1), aspect, seed).map((place, i) => {
		const random = seededRandom(seed * 7873 + i * 619 + 41);
		const [turnedOver, sort, reading, color, isOther] = Array.from({ length: 5 }, random);

		return FigureCardSchema.parse({
			id: `c${i + 1}`,
			figure: isOther < own.mixedFigures ? deck[i % deck.length].figure : chosen,
			x: rounded(place.x + place.width / 2),
			y: rounded(place.y + place.height / 2),
			width: rounded(place.width),
			height: rounded(place.height),
			ground: turnedOver < own.mixedGrounds ? (sort < 0.6 ? "ink" : "accent") : "paper",
			reading: Math.floor(reading * 1000),
			colorShift: Math.floor(color * accents),
		});
	});
};

/**
 * The cards as they're worked on one by one. Dealt ones come with the place and the word they're
 * drawn with, so that taking them over changes nothing but what was meant.
 */
export const figureCardsToEdit = (
	settings: Omit<TPatternOptions, "box">,
	picture: { width: number; height: number },
): TFigureCard[] => {
	const { figures: own, seed } = settings;

	if (!own.dealsCards) {
		return own.cards;
	}

	const box = { minX: 0, minY: 0, maxX: picture.width, maxY: picture.height };

	return heldCards(figureCardsIn({ ...settings, box }), picture, own.gap).map((card, i) => {
		const { words } = FIGURE_SHAPES[card.figure];

		return own.word === "auto" ? { ...card, word: words[mod(seed + i, words.length)] } : card;
	});
};

/** What Figures goes by with cards of someone's own in place of the dealt ones. */
export const withFigureCards = (
	{ figures: own }: Pick<TPatternOptions, "figures">,
	cards: TFigureCard[],
	picture: { width: number; height: number },
): TFigures => {
	// A tall card that's dealt alone has its word in the middle, which one of several hasn't.
	const isTallAlone =
		own.dealsCards && own.wordPlace === "auto" && cards.length === 1 && own.word !== "none";
	const aspect = (cards[0]?.width * picture.width) / (cards[0]?.height * picture.height);

	return {
		...own,
		...(isTallAlone && aspect < 0.7 && { wordPlace: "centered" }),
		dealsCards: false,
		cards,
	};
};

const FONTS: Record<TFigures["wordFont"], IBakedFont> = {
	plain: LETTERING.plain,
	wide: LETTERING.grotesk,
	tall: LETTERING.poster,
};

const outlinesRead = new Map<string, TVec[][]>();

const outlinesOf = (font: TFigures["wordFont"], letter: string) => {
	const key = `${font} ${letter}`;
	const known = outlinesRead.get(key);

	if (known) {
		return known;
	}

	const made = parsePathData(FONTS[font].glyphs[letter]?.d ?? "").map((subpath) => {
		const spots = flattenSubpath(subpath, 9);
		const [first, last] = [spots[0], spots[spots.length - 1]];

		return Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.01 ? spots.slice(0, -1) : spots;
	});
	outlinesRead.set(key, made);

	return made;
};

/** A word in large letters, as wide as one unit of capitals' height makes it. */
const wordOf = (word: string, font: TFigures["wordFont"], spacing: number) => {
	const { capHeight, glyphs } = FONTS[font];
	let x = 0;
	const letters = [...word].map((letter) => {
		const at = x;
		x += (glyphs[letter]?.advance ?? 0) * spacing;

		return outlinesOf(font, letter).map((outline) =>
			outline.map(([px, py]): TVec => [(at + px) / capHeight, py / capHeight]),
		);
	});
	const holesIn = (outlines: TVec[][]) =>
		new Set(
			outlines.flatMap((outline, i) =>
				outlines.some((other, j) => j !== i && isInsidePolygons([other], outline[0])) ? [i] : [],
			),
		);
	const all = letters.flat(2);
	const [left, right] = all.reduce(
		([least, most], [px]) => [Math.min(least, px), Math.max(most, px)],
		[Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
	);

	return {
		width: right - left,
		letters: letters.map((outlines) =>
			outlines.map((outline) => outline.map(([px, py]): TVec => [px - left, py])),
		),
		holesIn,
	};
};

/** The same pen on paper that's been turned: what it draws lands where `by` says. */
const penThrough = (pen: TPen, by: (at: TVec) => TVec, scale: number): TPen => ({
	...pen,
	line: (spots, look) => pen.line(spots.map(by), look),
	area: (outlines, color, name, holes) =>
		pen.area(
			outlines.map((outline) => outline.map(by)),
			color,
			name,
			holes,
		),
	dots: (spots, look) =>
		pen.dots(
			spots.map((spot) => ({ ...spot, at: by(spot.at) })),
			{ ...look, most: look.most * scale },
		),
});

/** How large the largest square is that fits, and where. */
const squareIn = ({ x, y, width, height }: IRect) => ({
	at: [x + width / 2, y + height / 2] as TVec,
	reach: Math.min(width, height) / 2,
});

type TPlace = Exclude<TFigures["wordPlace"], "auto">;

const placeFor = (
	own: TFigures,
	{ width, height }: IRect,
	isAlone: boolean,
	hasWord: boolean,
): TPlace => {
	if (own.wordPlace !== "auto" || !hasWord) {
		return own.wordPlace === "auto" ? "below" : own.wordPlace;
	}

	const aspect = width / Math.max(height, 1);

	return aspect > 1.15 ? "stacked" : isAlone && aspect < 0.7 ? "centered" : "below";
};

export const figures = (options: TPatternOptions): IPatternMade => {
	const { box: whole, colors, flowShift = 0, figures: own } = options;
	const group = makeGroup("Figures");
	const [width, height] = [whole.maxX - whole.minX, whole.maxY - whole.minY];
	const shorter = Math.min(width, height);
	const cards = figureCardsIn(options);
	const narrowest = Math.min(
		...cards.map((card) => Math.min(card.width * width, card.height * height * 1.2)),
		shorter * 2,
	);
	const nearness = clamp(narrowest / shorter, 0, 1);
	const type = Math.max(clamp(narrowest / 30, shorter * 0.0115, shorter * 0.019) * own.textSize, 1);
	const thin = Math.max(shorter * 0.0021 * lerp(0.42, 1, nearness), 0.2);
	const pen = makePen({
		groupId: group.id,
		origin: middleOf(whole),
		glow: { strength: 0, radius: 0 },
	});
	const pad = own.padding * shorter * lerp(0.5, 1, nearness);
	const line = type * 1.7;

	cards.forEach((card, i) => {
		const inks = inksOf(colors, card);
		const outer = cardRectOf(whole, card, own.gap * shorter, own.dealsCards);

		if (outer.width < 8 || outer.height < 8) {
			return;
		}

		const rect = ({ x, y, width: wide, height: tall }: IRect): TVec[] => [
			[x, y],
			[x + wide, y],
			[x + wide, y + tall],
			[x, y + tall],
		];
		// A figure too large for its card is cut by the card, or by the next one where it has no edge.
		const isOpen = card.ground === "paper" && own.frame === "none";
		const window = isOpen ? cardRectOf(whole, card, 0, own.dealsCards) : outer;

		if (card.ground !== "paper") {
			pen.area([rect(outer)], inks.ground, "Card");
		}

		const hasFrame = own.frame !== "none";
		const inset = card.ground !== "paper" && hasFrame ? pad * 0.5 : 0;
		const framed: IRect = {
			x: outer.x + inset,
			y: outer.y + inset,
			width: outer.width - inset * 2,
			height: outer.height - inset * 2,
		};
		frameOf(pen, framed, own.frame, { ...inks, faint: inks.ink }, thin * 0.8, type * 1.1);
		// With nothing round it, a card's edge is only where the next one starts.
		const within = hasFrame || card.ground !== "paper" ? pad : pad * 0.3;
		const inner: IRect = {
			x: framed.x + within,
			y: framed.y + within,
			width: framed.width - within * 2,
			height: framed.height - within * 2,
		};

		if (inner.width < 6 || inner.height < 6) {
			return;
		}

		const [right, bottom] = [inner.x + inner.width, inner.y + inner.height];
		const { label, words, draw } = FIGURE_SHAPES[card.figure] ?? FIGURE_SHAPES.rosette;
		const cardSeed = card.reading * 919 + throwOfId(card.id) * 11 + 17;
		const letters = (room: number) => Math.floor(room / (type * CHARACTER_WIDTH));
		const picked = card.word === "auto" ? own.word : card.word;
		const word: TWord | null =
			picked === "none" || own.wordSize === 0 || inner.height < type * 5
				? null
				: picked === "auto"
					? words[mod(own.dealsCards ? options.seed + i : card.reading, words.length)]
					: picked;
		const place = placeFor(own, inner, own.dealsCards && cards.length === 1, word !== null);
		const hasNames = own.captions >= 0.25 && inner.height > type * 9 && letters(inner.width) >= 9;
		const hasFacts = hasNames && own.captions >= 0.75;
		const isCentered = place === "centered";

		// Where the word goes, how tall its capitals are, and what's left for the figure.
		const set = word ? wordOf(word, own.wordFont, own.letterSpacing) : null;
		const head = hasNames ? line * (own.showsRules ? 1.9 : 1.5) : 0;
		const room: IRect = { ...inner, y: inner.y + head, height: inner.height - head };
		const fitted = (wide: number, tall: number) =>
			set ? Math.min((wide * Math.min(own.wordSize, 1)) / set.width, tall) : 0;
		const grown = Math.max(own.wordSize, 1);
		let cap = 0;
		let start: TVec = [inner.x, bottom];
		const upright = place === "beside";
		// Facts stand at the foot: beside the word, or under it in the middle.
		const foot = hasFacts ? (isCentered ? line * 1.5 : place === "behind" ? line * 1.6 : 0) : 0;

		if (place === "below" || isCentered) {
			const free =
				hasFacts && !isCentered ? inner.width - type * CHARACTER_WIDTH * 15 : inner.width;
			cap = fitted(Math.max(free, inner.width * 0.55), inner.height * 0.115) * grown;
			room.height -=
				cap + foot + (set ? Math.max(cap * 0.7, line * 1.4) + line : hasFacts ? line * 2.4 : 0);
			start = [
				isCentered && set ? inner.x + (inner.width - set.width * cap) / 2 : inner.x,
				bottom - foot,
			];
		} else if (upright) {
			cap = fitted(room.height, inner.width * 0.17) * grown;
			room.width -= cap * 1.35;
			room.height -= hasFacts ? line * 1.9 : 0;
			start = [right, room.y + room.height];
			cap = set ? Math.min(cap, (room.height / set.width) * grown) : 0;
		} else if (place === "stacked") {
			const half = Math.max(inner.width - inner.height * 1.02, inner.width * 0.36);
			cap = fitted(half * 0.94, inner.height * 0.24) * grown;
			room.x += half;
			room.width -= half;
			room.y = inner.y;
			room.height = inner.height;
			start = [inner.x, bottom - (hasFacts ? line * 3.9 : 0)];
		} else {
			cap = fitted(inner.width, inner.height * 0.8) * grown;
			room.height -= foot;
			start = [
				inner.x + (inner.width - (set?.width ?? 0) * cap) / 2,
				room.y + room.height / 2 + cap / 2,
			];
		}

		const { at, reach: whole_ } = squareIn(room);
		const reach = Math.max(whole_ * 0.96, 1);
		const size = own.size * card.size;
		const bend = bendOf(
			own,
			{ x: at[0] - reach, y: at[1] - reach, width: reach * 2, height: reach * 2 },
			cardSeed,
			thin,
		);
		const setWord = () => {
			if (!set || cap <= 0) {
				return;
			}

			const color = place === "behind" ? mixColors(inks.ground, inks.ink, 0.16) : inks.ink;
			const spots = (outline: TVec[]) =>
				outline.map(
					([x, y]): TVec =>
						upright
							? [start[0] + y * cap, start[1] - x * cap]
							: [start[0] + x * cap, start[1] + y * cap],
				);
			pen.through(window, own.bendsWord ? bend : null);

			// Letters set apart are one area; those that touch are each their own.
			if (own.letterSpacing >= 0.94) {
				const all = set.letters.flat();
				pen.area(all.map(spots), color, "Word", set.holesIn(all));
			} else {
				for (const outlines of set.letters) {
					pen.area(outlines.map(spots), color, "Letter", set.holesIn(outlines));
				}
			}

			pen.through(null);
		};

		if (place === "behind") {
			setWord();
		}

		pen.through(window, bend);
		const time = mod(flowShift * card.pace, 1);
		const small = clamp((reach * 2) / shorter, 0.15, 1);
		const roomOf = (scale: number, turn: number, seen: typeof inks): IFigureRoom => ({
			pen: penThrough(pen, figureTurnOf(turn, at, scale), scale),
			at,
			reach,
			time,
			seed: cardSeed,
			inks: seen,
			thin: thin * lerp(1, scale, 0.5),
			// A small figure has fewer parts, so that they stay apart.
			density: own.density * lerp(0.35, 1, small),
			weight: own.weight,
			lobeCount: own.lobeCount,
			hole: own.hole,
			bend: own.bend,
			swell: own.swell,
			lean: own.lean,
			accentShare: own.accentShare,
		});
		const turn = own.turn + card.turn;
		const copies = Array.from({ length: own.copyCount }, (_, k) => k + 1).map((k) => ({
			scale: size * own.copyScale ** k,
			turn: turn + own.copyTurn * k,
			seen: fadedInks(inks, 0.72 * (1 - k / (own.copyCount + 1)) + 0.1),
		}));
		const isInside = own.copyScale < 1;

		if (!isInside) {
			for (const copy of [...copies].reverse()) {
				draw(roomOf(copy.scale, copy.turn, copy.seen));
			}
		}

		const facts = draw(roomOf(size, turn, inks));

		if (isInside) {
			for (const copy of copies) {
				draw(roomOf(copy.scale, copy.turn, copy.seen));
			}
		}

		pen.through(null);

		if (place !== "behind") {
			setWord();
		}

		if (!hasNames) {
			return;
		}

		const rule = (y: number, from = inner.x, to = right) => {
			if (own.showsRules) {
				pen.line(
					[
						[from, y],
						[to, y],
					],
					{ color: inks.ink, width: thin * 0.8 },
				);
			}
		};
		const half = place === "stacked" ? room.x - pad * 0.5 : right;
		const headY = inner.y + type * 0.5;
		const number = `NO. ${String(card.reading).padStart(3, "0")}`;
		const title = label
			.toUpperCase()
			.normalize("NFD")
			.replace(/[^A-Z ]/g, "");
		const small_ = { color: inks.ink, size: type };
		pen.text(title, [inner.x, headY], small_);

		if (letters(half - inner.x) >= title.length + number.length + 3) {
			pen.text(number, [half, headY], { ...small_, align: "right" });
		}

		rule(headY + line * 0.72, inner.x, half);

		if (!hasFacts) {
			return;
		}

		const said = ({ label: what, value }: IFact) =>
			`${value} ${value === "1" ? what.replace(/S$/, "") : what}`;
		const [first, second] = facts;

		if (isCentered) {
			const both = `${said(first)}   ${said(second)}`;
			const fits = letters(inner.width) >= both.length;
			pen.text(fits ? both : said(first), [inner.x + inner.width / 2, bottom - type * 0.4], {
				...small_,
				align: "center",
				isLive: fits && second.isLive,
			});

			return;
		}

		if (place === "below" && set) {
			// Beside the word, one over the other, on its foot.
			const free = inner.width - set.width * cap - type * 1.5;
			rule(bottom - Math.max(cap, line * 1.1 + type) - line * 0.95);

			if (letters(free) >= said(first).length) {
				pen.text(said(first), [right, bottom - type * 0.42], { ...small_, align: "right" });
			}

			if (letters(free) >= said(second).length) {
				pen.text(said(second), [right, bottom - type * 0.42 - line], {
					...small_,
					align: "right",
					isLive: second.isLive,
				});
			}

			return;
		}

		if (place === "stacked") {
			rule(bottom - line * 2.7, inner.x, half);
			pen.text(said(first), [inner.x, bottom - type * 0.42 - line], small_);
			pen.text(said(second), [inner.x, bottom - type * 0.42], { ...small_, isLive: second.isLive });

			return;
		}

		rule(bottom - line * 1.25);
		pen.text(said(first), [inner.x, bottom - type * 0.42], small_);

		if (letters(inner.width) >= said(first).length + said(second).length + 3) {
			pen.text(said(second), [right, bottom - type * 0.42], {
				...small_,
				align: "right",
				isLive: second.isLive,
			});
		}
	});

	return { shapes: [backdropOf(options, group.id), ...pen.shapes()], groups: [group] };
};

export const FIGURE_NAMES = FIGURES.map((value) => ({ value, label: FIGURE_SHAPES[value].label }));

/** A random look of Figures: one alone most of the time, plain and large. */
export const figuresLook = <T extends Omit<TPatternOptions, "box">>(
	thrown: T,
	sets: { name: string; colors: string[] }[],
	random: () => number,
): T => {
	const [kind, many, dealt, isOwn, framed, odd, much, dense, heavy, lit, open, bent, font, room] =
		Array.from({ length: 14 }, random);
	const isAlone = many < 0.72;
	const oddities: Partial<TFigures>[] = [
		{ copyCount: 2 + Math.floor(much * 5), copyTurn: rounded(4 + much * 20), copyScale: 0.86 },
		{ sliced: rounded(0.08 + much * 0.35), sliceCount: 4 + Math.floor(much * 14) },
		{ sliced: 0.12, sliceCount: 7, bendsWord: true },
		{ wobble: rounded(0.15 + much * 0.4) },
		{ stepped: rounded(0.25 + much * 0.5) },
		{ twist: rounded((much < 0.5 ? -1 : 1) * (0.25 + much * 0.6)) },
		{ size: rounded(1.5 + much * 0.8), word: "none", captions: 0 },
		{ wordPlace: "behind", wordFont: "tall" },
		{ wordPlace: "beside" },
	];
	const frames: TFigures["frame"][] = [
		"none",
		"none",
		"none",
		"line",
		"corners",
		"crosses",
		"ruler",
	];

	return {
		...thrown,
		variant: FIGURES[Math.floor(kind * FIGURES.length)],
		count: isAlone ? 1 : [2, 3, 4, 6, 8, 9][Math.floor(much * 6)],
		colors: isOwn < 0.95 ? sets[Math.floor(dealt * sets.length)].colors : thrown.colors,
		figures: {
			...thrown.figures,
			layout: many > 0.93 ? "board" : "sheet",
			mixedFigures: isAlone || room < 0.3 ? 0 : 1,
			density: rounded(0.25 + dense * 0.5),
			weight: rounded(0.75 + heavy * 0.7),
			hole: rounded(0.12 + open * 0.4),
			bend: rounded(0.15 + bent * 0.55),
			swell: rounded(0.25 + heavy * 0.6),
			lean: rounded(0.1 + open * 0.6),
			accentShare: lit < 0.3 ? rounded(0.05 + lit * 0.6) : 0,
			frame: frames[Math.floor(framed * frames.length)],
			wordFont: font < 0.62 ? "plain" : font < 0.8 ? "wide" : "tall",
			mixedGrounds: !isAlone && lit < 0.5 ? 0.5 : 0,
			gap: isAlone ? 0.07 : 0.035,
			...(odd < 0.42 ? oddities[Math.floor((odd / 0.42) * oddities.length)] : {}),
		},
	};
};
