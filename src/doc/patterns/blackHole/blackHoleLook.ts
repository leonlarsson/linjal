import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { hundredths } from "#/lib/math";

import { type TThrows, throwsOf } from "../shared/throws";

import {
	BLACK_HOLE_SKIES,
	BlackHoleSchema,
	type TBlackHole,
	type TBlackHoleScene,
} from "./blackHoleSchema";

type TLook = Partial<TBlackHole>;

/** What a style asks for besides its holes. */
export const SCENE_LOOKS: Record<TBlackHoleScene, TLook> = {
	horizon: {},
	halo: { lopsided: 0.6, streaks: 0.65, ringContrast: 0.6 },
	closeUp: { ringCount: 40, diskFade: 0.3, streakLength: 0.8 },
	pair: {},
	swarm: { ringCount: 12 },
	storm: {
		armCount: 3,
		armStrength: 0.85,
		armWinding: 1.4,
		ringContrast: 0.2,
		streaks: 0.6,
		lopsided: 0.4,
	},
	jets: { haze: 0.25 },
	torn: {
		armCount: 1,
		armStrength: 1,
		armWinding: 1.1,
		ringContrast: 0.15,
		streaks: 0.7,
		diskFade: 0.12,
		lopsided: 0.45,
	},
	lens: { sky: "stripes", haze: 0 },
	rings: {
		bend: 0,
		lopsided: 0.15,
		ringCount: 34,
		ringContrast: 0.9,
		streaks: 0.08,
		diskFade: 0.05,
		thickness: 0.9,
	},
};

/** The settings some style changes, put back before another's are put in. */
const STYLED = [
	...new Set(Object.values(SCENE_LOOKS).flatMap(Object.keys)),
] as (keyof TBlackHole)[];

/** One with a style's own look in place of the last one's. */
export const withScene = <T extends Pick<TPatternSettings, "variant" | "blackHole">>(
	settings: T,
	variant: string,
): T => {
	const usual = BlackHoleSchema.parse({});
	const [last, next] = [
		SCENE_LOOKS[settings.variant as TBlackHoleScene] ?? {},
		SCENE_LOOKS[variant as TBlackHoleScene] ?? {},
	];
	const back = Object.fromEntries(
		STYLED.filter((key) => key in last).map((key) => [key, usual[key]]),
	);

	return { ...settings, variant, blackHole: { ...settings.blackHole, ...back, ...next } };
};

/** Things that change how all of it looks, one or two of them to a throw. */
const TWISTS: ((throws: TThrows) => TLook)[] = [
	// Light that's hardly bent, or bent far more than it is.
	({ pick, between }) => ({ bend: pick([between(0.3, 0.7), between(1.3, 2)]) }),
	// A few broad rings with dark between them.
	({ whole, between }) => ({
		ringCount: whole(4, 10),
		ringContrast: between(0.8, 1),
		streaks: between(0, 0.3),
	}),
	// Light that travels out in rings.
	({ whole, between }) => ({ waveCount: whole(3, 12), waveStrength: between(0.5, 1) }),
	// Arms.
	({ whole, between, pick }) => ({
		armCount: whole(1, 6),
		armStrength: between(0.5, 1),
		armWinding: pick([-1, 1]) * between(0.6, 2.4),
	}),
	// Smooth as glass.
	({ between }) => ({ streaks: 0, ringContrast: between(0, 0.25), diskFade: between(0.4, 0.9) }),
	// Torn to threads.
	({ between, whole }) => ({
		streaks: 1,
		streakLength: between(0.1, 0.4),
		ringCount: whole(30, 60),
	}),
	// Burnt out.
	({ between }) => ({ brightness: between(1.9, 3.2), haze: between(0.3, 0.8) }),
	// One side alone.
	({ between }) => ({ lopsided: between(1.3, 2) }),
];

/** What a poor signal leaves of it. */
const SIGNALS: ((throws: TThrows) => TLook)[] = [
	({ between }) => ({ slip: between(0.15, 0.7), lostRows: between(0, 0.3) }),
	({ between, pick }) => ({
		ghostStrength: between(0.4, 0.9),
		ghostShift: pick([-1, 1]) * between(0.02, 0.09),
	}),
	({ between }) => ({ washed: between(0.4, 1), noise: between(0.15, 0.35) }),
	({ between }) => ({ lostRows: between(0.2, 0.6), washed: between(0.1, 0.5) }),
];

/** A throw with its style's look, a twist or two, and colors made for it. */
export const blackHoleLook = <T extends TPatternSettings>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const throws = throwsOf(Math.floor(random() * 1e9));
	const { pick, chance, between } = throws;
	const { colors } = pick(sets);
	const scene = thrown.variant as TBlackHoleScene;
	const twist = chance(0.6) ? pick(TWISTS)(throws) : {};
	const signal = chance(0.45) ? pick(SIGNALS)(throws) : {};
	const sky =
		scene === "lens"
			? pick(BLACK_HOLE_SKIES.filter((one) => one !== "none" && one !== "stars"))
			: scene === "swarm"
				? pick(["stars", "stars", "cloud", "none"] as const)
				: pick([...BLACK_HOLE_SKIES, "stars", "stars", "stars", "cloud", "none"] as const);
	const isPatterned = sky !== "stars" && sky !== "cloud";
	const look: TLook = {
		...SCENE_LOOKS[scene],
		...(scene === "rings" ? {} : twist),
		...signal,
		sky,
		skyStrength: isPatterned && scene !== "lens" ? between(0.12, 0.4) : between(0.5, 1),
		skyScale: between(0.6, 1.8),
		skyAngle: isPatterned ? pick([0, 0, 90, 45, -30, 15]) : 0,
	};

	// Small ones are lost in coarse specks, and large ones take more of them than they need.
	const most = scene === "swarm" ? 3 : scene === "pair" || scene === "jets" ? 4 : 6;

	return {
		...thrown,
		size: hundredths(Math.min(thrown.size * (scene === "closeUp" ? 1.4 : 1), most)),
		colors: chance(0.85) ? colors : thrown.colors,
		blackHole: {
			...thrown.blackHole,
			...Object.fromEntries(
				Object.entries(look).map(([key, value]) => [
					key,
					typeof value === "number" ? hundredths(value) : value,
				]),
			),
		},
	};
};
