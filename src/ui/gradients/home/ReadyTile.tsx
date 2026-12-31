import { Link } from "@tanstack/react-router";

import { gradientShapeOf } from "#/doc/gradients/gradientShapes";
import type { IReadyGradient } from "#/editor/gradients/readyGradients";

import { pictureOfReady, wallPictureOf } from "../readyPicture";

import type { IGradientsSearch } from "./useGradientsWall";

import styles from "./ReadyWall.module.css";

declare module "@tanstack/react-router" {
	interface HistoryState {
		/** What was looked for among all the gradients where this one was opened. */
		gradientsFrom?: IGradientsSearch;
	}
}

interface IReadyTileProps {
	ready: IReadyGradient;
	/** As large as four, with a picture that's sharp at that size. */
	isLarge?: boolean;
	isLazy?: boolean;
	from?: IGradientsSearch;
	tabIndex?: number;
	onFocus?: () => void;
}

/** A ready-made gradient, which opens its page. */
export const ReadyTile = ({
	ready: { id, name, gradient },
	isLarge = false,
	isLazy = true,
	from,
	...ofLink
}: IReadyTileProps) => (
	<li data-large={isLarge || undefined}>
		<Link
			{...ofLink}
			to="/gradients/examples/$id"
			params={{ id }}
			state={{ gradientsFrom: from }}
			className={styles.tile}
			data-example={id}
			draggable={false}
		>
			<img
				className={styles.picture}
				src={pictureOfReady(id)}
				{...(isLarge && {
					srcSet: `${pictureOfReady(id)} 640w, ${wallPictureOf(id)} 1600w`,
					sizes: "(max-width: 760px) 100vw, (max-width: 1100px) 67vw, 50vw",
				})}
				width={640}
				height={400}
				alt={`${name}: ${gradientShapeOf(gradient.shape).line.toLowerCase()}`}
				loading={isLazy ? "lazy" : undefined}
				decoding="async"
				draggable={false}
			/>

			<span className={styles.name}>{name}</span>
		</Link>
	</li>
);
