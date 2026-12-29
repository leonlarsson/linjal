import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { type TThrows, throwsOf } from "../shared/throws";

import { MARBLING_STYLES, type TMarbling } from "./marblingSchema";
import { MARBLING } from "./marblingStyles";

type TLook = Partial<TMarbling>;

/** How the ink came to lie: some clean, most of them with a past. */
const LOOKS: [often: number, look: (throws: TThrows) => TLook][] = [
	[0.26, () => ({})],
	// Washed out, as in an old book.
	[
		0.2,
		({ between }) => ({
			bleed: between(0.08, 0.25),
			thinning: between(0.35, 0.9),
			unevenness: between(0.45, 0.95),
			patchSize: between(0.05, 0.35),
			rimStrength: between(0, 0.3),
			grainStrength: between(0, 0.3),
		}),
	],
	// Ink that dried slowly, dark along its edges.
	[
		0.18,
		({ between }) => ({
			rimStrength: between(0.4, 1),
			rimWidth: between(0.12, 0.42),
			bleed: between(0, 0.12),
			thinning: between(0, 0.4),
		}),
	],
	// Thick as paint.
	[
		0.18,
		({ between }) => ({
			relief: between(0.4, 1),
			reliefWidth: between(0.15, 0.6),
			lightAngle: Math.round(between(-170, -10)),
		}),
	],
	// Smoke: inks run into each other until only soft veils are left.
	[
		0.1,
		({ between }) => ({
			bleed: between(0.4, 0.9),
			thinning: between(0.2, 0.7),
			unevenness: between(0, 0.3),
		}),
	],
	[0.08, ({ between }) => ({ hollowShare: between(0.35, 1) })],
];

/** Something odd done to a sheet, now and then. */
const ODDITIES: ((throws: TThrows) => TLook)[] = [
	({ pick }) => ({ mirror: pick(["sides", "four", "ends"] as const) }),
	({ whole }) => ({ mirror: "four", swirlCount: whole(2, 6) }),
	({ between, whole }) => ({ foldStrength: between(0.2, 0.55), foldCount: whole(5, 22) }),
	({ between, whole }) => ({ sliced: between(0.08, 0.5), sliceCount: whole(4, 30) }),
	({ between, whole }) => ({ speckCount: whole(40, 220), speckSize: between(0.6, 1.8) }),
	({ between, whole }) => ({ swirlCount: whole(2, 8), swirlSize: between(0.8, 2.4) }),
	({ between, whole }) => ({ strokeCount: whole(2, 8), strokeWidth: between(0.6, 2) }),
	({ between }) => ({ crossPull: between(0.6, 1.7) }),
	({ between, pick }) => ({ pull: pick([-1, 1]) * between(1.6, 2.6) }),
	({ between, pick }) => ({ grip: pick([between(0, 0.4), between(1.8, 3)]) }),
	({ pick }) => ({ dropLayout: pick(["scattered", "rows", "bands", "rings"] as const) }),
	({ between }) => ({ stir: between(0.9, 2), stirLength: between(0.5, 1.6) }),
	({ between }) => ({ combGap: between(2, 3.6) }),
	({ between }) => ({ combGap: between(0.3, 0.55) }),
];

/** A throw: a style, how its ink came to lie, colors made for it, and at times something odd. */
export const marblingLook = <T extends TPatternSettings>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const throws = throwsOf(Math.floor(random() * 1e9));
	const { between, whole, pick, chance } = throws;
	const variant = pick(MARBLING_STYLES);
	const { layout, rings } = MARBLING[variant];
	const isFew = layout === "ring" || layout === "rings";
	let left = between(0, 1);
	const [, look] =
		LOOKS.find(([often]) => {
			left -= often;

			return left <= 0;
		}) ?? LOOKS[0];

	return {
		...thrown,
		variant,
		count: isFew
			? Math.round(rings * (layout === "ring" ? between(1, 4) : between(4, 11)))
			: layout === "grid"
				? Math.round(rings * between(6, 36))
				: whole(90, 280),
		size: isFew ? whole(34, 60) : whole(60, 125),
		angle: chance(0.55) ? 0 : pick([90, 45, 30, -30, -45, 15, -70]),
		colors: chance(0.9) ? pick(sets).colors : thrown.colors,
		marbling: {
			...thrown.marbling,
			bareShare: between(0.06, 0.45),
			pull: between(0.75, 1.35),
			combGap: between(0.65, 1.7),
			dropVariation: between(0.2, 0.9),
			stir: between(0, 0.6),
			...look(throws),
			...(chance(0.45) ? pick(ODDITIES)(throws) : {}),
			...(chance(0.15) ? pick(ODDITIES)(throws) : {}),
		},
	};
};
