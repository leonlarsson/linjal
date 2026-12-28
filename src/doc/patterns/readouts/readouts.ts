import type { z } from "zod";

import { makeGroup } from "#/doc/makers";
import {
	READOUT_INSTRUMENTS,
	ReadoutCardSchema,
	type ReadoutsSchema,
} from "#/doc/patterns/readouts/readoutSchema";
import { CHARACTER_WIDTH } from "#/doc/text/characters";
import { mixColors } from "#/lib/color";
import { clamp, lerp, seededRandom } from "#/lib/math";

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
import { type IRect, makePen } from "../shared/pen";

import { type IFact, INSTRUMENTS, type TInstrument } from "./instruments";

/**
 * Readouts: cards with an instrument each, drawn in thin lines on quiet paper with one accent, and
 * small type that says what's really there. What's bent, stepped or left behind is done by the pen
 * on the way to the paper, so every instrument gets it.
 */

export type TReadoutCard = z.output<typeof ReadoutCardSchema>;
type TReadouts = z.output<typeof ReadoutsSchema>;

export const newReadoutCard = (id: string) => ReadoutCardSchema.parse({ id });

/** The cards of a Readouts: its own, or as its style and seed lay them out. */
export const readoutCardsIn = ({
	box,
	seed,
	count,
	variant,
	colors,
	readouts: own,
}: Pick<TPatternOptions, "box" | "seed" | "count" | "variant" | "colors" | "readouts">) => {
	if (!own.dealsCards) {
		return own.cards;
	}

	const aspect = (box.maxX - box.minX) / Math.max(box.maxY - box.minY, 1);
	// Every instrument comes up once before one comes up twice.
	const deck: { instrument: TInstrument; by: number }[] = READOUT_INSTRUMENTS.map(
		(instrument, i) => ({ instrument, by: seededRandom(seed * 53 + i * 977 + 5)() }),
	).sort((a, b) => a.by - b.by);
	const accents = Math.max(colors.length - 2, 1);

	return placesOf(variant, Math.max(Math.round(count), 1), aspect, seed).map((place, i) => {
		const random = seededRandom(seed * 7919 + i * 613 + 31);
		const [turnedOver, sort, reading, color] = [random(), random(), random(), random()];

		return ReadoutCardSchema.parse({
			id: `c${i + 1}`,
			instrument: own.instrument === "mixed" ? deck[i % deck.length].instrument : own.instrument,
			x: rounded(place.x + place.width / 2),
			y: rounded(place.y + place.height / 2),
			width: rounded(place.width),
			height: rounded(place.height),
			ground: turnedOver < own.mixedGrounds ? (sort < 0.5 ? "ink" : "accent") : "paper",
			reading: Math.floor(reading * 1000),
			colorShift: Math.floor(color * accents),
		});
	});
};

/**
 * The cards as they're worked on one by one: dealt ones come with the place they're drawn in, so
 * that taking them over moves none of them.
 */
export const readoutCardsToEdit = (
	settings: Omit<TPatternOptions, "box">,
	picture: { width: number; height: number },
): TReadoutCard[] => {
	const { readouts: own } = settings;
	const box = { minX: 0, minY: 0, maxX: picture.width, maxY: picture.height };

	return own.dealsCards
		? heldCards(readoutCardsIn({ ...settings, box }), picture, own.gap)
		: own.cards;
};

export const readouts = (options: TPatternOptions): IPatternMade => {
	const { box: whole, colors, flowShift = 0, readouts: own } = options;
	const group = makeGroup("Readouts");
	const [width, height] = [whole.maxX - whole.minX, whole.maxY - whole.minY];
	const shorter = Math.min(width, height);
	const cards = readoutCardsIn(options);

	// Type is one size over the whole picture, and small enough for its smallest card.
	const narrowest = Math.min(
		...cards.map((card) => Math.min(card.width * width, card.height * height * 1.35)),
		shorter * 2,
	);
	const type = Math.max(
		clamp(narrowest / 27, shorter * 0.0115, shorter * 0.0215) * own.textSize,
		1,
	);
	const thin = Math.max(
		shorter * 0.00125 * own.lineWeight * lerp(0.75, 1, clamp(narrowest / shorter, 0, 1)),
		0.2,
	);
	const pen = makePen({
		groupId: group.id,
		origin: middleOf(whole),
		glow: { strength: own.glowStrength, radius: Math.min(shorter * 0.02, 200) },
	});
	const gap = own.gap * shorter;
	const pad = own.padding * shorter * lerp(0.45, 1, clamp(narrowest / shorter, 0, 1));

	cards.forEach((card, i) => {
		const inks = inksOf(colors, card);
		const outer = cardRectOf(whole, card, gap, own.dealsCards);

		if (outer.width < 8 || outer.height < 8) {
			return;
		}

		if (card.ground !== "paper") {
			pen.area(
				[
					[
						[outer.x, outer.y],
						[outer.x + outer.width, outer.y],
						[outer.x + outer.width, outer.y + outer.height],
						[outer.x, outer.y + outer.height],
					],
				],
				inks.ground,
				"Card",
			);
		}

		const hasFrame = own.frame !== "none";
		const inset = card.ground !== "paper" && hasFrame ? pad * 0.5 : 0;
		const framed: IRect = {
			x: outer.x + inset,
			y: outer.y + inset,
			width: outer.width - inset * 2,
			height: outer.height - inset * 2,
		};
		frameOf(pen, framed, own.frame, inks, thin, type * 1.1);

		const inner: IRect = {
			x: framed.x + pad,
			y: framed.y + pad,
			width: framed.width - pad * 2,
			height: framed.height - pad * 2,
		};

		if (inner.width < 6 || inner.height < 6) {
			return;
		}

		const instrument = INSTRUMENTS[card.instrument] ?? INSTRUMENTS.trace;
		const cardSeed = card.reading * 911 + throwOfId(card.id) * 7 + 13;
		const letters = (room: number, size = type) => Math.floor(room / (size * CHARACTER_WIDTH));
		// A card too low or too narrow for words has none, and is all instrument.
		const hasNames = own.captions >= 0.25 && inner.height > type * 7 && letters(inner.width) >= 8;
		const hasFacts = hasNames && own.captions >= 0.75;
		const line = type * 1.7;
		const top = hasNames ? line * 1.5 : 0;
		const room: IRect = {
			x: inner.x,
			y: inner.y + top,
			width: inner.width,
			height: inner.height - top,
		};
		const number = `${String(i + 1).padStart(2, "0")}`;
		// In a wide card a round instrument leaves half the room for a table of what it reads.
		const isBeside =
			hasFacts && instrument.isRound && room.width > room.height * 1.55 && letters(room.width) > 40;
		// Elsewhere what it reads stands in a line under it.
		room.height -= hasFacts && !isBeside ? line * 1.5 : 0;
		const large = own.numberSize * Math.min(room.height * 0.42, room.width * 0.3);
		const hasNumber = large > type * 1.6 && hasNames;
		const plot: IRect = isBeside
			? {
					x: room.x + room.width - Math.min(room.height * 1.12, room.width * 0.6),
					y: room.y,
					width: Math.min(room.height * 1.12, room.width * 0.6),
					height: room.height,
				}
			: {
					...room,
					...(hasNumber && { y: room.y + large * 1.02, height: room.height - large * 1.02 }),
				};
		const drawnIn: IRect = {
			x: plot.x + (plot.width * (1 - own.zoom)) / 2,
			y: plot.y + (plot.height * (1 - own.zoom)) / 2,
			width: plot.width * own.zoom,
			height: plot.height * own.zoom,
		};

		if (own.gridStrength > 0) {
			const step = Math.max(type * 1.6, 3);
			const color = mixColors(inks.ground, inks.ink, own.gridStrength * 0.3);
			const [left, up] = [plot.x + (plot.width % step) / 2, plot.y + (plot.height % step) / 2];

			for (let x = left; x <= plot.x + plot.width + 0.01; x += step) {
				pen.line(
					[
						[x, plot.y],
						[x, plot.y + plot.height],
					],
					{ color, width: thin * 0.7 },
				);
			}

			for (let y = up; y <= plot.y + plot.height + 0.01; y += step) {
				pen.line(
					[
						[plot.x, y],
						[plot.x + plot.width, y],
					],
					{ color, width: thin * 0.7 },
				);
			}
		}

		const time = flowShift * card.pace;
		const sheet = {
			pen,
			box: drawnIn,
			seed: cardSeed,
			detail: own.detail,
			accentShare: own.accentShare,
			thin,
			type: type * 0.92,
			hasWords: hasFacts && own.zoom <= 1.0001 && own.zoom > 0.6,
		};
		// What lies under it is drawn the same, but for its words, which are said once.
		const under = { ...sheet, pen: { ...pen, text: () => {} } };
		pen.through(plot, bendOf(own, drawnIn, cardSeed, thin));

		if (own.overlap > 0) {
			const others = READOUT_INSTRUMENTS.filter((one) => one !== card.instrument);
			const other = INSTRUMENTS[others[(cardSeed * 31 + 7) % others.length]];
			other.draw({
				...under,
				seed: cardSeed + 401,
				time,
				inks: fadedInks({ ...inks, ink: inks.accent, mid: inks.accent }, own.overlap * 0.75),
			});
		}

		for (let echo = own.echoCount; echo > 0; echo--) {
			instrument.draw({
				...under,
				time: time - echo * own.echoStep,
				inks: fadedInks(inks, 0.62 * (1 - echo / (own.echoCount + 1)) ** 1.3 + 0.05),
			});
		}

		const facts = instrument.draw({ ...sheet, time, inks });
		pen.through(null);

		if (!hasNames) {
			return;
		}

		const headY = inner.y + type * 0.5;
		const footY = inner.y + inner.height - type * 0.5;
		const code = `${number}.${instrument.code}`;
		pen.text(code, [inner.x, headY], { color: inks.ink, size: type, isBold: true });
		const isRoomy = letters(inner.width) >= code.length + instrument.title.length + 3;

		if (isRoomy) {
			pen.text(instrument.title, [inner.x + type * CHARACTER_WIDTH * (code.length + 2), headY], {
				color: inks.mid,
				size: type,
			});
		}

		if (hasNumber) {
			pen.text(
				number,
				[inner.x - large * 0.06, isBeside ? room.y + large * 0.5 : room.y + large * 0.36],
				{ color: inks.ink, size: large, isBold: true },
			);
		}

		if (!hasFacts) {
			return;
		}

		const right = inner.x + inner.width;
		const reading = `R${String(card.reading).padStart(3, "0")}`;

		if (letters(inner.width) >= code.length + instrument.title.length + reading.length + 6) {
			pen.text(reading, [right, headY], { color: inks.mid, size: type, align: "right" });
		}

		const said = ({ label, value }: IFact) => `${label} ${value}`;
		const main = facts[facts.length - 1];

		if (isBeside) {
			// The table: what each thing is, and what it reads.
			const wide = plot.x - room.x - type * 3;
			facts.forEach((fact, row) => {
				const y = inner.y + inner.height - type * 0.5 - (facts.length - 1 - row) * line * 1.35;
				const isMain = fact === main;
				pen.line(
					[
						[room.x, y - line * 0.67],
						[room.x + wide, y - line * 0.67],
					],
					{ color: inks.faint, width: thin },
				);
				pen.text(fact.label, [room.x, y], { color: inks.mid, size: type });
				pen.text(fact.value, [room.x + wide, y], {
					color: isMain ? inks.accent : inks.ink,
					size: type,
					align: "right",
					isBold: isMain,
					isLive: fact.isLive,
				});
			});

			return;
		}

		pen.text(said(main), [right, footY], {
			color: inks.accent,
			size: type,
			isBold: true,
			align: "right",
			isLive: main.isLive,
		});
		const free = letters(inner.width) - said(main).length - 3;

		if (said(facts[0]).length <= free) {
			pen.text(said(facts[0]), [inner.x, footY], { color: inks.mid, size: type });
		}

		const next = `${said(facts[0])}   ${said(facts[1])}`;

		if (next.length <= free) {
			pen.text(
				said(facts[1]),
				[inner.x + type * CHARACTER_WIDTH * (said(facts[0]).length + 3), footY],
				{ color: inks.mid, size: type, isLive: facts[1].isLive },
			);
		}
	});

	return { shapes: [backdropOf(options, group.id), ...pen.shapes()], groups: [group] };
};

export const READOUT_NAMES = READOUT_INSTRUMENTS.map((value) => {
	const title = INSTRUMENTS[value].title.toLowerCase();

	return { value, label: title[0].toUpperCase() + title.slice(1) };
});

/** A random look of Readouts: one card or many, on quiet paper most of the time. */
export const readoutsLook = <T extends Omit<TPatternOptions, "box">>(
	thrown: T,
	sets: { name: string; colors: string[] }[],
	random: () => number,
): T => {
	const [layout, dealt, isOwn, framed, odd, much, detail, turned, large, grid] = Array.from(
		{ length: 10 },
		random,
	);
	const variant =
		layout < 0.3 ? "single" : layout < 0.42 ? "strip" : layout < 0.72 ? "sheet" : "board";
	const oddities: Partial<TReadouts>[] = [
		{ echoCount: 2 + Math.floor(much * 7), echoStep: rounded(0.008 + much * 0.02) },
		{ overlap: rounded(0.3 + much * 0.5) },
		{ wobble: rounded(0.15 + much * 0.5) },
		{ stepped: rounded(0.2 + much * 0.6) },
		{ twist: rounded((much < 0.5 ? -1 : 1) * (0.3 + much * 0.6)) },
		{ bulge: rounded(0.4 + much * 0.6) },
		{ zoom: rounded(1.3 + much) },
		{ glowStrength: rounded(0.4 + much * 0.8) },
	];
	const frames: TReadouts["frame"][] = [
		"corners",
		"corners",
		"both",
		"line",
		"ruler",
		"crosses",
		"none",
	];

	return {
		...thrown,
		variant,
		count: {
			single: 1,
			strip: 3,
			sheet: 4 + Math.floor(much * 9),
			board: 4 + Math.floor(much * 6),
		}[variant],
		colors: isOwn < 0.95 ? sets[Math.floor(dealt * sets.length)].colors : thrown.colors,
		readouts: {
			...thrown.readouts,
			instrument: "mixed",
			frame: frames[Math.floor(framed * frames.length)],
			gap: variant === "single" ? 0.09 : rounded(0.02 + framed * 0.03),
			detail: rounded(0.3 + detail * 0.5),
			accentShare: rounded(0.12 + detail * 0.25),
			mixedGrounds: variant !== "single" && turned < 0.4 ? rounded(0.15 + turned) : 0,
			numberSize: large < 0.3 ? rounded(0.5 + large) : 0,
			gridStrength: grid < 0.25 ? rounded(0.3 + grid * 2) : 0,
			...(odd < 0.45 ? oddities[Math.floor((odd / 0.45) * oddities.length)] : {}),
		},
	};
};
