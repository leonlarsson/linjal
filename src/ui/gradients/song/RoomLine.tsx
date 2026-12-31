import { useEffect, useRef } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";

import { barsIn, drawLouds, loudColors, loudOf } from "./louds";
import type { TRoomInHand } from "./useRoom";

import styles from "./SongBar.module.css";

/** How long each bar of it is, in ms. */
const BAR_MS = 60;

interface IRoomLineProps {
	room: TRoomInHand;
	gradient: TGradient;
}

/** How loud the room has been these last seconds, as it's heard. */
export const RoomLine = ({ room, gradient }: IRoomLineProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const { state, now, louds } = room;
	const colors = JSON.stringify([gradient.colors, gradient.blend]);
	useEffect(() => {
		let frame = 0;
		let began = performance.now();
		const mixed = loudColors(gradient);
		const draw = () => {
			if (canvas.current) {
				drawLouds(
					canvas.current,
					mixed,
					(bar, count) => louds.current[louds.current.length - count + bar] ?? 0,
				);
			}
		};
		const follow = () => {
			const { low, mid } = now();
			const last = louds.current.length - 1;
			louds.current[last] = Math.max(louds.current[last], loudOf(low, mid));

			if (canvas.current && performance.now() - began > BAR_MS) {
				draw();
				louds.current = [...louds.current, 0].slice(-barsIn(canvas.current) - 1);
				began = performance.now();
			}

			frame = requestAnimationFrame(follow);
		};
		draw();

		if (state === "listening") {
			follow();
		}

		return () => cancelAnimationFrame(frame);
	}, [state, colors]);

	return (
		<div className={styles.heard} data-paused={state === "paused" || undefined}>
			<canvas ref={canvas} className={styles.wave} />
		</div>
	);
};
