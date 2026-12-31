import { type PointerEvent, useEffect, useRef } from "react";

import { colorAt } from "#/doc/gradients/gradientRamp";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import type { ISound } from "#/doc/gradients/gradientSound";
import { clockTime } from "#/lib/clockTime";
import { clamp } from "#/lib/math";
import type { TSongPlayer } from "#/render/gradients/song";

import { useArrows } from "../../kit";

import styles from "./SongBar.module.css";

/** How wide a bar of it is with the room beside it, in px, and how much of that is the bar. */
const BAR = 3;
const BAR_SHARE = 0.67;
/** How far an arrow key goes, in seconds. */
const A_STEP = 2;

/** Draws how loud a song is all along, each bar in the color that loud. */
const drawLine = (canvas: HTMLCanvasElement, sound: ISound, gradient: TGradient) => {
	const { clientWidth: wide, clientHeight: high } = canvas;
	const context = canvas.getContext("2d");
	const by = window.devicePixelRatio || 1;
	const count = Math.floor(wide / BAR);

	if (!context || count < 1) {
		return;
	}

	canvas.width = Math.round(wide * by);
	canvas.height = Math.round(high * by);
	context.scale(by, by);
	const { low, mid } = sound;

	for (let i = 0; i < count; i++) {
		const [from, to] = [i, i + 1].map((at) => Math.floor((at / count) * low.length));
		let loud = 0;

		for (let at = from; at < to; at++) {
			loud = Math.max(loud, low[at] * 0.55 + mid[at] * 0.45);
		}

		const tall = Math.max(clamp(loud, 0, 1) * high, 2);
		context.fillStyle = colorAt(gradient, 0.35 + clamp(loud, 0, 1) * 0.6);
		context.fillRect(i * BAR, (high - tall) / 2, BAR * BAR_SHARE, tall);
	}
};

interface ISongLineProps {
	sound: ISound;
	player: TSongPlayer;
	gradient: TGradient;
	isPlaying: boolean;
	/** The picture is to be drawn as it is there. */
	onGoTo: () => void;
}

/** All of a song in a row, and where it's come to: press or drag along it to go somewhere else. */
export const SongLine = ({ sound, player, gradient, isPlaying, onGoTo }: ISongLineProps) => {
	const line = useRef<HTMLDivElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const time = useRef<HTMLSpanElement>(null);
	const { seconds } = sound;
	const colors = JSON.stringify([gradient.colors, gradient.blend]);

	const tellTime = () => {
		const now = player.secondsNow();
		line.current?.style.setProperty("--played", `${(now / seconds) * 100}%`);
		line.current?.setAttribute("aria-valuenow", String(Math.round(now)));
		line.current?.setAttribute("aria-valuetext", clockTime(now));

		if (time.current) {
			time.current.textContent = `${clockTime(now)} / ${clockTime(seconds)}`;
		}
	};
	useEffect(() => {
		const { current } = canvas;

		if (!current) {
			return;
		}

		const draw = () => drawLine(current, sound, gradient);
		const observer = new ResizeObserver(draw);
		observer.observe(current);

		return () => observer.disconnect();
	}, [sound, colors]);
	useEffect(() => {
		let frame = 0;
		const follow = () => {
			tellTime();
			frame = isPlaying ? requestAnimationFrame(follow) : 0;
		};
		follow();

		return () => cancelAnimationFrame(frame);
	}, [isPlaying, player]);

	const goTo = (to: number) => {
		player.goTo(clamp(to, 0, seconds));
		tellTime();
		onGoTo();
	};
	const goToPointer = ({ clientX, currentTarget }: PointerEvent) => {
		const { left, width } = currentTarget.getBoundingClientRect();
		goTo(((clientX - left) / width) * seconds);
	};
	useArrows(line, {
		name: "Go along the song",
		onMove: (dx) => goTo(player.secondsNow() + dx * A_STEP),
	});

	return (
		<>
			<div
				ref={line}
				className={styles.line}
				role="slider"
				tabIndex={0}
				aria-label="Song"
				aria-valuemin={0}
				aria-valuemax={Math.round(seconds)}
				aria-valuenow={0}
				onPointerDown={(event) => {
					event.currentTarget.setPointerCapture(event.pointerId);
					goToPointer(event);
				}}
				onPointerMove={(event) => event.buttons > 0 && goToPointer(event)}
			>
				<canvas ref={canvas} className={styles.wave} />
			</div>

			<span ref={time} className={styles.time} />
		</>
	);
};
