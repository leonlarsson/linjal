import { type TPatternSettings } from "#/doc/patterns/patternSchema";
import {
	INKS_OFFERED,
	isDarkPaper,
	OverprintSchema,
	type TOverprint,
	type TOverprintInk,
} from "#/doc/print/overprint";
import { lightnessOf } from "#/lib/color";
import { seededRandom, TAU } from "#/lib/math";

import { INK_SETS, inkOf, newInk } from "./inks";
import {
	CALM,
	DRAWN,
	type IPlatePattern,
	PLATE_PATTERNS,
	platePatternIn,
	type TPlatePart,
} from "./platePatterns";

const boldestFirst = (colors: string[], isDark: boolean) =>
	[...colors].sort((one, other) => (lightnessOf(one) - lightnessOf(other)) * (isDark ? -1 : 1));

/** What a print is made of: never more than one that isn't quiet, and that one the last. */
const RECIPES: { parts: TPlatePart[]; share: number }[] = [
	{ parts: ["land", "plain", "lines"], share: 0.16 },
	{ parts: ["plain", "lines"], share: 0.1 },
	{ parts: ["plain", "marks"], share: 0.12 },
	{ parts: ["plain", "shapes"], share: 0.09 },
	{ parts: ["rings", "shapes"], share: 0.06 },
	{ parts: ["plain", "figure"], share: 0.12 },
	{ parts: ["land", "figure"], share: 0.09 },
	{ parts: ["land", "plain", "figure"], share: 0.07 },
	{ parts: ["plain", "bold"], share: 0.06 },
	{ parts: ["rings", "bold"], share: 0.04 },
];

const partOf = ({ pattern }: TOverprintInk): TPlatePart => platePatternIn(pattern)?.part ?? "bold";

/** What's thrown round some inks: with one that isn't calm among them, only what is. */
const partsRound = (held: TOverprintInk[], parts: TPlatePart[]): TPlatePart[] => {
	const heldParts = held.map(partOf);
	const isLoudHeld = heldParts.some((part) => !CALM.has(part));
	const left = isLoudHeld ? parts.filter((part) => CALM.has(part)) : [...parts];

	for (const part of heldParts.filter((one) => CALM.has(one))) {
		const same = left.indexOf(part);
		const at = same < 0 ? left.findIndex((one) => CALM.has(one)) : same;

		if (at >= 0) {
			left.splice(at, 1);
		}
	}

	return left.length > 0 ? left : ["plain"];
};

/**
 * A whole print at random: patterns that go together, in a set's inks on its paper.
 * What's held is left just as it is, and so is the paper then.
 * The rest is thrown round it.
 */
export const randomOverprint = (
	seed: number,
	{ before, heldIds = [] }: { before?: TOverprint; heldIds?: string[] } = {},
): TOverprint => {
	const random = seededRandom(seed * 2654435761 + 29);
	random();
	const pick = <T>(from: readonly T[]) => from[Math.floor(random() * from.length)];
	const between = (low: number, high: number) =>
		Math.round((low + random() * (high - low)) * 1000) / 1000;
	const held = before?.inks.filter(({ id }) => heldIds.includes(id)) ?? [];

	const isDark = held.length > 0 && before ? isDarkPaper(before.paper.color) : random() < 0.22;
	const fitting = INK_SETS.filter(({ paperColor }) => isDarkPaper(paperColor) === isDark);
	const ofPaper =
		held.length > 0 ? fitting.filter((one) => one.paperColor === before?.paper.color) : [];
	const set = pick(ofPaper.length > 0 ? ofPaper : fitting);
	const heldColors = new Set(held.map(({ color }) => color));
	const colors = set.inkColors.filter((color) => !heldColors.has(color));

	let left = random();
	const recipe = RECIPES.find(({ share }) => {
		left -= share;

		return left < 0;
	});

	const taken = new Set(held.map(({ pattern }) => pattern.kind));
	const patternFor = (part: TPlatePart) => {
		const of = PLATE_PATTERNS.filter((one) => one.part === part && !one.isOnlyPicked);
		const fresh = of.filter(({ settings }) => !taken.has(settings.kind));
		const picked = pick(fresh.length > 0 ? fresh : of);
		taken.add(picked.settings.kind);

		return picked;
	};

	const placeFor = ({ isLoose }: IPlatePattern, most: number) =>
		isLoose
			? { x: between(-0.15, 0.15), y: between(-0.17, 0.12), scale: between(0.45, most) }
			: { x: between(-0.004, 0.004), y: between(-0.003, 0.003) };

	const inks: TOverprintInk[] = [];

	if (!recipe && held.length === 0) {
		const echoed = pick(PLATE_PATTERNS.filter(({ hasEcho }) => hasEcho));
		const thrown = Math.floor(random() * 1e6);
		const from = random() * TAU;
		const far = echoed.isLoose ? between(0.1, 0.17) : between(0.02, 0.06);
		const scale = echoed.isLoose ? between(0.5, 0.7) : 1;

		for (const at of [0, 1, 2]) {
			const angle = from + (at * TAU) / 3;
			const ink = inkOf(echoed.id, colors[at], {
				x: Math.round(Math.cos(angle) * far * 1000) / 1000,
				y: Math.round(Math.sin(angle) * far * 750) / 1000,
				scale,
			});
			inks.push({ ...ink, pattern: { ...ink.pattern, seed: thrown } });
		}
	} else {
		const parts = partsRound(held, (recipe ?? RECIPES[0]).parts);
		const wanted = parts.slice(0, Math.max(INKS_OFFERED - held.length, 0));
		// What's drawn is in the ink that reads best, and what lies under it in those that read least.
		// So it's as clear on them as beside them.
		const [boldest, ...rest] = boldestFirst(colors, isDark);
		const isDrawn = (part: TPlatePart) => DRAWN.has(part);
		const calmHeld = held.filter((ink) => CALM.has(partOf(ink))).length;
		const under = [...wanted, ...held.map(partOf)].some(isDrawn)
			? rest.slice(-Math.max(2 - calmHeld, 1))
			: rest;
		const from = Math.floor(random() * under.length);

		for (const [at, part] of wanted.entries()) {
			const picked = patternFor(part);
			const color = isDrawn(part) ? boldest : under[(from + at) % under.length];
			const ink = inkOf(picked.id, color, placeFor(picked, wanted.length > 2 ? 0.65 : 0.9));
			inks.push({
				...ink,
				pattern: { ...ink.pattern, seed: Math.floor(random() * 1e6) },
			});
		}
	}

	const base = before ?? OverprintSchema.parse({});

	if (held.length === 0 || !before) {
		return { ...base, paper: { ...base.paper, color: set.paperColor }, inks };
	}

	const thrown = [...inks];
	const kept = before.inks.flatMap((ink) => {
		const next = heldIds.includes(ink.id) ? ink : thrown.shift();

		return next ? [next] : [];
	});

	return { ...before, inks: [...kept, ...thrown].slice(0, Math.max(INKS_OFFERED, held.length)) };
};

/** A new print made round one pattern: it's drawn over a large quiet shape or two in lighter inks. */
export const printAround = (pattern: TPatternSettings, seed: number, before?: TOverprint) => {
	const light = INK_SETS.filter(({ paperColor }) => !isDarkPaper(paperColor));
	const set = light[seed % light.length];
	const [dark] = boldestFirst(set.inkColors, false);
	const [first, second] = set.inkColors.filter((color) => color !== dark);

	return OverprintSchema.parse({
		...before,
		paper: { ...before?.paper, color: set.paperColor },
		inks: [
			inkOf("disc", first, { x: -0.1, y: -0.155, scale: 0.78 }),
			inkOf("disc", second, { x: 0.14, y: 0.095, scale: 0.5 }),
			newInk(pattern, dark),
		],
	});
};
