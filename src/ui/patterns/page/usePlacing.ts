import { useEffect, useState } from "react";

import { allPlacedOf } from "#/doc/finishes/finishSettings";
import { unfinishedMarginOf } from "#/doc/finishes/finishSheet";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { pickedIn } from "#/doc/patterns/settings/itemLists";
import type { IPlacedList } from "#/doc/patterns/settings/items";
import { cropOf } from "#/doc/patterns/shared/crop";
import type { IPatternPicture } from "#/editor/patterns/patternLink";

import type { IPlacingOnPicture } from "../handles/PlaceHandles";
import type { IPicturePlaces } from "../settings/Placing";

interface IPlacingProps {
	picture: IPatternPicture;
	/** The settings as they are at the playhead. */
	shownSettings: TPatternSettings;
	/** Whether the picture is one pattern, large enough to place things on. */
	isAlone: boolean;
	isSimple: boolean;
	onStart: () => void;
	onChange: (settings: TPatternSettings) => void;
}

/** Hotspots, orbs and the like put on the picture itself, one list at a time. */
export const usePlacing = ({
	picture,
	shownSettings,
	isAlone,
	isSimple,
	onStart,
	onChange: changeSettings,
}: IPlacingProps) => {
	const { grid, settings } = picture;
	const [placingIn, setPlacingIn] = useState<IPlacedList["id"] | null>(null);
	const [pickedPlaceIds, setPickedPlaceIds] = useState<IPicturePlaces["pickedIds"]>({});
	const [addingToPicture, setAddingToPicture] = useState<string | null>(null);
	const placedList = grid.enabled
		? undefined
		: allPlacedOf(shownSettings, picture).find((one) => one.id === placingIn);
	const pickPlace = (list: IPlacedList["id"], id: string) =>
		setPickedPlaceIds((ids) => ({ ...ids, [list]: id }));

	useEffect(() => {
		setPlacingIn(null);
	}, [grid.enabled, settings.kind, isSimple]);

	const pickedPlace =
		placedList && pickedIn(placedList.items, pickedPlaceIds[placedList.id] ?? null);
	// What a click adds: what was chosen for it, else another like the one picked.
	const adding = addingToPicture ?? pickedPlace?.addedAs ?? null;
	const placing: IPlacingOnPicture | undefined =
		placedList && isAlone
			? {
					list: placedList,
					// A finish is on all of the picture, its margin too where it's filled.
					margin: placedList.isOnWhole ? unfinishedMarginOf(shownSettings) : shownSettings.margin,
					crop: placedList.isOnWhole ? null : cropOf(shownSettings),
					pickedId: pickedPlaceIds[placedList.id] ?? null,
					onPick: (id) => pickPlace(placedList.id, id),
					adding,
					onAddingChange: setAddingToPicture,
					onAdd: (x, y) => {
						if ((placedList.count ?? placedList.items.length) < placedList.most) {
							const { patch, id } = placedList.withAdded(
								{ x, y },
								adding ?? undefined,
								pickedPlace?.id,
							);
							changeSettings({ ...shownSettings, ...patch });
							pickPlace(placedList.id, id);
						}
					},
					onMove: (id, x, y) =>
						changeSettings({ ...shownSettings, ...placedList.withMoved(id, x, y) }),
					onRemove: (id) => changeSettings({ ...shownSettings, ...placedList.without(id) }),
					onTip: (id, size, tip) =>
						changeSettings({ ...shownSettings, ...placedList.withTip?.(id, size, tip) }),
					onEnd: (id, x, y) =>
						changeSettings({ ...shownSettings, ...placedList.withEndAt?.(id, x, y) }),
					onDone: () => setPlacingIn(null),
				}
			: undefined;

	const places: IPicturePlaces = {
		placingIn: placing ? placing.list.id : null,
		onPlacingIn: (list) => {
			setPlacingIn(list);
			// In a land it starts with another like the one picked.
			setAddingToPicture((what) => (list === "things" ? null : what));

			if (list) {
				onStart();
			}
		},
		pickedIds: pickedPlaceIds,
		onPick: pickPlace,
	};

	return { placingIn, placing, places, pickPlace, endPlacing: () => setPlacingIn(null) };
};
