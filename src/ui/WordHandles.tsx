import { useHotkeys } from "@tanstack/react-hotkeys";
import { type PointerEvent, useRef } from "react";

import { boxInsideMargin } from "#/doc/patterns";
import { boxOfWord } from "#/doc/patternWords";
import type { TPatternWord } from "#/doc/schema";
import type { TPatternSettings } from "#/editor/patterns";
import type { TVec } from "#/lib/math";

import styles from "./WordHandles.module.css";

/** Words moved and resized on the picture itself, while the mode for it is on. */
export interface IWordPlacing {
	settings: TPatternSettings;
	pickedId: string | null;
	onPick: (id: string) => void;
	onChange: (id: string, patch: Partial<TPatternWord>) => void;
	onDone: () => void;
}

/** How far a word is dragged, in px, before it moves: a click only picks it. */
const DRAG_START = 3;
/** The least and the most of the picture a word can take, as its size field allows. */
const SIZES = { min: 0.05, max: 2 };
/** How far a word moves by an arrow key, as a share of the picture; with Shift, ten times that. */
const NUDGE = 0.005;

/** A share kept short, as the fields write them. */
const rounded = (share: number) => Math.round(share * 1000) / 1000;

interface IWordHandlesProps {
	placing: IWordPlacing;
	/** The whole picture's size, which its margin is measured in. */
	width: number;
	height: number;
}

/** A box round each word on the picture, to drag it by, with a corner that resizes it about its middle. */
export const WordHandles = ({ placing, width, height }: IWordHandlesProps) => {
	const { settings, onPick, onChange } = placing;
	const { box } = boxInsideMargin({ minX: 0, minY: 0, maxX: width, maxY: height }, settings.margin);
	const words = settings.words.flatMap((word) => {
		const at = boxOfWord(word, box);
		return at ? [{ word, at }] : [];
	});
	const picked = (words.find(({ word }) => word.id === placing.pickedId) ?? words[0])?.word;
	const room = useRef<HTMLDivElement>(null);
	const drag = useRef<{ from: TVec; word: TPatternWord; moved: boolean } | null>(null);
	const nudge = (x: number, y: number) => {
		if (picked) {
			onChange(picked.id, { x: rounded(picked.x + x), y: rounded(picked.y + y) });
		}
	};
	useHotkeys([
		{ hotkey: "Escape", callback: placing.onDone, options: { meta: { name: "Done moving" } } },
		...(
			[
				["ArrowLeft", -1, 0],
				["ArrowRight", 1, 0],
				["ArrowUp", 0, -1],
				["ArrowDown", 0, 1],
			] as const
		).flatMap(([hotkey, x, y]) => [
			{
				hotkey,
				callback: () => nudge(x * NUDGE, y * NUDGE),
				options: { meta: { name: "Move word" } },
			},
			{
				hotkey: `Shift+${hotkey}` as const,
				callback: () => nudge(x * NUDGE * 10, y * NUDGE * 10),
				options: { meta: { name: "Move word further" } },
			},
		]),
	]);
	const grab = (event: PointerEvent<HTMLElement>, word: TPatternWord) => {
		event.stopPropagation();
		event.currentTarget.setPointerCapture(event.pointerId);
		drag.current = { from: [event.clientX, event.clientY], word, moved: false };
		onPick(word.id);
	};
	const move = (event: PointerEvent<HTMLElement>) => {
		const grabbed = drag.current;
		const bounds = room.current?.getBoundingClientRect();
		if (!grabbed || !bounds) {
			return;
		}
		const by: TVec = [event.clientX - grabbed.from[0], event.clientY - grabbed.from[1]];
		if (!grabbed.moved && Math.hypot(...by) < DRAG_START) {
			return;
		}
		grabbed.moved = true;
		const { word } = grabbed;
		const kept = (share: number) => rounded(Math.min(Math.max(share, -0.5), 1.5));
		onChange(word.id, {
			x: kept(word.x + by[0] / bounds.width),
			y: kept(word.y + by[1] / bounds.height),
		});
	};
	/** The corner stays under the pointer: as many times as far from the middle, as many times as large. */
	const resize = (event: PointerEvent<HTMLElement>) => {
		event.stopPropagation();
		const grabbed = drag.current;
		const bounds = room.current?.getBoundingClientRect();
		if (!grabbed || !bounds) {
			return;
		}
		const { word } = grabbed;
		const middle: TVec = [bounds.left + word.x * bounds.width, bounds.top + word.y * bounds.height];
		const reach = (x: number, y: number) => Math.hypot(x - middle[0], y - middle[1]);
		const times = reach(event.clientX, event.clientY) / Math.max(reach(...grabbed.from), 1);
		onChange(word.id, {
			size: rounded(Math.min(Math.max(word.size * times, SIZES.min), SIZES.max)),
		});
	};
	const drop = () => {
		drag.current = null;
	};
	return (
		<div
			ref={room}
			className={styles.room}
			style={{
				left: `${(box.minX / width) * 100}%`,
				top: `${(box.minY / height) * 100}%`,
				width: `${((box.maxX - box.minX) / width) * 100}%`,
				height: `${((box.maxY - box.minY) / height) * 100}%`,
			}}
		>
			{words.map(({ word, at }) => (
				// biome-ignore lint/a11y/useSemanticElements: a button can't hold the corner's own
				<div
					key={word.id}
					role="button"
					tabIndex={0}
					className={styles.word}
					aria-label={`${word.text.trim()} on the picture`}
					aria-pressed={word === picked}
					style={{
						left: `${((at.minX - box.minX) / (box.maxX - box.minX)) * 100}%`,
						top: `${((at.minY - box.minY) / (box.maxY - box.minY)) * 100}%`,
						width: `${((at.maxX - at.minX) / (box.maxX - box.minX)) * 100}%`,
						height: `${((at.maxY - at.minY) / (box.maxY - box.minY)) * 100}%`,
						rotate: `${word.rotation}deg`,
					}}
					onFocus={() => onPick(word.id)}
					onPointerDown={(event) => grab(event, word)}
					onPointerMove={move}
					onPointerUp={drop}
					onPointerCancel={drop}
				>
					{word === picked && (
						<span
							className={styles.corner}
							data-corner=""
							onPointerDown={(event) => grab(event, word)}
							onPointerMove={resize}
							onPointerUp={drop}
							onPointerCancel={drop}
						/>
					)}
				</div>
			))}
		</div>
	);
};
