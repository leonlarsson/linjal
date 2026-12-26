import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";

import type { IClipTimes } from "#/doc/clips";
import { newId } from "#/doc/ids";
import { pickClip, setClipTimes } from "#/editor/clips";

import { Tooltip } from "./kit";

import styles from "./ClipBars.module.css";

type TPart = "start" | "end" | "all";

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
		let isMoving = false;
		const onMove = ({ clientX }: PointerEvent) => {
			isMoving ||= Math.abs(clientX - startX) >= 3;
			if (isMoving) {
				const by = timeAt(clientX) - from;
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
			{inOrder.map((clip, i) => (
				<Tooltip
					key={clip.id}
					label={clip.name}
					about={
						clip.shapeId === null
							? "Click to play it alone. Drag it to move it, or an end to make it longer."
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
