import { useEffect, useMemo, useRef, useState } from "react";

import { type IPatternPicture } from "#/editor/patterns/patternLink";

import { startPatternWorker } from "../workers/startPatternWorker";

import type { IPaintReply, IPaintRequest } from "./paintPicture";
import { type IDrawn, type IPlacing, isSamePlace, isWholeIn, REST_MS } from "./restedDrawing";

/** What the page shows of a picture drawn elsewhere. */
export interface IPainted {
	picture: IPatternPicture;
	/** How large the picture is, in its own pixels. */
	width: number;
	height: number;
	/** Drawn last, for where the picture was then. */
	window: IDrawn;
	/** The last that had all of the picture in it, coarse as it may be from here. */
	whole: IDrawn | null;
}

interface IAsked {
	id: number;
	picture: IPatternPicture;
	/** How large the picture is, and the canvas it's for. */
	whole: { width: number; height: number };
	width: number;
	height: number;
	placing: IPlacing;
}

export interface IPainter {
	/** False where a worker can't draw, so the page has to. */
	canPaint: boolean;
	/** What was painted last; `count` goes up with each, so it can be drawn again as they come. */
	paintedNow: () => IPainted | null;
	count: number;
	/** Whether the page would take long to draw the picture painted last. */
	isHeavy: boolean;
	/** Asks for a picture, at once or, when only the view moved, once that rests. Gives what calls it off. */
	ask: (wanted: Omit<IAsked, "id">) => () => void;
	/** The page has drawn something else since: what was painted before isn't shown again. */
	forget: () => void;
}

const canUseWorker = () => typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined";

/**
 * Has pictures drawn by a worker, for those that would hold the page up: it only puts what comes
 * back on its canvas, and moves that while the view does. The worker is started when first asked.
 */
export const usePainter = (): IPainter => {
	const [canPaint, setCanPaint] = useState(canUseWorker);
	const [isHeavy, setIsHeavy] = useState(false);
	const [count, setCount] = useState(0);
	const worker = useRef<Worker | null>(null);
	const painted = useRef<IPainted | null>(null);
	const asked = useRef<IAsked[]>([]);
	const nextId = useRef(1);

	const acts = useMemo(() => {
		const take = ({ id, image, isHeavy: heavy }: IPaintReply) => {
			const of = asked.current.find((one) => one.id === id);
			// What was asked for before it won't come any more.
			asked.current = asked.current.filter((one) => one.id >= id);

			if (!image) {
				worker.current?.terminate();
				worker.current = null;
				setCanPaint(false);

				return;
			}

			if (!of) {
				image.close();

				return;
			}

			const window: IDrawn = { canvas: image, placing: of.placing };
			const before = painted.current;
			const isSameSize = before?.width === of.whole.width && before.height === of.whole.height;
			painted.current = {
				...of.whole,
				picture: of.picture,
				window,
				whole: isWholeIn(of, of.whole, of.placing) ? window : isSameSize ? before.whole : null,
			};

			// Large, and made many times a second while something is dragged: let go of at once.
			for (const old of new Set([before?.window, before?.whole])) {
				if (old && old !== painted.current.whole) {
					(old.canvas as ImageBitmap).close();
				}
			}

			setIsHeavy(heavy);
			setCount((so) => so + 1);
		};
		const send = (wanted: Omit<IAsked, "id">) => {
			const last = asked.current.at(-1);

			if (!worker.current) {
				try {
					worker.current = startPatternWorker();
				} catch {
					setCanPaint(false);

					return;
				}

				worker.current.onmessage = ({ data }: MessageEvent<IPaintReply>) => take(data);
				worker.current.onerror = () => take({ id: 0, image: null, isHeavy: false });
			}

			const id = nextId.current++;
			asked.current.push({ ...wanted, id });
			const { picture, width, height, placing } = wanted;
			worker.current.postMessage({
				id,
				picture: picture === last?.picture ? null : picture,
				width,
				height,
				placing,
			} satisfies IPaintRequest);
		};
		const ask: IPainter["ask"] = (wanted) => {
			const last = asked.current.at(-1);
			const isSameSize = last?.width === wanted.width && last.height === wanted.height;

			if (last?.picture !== wanted.picture) {
				send(wanted);
			} else if (!isSameSize || !isSamePlace(last.placing, wanted.placing)) {
				const timer = window.setTimeout(send, REST_MS, wanted);

				return () => window.clearTimeout(timer);
			}

			return () => {};
		};
		const forget = () => {
			painted.current = null;
			asked.current = [];
		};

		return { ask, forget, paintedNow: () => painted.current };
	}, []);

	useEffect(
		() => () => {
			worker.current?.terminate();
			worker.current = null;
			acts.forget();
		},
		[acts],
	);

	return { canPaint, isHeavy, count, ...acts };
};
