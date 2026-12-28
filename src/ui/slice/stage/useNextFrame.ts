import { useEffect, useRef } from "react";

/** Has `paint` run in the next frame when it's asked for, once however much happens until then. */
export const useNextFrame = () => {
	const paint = useRef<(now: number) => void>(() => {});
	const frame = useRef(0);
	const ask = () => {
		if (!frame.current) {
			frame.current = requestAnimationFrame((now) => {
				frame.current = 0;
				paint.current(now);
			});
		}
	};
	useEffect(
		() => () => {
			cancelAnimationFrame(frame.current);
			// In development it's mounted twice, and would wait for that frame for good.
			frame.current = 0;
		},
		[],
	);

	return { paint, ask };
};
