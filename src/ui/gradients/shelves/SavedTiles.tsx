import { gradientToLink } from "#/editor/gradients/gradientLink";
import { inPlaceOf } from "#/editor/gradients/loop";
import { nameOfGradient } from "#/editor/gradients/readyGradients";
import { type ISavedGradient, removeSaved } from "#/editor/gradients/savedGradients";

import { IconButton, PictureTile } from "../../kit";
import { SmallGradient } from "../SmallGradient";

import type { IGradientShelfProps } from "./shelves";

import styles from "./Shelves.module.css";

interface ISavedTilesProps extends IGradientShelfProps {
	saved: ISavedGradient[];
}

/** The gradients saved in this browser, each with a way to take it away. */
export const SavedTiles = ({ saved, gradient, onChange }: ISavedTilesProps) => {
	const inHand = gradientToLink(gradient);

	return (
		<fieldset className={styles.tiles} aria-label="Saved gradients">
			{saved.map((one) => {
				const name = nameOfGradient(one.gradient);
				const isLoop = one.gradient.others.length > 0;

				return (
					<div key={one.id} className={styles.saved}>
						<PictureTile
							name={name}
							label={isLoop ? `${name}, a loop` : undefined}
							isPicked={one.link === inHand}
							onPick={() => onChange(isLoop ? one.gradient : inPlaceOf(gradient, one.gradient))}
						>
							<SmallGradient gradient={one.gradient} />
						</PictureTile>

						<span className={styles.remove}>
							<IconButton
								icon="trash"
								size="sm"
								label={`Remove ${name}`}
								onClick={() => removeSaved(one.id)}
							/>
						</span>
					</div>
				);
			})}
		</fieldset>
	);
};
