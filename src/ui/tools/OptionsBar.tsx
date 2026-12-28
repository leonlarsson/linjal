import { formatForDisplay } from "@tanstack/react-hotkeys";

import { isGradient } from "#/doc/look/paint";
import { textOfLetters } from "#/editor/animating/readyMotions";
import {
	gradientTargetOf,
	paintOfTarget,
	setPaintOfTarget,
	type TGradient,
} from "#/editor/canvas/gradientHandles";
import { editText } from "#/editor/canvas/textInHand";
import { align, arrange, distribute } from "#/editor/commands/arranging";
import { combineSelection } from "#/editor/commands/combining";
import {
	connectSelection,
	curveSelection,
	dissolveSelection,
	shadeSelectionAsFacets,
	smoothSelection,
	subdivideSelection,
	weldSelection,
} from "#/editor/commands/editingPoints";
import { exitGroup } from "#/editor/commands/groups";
import { selectAllSurfaces, toggleEditing } from "#/editor/commands/selecting";
import { canRepeat } from "#/editor/commands/symmetry";
import { usePixelOptions } from "#/editor/pixels/options";
import { enteredGroupOf, type TToolId, useEditor } from "#/editor/store/store";
import { toolOf } from "#/editor/tools";
import { pixelToolInfo } from "#/editor/tools/pixels";

import { ArtboardOptions } from "../inspector/ArtboardSettings";
import {
	Button,
	ColorWell,
	IconButton,
	IconButtonGroup,
	InlineNumber,
	LabeledSwitch,
	Tooltip,
} from "../kit";
import { ModeSwitch } from "../pixels/ModeSwitch";
import { PixelOptions } from "../pixels/PixelOptions";

import { SymmetryOptions } from "./SymmetryOptions";

import styles from "./OptionsBar.module.css";

/** The Gradient tool's bar: the gradient in hand's kind, its picked stop's color, and reversing it. */
const GradientSettings = () => {
	// Read so the bar follows the document, the playhead and the selection.
	useEditor((s) => s.doc);
	useEditor((s) => s.time);
	useEditor((s) => s.selection);
	const picked = useEditor((s) => s.pickedStop);
	const palette = useEditor((s) => s.doc.palette);
	const state = useEditor.getState();
	const target = gradientTargetOf(state);
	const paint = target ? paintOfTarget(state, target) : null;
	const gradient = isGradient(paint) ? paint : null;
	const index = gradient ? Math.min(picked, gradient.stops.length - 1) : 0;
	const set = (next: TGradient, coalesce?: string) => {
		if (target) {
			setPaintOfTarget(target, next, coalesce);
		}
	};

	return (
		<>
			<LabeledSwitch
				label="Radial"
				checked={gradient?.kind === "radial"}
				disabled={!gradient}
				onChange={(isRadial) => {
					if (!gradient) {
						return;
					}

					const { stops, span } = gradient;
					set(
						isRadial
							? { kind: "radial", stops, span, gradientCenter: [0.5, 0.5], gradientRadius: 0.6 }
							: { kind: "linear", stops, span, gradientAngle: 0 },
					);
				}}
			/>

			<span className={styles.named}>
				<ColorWell
					label="Stop color"
					color={gradient?.stops[index]?.color ?? null}
					swatches={palette}
					onChange={(color) => {
						if (gradient) {
							set(
								{
									...gradient,
									stops: gradient.stops.map((stop, i) => (i === index ? { ...stop, color } : stop)),
								},
								`gradient-stop-color-${index}`,
							);
						}
					}}
				/>

				<span>Stop color</span>
			</span>

			<Button
				variant="ghost"
				icon="flipH"
				disabled={!gradient}
				onClick={() => {
					if (gradient) {
						set({
							...gradient,
							stops: gradient.stops.map((stop) => ({ ...stop, offset: 1 - stop.offset })),
						});
					}
				}}
			>
				Reverse
			</Button>
		</>
	);
};

const SelectOptions = () => {
	const isInPixels = useEditor((s) => s.isInPixels);
	const count = useEditor((s) => s.selection.shapeIds.length);
	const shapes = useEditor((s) => s.doc.shapes);
	const selectedIds = useEditor((s) => s.selection.shapeIds);
	// One text selected: its words are what there is to edit, not its points.
	const only =
		selectedIds.length === 1 ? shapes.find((shape) => shape.id === selectedIds[0]) : null;
	// The letters a ready-made motion took a text apart into are that text, too.
	const wordId = useEditor((s) => textOfLetters(s)?.id ?? null);
	const textId = only?.text && !only.isLocked ? only.id : wordId;
	const groups = useEditor((s) => s.doc.groups);
	const inside = useEditor((s) => enteredGroupOf(s));
	const insideName = groups.find((group) => group.id === inside)?.name;
	const selectsOnClick = useEditor((s) => s.preferences.selectsOnClick);
	const setPreferences = useEditor((s) => s.setPreferences);

	return (
		<>
			<Tooltip
				label="Auto-select"
				about="A press on the canvas selects what's under it. Off, it moves what's already selected wherever it lands, and Ctrl selects for one press."
			>
				<span>
					<LabeledSwitch
						label="Auto-select"
						checked={selectsOnClick}
						onChange={(checked) => setPreferences({ selectsOnClick: checked })}
					/>
				</span>
			</Tooltip>

			{insideName !== undefined && (
				<>
					<span className={styles.inside}>
						<span className={styles.hint}>Inside</span> {insideName}
					</span>

					<Tooltip label="Exit group" shortcut="Esc" about="Or double-click outside the group.">
						<Button variant="ghost" icon="logOut" onClick={exitGroup}>
							Exit group
						</Button>
					</Tooltip>
				</>
			)}

			<IconButtonGroup>
				<IconButton
					icon="alignLeft"
					label="Align left"
					disabled={count === 0}
					onClick={() => align("left")}
				/>

				<IconButton
					icon="alignCenterH"
					label="Align horizontal centers"
					disabled={count === 0}
					onClick={() => align("centerH")}
				/>

				<IconButton
					icon="alignRight"
					label="Align right"
					disabled={count === 0}
					onClick={() => align("right")}
				/>

				<IconButton
					icon="alignTop"
					label="Align top"
					disabled={count === 0}
					onClick={() => align("top")}
				/>

				<IconButton
					icon="alignCenterV"
					label="Align vertical centers"
					disabled={count === 0}
					onClick={() => align("centerV")}
				/>

				<IconButton
					icon="alignBottom"
					label="Align bottom"
					disabled={count === 0}
					onClick={() => align("bottom")}
				/>
			</IconButtonGroup>

			<IconButtonGroup>
				<IconButton
					icon="distributeH"
					label="Distribute horizontally"
					disabled={count < 3}
					onClick={() => distribute("horizontal")}
				/>

				<IconButton
					icon="distributeV"
					label="Distribute vertically"
					disabled={count < 3}
					onClick={() => distribute("vertical")}
				/>
			</IconButtonGroup>

			<IconButtonGroup>
				<IconButton
					icon="bringFront"
					label="Bring to front"
					disabled={count === 0}
					onClick={() => arrange("front")}
				/>

				<IconButton
					icon="bringForward"
					label="Bring forward"
					disabled={count === 0}
					onClick={() => arrange("forward")}
				/>

				<IconButton
					icon="sendBackward"
					label="Send backward"
					disabled={count === 0}
					onClick={() => arrange("backward")}
				/>

				<IconButton
					icon="sendBack"
					label="Send to back"
					disabled={count === 0}
					onClick={() => arrange("back")}
				/>
			</IconButtonGroup>

			{!isInPixels && (
				<>
					<IconButtonGroup>
						<IconButton
							icon="unite"
							label="Unite"
							about="Makes the selected shapes one shape, covering all of them."
							disabled={count < 2}
							onClick={() => combineSelection("unite")}
						/>

						<IconButton
							icon="subtract"
							label="Subtract"
							about="Cuts the shapes on top out of the bottom one."
							disabled={count < 2}
							onClick={() => combineSelection("subtract")}
						/>

						<IconButton
							icon="intersect"
							label="Intersect"
							about="Keeps only where all the selected shapes overlap."
							disabled={count < 2}
							onClick={() => combineSelection("intersect")}
						/>

						<IconButton
							icon="exclude"
							label="Exclude"
							about="Keeps everything except where the selected shapes overlap."
							disabled={count < 2}
							onClick={() => combineSelection("exclude")}
						/>
					</IconButtonGroup>

					{textId ? (
						<Button variant="ghost" icon="text" onClick={() => editText(textId)}>
							Edit text
						</Button>
					) : (
						<Button variant="ghost" icon="edit" disabled={count !== 1} onClick={toggleEditing}>
							Edit points
						</Button>
					)}
				</>
			)}
		</>
	);
};

const EditOptions = () => {
	const isEditing = useEditor((s) => s.selection.editingId !== null);
	const pointCount = useEditor((s) => s.selection.pointIds.length);
	const edgeCount = useEditor((s) => s.selection.edgeIds.length);
	const some = pointCount + edgeCount > 0;

	if (!isEditing) {
		return (
			<span className={styles.hint}>Click a shape to edit its points, edges and surfaces.</span>
		);
	}

	return (
		<>
			<IconButtonGroup>
				<IconButton
					icon="smooth"
					label="Smooth"
					about="Curves the line through the selected points."
					disabled={!some}
					onClick={() => smoothSelection(true)}
				/>

				<IconButton
					icon="corner"
					label="Corner"
					about="Makes the selected points sharp corners."
					disabled={!some}
					onClick={() => smoothSelection(false)}
				/>

				<IconButton
					icon="spline"
					label="Curved edges"
					about="Gives the selected edges handles to bend them."
					disabled={!some}
					onClick={() => curveSelection(true)}
				/>

				<IconButton
					icon="line"
					label="Straight edges"
					about="Removes the curve from the selected edges."
					disabled={!some}
					onClick={() => curveSelection(false)}
				/>
			</IconButtonGroup>

			<IconButtonGroup>
				<IconButton
					icon="link"
					label="Connect points"
					about="Joins two selected points with a line."
					shortcut="F"
					disabled={pointCount !== 2}
					onClick={connectSelection}
				/>

				<IconButton
					icon="merge"
					label="Weld points"
					about="Merges selected points that overlap into one."
					shortcut="W"
					disabled={!some}
					onClick={weldSelection}
				/>

				<IconButton
					icon="minus"
					label="Dissolve points"
					about="Removes the points but keeps the line."
					shortcut="X"
					disabled={pointCount === 0}
					onClick={dissolveSelection}
				/>

				<IconButton
					icon="scissors"
					label="Subdivide"
					about="Adds a point in the middle of each selected edge."
					shortcut="U"
					disabled={!some}
					onClick={subdivideSelection}
				/>
			</IconButtonGroup>

			<Button variant="ghost" icon="surface" onClick={selectAllSurfaces}>
				Select all surfaces
			</Button>

			<Button variant="ghost" icon="check" onClick={toggleEditing}>
				Done
			</Button>
		</>
	);
};

const ToolSettings = ({ tool }: { tool: TToolId }) => {
	const options = useEditor((s) => s.toolOptions);
	const set = useEditor((s) => s.setToolOptions);

	switch (tool) {
		case "select":
			return <SelectOptions />;
		case "edit":
			return <EditOptions />;
		case "pencil":
			return (
				<InlineNumber
					label="Smoothing"
					value={Math.round(options.pencilSmoothing * 100)}
					min={0}
					max={100}
					step={5}
					suffix="%"
					width={128}
					onChange={(value) => set({ pencilSmoothing: value / 100 })}
				/>
			);
		case "dot":
			return (
				<InlineNumber
					label="Spacing"
					value={options.dotSpacing}
					min={2}
					max={256}
					width={112}
					onChange={(dotSpacing) => set({ dotSpacing })}
				/>
			);
		case "polygon":
			return (
				<>
					<InlineNumber
						label="Corners"
						value={options.polygonCornerCount}
						min={3}
						max={64}
						width={104}
						onChange={(count) => set({ polygonCornerCount: Math.round(count) })}
					/>

					<LabeledSwitch
						label="Spokes"
						checked={options.hasSpokes}
						onChange={(hasSpokes) => set({ hasSpokes })}
					/>
				</>
			);
		case "star":
			return (
				<>
					<InlineNumber
						label="Points"
						value={options.starCornerCount}
						min={3}
						max={64}
						width={96}
						onChange={(count) => set({ starCornerCount: Math.round(count) })}
					/>

					<InlineNumber
						label="Inner"
						value={Math.round(options.starInnerRadiusShare * 100)}
						min={5}
						max={95}
						suffix="%"
						width={100}
						onChange={(value) => set({ starInnerRadiusShare: value / 100 })}
					/>

					<LabeledSwitch
						label="Spokes"
						checked={options.hasSpokes}
						onChange={(hasSpokes) => set({ hasSpokes })}
					/>
				</>
			);
		case "grid":
			return (
				<>
					<InlineNumber
						label="Columns"
						value={options.gridColumnCount}
						min={1}
						max={64}
						width={112}
						onChange={(count) => set({ gridColumnCount: Math.round(count) })}
					/>

					<InlineNumber
						label="Rows"
						value={options.gridRowCount}
						min={1}
						max={64}
						width={92}
						onChange={(count) => set({ gridRowCount: Math.round(count) })}
					/>

					<LabeledSwitch
						label="Diagonals"
						checked={options.gridHasDiagonals}
						onChange={(gridHasDiagonals) => set({ gridHasDiagonals })}
					/>
				</>
			);
		case "bucket":
			return (
				<>
					<InlineNumber
						label="Light angle"
						value={options.facetLightAngle}
						min={-180}
						max={180}
						step={5}
						suffix="°"
						width={132}
						onChange={(facetLightAngle) => set({ facetLightAngle })}
					/>

					<InlineNumber
						label="Contrast"
						value={Math.round(options.facetContrast * 100)}
						min={0}
						max={100}
						suffix="%"
						width={118}
						onChange={(value) => set({ facetContrast: value / 100 })}
					/>

					<Button variant="ghost" icon="wand" onClick={() => shadeSelectionAsFacets()}>
						Shade facets
					</Button>
				</>
			);
		case "artboard":
			return <ArtboardOptions />;
		case "gradient":
			return <GradientSettings />;
		default:
			return null;
	}
};

/** Says when the canvas isn't showing the document as it is (Solo, Outline view), with the way back. */
const ViewNotes = () => {
	const isSolo = useEditor((s) => s.soloIds !== null);
	const showsOutlines = useEditor((s) => s.preferences.showsOutlines);
	const showsExtras = useEditor((s) => s.preferences.showsExtras);
	const setSolo = useEditor((s) => s.setSolo);
	const setPreferences = useEditor((s) => s.setPreferences);

	return (
		<>
			{isSolo && (
				<Tooltip
					label="Exit solo"
					shortcut={formatForDisplay("Alt+S")}
					about="The canvas shows only the shapes that were selected. Exports show everything."
				>
					<Button variant="ghost" icon="eye" onClick={() => setSolo(null)}>
						Solo
					</Button>
				</Tooltip>
			)}

			{showsOutlines && (
				<Tooltip
					label="Exit outline view"
					shortcut={formatForDisplay("Alt+O")}
					about="Every path is a thin line with nothing filled, so anything can be clicked by its edge."
				>
					<Button
						variant="ghost"
						icon="surface"
						onClick={() => setPreferences({ showsOutlines: false })}
					>
						Outline view
					</Button>
				</Tooltip>
			)}

			{!showsExtras && (
				<Tooltip
					label="Show extras"
					shortcut={formatForDisplay("Mod+H")}
					about="The selection's box and handles, guides and the grid are hidden. Everything still works."
				>
					<Button
						variant="ghost"
						icon="eyeOff"
						onClick={() => setPreferences({ showsExtras: true })}
					>
						Extras hidden
					</Button>
				</Tooltip>
			)}
		</>
	);
};

/** The bar under the menus: the settings of the tool in hand, and snapping. */
export const OptionsBar = () => {
	const tool = useEditor((s) => s.tool);
	const preferences = useEditor((s) => s.preferences);
	const setPreferences = useEditor((s) => s.setPreferences);
	const isInPixels = useEditor((s) => s.isInPixels);
	const pixelName = usePixelOptions((s) => pixelToolInfo(s).name);
	const info = toolOf(tool);

	return (
		<section
			className={styles.bar}
			aria-label="Tool options"
			data-part=""
			data-wraps={canRepeat(tool) || isInPixels || undefined}
		>
			<ModeSwitch />

			<span className={styles.tool}>{tool === "pixels" ? pixelName : info.name}</span>

			<div className={styles.settings}>
				<ViewNotes />

				{tool === "pixels" ? <PixelOptions /> : <ToolSettings tool={tool} />}

				{canRepeat(tool) && <SymmetryOptions />}
			</div>

			<div className={styles.snapping}>
				{/* What's drawn pixel by pixel has the pixels to keep to. */}
				{tool !== "pixels" && (
					<>
						<IconButton
							icon="magnet"
							label="Snap to points and lines"
							isActive={preferences.snapsToPoints}
							onClick={() => setPreferences({ snapsToPoints: !preferences.snapsToPoints })}
						/>

						<IconButton
							icon="grid"
							label="Snap to grid"
							isActive={preferences.snapsToGrid}
							// The grid shows while it's snapped to and goes when it isn't: View → Grid shows
							// it without snapping.
							onClick={() =>
								setPreferences({
									snapsToGrid: !preferences.snapsToGrid,
									showsGrid: !preferences.snapsToGrid,
								})
							}
						/>

						<InlineNumber
							label="Grid"
							value={preferences.gridSize}
							min={1}
							max={512}
							width={64}
							onChange={(gridSize) => setPreferences({ gridSize: Math.max(gridSize, 1) })}
						/>
					</>
				)}

				<IconButton
					icon="crop"
					label="Crop to artboard"
					about="Hides everything outside the artboard, as an export does."
					isActive={preferences.cropsToArtboard}
					onClick={() => setPreferences({ cropsToArtboard: !preferences.cropsToArtboard })}
				/>

				<IconButton
					icon="pixel"
					label="Pixel preview"
					about="Shows the artboard at its real pixel size, unsmoothed."
					isActive={preferences.showsPixels}
					onClick={() => setPreferences({ showsPixels: !preferences.showsPixels })}
				/>
			</div>
		</section>
	);
};
