import { useEffect, useState } from "react";

import type { TSlice } from "#/doc/slice/slice";
import { keepOnHotReload } from "#/lib/hot";

import type { IPrintWindow } from "../overprint/platePicture";
import type { ISliceWindowWork } from "../pictures/smallPictures";
import { startPatternWorker } from "../workers/startPatternWorker";
import { openWorkerPool } from "../workers/workerPool";

import { makeSliceWindow } from "./sliceWindow";

/** How long the view rests before it's drawn sharp, in ms. */
const REST_MS = 250;

/** One worker, which keeps what it drew from. */
const pool = keepOnHotReload("sliceSharpPool", () =>
	openWorkerPool<ISliceWindowWork, ISliceWindowWork, ImageBitmap>({
		start: startPatternWorker,
		workOf: (work) => work,
		makeHere: ({ slice, window }) => makeSliceWindow(slice, window),
		workers: 1,
		restMs: 30_000,
	}),
);

/**
 * What's in view of a slice drawn from its shapes, once the view and the slice have rested, or null
 * until then. Nothing is asked for without a window: where its pictures are fine enough.
 */
export const useSharpSlice = (slice: TSlice, view: IPrintWindow | null) => {
	const place = view && Object.values(view).join();
	const [made, setMade] = useState<{ slice: TSlice; place: string; image: ImageBitmap } | null>(
		null,
	);
	useEffect(() => {
		if (!view || !place) {
			setMade(null);

			return;
		}

		const job: ISliceWindowWork = { kind: "sliceWindow", slice, window: view };
		let isCurrent = true;
		const rest = window.setTimeout(() => {
			pool.ask(job).then(
				(image) => (isCurrent ? setMade({ slice, place, image }) : image.close()),
				// Not wanted any more, or it couldn't be drawn: its pictures do.
				() => {},
			);
		}, REST_MS);

		return () => {
			isCurrent = false;
			window.clearTimeout(rest);
			pool.letGo((one) => one === job);
		};
	}, [slice, place]);
	useEffect(() => () => made?.image.close(), [made]);

	return made && made.slice === slice && made.place === place ? made.image : null;
};
