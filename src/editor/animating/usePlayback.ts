import { useEffect } from "react";

import { useEditor } from "../store/store";

import { clipTimesInHand } from "./clips";

/**
 * Moves the playhead in real time while the animation plays, round and round: as smoothly as
 * the screen redraws, or frame by frame at the document's rate when that's asked for (a
 * preview of what a GIF will look like). With an animation in hand it's that part which goes round.
 */
export const usePlayback = () => {
	const isPlaying = useEditor((state) => state.isPlaying);
	// Another preview goes on from where the playhead is, or was put for it.
	const preview = useEditor((state) => state.preview);
	useEffect(() => {
		if (!isPlaying) {
			return;
		}

		const started = performance.now();
		const from = useEditor.getState().time;
		/** The part that plays, as it is by now: it can be dragged longer meanwhile. */
		const partOf = ({ preview, doc }: ReturnType<typeof useEditor.getState>) => {
			const whole = { start: 0, end: preview?.loopLength ?? doc.animation.duration };

			return (preview ? null : clipTimesInHand()) ?? whole;
		};
		let frame = 0;
		const tick = () => {
			const state = useEditor.getState();
			const { start, end } = partOf(state);
			const into = from >= start && from < end ? from - start : 0;
			const time = start + ((into + (performance.now() - started) / 1000) % (end - start));

			if (state.preferences.playsInFrames) {
				state.setTime(time);
			} else {
				state.setTimeBetweenFrames(time);
			}

			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);

		return () => cancelAnimationFrame(frame);
	}, [isPlaying, preview]);
};
