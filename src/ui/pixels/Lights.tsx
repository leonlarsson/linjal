import { useEffect } from "react";

import type { TBlockKit } from "#/doc/pixels/blockLoader";
import type { TPixelLight } from "#/doc/pixels/schema";
import { nameOfPlaced } from "#/doc/search";
import { pickBlockInList } from "#/editor/pixels/blocks";
import {
	addLight,
	changeLight,
	hasFixedPaint,
	type IShiningBlock,
	lightAllPaint,
	MOST_LIGHTS,
	pickLight,
	pointAtLights,
	removeLight,
	shiningBlocks,
	turnBlockLight,
} from "#/editor/pixels/lights";
import { LIGHTS_ID, pickTool, usePixelOptions } from "#/editor/pixels/options";
import { changePixels, type TPixelShape } from "#/editor/pixels/pictures";
import { useEditor } from "#/editor/store/store";

import {
	Button,
	Field,
	Hint,
	Icon,
	OwnedFields,
	SegmentedField,
	SliderField,
	VectorField,
} from "../kit";
import { PickList, PickRow } from "../patterns/settings/PatternSettings";

import { useBlocks } from "./useBlocks";
import { useFrameShown } from "./usePicture";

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
					{
						value: "lamp",
						label: "Light",
						about: "Lights what's near it, more the darker it is. Only its glow shows, not a lamp.",
					},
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
		</>
	);
};

/** The blocks that shine, a row each: a click takes the block in hand, whose own settings have its light. */
const BlockLights = ({
	shape,
	kit,
	shining,
}: {
	shape: TPixelShape;
	kit: TBlockKit;
	shining: IShiningBlock[];
}) => {
	const pickedIds = usePixelOptions((s) => s.pickedBlockIds);
	const isDrawing = useEditor((s) => s.tool === "pixels");

	return shining.map(({ layerId, placed, isOn, lamps }) => (
		<PickRow
			key={placed.id}
			name={nameOfPlaced(placed, kit)}
			sample={<Icon name="lamp" size={14} />}
			text={nameOfPlaced(placed, kit)}
			isPicked={!isDrawing && pickedIds.includes(placed.id)}
			opensElsewhere
			onPoint={(isPointed) => pointAtLights(isPointed ? lamps : [])}
			onPick={() => pickBlockInList(shape, { layerId, blockId: placed.id }, false)}
			isShown={isOn}
			onShow={(next) => turnBlockLight(shape, placed.id, kit, next)}
		/>
	));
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
		const kind = light.kind === "sun" ? "Sun" : "Light";
		counts[kind] = (counts[kind] ?? 0) + 1;
		const isOnly = lights.filter((one) => one.kind === light.kind).length === 1;

		return { light, name: isOnly ? kind : `${kind} ${counts[kind]}` };
	});
	const kit = useBlocks();
	const frameId = useFrameShown(shape.pixels);
	const shining = shiningBlocks(shape.pixels, frameId, kit);
	const isTooLight =
		daylight > DUSK && (shining.length > 0 || lights.some(({ kind }) => kind === "lamp"));
	useEffect(() => () => pointAtLights([]), []);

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
				hint="All that lights the picture: the sun, lights put in by hand, and the blocks that shine. Point at one to see where it is."
				keywords="sun lamp strength reach position"
				holdsStill={areOnCanvas}
				add={
					<>
						<Button
							size="sm"
							isActive={areOnCanvas}
							onClick={() => pickTool(areOnCanvas ? "pencil" : LIGHTS_ID)}
						>
							{areOnCanvas ? "Done" : "On picture"}
						</Button>

						<Button
							size="sm"
							disabled={lights.length >= MOST_LIGHTS}
							onClick={() => addLight(shape)}
						>
							Add light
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
								sample={<Icon name={light.kind === "lamp" ? "glow" : "sun"} size={14} />}
								text={name}
								onPoint={(isPointed) =>
									pointAtLights(
										isPointed ? [{ ...light, reach: light.kind === "lamp" ? light.reach : 0 }] : [],
									)
								}
								isShown={!light.isHidden}
								onShow={(shines) => changeLight(shape, light.id, { isHidden: !shines })}
								isPicked={light.id === pickedId}
								onPick={() => pickLight(light.id)}
								onRemove={() => removeLight(shape, light.id)}
							/>
						}
					>
						{light.id === pickedId && <LightFields shape={shape} light={light} />}
					</OwnedFields>
				))}

				{kit && <BlockLights shape={shape} kit={kit} shining={shining} />}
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

			{isTooLight && <Hint>Lights show as it gets dark: lower Daylight to see them.</Hint>}
		</>
	);
};
