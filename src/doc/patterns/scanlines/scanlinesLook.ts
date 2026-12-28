import { type TPatternSettings } from "#/doc/patterns/patternSchema";
import { throwsOf } from "#/doc/patterns/shared/throws";
import { isAlike } from "#/lib/isAlike";
import { clamp } from "#/lib/math";

import { screenOfStyle, styleOf, THROWN_STYLES, TUBE } from "./scanlinesStyles";

/** A throw with its screen, its colors and what's on it picked to go together. */
export const scanlinesLook = <T extends TPatternSettings>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const { between, pick, chance } = throwsOf(Math.floor(random() * 1e9));
	const variant = pick(THROWN_STYLES);
	const { sizes, colors: own, screen: brought } = styleOf(variant);
	const suited =
		brought.strokeLayout === "over" ? sets.filter(({ colors }) => !isAlike(colors, TUBE)) : sets;
	const screen = screenOfStyle(variant);
	const colors = chance(0.42) || suited.length === 0 ? own : pick(suited).colors;

	return {
		...thrown,
		variant,
		colors,
		size: pick(sizes),
		scanlines: {
			...thrown.scanlines,
			...styleOf(variant).screen,
			bands: screen.bands.map((band) => ({
				...band,
				y: between(0.3, 1),
				height: between(0.25, 0.6),
				strength: between(0.35, 0.75),
			})),
			faults: screen.faults.map((fault) => ({
				...fault,
				y: clamp(fault.y + between(-0.16, 0.16), 0, 1),
				height: between(0.05, 0.22),
				slide: between(0.05, 0.2) * (chance(0.5) ? 1 : -1),
				tear: between(0.2, 1),
			})),
		},
	};
};
