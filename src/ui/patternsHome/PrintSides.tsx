import { useRef } from "react";

import { ResizeHandle } from "../kit";

import type { TStretch } from "./useStretch";

import styles from "./PrintSides.module.css";

/**
 * What the print's side, its top and the corner between them are taken hold of by, with a mouse or the
 * arrow keys: nothing is seen of them till a pointer is near.
 */
export const PrintSides = ({ size, least, isDragged, stretch, done, putBack }: TStretch) => {
	const drag = useRef<{ x: number; y: number; width: number; height: number } | null>(null);

	if (!size) {
		return null;
	}

	const { now, most } = size;
	const within = (value: number, top: number) => Math.min(Math.max(value, least), top);
	const letGo = () => {
		if (drag.current) {
			drag.current = null;
			done();
		}
	};

	return (
		<div className={styles.sides} data-dragged={isDragged || undefined}>
			<ResizeHandle
				label="Width of the picture"
				edge="left"
				value={now.width}
				min={least}
				max={most.width}
				onChange={(width) => stretch({ width })}
				onDone={done}
				onReset={putBack}
			/>

			<ResizeHandle
				label="Height of the picture"
				edge="top"
				value={now.height}
				min={least}
				max={most.height}
				onChange={(height) => stretch({ height })}
				onDone={done}
				onReset={putBack}
			/>

			<div
				className={styles.corner}
				onPointerDown={(event) => {
					if (event.button === 0) {
						event.preventDefault();
						event.currentTarget.setPointerCapture(event.pointerId);
						drag.current = { x: event.clientX, y: event.clientY, ...now };
					}
				}}
				onPointerMove={({ clientX, clientY }) => {
					if (drag.current) {
						const { x, y, width, height } = drag.current;
						stretch({
							width: within(width + x - clientX, most.width),
							height: within(height + y - clientY, most.height),
						});
					}
				}}
				onPointerUp={letGo}
				onPointerCancel={letGo}
				onDoubleClick={putBack}
			/>
		</div>
	);
};
