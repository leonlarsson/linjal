import type { TPattern } from "#/doc/patterns/patternSchema";
import { WeaveSchema } from "#/doc/patterns/weave/weaveSchema";
import { lightnessOf } from "#/lib/color";

import { type IDraft, randomDraft, rowsOfDraft } from "./weaveDrafts";

/**
 * The cloths, canes and ribbons a random Weave is thrown as. Each setting at random would mostly
 * be cloth nobody wove: what makes one is its structure, the order of its colors and the size of
 * its strands together. So each of these is a whole recipe, with room to move in.
 */

type TWeave = TPattern["weave"];

/** Structures no other style's rule gives: a row for each strand across, `1` where the one that runs down is on top. */
export const OWN_DRAFTS: { name: string; rows: string[] }[] = [
	{ name: "Twill", rows: ["1100", "0110", "0011", "1001"] },
	{
		name: "Waffle",
		rows: [
			"00010000",
			"00101000",
			"01010100",
			"10111010",
			"01111101",
			"10111010",
			"01010100",
			"00101000",
		],
	},
	{
		name: "Rosepath",
		rows: [
			"11001001",
			"01100011",
			"00110110",
			"10011100",
			"00110110",
			"01100011",
			"11001001",
			"10011100",
		],
	},
	{ name: "Bird's eye", rows: ["1000", "0101", "0010", "0101"] },
	{
		name: "Crepe",
		rows: [
			"11010010",
			"01101001",
			"10110100",
			"00101101",
			"10010110",
			"01001011",
			"10100101",
			"01011010",
		],
	},
	{ name: "Lace", rows: ["111010", "101010", "111010", "010111", "010101", "010111"] },
];

/** Those that show a figure of their own, which the plainer ones don't. */
const FIGURED = OWN_DRAFTS.filter(({ name }) => ["Waffle", "Rosepath", "Lace"].includes(name));

/** What a recipe draws its numbers from. */
interface IThrow {
	/** A whole number between two. */
	between: (low: number, high: number) => number;
	/** A share between two, to a hundredth. */
	share: (low: number, high: number) => number;
	pick: <T>(from: readonly T[]) => T;
	chance: (often: number) => boolean;
	/** A structure as a loom would make it. */
	draft: () => IDraft;
}

interface ILook {
	/** The colors it's best in, by their sets' names; any of the kind's own unless it says. */
	sets?: string[];
	/** Whether it's in those alone, never the colors any kind takes. */
	keepsSets?: boolean;
	/** Whether its colors stay in their order, where it matters which is last. */
	keepsOrder?: boolean;
	settings: Pick<TPattern, "variant" | "size"> &
		Partial<Pick<TPattern, "angle" | "stray" | "cellGap" | "hasLines">>;
	weave: Partial<TWeave>;
	/** Whether the structure makes a figure, which shows best in two colors far apart, one each way. */
	hasFigure?: boolean;
	/** How strongly light lies across it, where it's more or less than usual. */
	shine?: number;
}

/** Each comes as often as it's here. */
const LOOKS: ((thrown: IThrow) => ILook)[] = [
	// Broad ribbons, plain: few, and close in color.
	({ between, share, pick }) => ({
		sets: ["Linen", "Petticoat", "Graphite", "Lagoon", "Rattan", "Denim", "Shot silk"],
		settings: { variant: "plain", size: between(70, 190), cellGap: share(0.02, 0.09) },
		weave: {
			warpOrder: pick(["turns", "mixed", "single"]),
			warpRun: 1,
			splitsColors: false,
			depth: share(0.35, 0.7),
			depthReach: share(0.5, 1),
			roundness: share(0, 0.35),
			gloss: share(0.1, 0.3),
		},
		shine: share(0.3, 0.6),
	}),
	// A twill in two colors, one each way.
	({ between, share, pick }) => {
		const [overCount, underCount] = pick([
			[2, 2],
			[2, 2],
			[3, 1],
			[3, 3],
			[1, 2],
		] as const);

		return {
			settings: { variant: "twill", size: between(16, 60), cellGap: share(0.04, 0.16) },
			weave: {
				overCount,
				underCount,
				warpOrder: pick(["single", "turns", "turns"]),
				warpRun: between(1, 4),
				splitsColors: true,
				depth: share(0.3, 0.6),
				roundness: share(0.1, 0.6),
				gloss: share(0.1, 0.25),
			},
		};
	},
	// Houndstooth, and its larger and smaller kin: nothing but a twill and two colors by turns.
	({ between, pick, chance, share }) => {
		const count = pick([2, 2, 2, 3, 4]);

		return {
			sets: ["Newsprint", "Newsprint", "Denim", "Highland", "Petticoat", "Meadow"],
			settings: { variant: "twill", size: between(12, 34), cellGap: 0, stray: 0 },
			weave: {
				overCount: count,
				underCount: count,
				warpOrder: "turns",
				warpRun: count * 2,
				splitsColors: false,
				depth: chance(0.6) ? 0 : share(0.15, 0.3),
				gloss: 0,
			},
			shine: 0,
		};
	},
	// Checks: broad stripes both ways, their colors crossing.
	({ between, share, pick }) => ({
		sets: ["Newsprint", "Denim", "Petticoat", "Lagoon", "Meadow", "Market day", "Linen"],
		settings: { variant: pick(["plain", "twill"]), size: between(8, 20), cellGap: 0, stray: 0 },
		weave: {
			warpOrder: "turns",
			warpRun: between(4, 12),
			splitsColors: false,
			depth: share(0.1, 0.35),
			gloss: share(0, 0.1),
		},
	}),
	// Tartans.
	...Array.from(
		{ length: 2 },
		() =>
			({ between, share, pick }: IThrow): ILook => ({
				sets: ["Highland", "Highland", "Loom", "Market day", "Denim", "Newsprint", "Lagoon"],
				settings: { variant: "twill", size: between(6, 16), cellGap: 0, stray: 0 },
				weave: {
					warpOrder: "tartan",
					warpRun: pick([6, 8, 10, 12, 16]),
					splitsColors: false,
					depth: share(0.15, 0.4),
					gloss: share(0, 0.12),
				},
				shine: share(0, 0.2),
			}),
	),
	// Log cabin.
	({ between, share, chance }) => ({
		sets: ["Newsprint", "Denim", "Rattan", "Petticoat", "Graphite", "Shot silk"],
		settings: {
			variant: "plain",
			size: between(12, 38),
			cellGap: chance(0.6) ? 0 : 0.06,
			stray: 0,
		},
		weave: {
			warpOrder: "cabin",
			warpRun: between(3, 6),
			splitsColors: false,
			depth: chance(0.4) ? 0 : share(0.2, 0.45),
			gloss: share(0, 0.12),
		},
	}),
	// Herringbone.
	...Array.from(
		{ length: 2 },
		() =>
			({ between, share, pick }: IThrow): ILook => ({
				settings: { variant: "herringbone", size: between(14, 48), cellGap: share(0.03, 0.14) },
				weave: {
					turnEvery: pick([4, 6, 8, 10, 12]),
					warpOrder: pick(["single", "turns"]),
					warpRun: between(1, 4),
					splitsColors: true,
					depth: share(0.25, 0.6),
					roundness: share(0.1, 0.7),
					gloss: share(0.05, 0.25),
				},
			}),
	),
	// Diamonds.
	({ between, share, pick }) => {
		const count = pick([1, 2, 2, 3]);
		const weftOrder = pick(["same", "same", "turns", "fade"] as const);

		return {
			hasFigure: weftOrder === "same",
			settings: { variant: "diamond", size: between(10, 26), cellGap: share(0, 0.12) },
			weave: {
				overCount: count,
				underCount: pick([count, count + 1]),
				turnEvery: between(4, 11),
				warpOrder: "single",
				weftOrder,
				weftRun: between(2, 8),
				splitsColors: true,
				depth: share(0.2, 0.5),
			},
		};
	},
	// Satin, and what light does on it.
	({ between, share, pick }) => ({
		sets: ["Shot silk", "Shot silk", "Petticoat", "Lagoon", "Highland", "Loom", "Market day"],
		keepsSets: true,
		settings: { variant: "satin", size: between(10, 46), cellGap: share(0, 0.07) },
		weave: {
			overCount: pick([4, 4, 7, 7, 6]),
			underCount: 1,
			warpOrder: pick(["single", "fade", "turns"]),
			warpRun: between(1, 5),
			splitsColors: true,
			depth: share(0.3, 0.6),
			roundness: share(0.2, 0.7),
			gloss: share(0.15, 0.35),
		},
		shine: share(0.45, 0.8),
	}),
	// Baskets, and the ribs of an oxford.
	({ between, share, pick }) => {
		const [overCount, underCount] = pick([
			[2, 2],
			[2, 2],
			[3, 3],
			[2, 1],
			[4, 4],
			[4, 2],
		] as const);

		return {
			sets: ["Rattan", "Linen", "Loom", "Meadow", "Petticoat", "Market day"],
			settings: {
				variant: "basket",
				size: between(18, 56),
				cellGap: share(0.04, 0.14),
				stray: share(0, 0.45),
			},
			weave: {
				overCount,
				underCount,
				warpOrder: pick(["single", "mixed"]),
				splitsColors: true,
				depth: share(0.35, 0.65),
				roundness: share(0.2, 0.8),
				gloss: share(0.1, 0.25),
				fiberCount: pick([0, 0, 3, 5]),
			},
		};
	},
	// Woven by hand: straw and splints, no two alike.
	({ between, share, pick }) => ({
		sets: ["Rattan", "Rattan", "Linen", "Meadow", "Denim"],
		settings: {
			variant: pick(["plain", "twill", "twill", "herringbone"]),
			size: between(26, 90),
			cellGap: share(0.03, 0.1),
			stray: share(0.4, 0.8),
		},
		weave: {
			warpOrder: "mixed",
			warpRun: 1,
			splitsColors: false,
			depth: share(0.4, 0.7),
			roundness: share(0.1, 0.5),
			gloss: share(0.05, 0.2),
			fiberCount: between(4, 10),
		},
	}),
	// Chair cane.
	...Array.from(
		{ length: 2 },
		() =>
			({ between, share, pick }: IThrow): ILook => ({
				sets: ["Rattan", "Rattan", "Rattan", "Lagoon", "Newsprint", "Denim", "Meadow", "Petticoat"],
				settings: { variant: "cane", size: between(12, 44), cellGap: share(0, 0.2), stray: 0 },
				weave: {
					warpOrder: "single",
					splitsColors: pick([true, false]),
					depth: share(0.3, 0.6),
					roundness: share(0.1, 0.6),
					gloss: share(0.1, 0.3),
					fiberCount: pick([0, 0, 0, 2]),
				},
			}),
	),
	// Strands three ways.
	({ between, share, pick }) => ({
		settings: { variant: "hexagonal", size: between(16, 80), cellGap: share(0, 0.25), stray: 0 },
		weave: {
			warpOrder: pick(["single", "single", "turns"]),
			warpRun: between(1, 3),
			splitsColors: true,
			depth: share(0.3, 0.65),
			roundness: share(0, 0.5),
			gloss: share(0.1, 0.25),
		},
	}),
	// Cut free: pills and tiles rather than cloth.
	({ between, share, pick, chance }) => ({
		settings: {
			variant: pick(["herringbone", "herringbone", "twill", "basket", "diamond"]),
			size: between(14, 46),
			cellGap: share(0.14, 0.32),
			stray: 0,
		},
		weave: {
			tucksUnder: false,
			endRoundness: pick([1, 1, 0.5, 0]),
			turnEvery: between(4, 8),
			warpOrder: pick(["single", "turns", "mixed"]),
			warpRun: between(1, 3),
			splitsColors: chance(0.7),
			depth: chance(0.6) ? 0 : share(0.2, 0.45),
			roundness: share(0.2, 0.8),
			gloss: chance(0.6) ? 0 : 0.15,
		},
		shine: 0,
	}),
	// One color turning into another across the cloth: a loom's way, strand by strand, or blended,
	// which only suits colors with no gray between them.
	({ between, share, pick, chance }) => {
		const isFade = chance(0.5);

		return {
			sets: isFade
				? ["Loom", "Market day", "Denim", "Highland", "Lagoon", "Newsprint"]
				: ["Shot silk", "Shot silk", "Petticoat", "Lagoon", "Meadow"],
			keepsSets: true,
			settings: {
				variant: pick(["twill", "plain", "herringbone", "diamond"]),
				size: isFade ? between(9, 26) : between(12, 60),
				cellGap: share(0, 0.08),
			},
			weave: {
				warpOrder: isFade ? "fade" : "blend",
				warpRun: 1,
				splitsColors: false,
				depth: share(0.25, 0.5),
				gloss: share(0.05, 0.2),
			},
		};
	},
	// Figures only a loom makes: a draft thrown as it would be tied up on one, or a known one.
	...Array.from(
		{ length: 3 },
		() =>
			({ between, share, pick, chance, draft }: IThrow): ILook => ({
				hasFigure: true,
				settings: { variant: "own", size: between(9, 26), cellGap: share(0, 0.1), stray: 0 },
				weave: {
					ownDraft: chance(0.8) ? rowsOfDraft(draft()) : pick(FIGURED).rows,
					warpOrder: "single",
					splitsColors: true,
					depth: share(0.25, 0.5),
					roundness: share(0.2, 0.7),
				},
			}),
	),
	// Dyed along the strands: streaks of another color through one cloth.
	({ between, share, pick }) => ({
		sets: ["Denim", "Highland", "Loom", "Lagoon", "Market day", "Shot silk"],
		keepsSets: true,
		keepsOrder: true,
		settings: {
			variant: pick(["plain", "twill", "twill", "basket"]),
			size: between(16, 44),
			cellGap: share(0.04, 0.12),
		},
		weave: {
			warpOrder: "single",
			splitsColors: false,
			depth: share(0.35, 0.6),
			roundness: share(0.2, 0.5),
			gloss: share(0.1, 0.25),
			streaks: [
				{
					id: "s1",
					share: share(0.2, 0.6),
					strands: pick(["both", "both", "warp", "weft"]),
					length: between(3, 14),
					spacing: between(8, 34),
					softness: pick([0, 0, 0.6, 1]),
					colorFrom: "last",
					speed: 1,
				},
			],
		},
	}),
];

/** Mostly square to the picture, now and then on the slant, where a cloth reads as a braid. */
const ANGLES = [0, 0, 0, 0, 0, 0, 45, -45, 45, 30, -30, 15];

/** One of the colors, and of the rest the one least like it in lightness. */
const twoApart = (marks: string[], share: number) => {
	const first = marks[Math.floor(share * marks.length)];
	const apartFrom = (color: string) => Math.abs(lightnessOf(color) - lightnessOf(first));
	const second = marks.reduce((best, one) => (apartFrom(one) > apartFrom(best) ? one : best));

	return [first, second];
};

/** A thrown Weave as one of the looks, in one of its own color sets more often than not. */
export const withWeaveLook = <T extends TPatternLike>(
	thrown: T,
	sets: { name: string; colors: string[] }[],
	random: () => number,
): T => {
	const pick = <P>(from: readonly P[]) => from[Math.floor(random() * from.length)];
	const share = (low: number, high: number) =>
		Math.round((low + random() * (high - low)) * 100) / 100;
	const tools: IThrow = {
		pick,
		share,
		between: (low, high) => Math.round(low + random() * (high - low)),
		chance: (often) => random() < often,
		draft: () => randomDraft(random),
	};
	const [isOwn, turned] = [random() < 0.8, random()];
	const angle = pick(ANGLES);
	const look = pick(LOOKS)(tools);
	const names = look.sets ?? sets.map((set) => set.name);
	const set = sets.find((one) => one.name === pick(names)) ?? sets[0];
	const { colors } = set;
	const own = isOwn || look.keepsSets ? colors : thrown.colors;
	const marks = own.slice(1);
	// The colors go to other strands now and then: the ground stays what shows between them.
	const isTurned = turned < 0.35 && marks.length > 1 && !look.keepsOrder;
	const [shine] = thrown.weave.shines;

	return {
		...thrown,
		stray: share(0, 0.25),
		// Cane's holes only look as they do on a chair the right way up.
		angle: look.settings.variant === "cane" ? 0 : angle,
		colors: [
			own[0],
			...(look.hasFigure
				? twoApart(marks, turned)
				: isTurned
					? [...marks.slice(1), marks[0]]
					: marks),
		],
		...look.settings,
		weave: {
			...thrown.weave,
			// As every cloth starts, where its look says nothing of them.
			gloss: WeaveSchema.shape.gloss.parse(undefined),
			tucksUnder: true,
			weftOrder: "same",
			...look.weave,
			shines: [{ ...shine, strength: look.shine ?? shine.strength }],
		},
	};
};

type TPatternLike = Pick<TPattern, "stray" | "angle" | "colors" | "variant" | "size" | "weave">;
