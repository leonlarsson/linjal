import { GuillocheShineSchema, MOST_GUILLOCHE } from "#/doc/patterns/guilloche/guillocheSchema";
import { lightnessOf } from "#/lib/color";
import { hundredths, thousandths } from "#/lib/math";

import type { TPattern } from "../patternSchema";

import {
	ADDED,
	border,
	field,
	ribbon,
	rosette,
	type TGuilloche,
	type TRosette,
	through,
} from "./guillocheParts";

/** What a guilloche is given: the parts each style is composed of, and what a random throw makes. */

type TParts = Pick<TGuilloche, "fields" | "ribbons" | "rosettes" | "borders">;
type TThrown = Omit<TPattern, "box">;

/** The same places with each drawn towards those beside it, so a composed ribbon bends gently. */
const softlyThrough = (...places: [number, number][]) =>
	through(
		...places.map((place, i): [number, number] => {
			const [before, after] = [places[i - 1], places[i + 1]];
			const between = (k: 0 | 1) =>
				before && after ? (before[k] + 4 * place[k] + after[k]) / 6 : place[k];

			return [between(0), between(1)];
		}),
	);

/** What a composition asks for each of its choices: how it usually is, or a throw. */
interface IDeal {
	/** A number, usually the first, thrown between the other two. */
	share: (usual: number, low: number, high: number) => number;
	/** One of several, usually the first. */
	pick: <T>(items: readonly T[]) => T;
	/** Whether something is so, usually as said, thrown so often. */
	often: (usual: boolean, chance: number) => boolean;
}

const USUAL: IDeal = {
	share: (usual) => usual,
	pick: ([first]) => first,
	often: (usual) => usual,
};

const thrownBy = (random: () => number): IDeal => ({
	share: (_, low, high) => hundredths(low + random() * (high - low)),
	pick: (items) => items[Math.floor(random() * items.length)],
	often: (_, chance) => random() < chance,
});

const PETAL_COUNTS = [12, 8, 9, 10, 14, 16, 18] as const;

/** What each style is composed of. */
const COMPOSED: Record<string, (deal: IDeal) => TParts> = {
	banknote: ({ share, pick, often }) => {
		const isMirrored = often(false, 0.5);
		const across = (x: number) => (isMirrored ? 1 - x : x);
		const places: [number, number][] = [
			[-0.1, 0.64],
			[0.2, share(0.36, 0.3, 0.44)],
			[0.45, share(0.6, 0.55, 0.7)],
			[0.72, 0.46],
			[1.12, 0.56],
		];

		return {
			fields: [
				field({
					id: "f1",
					design: pick(["silk", "silk", "moire", "waves"]),
					coloring: "across",
					strength: share(0.34, 0.24, 0.4),
					waveLength: share(1.1, 0.7, 1.4),
					density: 0.8,
				}),
			],
			ribbons: often(true, 0.75)
				? [
						ribbon({
							id: "n1",
							design: pick(["chain", "chain", "scallops", "loops"]),
							width: share(0.34, 0.24, 0.4),
							waveLength: share(1.9, 1.4, 2.4),
							coloring: "across",
							strength: 0.75,
							points: softlyThrough(...places.map(([x, y]): [number, number] => [across(x), y])),
						}),
					]
				: [],
			rosettes: [
				rosette({
					id: "r1",
					x: thousandths(across(0.67)),
					size: share(0.84, 0.76, 0.86),
					design: pick(["lace", "lace", "lace", "petals", "star"]),
					petalCount: pick(PETAL_COUNTS),
					coloring: "rings",
					inks: often(false, 0.4) ? [1, 0.5, 0] : [],
				}),
				rosette({
					id: "r2",
					x: thousandths(across(0.2)),
					size: share(0.32, 0.26, 0.4),
					design: pick(["bloom", "loops", "lace", "star"]),
					petalCount: pick([8, 10, 12]),
					coloring: "rings",
					inks: [1, 0],
				}),
			],
			borders: [
				border({
					id: "b1",
					design: pick(["braid", "braid", "grain", "chain"]),
					width: 0.036,
					inset: 0.04,
					waveLength: 2,
					coloring: "rings",
					cornerRoundness: share(0.02, 0, 0.12),
					clearsOutside: true,
				}),
			],
		};
	},
	medallion: ({ share, pick, often }) => {
		const petalCount = pick([12, 8, 10, 14, 16, 18]);
		const design = pick(["petals", "lace", "star", "petals", "loops"] as const);
		const hole = share(0.32, 0.26, 0.36);
		const x = often(false, 0.35) ? pick([0.5, 0.32, 0.68]) : 0.5;

		return {
			fields: often(false, 0.35)
				? [
						field({
							id: "f1",
							design: pick(["waves", "net", "silk"]),
							strength: 0.16,
							coloring: "across",
						}),
					]
				: [],
			ribbons: [],
			rosettes: [
				rosette({
					id: "r1",
					x,
					size: share(2.6, 2.4, 2.9),
					design: pick(["bloom", "star", "petals"]),
					petalCount,
					hole: 0.2,
					density: 0.5,
					strength: share(0.2, 0.14, 0.26),
					coloring: "outward",
					isBehind: true,
				}),
				rosette({
					id: "r2",
					x,
					size: share(0.96, 0.86, 1.04),
					design,
					petalCount,
					hole,
					coloring: design === "lace" ? "rings" : "outward",
					inks: often(false, 0.5) ? [1, 0.5, 0] : [],
				}),
				rosette({
					id: "r3",
					x,
					size: hundredths(hole * 0.88),
					design: pick(["lace", "bloom", "star"]),
					petalCount,
					hole: 0.24,
					coloring: "rings",
					inks: [1, 0.5, 0],
				}),
			],
			borders: [],
		};
	},
	certificate: ({ share, pick, often }) => {
		const hasCorners = often(true, 0.7);
		const [near, far] = [0.085, 0.915];
		const corner = {
			size: share(0.25, 0.2, 0.28),
			design: pick(["lace", "star", "bloom", "loops"] as const),
			petalCount: pick([8, 10, 12]),
			inks: [1, 0, 0.5],
		};

		return {
			fields: [
				field({
					id: "f1",
					design: pick(["waves", "net", "silk", "moire", "basket"]),
					coloring: "across",
					strength: share(0.36, 0.28, 0.42),
					waveLength: share(0.7, 0.4, 1),
				}),
			],
			ribbons: [],
			rosettes: [
				// What's written there still reads: a large one behind, no stronger than a watermark.
				rosette({
					id: "r0",
					size: share(0.48, 0.42, 0.49),
					design: pick(["petals", "lace", "star", "loops"]),
					petalCount: pick([16, 12, 14, 18]),
					hole: 0.16,
					coloring: "outward",
					strength: share(0.3, 0.24, 0.36),
				}),
				...(hasCorners
					? (
							[
								[near, 0.151],
								[far, 0.151],
								[far, 0.849],
								[near, 0.849],
							] as const
						).map(([x, y], i) => rosette({ id: `r${i + 1}`, x, y, coloring: "rings", ...corner }))
					: []),
			],
			borders: [
				border({
					id: "b1",
					design: pick(["scallops", "chain", "loops", "braid"]),
					width: share(0.1, 0.08, 0.13),
					inset: 0.07,
					waveLength: share(1, 0.8, 1.4),
					coloring: "rings",
					cornerRoundness: hasCorners ? 0 : 0.15,
					clearsOutside: often(true, 0.8),
				}),
				border({
					id: "b2",
					design: "braid",
					width: 0.022,
					inset: 0.215,
					coloring: "rings",
					inks: [1, 0],
					cornerRoundness: hasCorners ? 0 : 0.05,
				}),
			],
		};
	},
	dial: ({ share, pick, often }) => ({
		fields: [],
		ribbons: [],
		rosettes: [
			rosette({
				id: "r1",
				size: 2.36,
				design: "wheel",
				petalCount: pick([24, 20, 30, 36]),
				hole: 0.04,
				density: 1.2,
				lineScale: 1.2,
				coloring: "rings",
				inks: pick([[0, 1, 0.5], [1, 0, 0.5], []]),
				isBehind: true,
			}),
			...(often(true, 0.8)
				? [
						rosette({
							id: "r2",
							y: 0.72,
							size: share(0.32, 0.26, 0.34),
							design: "wheel",
							petalCount: pick([8, 10, 12]),
							hole: 0.06,
							coloring: "rings",
							inks: [1, 0.5],
						}),
					]
				: []),
		],
		borders: [],
	}),
	waves: ({ share, pick, often }) => {
		const isFlipped = often(false, 0.5);
		const down = (y: number) => (isFlipped ? 1 - y : y);

		return {
			fields: [],
			ribbons: [
				ribbon({
					id: "n1",
					design: pick(["scallops", "chain", "braid"]),
					width: share(0.7, 0.5, 0.8),
					waveLength: share(1.5, 1.1, 1.9),
					coloring: "across",
					isBacked: false,
					points: softlyThrough(
						[-0.1, down(share(0.3, 0.2, 0.4))],
						[0.3, down(share(0.5, 0.4, 0.6))],
						[0.65, down(0.3)],
						[1.12, down(share(0.6, 0.4, 0.7))],
					),
				}),
				ribbon({
					id: "n2",
					design: pick(["chain", "scallops"]),
					width: share(0.5, 0.36, 0.6),
					waveLength: share(1.7, 1.3, 2.2),
					coloring: "across",
					inks: [1, 0.5, 0],
					isBacked: false,
					points: softlyThrough(
						[-0.1, down(share(0.85, 0.7, 0.9))],
						[0.3, down(0.55)],
						[0.6, down(share(0.75, 0.65, 0.85))],
						[1.12, down(share(0.35, 0.25, 0.5))],
					),
				}),
			],
			rosettes: [],
			borders: [],
		};
	},
	lace: ({ share, pick, often }) => {
		const isMirrored = often(false, 0.5);
		const across = (x: number) => thousandths(isMirrored ? 1 - x : x);

		return {
			fields: [],
			ribbons: [],
			rosettes: [
				rosette({
					id: "r1",
					x: across(share(0.16, 0.1, 0.24)),
					y: share(0.86, 0.7, 0.95),
					size: share(1.5, 1.3, 1.7),
					design: pick(["lace", "lace", "star", "petals"]),
					petalCount: pick([18, 16, 20, 24]),
					coloring: "rings",
				}),
				rosette({
					id: "r2",
					x: across(share(0.86, 0.78, 0.92)),
					y: share(0.12, 0.05, 0.25),
					size: share(1.1, 0.9, 1.25),
					design: pick(["loops", "bloom", "lace"]),
					petalCount: pick([16, 12, 14]),
					coloring: "rings",
					inks: [0.5, 1, 0],
				}),
				rosette({
					id: "r3",
					x: across(share(0.61, 0.56, 0.68)),
					y: share(0.74, 0.68, 0.82),
					size: share(0.5, 0.36, 0.56),
					design: pick(["star", "petals", "bloom", "lace"]),
					petalCount: pick([12, 8, 10, 16]),
					coloring: "rings",
					inks: [1, 0],
				}),
			],
			borders: [],
		};
	},
	friezes: ({ share, pick, often }) => {
		const [wide, thin] = [
			pick(["lace", "braid", "chain"] as const),
			pick(["braid", "grain"] as const),
		];
		const middle = pick(["chain", "lace", "braid"] as const);
		/** Bands from one end to the middle, and the same the other way round from there to the other end. */
		const half = [
			{ design: wide, width: 0.3, waveLength: share(1, 0.8, 1.3), inks: [0, 0.5] },
			{ design: thin, width: 0.05, waveLength: 1.6, inks: [1] },
			{
				design: "scallops" as const,
				width: 0.15,
				waveLength: share(1.2, 0.9, 1.5),
				inks: [0.5, 0],
			},
			{ design: thin, width: 0.05, waveLength: 1.6, inks: [1] },
		];
		const gap = 0.032;
		const isWhole = often(true, 0.7);
		const center = { design: middle, width: 0.42, waveLength: share(1.1, 0.8, 1.5), inks: [0, 1] };
		const row = [...half, center, ...[...half].reverse()];
		const long = row.reduce((sum, { width }) => sum + width + gap, -gap);
		let at = (16 / 9 - long) / 2;

		return {
			fields: [],
			ribbons: row.map(({ inks, ...one }, i) => {
				const x = thousandths((at + one.width / 2) / (16 / 9));
				at += one.width + gap;
				const isBack = i > half.length;

				return ribbon({
					...one,
					id: `n${i + 1}`,
					coloring: isWhole ? "rings" : "across",
					inks: isWhole ? inks : [],
					points: [
						{ id: "p1", x, y: isBack ? 1.05 : -0.05 },
						{ id: "p2", x, y: isBack ? -0.05 : 1.05 },
					],
				});
			}),
			rosettes: [],
			borders: [],
		};
	},
	corona: ({ share, pick, often }) => {
		const petalCount = pick([16, 12, 14, 18, 20]);
		const x = often(false, 0.4) ? pick([0.34, 0.66]) : 0.5;
		const inks = often(true, 0.6) ? [[0], [0.5, 0], [1, 0.5], [0, 1]] : [[], [], [], []];
		const ring = (id: string, size: number, hole: number, design: TRosette["design"], i: number) =>
			rosette({
				id,
				x,
				size,
				hole,
				design,
				petalCount,
				coloring: "rings",
				inks: inks[i],
				// What's added lies over all but the one in the middle, or nothing of it would show.
				isBehind: i < 3,
			});

		return {
			fields: [],
			ribbons: [],
			rosettes: [
				ring("r1", 3.3, 0.55, pick(["petals", "loops", "star"]), 0),
				ring("r2", share(2.06, 1.9, 2.2), 0.5, pick(["lace", "petals"]), 1),
				ring("r3", share(1.24, 1.1, 1.3), 0.44, pick(["petals", "star", "lace"]), 2),
				ring("r4", 0.5, 0.36, pick(["lace", "bloom", "loops"]), 3),
			],
			borders: [],
		};
	},
};

/** The parts a style starts with. */
export const partsOfStyle = (variant: string): TParts =>
	(COMPOSED[variant] ?? COMPOSED.banknote)(USUAL);

const PART_LISTS = ["fields", "ribbons", "rosettes", "borders"] as const;
/** Whether anyone put a part in it or changed one. */
export const hasPlacedParts = (guilloche: TGuilloche) =>
	PART_LISTS.some((list) => guilloche[list].some((one) => one.isPlaced));

const isAdded = ({ id }: { id: string }) => id.startsWith(ADDED);

/** Another style: the parts it's composed of, with what someone added to the last still over them. */
export const withGuillocheStyle = <T extends TThrown>(settings: T, variant: string): T => {
	const { guilloche } = settings;
	const parts = partsOfStyle(variant);
	const withAdded = <TItem extends { id: string }>(
		dealt: TItem[],
		before: TItem[],
		most: number,
	): TItem[] => [...dealt, ...before.filter(isAdded).slice(0, most - dealt.length)];

	return {
		...settings,
		variant,
		guilloche: {
			...guilloche,
			fields: withAdded(parts.fields, guilloche.fields, MOST_GUILLOCHE.fields),
			ribbons: withAdded(parts.ribbons, guilloche.ribbons, MOST_GUILLOCHE.ribbons),
			rosettes: withAdded(parts.rosettes, guilloche.rosettes, MOST_GUILLOCHE.rosettes),
			borders: withAdded(parts.borders, guilloche.borders, MOST_GUILLOCHE.borders),
		},
	};
};

const STYLES = [
	"banknote",
	"medallion",
	"certificate",
	"dial",
	"waves",
	"lace",
	"friezes",
	"corona",
] as const;

/** A throw composed as one: a style, its parts moved about within what looks good, and its colors. */
export const guillocheLook = <T extends TThrown>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const deal = thrownBy(random);
	const variant = deal.pick(STYLES);
	const parts = COMPOSED[variant](deal);
	// A dial has the most lines, and swelling ones take twice the drawing.
	const isSwelling = variant !== "dial" && deal.often(false, 0.2);
	const isDial = variant === "dial";
	// A dial is metal: pale lines on a dark ground, which paper would wash out.
	const dark = sets.filter(({ colors }) => lightnessOf(colors[0]) < 0.5);
	const suited = isDial && dark.length > 0 ? dark : sets;
	const isOfOwn = suited.length > 0 && (isDial || deal.often(true, 0.9));
	const own = deal.pick(suited.length > 0 ? suited : [{ colors: thrown.colors }]).colors;
	const colors = isOfOwn ? own : thrown.colors;
	// Metal shines, and gold on a dark ground does; ink on paper only now and then.
	const isLit = deal.often(false, isDial ? 0.85 : lightnessOf(colors[0]) < 0.5 ? 0.4 : 0.12);
	const shine = GuillocheShineSchema.parse({
		id: "l1",
		strength: isLit ? deal.share(0.5, 0.4, 0.8) : 0,
		width: deal.share(0.6, 0.45, 0.9),
		angle: deal.pick([25, 35, 45, 60]),
		place: deal.share(0.35, 0.2, 0.8),
	});

	return {
		...thrown,
		variant,
		colors,
		size: deal.pick([6, 7, 7, 8]),
		lineWidth: isSwelling ? 1.6 : deal.pick([0.8, 0.9, 1]),
		lineStyle: "solid",
		guilloche: {
			...thrown.guilloche,
			...parts,
			swell: isSwelling ? 0.8 : 0,
			shines: [shine],
		},
	};
};
