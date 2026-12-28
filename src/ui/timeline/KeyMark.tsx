import { type RefObject } from "react";

import { stretchedTimes } from "#/doc/animation/retimeKeys";
import { moveKeys, settleKeys } from "#/editor/commands/keyframes";
import { useEditor } from "#/editor/store/store";
import { keepOnHotReload } from "#/lib/hot";
import { clamp } from "#/lib/math";

import { type IMark, shareOf, timesOf } from "./timelineRows";

import styles from "./Timeline.module.css";

/** Room either side of the lanes, in px, so the first and the last frame can be grabbed. */
export const LANE_PADDING = 14;

export const pickMark = (keyIds: string[], adds: boolean) => {
	const { selectedKeyIds, setSelectedKeyIds } = useEditor.getState();
	const hasAll = keyIds.every((id) => selectedKeyIds.includes(id));
	let ids = selectedKeyIds;

	if (adds) {
		ids = hasAll ? ids.filter((id) => !keyIds.includes(id)) : [...new Set([...ids, ...keyIds])];
	} else if (!hasAll) {
		ids = keyIds;
	}

	setSelectedKeyIds(ids);

	return ids;
};

/**
 * Moves the selected keyframes by so many frames, all by as much.
 * They stop where the first of them meets an end.
 */
export const moveKeysBy = (frames: number) => {
	const { doc, selectedKeyIds } = useEditor.getState();
	const { duration, framesPerSecond } = doc.animation;
	const times = timesOf(selectedKeyIds);
	const [first, last] = [Math.min(...times.values()), Math.max(...times.values())];
	const by = clamp(frames / framesPerSecond, -first, Math.max(duration - last, 0));
	moveKeys(Object.fromEntries([...times].map(([id, time]) => [id, time + by])));
	settleKeys();
};

interface IKeyMarkProps {
	mark: IMark;
	of: string;
	/** The lanes' ruler, which says how wide a second is. */
	ruler: RefObject<HTMLDivElement | null>;
}

export const KeyMark = ({ mark, of, ruler }: IKeyMarkProps) => {
	const duration = useEditor((s) => s.doc.animation.duration);
	const framesPerSecond = useEditor((s) => s.doc.animation.framesPerSecond);
	const isSelected = useEditor((s) => mark.keyIds.every((id) => s.selectedKeyIds.includes(id)));
	const frame = Math.round(mark.time * framesPerSecond);

	return (
		<button
			type="button"
			className={styles.key}
			style={shareOf(mark.time, duration)}
			data-selected={isSelected || undefined}
			data-key-ids={mark.keyIds.join(" ")}
			aria-pressed={isSelected}
			aria-label={`Keyframe at frame ${frame}${mark.keyIds.length > 1 ? ` (${mark.keyIds.length} values)` : ""}`}
			aria-description={of}
			onClick={(event) => {
				// By the keyboard: a press of the pointer has picked it already.
				if (event.detail === 0) {
					pickMark(mark.keyIds, event.shiftKey);
					useEditor.getState().setTime(mark.time);
				}
			}}
			onPointerDown={(event) => {
				event.stopPropagation();

				if (event.button !== 0) {
					return;
				}

				const startTimes = timesOf(pickMark(mark.keyIds, event.shiftKey));
				const startX = event.clientX;
				const stretches = event.altKey;
				const width = Math.max((ruler.current?.clientWidth ?? 0) - LANE_PADDING * 2, 1);
				let hasMoved = false;
				const draggedId = mark.keyIds[0];
				// The diamond under the pointer is redrawn as its keyframes move.
				// So the drag listens on the window rather than on the diamond.
				const onMove = (move: PointerEvent) => {
					const dx = move.clientX - startX;

					if (!hasMoved && Math.abs(dx) < 3) {
						return;
					}

					hasMoved = true;
					const frames = Math.round((dx / width) * duration * framesPerSecond);

					if (stretches) {
						const stretched = stretchedTimes(startTimes, mark.time, frames / framesPerSecond);
						moveKeys(stretched);
						showDraggedKey(stretched[draggedId] ?? null);

						return;
					}

					const times: Record<string, number> = {};

					for (const [id, time] of startTimes) {
						times[id] = time + frames / framesPerSecond;
					}

					moveKeys(times);
					showDraggedKey(times[draggedId] ?? null);
				};
				const onUp = () => {
					window.removeEventListener("pointermove", onMove);
					window.removeEventListener("pointerup", onUp);
					showDraggedKey(null);

					if (hasMoved) {
						settleKeys();
					} else {
						useEditor.getState().setTime(mark.time);
					}
				};
				window.addEventListener("pointermove", onMove);
				window.addEventListener("pointerup", onUp);
			}}
		/>
	);
};

/** The time of the keyframe being dragged in the timeline, which the readout shows, or null. */
export const draggedKey = keepOnHotReload("timeline-dragged-key", () => ({
	time: null as number | null,
	listeners: new Set<() => void>(),
}));

const showDraggedKey = (time: number | null) => {
	if (draggedKey.time !== time) {
		draggedKey.time = time;

		for (const listener of draggedKey.listeners) {
			listener();
		}
	}
};

export const watchDraggedKey = (listener: () => void) => {
	draggedKey.listeners.add(listener);

	return () => {
		draggedKey.listeners.delete(listener);
	};
};
