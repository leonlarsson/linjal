import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";

import {
	gradientThisVisit,
	type IStartGradient,
	nextGradient,
	showGradient,
} from "#/editor/gradients/startGradients";

import { GradientPicture, startPictureOf } from "./GradientPicture";
import { RandomizeButton } from "./RandomizeButton";

import styles from "./Halves.module.css";

const fetched = (gradient: IStartGradient) =>
	Object.assign(new Image(), { src: startPictureOf(gradient) })
		.decode()
		.catch(() => {});

/** One gradient, opening as the very one it is, and another at a press. */
export const GradientsHalf = () => {
	const [shown, setShown] = useState(gradientThisVisit);
	const [isPointedAt, setPointedAt] = useState(false);
	const next = useRef<{ gradient: IStartGradient; isFetched: Promise<unknown> } | null>(null);
	const isBusy = useRef(false);
	/** The next one, on its way from when the button is pointed at. */
	const prepare = () => {
		if (!next.current) {
			const gradient = nextGradient();
			next.current = { gradient, isFetched: fetched(gradient) };
		}

		return next.current;
	};

	const randomize = async () => {
		if (isBusy.current) {
			return;
		}

		isBusy.current = true;
		const other = prepare();
		await other.isFetched;
		setShown(showGradient(other.gradient));
		next.current = null;
		isBusy.current = false;
		// Whoever presses once is likely to press again.
		prepare();
	};

	return (
		<section className={styles.half} data-half="gradients" aria-label="Gradients">
			<div className={styles.last}>
				<Link
					to="/gradients/editor"
					hash={shown.id}
					className={styles.picture}
					aria-label={`Open ${shown.name} in gradient editor`}
					draggable={false}
					onPointerEnter={({ pointerType }) => setPointedAt(pointerType !== "touch")}
					onPointerLeave={() => setPointedAt(false)}
					onFocus={({ currentTarget }) => setPointedAt(currentTarget.matches(":focus-visible"))}
					onBlur={() => setPointedAt(false)}
				>
					<GradientPicture gradient={shown} isPlaying={isPointedAt} />

					<span className={styles.tag}>{shown.name}</span>
				</Link>
			</div>

			<div className={styles.words}>
				<div className={styles.nameRow}>
					<h2 className={styles.name}>
						<Link to="/gradients" className={styles.nameLink}>
							Gradients
						</Link>
					</h2>

					<RandomizeButton
						label="Randomize gradient"
						onPrepare={prepare}
						onClick={() => void randomize()}
					/>
				</div>

				<p className={styles.about}>Flowing color, clouds and rain, still or moving.</p>

				<div className={styles.acts}>
					<Link to="/gradients/editor" className={styles.main}>
						Make a gradient
					</Link>

					<Link to="/gradients" className={styles.other}>
						See them all
					</Link>
				</div>
			</div>
		</section>
	);
};
