import type { ISize } from "#/lib/size";

import { patternKindOf, variantOf } from "./kinds/kinds";
import type { TBox } from "./kinds/kindTypes";
import type { TPatternSettings } from "./patternSchema";
import { sizeFor } from "./shared/parts";
import { isRepeating } from "./shared/repeats";

/** The smallest size that still changes a pattern in a picture this large, 0 where any does. */
export const finestSizeIn = (settings: TPatternSettings, { width, height }: ISize) => {
	const { cellsPerSquare, finestSize } = patternKindOf(settings.kind);
	const whole = { minX: 0, minY: 0, maxX: width, maxY: height };
	const { box } = boxInsideMargin(whole, isRepeating(settings) ? 0 : settings.margin);

	return (
		finestSize?.({ ...settings, box, variant: variantOf(settings) }) ??
		(cellsPerSquare ? sizeFor(box, 0, cellsPerSquare) : 0)
	);
};

/** What any kind's size goes between, unless its entry says otherwise. */
export const SIZE_LIMITS: [number, number] = [6, 300];

/**
 * What a pattern's size goes between in its slider and on its picture: from the first step that
 * still changes something. A size kept from before may be smaller, and draws what the least does.
 */
export const sizeRangeIn = (settings: TPatternSettings, picture: ISize): [number, number] => {
	const { sizeRange, sizeStep = 1 } = patternKindOf(settings.kind);
	const [least, most] = sizeRange ?? SIZE_LIMITS;
	const finest = Math.ceil(finestSizeIn(settings, picture) / sizeStep - 1e-6) * sizeStep;
	const from = Math.max(least, finest);

	// A huge picture's finest can be past what's usual: there's still room over it.
	return [from, Math.max(most, from * 2)];
};

/**
 * The box a pattern is made for: its own with the margin off it all round, which never takes more
 * than leaves something to fill, and the margin as that left it.
 */
export const boxInsideMargin = (whole: TBox, wanted: number) => {
	const { minX, minY, maxX, maxY } = whole;
	const margin = Math.min(wanted, (maxX - minX) / 2 - 1, (maxY - minY) / 2 - 1);
	const box =
		margin > 0
			? { minX: minX + margin, minY: minY + margin, maxX: maxX - margin, maxY: maxY - margin }
			: whole;

	return { box, margin };
};
