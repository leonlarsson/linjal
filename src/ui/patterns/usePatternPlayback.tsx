import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { keyTimesOf, STILL, settingsAt } from "#/doc/patterns/motion/patternMotion";
import { type IPatternPicture } from "#/editor/patterns/patternLink";
import {
	type IPatternLoop,
	type IPlayClock,
	newPlayClock,
	PLAYED_FRAME_RATE,
} from "#/render/playing/patternLoop";

import { PlayBar } from "../timeline/PlayBar";

/** The frames a second the playhead rests on: every other one that plays. */
const RESTED_FRAME_RATE = 30;

/**
 * How many of those pass before the page's settings follow the playhead while it plays: about four
 * times a second. Numbers can't be read any faster, and all of the page's fields drawn again for
 * each frame would leave no time for the picture.
 */
const FOLLOWED_FRAMES = 8;

const restedAt = (time: number) => Math.round(time * RESTED_FRAME_RATE) / RESTED_FRAME_RATE;

/** The time the page's settings are shown at: the playhead's once it rests. */
const followedTimeOf = (clock: IPlayClock) => {
	if (!clock.isRunning()) {
		return clock.now();
	}

	const step = FOLLOWED_FRAMES / RESTED_FRAME_RATE;

	return restedAt(Math.floor(clock.now() / step + 1e-6) * step);
};

interface ILoopPlayBarProps {
	clock: IPlayClock;
	duration: number;
	isPlaying: boolean;
	onPlayingChange: (isPlaying: boolean) => void;
	keyTimes: number[];
}

/** The play bar of a loop, which follows its clock by itself. */
const LoopPlayBar = ({ clock, duration, ...bar }: ILoopPlayBarProps) => {
	const time = useSyncExternalStore(
		clock.listen,
		() => Math.min(restedAt(clock.now()), duration),
		() => 0,
	);

	return (
		<PlayBar
			{...bar}
			time={time}
			duration={duration}
			onScrub={(next) => clock.set(next)}
			frameRate={RESTED_FRAME_RATE}
		/>
	);
};

/**
 * A pattern picture that may move, played: where the playhead is, whether it plays, the settings
 * and the picture as they are there (each the very one given while it's still), and the play bar
 * for under it. The patterns page, a short link's view and a playing example go by it. The
 * playhead and the settings are drawn on the page, so while it plays they follow a few times a
 * second; each frame is shown by what draws the `loop` (`usePatternList()`), which goes by its
 * clock. A grid doesn't move yet. It begins `startsAt` seconds into its loop, and
 * is still there until it's played: nothing plays because it was opened.
 */
export const usePatternPlayback = (picture: IPatternPicture, startsAt = 0) => {
	const { settings, grid } = picture;
	const motion = picture.motion ?? STILL;
	const moves = !grid.enabled && motion.tracks.length > 0;
	const { duration } = motion;
	const [clock] = useState(() => newPlayClock(startsAt));
	const [time, followTime] = useState(startsAt);
	const [isPlaying, setPlaying] = useState(false);
	// Waits where it is, still playing once let go: while the export dialog is open over it.
	const [isHeld, setHeld] = useState(false);
	const playhead = moves ? Math.min(time, duration) : 0;
	useEffect(() => clock.listen(() => followTime(followedTimeOf(clock))), [clock]);
	useEffect(() => {
		if (!isPlaying || !moves || isHeld) {
			return;
		}

		let startedAt = 0;
		const step = (now: number) => {
			// It begins, or has been put somewhere else as it plays: on from there.
			if (!clock.isRunning()) {
				startedAt = now - Math.min(clock.now(), duration) * 1000;
			}

			clock.set(((now - startedAt) / 1000) % duration, true);
			frame = requestAnimationFrame(step);
		};
		let frame = requestAnimationFrame(step);

		return () => {
			cancelAnimationFrame(frame);

			// It rests on a whole frame, unless something else has put it where it is.
			if (clock.isRunning()) {
				clock.set(restedAt(clock.now()));
			}
		};
	}, [clock, isPlaying, moves, isHeld, duration]);
	// The very settings of the time before while nothing in them has changed, as in a pattern that
	// moves a few steps a second, so its picture isn't drawn again for nothing.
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
	const loop = useMemo(
		(): IPatternLoop | undefined =>
			moves
				? {
						count: Math.max(Math.round(duration * PLAYED_FRAME_RATE), 1),
						pictureAt: (frame) =>
							posedAt(settingsAt(settings, motion, Math.min(frame / PLAYED_FRAME_RATE, duration))),
						clock,
					}
				: undefined,
		[picture, moves, clock],
	);
	const player = moves && (
		<LoopPlayBar
			clock={clock}
			isPlaying={isPlaying}
			onPlayingChange={setPlaying}
			duration={duration}
			keyTimes={keyTimesOf(motion)}
		/>
	);

	return {
		motion,
		moves,
		playhead,
		setTime: (next: number) => clock.set(next),
		isPlaying,
		setPlaying,
		isHeld,
		setHeld,
		shownSettings,
		shownPicture,
		player,
		loop,
	};
};
