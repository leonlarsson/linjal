import { useEffect, useMemo, useRef, useState } from "react";

import { keyTimesOf, STILL, settingsAt } from "#/doc/patternMotion";
import type { IPatternPicture } from "#/editor/patternLink";

import { PlayBar } from "./PlayBar";

/** The frames a second a pattern plays at on the page, each kept once made. */
const PLAYED_FRAME_RATE = 30;

/**
 * A pattern picture that may move, played: where the playhead is, whether it plays, the
 * settings and the picture as they are there (each the very one given while it's still), and
 * the play bar for under it. The patterns page, a short link's view and the start page's moving tile play by it. A grid
 * doesn't move yet. It begins `startsAt` seconds into its loop.
 */
export const usePatternPlayback = (
	picture: IPatternPicture,
	startsPlaying = false,
	startsAt = 0,
) => {
	const { settings, grid } = picture;
	const motion = picture.motion ?? STILL;
	const moves = !grid.enabled && motion.tracks.length > 0;
	const [time, setTime] = useState(startsAt);
	const [isPlaying, setPlaying] = useState(startsPlaying);
	// Waits where it is, still playing once let go: while the export dialog is open over it.
	const [isHeld, setHeld] = useState(false);
	const playhead = moves ? Math.min(time, motion.duration) : 0;
	useEffect(() => {
		if (!isPlaying || !moves || isHeld) {
			return;
		}
		const startedAt = performance.now() - playhead * 1000;
		const step = (now: number) => {
			// A frame's time can be a moment before playing began, which would wrap to the loop's end.
			const into = Math.max(now - startedAt, 0) / 1000;
			const looped = ((into % motion.duration) + motion.duration) % motion.duration;
			// On whole frames, so each loop shows the same ones, drawn from what's kept after the first.
			setTime(Math.round(looped * PLAYED_FRAME_RATE) / PLAYED_FRAME_RATE);
			frame = requestAnimationFrame(step);
		};
		let frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	}, [isPlaying, moves, isHeld, motion.duration]);
	// The very settings of the frame before while nothing in them has changed, as in a pattern that
	// moves a few steps a second, so its picture isn't drawn again for every frame.
	const lastShown = useRef(settings);
	const shownSettings = useMemo(() => {
		const now = moves ? settingsAt(settings, motion, playhead) : settings;
		if (!moves || JSON.stringify(now) !== JSON.stringify(lastShown.current)) {
			lastShown.current = now;
		}
		return lastShown.current;
	}, [moves, settings, motion, playhead]);
	// As it is at the playhead, with no keyframes left to pose it again.
	const posedAt = (at: IPatternPicture["settings"]) => ({
		...picture,
		settings: at,
		motion: undefined,
	});
	const shownPicture = useMemo(
		() => (moves ? posedAt(shownSettings) : picture),
		[picture, moves, shownSettings],
	);
	// The picture at each frame the loop plays, which are made in turn and kept.
	const loop = useMemo(
		() =>
			moves
				? Array.from({ length: Math.round(motion.duration * PLAYED_FRAME_RATE) }, (_, frame) =>
						posedAt(settingsAt(settings, motion, frame / PLAYED_FRAME_RATE)),
					)
				: undefined,
		[picture, moves],
	);
	const player = moves && (
		<PlayBar
			isPlaying={isPlaying}
			onPlayingChange={setPlaying}
			time={playhead}
			duration={motion.duration}
			onScrub={setTime}
			frameRate={PLAYED_FRAME_RATE}
			keyTimes={keyTimesOf(motion)}
		/>
	);
	return {
		motion,
		moves,
		playhead,
		setTime,
		isPlaying,
		setPlaying,
		setHeld,
		shownSettings,
		shownPicture,
		player,
		loop,
	};
};
