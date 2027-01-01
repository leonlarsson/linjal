import { useEffect, useRef, useState } from "react";

import { type IStartGradient, START_PICTURE } from "#/editor/gradients/startGradients";
import type { TLiveGradient } from "#/render/gradients/liveGradient";

import { useMediaQuery } from "../shell/useMediaQuery";

import styles from "./GradientPicture.module.css";

export const startPictureOf = ({ id }: IStartGradient) => `/gradients/start/${id}.webp`;

/** One that plays in the box, on a canvas of its own. What draws it is loaded only now. */
const playIn = async (box: HTMLElement, id: string): Promise<TLiveGradient | null> => {
	const [{ createLiveGradient }, { readyOf }] = await Promise.all([
		import("#/render/gradients/liveGradient"),
		import("#/editor/gradients/readyPages"),
	]);
	const ready = readyOf(id);

	if (!box.isConnected || !ready) {
		return null;
	}

	const canvas = document.createElement("canvas");
	const live = createLiveGradient(canvas);

	if (live) {
		box.append(canvas);
		live.resize(box.clientWidth, box.clientHeight);
		live.show({ ...ready.gradient, ...START_PICTURE });
		live.play(true);
	}

	return live;
};

interface IGradientPictureProps {
	gradient: IStartGradient;
	/** Whether it's pointed at or has the keyboard. */
	isPlaying: boolean;
}

/** A gradient's picture, and the gradient itself over it while it plays. */
export const GradientPicture = ({ gradient, isPlaying }: IGradientPictureProps) => {
	const box = useRef<HTMLSpanElement>(null);
	const isCalm = useMediaQuery("(prefers-reduced-motion: reduce)");
	const [isShowing, setShowing] = useState(false);
	const plays = isPlaying && !isCalm;
	useEffect(() => {
		const { current } = box;

		if (!current || !plays) {
			return;
		}

		let isOver = false;
		let live: TLiveGradient | null = null;
		void playIn(current, gradient.id).then(
			(made) => {
				if (isOver) {
					made?.close();
					current.replaceChildren();

					return;
				}

				live = made;
				made?.onDrawn(() => setShowing(true));
			},
			// Without it the picture stands still.
			() => {},
		);

		return () => {
			isOver = true;
			live?.close();
			current.replaceChildren();
			setShowing(false);
		};
	}, [gradient.id, plays]);

	return (
		<span className={styles.room}>
			{/* Drawn with the rest of the page, as the patterns beside it are. */}
			<img
				className={styles.whole}
				src={startPictureOf(gradient)}
				{...START_PICTURE}
				alt={`${gradient.name}, a gradient`}
				decoding="sync"
				draggable={false}
			/>

			<span ref={box} className={styles.whole} data-showing={isShowing || undefined} />
		</span>
	);
};
