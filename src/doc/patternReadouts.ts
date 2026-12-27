import type { z } from "zod";

import { contrastOf, mixColors } from "#/lib/color";
import { clamp, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import { CHARACTER_WIDTH } from "./characters";
import { makeGroup } from "./makers";
import { type IFact, type IInks, INSTRUMENTS, type TInstrument } from "./patternInstruments";
import {
	backdropOf,
	type IPatternMade,
	middleOf,
	type TPatternOptions,
	throwOfId,
} from "./patternParts";
import { type IRect, makePen, type TPen } from "./patternPen";
import { READOUT_INSTRUMENTS, ReadoutCardSchema, type ReadoutsSchema } from "./schema";

/**
 * Readouts: cards with an instrument each, drawn in thin lines on quiet paper with one accent, and
 * small type that says what's really there. What's bent, stepped or left behind is done by the pen
 * on the way to the paper, so every instrument gets it.
 */

export type TReadoutCard = z.output<typeof ReadoutCardSchema>;
type TReadouts = z.output<typeof ReadoutsSchema>;

export const newReadoutCard = (id: string) => ReadoutCardSchema.parse({ id });

/** Ways a long side is cut in two, so a board has large cards beside small ones. */
const CUTS = [0.382, 0.5, 0.618, 0.34, 0.66];

const rounded = (value: number) => Math.round(value * 10000) / 10000;

/** Where the cards of a layout are, as shares of the picture. */
const placesOf = (variant: string, count: number, aspect: number, seed: number): IRect[] => {
	const whole = { x: 0, y: 0, width: 1, height: 1 };
	if (variant === "strip") {
		return Array.from({ length: count }, (_, i) =>
			aspect >= 1
				? { x: i / count, y: 0, width: 1 / count, height: 1 }
				: { x: 0, y: i / count, width: 1, height: 1 / count },
		);
	}
	if (variant === "single") {
		return [whole];
	}
	if (variant === "board") {
		const random = seededRandom(seed * 131 + 77);
		const places = [whole];
		while (places.length < count) {
			const sizes = places.map(({ width, height }) => width * height);
			const largest = sizes.indexOf(Math.max(...sizes));
			const { x, y, width, height } = places[largest];
			const isAcross = width * aspect > height * 1.05;
			// What's nearly square is cut near its middle, so that no card is a sliver.
			const long = Math.max((width * aspect) / height, height / (width * aspect));
			const free = CUTS[Math.floor(random() * CUTS.length)];
			const cut = long < 1.35 ? 0.5 : free;
			places.splice(
				largest,
				1,
				...(isAcross
					? [
							{ x, y, width: width * cut, height },
							{ x: x + width * cut, y, width: width * (1 - cut), height },
						]
					: [
							{ x, y, width, height: height * cut },
							{ x, y: y + height * cut, width, height: height * (1 - cut) },
						]),
			);
		}
		return places.sort((a, b) => a.y - b.y || a.x - b.x);
	}
	// The grid whose cells are nearest to square, with none left over where that can be.
	let best = { columns: 1, cost: Number.POSITIVE_INFINITY };
	for (let columns = 1; columns <= count; columns++) {
		const rows = Math.ceil(count / columns);
		const cost = Math.abs(Math.log((aspect / columns) * rows)) + (columns * rows - count) * 0.35;
		best = cost < best.cost ? { columns, cost } : best;
	}
	const rows = Math.ceil(count / best.columns);
	return Array.from({ length: count }, (_, i) => {
		const row = Math.floor(i / best.columns);
		// A last row that's short shares its width out.
		const inRow = row === rows - 1 ? count - row * best.columns : best.columns;
		return {
			x: (i - row * best.columns) / inRow,
			y: row / rows,
			width: 1 / inRow,
			height: 1 / rows,
		};
	});
};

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

/** How far an ink stands out from its paper for small type to be read. */
const LEAST_CONTRAST = 4;

const inksOf = (colors: string[], { ground, colorShift }: TReadoutCard): IInks => {
	const [paper, ...rest] = colors.length > 1 ? colors : [...colors, "#888888"];
	// The second color writes, unless it can't be read there: then the one that stands out most does.
	const ink =
		contrastOf(rest[0], paper) >= LEAST_CONTRAST
			? rest[0]
			: rest.reduce((best, one) => (contrastOf(one, paper) > contrastOf(best, paper) ? one : best));
	const others = rest.filter((one) => one !== ink);
	const accents = others.length > 0 ? others : [ink];
	const accent = accents[colorShift % accents.length];
	const under = ground === "paper" ? paper : ground === "ink" ? ink : accent;
	const over =
		ground === "paper"
			? ink
			: ground === "ink"
				? paper
				: contrastOf(paper, accent) > contrastOf(ink, accent)
					? paper
					: ink;
	// On its own color an accent can't be seen: the other of the two inks stands out there.
	const other = over === paper ? ink : paper;
	// An accent has to be seen on its own ground too: else the one that is, or the ink itself.
	const seen = (color: string) => contrastOf(color, under) >= 1.9;
	const strong =
		ground === "accent" ? (seen(other) ? other : over) : ([accent, ...accents].find(seen) ?? over);
	return {
		ground: under,
		ink: over,
		mid: mixColors(under, over, 0.55),
		faint: mixColors(under, over, 0.2),
		accent: strong,
		tint: mixColors(under, strong, 0.24),
	};
};

/** The same inks as they'd be left behind, `left` of the way still there. */
const fadedInks = (inks: IInks, left: number): IInks => {
	const fade = (color: string) => mixColors(inks.ground, color, left);
	return {
		ground: inks.ground,
		ink: fade(inks.ink),
		mid: fade(inks.mid),
		faint: fade(inks.faint),
		accent: fade(inks.accent),
		tint: fade(inks.tint),
	};
};

/** What the pen does to every place on its way: a hand's tremor, steps, a winding and a swelling. */
const bendOf = (own: TReadouts, box: IRect, seed: number, thin: number) => {
	if (own.wobble === 0 && own.stepped === 0 && own.twist === 0 && own.bulge === 0) {
		return null;
	}
	const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
	const reach = Math.min(box.width, box.height) / 2;
	const random = seededRandom(seed * 17 + 3);
	const shakes = Array.from({ length: 5 }, (_, i) => ({
		often: ((i + 1) * 2.4) / reach,
		angle: random() * TAU,
		from: random() * TAU,
		way: random() * TAU,
		size: (own.wobble * reach * 0.075) / (i + 1),
	}));
	const step = own.stepped * reach * 0.12 + thin * 0.01;
	return ([x, y]: TVec): TVec => {
		let [px, py] = [x, y];
		for (const { often, angle, from, way, size } of own.wobble > 0 ? shakes : []) {
			const by = Math.sin((x * Math.cos(angle) + y * Math.sin(angle)) * often + from) * size;
			px += Math.cos(way) * by;
			py += Math.sin(way) * by;
		}
		if (own.twist !== 0 || own.bulge !== 0) {
			const [dx, dy] = [px - cx, py - cy];
			const far = Math.min(Math.hypot(dx, dy) / reach, 1);
			const by = own.twist * (1 - far) ** 2 * Math.PI;
			// What's by the rim stays there; what's inside is drawn out from the middle, or in to it.
			const grown = own.bulge === 0 ? 1 : Math.max(far, 1e-6) ** (-own.bulge * 0.45 * (1 - far));
			const [cos, sin] = [Math.cos(by) * grown, Math.sin(by) * grown];
			[px, py] = [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
		}
		if (own.stepped > 0) {
			[px, py] = [
				cx + Math.round((px - cx) / step) * step,
				cy + Math.round((py - cy) / step) * step,
			];
		}
		return [px, py];
	};
};

const frameOf = (
	pen: TPen,
	{ x, y, width, height }: IRect,
	style: TReadouts["frame"],
	inks: IInks,
	thin: number,
	unit: number,
) => {
	const [right, bottom] = [x + width, y + height];
	if (style === "line" || style === "both") {
		pen.line(
			[
				[x, y],
				[right, y],
				[right, bottom],
				[x, bottom],
			],
			{ color: inks.faint, width: thin, isClosed: true },
		);
	}
	if (style === "corners" || style === "both") {
		const long = unit * 1.5;
		for (const [cx, cy, dx, dy] of [
			[x, y, 1, 1],
			[right, y, -1, 1],
			[right, bottom, -1, -1],
			[x, bottom, 1, -1],
		]) {
			pen.line(
				[
					[cx + dx * long, cy],
					[cx, cy],
					[cx, cy + dy * long],
				],
				{ color: inks.ink, width: thin * 2 },
			);
		}
	}
	if (style === "crosses") {
		const long = unit * 0.6;
		for (const [cx, cy] of [
			[x, y],
			[right, y],
			[right, bottom],
			[x, bottom],
		]) {
			pen.line(
				[
					[cx - long, cy],
					[cx + long, cy],
				],
				{ color: inks.ink, width: thin * 1.4 },
			);
			pen.line(
				[
					[cx, cy - long],
					[cx, cy + long],
				],
				{ color: inks.ink, width: thin * 1.4 },
			);
		}
	}
	if (style === "ruler") {
		const pieces = Math.max(Math.round(width / (unit * 0.5) / 10), 1) * 10;
		for (let i = 0; i <= pieces; i++) {
			const at = x + (width * i) / pieces;
			const long = unit * (i % 10 === 0 ? 0.9 : i % 5 === 0 ? 0.6 : 0.32);
			for (const [edge, way] of [
				[y, 1],
				[bottom, -1],
			]) {
				pen.line(
					[
						[at, edge],
						[at, edge + way * long],
					],
					{ color: i % 10 === 0 ? inks.ink : inks.mid, width: thin },
				);
			}
		}
	}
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
		const outer: IRect = {
			x: whole.minX + (card.x - card.width / 2) * width + gap / 2,
			y: whole.minY + (card.y - card.height / 2) * height + gap / 2,
			width: card.width * width - gap,
			height: card.height * height - gap,
		};
		// The outermost cards stand as far from the picture's edge as from each other.
		if (own.dealsCards) {
			const [left, top] = [card.x - card.width / 2 < 0.001, card.y - card.height / 2 < 0.001];
			const [right, bottom] = [card.x + card.width / 2 > 0.999, card.y + card.height / 2 > 0.999];
			outer.x += left ? gap / 2 : 0;
			outer.y += top ? gap / 2 : 0;
			outer.width -= ((left ? 1 : 0) + (right ? 1 : 0)) * (gap / 2);
			outer.height -= ((top ? 1 : 0) + (bottom ? 1 : 0)) * (gap / 2);
		}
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
