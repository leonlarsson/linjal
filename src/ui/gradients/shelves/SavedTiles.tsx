import { useRef } from "react";

import { gradientToLink } from "#/editor/gradients/gradientLink";
import { inPlaceOf } from "#/editor/gradients/loop";
import { nameOfGradient } from "#/editor/gradients/readyGradients";
import { type ISavedGradient, removeSaved } from "#/editor/gradients/savedGradients";

import { IconButton, PictureTile, useKeepsFocus } from "../../kit";
import { SmallGradient } from "../SmallGradient";

import type { IGradientShelfProps } from "./shelves";

import styles from "./Shelves.module.css";

interface ISavedTilesProps extends IGradientShelfProps {
	saved: ISavedGradient[];
}

/** The gradients saved in this browser, each with a way to remove it. */
export const SavedTiles = ({ saved, gradient, onChange }: ISavedTilesProps) => {
	const inHand = gradientToLink(gradient);
	const tiles = useRef<HTMLFieldSetElement>(null);
	useKeepsFocus(tiles, "[data-saved]");

	return (
		<fieldset ref={tiles} className={styles.tiles} aria-label="Saved gradients">
			{saved.map((one) => {
				const name = nameOfGradient(one.gradient);
				const isLoop = one.gradient.others.length > 0;
				const isWhole = isLoop || gradient.others.length === 0;

				return (
					<div key={one.id} className={styles.saved} data-saved="">
						<PictureTile
							name={name}
							label={isLoop ? `${name}, a loop` : undefined}
							isPicked={one.link === inHand}
							onPick={() => onChange(isWhole ? one.gradient : inPlaceOf(gradient, one.gradient))}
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
