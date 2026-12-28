import { rectShape } from "../makers";
import type { TPattern } from "../patterns/patternSchema";
import { isRepeating } from "../patterns/shared/repeats";
import type { TShape } from "../schema/shape";

/**
 * The sheet a pattern's finishes are on: the last shape of its group, a box that draws nothing
 * itself and says what's done to everything under it (`shape.finish`, `doc/finishes/index.ts`).
 */

/** How far in from its edge a pattern's finishes begin: past what's left empty of its margin. */
export const unfinishedMarginOf = ({
	margin,
	marginPaint,
	borders,
}: Pick<TPattern, "margin" | "marginPaint" | "borders">) =>
	margin <= 0 || marginPaint
		? 0
		: margin - borders.reduce((most, { offset }) => Math.max(most, Math.min(offset, margin)), 0);

/** What a pattern's finishes lie over: all of it, or no further than what's drawn of an empty margin. */
const finishedBox = (pattern: TPattern): TPattern["box"] => {
	const { box } = pattern;
	const empty = Math.min(
		unfinishedMarginOf(pattern),
		(box.maxX - box.minX) / 2,
		(box.maxY - box.minY) / 2,
	);

	return {
		minX: box.minX + empty,
		minY: box.minY + empty,
		maxX: box.maxX - empty,
		maxY: box.maxY - empty,
	};
};

export const finishSheetOver = (
	{ minX, minY, maxX, maxY }: TPattern["box"],
	finishes: TPattern["finishes"],
	colors: string[],
	rest: { id: string; groupId?: string },
): TShape => {
	const sheet = rectShape(minX, minY, maxX - minX, maxY - minY, {
		name: "Finish",
		isLocked: true,
		finish: { finishes, colors: [...new Set(colors)].slice(0, 64) },
		...rest,
	});

	return {
		...sheet,
		fill: null,
		stroke: { ...sheet.stroke, enabled: false },
		// The very finishes it's given: one ink's may say what a moving picture is at rest.
		finish: sheet.finish && { ...sheet.finish, finishes },
	};
};

/**
 * The sheet a pattern's own finishes are on, or null when it has none. It's told of the colors as
 * they're set and not as they've turned: the inks a misprint has mustn't change while they turn.
 */
export const finishSheetOf = (
	pattern: TPattern,
	rest: { id: string; groupId?: string },
): TShape | null =>
	// A tile that repeats has none, as it has no border: light and folds would end where copies meet.
	pattern.finishes.length === 0 || isRepeating(pattern)
		? null
		: finishSheetOver(finishedBox(pattern), pattern.finishes, pattern.colors, rest);

/** What the sheet of finishes over a pattern's group goes by, unless it's kept from before. */
export const finishIdOf = (groupId: string) => `${groupId}-finish`;

/** A pattern just made, with the sheet its finishes are on, if it has any. */
export const withFinishSheet = <T extends { shapes: TShape[]; groups: { id: string }[] }>(
	made: T,
	pattern: TPattern,
): T => {
	const top = made.groups.at(0);
	const sheet =
		top && made.shapes.length > 0
			? finishSheetOf(pattern, { id: finishIdOf(top.id), groupId: top.id })
			: null;

	return sheet ? { ...made, shapes: [...made.shapes, sheet] } : made;
};

/** Whether two patterns are the same but for their finishes, so only the sheet has to be made again. */
export const isSameUnfinished = (one: TPattern, other: TPattern) => {
	const plain = ({ finishes: _, ...rest }: TPattern) => JSON.stringify(rest);

	return one === other || plain(one) === plain(other);
};
