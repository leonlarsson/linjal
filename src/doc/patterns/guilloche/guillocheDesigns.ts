import { GuillocheRingSchema } from "#/doc/patterns/guilloche/guillocheSchema";
import { type TPattern } from "#/doc/patterns/patternSchema";
import { clamp, seededRandom } from "#/lib/math";

import { throwOfId } from "../shared/parts";

import type { TRing } from "./guillocheLines";

/**
 * What each design of a guilloche is made of: the rings of a rosette, the strips of a border, a
 * ribbon or a field, from the few settings it has. Everything in one is counted in its petals, so
 * its waves, its strands and its edges always meet. Rings that turn against each other overlap by
 * more than both their edges swing, so no gap opens between them on the way. The seed picks among
 * takes on each.
 */

type TGuilloche = TPattern["guilloche"];
export type TRosette = TGuilloche["rosettes"][number];
export type TBorder = TGuilloche["borders"][number];
export type TRibbon = TGuilloche["ribbons"][number];
export type TField = TGuilloche["fields"][number];

type TRingInput = Parameters<typeof GuillocheRingSchema.parse>[0];
type TWaveInput = { count: number; depth: number; shift?: number; tip?: number };
type TWeaveInput = {
	kind?: "strands" | "courses" | "rays";
	waveCount?: number;
	depth?: number;
	step?: number;
	run?: number;
	density?: number;
	loop?: number;
	shift?: number;
	lineScale?: number;
};

const withIds = <T extends object>(items: T[], prefix: string) =>
	items.map((item, i) => ({ id: `${prefix}${i + 1}`, ...item }));

/** The most waves an edge takes, and the most times a line swings: the finest a design goes. */
const MOST_WAVES = 400;
const MOST_SWINGS = 600;

/** Rings from what's said of each, ids and all. */
const ringsOf = (
	rings: {
		inner: [number, ...TWaveInput[]];
		outer: [number, ...TWaveInput[]];
		weaves: TWeaveInput[];
		pace?: number;
	}[],
): TRing[] =>
	withIds(rings, "r").map(({ inner, outer, weaves, ...rest }) => {
		const edgeOf = ([at, ...waves]: [number, ...TWaveInput[]]) => ({
			at: clamp(at, 0, 1),
			waves: withIds(
				waves.map((wave) => ({ ...wave, count: Math.min(wave.count, MOST_WAVES) })),
				"w",
			),
		});

		return GuillocheRingSchema.parse({
			...rest,
			inner: edgeOf(inner),
			outer: edgeOf(outer),
			weaves: withIds(
				weaves.map((weave) => ({
					...weave,
					waveCount: Math.min(weave.waveCount ?? 12, MOST_SWINGS),
				})),
				"s",
			),
		} as TRingInput);
	});

/** The rings of a rosette: its own, or those its design makes of its settings. */
export const ringsOfRosette = (rosette: TRosette, seed: number): TRing[] => {
	if (rosette.rings.length > 0) {
		return rosette.rings;
	}

	const { design, petalCount: petals, petalDepth: deep, hole } = rosette;
	const random = seededRandom(seed * 7121 + throwOfId(rosette.id) * 131 + 5);
	const throws = [random(), random(), random(), random()];
	const pick = <T>(i: number, items: T[]) => items[Math.floor(throws[i] * items.length)];
	/** A place in what's left round the hole, 0 at the hole and 1 at the rim. */
	const out = (share: number) => hole + (1 - hole) * share;
	const room = 1 - hole;
	const n = petals;
	const half = Math.max(Math.round(n / 2), 1);
	/** A petal's depth where it's a share of the room round the hole, and of the whole. */
	const cut = (share: number) => share * room * deep;
	const rim = (share: number) => share * deep;

	switch (design) {
		case "lace": {
			const hem = pick(2, [
				{ depth: 0.045, count: n * 3, tip: -0.4, waves: n * 3 },
				{ depth: 0.04, count: n * 4, tip: -0.7, waves: n * 4 },
				{ depth: 0.05, count: n * 2, tip: -0.5, waves: n * 4 },
			]);

			return ringsOf([
				{
					inner: [out(0.06), { count: n, depth: cut(0.05), shift: 0.5 }],
					outer: [out(0.52), { count: n, depth: cut(0.09) }],
					weaves: [{ waveCount: n + pick(1, [half, n]) }],
					pace: -1,
				},
				{
					inner: [out(0.29), { count: n, depth: cut(0.08), shift: 0.5 }],
					outer: [
						out(0.86),
						{ count: n, depth: cut(0.09) },
						{ count: n * 3, depth: cut(pick(3, [0, 0.03])) },
					],
					weaves: [{ waveCount: n * pick(0, [1, 2]) }],
				},
				{
					inner: [out(0.78), { count: n, depth: cut(0.07) }],
					outer: [
						1 - rim(0.05 + hem.depth),
						{ count: n, depth: rim(0.05) },
						{ count: hem.count, depth: rim(hem.depth), tip: hem.tip },
					],
					// The hem goes with the petals it's sewn to.
					weaves: [{ waveCount: hem.waves, density: 1.1 }],
				},
			]);
		}
		case "petals": {
			const deepest = pick(0, [0.2, 0.17, 0.14]);

			return ringsOf([
				{
					inner: [out(0.04)],
					outer: [out(0.6), { count: n, depth: cut(0.24), shift: 0.5 }],
					weaves: [{ waveCount: n * pick(1, [2, 1]) }],
					pace: -1,
				},
				{
					inner: [out(0.12), { count: n, depth: cut(-0.12) }],
					outer: [
						1 - rim(deepest),
						{ count: n, depth: rim(deepest), tip: pick(2, [-0.35, 0, -0.7]) },
					],
					weaves: [{ waveCount: n }],
				},
				...(throws[3] < 0.5
					? []
					: [
							{
								inner: [out(0)] as [number],
								outer: [out(0.09)] as [number],
								weaves: [{ waveCount: n * 4 }],
							},
						]),
			]);
		}
		case "star":
			return ringsOf([
				{
					inner: [out(0.02)],
					outer: [out(0.5), { count: n, depth: cut(0.16), tip: 0.7, shift: 0.5 }],
					weaves: [{ waveCount: n * pick(0, [1, 2]) }],
					pace: -1,
				},
				{
					inner: [out(0.17), { count: n, depth: cut(0.1), tip: 0.5 }],
					outer: [1 - rim(0.24), { count: n, depth: rim(0.24), tip: pick(1, [0.85, 0.5]) }],
					weaves: [{ waveCount: n * pick(2, [2, 1]) }],
				},
				...(throws[3] < 0.5
					? []
					: [
							{
								inner: [out(0.52), { count: n, depth: cut(0.06), shift: 0.5 }] as [
									number,
									TWaveInput,
								],
								outer: [1 - rim(0.3), { count: n, depth: rim(0.13), shift: 0.5, tip: 0.6 }] as [
									number,
									TWaveInput,
								],
								weaves: [{ waveCount: n }],
								pace: -1,
							},
						]),
			]);
		case "bloom":
			return ringsOf([
				{
					inner: [out(0)],
					outer: [1 - rim(0.12), { count: n, depth: rim(0.12), tip: pick(1, [0, -0.5]) }],
					weaves: [{ waveCount: Math.max(Math.round(n / pick(0, [3, 2, 4])), 2) }],
				},
				{
					inner: [out(0)],
					outer: [
						out(pick(2, [0.42, 0.55])),
						{ count: n, depth: cut(0.1), shift: pick(3, [0, 0.5]) },
					],
					weaves: [{ waveCount: n }],
					pace: -1,
				},
			]);
		case "loops":
			return ringsOf([
				{
					inner: [out(0)],
					outer: [out(0.56)],
					weaves: [{ waveCount: n * pick(0, [1, 2]), loop: 0.5, density: 0.7 }],
					pace: -1,
				},
				{
					inner: [out(pick(1, [0.3, 0.2])), { count: n, depth: cut(0.05) }],
					outer: [1 - rim(0.13), { count: n, depth: rim(0.05) }],
					weaves: [{ waveCount: n * pick(2, [1, 2]), loop: 0.6, density: 0.6 }],
				},
				{
					inner: [1 - rim(0.27), { count: n, depth: rim(0.05) }],
					outer: [1 - rim(0.05), { count: n, depth: rim(0.05) }],
					weaves: [{ waveCount: n * pick(3, [5, 4]), loop: 0.42, density: 0.8 }],
					pace: -1,
				},
			]);
		default: {
			const grains = pick(1, [
				{ depth: 0.5, step: 0.5, run: 1 },
				{ depth: 0.6, step: 0.5, run: 4 },
				{ depth: 1.4, step: 0.06, run: 1 },
			]);

			return ringsOf([
				{
					inner: [out(0)],
					outer: [out(0.36)],
					weaves: [{ kind: "rays", waveCount: pick(0, [2, 1, 3]), depth: pick(0, [1.2, 3, 0.8]) }],
				},
				{
					inner: [out(0.38)],
					outer: [out(0.42)],
					weaves: [{ waveCount: n * 6 }],
				},
				{
					inner: [out(0.44)],
					outer: [out(0.88)],
					weaves: [{ kind: "courses", waveCount: n * 6, ...grains }],
				},
				{
					inner: [out(0.9)],
					outer: [1],
					weaves: [{ waveCount: n * 5 }, { waveCount: n * 5, shift: 0.5 }],
				},
			]);
		}
	}
};

/** The strips of a border or a ribbon, `waves` of its own length along it. */
export const stripsOfBand = (band: TBorder | TRibbon, waves: number): TRing[] => {
	if (band.rings.length > 0) {
		return band.rings;
	}

	switch (band.design) {
		case "braid":
			return ringsOf([
				{ inner: [0], outer: [1], weaves: [{ waveCount: waves }] },
				{
					inner: [0.28],
					outer: [0.72],
					weaves: [{ waveCount: waves * 2 }],
					pace: -1,
				},
			]);
		case "scallops":
			return ringsOf([
				{
					inner: [0.02],
					outer: [0.74, { count: waves, depth: 0.24, tip: -0.7 }],
					weaves: [{ waveCount: waves }],
				},
				{ inner: [0], outer: [0.2], weaves: [{ waveCount: waves * 3 }], pace: -1 },
			]);
		case "chain":
			return ringsOf([
				{
					inner: [0.26, { count: waves, depth: -0.24 }],
					outer: [0.74, { count: waves, depth: 0.24 }],
					weaves: [{ waveCount: waves * 2 }],
				},
				{
					inner: [0.26, { count: waves, depth: 0.24 }],
					outer: [0.74, { count: waves, depth: -0.24 }],
					weaves: [{ waveCount: waves * 2 }],
				},
			]);
		case "lace":
			return ringsOf([
				{
					inner: [
						0.13,
						{ count: waves, depth: -0.05 },
						{ count: waves * 3, depth: -0.05, tip: -0.5 },
					],
					outer: [0.32, { count: waves, depth: -0.06 }],
					weaves: [{ waveCount: waves * 3 }],
					pace: -1,
				},
				{
					inner: [0.68, { count: waves, depth: 0.06 }],
					outer: [
						0.87,
						{ count: waves, depth: 0.05 },
						{ count: waves * 3, depth: 0.05, tip: -0.5 },
					],
					weaves: [{ waveCount: waves * 3 }],
					pace: -1,
				},
				{
					inner: [0.26, { count: waves, depth: -0.08 }],
					outer: [0.74, { count: waves, depth: 0.08 }],
					weaves: [{ waveCount: waves * 2 }],
					pace: -1,
				},
			]);
		case "loops":
			return ringsOf([
				{ inner: [0], outer: [1], weaves: [{ waveCount: waves * 2, loop: 0.8, density: 0.45 }] },
			]);
		default:
			return ringsOf([
				{
					inner: [0.1],
					outer: [0.9],
					weaves: [{ kind: "courses", waveCount: waves * 2, step: 0.5, depth: 0.5 }],
				},
				{ inner: [0], outer: [0.09], weaves: [{ waveCount: waves * 4 }] },
				{ inner: [0.91], outer: [1], weaves: [{ waveCount: waves * 4 }] },
			]);
	}
};

/** The strips of a field, `waves` of its own length from end to end and `courses` lines across it. */
export const stripsOfField = (field: TField, waves: number, courses: number): TRing[] => {
	if (field.rings.length > 0) {
		return field.rings;
	}

	const { design, depth } = field;
	const n = Math.max(Math.round(waves), 1);
	const weave = (rest: TWeaveInput) =>
		ringsOf([{ inner: [0], outer: [1], weaves: [{ kind: "courses", waveCount: n, ...rest }] }]);

	switch (design) {
		case "silk":
			return ringsOf([
				{
					inner: [0],
					outer: [1],
					weaves: [
						{ kind: "courses", waveCount: n, depth: 6 * depth, step: 0.031 },
						{ kind: "courses", waveCount: n, depth: 6 * depth, step: -0.027, shift: 0.3 },
					],
				},
			]);
		case "waves":
			return weave({ depth: 2.2 * depth, step: 0.02 });
		case "net":
			return ringsOf([
				{
					inner: [0],
					outer: [1],
					weaves: [
						{ kind: "courses", waveCount: n, depth: 1.6 * depth },
						{ kind: "courses", waveCount: n, depth: 1.6 * depth, shift: 0.5 },
					],
				},
			]);
		case "grain":
			return weave({ depth: 0.5 * depth, step: 0.5, waveCount: n * 8 });
		case "basket":
			return weave({ depth: 0.6 * depth, step: 0.5, run: 5, waveCount: n * 4 });
		default:
			return ringsOf([
				{
					inner: [0],
					outer: [1],
					weaves: [
						{ kind: "courses", waveCount: n, depth: 5 * depth },
						{
							kind: "courses",
							waveCount: n,
							depth: 5 * depth,
							shift: 0.5,
							density: 1 + 9 / courses,
						},
					],
				},
			]);
	}
};
