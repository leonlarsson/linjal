import { useEffect, useLayoutEffect, useRef, useState } from "react";

import type { INamePlan } from "#/editor/names/doc";
import { placeInRoom } from "#/editor/names/view";
import { drawDisplayList } from "#/render/drawCanvas";
import { createNameFrames, type TNameFrames } from "#/render/names/frames";

import type { TNameClock } from "./nameClock";
import { useMediaQuery } from "./useMediaQuery";

import styles from "./NamePicture.module.css";

/** How long a word is left alone before its picture moves, and before its frames are made. */
const REST_MS = 700;
const MAKE_AHEAD_MS = 250;

/** How long one picture takes to give way to the next. */
const WIPE_MS = 280;

/** A drag this far across the picture goes to the next one, or the one before. */
const SWIPE = 48;

interface INamePictureProps {
	/** The picture to show, or null while its letters are on their way. */
	plan: INamePlan | null;
	clock: TNameClock;
	/** Whether it moves, once it's been left alone for a moment. */
	isPlaying: boolean;
	/** All of it with room round it, rather than filling the room it's given. */
	isWhole: boolean;
	label: string;
	/** A sideways swipe: 1 to the next picture, -1 to the one before. */
	onSwipe: (by: 1 | -1) => void;
	onPress?: () => void;
}

/**
 * A word's picture, moving. It draws by itself, outside React, from frames made by workers: the
 * page only says which picture, and whether it plays. One picture is wiped away to show the next,
 * which starts to move once nothing's been typed for a moment.
 */
export const NamePicture = ({
	plan,
	clock,
	isPlaying,
	isWhole,
	label,
	onSwipe,
	onPress,
}: INamePictureProps) => {
	const stage = useRef<HTMLDivElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const leaving = useRef<HTMLCanvasElement>(null);
	const frames = useRef<TNameFrames | null>(null);
	const press = useRef<{ x: number; y: number } | null>(null);
	/** What's on the canvas now, so the same thing isn't drawn again. */
	const drawn = useRef<{ list: unknown; plan: INamePlan; look: string } | null>(null);
	const [room, setRoom] = useState({ width: 0, height: 0 });
	const prefersStill = useMediaQuery("(prefers-reduced-motion: reduce)");
	const latest = useRef({ room, isWhole, prefersStill });
	latest.current = { room, isWhole, prefersStill };

	/** Draws the frame at the playhead, if it isn't there already. Whether the playhead has to wait for it. */
	const draw = (): boolean => {
		const [shown, above, frame] = [
			canvas.current,
			leaving.current,
			frames.current?.at(clock.time()) ?? null,
		];
		const { room: size, isWhole: standsWhole, prefersStill: holdsStill } = latest.current;
		const ctx = shown?.getContext("2d");
		if (!shown || !ctx || !frame || size.width < 1 || size.height < 1) {
			return true;
		}
		const sharpness = window.devicePixelRatio;
		const width = Math.round(size.width * sharpness);
		const height = Math.round(size.height * sharpness);
		const look = `${width}×${height}×${standsWhole}`;
		const was = drawn.current;
		if (was?.list === frame.list && was.look === look) {
			return frame.isBehind;
		}
		if (above && was && was.plan !== frame.plan && was.look === look) {
			// The one before stays over the new one, and is wiped off it from the left. It never
			// fades: light letters turning into dark ones pass through a moment with none.
			above.width = width;
			above.height = height;
			above.getContext("2d")?.drawImage(shown, 0, 0);
			above.animate([{ clipPath: "inset(0 0 0 0)" }, { clipPath: "inset(0 0 0 100%)" }], {
				duration: holdsStill ? 0 : WIPE_MS,
				easing: "ease-in-out",
				fill: "forwards",
			});
		}
		if (shown.width !== width || shown.height !== height) {
			shown.width = width;
			shown.height = height;
		}
		const { scale, x, y } = placeInRoom(frame.plan, size, standsWhole);
		const by = scale * sharpness;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, width, height);
		if (!standsWhole) {
			// Past its edges the room is the color of its ground.
			ctx.fillStyle = frame.plan.ground;
			ctx.fillRect(0, 0, width, height);
		}
		drawDisplayList(
			ctx,
			frame.list,
			[by, 0, 0, by, Math.round(x * sharpness), Math.round(y * sharpness)],
			{ clipsToArtboard: true },
		);
		drawn.current = { list: frame.list, plan: frame.plan, look };
		return frame.isBehind;
	};
	const drawNow = useRef(draw);
	drawNow.current = draw;

	useEffect(() => {
		let shownPlan: INamePlan | null = null;
		const made = createNameFrames({
			onChange: () => {
				const next = made.shownPlan();
				if (next !== shownPlan) {
					// Another picture is up: it starts from its beginning.
					shownPlan = next;
					clock.set(0);
				}
				drawNow.current();
			},
		});
		frames.current = made;
		return () => {
			frames.current = null;
			made.stop();
		};
	}, [clock]);

	useEffect(() => {
		if (plan) {
			frames.current?.show(plan);
		}
	}, [plan]);

	// Left alone, it makes what's to come and then moves; typed in, it holds still.
	useEffect(() => {
		if (!plan || !isPlaying) {
			return;
		}
		let frame = 0;
		let last: number | null = null;
		const step = (now: number) => {
			frame = requestAnimationFrame(step);
			const passed = last === null ? 0 : Math.min((now - last) / 1000, 0.1);
			last = now;
			const isUp = frames.current?.shownPlan() === plan;
			const isWaiting = drawNow.current();
			if (isUp && !isWaiting) {
				clock.set((clock.time() + passed) % plan.duration);
			}
		};
		const making = window.setTimeout(() => frames.current?.run(true), MAKE_AHEAD_MS);
		const moving = window.setTimeout(() => {
			frame = requestAnimationFrame(step);
		}, REST_MS);
		return () => {
			window.clearTimeout(making);
			window.clearTimeout(moving);
			cancelAnimationFrame(frame);
			frames.current?.run(false);
		};
	}, [plan, isPlaying, clock]);

	// Scrubbed while it's still.
	useEffect(() => clock.onChange(() => !isPlaying && drawNow.current()), [clock, isPlaying]);

	useLayoutEffect(() => {
		const element = stage.current;
		if (!element) {
			return;
		}
		const measure = () => setRoom({ width: element.clientWidth, height: element.clientHeight });
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		measure();
		return () => observer.disconnect();
	}, []);

	useLayoutEffect(() => {
		drawNow.current();
	}, [room, isWhole]);

	return (
		<div
			ref={stage}
			className={styles.stage}
			onPointerDown={(event) => {
				press.current = event.isPrimary ? { x: event.clientX, y: event.clientY } : null;
			}}
			onPointerUp={(event) => {
				const from = press.current;
				press.current = null;
				if (!from || !event.isPrimary) {
					return;
				}
				const [across, down] = [event.clientX - from.x, event.clientY - from.y];
				if (Math.abs(across) > SWIPE && Math.abs(across) > Math.abs(down) * 1.5) {
					onSwipe(across < 0 ? 1 : -1);
				} else if (Math.hypot(across, down) < SWIPE / 6) {
					onPress?.();
				}
			}}
			onPointerCancel={() => {
				press.current = null;
			}}
		>
			<canvas ref={canvas} className={styles.canvas} role="img" aria-label={label} />

			<canvas ref={leaving} className={styles.leaving} />
		</div>
	);
};
