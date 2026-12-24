import { useEffect, useRef, useState } from "react";

import type { IDisplayList } from "#/doc/displayList";
import type { IPatternPicture } from "#/editor/patternLink";

import { newListReceiver, openedList } from "./patternWire";
import type { IPatternReply, IPatternRequest } from "./patternWorker";
import { listOfPicture } from "./pictureList";

/**
 * What to draw for a grid with finishes, which lie over all of its tiles and so are drawn with
 * them, as one picture; null for any other, and until the first is made: the tiles are shown
 * without them meanwhile. A worker makes it, the latest asked for whenever it's free.
 */
export const useFinishedGrid = (picture: IPatternPicture): IDisplayList | null => {
	const isWanted = picture.grid.enabled && picture.settings.finishes.length > 0;
	const [list, setList] = useState<IDisplayList | null>(null);
	const worker = useRef<Worker | null>(null);
	const making = useRef<IPatternPicture | null>(null);
	const latest = useRef<IPatternPicture | null>(null);
	const pumpNow = useRef(() => {});

	useEffect(() => {
		if (!isWanted) {
			setList(null);
			return;
		}
		const makeHere = (one: IPatternPicture) => setList(listOfPicture(one));
		const pump = () => {
			if (making.current || !latest.current) {
				return;
			}
			making.current = latest.current;
			latest.current = null;
			if (worker.current) {
				worker.current.postMessage({ id: 1, picture: making.current } satisfies IPatternRequest);
				return;
			}
			makeHere(making.current);
			making.current = null;
		};
		const goOnHere = () => {
			worker.current?.terminate();
			worker.current = null;
			latest.current ??= making.current;
			making.current = null;
			pump();
		};
		try {
			const made = new Worker(new URL("./patternWorker.ts", import.meta.url), { type: "module" });
			const received = newListReceiver();
			worker.current = made;
			made.onerror = goOnHere;
			made.onmessage = ({ data }: MessageEvent<IPatternReply>) => {
				if (!data.list) {
					goOnHere();
					return;
				}
				making.current = null;
				setList(openedList(received(data.list)));
				pump();
			};
		} catch {
			worker.current = null;
		}
		pumpNow.current = pump;
		return () => {
			worker.current?.terminate();
			worker.current = null;
			making.current = null;
			latest.current = null;
			pumpNow.current = () => {};
		};
	}, [isWanted]);

	useEffect(() => {
		if (isWanted) {
			latest.current = picture;
			pumpNow.current();
		}
	}, [picture, isWanted]);

	return isWanted ? list : null;
};
