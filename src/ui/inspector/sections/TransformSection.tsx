import { centerOrigin, moveOrigin } from "#/doc/operations";
import { changeAnimated, changeShapes } from "#/editor/animating/change";
import { flipSelection, turnSelection } from "#/editor/commands/arranging";
import { applyTransforms, resetTransforms } from "#/editor/commands/transforms";
import { useEditor } from "#/editor/store/store";
import {
	Field,
	IconButton,
	IconButtonGroup,
	More,
	NumberField,
	Section,
	VectorField,
} from "#/ui/kit";

import { KeyButton } from "../KeyButton";

import type { IShapeSectionsProps } from "./ShapeSections";

import styles from "../Inspector.module.css";

/** The chain between Scale's two numbers: the `scaleKeepsProportion` preference. */
export const useScaleLink = () => {
	const isLinked = useEditor((s) => s.preferences.scaleKeepsProportion);
	const setPreferences = useEditor((s) => s.setPreferences);

	return {
		isLinked,
		onChange: (scaleKeepsProportion: boolean) => setPreferences({ scaleKeepsProportion }),
		label: "Keep proportion",
		about: "Width and height change together. Off, each changes alone.",
	};
};

export const TransformSection = ({ shown, shapeIds }: IShapeSectionsProps) => {
	const { transform } = shown;
	const scaleLink = useScaleLink();

	return (
		<Section title="Transform" id="shape-transform">
			<VectorField
				label="Position"
				value={[transform.x, transform.y]}
				step={1}
				action={
					<KeyButton
						shapeIds={shapeIds}
						property={["transform.x", "transform.y"]}
						name="position"
					/>
				}
				onChange={([x, y]) => {
					if (x !== transform.x) {
						changeAnimated(shapeIds, "transform.x", x);
					}

					if (y !== transform.y) {
						changeAnimated(shapeIds, "transform.y", y);
					}
				}}
			/>

			<NumberField
				label="Rotation"
				value={transform.rotation}
				step={1}
				suffix="°"
				action={<KeyButton shapeIds={shapeIds} property="transform.rotation" name="rotation" />}
				onChange={(rotation) => changeAnimated(shapeIds, "transform.rotation", rotation)}
			/>

			<VectorField
				label="Scale"
				labels={["W", "H"]}
				value={[Math.round(transform.scaleX * 1000) / 10, Math.round(transform.scaleY * 1000) / 10]}
				step={1}
				suffix="%"
				link={scaleLink}
				action={
					<KeyButton
						shapeIds={shapeIds}
						property={["transform.scaleX", "transform.scaleY"]}
						name="scale"
					/>
				}
				onChange={([x, y]) => {
					if (x / 100 !== transform.scaleX) {
						changeAnimated(shapeIds, "transform.scaleX", x / 100);
					}

					if (y / 100 !== transform.scaleY) {
						changeAnimated(shapeIds, "transform.scaleY", y / 100);
					}
				}}
			/>

			<Field label="Orientation">
				<span className={styles.buttonSets}>
					<IconButtonGroup>
						<IconButton
							size="sm"
							icon="flipH"
							label="Flip horizontal"
							onClick={() => flipSelection("horizontal")}
						/>

						<IconButton
							size="sm"
							icon="flipV"
							label="Flip vertical"
							onClick={() => flipSelection("vertical")}
						/>

						<IconButton
							size="sm"
							icon="rotateCcw"
							label="Rotate 90° counterclockwise"
							onClick={() => turnSelection(-90)}
						/>

						<IconButton
							size="sm"
							icon="rotateCw"
							label="Rotate 90° clockwise"
							onClick={() => turnSelection(90)}
						/>
					</IconButtonGroup>

					<IconButtonGroup>
						<IconButton size="sm" icon="reset" label="Reset transform" onClick={resetTransforms} />

						<IconButton size="sm" icon="merge" label="Apply transform" onClick={applyTransforms} />
					</IconButtonGroup>
				</span>
			</Field>

			<NumberField
				label="Corner radius"
				value={shown.cornerRadius}
				min={0}
				max={10000}
				step={1}
				hint="Rounds every corner where two edges meet. A point can have a radius of its own, set while editing points."
				action={<KeyButton shapeIds={shapeIds} property="cornerRadius" name="corner radius" />}
				onChange={(value) => changeAnimated(shapeIds, "cornerRadius", value)}
			/>

			<More id="shape-transform-more">
				<VectorField
					label="Origin"
					value={[shown.origin[0], shown.origin[1]]}
					step={1}
					hint="The point the shape rotates and scales around."
					action={
						<IconButton
							size="sm"
							icon="target"
							label="Center origin"
							about="Moves the origin to the middle of the shape."
							onClick={() => changeShapes(shapeIds, (draft) => centerOrigin(draft))}
						/>
					}
					onChange={(origin) =>
						changeShapes(shapeIds, (draft) => moveOrigin(draft, origin), "origin")
					}
				/>
			</More>
		</Section>
	);
};
