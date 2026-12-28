import {
	likelyMirrorSide,
	mirrorAxesOf,
	mirrorSideOf,
	setMirrorSide,
	type TMirrorSide,
} from "#/doc/operations";
import { changeAnimated, changeShapes } from "#/editor/animating/change";
import { applySymmetries } from "#/editor/commands/transforms";
import {
	Button,
	Section,
	SegmentedField,
	SelectField,
	SliderField,
	SwitchField,
	Tooltip,
} from "#/ui/kit";

import { Actions } from "../Actions";
import { KeyButton } from "../KeyButton";

import type { IShapeSectionsProps } from "./ShapeSections";

export const SymmetrySection = ({ shown, shapeIds }: IShapeSectionsProps) => {
	const { symmetry } = shown;

	return (
		<Section
			title="Symmetry"
			icon="symmetry"
			id="shape-symmetry"
			defaultOpen={symmetry.kind !== "none"}
		>
			<SelectField
				label="Type"
				value={symmetry.kind}
				options={[
					{ value: "none", label: "None" },
					{ value: "mirrorX", label: "Mirror horizontal" },
					{ value: "mirrorY", label: "Mirror vertical" },
					{ value: "mirrorBoth", label: "Mirror both" },
					{ value: "radial", label: "Radial" },
				]}
				onChange={(kind) =>
					changeShapes(shapeIds, (draft) => {
						// A mirror across the shape's middle would lie on the shape itself.
						// A half just drawn is mirrored across its flat side instead.
						for (const axis of draft.symmetry.kind === "none" ? mirrorAxesOf(kind) : []) {
							if (mirrorSideOf(draft, axis) === "center") {
								setMirrorSide(draft, axis, likelyMirrorSide(draft, axis));
							}
						}

						draft.symmetry.kind = kind;
					})
				}
			/>

			{mirrorAxesOf(symmetry.kind).map((axis) => (
				<SegmentedField
					key={axis}
					label={
						axis === 0 ? "Mirror line" : symmetry.kind === "mirrorY" ? "Mirror line" : "Second line"
					}
					hint="Where the shape is mirrored: across an edge of its box, so a drawn half gets its other half, or across its middle. It's the shape's origin, which can also be dragged on the canvas."
					value={(mirrorSideOf(shown, axis) ?? "") as TMirrorSide}
					options={
						axis === 0
							? [
									{ value: "start", label: "Left" },
									{ value: "center", label: "Middle" },
									{ value: "end", label: "Right" },
								]
							: [
									{ value: "start", label: "Top" },
									{ value: "center", label: "Middle" },
									{ value: "end", label: "Bottom" },
								]
					}
					onChange={(side) =>
						changeShapes(shapeIds, (draft) => {
							setMirrorSide(draft, axis, side);
						})
					}
				/>
			))}

			{symmetry.kind === "radial" && (
				<>
					<SliderField
						label="Copies"
						value={symmetry.copyCount}
						min={2}
						max={32}
						step={1}
						action={<KeyButton shapeIds={shapeIds} property="symmetry.copyCount" name="copies" />}
						onChange={(count) => changeAnimated(shapeIds, "symmetry.copyCount", count)}
					/>

					<SwitchField
						label="Kaleidoscope"
						checked={symmetry.isMirrored}
						hint="Mirrors every other copy."
						onChange={(isMirrored) =>
							changeShapes(shapeIds, (draft) => {
								draft.symmetry.isMirrored = isMirrored;
							})
						}
					/>
				</>
			)}

			{symmetry.kind !== "none" && (
				<Actions>
					<Tooltip label="Makes the mirrored copies real points of this shape, joined where they meet, so each side can be edited and filled by itself.">
						<Button size="sm" onClick={applySymmetries}>
							Apply symmetry
						</Button>
					</Tooltip>
				</Actions>
			)}
		</Section>
	);
};
