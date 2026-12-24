import { useHotkeys } from "@tanstack/react-hotkeys";
import { type PointerEvent, useRef } from "react";

import { type IPlacedList, pickedIn } from "#/doc/patternOwnSettings";
import { boxInsideMargin } from "#/doc/patterns";
import type { TVec } from "#/lib/math";

import { Button, Menu, MenuItem, MenuPopup, MenuTrigger, Segmented } from "./kit";

import styles from "./PlaceHandles.module.css";

/** A pattern's hotspots, peaks, orbs, shapes or warps placed by clicking the picture, while the mode for it is on. */
export interface IPlacingOnPicture {
	list: IPlacedList;
	/** The pattern's margin: a place is a share of what's inside it. */
	margin: number;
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

/** How far a handle is dragged, in px, before it moves: a click only picks it. */
const DRAG_START = 3;

/** So many choices of what a click adds stand side by side on a phone; more are in a menu. */
const MOST_SIDE_BY_SIDE = 4;

interface IPlacingBarProps {
	placing: IPlacingOnPicture;
}

/** What a click does while things are placed, over the picture, and the way out. */
export const PlacingBar = ({ placing }: IPlacingBarProps) => {
	const { list, adding, onAddingChange, onDone } = placing;
	const adds = list.adds?.filter((one) => !one.isEverywhere);
	const added = adds?.find((one) => one.value === adding) ?? adds?.[0];
	const name = (added?.label ?? list.name).toLowerCase();
	const howToMove = list.withEndAt
		? `Drag one to move it, or the diamond to bend its ${list.tipName?.toLowerCase()} elsewhere.`
		: list.withTip
			? `Drag one to move it, or the diamond to change its ${list.tipName?.toLowerCase()}.`
			: "Drag one to move it.";
	return (
		<div className={styles.bar}>
			<span className={styles.words}>
				{list.items.length < list.most
					? `Click the picture to add a ${name}. ${howToMove}`
					: `That's ${list.most} ${list.names.toLowerCase()}, the most there can be. ${howToMove}`}
			</span>

			{adds && added && adds.length > MOST_SIDE_BY_SIDE && (
				<Menu>
					<MenuTrigger button={{ icon: "plus", size: "sm" }} tooltip="What a click adds">
						{added.label}
					</MenuTrigger>

					<MenuPopup>
						{adds.map(({ value, label }) => (
							<MenuItem key={value} label={label} onClick={() => onAddingChange(value)} />
						))}
					</MenuPopup>
				</Menu>
			)}

			{adds && added && adds.length <= MOST_SIDE_BY_SIDE && (
				<Segmented
					label="A click adds"
					size="sm"
					value={added.value}
					options={adds}
					onChange={onAddingChange}
				/>
			)}

			<Button size="sm" icon="check" onClick={onDone}>
				Done
			</Button>
		</div>
	);
};

interface IPlaceHandlesProps {
	placing: IPlacingOnPicture;
	/** The whole picture's size, which its margin is measured in. */
	width: number;
	height: number;
}

/** Where a place in the picture is, as shares of what's inside its margin; null outside that. */
export const shareInPicture = (
	margin: number,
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
	return share.every((one) => one >= 0 && one <= 1) ? share : null;
};

/** A handle on each thing placed, numbered as its list is, laid over the picture. */
export const PlaceHandles = ({ placing, width, height }: IPlaceHandlesProps) => {
	const { list, margin, onPick, onMove } = placing;
	// As in the list: the one picked there, else the last.
	const picked = pickedIn(list.items, placing.pickedId);
	const { box } = boxInsideMargin({ minX: 0, minY: 0, maxX: width, maxY: height }, margin);
	const drag = useRef<{ from: TVec; at: TVec; moved: boolean } | null>(null);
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
	const tipDown = picked?.tipIn?.(size);
	const tip = picked && (picked.end ?? (tipDown === undefined ? null : [picked.x, tipDown]));
	const move = (event: PointerEvent<HTMLButtonElement>, id: string, isTip = false) => {
		const grabbed = drag.current;
		const room = event.currentTarget.parentElement?.getBoundingClientRect();
		if (!grabbed || !room) {
			return;
		}
		const by: TVec = [event.clientX - grabbed.from[0], event.clientY - grabbed.from[1]];
		if (!grabbed.moved && Math.hypot(...by) < DRAG_START) {
			return;
		}
		grabbed.moved = true;
		if (isTip && !list.withEndAt) {
			placing.onTip(id, size, grabbed.at[1] + by[1] / room.height);
			return;
		}
		const kept = (share: number) => Math.min(Math.max(share, 0), 1);
		const [x, y] = [grabbed.at[0] + by[0] / room.width, grabbed.at[1] + by[1] / room.height];
		(isTip ? placing.onEnd : onMove)(id, kept(x), kept(y));
	};
	const drop = () => {
		drag.current = null;
	};
	return (
		<div
			className={styles.handles}
			style={{
				left: `${(box.minX / width) * 100}%`,
				top: `${(box.minY / height) * 100}%`,
				width: `${((box.maxX - box.minX) / width) * 100}%`,
				height: `${((box.maxY - box.minY) / height) * 100}%`,
			}}
		>
			{list.items.map((item, place) =>
				item.isEverywhere ? null : (
					<button
						key={item.id}
						type="button"
						className={styles.handle}
						data-list={list.id}
						style={{ left: `${item.x * 100}%`, top: `${item.y * 100}%` }}
						aria-label={`${item.name ?? list.name} ${place + 1} on the picture`}
						aria-pressed={item === picked}
						onClick={() => onPick(item.id)}
						onPointerDown={(event) => {
							event.currentTarget.setPointerCapture(event.pointerId);
							drag.current = {
								from: [event.clientX, event.clientY],
								at: [item.x, item.y],
								moved: false,
							};
							onPick(item.id);
						}}
						onPointerMove={(event) => move(event, item.id)}
						onPointerUp={drop}
						onPointerCancel={drop}
					>
						{place + 1}
					</button>
				),
			)}

			{picked && tip && (
				<>
					<svg className={styles.stem} aria-hidden="true">
						<line
							x1={`${picked.x * 100}%`}
							y1={`${picked.y * 100}%`}
							x2={`${tip[0] * 100}%`}
							y2={`${tip[1] * 100}%`}
						/>
					</svg>

					<button
						type="button"
						className={styles.tip}
						data-goes={list.withEndAt ? "anywhere" : "up-and-down"}
						style={{ left: `${tip[0] * 100}%`, top: `${tip[1] * 100}%` }}
						aria-label={`${list.tipName} of ${(picked.name ?? list.name).toLowerCase()} ${list.items.indexOf(picked) + 1}`}
						onPointerDown={(event) => {
							event.currentTarget.setPointerCapture(event.pointerId);
							drag.current = {
								from: [event.clientX, event.clientY],
								at: [tip[0], tip[1]],
								moved: false,
							};
						}}
						onPointerMove={(event) => move(event, picked.id, true)}
						onPointerUp={drop}
						onPointerCancel={drop}
					/>
				</>
			)}
		</div>
	);
};
