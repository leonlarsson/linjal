import type { TPixelLight } from "#/doc/pixels/schema";
import {
	addLight,
	changeLight,
	hasFixedPaint,
	lightAllPaint,
	MOST_LIGHTS,
	pickLight,
	removeLight,
} from "#/editor/pixels/lights";
import { LIGHTS_ID, pickTool, usePixelOptions } from "#/editor/pixels/options";
import { changePixels, type TPixelShape } from "#/editor/pixels/pictures";
import { useEditor } from "#/editor/store";

import {
	Button,
	Field,
	Hint,
	Icon,
	OwnedFields,
	SegmentedField,
	SliderField,
	SwitchField,
	VectorField,
} from "../kit";
import { PickList, PickRow } from "../PatternSettings";

const percent = (share: number) => Math.round(share * 100);

/** Darker than this, a lamp is seen to light what's round it. */
const DUSK = 0.7;

const LightFields = ({ shape, light }: { shape: TPixelShape; light: TPixelLight }) => {
	const isLamp = light.kind === "lamp";
	return (
		<>
			<SegmentedField
				label="Kind"
				value={light.kind}
				options={[
					{ value: "sun", label: "Sun", about: "Lights everything from where it stands." },
					{ value: "lamp", label: "Lamp", about: "Lights what's near it, more the darker it is." },
				]}
				onChange={(kind) => changeLight(shape, light.id, { kind })}
			/>

			<VectorField
				label="Position"
				hint="In pixels from the picture's top left corner. A light can stand outside it."
				labels={["X", "Y"]}
				value={[light.x, light.y]}
				min={-8192}
				max={8192}
				step={1}
				onChange={([x, y]) => changeLight(shape, light.id, { x, y }, "position")}
			/>

			<SliderField
				label="Strength"
				value={percent(light.strength)}
				min={0}
				max={400}
				sliderMax={200}
				step={1}
				suffix="%"
				onChange={(value) => changeLight(shape, light.id, { strength: value / 100 }, "strength")}
			/>

			<SliderField
				label="Reach"
				hint={isLamp ? "How far it lights, in pixels." : "The sun reaches everything."}
				value={Math.round(light.reach)}
				min={1}
				max={1024}
				sliderMax={Math.max(shape.pixels.width, shape.pixels.height)}
				step={1}
				disabled={!isLamp}
				onChange={(reach) => changeLight(shape, light.id, { reach }, "reach")}
			/>

			<SwitchField
				label="Shines"
				checked={!light.isHidden}
				onChange={(shines) => changeLight(shape, light.id, { isHidden: !shines })}
			/>
		</>
	);
};

/** How light a picture is all round, and what lights it. */
export const Lights = ({ shape }: { shape: TPixelShape }) => {
	const { lights, daylight } = shape.pixels;
	const pickedId = usePixelOptions((s) => s.pickedLightId);
	const isInHand = usePixelOptions((s) => s.toolId === LIGHTS_ID);
	const isPixelTool = useEditor((s) => s.tool === "pixels");
	const areOnCanvas = isInHand && isPixelTool;
	const counts: Record<string, number> = {};
	const named = lights.map((light) => {
		const kind = light.kind === "lamp" ? "Lamp" : light.kind === "sun" ? "Sun" : "Light";
		counts[kind] = (counts[kind] ?? 0) + 1;
		const isOnly = lights.filter((one) => one.kind === light.kind).length === 1;
		return { light, name: isOnly ? kind : `${kind} ${counts[kind]}` };
	});
	const isTooLight = daylight > DUSK && lights.some(({ kind }) => kind === "lamp");
	return (
		<>
			<SliderField
				label="Daylight"
				value={percent(daylight)}
				min={0}
				max={100}
				step={1}
				suffix="%"
				hint="How light it is all round: night at 0, noon at 100."
				onChange={(value) =>
					changePixels(
						shape.id,
						(draft) => {
							draft.daylight = value / 100;
						},
						"daylight",
					)
				}
			/>

			<PickList
				label="Lights"
				hint="Suns and lamps. With Lights in hand, a click on the picture puts a lamp there."
				keywords="sun lamp strength reach position"
				holdsStill={areOnCanvas}
				add={
					<>
						<Button
							size="sm"
							isActive={areOnCanvas}
							onClick={() => {
								pickTool(areOnCanvas ? "pencil" : LIGHTS_ID);
								useEditor.getState().setTool("pixels");
							}}
						>
							{areOnCanvas ? "Done" : "On picture"}
						</Button>

						<Button
							size="sm"
							disabled={lights.length >= MOST_LIGHTS}
							onClick={() => addLight(shape)}
						>
							Add lamp
						</Button>
					</>
				}
			>
				{named.map(({ light, name }) => (
					<OwnedFields
						key={light.id}
						name={name}
						owner={
							<PickRow
								name={name}
								sample={<Icon name={light.kind === "lamp" ? "lamp" : "sun"} size={14} />}
								text={`${name}: ${Math.round(light.x)}, ${Math.round(light.y)}${light.isHidden ? " · off" : ""}`}
								isPicked={light.id === pickedId}
								onPick={() => pickLight(light.id)}
								onRemove={() => removeLight(shape, light.id)}
							/>
						}
					>
						{light.id === pickedId && <LightFields shape={shape} light={light} />}
					</OwnedFields>
				))}
			</PickList>

			{hasFixedPaint(shape.pixels) && (
				<Field
					label="Colors"
					hint="Colors painted with Takes light off stay as they are, day and night. This has the light change them too; at noon they look the same."
				>
					<Button size="sm" onClick={() => lightAllPaint(shape)}>
						Let light change them
					</Button>
				</Field>
			)}

			{isTooLight && <Hint>Lamps show as it gets dark: lower Daylight to see them.</Hint>}
		</>
	);
};
