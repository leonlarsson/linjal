import { useEffect, useMemo, useRef, useState } from "react";

import { buildDisplayList, type IDisplayList } from "#/doc/displayList";
import { docOfPicture, type IPatternPicture } from "#/editor/patternLink";

import type { IPatternReply, IPatternRequest } from "./patternWorker";

const listNow = (picture: IPatternPicture) => buildDisplayList(docOfPicture(picture), 0);

const workerOf = (): Worker | null => {
	try {
		return new Worker(new URL("./patternWorker.ts", import.meta.url), { type: "module" });
	} catch {
		return null;
	}
};

/**
 * What to draw for one pattern's picture (null for a grid, which draws its tiles itself). The
 * first is made at once, so the picture is there from the first frame; after that each is made
 * by a worker, so a slider dragged over a fine pattern keeps moving while the picture follows,
 * made for the latest settings whenever the one before is done (those passed on the way are
 * left out). Without workers, each is made at once, and so is the first after a grid, which
 * would otherwise go on showing the grid's tiles until the worker is done.
 */
export const usePatternList = (picture: IPatternPicture): IDisplayList | null => {
	const isGrid = picture.grid.enabled;
	const [list, setList] = useState<IDisplayList | null>(() => (isGrid ? null : listNow(picture)));
	const worker = useRef<Worker | null>(null);
	/** What the worker is making, and the latest picture asked for since. */
	const busy = useRef<number | null>(null);
	const latest = useRef<{ id: number; picture: IPatternPicture } | null>(null);
	const shown = useRef<number>(0);
	const nextId = useRef(1);
	/** One pattern's list made at once, when there's none yet: the first after a grid. */
	const madeNow = useMemo(
		() => (!isGrid && list === null ? listNow(picture) : null),
		[isGrid, list, picture],
	);

	useEffect(() => {
		const made = workerOf();
		worker.current = made;
		if (!made) {
			return;
		}
		made.onmessage = ({ data }: MessageEvent<IPatternReply>) => {
			busy.current = null;
			const asked = latest.current;
			if (data.id > shown.current) {
				shown.current = data.id;
				if (data.list) {
					setList(data.list);
				} else if (asked?.id === data.id) {
					setList(listNow(asked.picture));
				}
			}
			if (asked && asked.id > data.id) {
				busy.current = asked.id;
				made.postMessage({ id: asked.id, picture: asked.picture } satisfies IPatternRequest);
			}
		};
		return () => {
			made.terminate();
			worker.current = null;
		};
	}, []);

	const isFirst = useRef(true);
	useEffect(() => {
		if (isFirst.current) {
			isFirst.current = false;
			return;
		}
		const id = nextId.current++;
		if (isGrid) {
			shown.current = id;
			latest.current = null;
			setList(null);
			return;
		}
		if (madeNow) {
			shown.current = id;
			latest.current = null;
			setList(madeNow);
			return;
		}
		latest.current = { id, picture };
		const made = worker.current;
		if (!made) {
			shown.current = id;
			setList(listNow(picture));
		} else if (busy.current === null) {
			busy.current = id;
			made.postMessage({ id, picture } satisfies IPatternRequest);
		}
	}, [picture, isGrid]);

	return isGrid ? null : (list ?? madeNow);
};
