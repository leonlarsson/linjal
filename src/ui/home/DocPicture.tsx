import { useEffect, useRef } from "react";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { readDoc } from "#/editor/keeping/library";
import { renderToCanvas } from "#/render/canvas/drawCanvas";
import type { TDocPictureAsk } from "#/render/playing/docPlayer";
import { STILL_AT } from "#/render/playing/docStill";
import type { TDrawingAsk, TDrawingReply } from "#/render/workers/drawingWorker";
import { type IOffPage, workOffPage } from "#/render/workers/offPage";
import { startDrawingWorker } from "#/render/workers/pictureMaker";

import { useMediaQuery } from "../shell/useMediaQuery";

import styles from "./DocPicture.module.css";

interface IDocPictureProps {
	/** Another document needs another one of these (its `key`). */
	docId: string;
	onUnreadable: () => void;
}

/** How long it's left the size it is while its box still changes, in ms. */
const SIZE_REST_MS = 120;

/** The document drawn once by the page itself, where no worker can. */
const drawHere = async (box: HTMLElement, docId: string, width: number) => {
	const doc = await readDoc(docId);

	if (!doc) {
		return false;
	}

	const drawn = renderToCanvas(
		buildDisplayList(doc, doc.animation.duration * STILL_AT),
		width / doc.width,
	);
	drawn.className = styles.canvas;
	box.replaceChildren(drawn);

	return true;
};

/**
 * A kept document's whole artboard as a picture that fills its box, as sharp as the screen, playing
 * if it moves and isn't too heavy to: in sight only, and never where less motion is asked for.
 */
export const DocPicture = ({ docId, onUnreadable }: IDocPictureProps) => {
	const box = useRef<HTMLSpanElement>(null);
	const isStill = useMediaQuery("(prefers-reduced-motion: reduce)");
	const play = useRef<(isPlaying: boolean) => void>(() => {});
	useEffect(() => {
		const element = box.current;

		if (!element) {
			return;
		}

		// Made here and not by React: a canvas can be handed to a worker only once.
		const canvas = document.createElement("canvas");
		canvas.className = styles.canvas;
		element.replaceChildren(canvas);
		const sizeOf = () => {
			const ratio = Math.min(window.devicePixelRatio || 1, 2);

			return {
				width: Math.max(Math.round(element.clientWidth * ratio), 1),
				height: Math.max(Math.round(element.clientHeight * ratio), 1),
			};
		};
		let isGone = false;
		let worker: IOffPage<TDrawingAsk> | null = null;
		const workHere = () => {
			worker?.stop();
			worker = null;
			void drawHere(element, docId, sizeOf().width)
				.catch(() => true)
				.then((isReadable) => !isReadable && !isGone && onUnreadable());
		};
		const ask = (one: TDocPictureAsk, moved: Transferable[] = []) =>
			worker?.ask({ kind: "doc", ask: one }, moved);
		// Without a canvas to hand over (an older browser) there's no use for a worker.
		worker =
			"transferControlToOffscreen" in canvas
				? workOffPage<TDrawingAsk, TDrawingReply>(startDrawingWorker, {
						onReply: (reply) => {
							if (reply.kind !== "doc") {
								return;
							}

							if (reply.outcome === "unreadable") {
								onUnreadable();
							} else if (reply.outcome === "failed") {
								workHere();
							}
						},
						onFail: workHere,
					})
				: null;

		if (worker) {
			const shown = canvas.transferControlToOffscreen();
			ask({ kind: "show", canvas: shown, id: docId, ...sizeOf() }, [shown]);
		} else {
			workHere();
		}

		play.current = (isPlaying) => ask({ kind: "play", isPlaying });
		let timer = 0;
		let isMeasured = false;
		const sizes = new ResizeObserver(() => {
			window.clearTimeout(timer);

			if (isMeasured) {
				timer = window.setTimeout(() => ask({ kind: "size", ...sizeOf() }), SIZE_REST_MS);
			}

			isMeasured = true;
		});
		sizes.observe(element);

		return () => {
			isGone = true;
			sizes.disconnect();
			window.clearTimeout(timer);
			worker?.stop();
			worker = null;
		};
	}, []);
	useEffect(() => {
		const element = box.current;

		if (!element || isStill) {
			return;
		}

		let isInSight = false;
		const look = () => play.current(isInSight && !document.hidden);
		const watch = new IntersectionObserver((entries) => {
			isInSight = entries[entries.length - 1].isIntersecting;
			look();
		});
		watch.observe(element);
		document.addEventListener("visibilitychange", look);

		return () => {
			watch.disconnect();
			document.removeEventListener("visibilitychange", look);
			play.current(false);
		};
	}, [isStill]);

	return <span ref={box} className={styles.box} />;
};
