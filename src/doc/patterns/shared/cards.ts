import type { z } from "zod";

import { type ReadoutCardSchema, type ReadoutsSchema } from "#/doc/patterns/readouts/readoutSchema";
import { contrastOf, mixColors } from "#/lib/color";
import type { IBounds } from "#/lib/math";
import { clamp, seededRandom, TAU, type TVec } from "#/lib/math";

import type { IInks } from "../readouts/instruments";

import type { IRect, TPen } from "./pen";

type TReadoutCard = z.output<typeof ReadoutCardSchema>;
type TReadouts = z.output<typeof ReadoutsSchema>;

/** What patterns made of cards share: where the cards lie, their inks, their frames, and what bends what's drawn on them. */

/** Ways a long side is cut in two, so a board has large cards beside small ones. */
const CUTS = [0.382, 0.5, 0.618, 0.34, 0.66];

export const rounded = (value: number) => Math.round(value * 10000) / 10000;

/** Where the cards of a layout are, as shares of the picture. */
export const placesOf = (variant: string, count: number, aspect: number, seed: number): IRect[] => {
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

/** How far an ink stands out from its paper for small type to be read. */
const LEAST_CONTRAST = 4;

export const inksOf = (
	colors: string[],
	{ ground, colorShift }: Pick<TReadoutCard, "ground" | "colorShift">,
): IInks => {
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
export const fadedInks = (inks: IInks, left: number): IInks => {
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
/** What bends a drawing on its way to the paper. */
type TBends = Pick<TReadouts, "wobble" | "stepped" | "twist" | "bulge"> & {
	/** How far strips of it have slid aside, and how many there are. */
	sliced?: number;
	sliceCount?: number;
};

export const bendOf = (own: TBends, box: IRect, seed: number, thin: number) => {
	const { sliced = 0, sliceCount = 9 } = own;

	if ([own.wobble, own.stepped, own.twist, own.bulge, sliced].every((one) => one === 0)) {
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
	const slices = Array.from({ length: sliceCount }, () => random() * 2 - 1);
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

		if (sliced !== 0) {
			const strip = Math.floor(((py - cy) / reach / 2 + 0.5) * sliceCount);
			px += slices[clamp(strip, 0, sliceCount - 1)] * sliced * reach;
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

/** Where a card is drawn, with a gap to the next; dealt ones stand as far from the picture's edge. */
export const cardRectOf = (
	whole: IBounds,
	card: { x: number; y: number; width: number; height: number },
	gap: number,
	isDealt: boolean,
): IRect => {
	const [width, height] = [whole.maxX - whole.minX, whole.maxY - whole.minY];
	const outer: IRect = {
		x: whole.minX + (card.x - card.width / 2) * width + gap / 2,
		y: whole.minY + (card.y - card.height / 2) * height + gap / 2,
		width: card.width * width - gap,
		height: card.height * height - gap,
	};

	if (isDealt) {
		const [left, top] = [card.x - card.width / 2 < 0.001, card.y - card.height / 2 < 0.001];
		const [right, bottom] = [card.x + card.width / 2 > 0.999, card.y + card.height / 2 > 0.999];
		outer.x += left ? gap / 2 : 0;
		outer.y += top ? gap / 2 : 0;
		outer.width -= ((left ? 1 : 0) + (right ? 1 : 0)) * (gap / 2);
		outer.height -= ((top ? 1 : 0) + (bottom ? 1 : 0)) * (gap / 2);
	}

	return outer;
};

/**
 * Cards that were dealt, as ones of someone's own that are drawn in the very same places: dealt
 * ones stand a whole gap from the picture's edge, and others half of one.
 */
export const heldCards = <T extends { x: number; y: number; width: number; height: number }>(
	cards: T[],
	{ width, height }: { width: number; height: number },
	gapShare: number,
): T[] => {
	const whole = { minX: 0, minY: 0, maxX: width, maxY: height };
	const gap = gapShare * Math.min(width, height);

	return cards.map((card) => {
		const drawn = cardRectOf(whole, card, gap, true);

		return {
			...card,
			x: rounded((drawn.x + drawn.width / 2) / width),
			y: rounded((drawn.y + drawn.height / 2) / height),
			width: rounded((drawn.width + gap) / width),
			height: rounded((drawn.height + gap) / height),
		};
	});
};

export const frameOf = (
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
