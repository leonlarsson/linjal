import { leastPixelSize } from "#/doc/pixels/shape";
import type { IBrushTip, IToolOptions } from "#/doc/pixels/tools";
import { usePixelMask } from "#/editor/pixels/mask";
import {
	LAND_ID,
	LANDS,
	MOST_SIZE,
	pixelToolOf,
	SELECT_ID,
	setTip,
	type TSelectKind,
	takesInk,
	tipOf,
	usePixelOptions,
} from "#/editor/pixels/options";
import { makeBrush } from "#/editor/pixels/ownBrushes";
import {
	newPixelSizeOf,
	SQUARE_SIDES,
	setNewPictureSize,
	type TPixelShape,
} from "#/editor/pixels/pictures";
import { duplicatePixels, removePixels, turnPixels } from "#/editor/pixels/selection";
import { useEditor } from "#/editor/store";

import {
	IconButton,
	InlineNumber,
	InlineText,
	LabeledSwitch,
	Menu,
	MenuCheckboxItem,
	MenuPopup,
	MenuRadioGroup,
	MenuRadioItem,
	MenuTrigger,
	Popover,
	Segmented,
} from "../kit";
import { useNarrowLayout } from "../useMediaQuery";

import { ToolSettings } from "./ToolSettings";
import { usePicture } from "./usePicture";

import styles from "./Pixels.module.css";

const MIRRORS: { value: IToolOptions["mirror"]; label: string; name: string }[] = [
	{ value: "none", label: "Off", name: "Mirror: off" },
	{ value: "sideways", label: "Left and right", name: "Mirror: left and right" },
	{ value: "both", label: "All four ways", name: "Mirror: all four ways" },
];

const TIPS: { value: IBrushTip["shape"]; label: string; name: string }[] = [
	{ value: "round", label: "Round", name: "Tip: round" },
	{ value: "square", label: "Square", name: "Tip: square" },
];

const SELECT_KINDS: { value: TSelectKind; label: string }[] = [
	{ value: "box", label: "Box" },
	{ value: "ellipse", label: "Ellipse" },
	{ value: "lasso", label: "Lasso" },
	{ value: "color", label: "Color" },
];

const NONE_SELECTED = "Select some pixels first";

/** How pixels are selected, and what can be done to those that are. */
const SelectOptions = ({ shape }: { shape: TPixelShape | null }) => {
	const { selectKind, selectsAnywhere, set } = usePixelOptions();
	const isNone = usePixelMask((s) => s.mask === null || s.shapeId !== shape?.id);
	const about = isNone ? NONE_SELECTED : undefined;
	return (
		<>
			<Segmented
				label="Select by"
				value={selectKind}
				options={SELECT_KINDS}
				keepsLabelsWhole
				onChange={(kind) => set({ selectKind: kind })}
			/>

			{selectKind === "color" && (
				<LabeledSwitch
					label="Anywhere"
					checked={selectsAnywhere}
					about="Selects the color wherever it is. Off, only where it hangs together from the pixel you click."
					onChange={(next) => set({ selectsAnywhere: next })}
				/>
			)}

			<IconButton
				icon="flipH"
				label="Flip horizontal"
				about={about}
				shortcut="X"
				disabled={isNone}
				onClick={() => turnPixels("flipped")}
			/>

			<IconButton
				icon="flipV"
				label="Flip vertical"
				about={about}
				disabled={isNone}
				onClick={() => turnPixels("upended")}
			/>

			<IconButton
				icon="rotateCw"
				label="Rotate 90° clockwise"
				about={about}
				disabled={isNone}
				onClick={() => turnPixels("turned")}
			/>

			<IconButton
				icon="copy"
				label="Duplicate"
				about={about}
				shortcut="Ctrl+D"
				disabled={isNone}
				onClick={duplicatePixels}
			/>

			<IconButton
				icon="brush"
				label="Make a brush"
				about={about ?? "Of what's selected: draw with it from then on."}
				disabled={isNone}
				onClick={makeBrush}
			/>

			<IconButton
				icon="trash"
				label="Delete"
				about={about}
				shortcut="Delete"
				disabled={isNone}
				onClick={removePixels}
			/>
		</>
	);
};

/** What the Land tool paints, and whether it adds or takes away. */
const LandOptions = () => {
	const { land, carvesLand, set } = usePixelOptions();
	return (
		<>
			<Menu>
				<MenuTrigger label="What to paint">
					{LANDS.find(({ id }) => id === land)?.name ?? "Land"}
				</MenuTrigger>

				<MenuPopup>
					<MenuRadioGroup value={land} onValueChange={(next) => set({ land: next })}>
						{LANDS.map(({ id, name }) => (
							<MenuRadioItem key={id} value={id} label={name} />
						))}
					</MenuRadioGroup>
				</MenuPopup>
			</Menu>

			<Segmented
				label="What the brush does"
				value={carvesLand ? "carve" : "add"}
				options={[
					{ value: "add", label: "Add" },
					{ value: "carve", label: "Carve" },
				]}
				keepsLabelsWhole
				onChange={(next) => set({ carvesLand: next === "carve" })}
			/>
		</>
	);
};

/** The settings of the pixel tool in hand, in the bar over the canvas. */
export const PixelOptions = () => {
	const options = usePixelOptions();
	const {
		set,
		isFilled,
		isLit,
		mirror,
		wraps,
		pixelSize,
		squareSide,
		letters,
		stamp,
		texture,
		hasPen,
		penChanges,
		showsEdges,
	} = options;
	const doc = useEditor((s) => s.doc);
	const isNarrow = useNarrowLayout();
	const { shape } = usePicture();
	const tool = pixelToolOf(options);
	const isLand = options.toolId === LAND_ID;
	const isInkTaken = takesInk(options);
	const tip = tool && tipOf(options, tool);
	const tipName = TIPS.find(({ value }) => value === tip?.shape)?.name ?? "Tip";
	const mirrorName = MIRRORS.find(({ value }) => value === mirror)?.name ?? "Mirror";
	// What's set less often: in the bar, or behind a button where it would take rows of its own.
	const more = (
		<>
			{tool && tip && tool.takes.includes("tip") && (
				<>
					<Menu>
						<MenuTrigger label={tipName}>{tipName}</MenuTrigger>

						<MenuPopup>
							<MenuRadioGroup value={tip.shape} onValueChange={(shape) => setTip(tool, { shape })}>
								{TIPS.map(({ value, label }) => (
									<MenuRadioItem key={value} value={value} label={label} />
								))}
							</MenuRadioGroup>
						</MenuPopup>
					</Menu>

					<InlineNumber
						label="Hardness"
						value={Math.round(tip.hardness * 100)}
						min={0}
						max={100}
						suffix="%"
						width={116}
						onChange={(hardness) => setTip(tool, { hardness: hardness / 100 })}
					/>
				</>
			)}

			{hasPen && tool?.dab && tool.takes.includes("size") && (
				<Menu>
					<MenuTrigger label="Pen pressure">Pen pressure</MenuTrigger>

					<MenuPopup>
						{penChanges.map(({ id, changes, enabled }) => (
							<MenuCheckboxItem
								key={id}
								label={changes === "size" ? "Sets size" : "Sets hardness"}
								checked={enabled}
								disabled={changes === "hardness" && !tool.takes.includes("tip")}
								keepOpen
								onCheckedChange={(next) =>
									set({
										penChanges: penChanges.map((one) =>
											one.id === id ? { ...one, enabled: next } : one,
										),
									})
								}
							/>
						))}
					</MenuPopup>
				</Menu>
			)}

			{tool?.takes.includes("fill") && (
				<LabeledSwitch
					label="Filled"
					checked={isFilled}
					onChange={(next) => set({ isFilled: next })}
				/>
			)}

			{tool?.settings && <ToolSettings key={tool.id} tool={tool} />}

			{tool?.worksAt && (
				<LabeledSwitch
					label="Show edges"
					checked={showsEdges}
					about={`Marks where ${tool.name} works. The marks are only shown here, never exported.`}
					onChange={(next) => set({ showsEdges: next })}
				/>
			)}

			{isInkTaken && (
				<LabeledSwitch
					label="Takes light"
					checked={isLit || texture !== null}
					disabled={texture !== null}
					about={
						texture
							? "A texture always takes the picture's light."
							: "The picture's light changes this color. Off, it stays exactly the one picked."
					}
					onChange={(next) => set({ isLit: next })}
				/>
			)}

			{tool && !isLand && (
				<>
					<Menu>
						<MenuTrigger label={mirrorName}>{mirrorName}</MenuTrigger>

						<MenuPopup>
							<MenuRadioGroup value={mirror} onValueChange={(value) => set({ mirror: value })}>
								{MIRRORS.map(({ value, label }) => (
									<MenuRadioItem key={value} value={value} label={label} />
								))}
							</MenuRadioGroup>
						</MenuPopup>
					</Menu>

					<LabeledSwitch
						label="Wrap"
						checked={wraps}
						about="What goes off one side comes in at the other, for a tile that repeats."
						onChange={(next) => set({ wraps: next })}
					/>
				</>
			)}
		</>
	);
	return (
		<>
			{!shape && (
				<Menu>
					<MenuTrigger label="Size of the picture">
						{squareSide === null ? "Artboard size" : `${squareSide} × ${squareSide}`}
					</MenuTrigger>

					<MenuPopup>
						<MenuRadioGroup
							value={String(squareSide ?? 0)}
							onValueChange={(side) => setNewPictureSize(Number(side) || null)}
						>
							<MenuRadioItem value="0" label="Across the artboard" />

							{SQUARE_SIDES.map((side) => (
								<MenuRadioItem key={side} value={String(side)} label={`${side} × ${side} pixels`} />
							))}
						</MenuRadioGroup>
					</MenuPopup>
				</Menu>
			)}

			{!shape && squareSide === null && (
				<InlineNumber
					label="Pixel size"
					value={newPixelSizeOf(doc, pixelSize)}
					min={leastPixelSize(doc.width, doc.height)}
					max={128}
					suffix="px"
					width={124}
					onChange={(size) => set({ pixelSize: Math.round(size) })}
				/>
			)}

			{isLand && <LandOptions />}

			{options.toolId === SELECT_ID && <SelectOptions shape={shape} />}

			{tool && tip && tool.takes.includes("size") && (
				<InlineNumber
					label="Size"
					value={tip.size}
					min={1}
					max={MOST_SIZE}
					width={84}
					onChange={(size) => setTip(tool, { size })}
				/>
			)}

			{tool?.takes.includes("stamp") && (
				<>
					<InlineNumber
						label="Spacing"
						value={Math.round(stamp.spacing * 100)}
						min={0}
						max={400}
						suffix="%"
						width={116}
						onChange={(spacing) => set({ stamp: { ...stamp, spacing: spacing / 100 } })}
					/>

					<LabeledSwitch
						label="Color in hand"
						checked={stamp.takesInk}
						about="Draws its shape in the color or texture in hand. Off, it has its own colors."
						onChange={(takesInk) => set({ stamp: { ...stamp, takesInk } })}
					/>

					<LabeledSwitch
						label="Varies"
						checked={stamp.varies}
						about="Flips some of them, by chance, so a row of them isn't all alike."
						onChange={(varies) => set({ stamp: { ...stamp, varies } })}
					/>
				</>
			)}

			{tool?.takes.includes("text") && (
				<>
					<div className={styles.words}>
						<InlineText
							label="Text to put down"
							value={letters.text}
							onType={(text) => set({ letters: { ...letters, text } })}
							onChange={(text) => set({ letters: { ...letters, text } })}
						/>
					</div>

					<div className={styles.face}>
						<Segmented
							label="Letters"
							value={letters.face}
							options={[
								{ value: "tall", label: "Tall" },
								{ value: "small", label: "Small" },
							]}
							onChange={(face) => set({ letters: { ...letters, face } })}
						/>
					</div>

					<InlineNumber
						label="Letter size"
						value={letters.size}
						min={1}
						max={16}
						suffix="×"
						width={116}
						onChange={(size) => set({ letters: { ...letters, size: Math.round(size) } })}
					/>
				</>
			)}

			{!isNarrow && more}

			{isNarrow && tool && !isLand && (
				<Popover
					label={`More for ${tool.name}`}
					trigger={<IconButton icon="more" label="More settings" />}
				>
					<div className={styles.more}>{more}</div>
				</Popover>
			)}
		</>
	);
};
