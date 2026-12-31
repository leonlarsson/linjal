import { type PointerEvent, useEffect, useRef } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import type { ISound } from "#/doc/gradients/gradientSound";
import { clockTime } from "#/lib/clockTime";
import { clamp } from "#/lib/math";
import type { TSongPlayer } from "#/render/gradients/song";

import { useArrows } from "../../kit";

import { drawLouds, loudColors, loudOf } from "./louds";

import styles from "./SongBar.module.css";

/** How far an arrow key goes, in seconds. */
const A_STEP = 2;

/** Draws how loud a song is all along. */
const drawLine = (canvas: HTMLCanvasElement, { low, mid }: ISound, gradient: TGradient) =>
	drawLouds(canvas, loudColors(gradient), (bar, count) => {
		const [from, to] = [bar, bar + 1].map((at) => Math.floor((at / count) * low.length));
		let loud = 0;

		for (let at = from; at < to; at++) {
			loud = Math.max(loud, loudOf(low[at], mid[at]));
		}

		return loud;
	});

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
