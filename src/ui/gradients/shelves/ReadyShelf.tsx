import { READY_GRADIENTS, readyAsItCame, readyIn } from "#/editor/gradients/readyGradients";

import { PictureTile } from "../../kit";
import { pictureOfReady } from "../readyPicture";

import type { IGradientShelfProps } from "./shelves";

import styles from "./Shelves.module.css";

/** The ready-made ones, each by its picture. */
export const ReadyShelf = ({ gradient, onChange }: IGradientShelfProps) => {
	const inHand = readyAsItCame(gradient);

	return (
		<fieldset className={styles.tiles} aria-label="Ready-made gradients">
			{READY_GRADIENTS.map((ready) => (
				<PictureTile
					key={ready.id}
					name={ready.name}
					isPicked={ready.id === inHand?.id}
					onPick={() => onChange(readyIn(ready, gradient))}
				>
					<img
						className={styles.picture}
						src={pictureOfReady(ready.id)}
						width={640}
						height={400}
						alt=""
						loading="lazy"
						decoding="async"
						draggable={false}
					/>
				</PictureTile>
			))}
		</fieldset>
	);
};
