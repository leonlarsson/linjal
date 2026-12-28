import { type ReactNode, useEffect, useRef, useState } from "react";

import { pointProperty, surfaceProperty, writePath } from "#/doc/animation/animatable";
import { EASES } from "#/doc/animation/easing";
import { poseBackground, poseGroup, poseShape } from "#/doc/animation/pose";
import { lightReachOf } from "#/doc/display/lights";
import { isStraightEdge } from "#/doc/geometry/bezier";
import { cornerRadiusOf } from "#/doc/geometry/corners";
import { isPointSmooth } from "#/doc/geometry/network";
import { topologyOf } from "#/doc/geometry/topology";
import { wholeGroupOf } from "#/doc/groups";
import {
	centerOrigin,
	likelyMirrorSide,
	mirrorAxesOf,
	mirrorSideOf,
	moveOrigin,
	setMirrorSide,
	type TMirrorSide,
} from "#/doc/operations";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import { readyMotionOf } from "#/doc/readyMotions";
import { DOCUMENT_ID, type TDoc, type TGroup } from "#/doc/schema";
import { type TEase } from "#/doc/schema/animation";
import { type TBlend, type TLightSource } from "#/doc/schema/look";
import { type TFollow, type TShape, type TText } from "#/doc/schema/shape";
import { changeAnimated, changeGroup, changeShapes } from "#/editor/animating/change";
import {
	motionsOn,
	openReadyMotions,
	startingTarget,
	useReadyMotionsCommandName,
	whyNoReadyMotions,
} from "#/editor/animating/readyMotions";
import { setOverlay } from "#/editor/canvas/toolOverlay";
import { flipSelection, turnSelection } from "#/editor/commands/arranging";
import {
	connectSelection,
	curveSelection,
	dissolveSelection,
	fanSelection,
	fillSelectedSurfaces,
	markSelectionAsDots,
	shadeSelectionAsFacets,
	smoothSelection,
	subdivideSelection,
	weldSelection,
} from "#/editor/commands/editingPoints";
import {
	canBeFollowed,
	changeFollow,
	changeTrail,
	followLine,
	followOfRiders,
	linesToRide,
	releaseFollow,
	ridersOf,
} from "#/editor/commands/follow";
import { renameGroup, selectInside } from "#/editor/commands/groups";
import { renameShape } from "#/editor/commands/hiding";
import { clearKeys, keyPoints } from "#/editor/commands/keyframes";
import { selectLinked, unlinkSelection } from "#/editor/commands/links";
import {
	editPattern,
	openPatternDialog,
	shufflePattern,
	useWhyNoPatternInside,
} from "#/editor/commands/patterns";
import { selectAllSurfaces } from "#/editor/commands/selecting";
import {
	changeText,
	convertTextToShapes,
	loadFont,
	PATH_OFFSET,
	putTextOnPath,
	releaseTextFromPath,
	setPathOffset,
	textAndLineOf,
	textsOnLine,
} from "#/editor/commands/text";
import { applySymmetries, applyTransforms, resetTransforms } from "#/editor/commands/transforms";
import { setLayer } from "#/editor/pixels/layers";
import { LIGHTS_ID, usePixelOptions } from "#/editor/pixels/options";
import { enterPixels, layerInHand } from "#/editor/pixels/pictures";
import { convertToShapes } from "#/editor/pixels/toShape";
import {
	editedShape,
	type IPreferences,
	type ISelection,
	NO_SELECTION,
	selectedShapes,
	type TToolId,
	useEditor,
} from "#/editor/store/store";
import { pointsOfSelection } from "#/editor/tools/edit";
import { pickLine, pickShape } from "#/editor/tools/select";
import { editShape } from "#/editor/tools/shared";
import { pickLineForText } from "#/editor/tools/text";

import {
	Button,
	ColorField,
	ColorSwatch,
	Field,
	Hint,
	IconButton,
	IconButtonGroup,
	type IRailTab,
	More,
	NumberField,
	OwnedFields,
	PanelFilter,
	PickField,
	RailTabs,
	Section,
	SegmentedField,
	SelectField,
	SliderField,
	SwitchField,
	TextAreaField,
	type TIconName,
	Tooltip,
	Unseen,
	VectorField,
} from "../kit";
import { BlockPanel, canShine, nameOfBlocks, useBlocksShown } from "../pixels/BlockPanel";
import {
	PIXEL_LIGHT_TAB,
	PixelBrushPanel,
	PixelLayerPanel,
	PixelSizeLine,
	pixelPictureTabs,
} from "../pixels/PixelPanel";
import { useBlocks } from "../pixels/useBlocks";
import { usePicture } from "../pixels/usePicture";
import { Subheader } from "../shell/Subheader";
import { useNarrowLayout } from "../shell/useMediaQuery";

import { ArtboardFields } from "./ArtboardSettings";
import { EffectsSection } from "./EffectsSection";
import { FontField } from "./FontField";
import { KeyButton } from "./KeyButton";
import { PaintField } from "./PaintField";
import { type IOwner, PanelHeader, type TScope } from "./PanelHeader";
import { StampsSection } from "./StampsSection";
import {
	DotsSection,
	FillSection,
	GlowSection,
	type ILook,
	type ILookTarget,
	StrokeSection,
} from "./StyleSections";

import styles from "./Inspector.module.css";

/**
 * A row of buttons, starting where the controls do so they line up with the fields above. A
 * button never cuts its words short: one that doesn't fit beside the others takes the next line.
 */
const Actions = ({ children }: { children: ReactNode }) => (
	<Field label="">
		<div className={styles.actions}>{children}</div>
	</Field>
);

/** Fill's other way: a pattern clipped to the shape, as the right-click menu has it. */
const PatternInside = () => {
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

const BLENDS: { value: TBlend; label: string }[] = [
	{ value: "normal", label: "Normal" },
	{ value: "add", label: "Add" },
	{ value: "screen", label: "Screen" },
	{ value: "multiply", label: "Multiply" },
	{ value: "overlay", label: "Overlay" },
];

// ---------------------------------------------------------------- the document

/**
 * The document's colours, offered by every color field. A click picks one to change or remove
 * below; the add button puts a new one at the end, picked.
 */
const PaletteSection = ({ palette }: { palette: string[] }) => {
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
const ArtboardSection = () => (
	<Section title="Artboard" icon="image" id="doc-artboard" isWholeTab>
		<ArtboardFields />
	</Section>
);

/** The key button of one of the background's settings, and the write that goes with it. */
const DOCUMENT = [DOCUMENT_ID];

const BackgroundSection = ({ doc }: { doc: TDoc }) => {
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

// ---------------------------------------------------------------- one or more shapes

const lookTargetOf = (shown: TShape, shapeIds: string[], swatches: string[]): ILookTarget => ({
	look: shown,
	change: (recipe, coalesce) =>
		changeShapes(shapeIds, (draft) => recipe(draft as ILook), `look-${coalesce}`),
	set: (property, value) => changeAnimated(shapeIds, property, value),
	clearAnimatable: (property, coalesce) => clearKeys(shapeIds, property, coalesce),
	shapeIds,
	swatches,
	idPrefix: "shape",
});

interface IShapeSectionsProps {
	/** The first of the shapes, as its keyframes have it at the playhead. */
	shown: TShape;
	shapeIds: string[];
	doc: TDoc;
}

const TEXT_ALIGNMENTS: { value: TText["align"]; label: string }[] = [
	{ value: "left", label: "Left" },
	{ value: "center", label: "Center" },
	{ value: "right", label: "Right" },
];

/** A text shape's words and how they're set. Its outline is drawn again as they change. */
const FOLLOW_STATUS = "Click the line to move along · Esc: cancel";

/** Linked copies: how many places this drawing is in, and the way out. */
const LinkSection = ({ shapes }: { shapes: TShape[] }) => {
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

const PACES: { value: TFollow["pace"]; label: string }[] = [
	{ value: "even", label: "Even" },
	{ value: "byPoints", label: "By points" },
];

/** How a lap can be paced: every ease but the one that stands still and jumps. */
const LAP_EASES: { value: TEase; label: string }[] = [
	...EASES.filter((one) => one.value !== "hold"),
	{ value: "custom", label: "Custom" },
];

/**
 * What's selected as a rider, as keyframes have it at the playhead: how it follows its line
 * (null when it rides none) and whose keyframes those settings are (the group's, or the shapes').
 */
const useRiders = () => {
	const doc = useEditor((s) => s.doc);
	const selection = useEditor((s) => s.selection);
	const enteredGroupId = useEditor((s) => s.enteredGroupId);
	const time = useEditor((s) => (s.isPlaying ? 0 : s.time));
	const riders = ridersOf({ doc, selection, enteredGroupId });
	const first = riders.shapes[0];
	const follow = riders.group
		? poseGroup(doc, riders.group, time).follow
		: first
			? poseShape(doc, first, time, false).follow
			: null;
	const ids = riders.group ? [riders.group.id] : riders.shapes.map((shape) => shape.id);

	return { doc, selection, follow, ids };
};

/** What a rider draws behind itself on its line. */
const TrailSection = ({ follow, ids }: { follow: TFollow; ids: string[] }) => {
	const palette = useEditor((s) => s.doc.palette);
	const { trail } = follow;
	const change = changeTrail;

	return (
		<Section
			title="Trail"
			id="trail"
			toggle={{ checked: trail.enabled, onChange: (enabled) => change({ enabled }) }}
		>
			<VectorField
				label="Size"
				labels={["L", "W"]}
				hint="How much of the path behind it is drawn, and how wide it is where it meets what leaves it."
				value={[trail.length, trail.width]}
				min={0.5}
				step={1}
				disabled={!trail.enabled}
				action={
					<KeyButton
						shapeIds={ids}
						property={["follow.trail.length", "follow.trail.width"]}
						name="trail size"
					/>
				}
				onChange={([length, width]) => {
					if (length !== trail.length) {
						changeAnimated(ids, "follow.trail.length", Math.max(length, 1));
					}

					if (width !== trail.width) {
						changeAnimated(ids, "follow.trail.width", width);
					}
				}}
			/>

			<ColorField
				label="Color"
				value={trail.color}
				swatches={palette}
				disabled={!trail.enabled}
				action={<KeyButton shapeIds={ids} property="follow.trail.color" name="trail color" />}
				onChange={(color) => changeAnimated(ids, "follow.trail.color", color)}
			/>

			<SwitchField
				label="Taper"
				hint="Narrows to a point at its far end."
				checked={trail.tapers}
				disabled={!trail.enabled}
				onChange={(tapers) => change({ tapers })}
			/>

			<SwitchField
				label="Fade"
				hint="Fades out towards its far end."
				checked={trail.fades}
				disabled={!trail.enabled}
				onChange={(fades) => change({ fades })}
			/>

			<NumberField
				label="Glow"
				hint="How far the trail glows around itself. 0 is no glow."
				value={trail.glowRadius}
				min={0}
				max={200}
				step={1}
				suffix="px"
				disabled={!trail.enabled}
				action={<KeyButton shapeIds={ids} property="follow.trail.glowRadius" name="trail glow" />}
				onChange={(glowRadius) => changeAnimated(ids, "follow.trail.glowRadius", glowRadius)}
			/>

			<More id="trail-more">
				<SwitchField
					label="Stretch with speed"
					hint="Longer while it moves fast and shorter while it moves slowly."
					checked={trail.stretchesWithSpeed}
					disabled={!trail.enabled}
					onChange={(stretchesWithSpeed) => change({ stretchesWithSpeed })}
				/>

				<SelectField
					label="Blend"
					hint="How the trail mixes with what's under it."
					value={trail.blend}
					options={BLENDS}
					disabled={!trail.enabled}
					onChange={(blend) => change({ blend })}
				/>
			</More>
		</Section>
	);
};

/** The ready-made motions of what's selected, or of the whole drawing it's in, and the way to them. */
const ReadyMotionsSection = () => {
	const doc = useEditor((s) => s.doc);
	const selection = useEditor((s) => s.selection);
	const command = useReadyMotionsCommandName();
	const { motions } = motionsOn({ doc, selection }, startingTarget({ doc, selection }));
	const names = motions.map(({ motionId }) => readyMotionOf(motionId)?.name ?? motionId);
	const whyNot = whyNoReadyMotions(doc);

	return (
		<Section title="Ready-made motion" id="ready-motions" keywords="animate preset logo loop">
			<Hint>
				{names.length > 0
					? `It moves by ${names.join(" and ")}.`
					: "See your drawing move in many ways, and pick one."}
			</Hint>

			<Actions>
				<Button
					size="sm"
					icon="film"
					disabled={whyNot !== null}
					disabledReason={whyNot ?? undefined}
					onClick={openReadyMotions}
				>
					{command}
				</Button>
			</Actions>
		</Section>
	);
};

/** Riding a line: which one, how many times a loop, from where, and which way it faces. */
const FollowSection = () => {
	const setDialog = useEditor((s) => s.setDialog);
	const { doc, selection, follow, ids } = useRiders();
	const line = follow ? doc.shapes.find((shape) => shape.id === follow.lineId) : undefined;
	const pick = () => pickLine(FOLLOW_STATUS, canBeFollowed, (lineId) => void followLine(lineId));
	// Every line it could ride, by name, the top of the layer list first.
	const lines = linesToRide({ doc, selection })
		.map((shape) => ({ value: shape.id, label: shape.name }))
		.reverse();
	const path = (
		<PickField
			label="Path"
			hint="The line it rides: choose one by name here, or click one on the canvas. Moving or reshaping that line moves what rides it."
			value={line?.id ?? null}
			placeholder={follow ? "Line deleted" : "None"}
			options={lines}
			onChange={(lineId) => void followLine(lineId)}
			onHighlight={(lineId) => setOverlay({ pointedIds: lineId ? [lineId] : [] })}
			action={
				<IconButton
					size="sm"
					icon="target"
					label="Pick on canvas"
					about="Then click a line: this rides along it once per loop, and keeps to it as it's reshaped."
					onClick={pick}
				/>
			}
		/>
	);

	if (!follow) {
		return (
			<Section title="Motion path" id="follow">
				{path}
			</Section>
		);
	}

	return (
		<Section title="Motion path" id="follow">
			{path}

			<NumberField
				label="Laps"
				hint="How many times it goes along the line during one loop."
				value={follow.lapCount}
				min={1}
				max={64}
				step={1}
				onChange={(lapCount) => changeFollow({ lapCount: Math.round(lapCount) }, "follow-laps")}
			/>

			<SliderField
				label="Start"
				hint="Where on the line it is when the loop starts."
				value={Math.round(follow.startShare * 100)}
				min={0}
				max={100}
				step={1}
				suffix="%"
				action={<KeyButton shapeIds={ids} property="follow.startShare" name="path start" />}
				onChange={(value) => changeAnimated(ids, "follow.startShare", value / 100)}
			/>

			<SegmentedField
				label="Pace"
				hint="Even keeps one speed all along the line. By points takes the same time between each pair of the line's points, so points set closer together slow it down."
				value={follow.pace}
				options={PACES}
				onChange={(pace) => changeFollow({ pace })}
			/>

			<SelectField
				label="Ease"
				hint="How each trip along the line is paced: slow at its ends, fast in the middle, or by a curve of your own."
				value={follow.ease}
				options={LAP_EASES}
				action={
					<IconButton icon="spline" label="Edit ease curve" onClick={() => setDialog("lapEase")} />
				}
				onChange={(ease) => {
					if (ease === "custom") {
						setDialog("lapEase");
					} else {
						// A named ease has no curve of its own.
						changeFollow({ ease, easeCurve: null });
					}
				}}
			/>

			<SwitchField
				label="Turn with path"
				hint="Turns to face where it's going. Draw it facing right."
				checked={follow.turnsWithLine}
				onChange={(turnsWithLine) => changeFollow({ turnsWithLine })}
			/>

			<Actions>
				<Tooltip label="Takes it off the line, where it is now. Ctrl while dragging it does the same.">
					<Button size="sm" onClick={() => releaseFollow()}>
						Release
					</Button>
				</Tooltip>
			</Actions>

			<More id="follow-more">
				<VectorField
					label="Offset"
					hint="How far from the line it rides, across and down."
					value={follow.offset}
					step={1}
					action={<KeyButton shapeIds={ids} property="follow.offset" name="path offset" />}
					onChange={([x, y]) => changeAnimated(ids, "follow.offset", [x, y])}
				/>

				<SwitchField
					label="Reverse"
					hint="Goes along the line from its end to its start."
					checked={follow.isReversed}
					onChange={(isReversed) => changeFollow({ isReversed })}
				/>

				<SwitchField
					label="Back and forth"
					hint="Goes to the end and comes back, instead of starting over."
					checked={follow.goesBackAndForth}
					onChange={(goesBackAndForth) => changeFollow({ goesBackAndForth })}
				/>
			</More>
		</Section>
	);
};

/** The trail of whatever selected rides a line; nothing when nothing does. */
const TrailSectionOfSelection = () => {
	const { follow, ids } = useRiders();

	// Without a path there's nothing to leave a trail along: shown, greyed, saying why.
	return follow ? (
		<TrailSection follow={follow} ids={ids} />
	) : (
		<Section
			title="Trail"
			id="trail"
			toggle={{ checked: false, onChange: () => {}, disabledReason: "Set a motion path first." }}
		>
			{null}
		</Section>
	);
};

/** A button that names a shape and selects it, outlining it on the canvas while pointed at. */
const ShapeLink = ({ shape }: { shape: TShape }) => (
	<span
		className={styles.shapeLink}
		data-shape-link=""
		onPointerEnter={() => setOverlay({ pointedIds: [shape.id] })}
		onPointerLeave={() => setOverlay({ pointedIds: [] })}
	>
		<Button
			size="sm"
			block
			onClick={() => {
				setOverlay({ pointedIds: [] });
				useEditor.getState().select({ ...NO_SELECTION, shapeIds: [shape.id] });
			}}
		>
			{shape.name}
		</Button>
	</span>
);

/** What a text and a line selected together can become. */
const TextAndLineSection = () => (
	<Section title="Text on a path" id="text-and-line">
		<Actions>
			<Tooltip label="Sets the text along the line. It follows the line from then on.">
				<Button size="sm" onClick={putTextOnPath}>
					Put text on path
				</Button>
			</Tooltip>
		</Actions>
	</Section>
);

/** The texts a line carries, each a click away. */
const CarriedTextSection = ({ texts }: { texts: TShape[] }) => (
	<Section title="Text on this path" id="carried-text">
		{texts.map((text) => (
			<Field
				key={text.id}
				label="Text"
				hint="Follows this line. Moving or reshaping the line moves it."
			>
				<ShapeLink shape={text} />
			</Field>
		))}
	</Section>
);

/** `shape` is the text as the document holds it, `shown` as its keyframes have it at the playhead. */
const TextSection = ({ shape, shown }: { shape: TShape; shown: TShape }) => {
	const text = shape.text;
	const lineId = text?.onPath?.lineId ?? null;
	const line = useEditor((s) =>
		lineId ? s.doc.shapes.find((one) => one.id === lineId) : undefined,
	);
	const fontId = text?.fontId;
	// At hand before the first key is pressed, so typing changes the document in step.
	useEffect(() => {
		if (fontId) {
			void loadFont(fontId).catch(() => undefined);
		}
	}, [fontId]);

	if (!text) {
		return null;
	}

	const change = (changes: Partial<TText>) => changeText(shape.id, changes);

	return (
		<Section title="Text" id="shape-text">
			<TextAreaField
				label="Text"
				value={text.content}
				rowCount={2}
				onChange={(content) => change({ content })}
			/>

			<FontField value={text.fontId} onChange={(next) => change({ fontId: next })} />

			<NumberField
				label="Size"
				value={text.size}
				min={4}
				max={2000}
				step={1}
				suffix="px"
				onChange={(size) => change({ size })}
			/>

			<NumberField
				label="Letter spacing"
				value={Math.round(text.letterSpacing * 100)}
				min={-20}
				max={200}
				step={1}
				suffix="%"
				onChange={(value) => change({ letterSpacing: value / 100 })}
			/>

			<NumberField
				label="Line height"
				value={text.lineHeight}
				min={0.5}
				max={4}
				step={0.05}
				suffix="×"
				onChange={(lineHeight) => change({ lineHeight })}
			/>

			<SegmentedField
				label="Align"
				value={text.align}
				options={TEXT_ALIGNMENTS}
				onChange={(align) => change({ align })}
			/>

			{text.onPath && (
				<Field
					label="Path"
					hint="The line this text is set along. Moving or reshaping it moves the text."
				>
					{line ? <ShapeLink shape={line} /> : <span className={styles.gone}>Line deleted</span>}
				</Field>
			)}

			{text.onPath ? (
				<SliderField
					label="Path offset"
					hint="Moves the text along its line. Keyframe it to send the text along the line."
					value={Math.round((shown.text?.onPath?.offset ?? text.onPath.offset) * 100)}
					min={-100}
					max={100}
					step={1}
					suffix="%"
					action={<KeyButton shapeIds={[shape.id]} property={PATH_OFFSET} name="path offset" />}
					onChange={(value) => setPathOffset(shape.id, value / 100)}
				/>
			) : (
				<>
					<SwitchField
						label="Wrap lines"
						hint="Breaks lines between words at the box width."
						checked={text.boxWidth !== null}
						onChange={(wraps) => change({ boxWidth: wraps ? Math.round(text.size * 6) : null })}
					/>

					<NumberField
						label="Box width"
						disabled={text.boxWidth === null}
						value={text.boxWidth ?? Math.round(text.size * 6)}
						min={1}
						max={20000}
						step={1}
						suffix="px"
						onChange={(boxWidth) => change({ boxWidth })}
					/>
				</>
			)}

			<Actions>
				{text.onPath ? (
					<Button size="sm" onClick={releaseTextFromPath}>
						Release from path
					</Button>
				) : (
					<Tooltip label="Then click a line: the text is set along it and follows it.">
						<Button size="sm" onClick={() => pickLineForText(shape.id)}>
							Put on path
						</Button>
					</Tooltip>
				)}

				<Tooltip label="Makes each letter a plain shape with points to edit. The words can't be retyped after.">
					<Button size="sm" onClick={() => void convertTextToShapes()}>
						Convert to shapes
					</Button>
				</Tooltip>
			</Actions>
		</Section>
	);
};

/** A group as its keyframes have it at the playhead. */
/** A pixel picture, with the way to its own tools and settings. */
const PixelsSection = ({ shape }: { shape: TShape }) => {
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

const useGroupNow = (group: TGroup) => {
	const animation = useEditor((s) => s.doc.animation);
	const time = useEditor((s) => s.time);

	return poseGroup({ animation }, group, time);
};

/** How a group shows as one thing: how much of it, and how it blends. */
const GroupLookSection = ({ group }: { group: TGroup }) => {
	const { opacity } = useGroupNow(group);

	return (
		<Section title="Appearance" id="group-look">
			<SliderField
				label="Opacity"
				hint="Fades the group as one: its shapes don't show through each other."
				value={Math.round(opacity * 100)}
				min={0}
				max={100}
				step={1}
				suffix="%"
				action={<KeyButton shapeIds={[group.id]} property={["opacity"]} name="group opacity" />}
				onChange={(value) => changeAnimated([group.id], "opacity", value / 100)}
			/>

			<SelectField
				label="Blend"
				hint="How the group as a whole mixes with what's under it."
				value={group.blend}
				options={BLENDS}
				onChange={(blend) =>
					changeGroup(group.id, (draft) => {
						draft.blend = blend;
					})
				}
			/>
		</Section>
	);
};

/**
 * What's in a group, and the way to its shapes' own settings: the panel shows a group's settings
 * alone, so this steps into it with every shape selected, to style them together.
 */
const ContentsSection = ({ group, count }: { group: TGroup; count: number }) => (
	<Section title="Contents" id="group-contents">
		<Field
			label={`${count} ${count === 1 ? "shape" : "shapes"}`}
			hint="A group's own settings are shown here. To change the stroke, fill or effects of the shapes inside, select them: this button, a double click on the group, or their rows in the layers."
		>
			<Button size="sm" onClick={() => selectInside(group.id)}>
				Select shapes inside
			</Button>
		</Field>
	</Section>
);

/** A generated pattern's group: its settings are kept, so it can be made again. */
const PatternSection = ({ group }: { group: TGroup }) => (
	<Section title="Pattern" id="group-pattern">
		<Field
			label={PATTERN_KINDS.find((kind) => kind.id === group.pattern?.kind)?.name ?? "Pattern"}
			hint="This group was generated from settings, and can be made again from other ones or thrown again. Making it again replaces the shapes in it, so changes made to them by hand are lost; ungroup it to keep them for good."
		>
			<div className={styles.stack}>
				<Button size="sm" block onClick={() => editPattern(group.id)}>
					Change pattern…
				</Button>

				<Button size="sm" icon="dice" block onClick={() => shufflePattern(group.id)}>
					Shuffle
				</Button>
			</div>
		</Field>
	</Section>
);

/** Where a group is as one thing: moved, turned and resized around its middle. */
const GroupSection = ({ group }: { group: TGroup }) => {
	const scaleLink = useScaleLink();
	const { x, y, rotation, scaleX, scaleY } = useGroupNow(group).transform;

	return (
		<Section title="Transform" id="group-transform">
			<VectorField
				label="Position"
				hint="How far the whole group is moved from where its shapes are. Set keyframes to animate it."
				value={[Math.round(x * 100) / 100, Math.round(y * 100) / 100]}
				step={1}
				action={
					<KeyButton
						shapeIds={[group.id]}
						property={["transform.x", "transform.y"]}
						name="group position"
					/>
				}
				onChange={([nextX, nextY]) => {
					if (nextX !== x) {
						changeAnimated([group.id], "transform.x", nextX);
					}

					if (nextY !== y) {
						changeAnimated([group.id], "transform.y", nextY);
					}
				}}
			/>

			<NumberField
				label="Rotation"
				hint="Turns the whole group around its middle."
				value={Math.round(rotation * 100) / 100}
				step={1}
				suffix="°"
				action={
					<KeyButton
						shapeIds={[group.id]}
						property={["transform.rotation"]}
						name="group rotation"
					/>
				}
				onChange={(value) => changeAnimated([group.id], "transform.rotation", value)}
			/>

			<VectorField
				label="Scale"
				labels={["W", "H"]}
				hint="Resizes the whole group around its middle."
				value={[Math.round(scaleX * 1000) / 10, Math.round(scaleY * 1000) / 10]}
				step={1}
				suffix="%"
				link={scaleLink}
				action={
					<KeyButton
						shapeIds={[group.id]}
						property={["transform.scaleX", "transform.scaleY"]}
						name="group scale"
					/>
				}
				onChange={([nextX, nextY]) => {
					if (nextX / 100 !== scaleX) {
						changeAnimated([group.id], "transform.scaleX", nextX / 100);
					}

					if (nextY / 100 !== scaleY) {
						changeAnimated([group.id], "transform.scaleY", nextY / 100);
					}
				}}
			/>
		</Section>
	);
};

/** The chain between Scale's two numbers: the `scaleKeepsProportion` preference. */
const useScaleLink = () => {
	const isLinked = useEditor((s) => s.preferences.scaleKeepsProportion);
	const setPreferences = useEditor((s) => s.setPreferences);

	return {
		isLinked,
		onChange: (scaleKeepsProportion: boolean) => setPreferences({ scaleKeepsProportion }),
		label: "Keep proportion",
		about: "Width and height change together. Off, each changes alone.",
	};
};

const TransformSection = ({ shown, shapeIds }: IShapeSectionsProps) => {
	const { transform } = shown;
	const scaleLink = useScaleLink();

	return (
		<Section title="Transform" id="shape-transform">
			<VectorField
				label="Position"
				value={[transform.x, transform.y]}
				step={1}
				action={
					<KeyButton
						shapeIds={shapeIds}
						property={["transform.x", "transform.y"]}
						name="position"
					/>
				}
				onChange={([x, y]) => {
					if (x !== transform.x) {
						changeAnimated(shapeIds, "transform.x", x);
					}

					if (y !== transform.y) {
						changeAnimated(shapeIds, "transform.y", y);
					}
				}}
			/>

			<NumberField
				label="Rotation"
				value={transform.rotation}
				step={1}
				suffix="°"
				action={<KeyButton shapeIds={shapeIds} property="transform.rotation" name="rotation" />}
				onChange={(rotation) => changeAnimated(shapeIds, "transform.rotation", rotation)}
			/>

			<VectorField
				label="Scale"
				labels={["W", "H"]}
				value={[Math.round(transform.scaleX * 1000) / 10, Math.round(transform.scaleY * 1000) / 10]}
				step={1}
				suffix="%"
				link={scaleLink}
				action={
					<KeyButton
						shapeIds={shapeIds}
						property={["transform.scaleX", "transform.scaleY"]}
						name="scale"
					/>
				}
				onChange={([x, y]) => {
					if (x / 100 !== transform.scaleX) {
						changeAnimated(shapeIds, "transform.scaleX", x / 100);
					}

					if (y / 100 !== transform.scaleY) {
						changeAnimated(shapeIds, "transform.scaleY", y / 100);
					}
				}}
			/>

			<Field label="Orientation">
				<span className={styles.buttonSets}>
					<IconButtonGroup>
						<IconButton
							size="sm"
							icon="flipH"
							label="Flip horizontal"
							onClick={() => flipSelection("horizontal")}
						/>

						<IconButton
							size="sm"
							icon="flipV"
							label="Flip vertical"
							onClick={() => flipSelection("vertical")}
						/>

						<IconButton
							size="sm"
							icon="rotateCcw"
							label="Rotate 90° counterclockwise"
							onClick={() => turnSelection(-90)}
						/>

						<IconButton
							size="sm"
							icon="rotateCw"
							label="Rotate 90° clockwise"
							onClick={() => turnSelection(90)}
						/>
					</IconButtonGroup>

					<IconButtonGroup>
						<IconButton size="sm" icon="reset" label="Reset transform" onClick={resetTransforms} />

						<IconButton size="sm" icon="merge" label="Apply transform" onClick={applyTransforms} />
					</IconButtonGroup>
				</span>
			</Field>

			<NumberField
				label="Corner radius"
				value={shown.cornerRadius}
				min={0}
				max={10000}
				step={1}
				hint="Rounds every corner where two edges meet. A point can have a radius of its own, set while editing points."
				action={<KeyButton shapeIds={shapeIds} property="cornerRadius" name="corner radius" />}
				onChange={(value) => changeAnimated(shapeIds, "cornerRadius", value)}
			/>

			<More id="shape-transform-more">
				<VectorField
					label="Origin"
					value={[shown.origin[0], shown.origin[1]]}
					step={1}
					hint="The point the shape rotates and scales around."
					action={
						<IconButton
							size="sm"
							icon="target"
							label="Center origin"
							about="Moves the origin to the middle of the shape."
							onClick={() => changeShapes(shapeIds, (draft) => centerOrigin(draft))}
						/>
					}
					onChange={(origin) =>
						changeShapes(shapeIds, (draft) => moveOrigin(draft, origin), "origin")
					}
				/>
			</More>
		</Section>
	);
};

const AppearanceSection = ({ shown, shapeIds }: IShapeSectionsProps) => (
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

const SymmetrySection = ({ shown, shapeIds }: IShapeSectionsProps) => {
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
						// A mirror across the shape's middle would lie on the shape itself: a half
						// just drawn is mirrored across its flat side instead.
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

const LIGHT_SOURCES: { value: TLightSource; label: string }[] = [
	{ value: "area", label: "Whole shape" },
	{ value: "lines", label: "Lines only" },
	{ value: "middle", label: "Middle" },
	{ value: "point", label: "One point" },
];

/** Turns shapes' lights on or off, wherever they're lights. */
const setShines = (shapeIds: string[], isOn: boolean) =>
	changeShapes(shapeIds, (draft) => {
		draft.light.isOff = isOn ? undefined : true;
	});

/** How a shape shines, shown once another shape's facets take it as a light. */
const LightSection = ({ shown, shapeIds, doc }: IShapeSectionsProps) => {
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

/** Surfaces shaded as the faces of one lit solid, anew whenever the shape is drawn. */
const FacetsSection = ({ shown, shapeIds, doc }: IShapeSectionsProps) => {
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

// ---------------------------------------------------------------- points, edges and surfaces

interface ISelectionSectionProps {
	shape: TShape;
	shown: TShape;
	selection: ISelection;
	doc: TDoc;
}

const SelectionSection = ({ shape, shown, selection, doc }: ISelectionSectionProps) => {
	const { pointIds, edgeIds, surfaceKeys } = selection;
	const nothing = pointIds.length + edgeIds.length + surfaceKeys.length === 0;
	const point = pointIds.length === 1 ? shown.points.find((one) => one.id === pointIds[0]) : null;
	const points = shape.points.filter((one) => pointIds.includes(one.id));
	const edges = shape.edges.filter((edge) => edgeIds.includes(edge.id));
	const taken = pointsOfSelection(shape, selection);
	const firstEdge = edges[0];
	const firstFill = surfaceKeys[0] ? (shown.surfaces[surfaceKeys[0]] ?? null) : null;
	const changeEdges = (recipe: (edge: TShape["edges"][number]) => void, control: string) =>
		editShape(
			shape.id,
			(draft) => {
				for (const edge of draft.edges) {
					if (edgeIds.includes(edge.id)) {
						recipe(edge);
					}
				}
			},
			{ coalesce: `edges-${control}` },
		);

	return (
		<Section title="Selection" icon="edit" id="edit-selection">
			{nothing && <Hint>Nothing selected. Click a point, edge or surface.</Hint>}

			{pointIds.length > 0 && (
				<>
					<div className={styles.count}>
						{pointIds.length} point{pointIds.length === 1 ? "" : "s"}
					</div>

					{point && (
						<VectorField
							label="Position"
							value={[point.x, point.y]}
							step={1}
							action={
								<KeyButton
									shapeIds={[shape.id]}
									property={pointProperty(point.id)}
									name="point position"
								/>
							}
							onChange={(value) => changeAnimated([shape.id], pointProperty(point.id), value)}
						/>
					)}

					<NumberField
						label="Corner radius"
						value={points[0] ? cornerRadiusOf(shape, points[0]) : 0}
						min={0}
						max={10000}
						step={1}
						hint="Rounds the selected corners. Also set by dragging the ring inside a corner."
						onChange={(radius) =>
							editShape(
								shape.id,
								(draft) => {
									for (const one of draft.points) {
										if (pointIds.includes(one.id)) {
											one.cornerRadius = radius;
										}
									}
								},
								{ coalesce: "point-corner-radius" },
							)
						}
					/>

					<SwitchField
						label="Dot"
						checked={points.length > 0 && points.every((one) => one.isDot)}
						hint="Used when the shape's dots are placed on marked points."
						onChange={markSelectionAsDots}
					/>
				</>
			)}

			{taken.size > 0 && (
				<Field label="Points">
					<IconButtonGroup>
						<IconButton
							icon="smooth"
							label="Smooth"
							about="Curves the line through the selected points."
							isActive={[...taken].every((id) => isPointSmooth(shape, id))}
							onClick={() => smoothSelection(true)}
						/>

						<IconButton icon="corner" label="Corner" onClick={() => smoothSelection(false)} />

						<IconButton
							icon="link"
							label="Connect points"
							about="Joins two selected points with a line."
							shortcut="F"
							disabled={pointIds.length !== 2}
							onClick={connectSelection}
						/>

						<IconButton icon="merge" label="Weld points" shortcut="W" onClick={weldSelection} />
					</IconButtonGroup>
				</Field>
			)}

			{taken.size > 0 && (
				<Field label="">
					<IconButtonGroup>
						<IconButton
							icon="minus"
							label="Dissolve points"
							about="Removes the points but keeps the line."
							shortcut="X"
							disabled={pointIds.length === 0}
							onClick={dissolveSelection}
						/>

						<IconButton
							icon="scissors"
							label="Subdivide"
							about="Adds a point in the middle of each selected edge."
							shortcut="U"
							onClick={subdivideSelection}
						/>

						<IconButton icon="keyframe" label="Keyframe all points" onClick={keyPoints} />
					</IconButtonGroup>
				</Field>
			)}

			{firstEdge && (
				<>
					<div className={styles.count}>
						{edges.length} edge{edges.length === 1 ? "" : "s"}
					</div>

					<Field label="Line">
						<IconButtonGroup>
							<IconButton
								icon="line"
								label="Straight"
								isActive={edges.every(isStraightEdge)}
								onClick={() => curveSelection(false)}
							/>

							<IconButton
								icon="spline"
								label="Curved"
								isActive={edges.every((edge) => !isStraightEdge(edge))}
								onClick={() => curveSelection(true)}
							/>
						</IconButtonGroup>
					</Field>

					<SwitchField
						label="Custom color"
						checked={firstEdge.color !== null}
						onChange={(own) =>
							changeEdges((edge) => {
								edge.color = own ? "#ffffff" : null;
							}, "own-color")
						}
					/>

					{firstEdge.color !== null && (
						<ColorField
							label="Edge color"
							value={firstEdge.color}
							swatches={doc.palette}
							onChange={(color) =>
								changeEdges((edge) => {
									edge.color = color;
								}, "color")
							}
						/>
					)}

					<SwitchField
						label="Custom width"
						checked={firstEdge.width !== null}
						onChange={(own) =>
							changeEdges((edge) => {
								edge.width = own ? shape.stroke.width : null;
							}, "own-width")
						}
					/>

					{firstEdge.width !== null && (
						<SliderField
							label="Edge width"
							value={firstEdge.width}
							min={0}
							max={40}
							step={0.25}
							onChange={(width) =>
								changeEdges((edge) => {
									edge.width = width;
								}, "width")
							}
						/>
					)}

					<SwitchField
						label="Hidden"
						checked={firstEdge.isHidden}
						hint="Hidden edges aren't drawn but still close surfaces."
						onChange={(isHidden) =>
							changeEdges((edge) => {
								edge.isHidden = isHidden;
							}, "hidden")
						}
					/>
				</>
			)}

			{surfaceKeys.length > 0 && (
				<>
					<div className={styles.count}>
						{surfaceKeys.length} surface{surfaceKeys.length === 1 ? "" : "s"}
					</div>

					<PaintField
						label="Fill"
						value={firstFill}
						swatches={doc.palette}
						action={
							firstFill ? (
								<KeyButton
									shapeIds={[shape.id]}
									property={surfaceKeys.map(surfaceProperty)}
									name="fill"
								/>
							) : undefined
						}
						onChange={(paint) => fillSelectedSurfaces(paint, "surface-fill")}
					/>

					<Actions>
						<Button size="sm" icon="triangle" onClick={fanSelection}>
							Triangulate
						</Button>

						<Button size="sm" icon="wand" onClick={() => shadeSelectionAsFacets()}>
							Shade facets
						</Button>
					</Actions>
				</>
			)}

			{nothing && topologyOf(shape).surfaces.length > 0 && (
				<Field label="">
					<Button size="sm" variant="ghost" onClick={selectAllSurfaces}>
						Select all surfaces
					</Button>
				</Field>
			)}
		</Section>
	);
};

// ---------------------------------------------------------------- the panel

/** The panel's tabs: one for each kind of work done on a shape. */
type TTab = IPreferences["inspectorTab"];
const TAB_ORDER: TTab[] = ["shape", "style", "motion", "effects"];
const TAB_ABOUT: Record<TTab, string> = {
	shape: "Where it is, its size and turn",
	style: "Its fill, stroke and glow",
	motion: "Ready-made motions and paths to move along",
	effects: "Effects that loop, and symmetry",
};

const TAB_ICONS: Record<TTab, TIconName> = {
	shape: "shapes",
	style: "droplet",
	motion: "waves",
	effects: "wand",
};
const TAB_LABELS: Record<TTab, string> = {
	shape: "Shape",
	style: "Style",
	motion: "Motion",
	effects: "Effects",
};

/** A tab of the panel, and what's in it. */
interface IPanelTab extends IRailTab {
	content: ReactNode;
}

/** The tabs of one thing the panel holds settings of. */
interface IScopeTabs {
	id: TScope;
	owner: IOwner;
	tabs: IPanelTab[];
}

/** Whether a word is one of the tabs of a selected shape, which are remembered between visits. */
const isShapeTab = (value: string): value is TTab => TAB_ORDER.some((tab) => tab === value);

/** The tools that make shapes: with one in hand and nothing selected, the look they'll draw with is shown. */
const DRAWING_TOOLS: TToolId[] = [
	"pen",
	"pencil",
	"dot",
	"rect",
	"ellipse",
	"polygon",
	"star",
	"grid",
	"text",
];

/** The properties of whatever is selected: the document and the brush when nothing is. */
export const Inspector = () => {
	const doc = useEditor((s) => s.doc);
	// While playing, the fields stay as they were: redrawing them every frame would cost the animation its smoothness.
	const time = useEditor((s) => (s.isPlaying ? 0 : s.time));
	const selection = useEditor((s) => s.selection);
	const brush = useEditor((s) => s.brush);
	const setBrush = useEditor((s) => s.setBrush);
	const tool = useEditor((s) => s.tool);
	const isInPixels = useEditor((s) => s.isInPixels);
	const blocksShown = useBlocksShown();
	const blockKit = useBlocks();
	const areLightsInHand = usePixelOptions((s) => s.toolId === LIGHTS_ID);
	const pixelLayerId = usePixelOptions((s) => s.layerId);
	const { shape: picture } = usePicture();
	const remembered = useEditor((s) => s.preferences.inspectorTab);
	const setPreferences = useEditor((s) => s.setPreferences);
	const query = useEditor((s) => s.inspectorQuery);
	const setQuery = useEditor((s) => s.setInspectorQuery);
	const isNarrow = useNarrowLayout();
	const enteredGroupId = useEditor((s) => s.enteredGroupId);
	const editing = editedShape({ doc, selection });
	const shapes = editing ? [editing] : selectedShapes({ doc, selection });
	const first = shapes[0];
	// A group selected whole is shown as the group, with its own settings alone. Stepped into, with
	// everything in it selected, it's those shapes that are shown: that's how they're styled together.
	const whole = first && !editing ? wholeGroupOf(doc, shapes) : undefined;
	const group = whole && whole.id !== enteredGroupId ? whole : undefined;
	// Points being edited are in Shape, until another tab is picked.
	const moment = editing ? "editing" : "";
	const [passed, setPassed] = useState("");

	if (passed !== "" && passed !== moment) {
		setPassed("");
	}

	// A different thing to show starts at its top, not where the last one was scrolled to.
	const scroller = useRef<HTMLDivElement>(null);
	const shownKey = `${editing ? "editing" : "shapes"}:${shapes.map((shape) => shape.id).join()}`;
	// Whose settings show follows what's done: what was just selected, else what's drawn with,
	// else the whole of it. Another picked by hand stays until something else is selected or drawn with.
	const isDrawing = DRAWING_TOOLS.includes(tool);
	const layer = picture ? layerInHand(picture.pixels, pixelLayerId) : undefined;
	const scopeKey = isInPixels
		? [
				tool,
				areLightsInHand,
				blocksShown?.looks.map((look) => ("id" in look ? look.id : "new")).join(),
				tool !== "pixels" && pixelLayerId,
			].join("|")
		: `${shownKey}|${isDrawing}`;
	const called: TScope = isInPixels
		? tool === "pixels" && areLightsInHand
			? "whole"
			: blocksShown
				? "selection"
				: tool === "pixels"
					? "brush"
					: pixelLayerId !== null && layer
						? "selection"
						: "whole"
		: first
			? "selection"
			: isDrawing
				? "brush"
				: "whole";
	const [pickedScope, setPickedScope] = useState<{ key: string; scope: TScope } | null>(null);
	const wantedScope = pickedScope?.key === scopeKey ? pickedScope.scope : called;
	// Which of its tabs each was last left on; a shape's is remembered between visits as well.
	const [lastTabs, setLastTabs] = useState<Partial<Record<TScope, string>>>({});
	const isDocumentAsked = useEditor((s) => s.asksDocumentSettings);
	const setDocumentAsked = useEditor((s) => s.setAsksDocumentSettings);
	useEffect(() => {
		if (isDocumentAsked) {
			setPickedScope({ key: scopeKey, scope: "whole" });
			setLastTabs((tabs) => ({ ...tabs, whole: isInPixels ? "pixelSize" : "artboard" }));
			setDocumentAsked(false);
		}
	}, [isDocumentAsked, setDocumentAsked, scopeKey, isInPixels]);

	const content: Record<TTab, ReactNode> = {
		shape: null,
		style: null,
		motion: null,
		effects: null,
	};
	const off: Partial<Record<TTab, string>> = {};
	const marks: Partial<Record<TTab, string>> = {};
	let thing: IOwner | null = null;
	const brushTarget: ILookTarget = {
		look: brush,
		change: (recipe) => {
			const next = structuredClone(useEditor.getState().brush);
			recipe(next);
			setBrush(next);
		},
		clearAnimatable: () => {},
		set: (property, value) => {
			const next = structuredClone(useEditor.getState().brush);
			writePath(next, property, value);
			setBrush(next);
		},
		shapeIds: [],
		swatches: doc.palette,
		idPrefix: "brush",
	};
	const brushSections = (
		<>
			<StrokeSection target={brushTarget} />

			<StampsSection target={brushTarget} />

			<FillSection target={brushTarget} />

			<GlowSection target={brushTarget} />

			<DotsSection target={brushTarget} />
		</>
	);

	if (first) {
		const shapeIds = shapes.map((shape) => shape.id);
		const shown = poseShape(doc, first, time, false);
		const target = lookTargetOf(shown, shapeIds, doc.palette);
		const props = { shown, shapeIds, doc };
		// The name several shapes share, numbers aside: what renaming them starts from.
		const bases = new Set(shapes.map((shape) => shape.name.replace(/ \d+$/, "")));
		const contents = group ? (
			<>
				{group.pattern && <PatternSection group={group} />}

				<ContentsSection group={group} count={shapes.length} />
			</>
		) : null;
		const isOne = shapes.length === 1;
		thing = {
			inside: !group && whole ? whole.name : undefined,
			kind: editing
				? "Editing"
				: group
					? "Group"
					: isOne && first.pixels
						? "Picture"
						: shapes.every((shape) => shape.text)
							? isOne
								? "Text"
								: "Texts"
							: isOne
								? "Shape"
								: "Shapes",
			icon: editing
				? "edit"
				: group
					? "folder"
					: isOne && first.pixels
						? "grid"
						: shapes.every((shape) => shape.text)
							? "text"
							: "shapes",
			name: group || isOne ? (group?.name ?? first.name) : `${shapes.length} selected`,
			renameFrom: !group && !isOne ? (bases.size === 1 ? [...bases][0] : "") : undefined,
			onRename: (name) => {
				if (name.trim() === "") {
					return;
				}

				if (group) {
					renameGroup(group.id, name);
				} else {
					renameShape(first.id, name);
				}
			},
		};
		content.shape = (
			<>
				{editing && (
					<SelectionSection shape={editing} shown={shown} selection={selection} doc={doc} />
				)}

				{first.pixels && shapes.length === 1 && <PixelsSection shape={first} />}

				{first.text && shapes.length === 1 && <TextSection shape={first} shown={shown} />}

				{!editing && textAndLineOf(shapes) && <TextAndLineSection />}

				{!editing && shapes.length === 1 && textsOnLine(doc, first.id).length > 0 && (
					<CarriedTextSection texts={textsOnLine(doc, first.id)} />
				)}

				{group ? (
					<>
						<GroupSection group={group} />

						{contents}
					</>
				) : (
					<>
						<TransformSection {...props} />

						<LinkSection shapes={shapes} />
					</>
				)}
			</>
		);
		content.style = (
			<>
				{group ? (
					<GroupLookSection group={group} />
				) : (
					<>
						<StrokeSection target={target} />

						<StampsSection target={target} />

						<FillSection target={target} after={<PatternInside />} />

						<FacetsSection {...props} />

						<LightSection {...props} />

						<AppearanceSection {...props} />

						<GlowSection target={target} />

						<DotsSection target={target} />
					</>
				)}
			</>
		);

		if (editing) {
			off.motion = "Leave point editing first";
		} else {
			content.motion = (
				<>
					<ReadyMotionsSection />

					<FollowSection />

					<TrailSectionOfSelection />
				</>
			);
		}

		content.effects = (
			<>
				{group ? (
					<EffectsSection
						id="group-effects"
						effects={poseGroup(doc, group, time).effects}
						ownerIds={[group.id]}
						isForGroup
						onChange={(recipe, coalesce) =>
							changeGroup(
								group.id,
								(draft) => recipe(draft.effects),
								coalesce && `group-${coalesce}`,
							)
						}
					/>
				) : (
					<>
						<EffectsSection
							effects={shown.effects}
							ownerIds={shapeIds}
							isUndashed={first.stroke.dashLength === 0}
							onChange={(recipe, coalesce) =>
								// Effects are edited on the first shape and copied to the rest of the selection as they are.
								changeShapes(shapeIds, (draft) => recipe(draft.effects), coalesce)
							}
						/>

						<SymmetrySection {...props} />
					</>
				)}
			</>
		);

		if (!editing && motionsOn({ doc, selection }, "selection").motions.length > 0) {
			marks.motion = "Has a ready-made motion";
		} else if (
			!editing &&
			!off.motion &&
			followOfRiders(ridersOf({ doc, selection, enteredGroupId }))
		) {
			marks.motion = "On a motion path";
		}

		if (
			group ? group.effects.length > 0 : first.effects.length > 0 || first.symmetry.kind !== "none"
		) {
			marks.effects = "Has effects";
		}
	}

	const wanted = moment !== "" && passed !== moment ? "shape" : remembered;
	const open: TTab = off[wanted] ? "shape" : wanted;
	useEffect(() => {
		// Read so the effect runs again for each new thing shown, and for each tab.
		if (scopeKey && wantedScope && open && lastTabs && scroller.current) {
			scroller.current.scrollTop = 0;
		}
	}, [scopeKey, wantedScope, open, lastTabs]);
	const isSearched = query.trim() !== "";

	if (isInPixels) {
		thing = blocksShown
			? {
					kind: blocksShown.arePicked ? "Block" : "Block to place",
					icon: "shapes",
					name: nameOfBlocks(blocksShown.looks, blockKit),
				}
			: layer && picture
				? {
						kind: "Layer",
						icon: "layers",
						name: layer.name || "Layer",
						onRename: (name) => setLayer(picture, layer.id, { name: name.slice(0, 80) }),
					}
				: null;
	}

	const shines = blockKit !== null && blocksShown !== null && canShine(blockKit, blocksShown.looks);
	// The whole of it, what's drawn next, and what's selected: whose a setting is, is which group its tab is in.
	const groups: IScopeTabs[] = [
		{
			id: "whole",
			owner: isInPixels
				? { kind: "Picture", name: picture?.name ?? "New picture", icon: "grid" }
				: { kind: "Document", name: doc.name, icon: "file" },
			tabs: isInPixels
				? pixelPictureTabs()
				: [
						{
							value: "artboard",
							label: "Artboard",
							icon: "artboard",
							about: "The size of the whole drawing",
							content: <ArtboardSection />,
						},
						{
							value: "background",
							label: "Background",
							icon: "image",
							about: "What's behind the whole drawing",
							content: <BackgroundSection doc={doc} />,
						},
						{
							value: "palette",
							label: "Palette",
							icon: "palette",
							about: "The colors kept with the document",
							content: <PaletteSection palette={doc.palette} />,
						},
					],
		},
		{
			id: "brush",
			owner: { kind: "What you draw with", name: "Brush", icon: "brush" },
			tabs: [
				{
					value: "brush",
					label: isInPixels ? "Color" : "New shapes",
					icon: "brush",
					about: isInPixels
						? "What the tools paint with"
						: "How the next shapes you draw will look",
					content: isInPixels ? <PixelBrushPanel /> : brushSections,
				},
			],
		},
	];

	if (thing) {
		const tabs: IPanelTab[] = !isInPixels
			? TAB_ORDER.map((value) => ({
					value,
					// The first is what the thing is: a group's own settings aren't a shape's.
					label: value === "shape" && group ? "Group" : TAB_LABELS[value],
					icon: value === "shape" && thing ? thing.icon : TAB_ICONS[value],
					about: TAB_ABOUT[value],
					disabledReason: off[value],
					mark: marks[value],
					content: content[value],
				}))
			: !blocksShown
				? [
						{
							value: "layer",
							label: "Layer",
							icon: "layers",
							about: "Its opacity and how it blends",
							content: <PixelLayerPanel />,
						},
					]
				: [
						{
							value: "block",
							label: "Block",
							icon: "shapes",
							about: "Its size and turn",
							content: <BlockPanel part="block" />,
						},
						{
							value: "blockLook",
							label: "Look",
							icon: "sliders",
							about: "Its parts and colors",
							content: <BlockPanel part="look" />,
						},
						{
							value: "blockLight",
							label: "Own light",
							icon: "lamp",
							about: "The light it gives off",
							disabledReason: shines ? undefined : "It gives no light",
							content: <BlockPanel part="light" />,
						},
					];
		groups.push({ id: "selection", owner: thing, tabs });
	}

	const shownGroup =
		groups.find(({ id }) => id === wantedScope) ?? groups.find(({ id }) => id === "whole");

	if (!shownGroup) {
		return null;
	}

	const wantedTab =
		shownGroup.id === "selection" && !isInPixels
			? open
			: // The Lights tool's own settings, until another tab is picked.
				isInPixels && tool === "pixels" && areLightsInHand && pickedScope?.key !== scopeKey
				? PIXEL_LIGHT_TAB
				: lastTabs[shownGroup.id];
	const shownTab =
		shownGroup.tabs.find((tab) => tab.value === wantedTab && !tab.disabledReason) ??
		shownGroup.tabs[0];
	const openTab = (value: string) => {
		const to = groups.find(({ tabs }) => tabs.some((tab) => tab.value === value));

		if (!to) {
			return;
		}

		setPickedScope({ key: scopeKey, scope: to.id });
		setQuery("");

		if (isShapeTab(value)) {
			setPreferences({ inspectorTab: value });
			setPassed(moment);
		} else {
			setLastTabs({ ...lastTabs, [to.id]: value });
		}
	};

	return (
		<section
			className={styles.inspector}
			aria-label="Inspector"
			data-part=""
			data-reserves-action=""
		>
			<Unseen as="h2">Inspector</Unseen>

			<RailTabs
				label="Settings"
				isAcross={isNarrow}
				value={shownTab.value}
				groups={groups.map(({ id, owner, tabs }) => ({ id, name: owner.name, tabs }))}
				showsNoneOpen={isSearched}
				onChange={openTab}
			>
				<PanelHeader
					key={shownKey}
					owner={shownGroup.owner}
					tab={shownTab.label}
					query={query}
					onQuery={setQuery}
				/>

				<div ref={scroller} className={styles.body} data-tab={shownTab.value}>
					<PanelFilter query={query}>
						{isSearched
							? // The thing selected comes first: what's looked for is most often its.
								[...groups].reverse().map(({ id, owner, tabs }) =>
									tabs
										.filter((tab) => !tab.disabledReason)
										.map((tab) => (
											<div key={`${id} ${tab.value}`} className={styles.found}>
												<Subheader kind={owner.name} title={tab.label} />

												{tab.content}
											</div>
										)),
								)
							: shownTab.content}
					</PanelFilter>

					<p className={styles.nothingFound}>No matching settings.</p>
				</div>
			</RailTabs>
		</section>
	);
};
