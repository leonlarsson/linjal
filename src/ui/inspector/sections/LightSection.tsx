import { lightReachOf } from "#/doc/display/lights";
import { type TLightSource } from "#/doc/schema/look";
import { changeAnimated, changeShapes } from "#/editor/animating/change";
import { useEditor } from "#/editor/store/store";
import { Field, OwnedFields, Section, SelectField, SliderField, SwitchField } from "#/ui/kit";

import { KeyButton } from "../KeyButton";

import { type IShapeSectionsProps } from "./ShapeSections";
import { ShapeLink } from "./TextSections";

const LIGHT_SOURCES: { value: TLightSource; label: string }[] = [
	{ value: "area", label: "Whole shape" },
	{ value: "lines", label: "Lines only" },
	{ value: "middle", label: "Middle" },
	{ value: "point", label: "One point" },
];

/** Turns shapes' lights on or off, wherever they're lights. */
export const setShines = (shapeIds: string[], isOn: boolean) =>
	changeShapes(shapeIds, (draft) => {
		draft.light.isOff = isOn ? undefined : true;
	});

/** How a shape shines, shown once another shape's facets take it as a light. */
export const LightSection = ({ shown, shapeIds, doc }: IShapeSectionsProps) => {
	const lit = doc.shapes.filter((shape) => shape.facets.lightIds.includes(shown.id));

	if (lit.length === 0) {
		return null;
	}

	const { light } = shown;

	return (
		<Section title="Light" id="shape-light">
			{lit.map((shape) => (
				<Field
					key={shape.id}
					label="Lights up"
					hint="A shape whose facets take this one as a light. Its Facets set how far the light reaches there and how much of its color shows."
				>
					<ShapeLink shape={shape} />
				</Field>
			))}

			<SwitchField
				label="On"
				hint="Off, it lights nothing and has no beam. The shape itself still shows, and its light keeps its settings."
				checked={!light.isOff}
				onChange={(isOn) => setShines(shapeIds, isOn)}
			/>

			<OwnedFields
				name="Shines from"
				keywords="point"
				owner={
					<SelectField
						label="Shines from"
						hint="Where the light leaves the shape: all of it (its lines and everything they enclose), its lines alone, the middle of its box, or one of its points."
						value={light.source}
						options={LIGHT_SOURCES}
						onChange={(source) =>
							changeShapes(shapeIds, (draft) => {
								draft.light.source = source as TLightSource;

								if (
									source === "point" &&
									!draft.points.some((point) => point.id === draft.light.pointId)
								) {
									draft.light.pointId = draft.points[0]?.id ?? null;
								}
							})
						}
					/>
				}
			>
				{light.source === "point" && (
					<SelectField
						label="Point"
						hint="The point of the shape its light leaves from."
						value={light.pointId ?? ""}
						options={shown.points.map((point, i) => ({
							value: point.id,
							label: `Point ${i + 1} (${Math.round(point.x)}, ${Math.round(point.y)})`,
						}))}
						onChange={(pointId) =>
							changeShapes(shapeIds, (draft) => {
								draft.light.pointId = pointId;
							})
						}
					/>
				)}
			</OwnedFields>

			<SliderField
				label="Strength"
				hint="How much of its light it gives. Fading the shape (its opacity) dims its light too."
				value={Math.round(light.strength * 100)}
				min={0}
				max={100}
				step={1}
				suffix="%"
				action={<KeyButton shapeIds={shapeIds} property="light.strength" name="light strength" />}
				onChange={(value) => changeAnimated(shapeIds, "light.strength", value / 100)}
			/>

			<OwnedFields
				name="Own reach"
				owner={
					<SwitchField
						label="Own reach"
						hint="Gives this light a reach of its own. Off, it reaches as far as each shape it lights says in its Facets section."
						checked={light.reach !== null}
						onChange={(isOwn) =>
							changeShapes(shapeIds, (draft) => {
								draft.light.reach = isOwn ? lightReachOf(useEditor.getState().doc, draft) : null;
							})
						}
					/>
				}
			>
				{light.reach !== null && (
					<SliderField
						label="Reach"
						hint="How far this light reaches, on the page."
						value={Math.round(light.reach)}
						min={1}
						max={2000}
						step={1}
						action={<KeyButton shapeIds={shapeIds} property="light.reach" name="own reach" />}
						onChange={(reach) => changeAnimated(shapeIds, "light.reach", reach)}
					/>
				)}
			</OwnedFields>

			<OwnedFields
				name="Cone"
				keywords="direction width soft edge beam"
				owner={
					<SwitchField
						label="Cone"
						hint="Makes it a spotlight: it shines only within a cone, which turns with the shape and is drawn on the canvas while the light is selected."
						checked={light.cone.enabled}
						onChange={(enabled) =>
							changeShapes(shapeIds, (draft) => {
								draft.light.cone.enabled = enabled;
							})
						}
					/>
				}
			>
				{light.cone.enabled && (
					<>
						<SliderField
							label="Direction"
							hint="Which way the cone points, on top of the shape's own rotation: 0° is to the right, 90° down."
							value={Math.round(light.cone.angle)}
							min={-180}
							max={180}
							step={1}
							suffix="°"
							action={
								<KeyButton shapeIds={shapeIds} property="light.cone.angle" name="cone direction" />
							}
							onChange={(angle) => changeAnimated(shapeIds, "light.cone.angle", angle)}
						/>

						<SliderField
							label="Width"
							hint="How wide the cone opens, from one edge to the other."
							value={Math.round(light.cone.width)}
							min={1}
							max={360}
							step={1}
							suffix="°"
							action={
								<KeyButton shapeIds={shapeIds} property="light.cone.width" name="cone width" />
							}
							onChange={(width) => changeAnimated(shapeIds, "light.cone.width", width)}
						/>

						<SliderField
							label="Soft edge"
							hint="How much of the cone, from its edge inwards, the light fades out over: 0% is a hard edge."
							value={Math.round(light.cone.softness * 100)}
							min={0}
							max={100}
							step={1}
							suffix="%"
							action={
								<KeyButton
									shapeIds={shapeIds}
									property="light.cone.softness"
									name="cone soft edge"
								/>
							}
							onChange={(value) => changeAnimated(shapeIds, "light.cone.softness", value / 100)}
						/>

						<SliderField
							label="Beam"
							hint="How much the beam itself shows in the air, in the light's color, as far as the light reaches: none at 0%."
							value={Math.round(light.cone.beam * 100)}
							min={0}
							max={100}
							step={1}
							suffix="%"
							action={<KeyButton shapeIds={shapeIds} property="light.cone.beam" name="cone beam" />}
							onChange={(value) => changeAnimated(shapeIds, "light.cone.beam", value / 100)}
						/>
					</>
				)}
			</OwnedFields>
		</Section>
	);
};
