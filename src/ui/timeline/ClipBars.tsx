import { type CSSProperties, type PointerEvent as ReactPointerEvent, useState } from "react";

import type { IClipTimes } from "#/doc/animation/clips";
import { newId } from "#/doc/ids";
import { pickClip, setClipTimes } from "#/editor/animating/clips";
import { useEditor } from "#/editor/store/store";

import { Tooltip } from "../kit";

import styles from "./ClipBars.module.css";

type TPart = "start" | "end" | "all";

/** How near a whole second or the playhead an end has to be dragged to land on it, in pixels. */
const SNAP_PX = 6;

interface IClipBarsProps {
	clips: readonly IClipTimes[];
	clipId: string | null;
	duration: number;
	/** The moment at a place across the window. */
	timeAt: (clientX: number) => number;
}

/** Which row each goes in, so those that share a moment lie under each other. */
export const rowsOfClips = (clips: readonly Pick<IClipTimes, "start" | "end">[]) => {
	const ends: number[] = [];

	return clips.map(({ start, end }) => {
		const free = ends.findIndex((at) => at <= start + 1e-6);
		const row = free < 0 ? ends.length : free;
		ends[row] = end;

		return row;
	});
};

/** The animations with a name, as bars over the lanes: a click takes one in hand, a drag moves it or an end of it. */
export const ClipBars = ({ clips, clipId, duration, timeAt }: IClipBarsProps) => {
	const inOrder = [...clips].sort((one, other) => one.start - other.start);
	const rows = rowsOfClips(inOrder);
	/** What's being dragged, whose times are shown meanwhile. */
	const [moving, setMoving] = useState<{ id: string; part: TPart } | null>(null);
	const drag = (clip: IClipTimes, part: TPart) => (event: ReactPointerEvent<HTMLElement>) => {
		if (event.button !== 0) {
			return;
		}

		event.stopPropagation();
		pickClip(clip.id);

		// A picture's is as long as its frames.
		if (clip.shapeId !== null) {
			return;
		}

		const [from, startX] = [timeAt(event.clientX), event.clientX];
		const name = newId();
		const reach = Math.abs(timeAt(startX + SNAP_PX) - from);
		let isMoving = false;
		/** How much further an end has to go to land on a whole second or the playhead; Ctrl lets it be. */
		const snapOf = (at: number) => {
			const gaps = [Math.round(at) - at, useEditor.getState().time - at];
			const [gap] = gaps.sort((one, other) => Math.abs(one) - Math.abs(other));

			return Math.abs(gap) <= reach ? gap : 0;
		};
		const onMove = ({ clientX, ctrlKey, metaKey }: PointerEvent) => {
			if (!isMoving && Math.abs(clientX - startX) >= 3) {
				isMoving = true;
				setMoving({ id: clip.id, part });
			}

			if (isMoving) {
				const to = timeAt(clientX) - from;
				const by =
					to + (ctrlKey || metaKey ? 0 : snapOf((part === "end" ? clip.end : clip.start) + to));
				setClipTimes(
					clip.id,
					{
						...(part !== "end" && { start: clip.start + by }),
						...(part !== "start" && { end: clip.end + by }),
					},
					name,
				);
			}
		};
		const onUp = () => {
			setMoving(null);
			window.removeEventListener("pointermove", onMove);
			window.removeEventListener("pointerup", onUp);
			window.removeEventListener("pointercancel", onUp);
		};
		window.addEventListener("pointermove", onMove);
		window.addEventListener("pointerup", onUp);
		window.addEventListener("pointercancel", onUp);
	};

	return (
		<div className={styles.bars} style={{ "--rows": Math.max(...rows) + 1 } as CSSProperties}>
			{inOrder
				.filter(({ id }) => id === moving?.id)
				.map(({ id, start, end }) => (
					<output
						key={id}
						className={styles.times}
						style={
							{
								"--at":
									(moving?.part === "end" ? end : Math.min(start, duration * 0.75)) / duration,
								"--row": rows[inOrder.findIndex((one) => one.id === id)],
							} as CSSProperties
						}
						data-is-before={(moving?.part === "end" && end > duration / 3) || undefined}
					>
						{`${start.toFixed(2)} – ${end.toFixed(2)} s · ${(end - start).toFixed(2)} s long`}
					</output>
				))}

			{inOrder.map((clip, i) => (
				<Tooltip
					key={clip.id}
					label={clip.name}
					about={
						clip.shapeId === null
							? "Click to play it alone. Drag it to move it, or an end to make it longer or shorter: it lands on whole seconds and the playhead, and with Ctrl anywhere."
							: "Click to play it alone. It's as long as the frames it names."
					}
				>
					{/* A bar of the timeline, as its keyframes are: no kit part's job. */}
					<button
						type="button"
						className={styles.bar}
						data-own={clip.shapeId === null || undefined}
						aria-pressed={clip.id === clipId}
						style={
							{
								"--from": clip.start / duration,
								"--to": clip.end / duration,
								"--row": rows[i],
							} as CSSProperties
						}
						onPointerDown={drag(clip, "all")}
						onClick={() => pickClip(clip.id)}
					>
						{clip.shapeId === null && (
							<span className={styles.end} onPointerDown={drag(clip, "start")} />
						)}

						<span className={styles.label}>{clip.name}</span>

						{clip.shapeId === null && (
							<span className={styles.end} onPointerDown={drag(clip, "end")} />
						)}
					</button>
				</Tooltip>
			))}
		</div>
	);
};
