import { mixColors } from "#/lib/color";
import { clamp, seededRandom, TAU, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { throwOfId } from "../shared/shares";

import { codeOf, digitsOf, pick, plainOf, WORDS } from "./codes";
import {
	bandLoop,
	boxLoop,
	circleLoop,
	cutBoxLoop,
	type ILoop,
	placed,
	ringLoops,
	roundBoxLoop,
} from "./iconLoops";
import { iconOf } from "./icons";
import { hatchLoops, type IPen, tallToFit, write } from "./lettering";
import { lettersOf, type TLetteringFont } from "./letterLoops";
import { barcode, drawMark, marksOf, ruler } from "./marks";
import {
	dealtOf,
	FINEST_POSTER,
	type IRect,
	inkAcross,
	inksOn,
	inset,
	type TLevel,
	type TSheet,
} from "./sheet";
import type { TGrid } from "./sheetGrid";

export const plateLoop = (
	{ x, y, width, height }: IRect,
	{ cornerStyle, cornerSize }: TPattern["nuIndustrial"],
	cell: number,
	which: boolean[],
) => {
	const corner = cornerSize * cell;

	if (cornerStyle === "round" && corner > 0) {
		return roundBoxLoop(x, y, width, height, corner);
	}

	return cornerStyle === "cut"
		? cutBoxLoop(x, y, width, height, corner, which)
		: boxLoop(x, y, width, height);
};

export const groundsOf = (rect: IRect, groundAt: (x: number, y: number) => string) => {
	const steps = [0.01, 0.25, 0.5, 0.75, 0.99];

	return [
		...new Set(
			steps.flatMap((u) =>
				steps.map((v) => groundAt(rect.x + rect.width * u, rect.y + rect.height * v)),
			),
		),
	];
};

const drawCallouts = (pen: IPen, rect: IRect, box: TPattern["box"]) => {
	const { sheet, random, unit, ink, accent, level, flow } = pen;
	const thin = Math.max(unit * 0.09, 0.75);
	const reach = unit * 1.4;
	const { x, y, width, height } = rect;
	const [right, bottom] = [x + width, y + height];
	const corner = (at: TVec, across: number, down: number): TVec[] => [
		[at[0] + across * reach, at[1]],
		at,
		[at[0], at[1] + down * reach],
	];
	sheet.line(level, ink, thin, [
		corner([x, y], 1, 1),
		corner([right, y], -1, 1),
		corner([right, bottom], -1, -1),
		corner([x, bottom], 1, -1),
	]);
	const tall = unit * 0.6;
	const [name, code] = [pick(random, WORDS), codeOf(random)];
	const [left, top] = [Math.max(x, box.minX + unit), Math.max(y, box.minY + unit)];
	write(pen, `${name} ${code}`, left + unit * 0.7, top + unit * 0.7, { tall });
	const steps = 24;
	const low = Math.min(bottom, box.maxY - unit) - unit * 0.7;
	sheet.fill(
		level,
		ink,
		Array.from({ length: steps + 1 }, (_, i) => {
			const high = i % 6 === 0 ? unit * 0.7 : unit * 0.35;

			return boxLoop(x + width * 0.3 + (width * 0.4 * i) / steps, low - high, thin, high);
		}),
	);
	const reading = 0.25 + ((1 - Math.cos(TAU * flow)) / 2) * 0.5;
	const pointer = unit * 0.4;
	sheet.fill(4, accent, [
		boxLoop(
			x + width * (0.3 + 0.4 * reading) - pointer / 2,
			low - unit * 0.7 - pointer * 1.4,
			pointer,
			pointer,
		),
	]);
	const [u, v] = [0.62 + random() * 0.16, 0.24 + random() * 0.2];
	const from: TVec = [x + width * u, y + height * v];
	const isRight = box.maxX - right > x - box.minX;
	const end = isRight ? Math.min(right + unit * 5, box.maxX - unit * 5) : x - unit * 2;

	if (isRight && end > right) {
		const bend: TVec = [from[0] + (from[1] - (y + unit * 3)), y + unit * 3];
		sheet.line(4, accent, thin * 1.4, [[from, bend, [end, bend[1]]]]);
		sheet.fill(4, accent, [
			circleLoop(from, unit * 0.35),
			boxLoop(end, bend[1] - unit * 0.35, unit * 0.7, unit * 0.7),
		]);
		write(pen, codeOf(random), end + unit * 1.1, bend[1] - tall / 2, { tall });
	}
};

export const roomOfHero = (
	{ x, y, size }: TPattern["nuIndustrial"]["heroes"][number],
	box: TPattern["box"],
): IRect => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const side = Math.min(width, height) * size;

	return {
		x: box.minX + width * x - side / 2,
		y: box.minY + height * y - side / 2,
		width: side,
		height: side,
	};
};

export const drawHeroes = (
	options: TPattern,
	grid: TGrid,
	penOn: (random: () => number, ground: string, level: TLevel) => IPen,
	groundAt: (x: number, y: number) => string,
) => {
	const { box, nuIndustrial, seed } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const one = grid.rectOf({ column: 0, row: 0, wide: 1, tall: 1 });

	for (const hero of nuIndustrial.heroes) {
		const { subject, size } = hero;

		if (subject === "none") {
			continue;
		}

		// Its own throw goes by its id, so one taken away leaves the others as they were.
		const random = seededRandom(throwOfId(hero.id) ^ (seed * 6151 + hero.take * 7927 + 41));
		const half = (Math.min(width, height) * size) / 2;
		const [x, y] = [box.minX + width * hero.x, box.minY + height * hero.y];
		const grounds = groundsOf(roomOfHero(hero, box), groundAt);
		const { ink } = inkAcross(grounds, options.colors);
		const own = penOn(random, groundAt(x, y), 3);
		// Its accent is another colour than its ink, where there's one that reads on every ground.
		const others = options.colors.filter(
			(color) => color !== ink && inkAcross(grounds, [color]).worst > 1.7,
		);
		const pen = { ...own, ink, accent: own.accent === ink ? (others[0] ?? ink) : own.accent };
		const { sheet, level, accent, ground, flow, unit } = pen;
		const turn = (hero.turn / 360) * TAU;
		/** Loops drawn round 0, 0 at its size, put where it is. */
		const put = (color: string, loops: ILoop[], on: TLevel = level) =>
			sheet.fill(on, color, placed(loops, { x, y, scale: half, turn }));
		const spot = ([u, v]: TVec): TVec => [
			x + (u * Math.cos(turn) - v * Math.sin(turn)) * half,
			y + (u * Math.sin(turn) + v * Math.cos(turn)) * half,
		];
		let [across, down] = [half, half];

		switch (subject) {
			case "number": {
				const text = random() < 0.5 ? plainOf(() => digitsOf(random, 2)) : codeOf(random);
				const font = pick(random, ["grotesk", "poster", "poster"] as const);
				const { loops, width: long } = lettersOf(text, font);
				const tall = Math.min(1.7, (width * 0.92) / long / half);
				put(ink, placed(loops, { x: (-long * tall) / 2, y: tall / 2, scale: tall }));
				[across, down] = [(half * long * tall) / 2 + unit, (half * tall) / 2 + unit];
				break;
			}
			case "dial": {
				const rings = 7;

				for (let ring = 0; ring < rings; ring++) {
					const outer = 1 - ring * 0.125;
					const deep = pick(random, [0.02, 0.05, 0.08]);
					const parts = pick(random, [1, 2, 3, 4, 12, 36, 72]);
					const full = pick(random, [0.3, 0.55, 0.8, 0.95]);
					const pace = pick(random, [1, -1, 0, 2, -2]);
					const start = random() * TAU + flow * TAU * pace;
					const step = TAU / parts;
					put(
						random() < 0.25 ? accent : ink,
						Array.from({ length: parts }, (_, part) =>
							bandLoop(
								[0, 0],
								outer,
								outer - deep,
								start + part * step,
								start + (part + full) * step,
							),
						),
					);
				}

				put(ink, [circleLoop([0, 0], 0.07)]);
				break;
			}
			case "ribs": {
				const count = 13;
				const step = 1 / (count + 1);
				const cut = 0.35 + random() * 0.4;
				const slot = 0.06 + random() * 0.12;
				const isOpen = random() < 0.5;
				const runs = Array.from({ length: count }, (_, groove): TVec[][] => {
					const off = groove * step * 0.9;
					const a = 1 - off;
					const c = clamp(cut - off * 0.586, 0, a - slot);
					const side: TVec[] = [
						[slot, -a],
						[a - c, -a],
						[a, -a + c],
						...(isOpen
							? ([[a, 1]] as TVec[])
							: ([
									[a, a - c],
									[a - c, a],
									[slot, a],
								] as TVec[])),
					];

					return [1, -1].map((way) => side.map(([u, v]): TVec => spot([u * way, v])));
				}).flat();
				sheet.line(level, ink, half * step * 0.45, runs);
				put(accent, [
					cutBoxLoop(-slot * 0.5, -1, slot, 0.7, slot * 0.4),
					circleLoop([0, 0.02], slot * 0.8),
				]);
				break;
			}
			case "burst": {
				// Blades round a middle, each a step longer or shorter than the last.
				const count = pick(random, [36, 48, 72]);
				const waves = pick(random, [2, 3, 4, 6]);
				const step = TAU / count;
				const [inner, deep] = [0.24 + random() * 0.2, 0.25 + random() * 0.3];
				const isHot = pick(random, [6, 9, 12]);

				for (const isLit of [false, true]) {
					put(
						isLit ? accent : ink,
						Array.from({ length: count }, (_, i) => i)
							.filter((i) => (i % isHot === 0) === isLit)
							.map((i) => {
								const wave = Math.cos(TAU * ((i / count) * waves - flow));

								return bandLoop(
									[0, 0],
									1 - (deep * (1 - wave)) / 2,
									inner,
									step * i,
									step * (i + 0.5),
								);
							}),
					);
				}

				put(ink, ringLoops([0, 0], inner * 0.8, inner * 0.55));
				break;
			}
			default:
				put(ink, iconOf(Math.floor(random() * 1e6), flow, nuIndustrial.iconSet));
		}

		const rect = { x: x - across, y: y - down, width: across * 2, height: down * 2 };

		// Only where it's all on one ground: the cuts are drawn in it, and would show on another.
		if (hero.grooveDepth > 0 && grounds.length === 1) {
			const count = 26;
			const step = rect.height / count;

			for (let i = 0; i < count; i++) {
				const at = i + flow;
				// Each comes in from nothing and is gone again as it leaves, so none blinks.
				const deep = (at / count) * Math.min(count - at, 1) * hero.grooveDepth * 0.9;

				if (deep * step > 0.3) {
					sheet.line(4, ground, deep * step, [
						[
							[rect.x - 1, rect.y + at * step],
							[rect.x + rect.width + 1, rect.y + at * step],
						],
					]);
				}
			}
		}

		const around = inset(rect, -unit);

		if (hero.hasCallouts) {
			drawCallouts(pen, around, box);
		}

		const [left, top] = [
			Math.floor((around.x - box.minX) / one.width),
			Math.floor((around.y - box.minY) / one.height),
		];
		grid.take({
			column: left,
			row: top,
			wide: Math.ceil((around.x + around.width - box.minX) / one.width) - left,
			tall: Math.ceil((around.y + around.height - box.minY) / one.height) - top,
		});
	}
};

export const drawGrids = (
	{ nuIndustrial, box }: TPattern,
	grid: TGrid,
	sheet: TSheet,
	groundAt: (x: number, y: number) => string,
	colors: string[],
	level: TLevel,
) => {
	const { cell, columns, rows } = grid;
	// The marks along the edges are cut there: nothing here is behind a mask.
	const across = (x: number) => clamp(x, box.minX, box.maxX);
	const down = (y: number) => clamp(y, box.minY, box.maxY);

	for (const { style, step, size, strength } of nuIndustrial.grids) {
		if (style === "none" || strength === 0) {
			continue;
		}

		const reach = (cell * size * step) / 2;
		const thin = Math.max(cell * 0.012, 0.75);

		for (let row = 0; row <= rows; row += step) {
			for (let column = 0; column <= columns; column += step) {
				const {
					x,
					y,
					width: cellWidth,
					height: cellHeight,
				} = grid.rectOf({ column, row, wide: 1, tall: 1 });
				const ground = groundAt(
					clamp(x, box.minX + 1, box.maxX - 1),
					clamp(y, box.minY + 1, box.maxY - 1),
				);
				const color = mixColors(ground, inksOn(ground, colors).ink, strength);

				if (style === "squares") {
					const side = cell * size * 0.5;
					const [left, top] = [across(x - side / 2), down(y - side / 2)];
					sheet.fill(level, color, [
						boxLoop(left, top, across(x + side / 2) - left, down(y + side / 2) - top),
					]);
				} else if (style === "corners") {
					const { width, height } = grid.rectOf({
						column,
						row,
						wide: Math.min(step, columns - column),
						tall: Math.min(step, rows - row),
					});
					const [a, b] = [x + cell * 0.06, y + cell * 0.06];
					const [c, d] = [x + width - cell * 0.06, y + height - cell * 0.06];

					if (row < rows && column < columns) {
						sheet.line(level, color, thin, [
							[
								[a, b + reach],
								[a, b],
								[a + reach, b],
							],
							[
								[c - reach, d],
								[c, d],
								[c, d - reach],
							],
						]);
					}
				} else {
					const [wide, tall] =
						style === "lines"
							? // Each a hair past halfway to the next, so there's no gap between them.
								[(cellWidth * step) / 2 + thin, (cellHeight * step) / 2 + thin]
							: [reach, reach];
					sheet.line(level, color, thin, [
						[
							[across(x - wide), y],
							[across(x + wide), y],
						],
						[
							[x, down(y - tall)],
							[x, down(y + tall)],
						],
					]);
				}
			}
		}
	}
};

export const printSmall = (pen: IPen, rect: IRect) => {
	const { random, unit } = pen;
	const tall = unit * 0.45;
	const text = `${codeOf(random)}`;
	write(pen, text, rect.x, rect.y, { tall });
	const number = digitsOf(random, 2);
	const long = lettersOf(number, "mono").width * tall;

	if (rect.width > unit * 6) {
		write(pen, number, rect.x + rect.width - long, rect.y, { tall });
	}
};

const COMPOSITIONS = [
	"corner",
	"band",
	"crop",
	"split",
	"row",
	"block",
	"middle",
	"stripe",
] as const;

/** Where a poster's few things are: as asked for, or as its seed has it. */
export const compositionOf = ({ composition }: TPattern["nuIndustrial"], seed: number) =>
	composition === "auto" ? pick(seededRandom(seed * 6007 + 41), COMPOSITIONS) : composition;

/** A poster: flat fields and next to nothing on them. */
export const layPoster = (
	{ box, colors, nuIndustrial, seed, size }: TPattern,
	sheet: TSheet,
	flow: number,
	layPlate: (place: IRect, color: string, random: () => number, level?: TLevel) => void,
	groundAt: (x: number, y: number) => string,
) => {
	const random = seededRandom(seed * 8191 + 77);
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const short = Math.min(width, height);
	const isPortrait = height > width;
	const base = clamp(size, short * FINEST_POSTER, short * 0.35);
	const edge = Math.max(short * 0.065, base * 0.35);
	const [left, top] = [box.minX + edge, box.minY + edge];
	const [right, bottom] = [box.maxX - edge, box.maxY - edge];
	const composition = compositionOf(nuIndustrial, seed);
	const [ground, ...rest] = colors;
	const { ink: main } = inksOn(ground, colors);
	const field =
		dealtOf(rest, random(), (color) => inkAcross([ground, color], colors).worst > 1.6) ?? main;
	/** The field's colour is only spent where there's a field, else it's left for the touch. */
	let hasField = false;
	const lay = (place: IRect, own?: () => number) => {
		hasField = true;
		layPlate(place, field, own ?? (() => 1), own ? undefined : 0);
	};
	const hasIcons = nuIndustrial.iconShare > 0;
	const hasText = nuIndustrial.letteringShare > 0;
	const penAt = (x: number, y: number, own = random): IPen => {
		const on = groundAt(x, y);
		const { ink, accents } = inksOn(on, colors);

		return {
			sheet,
			random: own,
			unit: base / 8,
			level: 2,
			ground: on,
			ink,
			accent: accents[0],
			flow,
			nuIndustrial,
		};
	};
	const word = pick(random, WORDS);
	const number = codeOf(random);
	const [small, middling] = [base * 0.11, base * 0.42];
	const iconSeed = () => Math.floor(random() * 1e6);
	const icon = (x: number, y: number, side: number, seedOf = iconSeed(), color?: string) => {
		if (hasIcons) {
			const pen = penAt(clamp(x, box.minX, box.maxX), clamp(y, box.minY, box.maxY));
			sheet.fill(
				2,
				color ?? pen.ink,
				placed(iconOf(seedOf, flow, nuIndustrial.iconSet), {
					x: x + side / 2,
					y: y + side / 2,
					scale: side / 2,
				}),
			);
		}
	};
	const lines = (texts: string[], x: number, y: number, isFromRight = false) => {
		texts.forEach((text, i) => {
			if (hasText) {
				const long = lettersOf(text, "mono", 0.08).width * small;
				write(
					penAt(x + (isFromRight ? -1 : 1), y),
					text,
					isFromRight ? x - long : x,
					y + i * small * 1.9,
					{
						tall: small,
						spacing: 0.08,
					},
				);
			}
		});
	};
	const heading = (text: string, x: number, y: number, tall: number, font: TLetteringFont) =>
		hasText ? write(penAt(x + 1, y + 1), text, x, y, { tall, font }) : 0;
	const lineOf = () => `${pick(random, WORDS)} ${codeOf(random)}`;
	const wide = (tall: number, text: string, font: TLetteringFont) =>
		lettersOf(text, font).width * tall;

	/** Which end of the right margin is left for what else there is. */
	let isLowRight = true;

	switch (composition) {
		case "corner": {
			const isLow = random() < 0.7;
			isLowRight = isLow;
			const tall = middling;
			const y = isLow ? bottom - tall - small * 4.6 : top + base * 1.15;
			icon(left, y - base * 1.15, base * 0.9);
			heading(word, left, y, tall, "grotesk");
			lines([lineOf(), lineOf()], left, y + tall + small * 1.7);
			lines([number], right, isLow ? top : bottom - small, true);
			break;
		}
		case "band": {
			const isSide = !isPortrait && random() < 0.3;
			const deep = short * (0.16 + random() * 0.2);
			const place = isSide
				? { x: box.minX, y: box.minY, width: deep, height }
				: { x: box.minX, y: box.maxY - deep, width, height: deep };
			lay(place);
			const inner = inset(place, edge * 0.55);
			const text = random() < 0.6 ? word : number;

			if (isSide) {
				if (hasText) {
					const tall = tallToFit(text, "poster", inner.height, inner.width);
					write(
						penAt(inner.x, inner.y),
						text,
						inner.x,
						inner.y + inner.height - wide(tall, text, "poster"),
						{
							font: "poster",
							tall,
							isUpright: true,
						},
					);
				}

				icon(right - base * 0.7, top, base * 0.7);
			} else {
				const tall = tallToFit(text, "poster", inner.width * 0.7, inner.height);
				const long = heading(text, inner.x, inner.y, tall, "poster");
				lines([lineOf(), number], inner.x + long + base * 0.25, inner.y + small * 0.2);
				icon(right - base * 0.7, top, base * 0.7);
			}

			break;
		}
		case "crop": {
			const isIcon = hasIcons && (!hasText || random() < 0.55);
			const side = short * (1.15 + random() * 0.55);

			if (isIcon) {
				icon(box.maxX - side * 0.72, box.minY + height / 2 - side * (0.38 + random() * 0.24), side);
			} else {
				const text = plainOf(() => digitsOf(random, 2));
				const long = wide(side * 0.92, text, "poster");
				heading(text, box.maxX - long * 0.86, box.maxY - side * 0.8, side * 0.92, "poster");
			}

			lines([lineOf(), number], left, top);
			break;
		}
		case "split": {
			const share = pick(random, [1 / 3, 0.382, 0.5, 0.618]);
			const place = isPortrait
				? { x: box.minX, y: box.minY + height * (1 - share), width, height: height * share }
				: { x: box.minX + width * (1 - share), y: box.minY, width: width * share, height };
			lay(place);
			const side = Math.min(place.width, place.height) * 0.42;
			icon(place.x + (place.width - side) / 2, place.y + (place.height - side) / 2, side);
			const y = isPortrait ? top : bottom - middling - small * 2.7;
			heading(word, left, y, middling, "grotesk");
			lines([number], left, y + middling + small * 1.7);
			break;
		}
		case "row": {
			const count = 3 + Math.floor(random() * 4);
			const side = base * 0.55;

			for (let i = 0; i < count; i++) {
				icon(left + i * side * 1.5, bottom - side, side);
			}

			heading(word, left, top, middling, "grotesk");
			lines([lineOf(), number], left, top + middling + small * 1.7);
			break;
		}
		case "block": {
			const [across, down] = [width / 6, height / 6];
			const place = {
				x: box.minX + across * (1 + Math.floor(random() * 2.99)),
				y: box.minY + down * (1 + Math.floor(random() * 2)),
				width: across * (isPortrait ? 3 : 2),
				height: down * (isPortrait ? 2 : 3),
			};
			place.x = Math.min(place.x, box.maxX - place.width - across * 0.5);
			lay(place, random);
			const inner = inset(place, base * 0.22);
			const tall = tallToFit(word, "grotesk", inner.width, middling);
			heading(word, inner.x, inner.y, tall, "grotesk");
			lines([number], inner.x, inner.y + inner.height - small);
			const side = Math.min(inner.width, inner.height) * 0.42;
			icon(inner.x + inner.width - side, inner.y + inner.height - side, side);
			lines([lineOf()], place.x, place.y + place.height + small * 1.6);
			break;
		}
		case "middle": {
			const side = short * (0.16 + random() * 0.16);
			const [x, y] = [box.minX + width / 2, box.minY + height / 2];
			icon(x - side / 2, y - side / 2, side);
			const text = `${word} ${number}`;
			const long = lettersOf(text, "mono", 0.08).width * small;
			lines([text], x - long / 2, hasIcons ? bottom - small : y - small / 2);
			break;
		}
		default: {
			const deep = base * (0.12 + random() * 0.3);
			const y = box.minY + height * pick(random, [0.382, 0.618, 2 / 3]);
			const isHatched = random() < 0.5;

			if (isHatched) {
				hasField = true;
				sheet.fill(
					2,
					field === ground ? main : field,
					hatchLoops({ x: box.minX, y, width, height: deep }, deep * 1.2, 0.5, flow, base),
				);
			} else {
				lay({ x: box.minX, y, width, height: deep });
			}

			const side = base * 0.75;
			icon(left, y - side - base * 0.2, side);
			lines([`${word} ${number}`, lineOf()], left, y + deep + small * 1.7);
			break;
		}
	}

	// The one touch of another colour, and what else there's to be: little by little, at the edges.
	const { accents } = inksOn(ground, colors);
	const touch = accents.find((color) => !hasField || color !== field) ?? main;
	// The touch is always there, and goes up the margin and back with Flow.
	const away = ((1 - Math.cos(TAU * flow)) / 2) * height * 0.36;
	const extras: ((x: number, y: number) => void)[] = [
		(x, y) => {
			const side = base * 0.16;
			sheet.fill(2, touch, [boxLoop(x - side, y - side + (isLowRight ? -away : away), side, side)]);
		},
		(x, y) =>
			sheet.fill(
				2,
				penAt(x - 1, y - 1).ink,
				hatchLoops(
					{ x: x - base * 0.9, y: y - base * 0.16, width: base * 0.6, height: base * 0.16 },
					base * 0.07,
					0.5,
					flow,
					base * 0.5,
				),
			),
		(x, y) =>
			barcode(penAt(x - 1, y - 1), {
				x: x - base * 2.6,
				y: y - base * 0.4,
				width: base * 1.5,
				height: base * 0.4,
			}),
		(x, y) =>
			ruler(penAt(x - 1, y - 1), {
				x: x - base * 6,
				y: y - base * 0.35,
				width: base * 3,
				height: base * 0.35,
			}),
	];
	const count = 1 + Math.round(nuIndustrial.fullness * 1.4 * (extras.length - 1));
	const isLeft = composition === "crop";
	// The longest is left out where it would run into something else down there.
	const isTight = ["crop", "middle", "split"].includes(composition);
	const drawn = extras.slice(0, isTight ? Math.min(count, 3) : count);
	const from = isLeft ? left + base * [0.16, 0.9, 2.6][drawn.length - 1] : right;

	for (const extra of drawn) {
		extra(from, isLowRight ? bottom : top + base * 0.4);
	}
};

export const layTapes = (
	options: TPattern,
	{ columns, rows, rectOf, cell }: TGrid,
	penOn: (random: () => number, ground: string, level: TLevel) => IPen,
	lay: (place: IRect, color: string, random: () => number, level?: TLevel) => void,
	thrown: () => number,
) => {
	const { box, colors, nuIndustrial, stray } = options;
	const [ground, ...rest] = colors;
	const { width, height } = rectOf({ column: 0, row: 0, wide: 1, tall: 1 });
	const LONGEST = 6;
	const marks = marksOf(options);

	for (let row = 0; row < rows; ) {
		const throwOf = Math.floor(thrown() * 1e9);
		const random = seededRandom(throwOf);
		const tall = Math.min(random() < stray ? pick(random, [2, 2, 3]) : 1, rows - row);
		// Once round is as long as the box and the longest print, so none is seen twice.
		const round = columns + LONGEST;
		const way = row % 2 === 0 ? 1 : -1;
		const isPlain = random() >= nuIndustrial.accentShare * 1.4 || rest.length === 0;
		const tape = isPlain ? ground : rest[Math.floor(random() * rest.length)];
		// On whole px, so no hairline of the ground shows between one tape and the next.
		const [top, bottom] = [Math.round(row * height), Math.round((row + tall) * height)];
		const [y, deep] = [box.minY + top, bottom - top];

		if (tape !== ground) {
			lay({ x: box.minX, y, width: width * columns, height: deep }, tape, () => 1, 0);
		}

		for (let at = 0; at < round; ) {
			const own = seededRandom(throwOf + at * 131 + 7);
			const wide = Math.min(pick(own, tall > 1 ? [2, 3, 4, 6] : [1, 1, 2, 3, 4]), round - at);
			const [isPlate, dealt, isThere] = [own(), own(), own()];
			const pen = penOn(own, tape, 2);
			const moved = (((at + pen.flow * way * round) % round) + round) % round;
			const start = moved > columns ? moved - round : moved;
			const place = {
				x: box.minX + start * width,
				y,
				width: wide * width,
				height: deep,
			};
			at += wide;
			const others = colors.filter((color) => color !== tape);
			const isOnPlate = isPlate < nuIndustrial.accentShare && others.length > 0;
			const on = isOnPlate ? others[Math.floor(dealt * others.length)] : tape;

			if (isOnPlate) {
				lay(place, on, own);
			}

			if (isThere < 0.35 + nuIndustrial.fullness * 0.65) {
				drawMark(isOnPlate ? penOn(own, on, 2) : pen, inset(place, cell / 8), marks);
			}
		}

		row += tall;
	}
};
