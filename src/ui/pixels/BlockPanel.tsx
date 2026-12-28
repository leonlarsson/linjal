import { useEffect } from "react";

import type { TSets, TSetting } from "#/doc/pixels/blockKit";
import { lightOf } from "#/doc/pixels/blockLight";
import type { TBlockKit } from "#/doc/pixels/blockLoader";
import { hexOf } from "#/doc/pixels/draw";
import { takesPaint } from "#/doc/pixels/ownPaint";
import type { TBlockLook } from "#/doc/pixels/placed";
import { MATERIALS, SHADES } from "#/doc/pixels/ramps";
import { colorIdsOf, type TPixels, tableOf } from "#/doc/pixels/schema";
import { TEXTURE_GROUPS } from "#/doc/pixels/textureList";
import { keptRotation } from "#/doc/pixels/turnedBlock";
import {
	changeLooks,
	cleanBlocks,
	duplicateBlocks,
	finerPixelsFor,
	orderBlocks,
	paintBlocks,
	pickedBlocks,
	removeBlocks,
	shuffleLooks,
	stepBlocks,
	takeBlock,
} from "#/editor/pixels/blocks";
import { buildLooksAhead, nextTurn } from "#/editor/pixels/blocksAhead";
import { PLACE_ID, usePixelOptions } from "#/editor/pixels/options";
import { useEditor } from "#/editor/store/store";

import {
	Button,
	ColorSwatch,
	Field,
	Hint,
	PickField,
	PictureTile,
	Popover,
	Section,
	SelectField,
	SliderField,
	SwitchField,
} from "../kit";

import { ABOUT_3D } from "./about3d";
import { BlockFrames } from "./BlockFrames";
import { BlockPicture } from "./BlockPicture";
import { useBlocks } from "./useBlocks";
import { useFrameShown, usePicture } from "./usePicture";

import styles from "./Pixels.module.css";

/** What the panel calls them: one by its name, several by how many they are. */
export const nameOfBlocks = (looks: readonly { block: string }[], kit: TBlockKit | null) =>
	looks.length > 1
		? `${looks.length} blocks`
		: (kit?.blockOf(looks[0].block)?.name ?? looks[0].block);

/** The blocks the panel is about: those picked in the picture, or the one in hand; null for neither. */
export const useBlocksShown = () => {
	const doc = useEditor((s) => s.doc);
	const selection = useEditor((s) => s.selection);
	const tool = useEditor((s) => s.tool);
	const { pickedBlockIds, block, toolId } = usePixelOptions();
	const frameId = useFrameShown(usePicture().pixels);
	const { blocks } = pickedBlocks({ doc, selection }, pickedBlockIds, frameId);

	if (blocks.length > 0) {
		return { looks: blocks, picked: blocks, frameId, arePicked: true };
	}

	return tool === "pixels" && toolId === PLACE_ID && block
		? { looks: [block], picked: [], frameId, arePicked: false }
		: null;
};

const TONES = [-2, -1, 0, 1, 2];
const TONE_WORDS = ["much darker", "darker", "", "lighter", "much lighter"];

interface ISettingProps<TKind extends TSetting["kind"]> {
	kit: TBlockKit;
	pixels: TPixels;
	setting: Extract<TSetting, { kind: TKind }>;
	/** What it comes to in this throw. */
	value: unknown;
	isIdle: boolean;
	onChange: (value: TSets[string]) => void;
}

const IDLE = "Does nothing until another of the block's settings is changed.";

/** What was drawn by hand about it, which its settings' reset leaves as it is. */
const drawnOf = ({ area }: TSets): TSets => (area ? { area } : {});

/** A color from the picture's own palette, in five tones of each material. */
const ColorSetting = ({
	kit,
	pixels,
	setting,
	value,
	isIdle,
	onChange,
}: ISettingProps<"color">) => {
	const table = tableOf(pixels);
	const ids = colorIdsOf(pixels);
	const isPlain = value === kit.PLAIN;
	const { of, tone } = kit.colorOfText(typeof value === "string" ? value : "stone");
	const colorOf = (material: string, by: number) =>
		hexOf(table, ids.indexOf(material) * SHADES + kit.shadeOfTone(by));
	const words = typeof value === "string" ? kit.colorInWords(value) : "";

	return (
		<Field label={setting.name} hint={isIdle ? IDLE : setting.hint} disabled={isIdle}>
			<Popover
				label={setting.name}
				side="left"
				trigger={
					<ColorSwatch
						color={isPlain ? null : colorOf(of, tone)}
						size={22}
						label={`${setting.name}: ${words}`}
						disabled={isIdle}
					/>
				}
			>
				<div className={styles.tones}>
					{setting.canBePlain && (
						<Button size="sm" isActive={isPlain} onClick={() => onChange(kit.PLAIN)}>
							As its texture
						</Button>
					)}

					{MATERIALS.map((material) => (
						<div key={material} className={styles.tone}>
							<span>{material.charAt(0).toUpperCase() + material.slice(1)}</span>

							{TONES.map((by, i) => (
								<ColorSwatch
									key={by}
									color={colorOf(material, by)}
									size={20}
									label={`${material}${TONE_WORDS[i] && `, ${TONE_WORDS[i]}`}`}
									isSelected={!isPlain && of === material && Math.round(tone) === by}
									onClick={() =>
										onChange(by === 0 ? material : `${material}${by > 0 ? "+" : ""}${by}`)
									}
								/>
							))}
						</div>
					))}
				</div>
			</Popover>
		</Field>
	);
};

const TEXTURES = TEXTURE_GROUPS.flatMap(({ textures }) => textures);

const TextureSetting = ({ kit, setting, value, isIdle, onChange }: ISettingProps<"texture">) => {
	const wanted = setting.choices;
	const textures = wanted ? TEXTURES.filter(({ id }) => wanted.includes(id)) : TEXTURES;

	return (
		<PickField
			label={setting.name}
			value={typeof value === "string" ? value : null}
			options={[
				...(!wanted || wanted.includes(kit.PLAIN) ? [{ value: kit.PLAIN, label: "None" }] : []),
				...textures.map(({ id, name }) => ({ value: id, label: name })),
			]}
			hint={isIdle ? IDLE : setting.hint}
			disabled={isIdle}
			onChange={onChange}
		/>
	);
};

const NOTHING = "";

/** What stands in it: any block, or those that suit it. */
const HeldSetting = ({ kit, setting, value, isIdle, onChange }: ISettingProps<"block">) => {
	const held = kit.heldOf(value);
	const ids =
		setting.choices ?? kit.BLOCK_GROUPS.flatMap(({ blocks }) => blocks.map(({ id }) => id));
	const options = ids.map((id) => ({ value: id, label: kit.blockOf(id)?.name ?? id }));

	if (held && !ids.includes(held.block)) {
		options.unshift({ value: held.block, label: kit.blockOf(held.block)?.name ?? held.block });
	}

	return (
		<PickField
			label={setting.name}
			value={held?.block ?? NOTHING}
			options={[{ value: NOTHING, label: "Nothing" }, ...options]}
			hint={isIdle ? IDLE : setting.hint}
			disabled={isIdle}
			onChange={(id) => onChange(id === NOTHING ? null : { block: id })}
		/>
	);
};

const SettingField = ({ setting, ...props }: ISettingProps<TSetting["kind"]>) => {
	const { value, isIdle, onChange } = props;
	const hint = isIdle ? IDLE : setting.hint;

	switch (setting.kind) {
		case "color":
			return <ColorSetting setting={setting} {...props} />;
		case "texture":
			return <TextureSetting setting={setting} {...props} />;
		case "block":
			return <HeldSetting setting={setting} {...props} />;
		case "choice":
			return (
				<SelectField
					label={setting.name}
					value={String(value)}
					options={setting.choices.map(({ id, name }) => ({ value: id, label: name }))}
					hint={hint}
					disabled={isIdle}
					onChange={onChange}
				/>
			);
		case "switch":
			return (
				<SwitchField
					label={setting.name}
					checked={value === true}
					hint={hint}
					disabled={isIdle}
					onChange={onChange}
				/>
			);
		case "number":
			return (
				<SliderField
					label={setting.name}
					value={typeof value === "number" ? value : setting.least}
					min={setting.least}
					max={setting.most}
					step={setting.step ?? 1}
					hint={hint}
					disabled={isIdle}
					onChange={onChange}
				/>
			);
		default:
			// A kind this version doesn't know.
			return null;
	}
};

/** Whether blocks give light, or can be made to: all of one kind, with a lamp in it. */
export const canShine = (kit: TBlockKit, looks: readonly TBlockLook[]) => {
	const [first] = looks;
	const recipe = kit.blockOf(first.block);

	return (
		recipe !== undefined &&
		looks.every(({ block }) => block === first.block) &&
		(kit.lightSwitchOf(recipe, first.version) !== null ||
			(kit.imageOfPlaced(first)?.lamps.length ?? 0) > 0)
	);
};

/** The tabs a block's settings are in: the block itself, how it looks, the light it gives. */
type TBlockPart = "block" | "look" | "light";

/** The settings of the block in hand, or of the blocks picked in the picture. */
export const BlockPanel = ({ part }: { part: TBlockPart }) => {
	const kit = useBlocks();
	const { pixels } = usePicture();
	const shown = useBlocksShown();
	const { variesBlocks, blockSpacing, set } = usePixelOptions();
	const only = shown?.looks.length === 1 ? shown.looks[0] : null;
	useEffect(() => (kit && only ? buildLooksAhead(only) : undefined), [kit, only]);

	if (!shown) {
		return null;
	}

	const { looks, picked, frameId, arePicked } = shown;
	const [first] = looks;
	const recipe = kit?.blockOf(first.block);
	const isAlike = looks.every(({ block }) => block === first.block);
	const versions = kit && recipe && isAlike ? kit.versionsOf(recipe) : [];
	const sets = first.sets as TSets;
	const light = lightOf(first);
	const settings =
		kit && recipe && isAlike
			? kit.settingsOf(recipe, first.version).map((setting) => ({ setting, kit }))
			: [];
	const values = kit && recipe ? kit.valuesOfPlaced(recipe, { ...first, sets }) : {};
	const idle = kit && recipe ? kit.idleSettingsOf(recipe, first.version, sets) : new Set<string>();
	const name = recipe?.name ?? first.block;
	const turnFurther = () =>
		changeLooks((look) => ({ sets: { ...look.sets, turn: nextTurn(Number(values.turn)) } }));
	const ownSwitch = kit && recipe && isAlike ? kit.lightSwitchOf(recipe, first.version) : null;
	const isView = (id: string) => recipe?.solid !== undefined && (id === "turn" || id === "tilt");
	/** What sets how it looks: not which way it's turned, nor whether its light is on. */
	const looksBy = settings.filter(({ setting }) => !isView(setting.id) && setting !== ownSwitch);
	const fieldsOf = (some: typeof settings) =>
		some.map(({ setting, kit: here }) => (
			<SettingField
				key={setting.id}
				kit={here}
				pixels={pixels}
				setting={setting}
				value={values[setting.id]}
				isIdle={idle.has(setting.id)}
				onChange={(value) =>
					changeLooks(
						(look) => ({ sets: { ...look.sets, [setting.id]: value } }),
						setting.kind === "number" ? setting.id : undefined,
					)
				}
			/>
		));
	const blocksPainted = looks.some((look) => "paints" in look && look.paints !== undefined);

	if (part === "look") {
		return versions.length > 0 || looksBy.length > 0 ? (
			<Section
				title="Look"
				id="pixels.block-settings"
				keywords={`${name} version settings`}
				isWholeTab
			>
				{versions.length > 0 && (
					<div className={styles.tiles}>
						{versions.map((version) => (
							<PictureTile
								key={version.id}
								name={version.name}
								isPicked={looks.every((look) => look.version === version.id)}
								onPick={() => {
									if (arePicked) {
										changeLooks(() => ({ version: version.id }));
									} else {
										takeBlock(first.block, version.id);
									}
								}}
							>
								<BlockPicture
									look={{ ...first, seed: 1, size: 1, isFlipped: false, version: version.id }}
									pixels={pixels}
								/>
							</PictureTile>
						))}
					</div>
				)}

				{fieldsOf(looksBy)}

				{Object.keys(sets).some((id) => id !== "area") && (
					<div className={styles.buttons}>
						<Button
							size="sm"
							icon="reset"
							onClick={() => changeLooks((look) => ({ sets: drawnOf(look.sets as TSets) }))}
						>
							Reset
						</Button>
					</div>
				)}
			</Section>
		) : (
			<Hint>
				{isAlike ? "It has only the one look." : "For blocks of one kind: pick only those."}
			</Hint>
		);
	}

	if (part === "light") {
		return kit && recipe && canShine(kit, looks) ? (
			<Section
				title="Light"
				id="pixels.block-light"
				keywords="lamp glow shine on off strength reach"
				toggle={{
					checked: kit.isLightOn(recipe, first),
					hint: "Whether it lights what's round it.",
					onChange: (isOn) => changeLooks((look) => kit.lightTurned(recipe, look, isOn)),
				}}
			>
				<SliderField
					label="Strength"
					hint="How brightly it lights what's round it. Light shows more the darker the picture is."
					value={Math.round(light.strength * 100)}
					min={0}
					max={400}
					sliderMax={200}
					step={5}
					suffix="%"
					onChange={(value) =>
						changeLooks(
							(look) => ({ light: { ...lightOf(look), strength: value / 100 } }),
							"light strength",
						)
					}
				/>

				<SliderField
					label="Reach"
					hint="How far its light goes, against how far it does by itself."
					value={Math.round(light.reach * 100)}
					min={10}
					max={800}
					sliderMax={300}
					step={5}
					suffix="%"
					onChange={(value) =>
						changeLooks(
							(look) => ({ light: { ...lightOf(look), reach: value / 100 } }),
							"light reach",
						)
					}
				/>
			</Section>
		) : null;
	}

	const isPlaceable = !arePicked && looks.length === 1;
	const finer = isPlaceable && first.size < 1 ? finerPixelsFor(first) : null;

	return (
		<>
			<header className={styles.blockHead}>
				{recipe?.solid && isAlike && <Hint>{ABOUT_3D}</Hint>}

				<div className={styles.buttons}>
					<Button size="sm" icon="dice" onClick={shuffleLooks}>
						Shuffle
					</Button>

					{arePicked && (
						<>
							<Button size="sm" icon="duplicate" onClick={() => duplicateBlocks()}>
								Duplicate
							</Button>

							<Button size="sm" icon="trash" onClick={() => removeBlocks()}>
								Delete
							</Button>
						</>
					)}
				</div>

				{!kit && <Hint>Getting the blocks…</Hint>}
			</header>

			<Section title="Size and direction" id="pixels.block" keywords="block size flip rotate turn">
				<SliderField
					label="Size"
					value={Math.round(first.size * 100)}
					min={30}
					max={400}
					sliderMax={200}
					step={10}
					suffix="%"
					hint="Drawn larger or smaller with the same pixels, never stretched."
					onChange={(size) => changeLooks(() => ({ size: size / 100 }), "size")}
				/>

				{first.size < 1 && recipe?.solid && (
					<Hint>
						{`At ${Math.round(first.size * 100)}% it has fewer pixels, so less detail. For all of it, use a picture with more pixels.`}
					</Hint>
				)}

				{finer !== null && (
					<div className={styles.buttons}>
						<Button
							size="sm"
							onClick={() => {
								set({ pixelSize: finer });
								changeLooks(() => ({ size: 1 }));
							}}
						>
							Use smaller pixels
						</Button>
					</div>
				)}

				{fieldsOf(settings.filter(({ setting }) => isView(setting.id)))}

				<SwitchField
					label="Flipped"
					checked={first.isFlipped}
					hint="Mirrored left to right. X does it too."
					onChange={(isFlipped) =>
						changeLooks((look) =>
							look.isFlipped === isFlipped
								? {}
								: { isFlipped, rotation: keptRotation(-(look.rotation ?? 0)) },
						)
					}
				/>

				{!recipe?.solid && (
					<SliderField
						label="Rotation"
						value={first.rotation ?? 0}
						min={-180}
						max={180}
						step={1}
						suffix="°"
						hint="Its pixels stay whole and in its own colors. A quarter turn changes none of them."
						onChange={(degrees) =>
							changeLooks(() => ({ rotation: keptRotation(degrees) }), "rotation")
						}
					/>
				)}

				{recipe?.solid && (
					<div className={styles.buttons}>
						<Button size="sm" icon="rotateCw" onClick={turnFurther}>
							Rotate
						</Button>
					</div>
				)}
			</Section>

			{arePicked && (
				<BlockFrames
					pixels={pixels}
					blocks={picked}
					frameId={frameId}
					canTurn={isAlike && recipe?.solid !== undefined}
				/>
			)}

			{arePicked ? (
				<>
					<Section title="Paint" id="pixels.block-paint" keywords="draw ivy smudge recolor">
						{looks.every(takesPaint) ? (
							<Hint>
								Pick a brush and draw on it. The paint belongs to the block: it moves, flips and is
								copied with it.
							</Hint>
						) : (
							<Hint>
								This one can change shape, so paint on it goes on a layer above and stays where it
								is.
							</Hint>
						)}

						<div className={styles.buttons}>
							<Button
								size="sm"
								icon="eraser"
								disabled={!blocksPainted}
								disabledReason="Nothing is painted on it"
								onClick={cleanBlocks}
							>
								Remove paint
							</Button>
						</div>
					</Section>

					<Section
						title="Arrange"
						id="pixels.block-arrange"
						keywords="order front back layer pixels"
					>
						<div className={styles.buttons}>
							<Button size="sm" icon="bringForward" onClick={() => stepBlocks("forward")}>
								Forward
							</Button>

							<Button size="sm" icon="sendBackward" onClick={() => stepBlocks("backward")}>
								Backward
							</Button>

							<Button size="sm" icon="bringFront" onClick={() => orderBlocks("front")}>
								To front
							</Button>

							<Button size="sm" icon="sendBack" onClick={() => orderBlocks("back")}>
								To back
							</Button>

							<Button size="sm" icon="pencil" onClick={paintBlocks}>
								Turn into pixels
							</Button>
						</div>
					</Section>
				</>
			) : (
				<Section title="Placing" id="pixels.block-placing" keywords="varies spacing row">
					<SwitchField
						label="Varies"
						checked={variesBlocks}
						hint="Every one placed gets a look of its own. Off, they're all alike."
						onChange={(next) => set({ variesBlocks: next })}
					/>

					<SliderField
						label="Spacing"
						value={Math.round(blockSpacing * 100)}
						min={20}
						max={400}
						sliderMax={200}
						step={5}
						suffix="%"
						hint="How far apart they come when you drag, in their own widths."
						onChange={(value) => set({ blockSpacing: value / 100 })}
					/>
				</Section>
			)}
		</>
	);
};
