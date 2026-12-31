import { GRADIENT_SHAPE_LIST } from "#/doc/gradients/gradientShapes";
import { withShape } from "#/editor/gradients/gradientThrows";

import { PictureTile } from "../../kit";
import { useStackedLayout } from "../../shell/useMediaQuery";
import { FromPicture } from "../FromPicture";
import { SmallGradient } from "../SmallGradient";
import { takePicture } from "../usePictureDrop";

import type { IGradientShelfProps } from "./shelves";

import styles from "./Shelves.module.css";

/** Every shape in the colors in hand. */
export const ShapeShelf = ({ gradient, onChange }: IGradientShelfProps) => {
	// Elsewhere there's room for it in the bar.
	const isStacked = useStackedLayout();

	return (
		<>
			{isStacked && (
				<div className={styles.head}>
					<FromPicture
						size="sm"
						variant="ghost"
						onPicture={(picture) => void takePicture(picture, gradient, onChange)}
					/>
				</div>
			)}

			<fieldset className={styles.tiles} aria-label="Shapes">
				{GRADIENT_SHAPE_LIST.map(({ id, name }) => (
					<PictureTile
						key={id}
						name={name}
						isPicked={id === gradient.shape}
						onPick={() => id !== gradient.shape && onChange(withShape(gradient, id))}
					>
						<SmallGradient
							gradient={
								id === gradient.shape
									? gradient
									: {
											...withShape(gradient, id),
											bends: [],
											effects: [],
											turn: 0,
											shiftX: 0,
											shiftY: 0,
										}
							}
						/>
					</PictureTile>
				))}
			</fieldset>
		</>
	);
};
