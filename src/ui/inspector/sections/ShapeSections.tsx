import { type TDoc } from "#/doc/schema";
import { type TShape } from "#/doc/schema/shape";
import { changeAnimated, changeShapes } from "#/editor/animating/change";
import { clearKeys } from "#/editor/commands/keyframes";
import { selectLinked, unlinkSelection } from "#/editor/commands/links";
import { enterPixels } from "#/editor/pixels/pictures";
import { convertToShapes } from "#/editor/pixels/toShape";
import { useEditor } from "#/editor/store/store";
import { Button, Field, Section, SelectField, SliderField, Tooltip } from "#/ui/kit";
import { PixelSizeLine } from "#/ui/pixels/PixelPanel";

import { Actions } from "../Actions";
import { BLENDS } from "../blends";
import { KeyButton } from "../KeyButton";
import { type ILook, type ILookTarget } from "../StyleSections";

// ---------------------------------------------------------------- one or more shapes

export const lookTargetOf = (
	shown: TShape,
	shapeIds: string[],
	swatches: string[],
): ILookTarget => ({
	look: shown,
	change: (recipe, coalesce) =>
		changeShapes(shapeIds, (draft) => recipe(draft as ILook), `look-${coalesce}`),
	set: (property, value) => changeAnimated(shapeIds, property, value),
	clearAnimatable: (property, coalesce) => clearKeys(shapeIds, property, coalesce),
	shapeIds,
	swatches,
	idPrefix: "shape",
});

export interface IShapeSectionsProps {
	/** The first of the shapes, as its keyframes have it at the playhead. */
	shown: TShape;
	shapeIds: string[];
	doc: TDoc;
}

/** Linked copies: how many places this drawing is in, and the way out. */
export const LinkSection = ({ shapes }: { shapes: TShape[] }) => {
	const all = useEditor((s) => s.doc.shapes);
	const links = new Set(shapes.flatMap((shape) => (shape.linkId === null ? [] : [shape.linkId])));
	const linkedCount = all.filter(
		(shape) => shape.linkId !== null && links.has(shape.linkId),
	).length;

	if (linkedCount < 2) {
		return null;
	}

	return (
		<Section title="Linked copies" id="links">
			<Field
				label="Copies"
				hint="This drawing is in several places. A change to its points, colors, stroke or effects shows in all of them; each keeps its own name, position, rotation and scale."
			>
				<span data-linked-count="">{linkedCount}</span>
			</Field>

			<Actions>
				<Button size="sm" onClick={selectLinked}>
					Select all
				</Button>

				<Tooltip label="The selected copies become shapes of their own: they keep their look and stop following.">
					<Button size="sm" onClick={unlinkSelection}>
						Unlink
					</Button>
				</Tooltip>
			</Actions>
		</Section>
	);
};

/** A group as its keyframes have it at the playhead. */
/** A pixel picture, with the way to its own tools and settings. */
export const PixelsSection = ({ shape }: { shape: TShape }) => {
	return shape.pixels ? (
		<Section title="Pixels" id="inspector.pixels">
			<PixelSizeLine shape={{ ...shape, pixels: shape.pixels }} />

			<Actions>
				<Button size="sm" icon="pixel" onClick={() => enterPixels(shape.id)}>
					Edit pixels
				</Button>

				<Tooltip label="Makes it points and lines, each patch of color a surface to fill. The pixel tools don't work on it after.">
					<Button size="sm" onClick={() => void convertToShapes()}>
						Convert to shapes
					</Button>
				</Tooltip>
			</Actions>
		</Section>
	) : null;
};

export const AppearanceSection = ({ shown, shapeIds }: IShapeSectionsProps) => (
	<Section title="Appearance" icon="sun" id="shape-appearance">
		<SliderField
			label="Opacity"
			value={Math.round(shown.opacity * 100)}
			min={0}
			max={100}
			step={1}
			suffix="%"
			action={<KeyButton shapeIds={shapeIds} property="opacity" name="opacity" />}
			onChange={(value) => changeAnimated(shapeIds, "opacity", value / 100)}
		/>

		<SelectField
			label="Blend"
			value={shown.blend}
			options={BLENDS}
			onChange={(blend) =>
				changeShapes(shapeIds, (draft) => {
					draft.blend = blend;
				})
			}
		/>

		<SliderField
			label="Hue shift"
			value={shown.hueShift}
			min={-180}
			max={180}
			step={1}
			suffix="°"
			action={<KeyButton shapeIds={shapeIds} property="hueShift" name="hue shift" />}
			onChange={(value) => changeAnimated(shapeIds, "hueShift", value)}
		/>
	</Section>
);
