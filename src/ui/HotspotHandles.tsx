import { useHotkeys } from "@tanstack/react-hotkeys";
import { type PointerEvent, useRef } from "react";

import { MOST_HOTSPOTS } from "#/doc/patternOwnSettings";
import { boxInsideMargin } from "#/doc/patterns";
import type { TPatternSettings } from "#/editor/patterns";
import type { TVec } from "#/lib/math";

import { Button } from "./kit";

import styles from "./HotspotHandles.module.css";

/** Hotspots placed by clicking the picture, while the mode for it is on. */
export interface IHotspotPlacing {
	settings: TPatternSettings;
	pickedId: string | null;
	onPick: (id: string) => void;
	/** Where in the picture a hotspot goes, as shares of what's inside its margin. */
	onAdd: (x: number, y: number) => void;
	onMove: (id: string, x: number, y: number) => void;
	onRemove: (id: string) => void;
	onDone: () => void;
}

/** How far a handle is dragged, in px, before it moves: a click only picks it. */
const DRAG_START = 3;

interface IPlacingBarProps {
	/** What a click or a drag on the picture does now. */
	words: string;
	onDone: () => void;
}

/** What the pointer does while something is placed on the picture, over it, and the way out. */
export const PlacingBar = ({ words, onDone }: IPlacingBarProps) => (
	<div className={styles.bar}>
		<span className={styles.words}>{words}</span>

		<Button size="sm" icon="check" onClick={onDone}>
			Done
		</Button>
	</div>
);

/** What placing hotspots says of itself. */
export const placingWordsOf = ({ settings }: IHotspotPlacing) =>
	settings.heat.points.length < MOST_HOTSPOTS
		? "Click the picture to add a hotspot. Drag one to move it."
		: `That's ${MOST_HOTSPOTS} hotspots, the most there can be. Drag one to move it.`;

interface IHotspotHandlesProps {
	placing: IHotspotPlacing;
	/** The whole picture's size, which its margin is measured in. */
	width: number;
	height: number;
}

/** Where a place in the picture is, as shares of what's inside its margin; null outside that. */
export const shareInPicture = (
	{ margin }: Pick<TPatternSettings, "margin">,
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

/** A handle on each placed hotspot, numbered as its list is, laid over the picture. */
export const HotspotHandles = ({ placing, width, height }: IHotspotHandlesProps) => {
	const { settings, onPick, onMove } = placing;
	const { points } = settings.heat;
	// As in the list: the one picked there, else the last.
	const picked = points.find((point) => point.id === placing.pickedId) ?? points.at(-1);
	const { box } = boxInsideMargin({ minX: 0, minY: 0, maxX: width, maxY: height }, settings.margin);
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
			options: { enabled: !!picked, meta: { name: "Remove hotspot" } },
		})),
	]);
	const move = (event: PointerEvent<HTMLButtonElement>, id: string) => {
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
		const kept = (share: number) => Math.min(Math.max(share, 0), 1);
		onMove(id, kept(grabbed.at[0] + by[0] / room.width), kept(grabbed.at[1] + by[1] / room.height));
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
			{points.map((point, place) => (
				<button
					key={point.id}
					type="button"
					className={styles.handle}
					style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }}
					aria-label={`Hotspot ${place + 1} on the picture`}
					aria-pressed={point === picked}
					onClick={() => onPick(point.id)}
					onPointerDown={(event) => {
						event.currentTarget.setPointerCapture(event.pointerId);
						drag.current = {
							from: [event.clientX, event.clientY],
							at: [point.x, point.y],
							moved: false,
						};
						onPick(point.id);
					}}
					onPointerMove={(event) => move(event, point.id)}
					onPointerUp={drop}
					onPointerCancel={drop}
				>
					{place + 1}
				</button>
			))}
		</div>
	);
};
