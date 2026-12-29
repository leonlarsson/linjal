import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { hundredths } from "#/lib/math";

import { type TThrows, throwsOf } from "../shared/throws";

import { FoldedSchema, type TFolded, type TFoldedStyle } from "./foldedSchema";

type TLook = Partial<TFolded>;

/** What a style asks for besides its screens. */
export const STYLE_LOOKS: Record<TFoldedStyle, TLook> = {
	screen: {},
	accordion: { above: 0.3 },
	rows: { above: 0.24 },
	carousel: { above: 0.4 },
	scroll: { above: 0.42 },
	book: { above: 0.4 },
	ribbon: { above: 0.4 },
	stairs: { above: 0.4 },
	tower: { above: 0.3, solidity: 0.85 },
	village: { above: 0.36, solidity: 1 },
	crossing: { above: 0.45 },
	maze: { above: 0.5, solidity: 0.7 },
};

const STYLED = [...new Set(Object.values(STYLE_LOOKS).flatMap(Object.keys))] as (keyof TFolded)[];

/** One with a style's own look in place of the last one's. */
export const withFoldedStyle = <T extends Pick<TPatternSettings, "variant" | "folded">>(
	settings: T,
	variant: string,
): T => {
	const usual = FoldedSchema.parse({});
	const [last, next] = [settings.variant, variant].map(
		(one) => STYLE_LOOKS[one as TFoldedStyle] ?? {},
	);
	const back = Object.fromEntries(
		STYLED.filter((key) => key in last).map((key) => [key, usual[key]]),
	);

	return { ...settings, variant, folded: { ...settings.folded, ...back, ...next } };
};

/** Things that change how all of it looks, one or two of them to a throw. */
const TWISTS: ((throws: TThrows) => TLook)[] = [
	// Caught while it folds up.
	({ whole, between, pick }) => ({
		echoCount: whole(3, 9),
		echoStrength: between(0.35, 0.7),
		echoFold: pick([-1, 1]) * between(0.15, 0.5),
		echoShift: between(0, 0.04),
		echoAngle: pick([-90, 90, 0, -45, 180]),
	}),
	// The same, sliding away.
	({ whole, between }) => ({
		echoCount: whole(4, 12),
		echoStrength: between(0.3, 0.6),
		echoFold: 0,
		echoShift: between(0.04, 0.12),
		echoAngle: between(-180, 180),
	}),
	// Glass of the colors.
	({ between }) => ({ tint: between(0.18, 0.6) }),
	({ between }) => ({ tint: between(0.6, 1), edgeWidth: between(0, 0.8) }),
	// Paper.
	({ between }) => ({ solidity: between(0.75, 1) }),
	// Lines alone, that run out.
	({ between }) => ({ taper: between(0.5, 1), fillWidth: between(1.2, 2.4) }),
	({ between }) => ({ edgeWidth: 0, fillWidth: between(1, 1.8) }),
	// Lines round the middle.
	({ between, whole }) => ({ middleStrength: between(0.7, 1), middleCount: whole(1, 5) }),
	// Close by.
	({ between }) => ({ perspective: between(0.3, 0.8) }),
	// Broad edges.
	({ between }) => ({ edgeWidth: between(2, 4.5) }),
];

/** What a poor print leaves of it. */
const PRINTS: ((throws: TThrows) => TLook)[] = [
	({ between }) => ({ misprint: between(0.15, 0.6) }),
	({ between }) => ({ washed: between(0.4, 1), wear: between(0.3, 0.7) }),
	({ between }) => ({ shake: between(0.3, 1), wear: between(0.2, 0.6) }),
	({ between }) => ({ misprint: between(0.1, 0.3), wear: between(0.4, 0.8) }),
];

/** A throw with its style's look, a twist or two, and colors made for it. */
export const foldedLook = <T extends TPatternSettings>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const throws = throwsOf(Math.floor(random() * 1e9));
	const { pick, chance, between } = throws;
	const { colors } = pick(sets);
	const style = STYLE_LOOKS[thrown.variant as TFoldedStyle] ?? {};
	const look: TLook = {
		...style,
		above: Math.max((style.above ?? 0.42) + between(-0.22, 0.24), 0.08),
		folded: chance(0.4) ? between(0.6, 1.4) : 1,
		...(chance(0.75) ? pick(TWISTS)(throws) : {}),
		...(chance(0.3) ? pick(TWISTS)(throws) : {}),
		...(chance(0.5) ? pick(PRINTS)(throws) : {}),
	};
	const inked = chance(0.88) ? colors : thrown.colors;

	// In one ink, copies on copies soon come to a black block.
	if (inked.length === 2) {
		look.echoCount = Math.min(look.echoCount ?? 0, 4);
		look.echoStrength = 0.3;
	}

	return {
		...thrown,
		colors: inked,
		folded: {
			...thrown.folded,
			...Object.fromEntries(
				Object.entries(look).map(([key, value]) => [
					key,
					typeof value === "number" ? hundredths(value) : value,
				]),
			),
		},
	};
};
