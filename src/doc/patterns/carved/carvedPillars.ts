import { degToRad, TAU, type TVec, thousandths } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { throwsOf } from "../shared/throws";

import { CarvedPillarSchema, type TCarvedPillar, type TCarvedPillarKind } from "./carvedSchema";

const round = (radius: (angle: number) => number, pieces = 144): TVec[] =>
	Array.from({ length: pieces }, (_, i) => {
		const angle = (i / pieces) * TAU;
		const far = radius(angle);

		return [Math.cos(angle) * far, Math.sin(angle) * far];
	});

const polygon = (corners: number, inner = 1, start = -TAU / 4): TVec[] => {
	const all = inner === 1 ? corners : corners * 2;

	return Array.from({ length: all }, (_, i) => {
		const angle = start + (i / all) * TAU;
		const far = i % 2 === 1 ? inner : 1;

		return [Math.cos(angle) * far, Math.sin(angle) * far];
	});
};

/** The outlines of each kind, two wide. A second one is a hole. */
const OUTLINES: Record<TCarvedPillarKind, () => TVec[][]> = {
	round: () => [round(() => 1)],
	square: () => [polygon(4, 1, TAU / 8).map(([x, y]): TVec => [x * 1.25, y * 1.25])],
	triangle: () => [polygon(3).map(([x, y]): TVec => [x * 1.15, y * 1.15])],
	star: () => [polygon(5, 0.48)],
	heart: () => [
		Array.from({ length: 120 }, (_, i): TVec => {
			const t = (i / 120) * TAU;

			return [
				(16 * Math.sin(t) ** 3) / 16,
				-(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16,
			];
		}),
	],
	ring: () => [round(() => 1), round(() => 0.52)],
	cross: () => [
		(
			[
				[-1, -1],
				[1, -1],
				[1, 1],
				[-1, 1],
			] as TVec[]
		).flatMap(([x, y], i): TVec[] => {
			const arm = 0.34;
			const corners: TVec[] = [
				[x, y * arm],
				[x * arm, y * arm],
				[x * arm, y],
			];

			return i % 2 === 0 ? corners : corners.reverse();
		}),
	],
	drop: () => [
		Array.from({ length: 120 }, (_, i): TVec => {
			const t = (i / 120) * TAU;

			return [Math.sin(t) * Math.sin(t / 2) ** 2 * 1.15, -Math.cos(t)];
		}),
	],
};

const outlinesOf = ({ kind, size, turn }: TCarvedPillar) => {
	const angle = degToRad(turn);
	const [cos, sin] = [Math.cos(angle) * size * 0.5, Math.sin(angle) * size * 0.5];

	return OUTLINES[kind]().map((outline) =>
		outline.map(([x, y]): TVec => [x * cos - y * sin, x * sin + y * cos]),
	);
};

type TDealtBy = Pick<TPattern, "seed" | "variant" | "carved">;

/** What the seed puts in: most often one round thing, sometimes a few, or nothing. */
export const dealtPillars = ({ seed }: Pick<TDealtBy, "seed">): TCarvedPillar[] => {
	const { between, pick, whole } = throwsOf(seed * 7907 + 3);
	const many = pick([0, 1, 1, 1, 1, 2, 3, 5]);
	const kind = pick(["round", "round", "round", "round", "ring", "square"] as const);

	return Array.from({ length: many }, (_, i) =>
		CarvedPillarSchema.parse({
			id: `c${i + 1}`,
			kind,
			x: between(0.12, 0.88),
			y: between(0.12, 0.72),
			size: many > 2 ? between(0.06, 0.16) : between(0.12, 0.34),
			turn: kind === "square" ? whole(-3, 3) * 15 : 0,
			height: thousandths(between(0.6, 1.8)),
			colorNumber: 3,
		}),
	);
};

/** What stands in one: somebody's own, or what the seed deals. */
export const pillarsOf = (settings: TDealtBy) =>
	settings.carved.dealsPillars ? dealtPillars(settings) : settings.carved.pillars;

/** A curve cut straight from corner to corner, as the edges round it are. */
const cutAngular = (outline: TVec[], angularity: number) => {
	const corners = Math.round(outline.length * 0.05 ** Math.sqrt(angularity));

	return outline.length < 40 || angularity === 0
		? outline
		: Array.from(
				{ length: corners },
				(_, i) => outline[Math.floor((i / corners) * outline.length)],
			);
};

/** The same with their outlines, as shares of the picture's shorter side. */
export const pillarsIn = (settings: TDealtBy) =>
	pillarsOf(settings).map((one) => ({
		...one,
		outlines: outlinesOf(one).map((outline) => cutAngular(outline, settings.carved.angularity)),
	}));

export const PILLAR_NAMES: Record<TCarvedPillarKind, string> = {
	round: "Round",
	square: "Square",
	triangle: "Triangle",
	star: "Star",
	heart: "Heart",
	ring: "Ring",
	cross: "Cross",
	drop: "Drop",
};

export const newPillar = (id: string, kind: TCarvedPillarKind) =>
	CarvedPillarSchema.parse({ id, kind, isInFront: true });
