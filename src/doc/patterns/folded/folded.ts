import { makeGroup } from "#/doc/makers";
import type { TShape } from "#/doc/schema/shape";
import { lightnessOf, mixColors, withAlpha } from "#/lib/color";
import { clamp, degToRad, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { middleOf } from "../shared/outlines";
import { backdropOf } from "../shared/outlinesShape";
import type { IPatternMade } from "../shared/patternMade";
import { makePen, type TPen } from "../shared/pen";
import { markColorsOf } from "../shared/shares";

import { fillingsIn, screensIn } from "./foldedDeals";
import type { TFilling } from "./foldedSchema";
import { planOf } from "./plan";

/** More lines than this in all, and every panel gets fewer, so no slider can fill the memory. */
const MOST_LINES = 5200;

/** What's painted over instead of mixed with what's under it. */
const PAPER = "Paper";

/** A panel as it stands in the picture. */
interface IPanel {
	/** A place on it: across from 0 to 1, and up from 0 to 1. */
	at: (across: number, up: number) => TVec;
	/** How near it is, for what's drawn over what. */
	near: number;
	filling: TFilling | null;
	/** How long and how tall it is laid flat, in px. */
	flat: TVec;
	index: number;
	/** What tells it from every other panel, wherever it goes. */
	key: number;
	/** Which it is of all of them, counted from 1. */
	number: number;
}

/** What each panel is filled with, shared out by how often each is wanted. */
const dealFillings = (fillings: TFilling[], many: number, seed: number) => {
	const random = seededRandom(seed);
	const sum = fillings.reduce((all, { share }) => all + share, 0);

	return Array.from({ length: many }, () => {
		let left = random() * sum;

		if (sum === 0) {
			return null;
		}

		return (
			fillings.find(({ share }) => {
				left -= share;

				return left <= 0 && share > 0;
			}) ?? null
		);
	});
};

/** The lines a panel is filled with, each between places on it. */
const linesOf = ({ filling, flat: [long, tall] }: IPanel, apart: number): TVec[][] => {
	if (!filling || filling.kind === "none") {
		return [];
	}

	const gap = apart / filling.closeness;
	const across = Math.max(Math.round(long / gap), 1);
	const up = Math.max(Math.round(tall / gap), 1);
	const inside = (many: number) => Array.from({ length: many - 1 }, (_, i) => (i + 1) / many);
	const uprights = () =>
		inside(across).map((share): TVec[] => [
			[share, 0],
			[share, 1],
		]);
	const levels = () =>
		inside(up).map((share): TVec[] => [
			[0, share],
			[1, share],
		]);

	switch (filling.kind) {
		case "uprights":
			return uprights();
		case "levels":
			return levels();
		case "grid":
			return [...uprights(), ...levels()];
		case "diagonals": {
			const slant = long / tall;
			const many = Math.max(Math.round((long + tall) / (gap * 1.3)), 2);

			return inside(many).map((share): TVec[] => {
				const start = share * (1 + slant) - 1;
				const [low, high] = [Math.max(-start, 0), Math.min(slant - start, 1)];

				return [
					[(start + low) / slant, low],
					[(start + high) / slant, high],
				];
			});
		}
		case "fan": {
			const many = Math.max(Math.round((long + tall) / (gap * 1.5)), 2);

			return inside(many).map((share): TVec[] => {
				const far = share * (long + tall);

				return [[0, 0], far < tall ? [1, far / tall] : [1 - (far - tall) / long, 1]];
			});
		}
		case "arches": {
			const wide = long / 2;
			const many = Math.max(Math.round(wide / gap), 1);

			return Array.from({ length: many }, (_, i): TVec[] => {
				const reach = (i + 0.5) / many;
				const shoulder = Math.max(1 - wide / tall, 0);
				const rise = Math.min(wide / tall, 1);

				return [
					[0.5 - reach / 2, 0],
					...Array.from({ length: 17 }, (_, k): TVec => {
						const angle = Math.PI * (1 - k / 16);

						return [0.5 + (Math.cos(angle) * reach) / 2, shoulder + Math.sin(angle) * reach * rise];
					}),
					[0.5 + reach / 2, 0],
				];
			});
		}
		default:
			return [];
	}
};

/** One end of a line that much nearer the next place on it, or further out below 0. */
const movedTowards = ([x, y]: TVec, [nextX, nextY]: TVec, by: number): TVec => {
	const far = Math.hypot(nextX - x, nextY - y);
	const share = far > 0 ? Math.min(by / far, 0.45) : 0;

	return [lerp(x, nextX, share), lerp(y, nextY, share)];
};

/** Draws lines on panels as a pen that's worn and a hand that shakes would. */
const drawnBy = (
	pen: TPen,
	{ taper, wear, shake, overrun }: Pick<TPattern["folded"], "taper" | "wear" | "shake" | "overrun">,
	short: number,
) => {
	const step = short * 0.035;
	const by = shake * short * 0.0042;
	const past = overrun * short * 0.045;
	const isPlain = by === 0 && wear === 0 && taper === 0;

	/** The places are on the panel, so a line is in as many pieces however it's folded. */
	return (
		{ at, flat }: IPanel,
		places: TVec[],
		aside: TVec,
		random: () => number,
		{ color, width, isEdge = false }: { color: string; width: number; isEdge?: boolean },
	) => {
		const [sort, start, gone, from] = [random(), random() * TAU, random(), random()];
		// A line's round ends stay inside its panel; an edge's meet at the corners.
		const inset = isEdge ? 0 : width / 2;
		const withEnds = (spots: TVec[]) => {
			const [first, second] = spots;
			const [before, last] = spots.slice(-2);

			return [
				movedTowards(first, second, inset - past * sort),
				...spots.slice(1, -1),
				movedTowards(last, before, inset - past * gone),
			];
		};
		const spotOf = ([across, up]: TVec): TVec => {
			const [x, y] = at(across, up);

			return [x + aside[0], y + aside[1]];
		};

		if (isPlain) {
			pen.line(withEnds(places.map(spotOf)), { color, width, isRound: true });

			return;
		}

		const fine = places.flatMap((place, i): TVec[] => {
			const next = places[i + 1];

			if (!next) {
				return [place];
			}

			const long = Math.hypot((next[0] - place[0]) * flat[0], (next[1] - place[1]) * flat[1]);
			const pieces = clamp(Math.ceil(long / step), 1, 60);

			return Array.from(
				{ length: pieces },
				(_, j): TVec => [lerp(place[0], next[0], j / pieces), lerp(place[1], next[1], j / pieces)],
			);
		});
		const last = Math.max(fine.length - 1, 1);
		// It thins out towards one end, and here and there the pen runs dry.
		const isBack = sort < 0.5;
		const isDry = gone < wear * 0.8;
		const middle = from * last;
		pen.line(
			withEnds(
				fine.map((place, i): TVec => {
					const [x, y] = spotOf(place);

					return [
						x + Math.sin(start + i * 1.7 + sort * 5) * by,
						y + Math.cos(start * 1.3 + i * 1.3) * by,
					];
				}),
			),
			{
				color,
				width,
				isRound: true,
				widthShares: fine.map((_, i) => {
					const along = i / last;
					const thins = 1 - taper * (isEdge ? 0.6 : 0.94) * (isBack ? along : 1 - along);
					const dries = isDry
						? clamp(Math.abs(i - middle) / (last * 0.4 + 0.01), isEdge ? 0.4 : 0.12, 1)
						: 1;

					return thins * (1 - wear * 0.45 * sort) * dries;
				}),
			},
		);
	};
};

const EDGES: TVec[] = [
	[0, 0],
	[1, 0],
	[1, 1],
	[0, 1],
	[0, 0],
];

/** Strips of see-through panels, folded and stood on end. */
export const folded = (options: TPattern): IPatternMade => {
	const { box, colors, seed, size, flowShift, fieldShift, fieldShiftReach, folded: own } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const short = Math.min(width, height);
	const group = makeGroup("Folded");
	const marks = markColorsOf(colors);
	const isPaper = lightnessOf(colors[0]) > 0.62;
	// What leaves the paper as it is once it's mixed with it.
	const nothing = isPaper ? "#ffffff" : "#000000";
	const ground = mixColors(colors[0], marks[0], own.washed * 0.12);
	const inks = marks.map((color) => mixColors(color, ground, own.washed * 0.5));
	const fillings = fillingsIn(options);
	const screens = screensIn(options);
	const drift = (fieldShift - Math.round(fieldShift)) * TAU;
	const sways = Math.sin(drift) * fieldShiftReach * 80;
	const above = clamp(own.above + (Math.cos(drift) - 1) * fieldShiftReach * 0.25, 0, 1);
	const [rise, stands] = [Math.sin(above * 1.35), Math.cos(above * 1.1)];

	const panelsOf = (fold: number): IPanel[] => {
		const panels = screens.flatMap((screen, k) => {
			const [cx, cy] = [box.minX + screen.x * width, box.minY + screen.y * height];
			const plan = planOf(
				{ ...screen, turn: screen.turn + sways },
				{
					seed: seed * 101 + k * 37 + 3,
					folded: Math.max(own.folded + fold, 0),
					time: flowShift - Math.round(flowShift),
					openReach: own.openReach,
				},
			);
			const dealt = dealFillings(fillings, plan.length, seed * 53 + k * 19 + 1);
			const tall = screen.height * short * stands;

			return plan.map(({ from, to, lift, length }, index): IPanel => {
				const at = (across: number, up: number): TVec => {
					const [x, z] = [lerp(from[0], to[0], across), lerp(from[1], to[1], across)];
					const near = 1 / Math.max(1 - own.perspective * z * 0.7, 0.25);

					return [
						cx + x * short * near,
						cy + z * short * rise * near - (up - 0.5) * tall * near - lift * short * near,
					];
				};

				return {
					at,
					near: (screen.y * height) / short + (from[1] + to[1]) / 2,
					filling: dealt[index],
					flat: [length * short, screen.height * short],
					index,
					key: k * 200 + index,
					number: 0,
				};
			});
		});

		panels.forEach((panel, i) => {
			panel.number = i + 1;
		});

		// From the far ones to the near ones, where one hides another: see-through, any order looks the same.
		return own.solidity > 0 ? panels.sort((a, b) => a.near - b.near) : panels;
	};

	const wanted = panelsOf(0).reduce((sum, panel) => {
		const [long, tall] = panel.flat;

		return sum + ((long + tall * 0.7) / size) * (panel.filling?.closeness ?? 0);
	}, 0);
	const copies = 1 + own.echoCount;
	const apart = size * Math.max((wanted * copies) / MOST_LINES, 1);
	const newPen = () => {
		const made = makePen({
			groupId: group.id,
			origin: middleOf(box),
			glow: { strength: 0, radius: 0 },
		});
		made.through({ x: box.minX, y: box.minY, width, height });

		return made;
	};
	const shared = newPen();
	// A solid panel is shapes of its own, numbered, so it's still itself when it goes behind another.
	const solid: { number: number; pen: TPen }[] = [];
	// Each ink is printed a little aside, all in ways of their own.
	const places = seededRandom(seed * 17 + 2);
	const asides = inks.map((): TVec => {
		const angle = places() * TAU;

		return [Math.cos(angle), Math.sin(angle)].map(
			(one) => one * own.misprint * short * 0.02,
		) as TVec;
	});
	const thin = short * 0.0032;
	const moved = (spots: TVec[], ink: number, by: TVec) =>
		spots.map(([x, y]): TVec => [x + asides[ink][0] + by[0], y + asides[ink][1] + by[1]]);

	for (let echo = own.echoCount; echo >= 0; echo--) {
		const fades = echo === 0 ? 1 : own.echoStrength * (1 - (echo - 1) / own.echoCount) ** 1.2;
		const angle = degToRad(own.echoAngle);
		const by: TVec = [
			Math.cos(angle) * echo * own.echoShift * short * 0.5,
			Math.sin(angle) * echo * own.echoShift * short * 0.5,
		];
		const inkOf = (ink: number, strength = 1) =>
			fades * strength === 1 ? inks[ink] : mixColors(nothing, inks[ink], fades * strength);

		for (const panel of panelsOf(echo * own.echoFold * 0.25)) {
			const { at, filling, key } = panel;
			const isSolid = own.solidity > 0 && echo === 0;
			const pen = isSolid ? newPen() : shared;
			const draw = drawnBy(pen, own, short);
			const random = seededRandom(seed * 311 + key * 13 + 7);
			const asideOf = (ink: number): TVec => [asides[ink][0] + by[0], asides[ink][1] + by[1]];
			const outline = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
			const ink = Math.max((filling?.colorNumber ?? 2) - 2, 0) % inks.length;

			if (isSolid) {
				solid.push({ number: panel.number, pen });
				pen.area([moved(outline, 0, by)], withAlpha(ground, own.solidity), PAPER);
			}

			if (own.tint > 0 && filling && filling.kind !== "none") {
				pen.area([moved(outline, ink, by)], withAlpha(inkOf(ink), own.tint * 0.8), "Tint");
			}

			const lines = linesOf(panel, apart);
			const wide = Math.min(apart / (filling?.closeness ?? 1), thin * 5) * 0.42 * own.fillWidth;

			for (const line of lines) {
				draw(panel, line, asideOf(ink), random, {
					color: inkOf(ink),
					width: wide * (filling?.thickness ?? 1),
				});
			}

			if (filling?.kind === "dots") {
				const gap = apart / filling.closeness;
				const [across, up] = panel.flat.map((one) => clamp(Math.round(one / gap), 1, 60));
				pen.dots(
					Array.from({ length: across * up }, (_, i) => ({
						at: moved(
							[at(((i % across) + 0.5) / across, (Math.floor(i / across) + 0.5) / up)],
							ink,
							by,
						)[0],
						share: 1,
					})),
					{ color: inkOf(ink), most: gap * 0.42 * filling.thickness * own.fillWidth },
				);
			}

			if (own.middleStrength > 0) {
				for (let i = 0; i < own.middleCount; i++) {
					const up = (i + 1) / (own.middleCount + 1);
					const color = (panel.index + i + 1) % inks.length;
					draw(
						panel,
						[
							[0, up],
							[1, up],
						],
						asideOf(color),
						random,
						{
							color: inkOf(color, own.middleStrength),
							width: thin * 1.2,
						},
					);
				}
			}

			if (own.edgeWidth > 0) {
				draw(panel, EDGES, asideOf(0), random, {
					color: inkOf(0),
					width: thin * own.edgeWidth,
					isEdge: true,
				});
			}
		}
	}

	// Black on paper comes out the same however it's mixed, and is drawn quicker as it is.
	const isBlack = inks.every((ink) => ink === (isPaper ? "#000000" : "#ffffff"));
	const blend: TShape["blend"] = isBlack ? "normal" : isPaper ? "multiply" : "screen";

	return {
		shapes: [
			backdropOf({ box, colors: [ground, ...colors.slice(1)] }, group.id),
			...[
				...shared.shapes(),
				...solid.flatMap(({ number, pen }) =>
					pen.shapes().map((shape, i, all) => {
						// Its lines in one color after its lines in another are told apart by a letter.
						const nth = all.slice(0, i).filter(({ name }) => name === shape.name).length;
						const letter = nth === 0 ? "" : ` ${"abcdefghijklmnopqrstuvwxyz"[nth % 26]}`;

						return { ...shape, name: `${shape.name} ${number}${letter}` };
					}),
				),
			].map((shape) => (shape.name.startsWith(PAPER) ? shape : { ...shape, blend })),
		],
		groups: [group],
	};
};
