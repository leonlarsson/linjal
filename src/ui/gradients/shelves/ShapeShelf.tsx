import { useState } from "react";

import { GRADIENT_SHAPE_LIST } from "#/doc/gradients/gradientShapes";
import { withShape } from "#/editor/gradients/gradientThrows";
import { secondOf } from "#/editor/gradients/secondShape";

import { PictureTile, Segmented } from "../../kit";
import { useStackedLayout } from "../../shell/useMediaQuery";
import { FromPicture } from "../FromPicture";
import { SmallGradient } from "../SmallGradient";
import { takePicture } from "../usePictureDrop";

import { SecondShapeTiles } from "./SecondShapeTiles";
import type { IGradientShelfProps } from "./shelves";

import styles from "./Shelves.module.css";

type TWhich = "first" | "second";

const WHICH: { value: TWhich; label: string }[] = [
	{ value: "first", label: "First shape" },
	{ value: "second", label: "Second shape" },
];

/** Every shape in the colors in hand, for the gradient's own or for a second one with it. */
export const ShapeShelf = (props: IGradientShelfProps) => {
	const { gradient, onChange } = props;
	// Elsewhere there's room for it in the bar.
	const isStacked = useStackedLayout();
	const [which, setWhich] = useState<TWhich>(secondOf(gradient) ? "second" : "first");

	return (
		<>
			<div className={styles.head}>
				<div className={styles.blends}>
					<Segmented label="Which shape" value={which} options={WHICH} onChange={setWhich} />
				</div>

				{isStacked && (
					<FromPicture
						size="sm"
						variant="ghost"
						onPicture={(picture) => void takePicture(picture, gradient, onChange)}
					/>
				)}
			</div>

			{which === "second" ? (
				<SecondShapeTiles {...props} />
			) : (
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
			)}
		</>
	);
};
