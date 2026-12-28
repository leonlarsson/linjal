import { type CSSProperties, memo, useLayoutEffect, useRef, useState } from "react";

import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import type { IExploreStep } from "#/editor/explore/explore";

import { releaseFocusAfterPointerClick, Unseen } from "../kit";
import { ImageCanvas } from "../patterns/ImageCanvas";

import type { ITile, TExploreView } from "./exploreView";
import { wallPictureOf } from "./readyMade";

import styles from "./ExploreStage.module.css";

/** What a pattern is, in words: its kind, and how it came from the one it was round. */
export const nameOfStep = ({ picture, change }: IExploreStep) => {
	const kind = patternKindOf(picture.settings.kind).name;

	return change && change !== kind ? `${kind}, ${change.toLowerCase()}` : kind;
};

interface IExploreTileProps extends ITile {
	view: TExploreView;
	/** How wide the pictures of its wall are beside their height. */
	shape: number;
	small?: ImageBitmap;
	large?: ImageBitmap;
	isResting: boolean;
	/** Alone across the window. */
	isFilled: boolean;
}

/** One picture on Explore's walls. Where it is, is the view's: this is only what's in it. */
export const ExploreTile = memo(
	({ step, spot, on, view, shape, small, large, isResting, isFilled }: IExploreTileProps) => {
		const button = useRef<HTMLButtonElement>(null);
		const { id } = step;
		useLayoutEffect(() => {
			view.register(id, button.current);

			return () => view.register(id, null);
		}, [view, id]);
		// The page is sent with these: the browser takes the width that fits, and keeps to it.
		const [ready] = useState(() => wallPictureOf(step));
		const [sizes] = useState(
			spot === "middle"
				? "(orientation: portrait) 95vw, 58vw"
				: "(orientation: portrait) and (max-width: 599px) 46vw, (orientation: portrait) 32vw, 58vw",
		);
		// The fine picture takes a moment to lay down, so it waits for the view to rest.
		const fine = useRef<ImageBitmap>(undefined);

		if (isResting && large && spot === "middle") {
			fine.current = large;
		}

		const isMiddle = spot === "middle" && on === "here";

		return (
			// Its place is one element's and its moving another's, so a frame works out no places.
			<div className={styles.place} data-spot={spot} style={{ "--shape": shape } as CSSProperties}>
				<button
					ref={button}
					type="button"
					className={styles.tile}
					data-tile={id}
					data-made={small || ready ? "" : undefined}
					data-filled={isMiddle && isFilled ? "" : undefined}
					tabIndex={on === "here" ? 0 : -1}
					onClick={(event) => {
						view.press(id);
						releaseFocusAfterPointerClick(event);
					}}
					onFocus={(event) => {
						if (event.currentTarget.matches(":focus-visible")) {
							view.pointAt(id);
						}
					}}
				>
					<span className={styles.picture}>
						{ready ? (
							<img
								className={styles.image}
								src={ready.small}
								srcSet={ready.srcSet}
								sizes={sizes}
								alt=""
								draggable={false}
							/>
						) : (
							<ImageCanvas className={styles.image} image={small} />
						)}

						{fine.current && (
							<span className={styles.fine} data-fine>
								<ImageCanvas className={styles.image} image={fine.current} />
							</span>
						)}

						<span className={styles.played} data-played />
					</span>

					<Unseen>
						{isMiddle
							? isFilled
								? `Back to the wall round ${nameOfStep(step)}`
								: `${nameOfStep(step)}, seen whole`
							: `Go to ${nameOfStep(step)}`}
					</Unseen>
				</button>
			</div>
		);
	},
);
