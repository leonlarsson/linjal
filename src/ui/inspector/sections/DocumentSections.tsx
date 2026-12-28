import { useState } from "react";

import { poseBackground } from "#/doc/animation/pose";
import { DOCUMENT_ID, type TDoc } from "#/doc/schema";
import { changeAnimated } from "#/editor/animating/change";
import { openPatternDialog, useWhyNoPatternInside } from "#/editor/commands/patterns";
import { useEditor } from "#/editor/store/store";
import {
	Button,
	ColorField,
	ColorSwatch,
	IconButton,
	OwnedFields,
	Section,
	SelectField,
	SliderField,
	SwitchField,
	Tooltip,
} from "#/ui/kit";

import { Actions } from "../Actions";
import { ArtboardFields } from "../ArtboardSettings";
import { KeyButton } from "../KeyButton";

import styles from "../Inspector.module.css";

/** Fill's other way: a pattern clipped to the shape, as the right-click menu has it. */
export const PatternInside = () => {
	const whyNot = useWhyNoPatternInside();
	const button = (
		<Button
			size="sm"
			icon="wand"
			disabled={whyNot !== null}
			disabledReason={whyNot ?? undefined}
			onClick={() => openPatternDialog("outline")}
		>
			Fill with pattern…
		</Button>
	);

	return (
		<Actions>
			{/* It lies on the shape rather than being its paint, so it says so. */}
			{whyNot === null ? (
				<Tooltip label="Adds a pattern cut to this shape, as a group of its own">{button}</Tooltip>
			) : (
				button
			)}
		</Actions>
	);
};

// ---------------------------------------------------------------- the document

/**
 * The document's colours, offered by every color field. A click picks one to change or remove
 * below; the add button puts a new one at the end, picked.
 */
export const PaletteSection = ({ palette }: { palette: string[] }) => {
	const commit = useEditor((s) => s.commit);
	const [pickedIndex, setPickedIndex] = useState<number | null>(null);
	const picked = pickedIndex !== null && pickedIndex < palette.length ? pickedIndex : null;

	return (
		<Section title="Palette" icon="palette" id="doc-palette" isWholeTab>
			<div className={styles.palette}>
				{palette.map((color, index) => (
					<ColorSwatch
						// biome-ignore lint/suspicious/noArrayIndexKey: a palette may hold the same colour twice
						key={index}
						color={color}
						label={color}
						isSelected={index === picked}
						onClick={() => setPickedIndex(index === picked ? null : index)}
					/>
				))}

				<IconButton
					size="sm"
					icon="plus"
					label="Add color"
					onClick={() => {
						commit((draft) => {
							draft.palette.push(picked === null ? "#ffffff" : palette[picked]);
						});
						setPickedIndex(palette.length);
					}}
				/>
			</div>

			<ColorField
				label="Color"
				hint="The picked color of the palette."
				disabled={picked === null}
				value={picked === null ? "#ffffff" : palette[picked]}
				onChange={(color) => {
					if (picked === null) {
						return;
					}

					commit(
						(draft) => {
							draft.palette[picked] = color;
						},
						{ coalesce: `palette-${picked}` },
					);
				}}
				action={
					<IconButton
						size="sm"
						icon="trash"
						label="Remove color"
						disabled={picked === null}
						onClick={() => {
							if (picked === null) {
								return;
							}

							commit((draft) => {
								draft.palette.splice(picked, 1);
							});
							setPickedIndex(null);
						}}
					/>
				}
			/>
		</Section>
	);
};

/** How large the drawing is. */
export const ArtboardSection = () => (
	<Section title="Artboard" icon="image" id="doc-artboard" isWholeTab>
		<ArtboardFields />
	</Section>
);

/** The key button of one of the background's settings, and the write that goes with it. */
const DOCUMENT = [DOCUMENT_ID];

export const BackgroundSection = ({ doc }: { doc: TDoc }) => {
	const commit = useEditor((s) => s.commit);
	const time = useEditor((s) => s.time);
	// As its keyframes have it at the playhead.
	const background = poseBackground(doc, time);

	return (
		<>
			<Section title="Background" icon="layers" id="doc-background" isWholeTab>
				<SwitchField
					label="Transparent"
					checked={background.isTransparent}
					hint={
						background.isTransparent
							? "Exports have no background. The checkerboard only shows in the editor."
							: undefined
					}
					onChange={(isTransparent) =>
						commit((draft) => {
							draft.background.isTransparent = isTransparent;
						})
					}
				/>

				<ColorField
					label="Color"
					value={background.color}
					swatches={doc.palette}
					disabled={background.isTransparent}
					action={
						<KeyButton shapeIds={DOCUMENT} property="background.color" name="background color" />
					}
					onChange={(color) => changeAnimated(DOCUMENT, "background.color", color)}
				/>

				<OwnedFields
					name="Pattern"
					namePrefix="Pattern"
					owner={
						<SelectField
							label="Pattern"
							value={background.pattern}
							disabled={background.isTransparent}
							options={[
								{ value: "none", label: "None" },
								{ value: "grid", label: "Grid" },
								{ value: "dots", label: "Dots" },
								{ value: "hexagons", label: "Hexagons" },
								{ value: "triangles", label: "Triangles" },
							]}
							onChange={(pattern) =>
								commit((draft) => {
									draft.background.pattern = pattern;
								})
							}
						/>
					}
				>
					<ColorField
						label="Color"
						disabled={background.pattern === "none" || background.isTransparent}
						value={background.patternColor}
						swatches={doc.palette}
						action={
							<KeyButton
								shapeIds={DOCUMENT}
								property="background.patternColor"
								name="pattern color"
							/>
						}
						onChange={(color) => changeAnimated(DOCUMENT, "background.patternColor", color)}
					/>

					<SliderField
						label="Cell size"
						disabled={background.pattern === "none" || background.isTransparent}
						value={background.patternSize}
						min={4}
						max={128}
						step={1}
						action={
							<KeyButton shapeIds={DOCUMENT} property="background.patternSize" name="cell size" />
						}
						onChange={(size) => changeAnimated(DOCUMENT, "background.patternSize", size)}
					/>

					<SliderField
						label={background.pattern === "dots" ? "Dot radius" : "Line width"}
						disabled={background.pattern === "none" || background.isTransparent}
						value={background.patternLineWidth}
						min={0.25}
						max={8}
						step={0.25}
						action={
							<KeyButton
								shapeIds={DOCUMENT}
								property="background.patternLineWidth"
								name={background.pattern === "dots" ? "dot radius" : "line width"}
							/>
						}
						onChange={(width) => changeAnimated(DOCUMENT, "background.patternLineWidth", width)}
					/>
				</OwnedFields>
			</Section>
		</>
	);
};
