import { GRADIENT_SHAPE_LIST } from "#/doc/gradients/gradientShapes";
import { withShape } from "#/editor/gradients/gradientThrows";

import { PictureTile } from "../../kit";
import { SmallGradient } from "../SmallGradient";

import type { IGradientShelfProps } from "./shelves";

import styles from "./Shelves.module.css";

/** Every shape in the colors in hand. */
export const ShapeShelf = ({ gradient, onChange }: IGradientShelfProps) => (
	<fieldset className={styles.tiles} aria-label="Shapes">
		{GRADIENT_SHAPE_LIST.map(({ id, name, line }) => (
			<PictureTile
				key={id}
				name={name}
				about={line}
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
);
