import { unfinishedMarginOf } from "#/doc/finishes/finishSheet";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import type { IPlacedItem, IPlacedList } from "#/doc/patterns/settings/items";
import { cropOf, placeSeenAt, seenAt } from "#/doc/patterns/shared/crop";
import { isRepeating } from "#/doc/patterns/shared/repeats/whyNoRepeat";
import { boxInsideMargin } from "#/doc/patterns/sizes";
import { add, type TVec } from "#/lib/math";
import type { ISize } from "#/lib/size";

/** Goes from a place in a pattern, as shares of its box, to where it's seen in the room, and back. */
export const gripPlaces = (
	settings: TPatternSettings,
	picture: ISize,
	area: ISize & { left: number; top: number },
) => {
	const whole = { minX: 0, minY: 0, maxX: picture.width, maxY: picture.height };
	/** What places are shares of, for a list or for the pattern itself: what's inside the margin. */
	const boxOf = (list?: IPlacedList) => {
		const margin = isRepeating(settings)
			? 0
			: list?.isOnWhole
				? unfinishedMarginOf(settings)
				: settings.margin;
		const { box } = boxInsideMargin(whole, margin);

		return {
			left: box.minX,
			top: box.minY,
			width: box.maxX - box.minX,
			height: box.maxY - box.minY,
		};
	};
	const insideOf = (list?: IPlacedList) => {
		const { left, top, width, height } = boxOf(list);
		const shownAt = area.width / picture.width;

		return {
			left: area.left + left * shownAt,
			top: area.top + top * shownAt,
			width: width * shownAt,
			height: height * shownAt,
		};
	};
	// Cropped, the pattern's places are where they're seen now.
	// What's on the whole picture isn't.
	const crop = cropOf(settings);
	const cropFor = (list?: IPlacedList) => (list?.isOnWhole ? null : crop);
	const placeOf = (place: TVec, list?: IPlacedList): TVec => {
		const inside = insideOf(list);
		const [x, y] = seenAt(cropFor(list), boxOf(list), place);

		return [inside.left + x * inside.width, inside.top + y * inside.height];
	};
	const shareOf = ([x, y]: TVec, list?: IPlacedList): TVec => {
		const inside = insideOf(list);
		const seen: TVec = [(x - inside.left) / inside.width, (y - inside.top) / inside.height];

		return placeSeenAt(cropFor(list), boxOf(list), seen);
	};
	/** A place moved by so much of the picture, as it's seen: across is across, however it's turned. */
	const nudged = (place: TVec, by: TVec, list?: IPlacedList): TVec => {
		const size = boxOf(list);

		return placeSeenAt(cropFor(list), size, add(seenAt(cropFor(list), size, place), by));
	};
	/** Whether a place is in the picture, and not in what of the pattern is outside it. */
	const isOnShow = (place: TVec, list?: IPlacedList) =>
		!cropFor(list) ||
		seenAt(cropFor(list), boxOf(list), place).every((share) => share >= 0 && share <= 1);
	const standOf = (list: IPlacedList, item: IPlacedItem): TVec => [
		item.x,
		item.standIn?.(boxOf(list)) ?? item.y,
	];

	return { insideOf, placeOf, shareOf, nudged, isOnShow, standOf };
};
