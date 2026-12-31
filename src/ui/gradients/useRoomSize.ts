import { type RefObject, useLayoutEffect, useState } from "react";

import type { ISize } from "#/lib/size";

/** How large the room for the picture is, now and as the window changes; `first` until it's measured. */
export const useRoomSize = <TFirst extends ISize | null>(
	room: RefObject<HTMLElement | null>,
	first: TFirst,
) => {
	const [size, setSize] = useState<ISize | TFirst>(first);
	useLayoutEffect(() => {
		const { current } = room;

		if (!current) {
			return;
		}

		const measure = () =>
			setSize({ width: current.clientWidth || 1, height: current.clientHeight || 1 });
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(current);

		return () => observer.disconnect();
	}, []);

	return size;
};
