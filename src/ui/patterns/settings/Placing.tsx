import { type ReactNode, useState } from "react";

import { pickedIn } from "#/doc/patterns/settings/itemLists";
import { type IItemList, type IPlacedList } from "#/doc/patterns/settings/items";
import { type TOwnSetting } from "#/doc/patterns/settings/kinds";
import { type TPatternSettings } from "#/editor/commands/patterns";
import { Button, Menu, MenuItem, MenuPopup, MenuTrigger, OwnedFields, Tooltip } from "#/ui/kit";

import { type IOrbsProps } from "./lists/RidgelineLists";
import { ItemFields, PickList, PickRow, withItem } from "./PickList";

import styles from "./PatternSettings.module.css";

/** The same for one of the lists. */
interface IListPlaces {
	isOn: boolean;
	onToggle: (isOn: boolean) => void;
	pickedId: string | null;
	onPick: (id: string) => void;
}

export const placesOfList = (
	places: IPicturePlaces | undefined,
	id: IPlacedList["id"],
): IListPlaces | undefined =>
	places && {
		isOn: places.placingIn === id,
		onToggle: (isOn) => places.onPlacingIn(isOn ? id : null),
		pickedId: places.pickedIds[id] ?? null,
		onPick: (picked) => places.onPick(id, picked),
	};

interface IPlacingButtonsProps {
	/** One with a place for each has the button that puts them on the picture. */
	list: IItemList | IPlacedList;
	/** What adding one does, as the button's tooltip. */
	hint: string;
	/** Placing them on the picture itself, where there's a picture to place them on. */
	places?: IListPlaces;
	onAdd: (what?: string) => void;
}

/** The buttons of a list of things placed on the picture: one more, and placing them there by hand. */
export const PlacingButtons = ({ list, hint, places, onAdd }: IPlacingButtonsProps) => {
	const isFull = (list.count ?? list.items.length) >= list.most;
	const name = list.name.toLowerCase();
	const { adds = [{ value: "", label: name, hint: undefined }] } = list;
	const fullReason = `${list.most} ${list.names.toLowerCase()} at most`;
	const isInMenu = adds.length > 2 || (adds.length > 1 && !!list.addsFromMenu);

	return (
		<>
			{isInMenu && !isFull ? (
				// More of them than fit side by side: one button, and the choice in its menu.
				<Menu>
					<MenuTrigger
						button={{ icon: "plus", size: "sm" }}
						tooltip={hint}
					>{`Add ${name}`}</MenuTrigger>

					<MenuPopup>
						{adds.map((one) => (
							<MenuItem
								key={one.value}
								label={one.label}
								description={one.hint}
								onClick={() => onAdd(one.value)}
							/>
						))}
					</MenuPopup>
				</Menu>
			) : isInMenu ? (
				<Button size="sm" icon="plus" disabled disabledReason={fullReason}>
					{`Add ${name}`}
				</Button>
			) : (
				<div className={styles.adds}>
					{adds.map(({ value, label }) => {
						const addButton = (
							<Button
								key={value}
								size="sm"
								icon="plus"
								disabled={isFull}
								disabledReason={fullReason}
								aria-label={`Add ${label.toLowerCase()}`}
								onClick={() => onAdd(value || undefined)}
							>
								{list.adds ? label : `Add ${label}`}
							</Button>
						);

						return isFull ? (
							addButton
						) : (
							<Tooltip key={value} label={hint}>
								{addButton}
							</Tooltip>
						);
					})}
				</div>
			)}

			{"withMoved" in list && (
				<Button
					size="sm"
					icon={places?.isOn ? "check" : "target"}
					disabled={!places}
					disabledReason="Works on the patterns page, for one pattern"
					aria-label={`${places?.isOn ? "Done placing" : "Place on picture"}, ${list.names.toLowerCase()}`}
					onClick={() => places?.onToggle(!places.isOn)}
				>
					{places?.isOn ? "Done placing" : "Place on picture"}
				</Button>
			)}
		</>
	);
};

/** Which one of such a list is picked: the picture's too, where they're placed on it. */
export const usePickedPlace = (places?: IListPlaces) => {
	const [ownPickedId, setOwnPickedId] = useState<string | null>(null);

	return places
		? { pickedId: places.pickedId, setPickedId: places.onPick }
		: { pickedId: ownPickedId, setPickedId: setOwnPickedId };
};

export interface IPlacedListProps {
	settings: TPatternSettings;
	/** The size of the picture they're in, for those the seed lays out by it. */
	picture?: { width: number; height: number };
	list: IPlacedList;
	places?: IListPlaces;
	keyOf: (path: string, name: string) => ReactNode;
	onChange: (patch: Partial<TPatternSettings>) => void;
}

/** One of a list left out of the picture for now, or back in it: then nothing is said of it. */
export const shownOrNot = <T extends { isHidden?: boolean }>(item: T, isShown: boolean): T => {
	const { isHidden: _, ...rest } = item;

	return isShown ? (rest as T) : { ...item, isHidden: true };
};

interface IPlacedRowsProps<T extends { id: string; isPlaced?: boolean; isHidden?: boolean }>
	extends Pick<IOrbsProps, "places" | "isFolded" | "keyOf" | "onChange"> {
	list: IItemList;
	items: T[];
	/** Where they are in the settings: `ridgelines.landforms`. */
	path: string;
	itemSettings: TOwnSetting<T>[];
	/** What adding one does, as the button's tooltip. */
	hint: string;
	nameOf: (item: T) => string;
	/** What's said of one after its name. */
	textOf: (item: T) => string;
	sampleOf: (item: T) => ReactNode;
	/** What one's color is on Auto, where that goes by which one it is. */
	autoColorOf?: (item: T) => string;
	/** The pattern they're in, for settings of theirs that may do nothing because of the rest of it. */
	whole?: TPatternSettings;
	/** Which one is picked, where the picture has several handles to each. */
	idOf?: (pickedId: string) => string;
	/** Fields of the one picked besides its settings, under them. */
	moreOf?: (item: T, name: string, onChange: (item: T) => void) => ReactNode;
	/** What the list is of, where that isn't plain from what's above it. */
	label?: string;
	/** Whether each can be turned off for a while. */
	canHide?: boolean;
	onItemsChange: (items: T[]) => void;
}

/** Things placed on the picture whose order means nothing, as a list, and the settings of the one picked. */
export const PlacedRows = <T extends { id: string; isPlaced?: boolean; isHidden?: boolean }>({
	items,
	path,
	itemSettings,
	list,
	hint,
	places,
	isFolded,
	nameOf,
	textOf,
	sampleOf,
	autoColorOf,
	whole,
	idOf = (id) => id,
	moreOf,
	canHide = false,
	label,
	keyOf,
	onChange,
	onItemsChange,
}: IPlacedRowsProps<T>) => {
	const { pickedId: pickedHandle, setPickedId } = usePickedPlace(places);
	const pickedId = pickedHandle && idOf(pickedHandle);
	const changeItem = (next: T) =>
		onItemsChange(withItem(items, "isPlaced" in next ? { ...next, isPlaced: true } : next));
	const last = pickedIn(items, pickedId);
	const picked = isFolded && !places?.isOn && last?.id !== pickedId ? undefined : last;

	return (
		<PickList
			label={label}
			keywords={items.length === 0 ? itemSettings.map((one) => one.name).join(" ") : ""}
			holdsStill={places?.isOn}
			add={
				<PlacingButtons
					list={list}
					hint={hint}
					places={places}
					onAdd={(what) => {
						const { patch, id } = list.withAdded(undefined, what);
						onChange(patch);
						setPickedId(id);
					}}
				/>
			}
		>
			{items.map((item, place) => {
				const name = `${nameOf(item)} ${place + 1}`;

				return (
					<OwnedFields
						key={item.id}
						name={name}
						owner={
							<PickRow
								name={name}
								sample={sampleOf(item)}
								text={`${place + 1}: ${[nameOf(item), textOf(item)].filter(Boolean).join(" · ")}`}
								isPicked={item === picked}
								onPick={() => setPickedId(item.id)}
								isShown={!item.isHidden}
								onShow={canHide ? (isShown) => changeItem(shownOrNot(item, isShown)) : undefined}
								onRemove={
									items.length > (list.least ?? 0)
										? () => onChange(list.without(item.id))
										: undefined
								}
							/>
						}
					>
						{item === picked && (
							<ItemFields
								name={name.toLowerCase()}
								path={path}
								item={picked}
								settings={itemSettings
									.filter((one) => !isFolded || !one.isUnderAll)
									.map((one) =>
										one.type === "color" && autoColorOf
											? { ...one, autoColor: autoColorOf(picked) }
											: one,
									)}
								whole={whole}
								keyOf={keyOf}
								onChange={changeItem}
							/>
						)}

						{item === picked && moreOf?.(picked, name.toLowerCase(), changeItem)}
					</OwnedFields>
				);
			})}
		</PickList>
	);
};

/**
 * Placing hotspots, peaks or orbs on the picture: which list's are being placed, if any, and which
 * one of each list is picked, here and there.
 */
export interface IPicturePlaces {
	placingIn: IPlacedList["id"] | null;
	onPlacingIn: (list: IPlacedList["id"] | null) => void;
	pickedIds: Partial<Record<IPlacedList["id"], string>>;
	onPick: (list: IPlacedList["id"], id: string) => void;
}
