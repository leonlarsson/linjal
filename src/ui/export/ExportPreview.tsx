import { useEffect, useRef, useState } from "react";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { type TDoc } from "#/doc/schema";
import { prefersCalm } from "#/lib/calm";
import { renderToCanvas } from "#/render/canvas/drawCanvas";
import { frameCountOf, type ISpan, timeOfFrame } from "#/render/exports/spans";

import { IconButton } from "../kit";

import { HELD_SECONDS } from "./exportWords";

import styles from "./ExportDialog.module.css";

/** The longest side of the preview, in px. */
const PREVIEW_SIZE = 340;

interface IPreviewProps {
	doc: TDoc;
	/** Plays the loop; else shows the frame at `time`. */
	isAnimated: boolean;
	/** Stays on the frame it's at: while exporting, every frame it drew would slow that down. */
	isHeld: boolean;
	time: number;
	/** How many frames a second the loop plays at. */
	framesPerSecond: number;
	/** The part of the loop that plays, in the document's seconds. */
	span: ISpan;
}

export const Preview = ({
	doc,
	isAnimated,
	isHeld,
	time,
	framesPerSecond,
	span,
}: IPreviewProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const scale = Math.min(PREVIEW_SIZE / doc.width, PREVIEW_SIZE / doc.height);
	const width = Math.max(Math.round(doc.width * scale), 1);
	const height = Math.max(Math.round(doc.height * scale), 1);
	const [isPaused, setPaused] = useState(prefersCalm);
	/** How far into the playing it is, in ms, kept while it's paused. */
	const played = useRef(0);
	useEffect(() => {
		const ctx = canvas.current?.getContext("2d");

		if (!ctx || isHeld) {
			return;
		}

		const ratio = window.devicePixelRatio || 1;
		const draw = (at: number) => {
			const frame = renderToCanvas(buildDisplayList(doc, at), scale * ratio);
			ctx.clearRect(0, 0, frame.width, frame.height);
			ctx.drawImage(frame, 0, 0);
		};

		if (!isAnimated) {
			draw(time);

			return;
		}

		const started = performance.now() - played.current;
		let request = 0;
		const tick = () => {
			const count = frameCountOf(doc, framesPerSecond, span);
			const held = span.playback === "once" ? Math.round(framesPerSecond * HELD_SECONDS) : 0;
			played.current = performance.now() - started;
			const frame = Math.floor((played.current / 1000) * framesPerSecond);
			draw(timeOfFrame(span, Math.min(frame % (count + held), count - 1), count));

			if (!isPaused) {
				request = requestAnimationFrame(tick);
			}
		};
		request = requestAnimationFrame(tick);

		return () => cancelAnimationFrame(request);
	}, [doc, isAnimated, isHeld, isPaused, time, scale, framesPerSecond, span]);
	const ratio = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;

	return (
		<div className={styles.preview} data-see-through={doc.background.isTransparent || undefined}>
			<canvas
				ref={canvas}
				width={Math.round(width * ratio)}
				height={Math.round(height * ratio)}
				style={{ width, height }}
			/>

			{isAnimated && !isHeld && (
				<div className={styles.pause} data-paused={isPaused || undefined}>
					<IconButton
						icon={isPaused ? "play" : "pause"}
						label={isPaused ? "Play" : "Pause"}
						onClick={() => setPaused(!isPaused)}
					/>
				</div>
			)}
		</div>
	);
};
