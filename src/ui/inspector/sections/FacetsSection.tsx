import { topologyOf } from "#/doc/geometry/topology";
import { changeAnimated, changeShapes } from "#/editor/animating/change";
import { setOverlay } from "#/editor/canvas/toolOverlay";
import { pickShape } from "#/editor/tools/select";
import {
	Button,
	Field,
	Hint,
	IconButton,
	NumberField,
	OwnedFields,
	PickField,
	Section,
	SliderField,
} from "#/ui/kit";

import { KeyButton } from "../KeyButton";

import { setShines } from "./LightSection";
import { type IShapeSectionsProps } from "./ShapeSections";
import { ShapeLink } from "./TextSections";

/** Surfaces shaded as the faces of one lit solid, anew whenever the shape is drawn. */
export const FacetsSection = ({ shown, shapeIds, doc }: IShapeSectionsProps) => {
	const { facets } = shown;
	const lights = doc.shapes.filter((shape) => facets.lightIds.includes(shape.id));
	const setLights = (recipe: (lightIds: string[]) => string[]) =>
		changeShapes(shapeIds, (draft) => {
			draft.facets.lightIds = recipe(draft.facets.lightIds);
		});
	const addLight = (id: string) => setLights((ids) => (ids.includes(id) ? ids : [...ids, id]));
	// Any other shape can be a light, the top of the layer list first.
	const others = doc.shapes
		.filter((shape) => !shapeIds.includes(shape.id) && !facets.lightIds.includes(shape.id))
		.map((shape) => ({ value: shape.id, label: shape.name }))
		.reverse();
	const surfaceCount = topologyOf(shown).surfaces.length;
	const ownFills = Object.values(shown.surfaces).filter((paint) => paint !== null).length;

	return (
		<Section
			title="Facets"
			icon="triangle"
			id="shape-facets"
			toggle={{
				checked: facets.enabled,
				onChange: (enabled) =>
					changeShapes(shapeIds, (draft) => {
						draft.facets.enabled = enabled;
					}),
			}}
		>
			{surfaceCount === 0 ? (
				<Hint>No surfaces yet. Edges that close a loop make a surface.</Hint>
			) : shown.fill?.kind !== "solid" ? (
				<Hint tone="warning">Facets shade a plain color. Set the fill to a color first.</Hint>
			) : null}

			<OwnedFields
				name="Lights"
				keywords="reach color"
				owner={
					<>
						{lights.map((light) => (
							<Field
								key={light.id}
								label="Light"
								hint="A shape that is a light here: surfaces are lighter the nearer they are to it, wherever it's moved, keyframed or sent along a path. Its own Light settings say where it shines from and how strongly."
								action={
									<>
										<IconButton
											size="sm"
											icon={light.light.isOff ? "eyeOff" : "eye"}
											label={`${light.light.isOff ? "Turn on" : "Turn off"} ${light.name}`}
											about="On all it lights. The shape itself still shows."
											onClick={() => setShines([light.id], light.light.isOff === true)}
										/>

										<IconButton
											size="sm"
											icon="trash"
											label={`Remove light ${light.name}`}
											onClick={() => setLights((ids) => ids.filter((id) => id !== light.id))}
										/>
									</>
								}
							>
								<ShapeLink shape={light} />
							</Field>
						))}

						<PickField
							label={lights.length > 0 ? "Add light" : "Light"}
							hint="Makes another shape a light: surfaces are lighter the nearer they are to it, wherever it's moved, keyframed or sent along a path. Several lights add up. With none, the shape is lit from an angle."
							value={null}
							placeholder={lights.length > 0 ? "Choose a shape" : "None"}
							options={others}
							onChange={addLight}
							onHighlight={(id) => setOverlay({ pointedIds: id ? [id] : [] })}
							action={
								<IconButton
									size="sm"
									icon="target"
									label="Pick on canvas"
									about="Then click the shape that is the light."
									onClick={() =>
										pickShape(
											"Click the shape that is the light · Esc: cancel",
											(id) => shapeIds.includes(id) || !doc.shapes.some((shape) => shape.id === id),
											addLight,
										)
									}
								/>
							}
						/>
					</>
				}
			>
				{lights.length > 0 && (
					<>
						<NumberField
							label="Reach"
							hint="How far each light reaches: a surface that far from it gets none of it."
							value={Math.round(facets.lightReach)}
							min={1}
							max={10000}
							step={10}
							suffix="px"
							action={
								<KeyButton shapeIds={shapeIds} property="facets.lightReach" name="light reach" />
							}
							onChange={(reach) => changeAnimated(shapeIds, "facets.lightReach", reach)}
						/>

						<SliderField
							label="Light color"
							hint="How much of each light's own color shows on what it lights: its fill's color, or its stroke's."
							value={Math.round(facets.lightTint * 100)}
							min={0}
							max={100}
							step={1}
							suffix="%"
							action={
								<KeyButton shapeIds={shapeIds} property="facets.lightTint" name="light color" />
							}
							onChange={(value) => changeAnimated(shapeIds, "facets.lightTint", value / 100)}
						/>
					</>
				)}
			</OwnedFields>

			{lights.length === 0 && (
				<SliderField
					label="Light angle"
					hint="Where the light comes from: surfaces on that side of the shape are lighter, those on the far side darker."
					value={Math.round(facets.lightAngle)}
					min={-180}
					max={180}
					step={1}
					suffix="°"
					action={<KeyButton shapeIds={shapeIds} property="facets.lightAngle" name="light angle" />}
					onChange={(angle) => changeAnimated(shapeIds, "facets.lightAngle", angle)}
				/>
			)}

			<SliderField
				label="Focus"
				hint="Narrows what's lit: at 0 the shape grades evenly from light to dark, higher leaves a smaller bright patch and the rest dark."
				value={Math.round(facets.focus * 100)}
				min={0}
				max={100}
				step={1}
				suffix="%"
				action={<KeyButton shapeIds={shapeIds} property="facets.focus" name="light focus" />}
				onChange={(value) => changeAnimated(shapeIds, "facets.focus", value / 100)}
			/>

			<SliderField
				label="Contrast"
				hint="How far apart the lightest and darkest surfaces are."
				value={Math.round(facets.contrast * 100)}
				min={0}
				max={100}
				step={1}
				suffix="%"
				action={<KeyButton shapeIds={shapeIds} property="facets.contrast" name="facet contrast" />}
				onChange={(value) => changeAnimated(shapeIds, "facets.contrast", value / 100)}
			/>

			<SliderField
				label="Variation"
				hint="How much each surface strays from its neighbors, so they read as separate faces."
				value={Math.round(facets.variation * 100)}
				min={0}
				max={100}
				step={1}
				suffix="%"
				action={
					<KeyButton shapeIds={shapeIds} property="facets.variation" name="facet variation" />
				}
				onChange={(value) => changeAnimated(shapeIds, "facets.variation", value / 100)}
			/>

			<SliderField
				label="Detail"
				hint="How finely the light is worked out. Each step shades every surface in four times as many pieces, so light grades across a surface and a light's edge is clean on a coarse mesh; the surfaces themselves stay as they are. Each step is also four times the drawing, so a large mesh gets slow at 3."
				value={facets.detail}
				min={0}
				max={3}
				step={1}
				onChange={(detail) =>
					changeShapes(shapeIds, (draft) => {
						draft.facets.detail = detail;
					})
				}
			/>

			{ownFills > 0 && (
				<Field
					label={`${ownFills} own ${ownFills === 1 ? "fill" : "fills"}`}
					hint="Surfaces with a fill of their own keep it and aren't shaded. Clearing gives them back to the shape's fill."
				>
					<Button
						size="sm"
						variant="ghost"
						onClick={() =>
							changeShapes(shapeIds, (draft) => {
								// Surfaces kept empty stay so: a letter's holes aren't fills to clear.
								draft.surfaces = Object.fromEntries(
									Object.entries(draft.surfaces).filter(([, paint]) => paint === null),
								);
							})
						}
					>
						Clear
					</Button>
				</Field>
			)}
		</Section>
	);
};
