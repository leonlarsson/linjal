import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { clamp, hundredths, mod, type TVec, thousandths } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { throwsOf } from "../shared/throws";

import {
	FLUX_PARTS,
	FLUX_STYLES,
	FluxPartSchema,
	FluxSchema,
	type TFluxPart,
	type TFluxPartKind,
	type TFluxStyle,
	USUAL_LINES,
} from "./fluxSchema";
import { extraOf, FLUX_SCENES, type IDeal, type TWantedPart } from "./fluxStyles";

type TDealtBy = Pick<TPattern, "seed" | "variant" | "flux">;

const PLACES: TVec[] = [
	[0.5, 0.5],
	[0.5, 0.5],
	[0.32, 0.45],
	[0.68, 0.55],
	[0.24, 0.68],
	[0.78, 0.3],
];

/** Where it can be when it's seen from so near that it's never all in the picture. */
const PLACES_NEAR: TVec[] = [
	[0.5, 0.95],
	[0.05, 0.4],
	[0.96, 0.6],
	[0.5, 0.5],
	[0.2, 0.9],
	[0.85, 0.05],
];

const INKS: [number, number, number][] = [
	[2, 3, 4],
	[2, 3, 4],
	[2, 4, 3],
	[3, 2, 4],
	[4, 3, 2],
];

const whole = (value: number) => Math.round(value) + 0;

/** A part with nothing left out, in numbers as somebody would type them. */
const inFull = (part: TWantedPart, id: string): TFluxPart => {
	const full = FluxPartSchema.parse({
		...part,
		id,
		size: clamp(part.size ?? 0.8, 0.02, 4),
		spread: clamp(part.spread ?? 60, 1, 360),
		hollow: clamp(part.hollow ?? 0, 0, 1),
		angle: mod((part.angle ?? 0) + 180, 360) - 180,
	});

	return {
		...full,
		x: thousandths(full.x),
		y: thousandths(full.y),
		size: hundredths(full.size),
		angle: whole(full.angle),
		spread: whole(full.spread),
		bend: whole(full.bend),
		turns: hundredths(full.turns),
		strength: hundredths(full.strength),
		hollow: hundredths(full.hollow),
		uneven: hundredths(full.uneven),
		seenFrom: thousandths(full.seenFrom),
		seenTo: thousandths(full.seenTo),
	};
};

/** The style a Flux has until another is picked. */
export const FIRST_STYLE: TFluxStyle = "flare";

const styleNumberOf = (variant: string) => {
	const found = FLUX_STYLES.findIndex((one) => one === variant);

	return found < 0 ? FLUX_STYLES.indexOf(FIRST_STYLE) : found;
};

/** The parts a seed puts in. */
export const dealtFluxParts = ({
	seed,
	variant,
}: Pick<TDealtBy, "seed" | "variant">): TFluxPart[] => {
	const style = styleNumberOf(variant);
	const throws = throwsOf(Math.imul(seed + 1, 1597334677) + style * 7919);
	const { between, pick, chance } = throws;
	const near = pick([0.7, 1, 1, 1.2, 1.8]);
	const [x, y] = pick(near > 1.5 ? PLACES_NEAR : PLACES);
	const deal: IDeal = {
		...throws,
		near,
		way: chance(0.5) ? 1 : -1,
		at: { x: x + between(-0.07, 0.07), y: y + between(-0.07, 0.07) },
		inks: pick(INKS),
	};
	const extras = Array.from({ length: pick([0, 0, 1, 1, 2]) }, () => extraOf(deal));

	return [...FLUX_SCENES[FLUX_STYLES[style]].deals(deal), ...extras].map((part, i) =>
		inFull(part, `f${i + 1}`),
	);
};

/** The parts in one: somebody's own, or what the seed deals. */
export const fluxPartsIn = (settings: TDealtBy) =>
	settings.flux.dealsParts ? dealtFluxParts(settings) : settings.flux.parts;

const PART_NAMES: Record<TFluxPartKind, string> = {
	sweep: "Sweep",
	rings: "Rings",
	beam: "Beam",
	slab: "Torn block",
	curtain: "Curtain",
	strings: "Strings",
	knot: "Knot",
	signal: "Signal",
	magnet: "Magnet",
	orbit: "Orbits",
	loops: "Loops",
	globe: "Globe",
	streaks: "Streaks",
};

export const partNameOf = ({ kind }: Pick<TFluxPart, "kind">) => PART_NAMES[kind];

/** What can be added, by what its button says. */
export const dealsOf = () =>
	FLUX_PARTS.map((value) => ({
		value,
		label: PART_NAMES[value],
		itemName: PART_NAMES[value].endsWith("s")
			? `Set of ${PART_NAMES[value].toLowerCase()}`
			: undefined,
	}));

const NEW_PARTS: Record<TFluxPartKind, Partial<TFluxPart>> = {
	sweep: { size: 1, spread: 60, bend: 60, lines: 160 },
	rings: { size: 0.5, spread: 360, lines: 40, hollow: 0.2, uneven: 0 },
	beam: { size: 1, angle: -60, spread: 24, lines: 100 },
	slab: { size: 0.3, lines: 90, hollow: 0.4, uneven: 0.7 },
	curtain: { size: 0.5, spread: 60, turns: 3, lines: 200, y: 0.7 },
	strings: { size: 1.4, spread: 30, turns: 3, lines: 72 },
	knot: { size: 0.8, turns: 2, bend: 60, lines: 100 },
	signal: { size: 1.8, spread: 26, turns: 7, lines: 36 },
	magnet: { size: 0.5, angle: 90, turns: 2, lines: 140, hollow: 0.2 },
	orbit: { size: 1, angle: -20, spread: 50, lines: 24 },
	loops: { y: 1, size: 0.5, angle: -90, spread: 80, turns: 2, lines: 120, uneven: 0.6 },
	globe: { size: 0.35, angle: -20, spread: 40, lines: 40, uneven: 0.3 },
	streaks: { size: 1.4, spread: 360, lines: 260, hollow: 0.05, turns: 0 },
};

export const newFluxPart = (id: string, kind: TFluxPartKind) =>
	inFull({ kind, ...NEW_PARTS[kind] }, id);

/** What's in its small picture where it's picked: few lines, and those thick. */
export const PICTURED_FLUX = FluxSchema.parse({
	...{ dealsParts: false, wear: 0.2, dust: 0, thickness: 3, ghostStrength: 0, washed: 0 },
	parts: [
		inFull(
			{ kind: "sweep", x: 0.5, y: 0.92, size: 1.5, angle: -66, spread: 40, bend: 130, lines: 14 },
			"f1",
		),
		inFull(
			{ kind: "sweep", x: 0.5, y: 0.92, size: 1.5, angle: -114, spread: 40, bend: -130, lines: 14 },
			"f2",
		),
	],
});

/** About as many lines as a throw may have and still move smoothly. */
const MOST_THROWN = 1400;

/** A throw with its light, its wear and its colors picked to go together. */
export const fluxLook = <T extends TPatternSettings>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const { pick, chance, between } = throwsOf(Math.floor(random() * 1e9));
	const own = sets[Math.floor(random() * sets.length)];
	const colors = own && chance(0.92) ? own.colors : thrown.colors;
	const isBroken = thrown.variant === "broken";
	const isBold = chance(0.15);

	const next: T = {
		...thrown,
		colors,
		...(isBold && { count: 2 }),
		flux: {
			...thrown.flux,
			...(isBroken && chance(0.7) && { slip: between(0.1, 0.4) }),
			...(isBold && { thickness: pick([2.5, 4, 6]), burn: 0.4 }),
		},
	};
	// Every band that slipped cuts every line once more.
	const cuts = next.flux.slip > 0 ? 1 + next.flux.slipCount / 12 : 1;
	const lines = fluxPartsIn(next).reduce((sum, part) => sum + part.lines, 0) * cuts;

	return { ...next, count: clamp(Math.floor((MOST_THROWN * USUAL_LINES) / lines), 2, next.count) };
};
