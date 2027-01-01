import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { keyTimesOf, STILL, settingsAt } from "#/doc/patterns/motion/patternMotion";
import type { IPatternPicture } from "#/editor/patterns/patternLink";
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
 * How many of those pass before the page's settings follow the playhead while it plays.
 * Numbers can't be read any faster.
 */
const FOLLOWED_FRAMES = 8;

/** Edits closer together than this, in ms, are one drag. It plays on this long after the last. */
const DRAG_REST_MS = 300;

const restedAt = (time: number) => Math.round(time * RESTED_FRAME_RATE) / RESTED_FRAME_RATE;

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
	speed: number;
	onSpeed?: (speed: number) => void;
}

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
 * Whether a setting is being dragged, as `noteEdit` hears of every edit.
 * One edit alone is no drag, so a click on a color never stops what plays.
 */
const useDragged = () => {
	const [isDragged, setDragged] = useState(false);
	const editedAt = useRef(Number.NEGATIVE_INFINITY);
	const rest = useRef(0);
	useEffect(() => () => window.clearTimeout(rest.current), []);
	const noteEdit = () => {
		const now = performance.now();

		if (now - editedAt.current < DRAG_REST_MS) {
			setDragged(true);
		}

		editedAt.current = now;
		window.clearTimeout(rest.current);
		rest.current = window.setTimeout(() => setDragged(false), DRAG_REST_MS);
	};

	return { isDragged, noteEdit };
};

/**
 * A pattern picture that may move, played.
 * The patterns page, a short link's view and a playing example go by it.
 */
export const usePatternPlayback = (
	picture: IPatternPicture,
	startsAt = 0,
	onSpeed?: (speed: number) => void,
) => {
	const { settings, grid } = picture;
	const motion = picture.motion ?? STILL;
	const moves = !grid.enabled && motion.tracks.length > 0;
	const { speed = 1 } = motion;
	// The clock goes by how long it takes to play, and the playhead by the loop's own seconds.
	const duration = motion.duration / speed;
	const [clock] = useState(() => newPlayClock(startsAt));
	const [time, followTime] = useState(startsAt);
	const [isPlaying, setPlaying] = useState(false);
	// Waits where it is, still playing once let go: while the export dialog is open over it.
	const [isHeld, setHeld] = useState(false);
	// And while a setting is dragged: each step is another loop, of which only this frame is made.
	const { isDragged, noteEdit } = useDragged();
	const runs = isPlaying && moves && !isHeld && !isDragged;
	const playhead = moves ? Math.min(time * speed, motion.duration) : 0;
	// At another speed it goes on from the same place in the loop.
	const lastSpeed = useRef(speed);
	useLayoutEffect(() => {
		clock.set((clock.now() * lastSpeed.current) / speed);
		lastSpeed.current = speed;
	}, [clock, speed]);
	useEffect(() => clock.listen(() => followTime(followedTimeOf(clock))), [clock]);
	useEffect(() => {
		if (!runs) {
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
	}, [clock, runs, duration]);
	// The very settings of the time before while nothing in them has changed.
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
							posedAt(
								settingsAt(
									settings,
									motion,
									Math.min((frame / PLAYED_FRAME_RATE) * speed, motion.duration),
								),
							),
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
			keyTimes={keyTimesOf(motion).map((at) => at / speed)}
			speed={speed}
			onSpeed={onSpeed}
		/>
	);

	return {
		motion,
		moves,
		playhead,
		setTime: (next: number) => clock.set(next / speed),
		isPlaying,
		setPlaying,
		isHeld,
		setHeld,
		noteEdit,
		shownSettings,
		shownPicture,
		player,
		loop,
	};
};
