import { useHotkeys } from "@tanstack/react-hotkeys";
import { type PointerEvent, useEffect, useRef, useState } from "react";

import { pickedIn } from "#/doc/patterns/settings/itemLists";
import { type IPlacedItem, type IPlacedList } from "#/doc/patterns/settings/items";
import { placeSeenAt, seenAt, type TCrop } from "#/doc/patterns/shared/crop";
import { boxInsideMargin } from "#/doc/patterns/sizes";
import { clamp, type TVec } from "#/lib/math";
import {
	Button,
	Menu,
	MenuPopup,
	MenuRadioGroup,
	MenuRadioItem,
	MenuTrigger,
	Segmented,
	useArrows,
	useKeepsFocus,
} from "#/ui/kit";

import styles from "./PlaceHandles.module.css";

/**
 * A pattern's hotspots, peaks, orbs, shapes, warps, rosettes and ribbons or a city's parks placed by
 * clicking the picture, while the mode for it is on.
 */
export interface IPlacingOnPicture {
	list: IPlacedList;
	/** The pattern's margin: a place is a share of what's inside it. */
	margin: number;
	/** How the pattern is cropped in the picture: its places are where they're seen now. */
	crop: TCrop | null;
	pickedId: string | null;
	onPick: (id: string) => void;
	onAdd: (x: number, y: number) => void;
	/** What a click adds, where there's more than one thing it could. */
	adding: string | null;
	onAddingChange: (what: string) => void;
	onEnd: (id: string, x: number, y: number) => void;
	onTip: (id: string, size: { width: number; height: number }, tip: number) => void;
	onMove: (id: string, x: number, y: number) => void;
	onRemove: (id: string) => void;
	onDone: () => void;
}

/** How far one press of an arrow key moves a handle, as a share of what's inside the margin. */
export const KEY_STEP = 0.005;

/** How far a handle is dragged, in px, before it moves: a click only picks it. */
export const DRAG_START = 3;

/** How near a handle a press takes it, in px, where several lie so close that they cover each other. */
const HANDLE_REACH = 12;

/** How many things a click can add are shown side by side: more are in a menu. */
const MOST_SIDE_BY_SIDE = 6;

interface IPlacingBarProps {
	placing: IPlacingOnPicture;
}

/** What a click does while things are placed, over the picture, and the way out. */
export const PlacingBar = ({ placing }: IPlacingBarProps) => {
	const { list, adding, onAddingChange, onDone } = placing;
	const adds = list.adds?.filter((one) => !one.isEverywhere);
	const added = adds?.find((one) => one.value === adding) ?? adds?.[0];
	const name = (added?.itemName ?? added?.label ?? list.name).toLowerCase();
	const howToMove = list.withEndAt
		? `Drag one to move it, or the diamond to bend its ${list.tipName?.toLowerCase()} elsewhere.`
		: list.withTip
			? `Drag one to move it, or the diamond to change its ${list.tipName?.toLowerCase()}.`
			: "Drag one to move it.";

	return (
		<div className={styles.bar}>
			<span className={styles.words}>
				{(list.count ?? list.items.length) < list.most
					? `Click the picture to add a ${name}. ${howToMove}`
					: list.least === list.most
						? howToMove
						: `That's ${list.most} ${list.names.toLowerCase()}, the most there can be. ${howToMove}`}
			</span>

			{adds && added && adds.length > MOST_SIDE_BY_SIDE && (
				<Menu>
					<MenuTrigger label={`A click adds: ${added.label}`} button={{ icon: "plus" }}>
						{added.label}
					</MenuTrigger>

					<MenuPopup align="end">
						<MenuRadioGroup value={added.value} onValueChange={onAddingChange}>
							{adds.map(({ value, label }) => (
								<MenuRadioItem key={value} value={value} label={label} />
							))}
						</MenuRadioGroup>
					</MenuPopup>
				</Menu>
			)}

			{adds && added && adds.length <= MOST_SIDE_BY_SIDE && (
				<Segmented
					label="A click adds"
					size="bar"
					value={added.value}
					options={adds}
					onChange={onAddingChange}
				/>
			)}

			<Button icon="check" onClick={onDone}>
				Done
			</Button>
		</div>
	);
};

/** How far from where a thing stands its tip's handle is at the least, in px: closer, and one hides the other. */
const LEAST_ARM = 34;

interface IDrag {
	id: string;
	from: TVec;
	at: TVec;
	moved: boolean;
	/** What a press that doesn't move picks: the next one there, where the picked one covers others. */
	under: string | null;
}

interface IPlaceHandlesProps {
	placing: IPlacingOnPicture;
	/** The whole picture's size, which its margin is measured in. */
	width: number;
	height: number;
}

/**
 * Which place of the pattern is seen at a place in the picture, as shares of what's inside its
 * margin; null outside that.
 */
export const shareInPicture = (
	{ margin, crop }: Pick<IPlacingOnPicture, "margin" | "crop">,
	size: { width: number; height: number },
	[x, y]: TVec,
): TVec | null => {
	const { box } = boxInsideMargin(
		{ minX: 0, minY: 0, maxX: size.width, maxY: size.height },
		margin,
	);
	const share: TVec = [
		(x - box.minX) / (box.maxX - box.minX),
		(y - box.minY) / (box.maxY - box.minY),
	];
	const inside = { width: box.maxX - box.minX, height: box.maxY - box.minY };

	return share.every((one) => one >= 0 && one <= 1) ? placeSeenAt(crop, inside, share) : null;
};

/** What an item is called on the picture: with its number in the list, unless it's the only one. */
export const calledOf = (list: IPlacedList, item: IPlacedItem) => {
	const name = item.name ?? list.name;
	const isAlone = list.items.filter((one) => (one.name ?? list.name) === name).length === 1;

	return isAlone ? name : `${name} ${list.items.indexOf(item) + 1}`;
};

/** A handle on each thing placed, laid over the picture: a dot, and what it is once it's pointed at or picked. */
export const PlaceHandles = ({ placing, width, height }: IPlaceHandlesProps) => {
	const { list, margin, crop, onPick, onMove } = placing;
	// As in the list: the one picked there, else the last.
	const picked = pickedIn(list.items, placing.pickedId);
	const { box } = boxInsideMargin({ minX: 0, minY: 0, maxX: width, maxY: height }, margin);
	const drag = useRef<IDrag | null>(null);
	const [pointedId, setPointedId] = useState<string | null>(null);
	useHotkeys([
		{ hotkey: "Escape", callback: placing.onDone, options: { meta: { name: "Done placing" } } },
		...(["Delete", "Backspace"] as const).map((hotkey) => ({
			hotkey,
			callback: () => {
				if (picked) {
					placing.onRemove(picked.id);
				}
			},
			options: {
				enabled: !!picked,
				meta: { name: `Remove ${(picked?.name ?? list.name).toLowerCase()}` },
			},
		})),
	]);
	const size = { width: box.maxX - box.minX, height: box.maxY - box.minY };
	const standOf = (item: IPlacedItem) => item.standIn?.(size) ?? item.y;
	const placeOf = (item: IPlacedItem): TVec => [item.x, standOf(item)];
	const seen = (place: TVec) => seenAt(crop, size, place);
	/** The place that's seen so much further on, in shares of the picture, kept in the pattern. */
	const movedOn = (place: TVec, [dx, dy]: TVec): TVec => {
		const [x, y] = seen(place);
		const [nextX, nextY] = placeSeenAt(crop, size, [x + dx, y + dy]);

		return [clamp(nextX, 0, 1), clamp(nextY, 0, 1)];
	};
	const isOnShow = (item: IPlacedItem) =>
		!crop || seen(placeOf(item)).every((share) => share >= 0 && share <= 1);
	const pickedStand = picked ? standOf(picked) : 0;
	const pickedAt = seen(picked ? placeOf(picked) : [0, 0]);
	const tipDown = picked?.tipIn?.(size);
	const tip = picked && (picked.end ?? (tipDown === undefined ? null : [picked.x, tipDown]));
	const [along, down] =
		picked && tip
			? [
					(seen([tip[0], tip[1]])[0] - pickedAt[0]) * size.width,
					(seen([tip[0], tip[1]])[1] - pickedAt[1]) * size.height,
				]
			: [0, 0];
	const reach = Math.hypot(along, down);
	/** Which way from where the picked one stands its tip's handle is: up, for one with no height at all. */
	const [armX, armY] = reach > 0 ? [along / reach, down / reach] : [0, -1];
	/** How far off that handle is, which is a little past a tip that's near, as a share of one side of the picture. */
	const armOf = (side: number) => `max(${(reach / side) * 100}%, ${LEAST_ARM}px)`;
	/** Its name is over it, unless there's no room or its tip is there. */
	const isNamedUnder = (item: IPlacedItem) => {
		const [, stand] = seen(placeOf(item));

		return stand < 0.1 || (stand < 0.93 && item === picked && !!tip && armY < 0);
	};
	/** The handles a press reaches, the nearest first. */
	const reachedBy = (event: PointerEvent<HTMLButtonElement>) => {
		const room = event.currentTarget.parentElement?.getBoundingClientRect();

		if (!room) {
			return [];
		}

		return list.items
			.filter((item) => !item.isEverywhere && isOnShow(item))
			.map((item) => {
				const [across, down] = seen(placeOf(item));
				const x = room.left + across * room.width - event.clientX;
				const y = room.top + down * room.height - event.clientY;

				return { item, away: Math.hypot(x, y) };
			})
			.filter(({ away }) => away <= HANDLE_REACH)
			.sort((a, b) => a.away - b.away)
			.map(({ item }) => item);
	};
	const grab = (event: PointerEvent<HTMLButtonElement>, own: IPlacedItem) => {
		event.currentTarget.setPointerCapture(event.pointerId);
		const reached = reachedBy(event);
		const isHeld = !!picked && reached.includes(picked);
		// The picked one is dragged from under others too; a click goes on to the next one there.
		const item = isHeld ? picked : (reached[0] ?? own);
		drag.current = {
			id: item.id,
			from: [event.clientX, event.clientY],
			at: [item.x, standOf(item)],
			moved: false,
			under: isHeld ? reached[(reached.indexOf(item) + 1) % reached.length].id : null,
		};
		onPick(item.id);
	};
	const move = (event: PointerEvent<HTMLButtonElement>, isTip = false) => {
		const grabbed = drag.current;
		const room = event.currentTarget.parentElement?.getBoundingClientRect();

		if (!grabbed || !room) {
			setPointedId(isTip ? null : (reachedBy(event)[0]?.id ?? null));

			return;
		}

		const { id, at } = grabbed;
		const by: TVec = [event.clientX - grabbed.from[0], event.clientY - grabbed.from[1]];

		if (!grabbed.moved && Math.hypot(...by) < DRAG_START) {
			return;
		}

		grabbed.moved = true;
		const share: TVec = [by[0] / room.width, by[1] / room.height];

		if (isTip && !list.withEndAt) {
			const [x, y] = seen(at);
			placing.onTip(id, size, placeSeenAt(crop, size, [x + share[0], y + share[1]])[1]);

			return;
		}

		(isTip ? placing.onEnd : onMove)(id, ...movedOn(at, share));
	};
	const drop = () => {
		const dropped = drag.current;
		drag.current = null;

		if (dropped?.under && !dropped.moved) {
			onPick(dropped.under);
		}
	};
	const letGo = () => {
		drag.current = null;
	};
	const handles = useRef<HTMLDivElement>(null);
	useArrows(handles, {
		name: `Move ${list.name.toLowerCase()}`,
		onMove: (dx, dy, event) => {
			if (!picked) {
				return;
			}

			const by: TVec = [dx * KEY_STEP, dy * KEY_STEP];

			if (tip && (event.target as Element).matches("[data-tip]")) {
				if (list.withEndAt) {
					placing.onEnd(picked.id, ...movedOn([tip[0], tip[1]], by));
				} else {
					placing.onTip(picked.id, size, tip[1] + dy * KEY_STEP);
				}

				return;
			}

			onMove(picked.id, ...movedOn([picked.x, pickedStand], by));
		},
	});
	useKeepsFocus(handles, "button");
	// Done from the keyboard, it goes back to the button that began it.
	useEffect(() => {
		const opener = document.activeElement;

		return () => {
			if (opener instanceof HTMLElement && document.activeElement === document.body) {
				opener.focus();
			}
		};
	}, []);

	return (
		<div
			ref={handles}
			className={styles.handles}
			style={{
				left: `${(box.minX / width) * 100}%`,
				top: `${(box.minY / height) * 100}%`,
				width: `${((box.maxX - box.minX) / width) * 100}%`,
				height: `${((box.maxY - box.minY) / height) * 100}%`,
			}}
		>
			{list.items.map((item, place) =>
				item.isEverywhere || !isOnShow(item) ? null : (
					<button
						key={item.id}
						type="button"
						className={styles.handle}
						data-list={list.id}
						style={{
							left: `${seen(placeOf(item))[0] * 100}%`,
							top: `${seen(placeOf(item))[1] * 100}%`,
						}}
						aria-label={`${item.name ?? list.name} ${place + 1} on the picture`}
						aria-pressed={item === picked}
						data-pointed={item.id === pointedId || undefined}
						aria-description="The arrow keys move it."
						onClick={(event) => {
							// By the keyboard: a press has picked already.
							if (event.detail === 0) {
								onPick(item.id);
							}
						}}
						// Reached with Tab it's picked too: the arrow keys and Delete are about the picked
						// one. A press may have picked another, that lies under this one.
						onFocus={(event) => {
							if (event.currentTarget.matches(":focus-visible")) {
								onPick(item.id);
							}
						}}
						onPointerDown={(event) => grab(event, item)}
						onPointerMove={(event) => move(event)}
						onPointerLeave={() => setPointedId(null)}
						onPointerUp={drop}
						onPointerCancel={letGo}
					>
						<span
							className={styles.name}
							data-side={
								seen(placeOf(item))[0] < 0.12
									? "right"
									: seen(placeOf(item))[0] > 0.88
										? "left"
										: undefined
							}
							data-under={isNamedUnder(item) || undefined}
						>
							{calledOf(list, item)}
						</span>
					</button>
				),
			)}

			{picked && tip && isOnShow(picked) && (
				<>
					<span
						className={styles.stem}
						style={{
							left: `${pickedAt[0] * 100}%`,
							top: `${pickedAt[1] * 100}%`,
							width: armOf(size.width),
							transform: `rotate(${Math.atan2(armY, armX)}rad)`,
						}}
					/>

					<button
						type="button"
						className={styles.tip}
						data-tip=""
						data-goes={list.withEndAt ? "anywhere" : "up-and-down"}
						aria-description={
							list.withEndAt ? "The arrow keys move it." : "The up and down arrow keys move it."
						}
						style={{
							left: `calc(${pickedAt[0] * 100}% + ${armX} * ${armOf(size.width)})`,
							top: `calc(${pickedAt[1] * 100}% + ${armY} * ${armOf(size.height)})`,
						}}
						aria-label={`${picked.tipName ?? list.tipName} of ${(picked.name ?? list.name).toLowerCase()} ${list.items.indexOf(picked) + 1}`}
						onPointerDown={(event) => {
							event.currentTarget.setPointerCapture(event.pointerId);
							drag.current = {
								id: picked.id,
								from: [event.clientX, event.clientY],
								at: [tip[0], tip[1]],
								moved: false,
								under: null,
							};
						}}
						onPointerMove={(event) => move(event, true)}
						onPointerUp={drop}
						onPointerCancel={letGo}
					/>
				</>
			)}
		</div>
	);
};
