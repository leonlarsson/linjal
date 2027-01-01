import { useEffect, useRef, useState } from "react";

import { framesOfClip } from "#/doc/pixels/picture/clips";
import { pictureOf } from "#/doc/pixels/picture/draw";
import type { TPixelFrame, TPixels } from "#/doc/pixels/schema";
import { useEditor } from "#/editor/store/store";
import { pixelCanvasOf } from "#/render/canvas/pixelPictures";

import { IconButton } from "../kit";

import styles from "./FrameStrip.module.css";

const ROOM = { width: 112, height: 76 };
const FINER = 2;

/** The frame that shows so many seconds in, going round. */
const frameAfter = (frames: readonly TPixelFrame[], seconds: number) => {
	const total = frames.reduce((sum, frame) => sum + frame.seconds, 0);
	let left = total > 0 ? seconds % total : 0;

	for (const { id, seconds: long } of frames) {
		if (left < long) {
			return id;
		}

		left -= long;
	}

	return frames[0].id;
};

interface IFramePreviewProps {
	pixels: TPixels;
	shown: string;
	/** The clip that plays alone; without one all the frames do. */
	clipId?: string;
}

/**
 * The frames playing, small, while one of them is drawn on: the playhead stays where it is.
 * Still, it shows the frame that's drawn on.
 */
export const FramePreview = ({ pixels, shown, clipId }: IFramePreviewProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const [isPlaying, setPlaying] = useState(false);
	const speed = useEditor((s) => s.doc.animation.speed ?? 1);
	const { width, height } = pixels;
	const fits = Math.min(ROOM.width / width, ROOM.height / height);
	const wide = Math.max(Math.round(width * fits), 1);
	const tall = Math.max(Math.round(height * fits), 1);
	// What plays is as it was last drawn, without starting over at each stroke.
	const latest = useRef(pixels);
	useEffect(() => {
		latest.current = pixels;
	}, [pixels]);
	const still = isPlaying ? null : pixels;
	const shownStill = isPlaying ? null : shown;
	useEffect(() => {
		const ctx = canvas.current?.getContext("2d");

		if (!ctx) {
			return;
		}

		const draw = (of: TPixels, frameId: string) => {
			ctx.clearRect(0, 0, wide * FINER, tall * FINER);
			ctx.imageSmoothingEnabled = width > wide * FINER;
			ctx.imageSmoothingQuality = "high";
			const picture = pixelCanvasOf(pictureOf(of, frameId));
			ctx.drawImage(picture, 0, 0, wide * FINER, tall * FINER);
		};

		if (still && shownStill) {
			draw(still, shownStill);

			return;
		}

		const began = performance.now();
		let last = "";
		let lastOf: TPixels | null = null;
		let request = 0;
		const step = () => {
			const { clips, frames } = latest.current;
			const clip = clips.find((one) => one.id === clipId);
			const played = clip ? framesOfClip(latest.current, clip) : frames;
			const id = frameAfter(played, ((performance.now() - began) / 1000) * speed);

			if (id !== last || lastOf !== latest.current) {
				draw(latest.current, id);
				last = id;
				lastOf = latest.current;
			}

			request = requestAnimationFrame(step);
		};
		step();

		return () => cancelAnimationFrame(request);
	}, [isPlaying, still, shownStill, clipId, width, wide, tall, speed]);

	return (
		<div className={styles.preview}>
			<div className={styles.previewPicture}>
				<canvas
					ref={canvas}
					width={wide * FINER}
					height={tall * FINER}
					style={{ width: wide, height: tall }}
				/>
			</div>

			<IconButton
				icon={isPlaying ? "pause" : "play"}
				label={isPlaying ? "Pause preview" : "Play preview"}
				about={
					clipId
						? "Plays this animation's frames here while you go on drawing."
						: "Plays the frames here while you go on drawing."
				}
				size="sm"
				onClick={() => setPlaying(!isPlaying)}
			/>
		</div>
	);
};
