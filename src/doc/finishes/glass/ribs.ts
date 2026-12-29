import type { TVec } from "#/lib/math";

/** What one rib of glass does, `u` being from -1 to 1 across it. */
export type TRibShape = "round" | "wave" | "flat";

const RIB_SEES = 2.4;

/** How far from its own place anything is seen at most, in ribs. */
export const SEEN_AWAY: Record<TRibShape, number> = { round: 1.95, wave: 0.8, flat: 1.2 };

/** Where on the picture a place in a rib shows, from its middle in rib widths. */
export const SEEN: Record<TRibShape, (u: number) => number> = {
	round: (u) => Math.sin((u * Math.PI) / 2) * RIB_SEES,
	// Rolls on from one rib to the next without an edge.
	wave: (u) => u / 2 + Math.sin(u * Math.PI) * 0.8,
	flat: (u) => u * RIB_SEES * 0.7,
};

const SHINE_AT = -0.35;

export const shineAt = (u: number) => Math.exp(-(((u - SHINE_AT) / 0.24) ** 2));

export const shadeAt = (u: number) => Math.abs(u) ** 7;

/** Ribs that don't run straight: from side to side as they go, or in rings round places. */
export interface IRibWay {
	reach: number;
	long: number;
	rings: TVec[];
}

/** How far to the side ribs are, so far along them. */
export const swingAt = ({ reach, long }: Pick<IRibWay, "reach" | "long">, along: number) => {
	const turn = (along / long) * Math.PI * 2;

	return reach * (Math.sin(turn) + 0.35 * Math.sin(turn * 2.3 + 1.7));
};

/** `swingAt()` never gives more of `reach` than this. */
export const MOST_SWING = 1.35;
