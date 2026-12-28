import { type TPatternSettings } from "#/editor/commands/patterns";
import { round } from "#/lib/math";

import { LINE_STYLES } from "./lineChoices";

/** The most colours a pattern is made from, unless its kind takes more. */
export const MOST_COLORS = 6;

/**
 * The shares after a change to the colours' list, made the same way (moved, removed), or left
 * empty while they're all alike.
 */
export const sharesFor = (shares: number[], count: number, change: (list: number[]) => number[]) =>
	shares.length === 0 ? [] : change(Array.from({ length: count }, (_, i) => shares[i] ?? 1));

/** The picture's size where nobody says: a common screen's. */
export const PICTURE_SIZE = { width: 1920, height: 1080 };

/** How many of something are in the picture, as a folded section says it. */
export const countInWords = (count: number) => (count === 0 ? "None" : `${count} in the picture`);

/** What a folded Frame says: its margin and how many borders. */
export const frameInWords = ({ margin, borders }: TPatternSettings) =>
	[
		...(margin > 0 ? [`${round(margin, 1)} px`] : []),
		...(borders.length > 0
			? [borders.length === 1 ? "1 border" : `${borders.length} borders`]
			: []),
	].join(", ") || "None";

/** What folded lines say: how they're drawn and how wide. */
export const linesInWords = ({ lineStyle, lineWidth }: TPatternSettings) =>
	`${LINE_STYLES.find(({ value }) => value === lineStyle)?.label}, ${round(lineWidth, 1)} px`;

export const inPercent = (share: number) => Math.round(share * 100);

export const shareText = (key: string) => (item: object) =>
	`${inPercent((item as Record<string, number>)[key])}%`;

/** Where a line goes with another hotspot at one end; its other end picked there, the two change places. */
export const withEnd = (pointIds: string[], end: number, id: string) =>
	pointIds.map((one, i) => (i === end ? id : one === id ? pointIds[end] : one));
