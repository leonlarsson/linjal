import { CatchBoundary } from "@tanstack/react-router";
import {
	type ComponentProps,
	type CSSProperties,
	createContext,
	Fragment,
	type ReactNode,
	useContext,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";
import { flushSync } from "react-dom";

import { FINISH_LOOKS } from "#/doc/finishes/finishLooks";
import { type TFinish } from "#/doc/finishes/finishSchema";
import {
	allPlacedOf,
	FINISH_WORDS,
	finishColorsOf,
	finishListOf,
	finishNameOf,
	finishSettingsOf,
	finishTextOf,
	finishThrowOf,
	LAMP_COLORS,
	LAMP_SETTINGS,
	lampsOf,
	whyNoFinishThrow,
	withLamps,
} from "#/doc/finishes/finishSettings";
import { hasSplitMiddle } from "#/doc/finishes/finishSplit";
import { ASCII_SCENE_NAMES, asciiScenesIn, type TAsciiScene } from "#/doc/patterns/ascii/ascii";
import { ASCII_SCENE_SETTINGS } from "#/doc/patterns/ascii/asciiSettings";
import { speciesNamed, type TSpecies } from "#/doc/patterns/botanical/botanicalLooks";
import {
	PLANT_SETTINGS,
	plantNameOf,
	SPECIES_SETTINGS,
	speciesListOf,
	speciesNameOf,
} from "#/doc/patterns/botanical/botanicalSettings";
import { inksOf } from "#/doc/patterns/botanical/plantInks";
import { CIRCUIT_PART_NAMES } from "#/doc/patterns/circuitBoard/circuitBoard";
import { CIRCUIT_PART_SETTINGS } from "#/doc/patterns/circuitBoard/circuitSettings";
import { CITY_PLACE_NAMES } from "#/doc/patterns/city/cityPlaces";
import {
	CITY_PLACE_SETTINGS,
	CITY_THING_SETTINGS,
	cityListOf,
} from "#/doc/patterns/city/citySettings";
import {
	CITY_LISTS,
	cityThingNameOf,
	type ICityItem,
	type TCityClouds,
	type TCityColorSet,
	type TCityList,
} from "#/doc/patterns/city/cityThings";
import { colorSetPatch, colorSetsFor, colorsFor } from "#/doc/patterns/colors";
import { CORAL_PIECE_NAMES } from "#/doc/patterns/coral/coral";
import { CORAL_PIECE_SETTINGS } from "#/doc/patterns/coral/coralSettings";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { formNameOf, type TEngravingForm } from "#/doc/patterns/engraving/engravingLook";
import {
	ENGRAVING_LIGHT_SETTINGS,
	FOLD_SETTINGS,
	FORM_SETTINGS,
	foldListOf,
	HATCH_SETTINGS,
	hatchListOf,
} from "#/doc/patterns/engraving/engravingSettings";
import { FIGURE_CARD_SETTINGS } from "#/doc/patterns/figures/figureSettings";
import { FIGURE_NAMES, figureCardsToEdit, withFigureCards } from "#/doc/patterns/figures/figures";
import type { TGlassLight } from "#/doc/patterns/glassLights/glassLayout";
import { GLASS_LIGHT_SETTINGS, glassLightsAt } from "#/doc/patterns/glassLights/glassLightSettings";
import { GLASS_SHAPE_NAMES, glassShapeOf } from "#/doc/patterns/glassLights/glassShapes";
import {
	bandNameOf,
	fieldNameOf,
	rosetteNameOf,
	type TBorder,
	type TField,
	type TRibbon,
	type TRosette,
} from "#/doc/patterns/guilloche/guillocheParts";
import {
	BORDER_SETTINGS,
	borderListOf,
	FIELD_SETTINGS,
	fieldListOf,
	RIBBON_SETTINGS,
	ROSETTE_SETTINGS,
	ribbonIdOf,
} from "#/doc/patterns/guilloche/guillocheSettings";
import { HeatSchema } from "#/doc/patterns/heatMap/heatSchema";
import {
	CONNECTION_SETTINGS,
	HOTSPOT_SETTINGS,
	type TConnection,
	type THotspot,
} from "#/doc/patterns/heatMap/heatSettings";
import { shuffled, thrownFrom } from "#/doc/patterns/holds";
import { withKind, withVariant } from "#/doc/patterns/kinds/changeKind";
import {
	MARK_SHAPE_NAMES,
	markShapeOf,
	PATTERN_KINDS,
	patternKindOf,
	variantOf,
	whyLeftOut,
} from "#/doc/patterns/kinds/kinds";
import {
	type IColorSet,
	PATTERN_FAMILIES,
	type TPatternColoring,
	type TPatternKind,
	type TPatternSetting,
} from "#/doc/patterns/kinds/kindTypes";
import { LIGHT_ROW_SETTINGS, lightRowsAt } from "#/doc/patterns/lightBars/lightBarSettings";
import {
	LIGHT_LAYOUT_NAMES,
	LIGHT_SHAPE_NAMES,
	type TLightRow,
} from "#/doc/patterns/lightBars/lightLook";
import {
	drawsOwnLines,
	lineSwitchNameOf,
	linesAreOn,
	linesOf,
	patternLineColor,
	type TPatternLines,
} from "#/doc/patterns/lines";
import { MAP_PIECE_NAMES } from "#/doc/patterns/map/map";
import { MAP_PIECE_SETTINGS } from "#/doc/patterns/map/mapSettings";
import {
	isKeyframable,
	keyStateIn,
	MOST_PRESET_SPEED,
	motionAfterThrow,
	PATTERN_MOTIONS,
	presetsOn,
	startingTune,
	type TPatternMotion,
	withDuration,
	withKeyClicked,
	withMovingSkyKept,
} from "#/doc/patterns/motion";
import {
	COMPANION_SETTINGS,
	companionListOf,
	companionNameOf,
	lineShapeNameOf,
	lineShapeSettingsOf,
	type TLineCompanion,
	type TLineShape,
} from "#/doc/patterns/oneLine/oneLineSettings";
import type { TWarp } from "#/doc/patterns/opArt/opArt";
import { warpNameOf, withPlacesDealt } from "#/doc/patterns/opArt/opArtLook";
import { TUNNEL_SETTINGS, WARP_SETTINGS } from "#/doc/patterns/opArt/opArtSettings";
import type { TPattern } from "#/doc/patterns/patternSchema";
import { thingsIn } from "#/doc/patterns/pixelLand/pixelDealt";
import { ICON_HEIGHT, ICON_WIDTH, iconOfThing } from "#/doc/patterns/pixelLand/pixelIcons";
import { PIXEL_THING_SETTINGS } from "#/doc/patterns/pixelLand/pixelLandSettings";
import { pixelThingNameOf, type TPixelThing } from "#/doc/patterns/pixelLand/pixelThings";
import { READOUT_CARD_SETTINGS } from "#/doc/patterns/readouts/readoutSettings";
import {
	READOUT_NAMES,
	readoutCardsToEdit,
	type TReadoutCard,
} from "#/doc/patterns/readouts/readouts";
import { landformNameOf, type TLandform } from "#/doc/patterns/ridgelines/landforms";
import {
	LINE_WAVE_SETTINGS,
	landformSettingsOf,
	ORB_SETTINGS,
	RIM_SETTINGS,
	rimListOf,
	type TOrb,
} from "#/doc/patterns/ridgelines/ridgelineSettings";
import { motifOf } from "#/doc/patterns/sashiko/motifs";
import {
	dealtAsChosen,
	MOST_MOTIFS,
	MOTIF_OPTIONS,
	MOTIF_SETTINGS,
	newMotif,
	oneColor,
	SASHIKO_MOTIFS_GROUP,
	type TChosenMotif,
} from "#/doc/patterns/sashiko/sashikoSettings";
import type { TScanlinesPicture } from "#/doc/patterns/scanlines/scanlinePictures";
import {
	ghostListOf,
	SCREEN_BAND_SETTINGS,
	SCREEN_FAULT_SETTINGS,
	SCREEN_GHOST_SETTINGS,
	SCREEN_PICTURE_SETTINGS,
	SCREEN_STROKE_SETTINGS,
	strokeListOf,
} from "#/doc/patterns/scanlines/scanlineSettings";
import {
	lightColorOf,
	pictureNameOf,
	picturesIn,
	strokesIn,
	type TScanlinesStroke,
} from "#/doc/patterns/scanlines/scanlinesLook";
import { pickedIn } from "#/doc/patterns/settings/itemLists";
import {
	freeIdIn,
	type IItemList,
	type IPlacedList,
	USUAL_SIZE,
} from "#/doc/patterns/settings/items";
import { type IOwnGroup, type TOwnSetting } from "#/doc/patterns/settings/kinds";
import {
	ownGroupsOf,
	ownPathIn,
	ownSettingsOf,
	ownValueOf,
	patchByHand,
	withOwnScaled,
} from "#/doc/patterns/settings/ownSettings";
import {
	changedUnderAll,
	settingsUnderAll,
	simpleSettingsOf,
	startingSettingsOf,
} from "#/doc/patterns/settings/simple";
import {
	whyLinePositionIsOff,
	whyLineStyleIsOff,
	whyNoAngle,
	whyNoLineWidth,
	whySharesDontApply,
} from "#/doc/patterns/settings/whyGreyed";
import { WHOLE_PATTERN } from "#/doc/patterns/shared/crop";
import { dealtAnew, hasOwnThings } from "#/doc/patterns/shared/dealt";
import { markColorsOf, rampOf, sharesOf } from "#/doc/patterns/shared/parts";
import { isRepeating, whyNoRoundGradient } from "#/doc/patterns/shared/repeats";
import { SIZE_LIMITS, sizeRangeIn } from "#/doc/patterns/sizes";
import { soundNameOf, voicesIn } from "#/doc/patterns/spectrogram/spectrogramLook";
import { VOICE_SETTINGS } from "#/doc/patterns/spectrogram/spectrogramSettings";
import type { TSpectrogramVoice } from "#/doc/patterns/spectrogram/spectrogramSound";
import {
	SPLIT_FIGURE_SETTINGS,
	splitFiguresIn,
} from "#/doc/patterns/splitColor/splitColorSettings";
import type { TSplitFigure } from "#/doc/patterns/splitColor/splitFigures";
import { SPLIT_FIGURE_NAMES } from "#/doc/patterns/splitColor/splitLook";
import { TURING_PLACE_NAMES } from "#/doc/patterns/turing/turing";
import { TURING_PLACE_SETTINGS } from "#/doc/patterns/turing/turingSettings";
import type { TWeaveArea } from "#/doc/patterns/weave/weaveAreas";
import { hasDraft } from "#/doc/patterns/weave/weaveDrafts";
import {
	AREA_SETTINGS,
	MOST_AREAS,
	MOST_STRIPES,
	newArea,
	STRIPE_SETTINGS,
	WEAVE_AREAS_GROUP,
	WEAVE_STRIPES_GROUP,
} from "#/doc/patterns/weave/weaveSettings";
import {
	dealtStripes,
	newStripe,
	type TWeaveStripe,
	withStripeColors,
} from "#/doc/patterns/weave/weaveStripes";
import { announce } from "#/editor/asking/announce";
import {
	readSettingsMode,
	rememberSettingsMode,
	type TPatternSettings,
	type TPatternSettingsMode,
} from "#/editor/commands/patterns";
import type { IPatternExample } from "#/editor/examples/patternExamples";
import { holdNothing, newThrow } from "#/editor/patterns/patternChoices";
import { thrownApart } from "#/editor/patterns/randomize";
import { mixColors } from "#/lib/color";
import { matchesFilter } from "#/lib/matchesFilter";
import { round } from "#/lib/math";
import { drawKindSoon } from "#/render/pictures/drawKindSoon";
import { KeyToggle } from "#/ui/inspector/KeyButton";
import { PaintField } from "#/ui/inspector/PaintField";
import {
	Button,
	ColorField,
	ColorSwatch,
	Field,
	FieldRow,
	FoldAllButton,
	FoldedFieldsContext,
	Hint,
	Icon,
	IconButton,
	Menu,
	MenuItem,
	MenuPopup,
	MenuTrigger,
	OwnedFields,
	PanelFilter,
	PictureTile,
	Popover,
	SearchField,
	Section,
	SectionFolds,
	Segmented,
	SegmentedField,
	SelectField,
	SliderField,
	SwitchField,
	Tabs,
	Tooltip,
	useArrows,
	useFieldFilter,
	useKeepsFocus,
	usePanelFilter,
	VectorField,
} from "#/ui/kit";
import { BottomBar } from "#/ui/shell/BottomBar";
import { type IUndoButtonsProps, UndoButtons } from "#/ui/shell/UndoButtons";

import { PatternExamples } from "../examples/PatternExamples";
import { cropInWords } from "../handles/CropOverlay";

import { ColorShares } from "./ColorShares";
import { CropFields } from "./CropFields";
import { InkField, inkOfPart, partPathOf } from "./GuillocheParts";
import { MotionPresets, motionSummaryOf, presetSetter } from "./MotionPresets";
import { PatternColorSets } from "./PatternColorSets";
import {
	FinishColors,
	FinishLooks,
	FinishSample,
	finishSummaryOf,
	NO_FINISH_ON_TILES,
} from "./PatternFinishes";
import { HeldNote, HoldButtons, heldWords, useHeld } from "./PatternHolds";
import { PatternMoods } from "./PatternMoods";
import { RepeatFields } from "./RepeatFields";
import { type ISeedWord, SeedField, useSeedWord } from "./SeedField";
import { AsciiSceneSample } from "./samples/AsciiSceneSample";
import { CircuitPartSample } from "./samples/CircuitPartSample";
import { CoralPieceSample } from "./samples/CoralPieceSample";
import { FigureCardSample } from "./samples/FigureCardSample";
import { GlassLightSample } from "./samples/GlassLightSample";
import { LightRowSample } from "./samples/LightRowSample";
import { MapPieceSample } from "./samples/MapPieceSample";
import { ReadoutCardSample } from "./samples/ReadoutCardSample";
import { ScreenPictureSample } from "./samples/ScreenPictureSample";
import { SoundSample } from "./samples/SoundSample";
import { SplitFigureSample } from "./samples/SplitFigureSample";
import { TuringPlaceSample } from "./samples/TuringPlaceSample";
import { TrackPicture } from "./TrackPicture";
import { WeaveDraft } from "./WeaveDraft";

import styles from "./PatternSettings.module.css";

/** A kind's picture: its size on the page, and how many times finer it's drawn. */
const PICTURE = { width: 128, height: 80, scale: 2 };

/** A kind of pattern as a small picture, in the colours and coloring chosen. */
const KindPicture = ({ kind, settings }: { kind: TPatternKind; settings: TPatternSettings }) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const { colors, coloring, gradientShape, hasLines, lineColor, lineStyle, angle } = settings;
	useEffect(() => {
		const shown = canvas.current;

		if (!shown) {
			return;
		}

		return drawKindSoon(shown, {
			options: kindPictureOptions(kind, settings),
			scale: PICTURE.scale,
		});
	}, [kind, colors, coloring, gradientShape, hasLines, lineColor, lineStyle, angle]);

	return <canvas ref={canvas} className={styles.picture} />;
};

/** How large a kind's own sizes (its specks, its glow) are in its picture, beside the pattern's. */
const OWN_IN_PICTURE = 0.35;

/** The place of a kind whose picture can't be made with these settings: the page goes on without it. */
const EmptyPicture = () => <span className={styles.picture} />;

/** What a kind's picture is of: the kind as it first is, in the settings' colours. */
const kindPictureOptions = (kind: TPatternKind, settings: TPatternSettings): TPattern => {
	const { hasLines } = settings;
	const { picture, startsWith } = patternKindOf(kind);

	// Each kind as it first is: its own first variant and marks, round the middle.
	return {
		...withOwnScaled(
			{
				...settings,
				kind,
				colors: colorsFor(kind, settings.colors),
				// Its glow as it's set, since light can't shine on paper.
				heat: { ...DEFAULT_PATTERN.heat, glowStrength: settings.heat.glowStrength },
				dither: DEFAULT_PATTERN.dither,
				nuIndustrial: DEFAULT_PATTERN.nuIndustrial,
				truchet: DEFAULT_PATTERN.truchet,
				sashiko: DEFAULT_PATTERN.sashiko,
				ridgelines: DEFAULT_PATTERN.ridgelines,
				city: DEFAULT_PATTERN.city,
				weave: DEFAULT_PATTERN.weave,
				oneLine: DEFAULT_PATTERN.oneLine,
				opArt: DEFAULT_PATTERN.opArt,
				pixelLand: DEFAULT_PATTERN.pixelLand,
				guilloche: DEFAULT_PATTERN.guilloche,
				botanical: DEFAULT_PATTERN.botanical,
				engraving: picture.engraving ?? DEFAULT_PATTERN.engraving,
				spectrogram: picture.spectrogram ?? DEFAULT_PATTERN.spectrogram,
				scanlines: picture.scanlines ?? DEFAULT_PATTERN.scanlines,
				growth: DEFAULT_PATTERN.growth,
				split: DEFAULT_PATTERN.split,
				lightBars: DEFAULT_PATTERN.lightBars,
				glassLights: DEFAULT_PATTERN.glassLights,
				ascii: DEFAULT_PATTERN.ascii,
				coral: DEFAULT_PATTERN.coral,
				map: DEFAULT_PATTERN.map,
				circuitBoard: DEFAULT_PATTERN.circuitBoard,
				turing: DEFAULT_PATTERN.turing,
				figures: {
					...DEFAULT_PATTERN.figures,
					captions: 0,
					word: "none",
					gap: 0,
					density: 0.3,
					weight: 2.2,
				},
				readouts: {
					...DEFAULT_PATTERN.readouts,
					captions: 0,
					gap: 0.06,
					lineWeight: 2.2,
					detail: 0.2,
				},
			},
			OWN_IN_PICTURE,
		),
		size: picture.size,
		stray: 0.5,
		height: 0.5,
		count: picture.count ?? 4,
		variant: "",
		markShape: "mixed",
		center: [0.5, 0.5],
		twist: 0,
		cellGap: picture.cellGap ?? 0,
		shadeStrength: 1,
		// A picture shows the kind itself, whole, not the frame round it, and not as a tile.
		repeats: false,
		crop: WHOLE_PATTERN,
		finishes: [],
		margin: 0,
		marginPaint: null,
		borders: [],
		hasLines: patternKindOf(kind).family === "mesh" && hasLines,
		seed: picture.seed ?? 3,
		// The picture is a quarter of an artboard's size: its lines are kept thin.
		lineWidth: picture.lineWidth ?? Math.min(settings.lineWidth, 1),
		angle: startsWith?.angle ?? settings.angle,
		lineStyle: startsWith?.lineStyle ?? settings.lineStyle,
		box: { minX: 0, minY: 0, maxX: PICTURE.width, maxY: PICTURE.height },
	};
};

const COLORINGS: { value: TPatternColoring; label: string }[] = [
	{ value: "gradient", label: "Gradient" },
	{ value: "palette", label: "Mixed" },
	{ value: "tiled", label: "Tiled" },
	{ value: "facets", label: "Facets" },
];

const GRADIENT_SHAPES: { value: TPatternSettings["gradientShape"]; label: string }[] = [
	{ value: "linear", label: "Linear" },
	{ value: "radial", label: "Radial" },
	{ value: "conic", label: "Conic" },
	{ value: "spiral", label: "Spiral" },
];

/** What the switch that turns a kind's lines on does, by what they are (`linesOf()`). */
const LINE_SWITCH_HINTS: Partial<Record<TPatternLines, string>> = {
	cells: "Draws the lines between the cells.",
	plates: "Draws a line round each plate.",
	outlines: "Draws a line round each shape.",
	leaves: "Draws a line round each leaf, petal and berry.",
	strands: "Draws a line along both edges of each strand.",
	contours: "Draws the contour lines over the bands.",
};

/** What Line color is when none is chosen, by what the lines are. */
const AUTO_LINE_COLOR: Record<TPatternLines, string> = {
	cells: "Auto is a darker shade of the first color.",
	plates: "Auto is the color that reads best on the first.",
	outlines: "Auto is a darker shade of the first color.",
	leaves: "Auto is a darker shade of each leaf's and petal's own color.",
	strands: "Auto is a darker shade of the first color.",
	contours: "Auto is a darker shade of each band.",
	pattern: "Auto takes the colors.",
	none: "",
};

/** An example of the Auto line color to show in its swatch. */
const autoLineColorOf = (settings: TPatternSettings, lines: TPatternLines) => {
	const last = settings.colors.at(-1) ?? settings.colors[0];

	if (lines === "pattern") {
		return last;
	}

	return lines === "contours" ? mixColors(last, "#000000", 0.32) : patternLineColor(settings);
};

const LINE_POSITIONS: { value: TPatternSettings["linePosition"]; label: string }[] = [
	{ value: "center", label: "Center" },
	{ value: "inside", label: "Inside" },
	{ value: "outside", label: "Outside" },
];

const LINE_ENDS: { value: TPatternSettings["lineEnds"]; label: string }[] = [
	{ value: "auto", label: "Auto" },
	{ value: "round", label: "Round" },
	{ value: "square", label: "Square" },
	{ value: "flat", label: "Flat" },
];

const LINE_STYLES: { value: TPatternSettings["lineStyle"]; label: string }[] = [
	{ value: "solid", label: "Solid" },
	{ value: "dashed", label: "Dashed" },
	{ value: "dotted", label: "Dotted" },
];

/** The most colours a pattern is made from, unless its kind takes more. */
const MOST_COLORS = 6;
const MOST_BORDERS = 6;

/** A list with one item taken from its place and put at another. */
const movedIn = <T,>(list: T[], from: number, to: number) => {
	const kept = list.filter((_, index) => index !== from);
	kept.splice(to, 0, list[from]);

	return kept;
};

interface IRowGripProps {
	index: number;
	count: number;
	/** What a row holds, for the grip's name: "color", "border". */
	itemName: string;
	/** The number a row's item goes by, where that isn't its place in the rows. */
	itemNumber?: number;
	/** Puts the item at `index` at another place. */
	onMove: (from: number, to: number) => void;
}

/** Whether a list's rows show their settings, which its rows and their grips change. */
interface IPickFold {
	isFolded: boolean;
	setIsFolded: (isFolded: boolean) => void;
	/** While a row is dragged, the settings are out of the way whether folded or not. */
	setIsDragging: (isDragging: boolean) => void;
}

const PickFoldContext = createContext<IPickFold | null>(null);

/** Changes what's shown while `held` stays where it is on screen, as far as its column can scroll. */
const holdingStill = (held: Element | null, change: () => void) => {
	const before = held?.getBoundingClientRect().top ?? 0;
	flushSync(change);
	let scroller = held?.parentElement;

	while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) {
		scroller = scroller.parentElement;
	}

	if (held && scroller) {
		scroller.scrollTop += held.getBoundingClientRect().top - before;
	}
};

/**
 * The shares after a change to the colours' list, made the same way (moved, removed), or left
 * empty while they're all alike.
 */
const sharesFor = (shares: number[], count: number, change: (list: number[]) => number[]) =>
	shares.length === 0 ? [] : change(Array.from({ length: count }, (_, i) => shares[i] ?? 1));

/**
 * The handle that reorders a row of a list (the colours): dragged to the row the
 * pointer is over, among its siblings marked `data-grip-row`, or moved a row up or down by the arrow
 * keys. The rows go by place, so the item being moved leaves its grip behind: a drag keeps count of
 * where its item has got to, and the keyboard goes along to that row's grip.
 */
const RowGrip = ({ index, count, itemName, itemNumber = index + 1, onMove }: IRowGripProps) => {
	const grip = useRef<HTMLButtonElement>(null);
	const [isHeld, setIsHeld] = useState(false);
	const fold = useContext(PickFoldContext);
	// A drag outlives the render it began in, so it reads the colours as they are now from here.
	const latest = useRef({ count, onMove });
	latest.current = { count, onMove };
	/** Moves the colour at `from` by `steps` rows, and says where it went. */
	const moved = (from: number, steps: number) => {
		const to = Math.min(Math.max(from + steps, 0), latest.current.count - 1);

		if (to !== from) {
			latest.current.onMove(from, to);
		}

		return to;
	};
	const rowsOf = () => {
		const list = grip.current?.closest("[data-grip-row]")?.parentElement;

		return list ? [...list.querySelectorAll<HTMLElement>(":scope > [data-grip-row]")] : [];
	};
	useArrows(grip, {
		name: `Move ${itemName}`,
		onMove: (_, dy) => {
			const to = moved(index, dy);

			if (to !== index) {
				announce(`Moved to ${to + 1} of ${count}`);
				requestAnimationFrame(() =>
					rowsOf()[to]?.querySelector<HTMLElement>("[data-grip]")?.focus(),
				);
			}
		},
	});

	return (
		<IconButton
			ref={grip}
			icon="grip"
			label={`Drag to reorder ${itemName} ${itemNumber}`}
			aria-description="The up and down arrow keys move it."
			data-grip=""
			size="sm"
			disabled={count <= 1}
			data-held={isHeld || undefined}
			onPointerDown={(event) => {
				if (count <= 1) {
					return;
				}

				event.preventDefault();
				let at = index;
				const hold = (isHolding: boolean) =>
					holdingStill(grip.current, () => {
						setIsHeld(isHolding);
						fold?.setIsDragging(isHolding);
					});
				const topOf = () => grip.current?.getBoundingClientRect().top ?? 0;
				const before = topOf();
				hold(true);
				// A column that can't scroll far enough leaves the row somewhere else than the pointer.
				const shift = topOf() - before;
				// The colour goes to the row the pointer is over, as the rows are now.
				const follow = (move: PointerEvent) => {
					const rows = rowsOf();
					const y = move.clientY + shift;
					let over = rows.findIndex((row) => y < row.getBoundingClientRect().bottom);

					if (over === -1) {
						over = rows.length - 1;
					}

					if (over !== at) {
						at = moved(at, over - at);
					}
				};
				const stop = () => {
					window.removeEventListener("pointermove", follow);
					window.removeEventListener("pointerup", stop);
					window.removeEventListener("pointercancel", stop);
					hold(false);
				};
				window.addEventListener("pointermove", follow);
				window.addEventListener("pointerup", stop);
				window.addEventListener("pointercancel", stop);
			}}
		/>
	);
};

const familyNameOf = (family: string) =>
	PATTERN_FAMILIES.find((one) => one.id === family)?.name ?? "";

/** What a search finds the kinds by: the word, and every kind's name and family. */
const KIND_WORDS = [
	"Kind",
	...PATTERN_FAMILIES.map((one) => one.name),
	...PATTERN_KINDS.map((one) => one.name),
].join(" ");

/** What a search finds the looks by. */
const LOOK_WORDS = ["Looks None", ...FINISH_LOOKS.map((one) => one.name)].join(" ");

const LAMP_NAMES = { pool: "Pool", sheen: "Band", window: "Window" };

/** What a search finds the presets by. */
const PRESET_WORDS = ["Motion presets Still", ...PATTERN_MOTIONS.map((one) => one.name)].join(" ");

/** The picture's size where nobody says: a common screen's. */
const PICTURE_SIZE = { width: 1920, height: 1080 };

interface ISearchableProps {
	/** What a search finds it by: its name and the names of what's in it. */
	words: string;
	children: ReactNode;
}

/** A block of the settings that isn't a field (the kinds, the presets), which a search finds by `words`. */
const Searchable = ({ words, children }: ISearchableProps) => (
	<div className={styles.searchable} {...useFieldFilter(words)}>
		{children}
	</div>
);

interface IGroupProps {
	title: string;
	/** Under All: a section that folds, remembered in this browser. Under Simple: its fields alone. */
	isFolding: boolean;
	/** Where its fold is remembered, when not by its title alone; `patterns.<id>`. */
	foldId?: string;
	/** Open until it's first folded. */
	isOpenAtFirst?: boolean;
	/** The switch of what the whole group is about, in its header (the kit `Section`'s). */
	toggle?: ComponentProps<typeof Section>["toggle"];
	/** What's inside, said after the title while it's folded. */
	summary?: ReactNode;
	/** Other words the search finds it by, whole (the kit `Section`'s). */
	keywords?: string;
	children: ReactNode;
}

/** How many of something are in the picture, as a folded section says it. */
const countInWords = (count: number) => (count === 0 ? "None" : `${count} in the picture`);

/** What a folded Frame says: its margin and how many borders. */
const frameInWords = ({ margin, borders }: TPatternSettings) =>
	[
		...(margin > 0 ? [`${round(margin, 1)} px`] : []),
		...(borders.length > 0
			? [borders.length === 1 ? "1 border" : `${borders.length} borders`]
			: []),
	].join(", ") || "None";

/** What folded lines say: how they're drawn and how wide. */
const linesInWords = ({ lineStyle, lineWidth }: TPatternSettings) =>
	`${LINE_STYLES.find(({ value }) => value === lineStyle)?.label}, ${round(lineWidth, 1)} px`;

/** The colors in use, side by side: what a folded Colors shows. */
const ColorStrip = ({ colors }: { colors: string[] }) => (
	<span className={styles.colorStrip}>
		{colors.map((color, index) => (
			// biome-ignore lint/suspicious/noArrayIndexKey: a color is known by its place alone.
			<span key={index} style={{ background: color }} />
		))}
	</span>
);

/** A group of the settings: a section that folds under All, just its fields under Simple. */
const Group = ({
	title,
	isFolding,
	foldId = title.toLowerCase(),
	isOpenAtFirst = false,
	toggle,
	summary,
	keywords,
	children,
}: IGroupProps) =>
	isFolding ? (
		<div className={styles.section}>
			<Section
				title={title}
				id={`patterns.${foldId}`}
				defaultOpen={isOpenAtFirst}
				toggle={toggle}
				summary={summary}
				keywords={keywords}
			>
				{children}
			</Section>
		</div>
	) : (
		<>{children}</>
	);

/**
 * A field with more choices than this, or more letters in them, has them in a list, since they'd be
 * cut short side by side.
 */
const MOST_SEGMENTS = 5;
const MOST_SEGMENT_LETTERS = 25;

interface IChoiceFieldProps {
	label: string;
	hint: string;
	value: string;
	options: { value: string; label: string }[];
	disabled?: boolean;
	onChange: (value: string) => void;
}

/** A choice of a few: side by side while they fit, else a list. */
const ChoiceField = (props: IChoiceFieldProps) =>
	props.options.length > MOST_SEGMENTS ||
	(props.options.length === MOST_SEGMENTS &&
		props.options.reduce((sum, one) => sum + one.label.length, 0) > MOST_SEGMENT_LETTERS) ? (
		<SelectField {...props} />
	) : (
		<SegmentedField {...props} />
	);

interface IOwnFieldProps {
	setting: Omit<TOwnSetting<never>, "whyOff">;
	value: unknown;
	/** Why it changes nothing just now, or null when it does. */
	off: string | null;
	/** The choices there are just now, where that isn't all of them. */
	options?: { value: string; label: string }[];
	action?: ReactNode;
	/** What fills the track of one that's a slider. */
	track?: ReactNode;
	onChange: (value: unknown) => void;
}

/** The field of a setting only one kind goes by, made from its entry in the list of them. */
const OwnField = ({
	setting: one,
	value,
	off,
	options,
	action,
	track,
	onChange,
}: IOwnFieldProps) => {
	const setting = one as TOwnSetting<never>;
	const common = {
		label: setting.label ?? setting.name,
		hint: off ?? setting.hint,
		disabled: !!off,
	};

	if (setting.type === "switch") {
		return <SwitchField {...common} checked={value as boolean} onChange={onChange} />;
	}

	if (setting.type === "color") {
		return (
			<ColorField
				{...common}
				value={(value as string | null) ?? setting.autoColor}
				isAuto={value === null}
				onAuto={() => onChange(null)}
				onChange={onChange}
			/>
		);
	}

	if (setting.type === "choice") {
		return (
			<ChoiceField
				{...common}
				value={value as string}
				options={options ?? setting.options}
				onChange={onChange}
			/>
		);
	}

	const { min, max, step, suffix, comesRound, by = 1 } = setting;
	// Without the odd digits a share times a hundred leaves.
	const whole = Math.round((value as number) * by * 100) / 100;
	const shown = comesRound ? Math.round((whole % comesRound) * 100) / 100 : whole;

	return (
		<SliderField
			{...common}
			action={action}
			value={shown}
			min={min}
			max={max}
			step={step}
			suffix={suffix}
			track={track}
			onChange={(next) => onChange(Math.round((next / by) * 1e6) / 1e6)}
		/>
	);
};

interface IPickRowProps {
	name: string;
	/** A small drawing of it. */
	sample: ReactNode;
	text: string;
	isPicked: boolean;
	/** Tall enough for a sample that's a picture. */
	isTall?: boolean;
	/** The handle that reorders it, where the order means something, or a button of its own. */
	grip?: ReactNode;
	onPick: () => void;
	/** Its settings are shown elsewhere, so there's nothing to unfold under it. */
	opensElsewhere?: boolean;
	/** The pointer is on it, or its button has the keyboard; or no more. */
	onPoint?: (isPointed: boolean) => void;
	/** Whether it's in the picture, for what can be left out for a while without losing its settings. */
	isShown?: boolean;
	onShow?: (isShown: boolean) => void;
	/** Not there for the last of a list that needs one. */
	onRemove?: () => void;
}

/**
 * One of several (a border, a placed hotspot) in a list: a click shows its settings under it, and
 * another folds them away.
 */
export const PickRow = ({
	name,
	sample,
	text,
	isPicked,
	isTall,
	grip,
	onPick,
	opensElsewhere = false,
	onPoint,
	isShown = true,
	onShow,
	onRemove,
}: IPickRowProps) => {
	const fold = useContext(PickFoldContext);
	const setIsFolded = fold?.setIsFolded;
	// One picked elsewhere (on the picture, or just added) opens too.
	useEffect(() => {
		if (isPicked) {
			setIsFolded?.(false);
		}
	}, [isPicked, setIsFolded]);

	return (
		<div
			className={styles.pickRow}
			data-pick-row=""
			data-picked={isPicked || undefined}
			data-tall={isTall || undefined}
			data-off={!isShown || undefined}
			onPointerEnter={() => onPoint?.(true)}
			onPointerLeave={() => onPoint?.(false)}
		>
			<button
				type="button"
				className={styles.pickButton}
				aria-pressed={isPicked}
				aria-expanded={opensElsewhere ? undefined : isPicked && !fold?.isFolded}
				aria-label={name}
				onClick={() => (isPicked && !opensElsewhere ? setIsFolded?.(!fold?.isFolded) : onPick())}
			>
				<span className={styles.pickChevron} data-empty={opensElsewhere || undefined}>
					<Icon name="chevronRight" size={12} />
				</span>

				{sample}

				<span className={styles.pickText}>{text}</span>
			</button>

			{grip}

			{onShow && (
				<IconButton
					icon={isShown ? "eye" : "eyeOff"}
					label={`${isShown ? "Turn off" : "Turn on"} ${name.toLowerCase()}`}
					size="sm"
					onClick={() => onShow(!isShown)}
				/>
			)}

			{onRemove && (
				<IconButton
					icon="trash"
					label={`Remove ${name.toLowerCase()}`}
					size="sm"
					onClick={onRemove}
				/>
			)}
		</div>
	);
};

interface IPickListProps {
	/** What the list is of, where its section holds more than the list. */
	label?: string;
	hint?: string;
	/** Other words a search finds it by: its items' settings, while it has no items to find. */
	keywords?: string;
	/** The button that adds one: at the right of the label, or a row above a list without one. */
	add: ReactNode;
	/** The panel stays where it's scrolled to while another is picked elsewhere, on the picture. */
	holdsStill?: boolean;
	/** A row each, with the settings of the one picked under it: `OwnedFields` owned by a `PickRow`. */
	children: ReactNode;
}

/** Several of a thing as a list as wide as the column: its name and Add, then a row each. */
export const PickList = ({
	label = "",
	hint,
	keywords = "",
	add,
	holdsStill,
	children,
}: IPickListProps) => {
	const query = usePanelFilter();
	const isFound = query !== "" && matchesFilter(`${label} ${keywords}`, query);
	const [isFolded, setIsFolded] = useState(false);
	const [isDragging, setIsDragging] = useState(false);
	const section = useRef<HTMLDivElement>(null);
	useKeepsFocus(section, "[data-pick-row]", { fallback: "button" });

	return (
		<div
			ref={section}
			className={styles.pickSection}
			data-filtering={query !== "" || undefined}
			data-holds-still={holdsStill || undefined}
		>
			{/* Found by its name, it's shown whole; by one of its fields, with that field. */}
			<PanelFilter query={isFound ? "" : query}>
				<div data-filter-match={isFound || undefined}>
					<PanelFilter query="">
						{label === "" ? (
							<FieldRow>{add}</FieldRow>
						) : (
							<Field label={label} hint={hint}>
								<div className={styles.pickAdd}>{add}</div>
							</Field>
						)}
					</PanelFilter>
				</div>

				<PickFoldContext.Provider value={{ isFolded, setIsFolded, setIsDragging }}>
					<FoldedFieldsContext.Provider value={isFolded || isDragging}>
						{children}
					</FoldedFieldsContext.Provider>
				</PickFoldContext.Provider>
			</PanelFilter>
		</div>
	);
};

/** The most lines there can be between hotspots, as many as a heat map has. */
const MOST_CONNECTIONS = 48;

/**
 * A new line between two hotspots: like the last one, from where that ended to the next hotspot
 * it isn't joined to yet, so adding them one after another strings the hotspots together.
 */
const newConnection = (points: THotspot[], connections: TConnection[]): TConnection => {
	const isJoined = (a: string, b: string) =>
		connections.some(({ pointIds }) =>
			pointIds.some(
				(id, i) => i > 0 && [id, pointIds[i - 1]].sort().join() === [a, b].sort().join(),
			),
		);
	const last = connections.at(-1);
	const from = Math.max(
		points.findIndex((point) => point.id === last?.pointIds.at(-1)),
		0,
	);
	const inTurn = (start: number) => points.map((_, i) => points[(start + i) % points.length].id);
	const pair = inTurn(from)
		.flatMap((a, i) => inTurn(from + i + 1).map((b) => [a, b]))
		.find(([a, b]) => a !== b && !isJoined(a, b)) ?? [points[0].id, points[1].id];
	const { connections: made } = HeatSchema.parse({
		connections: [{ ...last, id: freeIdIn(connections, "c"), pointIds: pair }],
	});

	return made[0];
};

/** What a choice offers here, the one in use among it even where it would be left out; all of it by itself. */
const optionsFor = <T,>(one: TOwnSetting<T>, owner: T, current: unknown) =>
	one.type === "choice" && one.isOptionLeftOut
		? one.options.filter(({ value }) => value === current || !one.isOptionLeftOut?.(owner, value))
		: undefined;

interface IItemFieldsProps<T extends { id: string }> {
	/** What's called Hotspot 2 in its fields' tooltips. */
	name: string;
	/** Where its list is in the settings: `heat.points`. */
	path: string;
	item: T;
	settings: TOwnSetting<T>[];
	/** Why one of them changes nothing because of the rest of the pattern, by its path. */
	whyOff?: (path: string) => string | null;
	/** The pattern it's in, which its settings' own reasons may go by. */
	whole?: TPatternSettings;
	keyOf: (path: string, name: string) => ReactNode;
	onChange: (item: T) => void;
}

/** The fields of the one picked in a list, from the list of its settings. */
const ItemFields = <T extends { id: string }>({
	name,
	path,
	item,
	settings: all,
	whyOff,
	whole,
	keyOf,
	onChange,
}: IItemFieldsProps<T>) => {
	const settings = all.filter((one) => !one.isLeftOut?.(item));
	const fieldOf = (one: TOwnSetting<T>) => {
		// A setting in a group of its own: `finish.gloss`; or of all in a list of its own, worked as
		// one: `leaves.*.width`.
		const [first, second, third] = one.path.split(".");
		const held = item[first as keyof T];

		if (second === "*" && third) {
			const all = held as { id: string }[];
			const [own] = all;

			return own ? (
				<OwnField
					key={one.path}
					setting={one}
					value={own[third as "id"]}
					off={one.whyOff?.(item, whole) ?? whyOff?.(one.path) ?? null}
					// A keyframe is of one setting, so there's none for several at once.
					action={
						all.length === 1 &&
						keyOf(
							`${path}.${item.id}.${first}.${own.id}.${third}`,
							`${name} ${one.name.toLowerCase()}`,
						)
					}
					onChange={(value) =>
						onChange({ ...item, [first]: all.map((each) => ({ ...each, [third]: value })) })
					}
				/>
			) : null;
		}

		const value = second ? (held as Record<string, unknown>)[second] : held;

		return (
			<OwnField
				key={one.path}
				setting={one}
				value={value}
				options={optionsFor(one, item, value)}
				off={one.whyOff?.(item, whole) ?? whyOff?.(one.path) ?? null}
				action={keyOf(`${path}.${item.id}.${one.path}`, `${name} ${one.name.toLowerCase()}`)}
				onChange={(next) =>
					onChange({ ...item, [first]: second ? { ...held, [second]: next } : next })
				}
			/>
		);
	};

	return settings
		.filter((one) => !one.ownerPath)
		.map((one) => {
			const owned = settings.filter(({ ownerPath }) => ownerPath === one.path);

			return owned.length === 0 ? (
				fieldOf(one)
			) : (
				<OwnedFields key={one.path} name={one.name} owner={fieldOf(one)}>
					{owned.map(fieldOf)}
				</OwnedFields>
			);
		});
};

/** An item of a list with another in its place. */
const withItem = <T extends { id: string }>(items: T[], item: T) =>
	items.map((one) => (one.id === item.id ? item : one));

interface IHeatListProps {
	heat: TPatternSettings["heat"];
	keyOf: (path: string, name: string) => ReactNode;
	onChange: (heat: TPatternSettings["heat"]) => void;
}

/** What each way of drawing an orb is called, as its Style field says it. */
const ORB_STYLE_NAMES = Object.fromEntries(
	ORB_SETTINGS.flatMap((one) =>
		one.type === "choice" ? one.options.map(({ value, label }) => [value, label]) : [],
	),
);

const inPercent = (share: number) => Math.round(share * 100);

/** The same for one of the lists. */
interface IListPlaces {
	isOn: boolean;
	onToggle: (isOn: boolean) => void;
	pickedId: string | null;
	onPick: (id: string) => void;
}

const placesOfList = (
	places: IPicturePlaces | undefined,
	id: IPlacedList["id"],
): IListPlaces | undefined =>
	places && {
		isOn: places.placingIn === id,
		onToggle: (isOn) => places.onPlacingIn(isOn ? id : null),
		pickedId: places.pickedIds[id] ?? null,
		onPick: (picked) => places.onPick(id, picked),
	};

interface IPlacingButtonsProps {
	/** One with a place for each has the button that puts them on the picture. */
	list: IItemList | IPlacedList;
	/** What adding one does, as the button's tooltip. */
	hint: string;
	/** Placing them on the picture itself, where there's a picture to place them on. */
	places?: IListPlaces;
	onAdd: (what?: string) => void;
}

/** The buttons of a list of things placed on the picture: one more, and placing them there by hand. */
const PlacingButtons = ({ list, hint, places, onAdd }: IPlacingButtonsProps) => {
	const isFull = (list.count ?? list.items.length) >= list.most;
	const name = list.name.toLowerCase();
	const { adds = [{ value: "", label: name, hint: undefined }] } = list;
	const fullReason = `${list.most} ${list.names.toLowerCase()} at most`;
	const isInMenu = adds.length > 2 || (adds.length > 1 && !!list.addsFromMenu);

	return (
		<>
			{isInMenu && !isFull ? (
				// More of them than fit side by side: one button, and the choice in its menu.
				<Menu>
					<MenuTrigger
						button={{ icon: "plus", size: "sm" }}
						tooltip={hint}
					>{`Add ${name}`}</MenuTrigger>

					<MenuPopup>
						{adds.map((one) => (
							<MenuItem
								key={one.value}
								label={one.label}
								description={one.hint}
								onClick={() => onAdd(one.value)}
							/>
						))}
					</MenuPopup>
				</Menu>
			) : isInMenu ? (
				<Button size="sm" icon="plus" disabled disabledReason={fullReason}>
					{`Add ${name}`}
				</Button>
			) : (
				<div className={styles.adds}>
					{adds.map(({ value, label }) => {
						const addButton = (
							<Button
								key={value}
								size="sm"
								icon="plus"
								disabled={isFull}
								disabledReason={fullReason}
								aria-label={`Add ${label.toLowerCase()}`}
								onClick={() => onAdd(value || undefined)}
							>
								{list.adds ? label : `Add ${label}`}
							</Button>
						);

						return isFull ? (
							addButton
						) : (
							<Tooltip key={value} label={hint}>
								{addButton}
							</Tooltip>
						);
					})}
				</div>
			)}

			{"withMoved" in list && (
				<Button
					size="sm"
					icon={places?.isOn ? "check" : "target"}
					disabled={!places}
					disabledReason="Works on the patterns page, for one pattern"
					aria-label={`${places?.isOn ? "Done placing" : "Place on picture"}, ${list.names.toLowerCase()}`}
					onClick={() => places?.onToggle(!places.isOn)}
				>
					{places?.isOn ? "Done placing" : "Place on picture"}
				</Button>
			)}
		</>
	);
};

/** Which one of such a list is picked: the picture's too, where they're placed on it. */
const usePickedPlace = (places?: IListPlaces) => {
	const [ownPickedId, setOwnPickedId] = useState<string | null>(null);

	return places
		? { pickedId: places.pickedId, setPickedId: places.onPick }
		: { pickedId: ownPickedId, setPickedId: setOwnPickedId };
};

interface IPlacedListProps {
	settings: TPatternSettings;
	/** The size of the picture they're in, for those the seed lays out by it. */
	picture?: { width: number; height: number };
	list: IPlacedList;
	places?: IListPlaces;
	keyOf: (path: string, name: string) => ReactNode;
	onChange: (patch: Partial<TPatternSettings>) => void;
}

/** The hotspots put where they're wanted, as a list, and the settings of the one picked. */
const Hotspots = ({ settings, list, places, keyOf, onChange }: IPlacedListProps) => {
	const { heat, count } = settings;
	const { points } = heat;
	const { pickedId, setPickedId } = usePickedPlace(places);
	const picked = pickedIn(points, pickedId);
	const thrown = Math.max(Math.round(count) - points.length, 0);

	return (
		<PickList
			keywords={points.length === 0 ? "across down pull" : ""}
			holdsStill={places?.isOn}
			add={
				<PlacingButtons
					list={list}
					hint={`Puts a hotspot exactly where you want it. It counts among Hotspots above: ${thrown} of those ${thrown === 1 ? "is" : "are"} placed at random now.`}
					places={places}
					onAdd={() => {
						const { patch, id } = list.withAdded();
						onChange(patch);
						setPickedId(id);
					}}
				/>
			}
		>
			{points.map((point, place) => (
				<OwnedFields
					key={point.id}
					name={`Hotspot ${place + 1}`}
					owner={
						<PickRow
							name={`Hotspot ${place + 1}`}
							sample={
								<span className={styles.hotspotChip}>
									<span
										className={styles.hotspotDot}
										style={{
											left: `${10 + point.x * 80}%`,
											top: `${15 + point.y * 70}%`,
										}}
									/>
								</span>
							}
							text={`${place + 1}: ${inPercent(point.x)}%, ${inPercent(point.y)}% · pull ${inPercent(point.pull)}%`}
							isPicked={point === picked}
							onPick={() => setPickedId(point.id)}
							onRemove={() => onChange(list.without(point.id))}
						/>
					}
				>
					{point === picked && (
						<ItemFields
							name={`hotspot ${points.indexOf(picked) + 1}`}
							path="heat.points"
							item={picked}
							settings={HOTSPOT_SETTINGS}
							keyOf={keyOf}
							onChange={(point) => onChange({ heat: { ...heat, points: withItem(points, point) } })}
						/>
					)}
				</OwnedFields>
			))}
		</PickList>
	);
};

/** How an orb looks, small: its style and color, on the pattern's ground. */
const OrbSample = ({ orb, colors }: { orb: TOrb; colors: string[] }) => {
	const id = useId();
	const color = rampOf(markColorsOf(colors), orb.tone);
	const radius = 3 + Math.min(orb.size, 0.8) * 5;
	const isFilled = orb.style === "full" || orb.style === "fading";
	const turn = `rotate(${orb.angle} 14 8)`;

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
				<defs>
					<linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
						<stop offset="0.1" stopColor={color} />

						<stop offset="1" stopColor={color} stopOpacity="0" />
					</linearGradient>

					<clipPath id={`${id}-round`}>
						<circle cx="14" cy="8" r={radius} />
					</clipPath>
				</defs>

				{orb.style === "lines" ? (
					<path
						d="M0 2h28M0 4h28M0 6h28M0 8h28M0 10h28M0 12h28M0 14h28"
						clipPath={`url(#${id}-round)`}
						stroke={color}
						transform={turn}
					/>
				) : (
					<circle
						cx="14"
						cy="8"
						r={radius}
						transform={turn}
						fill={orb.style === "fading" ? `url(#${id}-fade)` : isFilled ? color : "none"}
						stroke={isFilled ? "none" : color}
					/>
				)}
			</svg>
		</span>
	);
};

interface IOrbsProps extends IPlacedListProps {
	/** No orb's settings show until one is picked, which keeps the list short. */
	isFolded?: boolean;
}

/** The suns, moons and planets behind a land, the nearest first, and the settings of the one picked. */
const Orbs = ({ settings, list, places, isFolded, keyOf, onChange }: IOrbsProps) => {
	const { colors, ridgelines } = settings;
	const { orbs } = ridgelines;
	const { pickedId, setPickedId } = usePickedPlace(places);
	const last = pickedIn(orbs, pickedId);
	const picked = isFolded && !places?.isOn && last?.id !== pickedId ? undefined : last;
	const change = (next: TOrb[]) => onChange({ ridgelines: { ...ridgelines, orbs: next } });
	const nearestFirst = orbs.map((orb, place) => ({
		orb,
		name: `${list.name} ${place + 1}`,
		place,
	}));
	nearestFirst.reverse();
	/** Which end of the list it is, said on both, since its order is what's in front of what. */
	const endOf = (place: number) =>
		orbs.length < 2 || (place > 0 && place < orbs.length - 1)
			? ""
			: ` · ${place === 0 ? "farthest" : "nearest"}`;
	const whyOff = (path: string) =>
		path === "tone"
			? oneColor(settings)
			: path === "separation" && picked === orbs[0]
				? orbs.length > 1
					? "It's the farthest, so there's nothing behind it. Drag it up the list to bring it nearer."
					: "There's nothing behind it to stand out from."
				: null;

	return (
		<PickList
			keywords={orbs.length === 0 ? ORB_SETTINGS.map((one) => one.name).join(" ") : ""}
			holdsStill={places?.isOn}
			add={
				<PlacingButtons
					list={list}
					hint="Puts one more in the sky, where there's room for it: a sun, a moon or a planet. Each stands in front of those under it in the list."
					places={places}
					onAdd={() => {
						const { patch, id } = list.withAdded();
						onChange(patch);
						setPickedId(id);
					}}
				/>
			}
		>
			{nearestFirst.map(({ orb, name, place }, index) => (
				<div key={orb.id} data-grip-row>
					<OwnedFields
						name={name}
						owner={
							<PickRow
								name={name}
								sample={<OrbSample orb={orb} colors={colors} />}
								text={`${place + 1}: ${ORB_STYLE_NAMES[orb.style]} · ${inPercent(orb.size)}% wide${endOf(place)}`}
								isPicked={orb === picked}
								grip={
									orbs.length > 1 && (
										<RowGrip
											index={index}
											count={orbs.length}
											itemName={list.name.toLowerCase()}
											itemNumber={place + 1}
											onMove={(from, to) =>
												change(movedIn(orbs, orbs.length - 1 - from, orbs.length - 1 - to))
											}
										/>
									)
								}
								onPick={() => setPickedId(orb.id)}
								onRemove={() => onChange(list.without(orb.id))}
							/>
						}
					>
						{orb === picked && (
							<ItemFields
								name={name.toLowerCase()}
								path="ridgelines.orbs"
								item={picked}
								settings={ORB_SETTINGS.filter((one) => !isFolded || !one.isUnderAll)}
								whyOff={whyOff}
								keyOf={keyOf}
								onChange={(next) => change(withItem(orbs, { ...next, isPlaced: true }))}
							/>
						)}
					</OwnedFields>
				</div>
			))}
		</PickList>
	);
};

/** How a peak or valley looks from the side, small: its height and width, on the pattern's ground. */
const LandformSample = ({ form, colors }: { form: TLandform; colors: string[] }) => {
	const color = rampOf(markColorsOf(colors), 1);
	const half = 4 + Math.min(form.width, 1) * 9;
	const level = form.height < 0 ? 4 : 13;
	const tip = level - Math.sign(form.height) * (2 + Math.abs(form.height) * 9);
	const isCrater = form.shape === "crater" && form.height >= 0;
	const [left, right] = [14 - half, 14 + half];
	const path = isCrater
		? `M0 ${level}H${left}L${14 - half * 0.45} ${tip}Q14 ${level + 2} ${14 + half * 0.45} ${tip}L${right} ${level}H28`
		: `M0 ${level}H${left}C${14 - half * 0.4} ${level} ${14 - half * 0.3} ${tip} 14 ${tip}S${14 + half * 0.4} ${level} ${right} ${level}H28`;

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
				<path d={path} fill="none" stroke={color} strokeLinejoin="round" />
			</svg>
		</span>
	);
};

/** One of a list left out of the picture for now, or back in it: then nothing is said of it. */
const shownOrNot = <T extends { isHidden?: boolean }>(item: T, isShown: boolean): T => {
	const { isHidden: _, ...rest } = item;

	return isShown ? (rest as T) : { ...item, isHidden: true };
};

interface IPlacedRowsProps<T extends { id: string; isPlaced?: boolean; isHidden?: boolean }>
	extends Pick<IOrbsProps, "places" | "isFolded" | "keyOf" | "onChange"> {
	list: IItemList;
	items: T[];
	/** Where they are in the settings: `ridgelines.landforms`. */
	path: string;
	itemSettings: TOwnSetting<T>[];
	/** What adding one does, as the button's tooltip. */
	hint: string;
	nameOf: (item: T) => string;
	/** What's said of one after its name. */
	textOf: (item: T) => string;
	sampleOf: (item: T) => ReactNode;
	/** What one's color is on Auto, where that goes by which one it is. */
	autoColorOf?: (item: T) => string;
	/** The pattern they're in, for settings of theirs that may do nothing because of the rest of it. */
	whole?: TPatternSettings;
	/** Which one is picked, where the picture has several handles to each. */
	idOf?: (pickedId: string) => string;
	/** Fields of the one picked besides its settings, under them. */
	moreOf?: (item: T, name: string, onChange: (item: T) => void) => ReactNode;
	/** What the list is of, where that isn't plain from what's above it. */
	label?: string;
	/** Whether each can be turned off for a while. */
	canHide?: boolean;
	onItemsChange: (items: T[]) => void;
}

/** Things placed on the picture whose order means nothing, as a list, and the settings of the one picked. */
const PlacedRows = <T extends { id: string; isPlaced?: boolean; isHidden?: boolean }>({
	items,
	path,
	itemSettings,
	list,
	hint,
	places,
	isFolded,
	nameOf,
	textOf,
	sampleOf,
	autoColorOf,
	whole,
	idOf = (id) => id,
	moreOf,
	canHide = false,
	label,
	keyOf,
	onChange,
	onItemsChange,
}: IPlacedRowsProps<T>) => {
	const { pickedId: pickedHandle, setPickedId } = usePickedPlace(places);
	const pickedId = pickedHandle && idOf(pickedHandle);
	const changeItem = (next: T) =>
		onItemsChange(withItem(items, "isPlaced" in next ? { ...next, isPlaced: true } : next));
	const last = pickedIn(items, pickedId);
	const picked = isFolded && !places?.isOn && last?.id !== pickedId ? undefined : last;

	return (
		<PickList
			label={label}
			keywords={items.length === 0 ? itemSettings.map((one) => one.name).join(" ") : ""}
			holdsStill={places?.isOn}
			add={
				<PlacingButtons
					list={list}
					hint={hint}
					places={places}
					onAdd={(what) => {
						const { patch, id } = list.withAdded(undefined, what);
						onChange(patch);
						setPickedId(id);
					}}
				/>
			}
		>
			{items.map((item, place) => {
				const name = `${nameOf(item)} ${place + 1}`;

				return (
					<OwnedFields
						key={item.id}
						name={name}
						owner={
							<PickRow
								name={name}
								sample={sampleOf(item)}
								text={`${place + 1}: ${[nameOf(item), textOf(item)].filter(Boolean).join(" · ")}`}
								isPicked={item === picked}
								onPick={() => setPickedId(item.id)}
								isShown={!item.isHidden}
								onShow={canHide ? (isShown) => changeItem(shownOrNot(item, isShown)) : undefined}
								onRemove={
									items.length > (list.least ?? 0)
										? () => onChange(list.without(item.id))
										: undefined
								}
							/>
						}
					>
						{item === picked && (
							<ItemFields
								name={name.toLowerCase()}
								path={path}
								item={picked}
								settings={itemSettings
									.filter((one) => !isFolded || !one.isUnderAll)
									.map((one) =>
										one.type === "color" && autoColorOf
											? { ...one, autoColor: autoColorOf(picked) }
											: one,
									)}
								whole={whole}
								keyOf={keyOf}
								onChange={changeItem}
							/>
						)}

						{item === picked && moreOf?.(picked, name.toLowerCase(), changeItem)}
					</OwnedFields>
				);
			})}
		</PickList>
	);
};

/** The peaks and valleys on a land, as a list, and the settings of the one picked. */
const Landforms = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, ridgelines } = settings;

	return (
		<PlacedRows
			{...rest}
			items={ridgelines.landforms}
			path="ridgelines.landforms"
			itemSettings={landformSettingsOf(settings)}
			hint="Puts one more on the land, where there's room for it. Its height goes from a deep valley, below 0%, to a high peak."
			nameOf={landformNameOf}
			textOf={({ height }) => `${inPercent(Math.abs(height))}% ${height < 0 ? "deep" : "high"}`}
			sampleOf={(form) => <LandformSample form={form} colors={colors} />}
			onItemsChange={(landforms) => rest.onChange({ ridgelines: { ...ridgelines, landforms } })}
		/>
	);
};

type TCityPlace = TPatternSettings["city"]["places"][number];

/** What a place in a city is, small: rising houses, one tower, trees or water, in the city's colors. */
const CitySample = ({ place, colors }: { place: TCityPlace; colors: string[] }) => {
	const color = colors[place.kind === "center" || place.kind === "tower" ? colors.length - 1 : 1];
	const path = {
		center:
			place.height < 0
				? "M3 14V5H7V14ZM8 14V9H11V14ZM17 14V9H20V14ZM21 14V5H25V14Z"
				: "M4 14V10H7V14ZM8 14V6H11V14ZM12 14V2H16V14ZM17 14V6H20V14ZM21 14V10H24V14Z",
		tower: "M11 14V6L14 1L17 6V14Z",
		park: "M8 14V11A3 3 0 1 1 9 11V14ZM19 14V11A3 3 0 1 1 20 11V14ZM13 14V8A3.5 3.5 0 1 1 15 8V14Z",
		lake: "M14 3L26 9L14 15L2 9Z",
	}[place.kind];

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
				<path d={path} fill={color ?? "currentColor"} />
			</svg>
		</span>
	);
};

/** The centers, towers, parks and lakes of a city. */
const CityPlaces = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, city } = settings;

	return (
		<PlacedRows
			{...rest}
			items={city.places}
			path="city.places"
			itemSettings={CITY_PLACE_SETTINGS}
			hint="Puts one more in the city, where there's room for it: a center it grows tall round, a tower, a park or a lake. The rest of the city stays as it is."
			nameOf={({ kind }) => CITY_PLACE_NAMES[kind]}
			sampleOf={(place) => <CitySample place={place} colors={colors} />}
			textOf={({ kind, height, reach }) =>
				kind === "park" || kind === "lake"
					? `${inPercent(reach)}% wide`
					: `${inPercent(Math.abs(height))}% ${height < 0 ? "low" : "tall"}`
			}
			onItemsChange={(places) => rest.onChange({ city: { ...city, places } })}
		/>
	);
};

/** What each sort of what a city has several of looks like, small. */
const CITY_THING_PATHS: Record<string, string> = {
	Round: "M8 14V11A3.5 3.5 0 1 1 9 11V14ZM19 14V11A3.5 3.5 0 1 1 20 11V14Z",
	Pointed: "M4 14L8.5 4L13 14ZM15 14L19.5 4L24 14Z",
	Tall: "M10 2A2 6 0 1 1 10 14A2 6 0 1 1 10 2ZM18 2A2 6 0 1 1 18 14A2 6 0 1 1 18 2Z",
	Cars: "M4 12V8.5H8L10.5 5H17L20 8.5H24V12Z",
	Buses: "M3 12V4H25V12Z",
	Boats: "M6 11H22L19 14H9ZM14 2V10H7Z",
	Windows: "M8 3H13V7H8ZM15 3H20V7H15ZM8 9H13V13H8ZM15 9H20V13H15Z",
	Lamps: "M13 14V6H15V14ZM14 6A3 2.5 0 1 1 14 1A3 2.5 0 1 1 14 6Z",
	Beacons: "M13 14V7H15V14ZM14 6A2 2 0 1 1 14 2A2 2 0 1 1 14 6Z",
	Clouds: "M7 13A3.5 3.5 0 0 1 7.5 6A5 5 0 0 1 17 5A4 4 0 0 1 21 13Z",
	Roofs: "M4 9L14 2L24 9Z",
	Walls: "M6 14V7H22V14Z",
	Buildings: "M6 14V8L14 2L22 8V14Z",
};

type TCityThing = ICityItem & { color?: string | null; colors?: string[] };

/** What one of them is colored with while it has no color of its own. */
const cityColorOf = (name: string, colors: string[]) => {
	const last = colors.at(-1) ?? colors[0];

	return name === "Beacons"
		? "#ff4436"
		: CITY_LISTS.trees.sorts.some(({ label }) => label === name)
			? (colors[1] ?? last)
			: last;
};

interface ICityThingsProps extends Pick<IOrbsProps, "settings" | "keyOf" | "onChange"> {
	list: TCityList;
	/** What adding one does, as the button's tooltip. */
	hint: string;
	textOf: (item: TCityThing) => string;
}

/** One of the lists of what a city has several sorts of, and the settings of the one picked. */
const CityThings = ({ list, hint, textOf, settings, ...rest }: ICityThingsProps) => {
	const { colors, city } = settings;
	const items: TCityThing[] = city[list];
	const nameOf = (item: object) => cityThingNameOf(list, item);
	const places = city.places.flatMap((place, at) =>
		place.kind === "center" || place.kind === "tower"
			? [{ value: place.id, label: `${CITY_PLACE_NAMES[place.kind]} ${at + 1}` }]
			: [],
	);
	const everywhere = "";

	return (
		<PlacedRows
			{...rest}
			list={cityListOf(list, settings)}
			items={items}
			path={`city.${list}`}
			itemSettings={CITY_THING_SETTINGS[list] as unknown as TOwnSetting<TCityThing>[]}
			whole={settings}
			hint={hint}
			nameOf={nameOf}
			textOf={textOf}
			sampleOf={(item) => (
				<span className={styles.hotspotChip} style={{ background: colors[0] }}>
					<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
						<path
							d={CITY_THING_PATHS[nameOf(item)]}
							fill={item.color ?? item.colors?.[0] ?? cityColorOf(nameOf(item), colors)}
						/>
					</svg>
				</span>
			)}
			moreOf={(item, _name, change) =>
				item.colors ? (
					<>
						<SelectField
							label="Where"
							hint="All over the city, or only on the buildings round one of its centers, or one tower."
							value={(item as TCityColorSet).placeId ?? everywhere}
							options={[{ value: everywhere, label: "Everywhere" }, ...places]}
							onChange={(id) => change({ ...item, placeId: id || null } as TCityThing)}
						/>

						{item.colors.map((color, at) => (
							<ColorField
								// biome-ignore lint/suspicious/noArrayIndexKey: a color is known by its place
								key={at}
								label={`Color ${at + 1}`}
								hint="From its lowest buildings' color to its tallest's."
								value={color}
								swatches={colors}
								onChange={(next) =>
									change({
										...item,
										colors: item.colors?.map((old, other) => (other === at ? next : old)),
									})
								}
							/>
						))}

						<Field label="">
							<div className={styles.adds}>
								<Button
									size="sm"
									icon="plus"
									disabled={item.colors.length >= MOST_COLORS}
									disabledReason={`${MOST_COLORS} colors at most`}
									onClick={() =>
										change({
											...item,
											colors: [...(item.colors ?? []), item.colors?.at(-1) ?? "#ffffff"],
										})
									}
								>
									Add color
								</Button>

								<Button
									size="sm"
									icon="minus"
									disabled={item.colors.length < 2}
									disabledReason="It needs one color"
									onClick={() => change({ ...item, colors: item.colors?.slice(0, -1) })}
								>
									Remove color
								</Button>
							</div>
						</Field>
					</>
				) : (
					<ColorField
						label="Color"
						hint="Auto takes one from the pattern's colors. Pick one to have them all in it."
						value={item.color ?? cityColorOf(nameOf(item), colors)}
						isAuto={item.color === null}
						onAuto={() => change({ ...item, color: null })}
						swatches={colors}
						onChange={(color) => change({ ...item, color })}
					/>
				)
			}
			onItemsChange={(next) =>
				rest.onChange({ city: { ...city, [list]: next } } as Partial<TPatternSettings>)
			}
		/>
	);
};

const shareText = (key: string) => (item: object) =>
	`${inPercent((item as Record<string, number>)[key])}%`;

/** The lists of what a city has several sorts of, each a group of its own in the panel. */
const CITY_THINGS: {
	list: TCityList;
	keywords: string;
	hint: string;
	textOf: (item: TCityThing) => string;
}[] = [
	{
		list: "trees",
		keywords: "tree fir poplar forest wood autumn green park shape size color",
		hint: "One more sort of tree in its parks, squares and yards. Greenery says how many trees there are.",
		textOf: shareText("share"),
	},
	{
		list: "traffic",
		keywords: "car bus boat vehicle street road sail color",
		hint: "One more sort of what goes by: on its streets, or on its lakes.",
		textOf: shareText("amount"),
	},
	{
		list: "lights",
		keywords: "lit window lamp beacon night glow neon color",
		hint: "One more light, in a color of its own if you like: some windows warm and others blue.",
		textOf: shareText("amount"),
	},
	{
		list: "clouds",
		keywords: "cloud sky weather fog shadow size color",
		hint: "Clouds over the city, each with its shadow. Add another lot for some of another size.",
		textOf: (item) =>
			`${shareText("amount")(item)}, ${inPercent((item as unknown as TCityClouds).size)}% large`,
	},
	{
		list: "colorSets",
		keywords: "roof wall facade house building paint palette district quarter",
		hint: "Colors of their own for some of its roofs, walls or whole buildings, all over it or round one of its centers.",
		textOf: (item) => `${item.colors?.length === 1 ? "1 color" : `${item.colors?.length} colors`}`,
	},
];

/** What each shape in a line looks like, small. */
const LINE_SHAPE_PATHS: Record<TLineShape["shape"], string> = {
	heart: "M14 14L8.6 8.4A3.2 3.2 0 0 1 14 4.6A3.2 3.2 0 0 1 19.4 8.4Z",
	star: "M14 1.5L15.6 6H20.4L16.5 8.8L18 13.4L14 10.6L10 13.4L11.5 8.8L7.6 6H12.4Z",
	ball: "M20 8A6 6 0 1 1 8 8A6 6 0 1 1 20 8M10.5 7A4 4 0 0 1 13.5 4.4",
	disc: "M20 8A6 6 0 1 1 8 8A6 6 0 1 1 20 8",
	ring: "M20 8A6 6 0 1 1 8 8A6 6 0 1 1 20 8M16.8 8A2.8 2.8 0 1 1 11.2 8A2.8 2.8 0 1 1 16.8 8",
	moon: "M17 2.6A6 6 0 1 0 19.6 10.4A5 5 0 0 1 17 2.6",
	band: "M0 5H28M0 11H28",
	hills: "M0 10C4 10 5 4 9.5 4S15 10 18 10S23 6 28 6",
};

/** The lines beside a line, small: the first one's middle, sides, shadow, or its way ahead. */
const COMPANION_PATHS: Record<TLineCompanion["style"], string> = {
	inline: "M0 3H28M0 8H28M0 13H28",
	casing: "M0 2H28M0 5H28M0 11H28M0 14H28",
	shadow: "M0 4H28M0 9H28M4 13H28",
	track: "M0 8H14M17 8H19M22 8H24M27 8H28",
};

interface ILineSampleProps {
	path: string;
	colors: string[];
	/** What it's drawn in, where that isn't the first color. */
	ink?: string;
}

const LineSample = ({ path, colors, ink = markColorsOf(colors)[0] }: ILineSampleProps) => (
	<span className={styles.hotspotChip} style={{ background: colors[0] }}>
		<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
			<path d={path} fill="none" stroke={ink} strokeLinejoin="round" />
		</svg>
	</span>
);

/** The shapes in a line, as a list, and the settings of the one picked. */
const LineShapes = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, oneLine } = settings;

	return (
		<PlacedRows
			{...rest}
			items={oneLine.focuses}
			path="oneLine.focuses"
			itemSettings={lineShapeSettingsOf(settings)}
			hint="Draws a shape with the line, which never breaks: it runs finer and thicker there."
			nameOf={lineShapeNameOf}
			textOf={({ shape, size }) =>
				shape === "hills"
					? "all over"
					: `${inPercent(size)}% ${shape === "band" ? "wide" : "large"}`
			}
			sampleOf={({ shape }) => <LineSample path={LINE_SHAPE_PATHS[shape]} colors={colors} />}
			onItemsChange={(focuses) => rest.onChange({ oneLine: { ...oneLine, focuses } })}
		/>
	);
};

/** The lines beside One line's, as a list, and the settings of the one picked. */
const LinesBeside = ({
	settings,
	...rest
}: Pick<IOrbsProps, "settings" | "keyOf" | "onChange">) => {
	const { colors, oneLine } = settings;

	return (
		<PlacedRows
			{...rest}
			list={companionListOf(settings)}
			items={oneLine.companions}
			path="oneLine.companions"
			itemSettings={COMPANION_SETTINGS}
			hint="Another line that keeps to this one all the way. A casing with an inline in it looks like a road."
			nameOf={companionNameOf}
			textOf={({ width, strength }) =>
				`${inPercent(width)}% wide${strength < 1 ? `, ${inPercent(strength)}% strong` : ""}`
			}
			sampleOf={({ style }) => <LineSample path={COMPANION_PATHS[style]} colors={colors} />}
			onItemsChange={(companions) => rest.onChange({ oneLine: { ...oneLine, companions } })}
		/>
	);
};

/** A wave of a land's lines, small: the lower and shorter it is, the more so its crests. */
const waveSampleOf = ({ height, length }: TPatternSettings["ridgelines"]["waves"][number]) => {
	const tall = 1.5 + Math.min(height, 1) * 8;
	const half = Math.min(Math.max(length * 14, 3), 28) / 2;
	const turns = Math.ceil(28 / half) + 1;

	return `M0 ${8 + tall / 2}${Array.from({ length: turns }, (_, i) => `s${half * 0.63} ${i % 2 === 0 ? -tall : tall} ${half} ${i % 2 === 0 ? -tall : tall}`).join("")}`;
};

/** The waves a land's lines run in, as a list, and the settings of the one picked. */
const LineWaves = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, ridgelines } = settings;

	return (
		<PlacedRows
			{...rest}
			items={ridgelines.waves}
			path="ridgelines.waves"
			itemSettings={LINE_WAVE_SETTINGS}
			whole={settings}
			hint="Another wave on top of the others: a finer and quicker one. Drag it on the picture to give it a place of its own."
			nameOf={() => "Wave"}
			textOf={({ height, length }) => `${inPercent(height)}% high, ${inPercent(length)}% long`}
			sampleOf={(wave) => <LineSample path={waveSampleOf(wave)} colors={colors} />}
			onItemsChange={(waves) => rest.onChange({ ridgelines: { ...ridgelines, waves } })}
		/>
	);
};

/** A rim round a land, small: flat, or with a front. */
const RIM_PATHS = {
	flat: "M9 3H19L24 13H4Z",
	slab: "M9 2H19L24 9H4ZM4 9L5 14H23L24 9",
};

/** The rims round a land, as a list, and the settings of the one picked. */
const Rims = ({ settings, ...rest }: Pick<IOrbsProps, "settings" | "keyOf" | "onChange">) => {
	const { colors, ridgelines } = settings;

	return (
		<PlacedRows
			{...rest}
			list={rimListOf(settings)}
			items={ridgelines.rims}
			path="ridgelines.rims"
			itemSettings={RIM_SETTINGS}
			hint="A line round the whole land, as round a slab cut out of it. Turn up its Front to see how thick the slab is."
			nameOf={() => "Rim"}
			textOf={({ width, drop }) => `${width} wide${drop > 0 ? ", with a front" : ""}`}
			sampleOf={({ drop }) => (
				<LineSample path={RIM_PATHS[drop > 0 ? "slab" : "flat"]} colors={colors} />
			)}
			onItemsChange={(rims) => rest.onChange({ ridgelines: { ...ridgelines, rims } })}
		/>
	);
};

/** What each kind of warp does to straight lines, small. */
const WARP_LINES = {
	Bulge: "M0 2H28M0 6C8 6 9 4 14 4S20 6 28 6M0 10C8 10 9 12 14 12S20 10 28 10M0 14H28",
	Pinch:
		"M0 2C9 2 9 6 14 6S19 2 28 2M0 6C9 6 9 7.4 14 7.4S19 6 28 6M0 10C9 10 9 8.6 14 8.6S19 10 28 10M0 14C9 14 9 10 14 10S19 14 28 14",
	Twirl:
		"M2 13C10 15 9 1 14 8S18 1 26 3M2 8C8 10 9 5 14 8S20 6 26 8M2 3C10 1 10 15 14 8S18 15 26 13",
	Roll: "M3 1V15M5 1V15M9 1V15M14 1V15M19 1V15M23 1V15M25 1V15",
	Fold: "M2 1V15M8 1V15M12 1V15M14 1V15M16 1V15M20 1V15M26 1V15",
	Wave: "M0 5C4 1 6 1 9.3 5S15 9 18.6 5S25 1 28 5M0 11C4 7 6 7 9.3 11S15 15 18.6 11S25 7 28 11",
} satisfies Record<ReturnType<typeof warpNameOf>, string>;

const WarpSample = ({ warp, colors }: { warp: TWarp; colors: string[] }) => {
	const marks = markColorsOf(colors);

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
				<path
					d={WARP_LINES[warpNameOf(warp)]}
					fill="none"
					stroke={warp.accentStrength > 0 ? rampOf(marks, warp.tone) : marks[0]}
				/>
			</svg>
		</span>
	);
};

/** A thing in a Pixel land, small, by the recipe it's drawn by. */
const PixelThingSample = ({
	thing,
	settings,
}: {
	thing: TPixelThing;
	settings: TPatternSettings;
}) => {
	const { sky, paths } = iconOfThing(thing, settings);

	return (
		<span className={styles.hotspotChip} style={{ background: sky }}>
			<svg
				className={styles.orbSample}
				viewBox={`0 0 ${ICON_WIDTH} ${ICON_HEIGHT}`}
				shapeRendering="crispEdges"
				aria-hidden="true"
			>
				{paths.map(({ color, path }) => (
					<path key={color} d={path} fill={color} />
				))}
			</svg>
		</span>
	);
};

/** The places where Op art's figure is bent, as a list, and the settings of the one picked. */
const Warps = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, opArt } = settings;

	return (
		<PlacedRows
			{...rest}
			items={opArt.warps}
			path="opArt.warps"
			itemSettings={WARP_SETTINGS}
			hint="Bends the figure in one more place. Where warps overlap they bend it together, whichever comes first."
			nameOf={warpNameOf}
			textOf={({ strength, size }) =>
				`${inPercent(Math.abs(strength))}% strong, ${inPercent(size)}% wide`
			}
			sampleOf={(warp) => <WarpSample warp={warp} colors={colors} />}
			whole={settings}
			onItemsChange={(warps) => rest.onChange({ opArt: { ...opArt, warps } })}
		/>
	);
};

/** Where Op art's tunnels end, as a list, and the place of the one picked. */
const Tunnels = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, opArt } = settings;

	return (
		<PlacedRows
			{...rest}
			items={opArt.tunnels}
			path="opArt.tunnels"
			itemSettings={TUNNEL_SETTINGS}
			hint="One more end for the squares to run into. They part between it and the others."
			nameOf={() => "Tunnel"}
			textOf={({ twist }) =>
				twist === 0 ? "straight in" : `twisted ${inPercent(Math.abs(twist))}%`
			}
			whole={settings}
			sampleOf={() => (
				<span className={styles.hotspotChip} style={{ background: colors[0] }}>
					<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
						<path
							d="M13 8h2M11 8a3 3 0 0 1 6 0a3 3 0 0 1 -6 0M7.5 8a6.5 6.5 0 0 1 13 0a6.5 6.5 0 0 1 -13 0"
							fill="none"
							stroke={markColorsOf(colors)[0]}
						/>
					</svg>
				</span>
			)}
			onItemsChange={(tunnels) => rest.onChange({ opArt: { ...opArt, tunnels } })}
		/>
	);
};

/** The way back from a list somebody made to what the pattern makes by itself. */
const BackToAuto = ({ hint, onClick }: { hint: string; onClick: () => void }) => (
	<FieldRow>
		<Tooltip label={hint}>
			<Button size="sm" icon="undo" onClick={onClick}>
				Back to Auto
			</Button>
		</Tooltip>
	</FieldRow>
);

/** What's in a Pixel land, the seed's own or somebody's, as a list, and the settings of the one picked. */
const PixelThings = ({ settings, ...rest }: IOrbsProps) => {
	const { pixelLand } = settings;
	const withThings = (dealsThings: boolean, things: TPixelThing[]) =>
		rest.onChange({ pixelLand: { ...pixelLand, dealsThings, things } });

	return (
		<>
			<PlacedRows
				{...rest}
				// The seed's own can't be keyframed: they're no settings until one is changed.
				keyOf={() => null}
				items={thingsIn(settings)}
				path="pixelLand.things"
				itemSettings={PIXEL_THING_SETTINGS}
				hint="Puts one more thing in the picture."
				nameOf={pixelThingNameOf}
				textOf={({ size }) => `${inPercent(size)}%`}
				sampleOf={(thing) => <PixelThingSample thing={thing} settings={settings} />}
				onItemsChange={(things) => withThings(false, things)}
			/>

			{!pixelLand.dealsThings && (
				<BackToAuto
					hint="Drops these and lets the seed put things in the picture again."
					onClick={() => withThings(true, [])}
				/>
			)}
		</>
	);
};

/** The sounds in a Spectrogram, as a list, and the settings of the one picked. */
const Sounds = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, spectrogram } = settings;
	const withVoices = (dealsVoices: boolean, voices: TSpectrogramVoice[]) =>
		rest.onChange({ spectrogram: { ...spectrogram, dealsVoices, voices } });

	return (
		<>
			<PlacedRows
				{...rest}
				// The seed's own can't be keyframed: they're no settings until one is changed.
				keyOf={spectrogram.dealsVoices ? () => null : rest.keyOf}
				items={voicesIn(settings)}
				path="spectrogram.voices"
				itemSettings={VOICE_SETTINGS}
				hint="Puts one more sound in the picture."
				nameOf={soundNameOf}
				textOf={({ length }) => `${inPercent(length)}% long`}
				sampleOf={({ sound }) => <SoundSample sound={sound} colors={colors} />}
				onItemsChange={(voices) => withVoices(false, voices)}
			/>

			{!spectrogram.dealsVoices && (
				<BackToAuto
					hint="Drops these and lets the seed put sounds in the picture again."
					onClick={() => withVoices(true, [])}
				/>
			)}
		</>
	);
};

interface IFinishesProps {
	/** As they are at the playhead, and at rest, which the looks are shown on. */
	settings: TPatternSettings;
	base?: TPatternSettings;
	pictureSize?: { width: number; height: number };
	swatches: string[];
	/** Under Simple the looks alone, folded away at first; the settings that only move, under Animate. */
	isAll: boolean;
	isAnimate?: boolean;
	places?: IPicturePlaces;
	keyOf: (path: string, name: string) => ReactNode;
	onChange: (patch: Pick<TPatternSettings, "finishes">) => void;
	/** Takes a look, on a pattern that moves; where nothing does, it's a change like any other. */
	onLook?: (finishes: TFinish[]) => void;
}

/** The finishes in the order they're laid on, the settings of the one picked, and the lamps there are. */
const FinishRows = ({
	settings,
	pictureSize,
	swatches,
	isAnimate = false,
	places,
	keyOf,
	onChange,
}: IFinishesProps) => {
	const { finishes } = settings;
	const [pickedId, setPickedId] = useState<string | null>(null);
	const picked = pickedIn(finishes, pickedId);
	const list = finishListOf(settings);
	const put = (next: TFinish[]) => onChange({ finishes: next });
	const lampList = allPlacedOf(settings).find((one) => one.id === "lamps");
	const lampPlaces = placesOfList(places, "lamps");
	const throwName = picked && finishThrowOf(picked);
	const middlePlaces = placesOfList(places, "splitMiddles");

	return (
		<>
			<PickList
				label="Finishes"
				keywords={finishes.length === 0 ? FINISH_WORDS : ""}
				hint="What's done to the whole picture once it's drawn, each to what those above it left. A misprint always comes first, since the rest happens to the print, then a split and a screen, wherever they are in the list."
				add={
					<PlacingButtons
						list={list}
						hint="Lays one more over the picture."
						onAdd={(what) => {
							const { patch, id } = list.withAdded(undefined, what);
							put(patch.finishes ?? finishes);
							setPickedId(id);
						}}
					/>
				}
			>
				{finishes.map((finish, place) => {
					const name = `${finishNameOf(finish)} ${place + 1}`;

					return (
						<div key={finish.id} data-grip-row>
							<OwnedFields
								name={name}
								owner={
									<PickRow
										name={name}
										sample={<FinishSample kind={finish.kind} />}
										text={`${finishNameOf(finish)} · ${finishTextOf(finish)}`}
										isPicked={finish === picked}
										grip={
											finishes.length > 1 && (
												<RowGrip
													index={place}
													count={finishes.length}
													itemName="finish"
													onMove={(from, to) => put(movedIn(finishes, from, to))}
												/>
											)
										}
										onPick={() => setPickedId(finish.id)}
										isShown={!finish.isHidden}
										onShow={(isShown) => put(withItem(finishes, shownOrNot(finish, isShown)))}
										onRemove={() => put(finishes.filter((one) => one !== finish))}
									/>
								}
							>
								{finish === picked && (
									<>
										<ItemFields
											name={finishNameOf(finish)}
											path="finishes"
											item={picked}
											settings={finishSettingsOf(picked, isAnimate, pictureSize)}
											keyOf={keyOf}
											onChange={(next) => put(withItem(finishes, next))}
										/>

										<FinishColors
											colors={finishColorsOf(picked)}
											item={picked}
											swatches={swatches}
											onChange={(next) => put(withItem(finishes, next))}
										/>

										{picked.kind === "split" && hasSplitMiddle(picked) && (
											<FieldRow>
												<Button
													size="sm"
													icon={middlePlaces?.isOn ? "check" : "target"}
													disabled={!middlePlaces}
													disabledReason="Works on the patterns page, for one pattern"
													onClick={() => {
														middlePlaces?.onToggle(!middlePlaces.isOn);
														middlePlaces?.onPick(picked.id);
													}}
												>
													{middlePlaces?.isOn ? "Done placing" : "Place on picture"}
												</Button>
											</FieldRow>
										)}

										{throwName && "seed" in picked && (
											<FieldRow>
												<Button
													size="sm"
													icon="dice"
													disabled={!!whyNoFinishThrow(picked)}
													disabledReason={whyNoFinishThrow(picked)}
													onClick={() =>
														put(withItem(finishes, { ...picked, seed: (picked.seed + 1) % 9999 }))
													}
												>
													{throwName}
												</Button>
											</FieldRow>
										)}
									</>
								)}
							</OwnedFields>
						</div>
					);
				})}
			</PickList>

			{lampList && (
				<PlacedRows
					list={lampList}
					places={lampPlaces}
					items={lampsOf(settings)}
					canHide
					label="Lamps"
					path="finishes"
					itemSettings={LAMP_SETTINGS}
					hint="One more light on the picture, in another place than those there."
					nameOf={({ shape }) => LAMP_NAMES[shape]}
					textOf={({ strength }) => `${inPercent(strength)}%`}
					sampleOf={({ color }) => (
						<span className={styles.hotspotChip} style={{ background: color }} />
					)}
					moreOf={(lamp, _name, change) => (
						<FinishColors colors={LAMP_COLORS} item={lamp} swatches={swatches} onChange={change} />
					)}
					keyOf={keyOf}
					onChange={(patch) => put(patch.finishes ?? finishes)}
					onItemsChange={(lamps) => put(withLamps(finishes, lamps))}
				/>
			)}
		</>
	);
};

/** What's done to the whole picture once it's drawn: a look, a click each, and under All what it's made of. */
export const Finishes = (props: IFinishesProps) => {
	const { settings, base = settings, pictureSize, isAll, onChange } = props;
	const { onLook = (finishes: TFinish[]) => onChange({ finishes }) } = props;

	return (
		<Group
			title="Finish"
			foldId={isAll ? "finish" : "simple.finish"}
			isFolding
			summary={finishSummaryOf(base.finishes)}
			keywords="look effect print paper texture film noise grain vignette shadow bloom"
		>
			{isRepeating(settings) ? (
				<Hint>{NO_FINISH_ON_TILES}</Hint>
			) : (
				<>
					<Searchable words={LOOK_WORDS}>
						<FinishLooks
							settings={base}
							pictureSize={pictureSize ?? PICTURE_SIZE}
							onChange={onLook}
						/>
					</Searchable>

					{isAll && <FinishRows {...props} />}
				</>
			)}
		</Group>
	);
};

type TGuillochePart = TRosette | TRibbon | TBorder | TField;

/** Which colors a part of a guilloche is drawn in. */
const inksOfPart =
	(colors: string[]) =>
	<T extends TGuillochePart>(part: T, name: string, onChange: (part: T) => void) => (
		<InkField
			name={name}
			colors={colors}
			inks={part.inks}
			onChange={(inks) => onChange({ ...part, inks })}
		/>
	);

/** A guilloche's rosettes, as a list, and the settings of the one picked. */
const Rosettes = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, guilloche } = settings;

	return (
		<PlacedRows
			{...rest}
			items={guilloche.rosettes}
			path="guilloche.rosettes"
			itemSettings={ROSETTE_SETTINGS}
			hint="Puts one more rosette where there's room for it, over those before it."
			nameOf={rosetteNameOf}
			textOf={({ petalCount, size }) => `${petalCount} petals, ${inPercent(size)}% wide`}
			sampleOf={(one) => (
				<LineSample path={partPathOf.rosette(one)} colors={colors} ink={inkOfPart(one, colors)} />
			)}
			whole={settings}
			moreOf={inksOfPart(colors)}
			onItemsChange={(rosettes) => rest.onChange({ guilloche: { ...guilloche, rosettes } })}
		/>
	);
};

/** A guilloche's ribbons, as a list, and the settings of the one picked: any of its places picks it. */
const Ribbons = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, guilloche } = settings;

	return (
		<PlacedRows
			{...rest}
			items={guilloche.ribbons}
			path="guilloche.ribbons"
			itemSettings={RIBBON_SETTINGS}
			hint="Runs one more ribbon from side to side, behind the rosettes."
			idOf={ribbonIdOf}
			nameOf={bandNameOf}
			textOf={({ points, width }) => `${inPercent(width)}% wide, ${points.length} bends`}
			sampleOf={(one) => (
				<LineSample path={partPathOf.band(one)} colors={colors} ink={inkOfPart(one, colors)} />
			)}
			whole={settings}
			moreOf={inksOfPart(colors)}
			onItemsChange={(ribbons) => rest.onChange({ guilloche: { ...guilloche, ribbons } })}
		/>
	);
};

/** The borders round a guilloche, as a list, and the settings of the one picked. */
const GuillocheBorders = ({ settings, ...rest }: Omit<IOrbsProps, "list" | "places">) => {
	const { colors, guilloche } = settings;

	return (
		<PlacedRows
			{...rest}
			list={borderListOf(settings)}
			items={guilloche.borders}
			path="guilloche.borders"
			itemSettings={BORDER_SETTINGS}
			hint="Puts one more border inside those there are."
			nameOf={bandNameOf}
			textOf={({ width, inset }) => `${inPercent(width)}% wide, ${inPercent(inset)}% in`}
			sampleOf={(one) => (
				<LineSample path={partPathOf.band(one)} colors={colors} ink={inkOfPart(one, colors)} />
			)}
			whole={settings}
			moreOf={inksOfPart(colors)}
			onItemsChange={(borders) => rest.onChange({ guilloche: { ...guilloche, borders } })}
		/>
	);
};

/** The fields behind a guilloche, as a list, and the settings of the one picked. */
const GuillocheFields = ({ settings, ...rest }: Omit<IOrbsProps, "list" | "places">) => {
	const { colors, guilloche } = settings;

	return (
		<PlacedRows
			{...rest}
			list={fieldListOf(settings)}
			items={guilloche.fields}
			path="guilloche.fields"
			itemSettings={FIELD_SETTINGS}
			hint="Lays one more field of fine lines behind everything, across the last one."
			nameOf={fieldNameOf}
			textOf={({ angle, strength }) => `${Math.round(angle)}°, ${inPercent(strength)}% strong`}
			sampleOf={(one) => (
				<LineSample path={partPathOf.field(one)} colors={colors} ink={inkOfPart(one, colors)} />
			)}
			whole={settings}
			moreOf={inksOfPart(colors)}
			onItemsChange={(fields) => rest.onChange({ guilloche: { ...guilloche, fields } })}
		/>
	);
};

/** What a species looks like, small: a sprig in its leaves' color, with its flower's. */
const SpeciesSample = ({ species, colors }: { species: TSpecies; colors: string[] }) => {
	const { of: colorOf } = inksOf({ colors });
	const petals = species.flowers[0]?.petals[0]?.colorNumber ?? species.berries[0]?.colorNumber;

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
				<path
					d="M2 13C9 13 14 11 19 6M8 12.6C7 8 9 5 12 4C13 8 11 11 8 12.6ZM13 10.6C16 13.6 19 14 22 12C19 9 16 9 13 10.6Z"
					fill={colorOf(species.leaves[0]?.colorNumber ?? 1)}
					stroke={colorOf(species.stemColorNumber)}
				/>

				{petals && <circle cx="21" cy="5" r="3.4" fill={colorOf(petals)} />}
			</svg>
		</span>
	);
};

/** What a Botanical is grown from, as a list, and the settings of the one picked. */
const SpeciesRows = ({
	settings,
	isFolded,
	...rest
}: Pick<IOrbsProps, "settings" | "keyOf" | "onChange" | "isFolded">) => {
	const { colors, botanical } = settings;
	const { species } = botanical;

	return (
		<PlacedRows
			{...rest}
			isFolded={isFolded}
			list={speciesListOf(settings)}
			items={species}
			path="botanical.species"
			itemSettings={SPECIES_SETTINGS}
			hint="One more plant that grows here, among the others."
			nameOf={speciesNameOf}
			// All as often as each other, there's nothing to say about it.
			textOf={({ share }) =>
				species.some((one) => one.share !== share) ? `${inPercent(share)}%` : ""
			}
			sampleOf={(one) => <SpeciesSample species={one} colors={colors} />}
			onItemsChange={(next) =>
				rest.onChange({
					botanical: {
						...botanical,
						// Another plant brings its own leaves and flowers, and keeps its share and colors' place.
						species: next.map((one, i) =>
							one.plantName && one.plantName !== species[i]?.plantName
								? { ...speciesNamed(one.plantName, one.id, i), share: one.share }
								: one,
						),
					},
				})
			}
		/>
	);
};

/** What each thing in an Engraving looks like, small. */
const FORM_PATHS: Record<TEngravingForm["kind"], string> = {
	ball: "M20 8A6 6 0 1 1 8 8A6 6 0 1 1 20 8M9.6 5.6Q14 7.6 18.4 5.6M8 8.4Q14 11 20 8.4M9.4 11.4Q14 13.4 18.6 11.4",
	ring: "M20.5 8A6.5 6.5 0 1 1 7.5 8A6.5 6.5 0 1 1 20.5 8M17 8A3 3 0 1 1 11 8A3 3 0 1 1 17 8",
	shell:
		"M20.5 13H12A5 5 0 1 1 16.8 7.6A3 3 0 1 1 12 6.6A1.4 1.4 0 0 1 14 8M20.5 13C21.6 7 18.6 2.2 13.6 1.8",
	knot: "M10 13C5 11 8 4 13 6S19 14 22 9S16 1 12 4S8 12 12 13S21 12 20 7",
	cloud: "M8 13A3.2 3.2 0 0 1 8 6.6A4 4 0 0 1 15 4.4A3.4 3.4 0 0 1 20.4 7.4A2.9 2.9 0 0 1 20 13Z",
};

/** The things in an Engraving, as a list, and the settings of the one picked. */
const EngravingForms = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, engraving } = settings;

	return (
		<PlacedRows
			{...rest}
			items={engraving.forms}
			path="engraving.forms"
			itemSettings={FORM_SETTINGS}
			hint="Puts one more in the picture, lit and shaded with the rest. The larger a thing is, the nearer it stands."
			nameOf={formNameOf}
			textOf={({ size }) => `${inPercent(size)}% large`}
			sampleOf={({ kind }) => <LineSample path={FORM_PATHS[kind]} colors={colors} />}
			whole={settings}
			onItemsChange={(forms) => rest.onChange({ engraving: { ...engraving, forms } })}
		/>
	);
};

/** The plants put on the picture by hand, as a list, and the settings of the one picked. */
const Plants = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, botanical } = settings;
	const { plants, species } = botanical;

	return (
		<PlacedRows
			{...rest}
			items={plants}
			path="botanical.plants"
			itemSettings={PLANT_SETTINGS}
			hint="Roots one plant where you want it. The rest grows round it."
			nameOf={(one) => plantNameOf(botanical, one)}
			textOf={({ sizeScale }) => `${inPercent(sizeScale)}% large`}
			sampleOf={({ speciesId }) => (
				<SpeciesSample
					species={species.find(({ id }) => id === speciesId) ?? species[0]}
					colors={colors}
				/>
			)}
			onItemsChange={(next) => rest.onChange({ botanical: { ...botanical, plants: next } })}
		/>
	);
};

/** The lights on an Engraving, as a list, and the settings of the one picked. */
const EngravingLights = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, engraving } = settings;

	return (
		<PlacedRows
			{...rest}
			items={engraving.lights}
			path="engraving.lights"
			itemSettings={ENGRAVING_LIGHT_SETTINGS}
			hint="Lights everything from one more side. In a sky it's one more sun."
			nameOf={() => "Light"}
			textOf={({ strength, height }) =>
				[strength !== 1 && `${inPercent(strength)}% bright`, `${inPercent(height)}% high`]
					.filter(Boolean)
					.join(", ")
			}
			sampleOf={() => (
				<LineSample
					path="M17 8A3 3 0 1 1 11 8A3 3 0 1 1 17 8M14 1V3M14 13V15M7 8H9M19 8H21M9 3L10.4 4.4M17.6 11.6L19 13M9 13L10.4 11.6M17.6 4.4L19 3"
					colors={colors}
				/>
			)}
			whole={settings}
			onItemsChange={(lights) => rest.onChange({ engraving: { ...engraving, lights } })}
		/>
	);
};

type TUnplacedProps = Pick<IOrbsProps, "settings" | "keyOf" | "onChange">;

/** A few lines at an angle, across a sample's middle. */
const hatchPath = (angle: number, spacing: number) => {
	const [c, s] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
	const apart = 2 + spacing;

	return [-2, -1, 0, 1, 2]
		.map((line) => {
			const [x, y] = [14 - s * line * apart, 8 + c * line * apart];

			return `M${x - c * 7} ${y - s * 7}L${x + c * 7} ${y + s * 7}`;
		})
		.join("");
};

/** An Engraving's layings of lines, as a list, and the settings of the one picked. */
const Hatches = ({ settings, ...rest }: TUnplacedProps) => {
	const { colors, engraving } = settings;

	return (
		<PlacedRows
			{...rest}
			list={hatchListOf(settings)}
			items={engraving.hatches}
			path="engraving.hatches"
			itemSettings={HATCH_SETTINGS}
			hint="Lays one more set of lines across the others, where it's dark enough. The first carries the form."
			nameOf={() => "Hatching"}
			textOf={({ angle, startsAt }) => `${angle}°, from ${inPercent(startsAt)}% dark`}
			sampleOf={({ angle, spacing }) => (
				<LineSample path={hatchPath(angle, spacing)} colors={colors} />
			)}
			whole={settings}
			onItemsChange={(hatches) => rest.onChange({ engraving: { ...engraving, hatches } })}
		/>
	);
};

/** The folds in an Engraving's cloth or the waves on its sea, as a list, and the settings of the one picked. */
const Folds = ({ settings, ...rest }: TUnplacedProps) => {
	const { colors, engraving } = settings;
	const list = foldListOf(settings);

	return (
		<PlacedRows
			{...rest}
			list={list}
			items={engraving.folds}
			path="engraving.folds"
			itemSettings={FOLD_SETTINGS}
			hint="Runs more of another size through those there are."
			nameOf={() => list.name}
			textOf={({ size, depth }) => `${inPercent(size)}% wide, ${inPercent(depth)}% deep`}
			sampleOf={() => (
				<LineSample
					path="M0 6C4 1 6 1 9.3 6S15 11 18.6 6S25 1 28 6M0 11C4 6 6 6 9.3 11S15 16 18.6 11S25 6 28 11"
					colors={colors}
				/>
			)}
			onItemsChange={(folds) => rest.onChange({ engraving: { ...engraving, folds } })}
		/>
	);
};

/** What's on the screen of Scanlines, as a list, and the settings of the one picked. */
const ScreenPictures = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, scanlines } = settings;
	const withPictures = (dealsPictures: boolean, pictures: TScanlinesPicture[]) =>
		rest.onChange({ scanlines: { ...scanlines, dealsPictures, pictures } });

	return (
		<>
			<PlacedRows
				{...rest}
				// The seed's own can't be keyframed: they're no settings until one is changed.
				keyOf={scanlines.dealsPictures ? () => null : rest.keyOf}
				items={picturesIn(settings)}
				path="scanlines.pictures"
				itemSettings={SCREEN_PICTURE_SETTINGS}
				hint="Puts one more thing on the screen."
				nameOf={pictureNameOf}
				textOf={({ picture, letter, size }) =>
					`${picture === "letter" ? `${letter}, ` : ""}${inPercent(size)}% tall`
				}
				autoColorOf={(picture) => lightColorOf({ ...picture, color: null }, settings)}
				sampleOf={(picture) => (
					<ScreenPictureSample
						picture={{ ...picture, color: lightColorOf(picture, settings) }}
						colors={colors}
					/>
				)}
				onItemsChange={(pictures) => withPictures(false, pictures)}
			/>

			{!scanlines.dealsPictures && (
				<BackToAuto
					hint="Drops these and lets the seed put pictures on the screen again."
					onClick={() => withPictures(true, [])}
				/>
			)}
		</>
	);
};

/** The places where a Turing grows otherwise, and the settings of the one picked. */
const TuringPlaces = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { turing, colors } = settings;

	return (
		<PlacedRows
			{...rest}
			items={turing.places}
			path="turing.places"
			itemSettings={TURING_PLACE_SETTINGS}
			hint="Makes the pattern grow otherwise in one place."
			nameOf={({ kind }) => TURING_PLACE_NAMES[kind]}
			textOf={({ size }) => `${Math.round(size * 100)}%`}
			sampleOf={({ kind }) => <TuringPlaceSample kind={kind} colors={colors} />}
			onItemsChange={(places) => rest.onChange({ turing: { ...turing, places } })}
		/>
	);
};

/** The parts put on a Circuit board, and the settings of the one picked. */
const CircuitParts = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { circuitBoard, colors } = settings;

	return (
		<PlacedRows
			{...rest}
			items={circuitBoard.parts}
			path="circuitBoard.parts"
			itemSettings={CIRCUIT_PART_SETTINGS}
			hint="Puts a chip or a hole where you want it. Traces go round it."
			nameOf={({ kind }) => CIRCUIT_PART_NAMES[kind]}
			textOf={({ size }) => `${Math.round(size * 100)}%`}
			sampleOf={({ kind }) => <CircuitPartSample kind={kind} colors={colors} />}
			onItemsChange={(parts) => rest.onChange({ circuitBoard: { ...circuitBoard, parts } })}
		/>
	);
};

/** The pieces put on a Coral, and the settings of the one picked. */
const CoralPieces = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { coral, colors } = settings;

	return (
		<PlacedRows
			{...rest}
			items={coral.pieces}
			path="coral.pieces"
			itemSettings={CORAL_PIECE_SETTINGS}
			hint="Puts another coral where you want it, or a stone they grow round."
			nameOf={({ kind }) => CORAL_PIECE_NAMES[kind]}
			textOf={({ size }) => `${Math.round(size * 100)}%`}
			sampleOf={({ kind }) => <CoralPieceSample kind={kind} colors={colors} />}
			onItemsChange={(pieces) => rest.onChange({ coral: { ...coral, pieces } })}
		/>
	);
};

/** What's put on a Map, and the settings of the one picked. */
const MapPieces = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { map, colors } = settings;

	return (
		<PlacedRows
			{...rest}
			items={map.pieces}
			path="map.pieces"
			itemSettings={MAP_PIECE_SETTINGS}
			hint="Puts a hill, a town, a compass or an X where you want it."
			nameOf={({ kind }) => MAP_PIECE_NAMES[kind]}
			textOf={({ size }) => `${Math.round(size * 100)}%`}
			sampleOf={({ kind }) => <MapPieceSample kind={kind} colors={colors} />}
			onItemsChange={(pieces) => rest.onChange({ map: { ...map, pieces } })}
		/>
	);
};

/** The cards of Figures, and the settings of the one picked. */
const FigureCards = ({ settings, picture = USUAL_SIZE, ...rest }: IOrbsProps) => {
	const { figures, colors } = settings;
	const cards = figureCardsToEdit(settings, picture);

	return (
		<>
			<PlacedRows
				{...rest}
				keyOf={figures.dealsCards ? () => null : rest.keyOf}
				items={cards}
				path="figures.cards"
				itemSettings={FIGURE_CARD_SETTINGS}
				hint="Puts one more card in the picture."
				nameOf={({ figure }) => FIGURE_NAMES.find(({ value }) => value === figure)?.label ?? "Card"}
				textOf={({ width, height }) => `${Math.round(width * 100)} × ${Math.round(height * 100)}%`}
				sampleOf={(card) => <FigureCardSample card={card} colors={colors} />}
				onItemsChange={(next) =>
					rest.onChange({ figures: withFigureCards(settings, next, picture) })
				}
			/>

			{!figures.dealsCards && (
				<BackToAuto
					hint="Drops these and lets the style and the seed lay cards out again."
					onClick={() => rest.onChange({ figures: { ...figures, dealsCards: true, cards: [] } })}
				/>
			)}
		</>
	);
};

/** The cards of Readouts, and the settings of the one picked. */
const ReadoutCards = ({ settings, picture = USUAL_SIZE, ...rest }: IOrbsProps) => {
	const { readouts, colors } = settings;
	const cards = readoutCardsToEdit(settings, picture);
	const withCards = (dealsCards: boolean, next: TReadoutCard[]) =>
		rest.onChange({ readouts: { ...readouts, dealsCards, cards: next } });

	return (
		<>
			<PlacedRows
				{...rest}
				keyOf={readouts.dealsCards ? () => null : rest.keyOf}
				items={cards}
				path="readouts.cards"
				itemSettings={READOUT_CARD_SETTINGS}
				hint="Puts one more card in the picture."
				nameOf={({ instrument }) =>
					READOUT_NAMES.find(({ value }) => value === instrument)?.label ?? "Card"
				}
				textOf={({ width, height }) => `${Math.round(width * 100)} × ${Math.round(height * 100)}%`}
				sampleOf={(card) => <ReadoutCardSample card={card} colors={colors} />}
				onItemsChange={(next) => withCards(false, next)}
			/>

			{!readouts.dealsCards && (
				<BackToAuto
					hint="Drops these and lets the style and the seed lay cards out again."
					onClick={() => withCards(true, [])}
				/>
			)}
		</>
	);
};

/** The scenes of ASCII, and the settings of the one picked. */
const AsciiScenes = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { ascii, colors } = settings;
	const withScenes = (dealsScenes: boolean, scenes: TAsciiScene[]) =>
		rest.onChange({ ascii: { ...ascii, dealsScenes, scenes } });

	return (
		<>
			<PlacedRows
				{...rest}
				keyOf={ascii.dealsScenes ? () => null : rest.keyOf}
				items={asciiScenesIn(settings)}
				path="ascii.scenes"
				itemSettings={ASCII_SCENE_SETTINGS}
				hint="Puts one more scene in the picture."
				nameOf={({ scene }) =>
					ASCII_SCENE_NAMES.find(({ value }) => value === scene)?.label ?? "Scene"
				}
				textOf={({ size }) => `${Math.round(size * 100)}%`}
				sampleOf={({ size }) => <AsciiSceneSample size={size} colors={colors} />}
				onItemsChange={(scenes) => withScenes(false, scenes)}
			/>

			{!ascii.dealsScenes && (
				<BackToAuto
					hint="Drops these and lets the style say what it's of again."
					onClick={() => withScenes(true, [])}
				/>
			)}
		</>
	);
};

/** The pieces of Glass lights, and the settings of the one picked. */
const GlassLights = ({ settings, picture, ...rest }: IOrbsProps) => {
	const { colors, glassLights } = settings;
	const withPieces = (dealsPieces: boolean, pieces: TGlassLight[]) =>
		rest.onChange({ glassLights: { ...glassLights, dealsPieces, pieces } });
	const shapeOf = (one: TGlassLight) =>
		glassShapeOf(one, { shape: glassLights.shape, seed: settings.seed });

	return (
		<>
			<PlacedRows
				{...rest}
				// The seed's own can't be keyframed: they're no settings until one is changed.
				keyOf={glassLights.dealsPieces ? () => null : rest.keyOf}
				items={glassLightsAt(settings, picture)}
				path="glassLights.pieces"
				itemSettings={GLASS_LIGHT_SETTINGS}
				hint="Puts one more piece of glass in the picture."
				nameOf={(one) => GLASS_SHAPE_NAMES[shapeOf(one)]}
				textOf={({ size }) => `${Math.round(size * 100)}%`}
				sampleOf={(one) => <GlassLightSample piece={one} shape={shapeOf(one)} colors={colors} />}
				onItemsChange={(pieces) => withPieces(false, pieces)}
			/>

			{!glassLights.dealsPieces && (
				<BackToAuto
					hint="Drops these and lets the seed place the glass again."
					onClick={() => withPieces(true, [])}
				/>
			)}
		</>
	);
};

/** The rows of Light bars, and the settings of the one picked. */
const LightRows = ({ settings, picture, ...rest }: IOrbsProps) => {
	const { colors, lightBars } = settings;
	const withRows = (dealsRows: boolean, rows: TLightRow[]) =>
		rest.onChange({ lightBars: { ...lightBars, dealsRows, rows } });

	return (
		<>
			<PlacedRows
				{...rest}
				// The seed's own can't be keyframed: they're no settings until one is changed.
				keyOf={lightBars.dealsRows ? () => null : rest.keyOf}
				items={lightRowsAt(settings, picture)}
				path="lightBars.rows"
				itemSettings={LIGHT_ROW_SETTINGS}
				hint="Puts one more row of light in the picture."
				nameOf={({ shape }) => LIGHT_SHAPE_NAMES[shape]}
				textOf={({ layout }) => LIGHT_LAYOUT_NAMES[layout]}
				sampleOf={(row) => <LightRowSample row={row} colors={colors} />}
				onItemsChange={(rows) => withRows(false, rows)}
			/>

			{!lightBars.dealsRows && (
				<BackToAuto
					hint="Drops these and lets the seed lay the rows out again."
					onClick={() => withRows(true, [])}
				/>
			)}
		</>
	);
};

/** What Split color draws, as a list, and the settings of the one picked. */
const SplitFigures = ({ settings, picture, ...rest }: IOrbsProps) => {
	const { colors, split } = settings;
	const withFigures = (dealsFigures: boolean, figures: TSplitFigure[]) =>
		rest.onChange({ split: { ...split, dealsFigures, figures } });

	return (
		<>
			<PlacedRows
				{...rest}
				// The seed's own can't be keyframed: they're no settings until one is changed.
				keyOf={split.dealsFigures ? () => null : rest.keyOf}
				items={splitFiguresIn(settings, picture)}
				path="split.figures"
				itemSettings={SPLIT_FIGURE_SETTINGS}
				hint="Puts one more figure in the picture."
				nameOf={({ figure }) => SPLIT_FIGURE_NAMES[figure]}
				textOf={({ figure, letter, size }) =>
					`${figure === "letter" ? `${letter}, ` : ""}${inPercent(size)}% tall`
				}
				sampleOf={({ figure }) => <SplitFigureSample figure={figure} colors={colors} />}
				onItemsChange={(figures) => withFigures(false, figures)}
			/>

			{!split.dealsFigures && (
				<BackToAuto
					hint="Drops these and lets the seed pick the figure again."
					onClick={() => withFigures(true, [])}
				/>
			)}
		</>
	);
};

/** The bands of light on a screen, as a list, and the settings of the one picked. */
const ScreenBands = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, scanlines } = settings;

	return (
		<PlacedRows
			{...rest}
			items={scanlines.bands}
			path="scanlines.bands"
			itemSettings={SCREEN_BAND_SETTINGS}
			hint="Puts one more band of light over the screen."
			nameOf={() => "Band"}
			textOf={({ height, strength }) =>
				`${inPercent(height)}% tall, ${strength < 0 ? "dark" : "light"}`
			}
			sampleOf={() => <LineSample path="M3 5H25M3 8H25M3 9H25M3 10H25M3 11H25" colors={colors} />}
			onItemsChange={(bands) => rest.onChange({ scanlines: { ...scanlines, bands } })}
		/>
	);
};

/** The rows of a screen that went wrong, as a list, and the settings of the one picked. */
const ScreenFaults = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, scanlines } = settings;

	return (
		<PlacedRows
			{...rest}
			items={scanlines.faults}
			path="scanlines.faults"
			itemSettings={SCREEN_FAULT_SETTINGS}
			hint="Spoils a few more rows of the screen."
			nameOf={() => "Fault"}
			textOf={({ height, slide }) => `${inPercent(height)}% tall, slid ${inPercent(slide)}%`}
			sampleOf={() => <LineSample path="M4 3H18M4 6H18M10 9H24M7 12H21" colors={colors} />}
			onItemsChange={(faults) => rest.onChange({ scanlines: { ...scanlines, faults } })}
		/>
	);
};

/** What's left of earlier pictures on a screen, as a list, and the settings of the one picked. */
const ScreenGhosts = ({ settings, ...rest }: TUnplacedProps) => {
	const { colors, scanlines } = settings;

	return (
		<PlacedRows
			{...rest}
			list={ghostListOf(settings)}
			items={scanlines.ghosts}
			whole={settings}
			path="scanlines.ghosts"
			itemSettings={SCREEN_GHOST_SETTINGS}
			hint="Leaves one more earlier picture on the screen, fading."
			nameOf={() => "Ghost"}
			textOf={({ strength }) => `${inPercent(strength)}% bright`}
			sampleOf={() => <LineSample path="M9 3H17V11H9ZM12 5H20V13H12Z" colors={colors} />}
			onItemsChange={(ghosts) => rest.onChange({ scanlines: { ...scanlines, ghosts } })}
		/>
	);
};

/** The strokes of a cell, the colors' own or somebody's, as a list, and the settings of the one picked. */
const CellStrokes = ({ settings, ...rest }: TUnplacedProps) => {
	const { colors, scanlines } = settings;
	const withStrokes = (strokes: TScanlinesStroke[]) =>
		rest.onChange({ scanlines: { ...scanlines, strokes } });
	const isAuto = scanlines.strokes.length === 0;
	const strokes = strokesIn(settings);
	/** The color a stroke has by its place, where it has none of its own. */
	const autoColorOf = ({ id }: TScanlinesStroke) => {
		const at = strokes.findIndex((one) => one.id === id);

		return colors[1 + (at % Math.max(colors.length - 1, 1))] ?? colors[0];
	};

	return (
		<>
			<PlacedRows
				{...rest}
				list={strokeListOf(settings)}
				keyOf={isAuto ? () => null : rest.keyOf}
				items={strokes}
				path="scanlines.strokes"
				itemSettings={SCREEN_STROKE_SETTINGS}
				autoColorOf={autoColorOf}
				hint="Gives each cell one more stroke."
				nameOf={() => "Stroke"}
				textOf={({ width, drop }) => `${inPercent(width)}% wide, ${inPercent(drop)}% lower`}
				sampleOf={(stroke) => (
					<LineSample
						path={`M${8 + stroke.x * 12} 2V14`}
						colors={colors}
						ink={stroke.color ?? autoColorOf(stroke)}
					/>
				)}
				onItemsChange={withStrokes}
			/>

			{!isAuto && (
				<BackToAuto
					hint="Drops these and gives each cell a stroke of each of the pattern's colors again."
					onClick={() => withStrokes([])}
				/>
			)}
		</>
	);
};

/** The lists of things placed on the picture that every kind with them shows alike. */
const PLACED_LISTS = {
	forms: EngravingForms,
	engravingLights: EngravingLights,
	landforms: Landforms,
	waves: LineWaves,
	orbs: Orbs,
	shapes: LineShapes,
	cityPlaces: CityPlaces,
	tunnels: Tunnels,
	warps: Warps,
	things: PixelThings,
	voices: Sounds,
	rosettes: Rosettes,
	ribbons: Ribbons,
	plants: Plants,
	pictures: ScreenPictures,
	bands: ScreenBands,
	faults: ScreenFaults,
	figures: SplitFigures,
	lightRows: LightRows,
	glassLights: GlassLights,
	asciiScenes: AsciiScenes,
	readoutCards: ReadoutCards,
	figureCards: FigureCards,
	coralPieces: CoralPieces,
	mapPieces: MapPieces,
	circuitParts: CircuitParts,
	turingPlaces: TuringPlaces,
};

/** Where a line goes with another hotspot at one end; its other end picked there, the two change places. */
const withEnd = (pointIds: string[], end: number, id: string) =>
	pointIds.map((one, i) => (i === end ? id : one === id ? pointIds[end] : one));

/** The lines drawn from one placed hotspot to another, and the settings of the one picked. */
const Connections = ({ heat, keyOf, onChange }: IHeatListProps) => {
	const { points, connections } = heat;
	const [pickedId, setPickedId] = useState<string | null>(null);
	const picked = connections.find((one) => one.id === pickedId) ?? connections.at(-1);
	const change = (next: TConnection) =>
		onChange({ ...heat, connections: withItem(connections, next) });
	const placeOf = (id: string) => points.findIndex((point) => point.id === id) + 1;
	const ends = points.map((point, place) => ({
		value: point.id,
		label: `Hotspot ${place + 1} (${inPercent(point.x)}%, ${inPercent(point.y)}%)`,
	}));
	const routeNameOf = (route: string) => {
		const [setting] = CONNECTION_SETTINGS;

		return setting.type === "choice"
			? setting.options.find((option) => option.value === route)?.label.toLowerCase()
			: route;
	};
	const addButton = (
		<Button
			size="sm"
			icon="plus"
			disabled={points.length < 2 || connections.length >= MOST_CONNECTIONS}
			disabledReason={
				points.length < 2 ? "Add two hotspots first" : `${MOST_CONNECTIONS} connections at most`
			}
			onClick={() => {
				const added = newConnection(points, connections);
				onChange({ ...heat, connections: [...connections, added] });
				setPickedId(added.id);
			}}
		>
			Add connection
		</Button>
	);

	return (
		<PickList
			keywords={connections.length === 0 ? "from to route" : ""}
			add={
				points.length < 2 ? (
					addButton
				) : (
					<Tooltip label="Draws a line from one placed hotspot to another, on top of the paths. Set Paths to 0 to have these alone.">
						{addButton}
					</Tooltip>
				)
			}
		>
			{connections.map((one, place) => {
				const stops = points.length > 0 ? one.pointIds.map(placeOf) : [];

				return (
					<OwnedFields
						key={one.id}
						name={`Connection ${place + 1}`}
						owner={
							<PickRow
								name={`Connection ${place + 1}`}
								sample={
									<span className={styles.hotspotChip}>
										<svg className={styles.connectionSample} viewBox="0 0 28 16" aria-hidden="true">
											<polyline
												points={stops
													.filter((stop) => stop > 0)
													.map((stop) => points[stop - 1])
													.map(({ x, y }) => `${3 + x * 22},${2.5 + y * 11}`)
													.join(" ")}
											/>
										</svg>
									</span>
								}
								text={`${stops.join(" to ")} · ${routeNameOf(one.route)}`}
								isPicked={one === picked}
								onPick={() => setPickedId(one.id)}
								onRemove={() =>
									onChange({ ...heat, connections: connections.filter((other) => other !== one) })
								}
							/>
						}
					>
						{one === picked && (
							<>
								<SelectField
									label="From"
									hint="Where it starts, and its pulses with it."
									value={picked.pointIds[0]}
									options={ends}
									onChange={(id) =>
										change({ ...picked, pointIds: withEnd(picked.pointIds, 0, id) })
									}
								/>

								<SelectField
									label="To"
									hint="Where it ends."
									value={picked.pointIds.at(-1) ?? ""}
									options={ends}
									onChange={(id) =>
										change({
											...picked,
											pointIds: withEnd(picked.pointIds, picked.pointIds.length - 1, id),
										})
									}
								/>

								<ItemFields
									name={`connection ${connections.indexOf(picked) + 1}`}
									path="heat.connections"
									item={picked}
									settings={CONNECTION_SETTINGS}
									keyOf={keyOf}
									onChange={change}
								/>
							</>
						)}
					</OwnedFields>
				);
			})}
		</PickList>
	);
};

/** How large a motif is in its row's picture, in px. */
const SAMPLE_SIZE = 20;

/** Motifs' lines round their middle, each worked out once: a list of them is redrawn as a slider moves. */
const samplePaths = new Map<TChosenMotif["motif"], string>();

const samplePathOf = (id: TChosenMotif["motif"]) => {
	const known = samplePaths.get(id);

	if (known !== undefined) {
		return known;
	}

	const { repeat, lines } = motifOf(id, 1);
	const [u, v] = repeat;
	const steps = [-3, -2, -1, 0, 1, 2, 3];
	const path = steps
		.flatMap((i) => steps.map((j) => [u[0] * i + v[0] * j, u[1] * i + v[1] * j]))
		.flatMap(([x, y]) => lines.map(({ spots }) => spots.map((at) => [at[0] + x, at[1] + y])))
		// Only what the picture shows of it, whichever way it's turned.
		.filter((spots) => spots.some(([x, y]) => Math.hypot(x, y) < 1.4))
		.map(
			(spots) =>
				`M${spots.map((at) => at.map((one) => (one * SAMPLE_SIZE).toFixed(1)).join(" ")).join("L")}`,
		)
		.join("");
	samplePaths.set(id, path);

	return path;
};

/** A chosen motif as its row shows it: in lines instead of stitches, turned as it's sewn. */
const MotifSample = ({ motif, turn }: Pick<TChosenMotif, "motif" | "turn">) => (
	<span className={styles.hotspotChip}>
		<svg className={styles.motifSample} viewBox="-14 -8 28 16" aria-hidden="true">
			<path d={samplePathOf(motif)} transform={`rotate(${turn})`} />
		</svg>
	</span>
);

interface IMotifsProps {
	settings: TPatternSettings;
	keyOf: (path: string, name: string) => ReactNode;
	onChange: (motifs: TChosenMotif[]) => void;
}

/** The motifs chosen for the pieces of a patchwork, as a list, and the settings of the one picked. */
const Motifs = ({ settings, keyOf, onChange }: IMotifsProps) => {
	const { motifs } = settings.sashiko;
	const [pickedId, setPickedId] = useState<string | null>(null);
	const picked = motifs.find((one) => one.id === pickedId) ?? motifs.at(-1);
	const all = motifs.reduce((sum, one) => sum + one.share, 0);
	const nameOf = (id: string) => MOTIF_OPTIONS.find((one) => one.value === id)?.label ?? id;
	const textOf = ({ motif, share, scale }: TChosenMotif) =>
		[
			nameOf(motif),
			share === 0 ? "never" : `${Math.round((share / all) * 100)}% of pieces`,
			scale === 1 ? "" : `size ${inPercent(scale)}%`,
		]
			.filter(Boolean)
			.join(" · ");
	const isFull = motifs.length >= MOST_MOTIFS;
	const addButton = (
		<Button
			size="sm"
			icon="plus"
			disabled={isFull}
			disabledReason={`${MOST_MOTIFS} motifs at most`}
			onClick={() => {
				const added = newMotif(settings);
				onChange([...motifs, added]);
				setPickedId(added.id);
			}}
		>
			Add motif
		</Button>
	);

	return (
		<PickList
			keywords={motifs.length === 0 ? "motif share size turn" : ""}
			add={
				<>
					{isFull ? (
						addButton
					) : (
						<Tooltip label="Sews the pieces with the motifs you choose, in place of the style's own and those dealt beside it.">
							{addButton}
						</Tooltip>
					)}

					{motifs.length > 0 ? (
						<Button size="sm" icon="reset" onClick={() => onChange([])}>
							Back to dealt
						</Button>
					) : (
						<Tooltip label="Lists the motifs it's dealt now, to take some out or change them. The pieces are dealt out anew.">
							<Button
								size="sm"
								icon="dice"
								onClick={() => {
									const dealt = dealtAsChosen(settings);
									onChange(dealt);
									setPickedId(dealt[0].id);
								}}
							>
								List dealt
							</Button>
						</Tooltip>
					)}
				</>
			}
		>
			{motifs.map((one, place) => (
				<OwnedFields
					key={one.id}
					name={`Motif ${place + 1}`}
					owner={
						<PickRow
							name={`Motif ${place + 1}`}
							sample={<MotifSample motif={one.motif} turn={settings.angle + one.turn} />}
							text={textOf(one)}
							isPicked={one === picked}
							onPick={() => setPickedId(one.id)}
							onRemove={() => onChange(motifs.filter((other) => other !== one))}
						/>
					}
				>
					{one === picked && (
						<ItemFields
							name={`motif ${place + 1}`}
							path="sashiko.motifs"
							item={picked}
							settings={MOTIF_SETTINGS}
							keyOf={keyOf}
							onChange={(next) => onChange(withItem(motifs, next))}
						/>
					)}
				</OwnedFields>
			))}
		</PickList>
	);
};

/** Whether a setting is the mirror switch of the stripes that run one way. */
const isMirrorOf = (path: string, way: "warp" | "weft") =>
	path === (way === "warp" ? "weave.mirrorsWarpStripes" : "weave.mirrorsWeftStripes");

interface IWeaveStripesProps {
	/** The strands that run down, or those that run across. */
	way: "warp" | "weft";
	settings: TPatternSettings;
	keyOf: (path: string, name: string) => ReactNode;
	/** The switch that has them run back again. */
	mirror: ReactNode;
	onChange: (weave: Partial<TPatternSettings["weave"]>) => void;
}

/** The stripes a weave's strands lie in, in order, and the settings of the one picked. */
const WeaveStripes = ({ way, settings, keyOf, mirror, onChange }: IWeaveStripesProps) => {
	const { colors, weave } = settings;
	const name = way === "warp" ? "Warp" : "Weft";
	const key = way === "warp" ? "warpStripes" : "weftStripes";
	const stripes = weave[key];
	const [pickedId, setPickedId] = useState<string | null>(null);
	const picked = stripes.find((one) => one.id === pickedId) ?? stripes.at(-1);
	const isFull = stripes.length >= MOST_STRIPES;
	const put = (next: TWeaveStripe[]) => onChange({ [key]: next });
	// As the number is drawn: one past the last starts over, after the background.
	const colorNumberOf = ({ colorNumber }: TWeaveStripe) =>
		colorNumber === 1 || colors.length === 1 ? 1 : 2 + ((colorNumber - 2) % (colors.length - 1));
	const textOf = (one: TWeaveStripe) =>
		[
			`${one.strandCount} ${one.strandCount === 1 ? "strand" : "strands"}`,
			`color ${colorNumberOf(one)}`,
			one.widthScale === 1 ? "" : `width ${inPercent(one.widthScale)}%`,
			one.finish.enabled ? "own finish" : "",
		]
			.filter(Boolean)
			.join(" · ");
	const fields = STRIPE_SETTINGS.filter((one) => one.path !== "colorNumber").map((one) =>
		one.path === "widthScale" && !hasDraft(settings.variant)
			? { ...one, whyOff: () => "Cane and Hexagonal have strands of one width." }
			: one,
	);
	const dealt = stripes.length > 0 ? "" : dealtStripes(settings, way === "warp" ? 0 : 1);
	const isWarps =
		way === "weft" &&
		stripes.length === 0 &&
		weave.warpStripes.length > 0 &&
		weave.weftOrder === "same" &&
		!weave.splitsColors;

	return (
		<PickList
			label={name}
			hint={
				way === "warp"
					? "The strands that run down as stripes, over and over from the middle, in place of what Warp colors deals: write your own tartan."
					: isWarps
						? "The strands that run across. They take the warp's stripes until they have some of their own."
						: "The strands that run across as stripes, over and over from the middle, in place of what Weft colors deals."
			}
			keywords={stripes.length === 0 ? "stripe strands color width finish" : ""}
			add={
				<>
					{stripes.length > 0 ? (
						<Button size="sm" icon="reset" onClick={() => put([])}>
							Back to dealt
						</Button>
					) : (
						<Button
							size="sm"
							icon="dice"
							disabled={typeof dealt === "string"}
							disabledReason={typeof dealt === "string" ? dealt : undefined}
							onClick={() => {
								if (typeof dealt !== "string") {
									onChange({
										[key]: dealt.stripes,
										[way === "warp" ? "mirrorsWarpStripes" : "mirrorsWeftStripes"]:
											dealt.isMirrored,
									});
									setPickedId(dealt.stripes[0].id);
								}
							}}
						>
							List dealt
						</Button>
					)}

					<IconButton
						size="sm"
						icon="plus"
						label={isFull ? `${MOST_STRIPES} stripes at most` : `Add ${way} stripe`}
						disabled={isFull}
						onClick={() => {
							const added = newStripe(stripes, freeIdIn(stripes, "t"), colors.length);
							put([...stripes, added]);
							setPickedId(added.id);
						}}
					/>
				</>
			}
		>
			{stripes.map((one, place) => (
				<div key={one.id} data-grip-row>
					<OwnedFields
						name={`${name} stripe ${place + 1}`}
						owner={
							<PickRow
								name={`${name} stripe ${place + 1}`}
								sample={
									<span
										className={styles.stripeChip}
										style={{ "--bar-width": `${one.widthScale * 4}px` } as CSSProperties}
									>
										{Array.from({ length: Math.min(one.strandCount, 6) }, (_, n) => (
											<span
												// biome-ignore lint/suspicious/noArrayIndexKey: the bars are all alike
												key={n}
												style={{ background: colors[colorNumberOf(one) - 1] }}
											/>
										))}
									</span>
								}
								text={textOf(one)}
								isPicked={one === picked}
								grip={
									<RowGrip
										index={place}
										count={stripes.length}
										itemName={`${way} stripe`}
										onMove={(from, to) => put(movedIn(stripes, from, to))}
									/>
								}
								onPick={() => setPickedId(one.id)}
								onRemove={() => put(stripes.filter((other) => other !== one))}
							/>
						}
					>
						{one === picked && (
							<>
								<Field label="Color" hint={STRIPE_SETTINGS[0].hint}>
									<div className={styles.stripeColors}>
										{colors.map((color, index) => (
											<ColorSwatch
												// biome-ignore lint/suspicious/noArrayIndexKey: two of the colours can be alike
												key={index}
												color={color}
												label={index === 0 ? "Color 1, the background" : `Color ${index + 1}`}
												isSelected={colorNumberOf(picked) === index + 1}
												onClick={() =>
													put(withItem(stripes, { ...picked, colorNumber: index + 1 }))
												}
											/>
										))}
									</div>
								</Field>

								<ItemFields
									name={`${way} stripe ${place + 1}`}
									path={`weave.${key}`}
									item={picked}
									settings={fields}
									keyOf={keyOf}
									onChange={(next) => put(withItem(stripes, next))}
								/>
							</>
						)}
					</OwnedFields>
				</div>
			))}

			{stripes.length > 0 && mirror}
		</PickList>
	);
};

/** Each shape an area comes in, as its row shows it: 28 by 16. */
const AREA_SAMPLES: Record<TWeaveArea["shape"], string> = {
	border: "M0 0H28V16H0ZM4 4V12H24V4Z",
	down: "M4 0H8V16H4ZM12 0H16V16H12ZM20 0H24V16H20Z",
	across: "M0 2H28V6H0ZM0 10H28V14H0Z",
	squares: "M4 2H8V6H4ZM12 2H16V6H12ZM20 2H24V6H20ZM4 10H8V14H4ZM12 10H16V14H12ZM20 10H24V14H20Z",
	checks: "M0 0H7V8H0ZM14 0H21V8H14ZM7 8H14V16H7ZM21 8H28V16H21Z",
	diamonds: "M7 2L13 8L7 14L1 8ZM21 2L27 8L21 14L15 8Z",
};

interface IWeaveAreasProps {
	settings: TPatternSettings;
	keyOf: (path: string, name: string) => ReactNode;
	onChange: (areas: TWeaveArea[]) => void;
}

/** The areas of a weave woven another way than the rest, the last on top, and the settings of the one picked. */
const WeaveAreas = ({ settings, keyOf, onChange }: IWeaveAreasProps) => {
	const { areas } = settings.weave;
	const [pickedId, setPickedId] = useState<string | null>(null);
	const picked = areas.find((one) => one.id === pickedId) ?? areas.at(-1);
	const isWoven = hasDraft(settings.variant);
	const whyNot = "Cane and Hexagonal have one structure all over: pick another style.";
	const nameOf = (path: string, value: string) => {
		const setting = AREA_SETTINGS.find((one) => one.path === path);

		return setting?.type === "choice"
			? (setting.options.find((option) => option.value === value)?.label ?? value)
			: value;
	};
	const fields = isWoven
		? AREA_SETTINGS
		: AREA_SETTINGS.map((one) => ({ ...one, whyOff: () => whyNot }));
	const isFull = areas.length >= MOST_AREAS;
	const addButton = (
		<Button
			size="sm"
			icon="plus"
			disabled={isFull || !isWoven}
			disabledReason={isWoven ? `${MOST_AREAS} areas at most` : whyNot}
			onClick={() => {
				const added = newArea(settings);
				onChange([...areas, added]);
				setPickedId(added.id);
			}}
		>
			Add area
		</Button>
	);

	return (
		<PickList
			keywords={areas.length === 0 ? "shape width spacing offset style" : ""}
			add={
				isFull || !isWoven ? (
					addButton
				) : (
					<Tooltip label="Weaves a part of the cloth another way: a border round it, bands, checks or diamonds.">
						{addButton}
					</Tooltip>
				)
			}
		>
			{areas.map((one, place) => (
				<div key={one.id} data-grip-row>
					<OwnedFields
						name={`Area ${place + 1}`}
						owner={
							<PickRow
								name={`Area ${place + 1}`}
								sample={
									<span className={styles.hotspotChip}>
										<svg className={styles.areaSample} viewBox="0 0 28 16" aria-hidden="true">
											<path d={AREA_SAMPLES[one.shape]} fillRule="evenodd" />
										</svg>
									</span>
								}
								text={`${nameOf("shape", one.shape)} · ${nameOf("style", one.style)} · ${one.strandCount} wide`}
								isPicked={one === picked}
								grip={
									<RowGrip
										index={place}
										count={areas.length}
										itemName="area"
										onMove={(from, to) => onChange(movedIn(areas, from, to))}
									/>
								}
								onPick={() => setPickedId(one.id)}
								onRemove={() => onChange(areas.filter((other) => other !== one))}
							/>
						}
					>
						{one === picked && (
							<>
								<ItemFields
									name={`area ${place + 1}`}
									path="weave.areas"
									item={picked}
									settings={fields}
									keyOf={keyOf}
									onChange={(next) => onChange(withItem(areas, next))}
								/>

								<WeaveDraft
									key={one.id}
									style={{ id: picked.style, name: nameOf("style", picked.style) }}
									settings={picked}
									disabledReason={isWoven ? undefined : whyNot}
									onChange={(ownDraft) =>
										onChange(withItem(areas, { ...picked, style: "own", ownDraft }))
									}
								/>
							</>
						)}
					</OwnedFields>
				</div>
			))}
		</PickList>
	);
};
const SETTINGS_MODES: { value: TPatternSettingsMode; label: string }[] = [
	{ value: "simple", label: "Simple" },
	{ value: "all", label: "All" },
	{ value: "animate", label: "Animate" },
];

/** With every setting there: what the pattern editor shows. */
export type TFullSettingsMode = Exclude<TPatternSettingsMode, "simple">;

interface IColumnHeadProps {
	/** Undo and Redo are in it as well, so the throws give up some of their width. */
	hasUndo?: boolean;
	/** Under its row and pinned with it: what the throws leave alone. */
	under?: ReactNode;
	children: ReactNode;
}

/**
 * The column's header, pinned at its top as it scrolls: what throws the pattern (Randomize,
 * Remix, Shuffle and Reset; a grid's Randomize all). Above the settings, not in any group of them,
 * since it changes every one; the picture's size isn't in the column, so nothing above it can
 * look as if it's thrown too.
 */
export const ColumnHead = ({ hasUndo = false, under, children }: IColumnHeadProps) => (
	<div className={styles.head} data-with-undo={hasUndo ? "" : undefined}>
		<div className={styles.throws}>{children}</div>

		{under}
	</div>
);

interface IThrowsProps {
	/** For a grid's tiles all at once: "Randomize all" and the like. */
	isForAll?: boolean;
	onRandomize: () => void;
	onRemix: () => void;
	onShuffle: () => void;
	/** Left out where there's no starting point to go back to (a grid). */
	onReset?: () => void;
	/** Undo and Redo, where there's no bar for them (the dialog, or the page on a phone). */
	undo?: IUndoButtonsProps;
	/** The seed Shuffle steps, typed in a popup a right-click on Shuffle opens (one pattern's). */
	seed?: ISeedProps;
	/** A search over every setting, its magnifier at the end of the row (one pattern's). */
	search?: ISettingsSearch;
	/** The pattern the holds under the row are of (one pattern's: a grid has none). */
	settings?: TPatternSettings;
}

/** What's typed into the settings' search, and where it goes. */
interface ISettingsSearch {
	query: string;
	onQuery: (query: string) => void;
}

/** A seed to type, as the Seed field takes it. */
interface ISeedProps {
	value: number;
	onChange: (seed: number) => void;
	word: ISeedWord;
}

/** What the Seed field says, wherever it shows. */
const SEED_HINT =
	"Any word or number. The same one always gives the same pattern, so you can share it or come back to it.";

/**
 * Shuffle, which steps the seed; with a seed to type, a right-click on it (a long press where
 * that's what a right-click is) opens the Seed field in a popup, a quicker way to a seed than
 * showing All.
 */
const ShuffleButton = ({
	isForAll,
	onShuffle,
	seed,
}: {
	isForAll: boolean;
	onShuffle: () => void;
	seed?: ISeedProps;
}) => {
	const anchor = useRef<HTMLButtonElement>(null);
	const [isTyping, setIsTyping] = useState(false);
	const label = isForAll
		? "Shuffle all: the same settings, arranged anew in every tile"
		: `Shuffle: the same settings, arranged anew${seed ? ". Right-click to type a seed" : ""}`;

	return (
		<>
			<IconButton
				ref={anchor}
				icon="dice"
				label={label}
				size="sm"
				onClick={onShuffle}
				data-tour="shuffle"
				onContextMenu={
					seed &&
					((event) => {
						event.preventDefault();
						setIsTyping(true);
					})
				}
			/>

			{seed && (
				<Popover
					anchor={anchor}
					open={isTyping}
					onOpenChange={setIsTyping}
					label="Seed"
					align="end"
				>
					<div className={styles.seedPopup}>
						<SeedField hint={SEED_HINT} {...seed} />
					</div>
				</Popover>
			)}
		</>
	);
};

/**
 * The throws, in the column's header: Randomize (a new kind too), Remix (the same kind),
 * Shuffle (the same settings) and Reset, for one pattern or every tile of a grid alike.
 */
export const Throws = ({
	isForAll = false,
	onRandomize,
	onRemix,
	onShuffle,
	onReset,
	undo,
	seed,
	search,
	settings,
}: IThrowsProps) => {
	// What's held goes for one pattern's throws, and shows in what each says it does.
	const held = useHeld();
	const kept = isForAll ? null : heldWords(held);
	const keptByRemix = isForAll ? null : heldWords({ ...held, kind: false });
	const [isSearching, setSearching] = useState(false);
	const box = useRef<HTMLInputElement>(null);
	// The box takes the keyboard as soon as it's drawn in the row's place.
	useEffect(() => {
		if (isSearching) {
			box.current?.focus();
		}
	}, [isSearching]);
	const holds = <HoldButtons settings={isForAll ? undefined : settings} />;

	// Searching, the box takes the row; left empty, it gives the row back to the throws. The holds
	// stay under both: were the header to grow as the box is left, what's pressed under it would move
	// away before the press is let go, and the click be lost.
	if (search && (isSearching || search.query !== "")) {
		return (
			<div
				className={styles.head}
				onBlur={() => {
					if (search.query === "") {
						setSearching(false);
					}
				}}
			>
				<SearchField
					label="Search settings"
					placeholder="Search every setting"
					value={search.query}
					inputRef={box}
					onChange={search.onQuery}
				/>

				{holds}
			</div>
		);
	}

	return (
		<ColumnHead hasUndo={!!undo} under={holds}>
			<Tooltip
				label={
					kept
						? `A new pattern that keeps its ${kept}`
						: `${isForAll ? "A whole new pattern in every tile" : "A whole new pattern"}: its kind, its colors and every setting`
				}
			>
				<Button size="sm" icon="wand" block onClick={onRandomize} data-tour="randomize">
					{isForAll ? (
						"Randomize all"
					) : (
						<>
							{/* Short where the row has no room for the whole word. */}
							<span className={styles.long}>Randomize</span>

							<span className={styles.short}>Random</span>
						</>
					)}
				</Button>
			</Tooltip>

			<Tooltip
				label={
					isForAll
						? "New colors, style and settings for every tile, each keeping its kind"
						: keptByRemix
							? `Another take on this kind that keeps its ${keptByRemix}`
							: "New colors, style and settings for this kind"
				}
			>
				<Button size="sm" icon="palette" block onClick={onRemix} data-tour="remix">
					{isForAll ? "Remix all" : "Remix"}
				</Button>
			</Tooltip>

			<ShuffleButton isForAll={isForAll} onShuffle={onShuffle} seed={seed} />

			{onReset && (
				<IconButton
					icon="reset"
					label={
						kept
							? "Reset to the starting settings and hold nothing, keeping the kind"
							: "Reset to the starting settings, keeping the kind"
					}
					size="sm"
					onClick={onReset}
				/>
			)}

			{undo && <UndoButtons {...undo} size="sm" />}

			{search && (
				<IconButton
					icon="search"
					label="Search every setting"
					size="sm"
					onClick={() => setSearching(true)}
				/>
			)}
		</ColumnHead>
	);
};

interface ISettingsShownProps {
	value: TPatternSettingsMode;
	onChange: (mode: TPatternSettingsMode) => void;
	/** Whether there's a Simple to pick; else it's All or Animate. */
	hasSimple?: boolean;
	/** What's changed under All that Simple doesn't show, which marks All (`changedUnderAll()`). */
	hiddenChanges?: string[];
	/** How many settings All adds (`settingsUnderAll()`), said beside the switch under Simple. */
	moreCount?: number;
	/** Why there's nothing to choose between right now (a grid with no tile picked). */
	disabledReason?: string;
	/** Searched: what's found is open whatever its fold, so there's nothing to fold. */
	isSearched?: boolean;
	/** Why Animate can't be picked here (nothing moves), when it can't. */
	animateOff?: string;
}

/**
 * The column's footer, pinned at its bottom: which settings the column lists, Simple, All or
 * Animate.
 * It's the column's own choice, so it's in the column's frame, in reach however long All is.
 */
export const SettingsShown = ({
	value,
	onChange,
	hasSimple = false,
	hiddenChanges = [],
	moreCount,
	disabledReason,
	isSearched = false,
	animateOff,
}: ISettingsShownProps) => {
	const strip = (
		<Segmented
			size="sm"
			label="Settings shown"
			value={value}
			disabled={disabledReason !== undefined}
			options={SETTINGS_MODES.filter((one) => hasSimple || one.value !== "simple").map((one) =>
				one.value === "all"
					? {
							...one,
							isMarked: value === "simple" && hiddenChanges.length > 0,
							markLabel: `Changed under All: ${hiddenChanges.join(", ")}`,
						}
					: one.value === "animate"
						? { ...one, disabled: !!animateOff, disabledReason: animateOff }
						: one,
			)}
			onChange={onChange}
		/>
	);

	return (
		<BottomBar
			className={styles.foot}
			start={
				value === "simple" || disabledReason || isSearched ? (
					<span className={styles.footLabel}>
						{disabledReason || isSearched || moreCount === undefined
							? "Settings"
							: `${moreCount} more settings under All`}
					</span>
				) : (
					<span className={styles.footAction}>
						<FoldAllButton />
					</span>
				)
			}
			end={
				disabledReason ? (
					<Tooltip label={disabledReason}>
						<span className={styles.refused}>{strip}</span>
					</Tooltip>
				) : (
					<Tooltip
						label={`${hasSimple ? "Simple shows the settings most patterns need, " : ""}All shows every one, and Animate every one with what moves it: speeds, the loop's length and keyframes.`}
					>
						<span data-tour="shown">{strip}</span>
					</Tooltip>
				)
			}
		/>
	);
};

/** How long a loop can be, in seconds. */
const LOOP_RANGE = { min: 1, max: 30 };

interface IMotionSettingsProps {
	moves: IPatternMoves;
	/** As they are at the playhead. */
	settings: TPatternSettings;
	/** Whether each preset's speed and amount, the loop's length and the motion settings show. */
	isAnimate: boolean;
	keyOf: (path: string, name: string) => ReactNode;
	onChange: (patch: Partial<TPatternSettings>) => void;
	/** Shows Animate, where the rest of what moves it is: from Simple and All. */
	onShowAnimate: () => void;
}

/**
 * How a pattern moves: Still or a preset, a click each (each greyed with why where it can't
 * move this pattern), and under All the loop's length and the settings made for motion, which
 * the presets keyframe and any diamond can too.
 */
const MotionSettings = ({
	moves,
	settings,
	isAnimate,
	keyOf,
	onChange,
	onShowAnimate,
}: IMotionSettingsProps) => {
	const { motion, base } = moves;
	const on = presetsOn(base, motion);
	const reasonOf = (id: string) =>
		PATTERN_MOTIONS.find((one) => one.id === id)?.whyOff(settings) ?? null;
	const setPreset = presetSetter(moves);

	return (
		<>
			<Searchable words={PRESET_WORDS}>
				<MotionPresets moves={moves} />
			</Searchable>

			{/* Each preset that's on, its speed and how far it goes. */}
			{isAnimate &&
				PATTERN_MOTIONS.filter((preset) => on.has(preset.id)).map((preset) => {
					const tune = on.get(preset.id) ?? startingTune(preset, base);
					const { amount } = preset;

					return (
						<Fragment key={preset.id}>
							<SliderField
								label={`${preset.name} speed`}
								hint="How many times it goes round in one loop."
								value={tune.speed}
								min={1}
								max={MOST_PRESET_SPEED}
								step={1}
								suffix="×"
								onChange={(speed) => setPreset(preset, { ...tune, speed })}
							/>

							{amount && (
								<SliderField
									label={amount.label}
									hint={amount.hint}
									value={amount.setting ? amount.setting.read(settings) : tune.amount}
									min={amount.min}
									max={amount.max}
									step={amount.step}
									suffix={amount.suffix}
									onChange={(value) =>
										amount.setting
											? onChange(amount.setting.write(value))
											: setPreset(preset, { ...tune, amount: value })
									}
								/>
							)}
						</Fragment>
					);
				})}

			{isAnimate && (
				<SliderField
					label="Loop length"
					hint={
						moves.loopLengthOff ??
						"How long it takes to move once round and come back to the start."
					}
					disabled={!!moves.loopLengthOff}
					value={motion.duration}
					min={LOOP_RANGE.min}
					max={LOOP_RANGE.max}
					step={0.5}
					suffix="s"
					onChange={(duration) => moves.onChange(withDuration(motion, duration))}
				/>
			)}

			{isAnimate && (
				<SliderField
					label="Dash offset"
					hint={
						reasonOf("march") ??
						"Where along the lines the dashes start, in dashes: 100% is one dash and gap on."
					}
					value={Math.round(settings.lineDashOffset * 100)}
					min={-200}
					max={200}
					step={1}
					suffix="%"
					disabled={!!reasonOf("march")}
					action={keyOf("lineDashOffset", "dash offset")}
					onChange={(value) => onChange({ lineDashOffset: value / 100 })}
				/>
			)}

			{isAnimate && (
				<SliderField
					label="Color offset"
					hint={
						reasonOf("cycle") ??
						"How far the colors have turned into each other: 100% is all the way round."
					}
					value={Math.round(settings.colorOffset * 100)}
					min={-200}
					max={200}
					step={1}
					suffix="%"
					disabled={!!reasonOf("cycle")}
					action={keyOf("colorOffset", "color offset")}
					onChange={(value) => onChange({ colorOffset: value / 100 })}
				/>
			)}

			{isAnimate && (
				<SliderField
					label="Drift"
					hint={
						reasonOf("drift") ??
						"How far the land it's drawn from has shifted: at 100% it's back where it started."
					}
					value={Math.round(settings.fieldShift * 100)}
					min={-200}
					max={200}
					step={1}
					suffix="%"
					disabled={!!reasonOf("drift")}
					action={keyOf("fieldShift", "drift")}
					onChange={(value) => onChange({ fieldShift: value / 100 })}
				/>
			)}

			{isAnimate && (
				<SliderField
					label="Flow"
					hint={
						reasonOf("flow") ??
						"How far what runs through the pattern has gone: at 100% it's back where it started."
					}
					value={Math.round(settings.flowShift * 100)}
					min={-200}
					max={200}
					step={1}
					suffix="%"
					disabled={!!reasonOf("flow")}
					action={keyOf("flowShift", "flow")}
					onChange={(value) => onChange({ flowShift: value / 100 })}
				/>
			)}

			{/* The way on to the rest, where the presets end: as Simple's own last line. */}
			{!isAnimate && (
				<div className={styles.motionMore}>
					<span>Want more than presets?</span>

					<Button size="sm" variant="ghost" onClick={onShowAnimate}>
						Show Animate
					</Button>
				</div>
			)}
		</>
	);
};

interface IPatternSettingsProps {
	settings: TPatternSettings;
	onChange: (settings: TPatternSettings) => void;
	/** Colours offered in the colour pickers. */
	swatches: string[];
	/** What its owner asks besides, under the kinds. */
	before?: ReactNode;
	/** And at the end. */
	after?: ReactNode;
	/** How the pattern moves, where it can (the patterns page): a Motion group and diamonds. */
	moves?: IPatternMoves;
	/** Hotspots, peaks and orbs can be placed on the picture itself (the patterns page). */
	places?: IPicturePlaces;
	/** Undo and Redo beside the throws, where there's no bar for them. */
	undo?: IUndoButtonsProps;
	/**
	 * The size of the picture it fills, or the box: of its tile, when it
	 * repeats.
	 */
	pictureSize?: { width: number; height: number };
	/** One tile of a grid, whose finishes are the whole picture's. */
	isTile?: boolean;
	/**
	 * Which settings show, and where a choice of others goes, for an owner with no Simple (the
	 * pattern editor, whose simple one is the generator); left out, they're this column's to keep.
	 */
	shown?: { mode: TFullSettingsMode; onChange: (mode: TFullSettingsMode) => void };
	/**
	 * Only the few fields that shape this kind the most, with no kinds, throws, colors or groups:
	 * the generator's settings, which has those of its own.
	 */
	isBasics?: boolean;
}

/**
 * Placing hotspots, peaks or orbs on the picture: which list's are being placed, if any, and which
 * one of each list is picked, here and there.
 */
export interface IPicturePlaces {
	placingIn: IPlacedList["id"] | null;
	onPlacingIn: (list: IPlacedList["id"] | null) => void;
	pickedIds: Partial<Record<IPlacedList["id"], string>>;
	onPick: (list: IPlacedList["id"], id: string) => void;
}

/**
 * A pattern's motion as its settings show it: the motion, the settings without it (`settings`
 * is then as they are at the playhead), the playhead, and where a changed motion goes.
 */
export interface IPatternMoves {
	motion: TPatternMotion;
	base: TPatternSettings;
	time: number;
	/**
	 * A new motion, and the settings too when they change with it (a setting that stops moving);
	 * `startsOver` when it's a whole new pattern to watch (an example), which waits at its start to be played.
	 */
	onChange: (motion: TPatternMotion, settings?: TPatternSettings, startsOver?: boolean) => void;
	/** Why the loop's length isn't set here (the editor's is the document's), when it isn't. */
	loopLengthOff?: string;
	/** Holds what plays while something covers it (the gallery of examples). */
	onHold?: (isHeld: boolean) => void;
}

/**
 * A pattern's settings as fields: one row of throws (Randomize, Remix and Shuffle, which keep
 * the kind, and Reset), the kinds as pictures to pick from, then what the kind picked goes by. The dialog
 * in the editor and the pattern page are both this.
 */
export const PatternSettings = ({
	settings,
	onChange,
	swatches: palette,
	before,
	after,
	moves,
	places,
	undo,
	pictureSize = PICTURE_SIZE,
	isTile = false,
	shown,
	isBasics = false,
}: IPatternSettingsProps) => {
	const kind = patternKindOf(settings.kind);
	const uses = (setting: TPatternSetting) => kind.uses.includes(setting);
	// Simple shows the kind's style and the few settings `simpleSettingsOf()` names; All, every one.
	const [ownMode, setOwnMode] = useState(readSettingsMode);
	const mode = isBasics ? "simple" : (shown?.mode ?? ownMode);
	// Searched, every setting is looked through whichever are shown, Simple's or not.
	const [query, setQuery] = useState("");
	const isSearched = query.trim() !== "";
	// Animate is All with what moves it; only where something can move.
	const isAll = isSearched || mode !== "simple";
	const isAnimate = (isSearched || mode === "animate") && !!moves;
	// Searched by a kind's name (or its family's), the kinds found, from every family.
	const foundKinds = isSearched
		? PATTERN_KINDS.filter((one) =>
				matchesFilter(`${one.name} ${familyNameOf(one.family)}`, query.trim().toLowerCase()),
			)
		: [];
	const foundKindsShown = foundKinds.length > 0 ? foundKinds : null;
	const seedWord = useSeedWord();
	const showMode = (next: TPatternSettingsMode) => {
		if (shown) {
			shown.onChange(next === "simple" ? "all" : next);

			return;
		}

		setOwnMode(next);
		rememberSettingsMode(next);
	};
	const simple = [...simpleSettingsOf(kind), ...(isBasics ? (["height", "stray"] as const) : [])];
	const shows = (setting: TPatternSetting) => uses(setting) && (isAll || simple.includes(setting));
	// Sizes a picture this large has no room for draw the same, so the slider doesn't offer them.
	const [leastSize, mostSize] = sizeRangeIn(settings, pictureSize);
	const sizeStep = kind.sizeStep ?? 1;
	const sizeHint = [
		kind.sizeHint ?? "How large a cell is.",
		...(leastSize > (kind.sizeRange ?? SIZE_LIMITS)[0]
			? [`In a picture this size it goes no finer than ${round(leastSize, 1)} px.`]
			: []),
	].join(" ");
	const isSetInUse = ({ colors }: IColorSet) => colors.join() === settings.colors.join();
	const anySets = colorSetsFor(kind.id);
	const isOwnColors = ![...(kind.colorSets ?? []), ...anySets].some(isSetInUse);
	// What the mark on All compares with: the settings as last thrown (Randomize, Remix, Reset) or
	// handed in from elsewhere (a link, another tile), so it marks what's been changed under All
	// since, not everything a throw set. Settings that aren't the ones last sent are from elsewhere.
	const since = useRef(settings);
	const sent = useRef(settings);

	if (settings !== sent.current) {
		// But for what's placed on the picture, which are changes like any made here.
		if (!places?.placingIn) {
			since.current = settings;
		}

		sent.current = settings;
	}

	const setSettings = (next: TPatternSettings) => {
		sent.current = next;
		onChange(next);
	};
	// A throw or an example is a new picture to look at, so placing things on the last one is done.
	const endPlacing = () => places?.onPlacingIn(null);
	// A throw is new settings, never keyframes at the playhead: the presets carry over, made again
	// for them, and of one's own keyframes Remix (`keepsOwn`) keeps those it didn't change.
	const throwSettings = (thrown: TPatternSettings, keepsOwn = false) => {
		endPlacing();
		const next = moves && keepsOwn ? withMovingSkyKept(moves.motion, moves.base, thrown) : thrown;
		since.current = next;

		if (moves && moves.motion.tracks.length > 0) {
			sent.current = next;
			moves.onChange(motionAfterThrow(moves.motion, moves.base, next, keepsOwn), next);

			return;
		}

		setSettings(next);
	};
	// A look is new finishes: never keyframes of the last one's, and what moves by a preset still does.
	const pickLook = (finishes: TFinish[]) => {
		if (!moves) {
			setSettings({ ...settings, finishes });

			return;
		}

		const next = { ...moves.base, finishes };
		sent.current = next;
		moves.onChange(motionAfterThrow(moves.motion, moves.base, next, true), next);
	};
	// An example is a whole pattern, its motion too where one can move. In the editor its keyframes
	// are fitted to the document's loop.
	const pickExample = (example: IPatternExample) => {
		if (!moves) {
			throwSettings(example.settings);

			return;
		}

		endPlacing();
		moves.onChange(
			moves.loopLengthOff ? withDuration(example.motion, moves.motion.duration) : example.motion,
			example.settings,
			true,
		);
	};
	const change = (patch: Partial<TPatternSettings>) => setSettings({ ...settings, ...patch });
	// Where Op art's warps go is the seed's to say, as every other kind's own dealing is.
	const changeSeed = (seed: number) => setSettings(withPlacesDealt({ ...settings, seed }));
	const shuffle = () => {
		endPlacing();
		const next = shuffled(settings, settings.seed + 1, pictureSize);
		setSettings(moves ? withMovingSkyKept(moves.motion, settings, next) : next);
	};
	// What's held, throws leave as it is: at rest, for a pattern that moves.
	const held = useHeld();
	const base = moves?.base ?? settings;
	// A mood moves many settings by itself, so what it changed isn't marked as changed under All.
	const moveMood = (next: TPatternSettings, motion: TPatternMotion) => {
		const patch = Object.fromEntries(
			Object.entries(next).filter(([key, value]) => value !== base[key as keyof typeof base]),
		);
		since.current = { ...since.current, ...patch };

		if (moves && moves.motion.tracks.length > 0) {
			sent.current = next;
			moves.onChange(motion, next);

			return;
		}

		setSettings(next);
	};
	// What's set under All draws whichever way the settings are shown, so Simple says it's there.
	const hiddenChanges = changedUnderAll(settings, since.current);
	const moreCount = settingsUnderAll(settings).length;
	const changeBorder = (index: number, patch: Partial<TPatternSettings["borders"][number]>) =>
		change({
			borders: settings.borders.map((one, other) => (other === index ? { ...one, ...patch } : one)),
		});
	// The border whose settings show under the list: the one picked there, or the last added.
	const [pickedBorder, setPickedBorder] = useState(0);
	const picked = settings.borders[Math.min(pickedBorder, settings.borders.length - 1)];
	// The list runs from the pattern's edge outward, as they lie, whatever order they were added in.
	const bordersByOffset = settings.borders
		.map((border, index) => ({ border, index }))
		.sort((one, other) => one.border.offset - other.border.offset);
	// A new border is like the last one, a little further out: stacked, they make a frame.
	const addBorder = () => {
		const last = settings.borders.at(-1);
		const next = last
			? { ...last, offset: Math.min(last.offset + Math.max(last.width * 3, 8), settings.margin) }
			: { color: "#ffffff", width: 2, style: "solid" as const, offset: 0 };
		change({ borders: [...settings.borders, next] });
		setPickedBorder(settings.borders.length);
	};
	const isMesh = kind.family === "mesh";
	// Lines it draws of its own (a contour map's too), which its line width and style shape
	// whether or not it's outlined.
	const isDrawn = drawsOwnLines(settings);
	// A field its style doesn't draw by is greyed, saying why instead of what it does.
	const leftOut = (setting: TPatternSetting) => whyLeftOut(settings, setting);
	const isLeftOut = (setting: TPatternSetting) => !!kind.leavesOutUnused && !!leftOut(setting);
	/** Whether a line setting shows: always, but on a kind that leaves out what has nothing to do. */
	const showsLine = (off: string | boolean | null | undefined) => !kind.leavesOutUnused || !off;
	// Every kind's lines follow one model (`linesOf()`): what its switch is called, and why a
	// line setting is greyed when they're off.
	const lines = linesOf(settings);
	const switchName = lineSwitchNameOf(lines);
	const lineSwitch = switchName && { label: switchName, hint: LINE_SWITCH_HINTS[lines] };
	const linesToggle =
		lineSwitch && !isDrawn
			? {
					checked: settings.hasLines,
					onChange: (hasLines: boolean) => change({ hasLines }),
					hint: lineSwitch.hint,
					keepsArrow: true,
				}
			: undefined;
	const linesOff =
		isDrawn || settings.hasLines || !lineSwitch ? null : `Turn on ${lineSwitch.label} first.`;
	const noLineWidth = whyNoLineWidth(settings);
	const styleOff = whyLineStyleIsOff(settings);
	// An old Map's Line color was its outlines' alone, so it waits for them like the rest.
	const colorOff = linesAreOn(settings)
		? null
		: lineSwitch
			? `Turn on ${lineSwitch.label} first.`
			: null;
	// A frame is kept while the pattern repeats, but not drawn: it would lie between the copies.
	const frameOff = isRepeating(settings)
		? "A tile that repeats has no margin or borders: they'd show between its copies."
		: null;
	const [fewest, most] = kind.countRange ?? [1, 16];
	// Under Animate, a number setting has a diamond that keyframes it.
	const keyOf = (path: string, name: string) =>
		moves && isAnimate && isKeyframable(settings, path) ? (
			<KeyToggle
				state={keyStateIn(moves.motion, path, moves.time)}
				name={name}
				onToggle={() => {
					const clicked = withKeyClicked(moves.base, moves.motion, settings, path, moves.time);
					moves.onChange(
						clicked.motion,
						clicked.settings === moves.base ? undefined : clicked.settings,
					);
				}}
			/>
		) : undefined;
	// Its size and its count show the pattern at rest along their tracks, as the moods do, and what
	// its kind names; every other slider is plain, or the column would be all pictures.
	const isPictured = (path: string) => kind.pictured?.includes(path) ?? false;
	const trackOf = (
		at: (value: number) => Partial<TPatternSettings>,
		[min, max]: [number, number],
		step = 1,
	) => (
		<TrackPicture
			settings={base}
			at={(value) => ({ ...base, ...at(value) })}
			min={min}
			max={max}
			step={step}
			picture={pictureSize}
		/>
	);
	// Two settings that are the pattern's own on some kinds and only its coloring's on others.
	const centerField = (
		<VectorField
			label="Center"
			hint="Where the middle is, across and down: 50% is the middle of the picture. Rays, rings and round gradients all start there."
			value={[Math.round(settings.center[0] * 100), Math.round(settings.center[1] * 100)]}
			labels={["X", "Y"]}
			min={0}
			max={100}
			step={1}
			suffix="%"
			onChange={([x, y]) => change({ center: [x / 100, y / 100] })}
		/>
	);
	const isPenned = kind.id === "oneLine" && settings.oneLine.nib > 0;
	const angleField = (
		<SliderField
			label="Angle"
			action={keyOf("angle", "angle")}
			hint={
				whyNoAngle(settings) ??
				(isPenned
					? "Which way the pen is held: along it the line is thinnest. Colors that go across the picture turn with it."
					: "Which way the pattern and its colors run.")
			}
			disabled={!!whyNoAngle(settings)}
			value={settings.angle}
			min={-180}
			max={180}
			step={1}
			suffix="°"
			onChange={(angle) => change({ angle })}
		/>
	);
	const isOwnShown = (one: TOwnSetting) =>
		!one.isLeftOut?.(settings) && (!one.isForMotion || isAnimate);
	const ownField = (one: TOwnSetting) => (
		<OwnField
			key={one.path}
			setting={
				one.laysOut && hasOwnThings(settings)
					? { ...one, hint: `${one.hint} Changing it lays out again what you've placed.` }
					: one
			}
			value={ownValueOf(settings, one.path)}
			off={one.whyOff?.(settings) ?? null}
			options={optionsFor(one, settings, ownValueOf(settings, one.path))}
			action={keyOf(ownPathIn(settings, one.path), one.name.toLowerCase())}
			track={
				one.type === "number" &&
				isPictured(one.path) &&
				trackOf(
					(value) => patchByHand(base, one, value / (one.by ?? 1)),
					[one.min, one.max],
					one.step,
				)
			}
			onChange={(value) => change(patchByHand(settings, one, value))}
		/>
	);
	/** The setting an angle is shown under, for a kind that leaves out what has nothing to do. */
	const anglesOwner =
		!kind.leavesOutUnused || whyNoAngle(settings)
			? null
			: isPenned
				? "oneLine.nib"
				: "oneLine.coloring";
	/** Whether a group has anything to show: not when all of its settings are left out. */
	const hasShown = ({ settings: all }: IOwnGroup) => all.length === 0 || all.some(isOwnShown);
	/** What's on in a group, said while it's folded. */
	const whatIsOnIn = (group: IOwnGroup) =>
		group.settings
			.filter((one) => !one.ownerPath && isOwnShown(one) && ownValueOf(settings, one.path) !== 0)
			.map(({ name }) => name)
			.join(", ") || "None";
	/** What a group holds, said while it's folded, so it needn't be opened to find a setting. */
	const whatIsIn = (group: IOwnGroup) =>
		group.settings
			.filter((one) => !one.ownerPath && isOwnShown(one))
			.map((one) => one.label ?? one.name)
			.filter((name) => name !== group.title)
			.join(", ");
	const placedLists = allPlacedOf(settings, pictureSize);
	const listOf = (id: IPlacedList["id"]) => placedLists.find((one) => one.id === id);
	/** Whether any section is about this kind alone. */
	const hasOwnSections =
		lines !== "none" || placedLists.length > 0 || ownGroupsOf(kind.id).some(hasShown);
	const howManyIn = (id: IPlacedList["id"]) => countInWords(listOf(id)?.items.length ?? 0);
	const placedHotspots = listOf("hotspots");
	/** A list of what's placed on the picture, where the kind has it. */
	const placedListIn = (id: keyof typeof PLACED_LISTS, isFolded = false) => {
		const list = listOf(id);
		const List = PLACED_LISTS[id];

		return (
			list && (
				<List
					isFolded={isFolded}
					picture={pictureSize}
					settings={settings}
					list={list}
					places={placesOfList(places, id)}
					keyOf={keyOf}
					onChange={change}
				/>
			)
		);
	};
	const placedThings = listOf("things");
	const thingsGroup = placedThings && (
		<Group
			title={placedThings.names}
			foldId={isAll ? "pixelLand-things" : "pixelLand-things-simple"}
			isFolding
			summary={countInWords(placedThings.items.length)}
			keywords="sun moon cloud birds mountain island tree house boat place"
		>
			{placedListIn("things", !isAll)}
		</Group>
	);
	const placedSounds = listOf("voices");
	const soundsGroup = placedSounds && (
		<Group
			title={placedSounds.names}
			foldId={isAll ? "spectrogram-sounds" : "spectrogram-sounds-simple"}
			isFolding
			summary={countInWords(placedSounds.items.length)}
			keywords="call voice glide string beat hiss signal data bird whale drum note place"
		>
			{placedListIn("voices", !isAll)}
		</Group>
	);
	const placedPictures = listOf("pictures");
	const picturesGroup = placedPictures && (
		<Group
			title={placedPictures.names}
			foldId={isAll ? "scanlines-pictures" : "scanlines-pictures-simple"}
			isFolding
			summary={`${placedPictures.items.length} on the screen`}
			keywords="screen sun moon ball globe cross star heart letter boxes wireframe floor grid hills trace bars place"
		>
			{placedListIn("pictures", !isAll)}
		</Group>
	);
	const placedTuring = listOf("turingPlaces");
	const turingPlacesGroup = placedTuring && (
		<Group
			title={placedTuring.names}
			foldId={isAll ? "turing-places-list" : "turing-places-list-simple"}
			isFolding
			summary={countInWords(placedTuring.items.length)}
			keywords="more less ink coarse fine whorl place add move"
		>
			{placedListIn("turingPlaces", !isAll)}
		</Group>
	);
	const placedCircuit = listOf("circuitParts");
	const circuitPartsGroup = placedCircuit && (
		<Group
			title={placedCircuit.names}
			foldId={isAll ? "circuit-parts-list" : "circuit-parts-list-simple"}
			isFolding
			summary={countInWords(placedCircuit.items.length)}
			keywords="chip round connector hole place add move"
		>
			{placedListIn("circuitParts", !isAll)}
		</Group>
	);
	const placedCoral = listOf("coralPieces");
	const coralPiecesGroup = placedCoral && (
		<Group
			title={placedCoral.names}
			foldId={isAll ? "coral-pieces-list" : "coral-pieces-list-simple"}
			isFolding
			summary={countInWords(placedCoral.items.length)}
			keywords="coral stone circle ring heart star place add move"
		>
			{placedListIn("coralPieces", !isAll)}
		</Group>
	);
	const placedMap = listOf("mapPieces");
	const mapPiecesGroup = placedMap && (
		<Group
			title={placedMap.names}
			foldId={isAll ? "map-pieces-list" : "map-pieces-list-simple"}
			isFolding
			summary={countInWords(placedMap.items.length)}
			keywords="hill volcano crater town airfield flag cross x target zone compass place add move"
		>
			{placedListIn("mapPieces", !isAll)}
		</Group>
	);
	const placedFigureCards = listOf("figureCards");
	const figureCardsGroup = placedFigureCards && (
		<Group
			title={placedFigureCards.names}
			foldId={isAll ? "figure-cards-list" : "figure-cards-list-simple"}
			isFolding
			summary={countInWords(placedFigureCards.items.length)}
			keywords="card panel figure chart add place move ground"
		>
			{placedListIn("figureCards", !isAll)}
		</Group>
	);
	const placedReadoutCards = listOf("readoutCards");
	const readoutCardsGroup = placedReadoutCards && (
		<Group
			title={placedReadoutCards.names}
			foldId={isAll ? "readout-cards-list" : "readout-cards-list-simple"}
			isFolding
			summary={countInWords(placedReadoutCards.items.length)}
			keywords="card panel instrument chart add place move ground"
		>
			{placedListIn("readoutCards", !isAll)}
		</Group>
	);
	const placedAsciiScenes = listOf("asciiScenes");
	const asciiScenesGroup = placedAsciiScenes && (
		<Group
			title={placedAsciiScenes.names}
			foldId={isAll ? "ascii-scenes-list" : "ascii-scenes-list-simple"}
			isFolding
			summary={countInWords(placedAsciiScenes.items.length)}
			keywords="planet fire rain moon combine add place move second"
		>
			{placedListIn("asciiScenes", !isAll)}
		</Group>
	);
	const placedGlassLights = listOf("glassLights");
	const glassLightsGroup = placedGlassLights && (
		<Group
			title={placedGlassLights.names}
			foldId={isAll ? "glass-lights-list" : "glass-lights-list-simple"}
			isFolding
			summary={countInWords(placedGlassLights.items.length)}
			keywords="bubble ring orb size place add move"
		>
			{placedListIn("glassLights", !isAll)}
		</Group>
	);
	const placedLightRows = listOf("lightRows");
	const lightRowsGroup = placedLightRows && (
		<Group
			title={placedLightRows.names}
			foldId={isAll ? "light-rows-list" : "light-rows-list-simple"}
			isFolding
			summary={countInWords(placedLightRows.items.length)}
			keywords="light bars row fan bloom nested wave spiral place"
		>
			{placedListIn("lightRows", !isAll)}
		</Group>
	);
	const placedFigures = listOf("figures");
	const figuresGroup = placedFigures && (
		<Group
			title={placedFigures.names}
			foldId={isAll ? "split-figures" : "split-figures-simple"}
			isFolding
			summary={countInWords(placedFigures.items.length)}
			keywords="split color figure object solid ring cube heart letter place"
		>
			{placedListIn("figures", !isAll)}
		</Group>
	);
	// A weave's own structure, drawn crossing by crossing.
	const draftFields = kind.id === "weave" && (
		<WeaveDraft
			style={{
				id: variantOf(settings),
				name: kind.variants?.find(({ value }) => value === variantOf(settings))?.label ?? "",
			}}
			settings={settings.weave}
			disabledReason={
				hasDraft(settings.variant) ? undefined : "Cane and Hexagonal have a structure of their own."
			}
			onChange={(ownDraft) => change({ variant: "own", weave: { ...settings.weave, ownDraft } })}
		/>
	);
	// The kinds show one family at a time: the kind's own, which follows the kind when it changes
	// from elsewhere (Reset, Randomize, a link), or another picked to look through.
	const [shownFamily, setShownFamily] = useState(kind.family);
	useEffect(() => {
		setShownFamily(kind.family);
	}, [kind.family]);
	// Folded at first under Simple, beside Motion: neither is needed to get a pattern.
	const moodGroup = (
		<Group
			title="Mood"
			keywords="feel feeling look"
			isFolding
			foldId={isAll ? "mood" : "simple.mood"}
			summary="Calm or busy, dark or light"
		>
			<PatternMoods
				settings={base}
				motion={moves?.motion}
				picture={pictureSize}
				onChange={moveMood}
			/>
		</Group>
	);
	// The fields most patterns need, on their own as well as among the rest.
	const styleField = kind.variants && (
		<ChoiceField
			label="Style"
			hint={`The ways ${kind.name} can be drawn.`}
			value={variantOf(settings)}
			// A style kept for old links shows only while it's the one in use.
			options={kind.variants.filter(
				(one) => !one.isForOldLinks || one.value === variantOf(settings),
			)}
			onChange={(variant) => change(withVariant(settings, variant))}
		/>
	);
	const markShapeField = uses("markShape") && kind.markShapes && (
		<SelectField
			label={kind.markName ?? "Shape"}
			hint={kind.markHint ?? "The outline each one takes."}
			value={markShapeOf(settings)}
			options={kind.markShapes.map((value) => ({
				value,
				label: MARK_SHAPE_NAMES[value],
			}))}
			onChange={(markShape) => change({ markShape })}
		/>
	);
	const sizeField = shows("size") && (
		<SliderField
			label={kind.sizeName ?? "Size"}
			action={keyOf("size", "size")}
			hint={sizeHint}
			value={Math.max(settings.size, leastSize)}
			min={leastSize}
			max={mostSize}
			step={sizeStep}
			suffix="px"
			track={trackOf((size) => ({ size }), [leastSize, mostSize], sizeStep)}
			onChange={(size) => change({ size })}
		/>
	);
	const simpleOwnFields =
		!isAll &&
		ownSettingsOf(kind.id)
			.filter((one) => kind.simpleOwn?.includes(one.path) && isOwnShown(one))
			.map(ownField);
	const countField = shows("count") && !isLeftOut("count") && (
		<SliderField
			label={kind.countName ?? "Count"}
			action={keyOf("count", "count")}
			hint={leftOut("count") ?? kind.countHint}
			value={settings.count}
			min={fewest}
			max={most}
			step={1}
			disabled={!!leftOut("count")}
			track={trackOf((count) => ({ ...dealtAnew(base, "goesByCount"), count }), [fewest, most])}
			onChange={(count) => change({ ...dealtAnew(settings, "goesByCount"), count })}
		/>
	);
	const strayField = shows("stray") && !isLeftOut("stray") && (
		<SliderField
			label={kind.strayName ?? "Irregular"}
			action={keyOf("stray", "irregular")}
			hint={
				leftOut("stray") ?? kind.strayHint ?? "How far from even it strays: 0% is a strict grid."
			}
			disabled={!!leftOut("stray")}
			value={Math.round(settings.stray * 100)}
			min={0}
			max={100}
			step={1}
			suffix="%"
			onChange={(value) => change({ stray: value / 100 })}
		/>
	);
	const heightField = shows("height") && (
		<SliderField
			label={kind.heightName ?? "Height"}
			action={keyOf("height", "height")}
			hint={kind.heightHint ?? "How much each layer rises and falls."}
			value={Math.round(settings.height * 100)}
			min={0}
			max={100}
			step={1}
			suffix="%"
			track={isPictured("height") && trackOf((value) => ({ height: value / 100 }), [0, 100])}
			onChange={(value) => change({ height: value / 100 })}
		/>
	);
	const lineWidthField = showsLine(noLineWidth) && (
		<SliderField
			label="Line width"
			action={keyOf("lineWidth", "line width")}
			hint={linesOff ?? noLineWidth ?? "How wide its lines are."}
			value={settings.lineWidth}
			min={0.5}
			max={["cells", "outlines", "leaves"].includes(lines) ? 12 : 24}
			step={0.5}
			suffix="px"
			disabled={!!(linesOff ?? noLineWidth)}
			onChange={(lineWidth) => change({ lineWidth })}
		/>
	);

	if (isBasics) {
		return (
			<>
				{styleField}

				{markShapeField}

				{sizeField}

				{countField}

				{simpleOwnFields}

				{!whyLeftOut(settings, "height") && heightField}

				{!whyLeftOut(settings, "stray") && strayField}

				{isDrawn && !noLineWidth && lineWidthField}
			</>
		);
	}

	return (
		<SectionFolds>
			<Throws
				settings={settings}
				onRandomize={() => throwSettings(thrownApart(base, pictureSize))}
				onRemix={() => throwSettings(thrownFrom(base, newThrow(), held, true, pictureSize), true)}
				onShuffle={shuffle}
				onReset={() => {
					holdNothing();
					throwSettings(startingSettingsOf(settings.kind));
				}}
				undo={undo}
				seed={{ value: settings.seed, onChange: changeSeed, word: seedWord }}
				search={{ query, onQuery: setQuery }}
			/>

			<div className={styles.found} data-tour="settings">
				<PanelFilter query={query}>
					<Group
						title="Pattern"
						isFolding={isAll}
						isOpenAtFirst
						summary={kind.name}
						keywords="kind type shape tiling"
					>
						<Searchable words={KIND_WORDS}>
							<fieldset className={styles.kinds} aria-label="Pattern" data-tour="kinds">
								{!foundKindsShown && (
									<Tabs
										value={shownFamily}
										tabs={PATTERN_FAMILIES.map((one) => ({
											value: one.id,
											label: one.name,
											isMarked: one.id === kind.family && one.id !== shownFamily,
											markLabel: `${kind.name} is in ${one.name}`,
										}))}
										onChange={setShownFamily}
									/>
								)}

								<div className={styles.family}>
									<div className={styles.familyKinds}>
										{(
											foundKindsShown ?? PATTERN_KINDS.filter((one) => one.family === shownFamily)
										).map((one) => (
											<PictureTile
												key={one.id}
												name={one.name}
												isPicked={one.id === settings.kind}
												onPick={() => setSettings(withKind(settings, one.id))}
											>
												{/* At rest: posed at the playhead, a moving angle or colour would redraw
									    every picture each frame, and the queue would never reach the last. */}
												<CatchBoundary
													getResetKey={() => moves?.base ?? settings}
													errorComponent={EmptyPicture}
												>
													<KindPicture kind={one.id} settings={moves?.base ?? settings} />
												</CatchBoundary>
											</PictureTile>
										))}
									</div>
								</div>
							</fieldset>
						</Searchable>

						<HeldNote of="kind" />

						<PatternExamples
							settings={moves?.base ?? settings}
							motion={moves?.motion}
							onPick={pickExample}
							onHold={moves?.onHold}
						/>

						{before}
					</Group>

					<Group
						title="Layout"
						isFolding={isAll}
						isOpenAtFirst
						summary={kind.variants?.find(({ value }) => value === variantOf(settings))?.label}
						keywords="style size seed variety"
					>
						{styleField}

						{!isAll && kind.id === "weave" && variantOf(settings) === "own" && draftFields}

						{markShapeField}

						<HeldNote of="layout" />

						{sizeField}

						{simpleOwnFields}

						{countField}

						{!isAll && placedListIn("landforms", true)}

						{!isAll && placedListIn("waves", true)}

						{!isAll && placedListIn("orbs", true)}

						{!isAll && placedListIn("cityPlaces", true)}

						{!isAll && placedListIn("shapes", true)}

						{!isAll && placedListIn("tunnels", true)}

						{!isAll && placedListIn("warps", true)}

						{!isAll && thingsGroup}

						{!isAll && soundsGroup}

						{!isAll && picturesGroup}

						{!isAll && asciiScenesGroup}

						{!isAll && readoutCardsGroup}

						{!isAll && figureCardsGroup}

						{!isAll && coralPiecesGroup}

						{!isAll && mapPiecesGroup}

						{!isAll && circuitPartsGroup}

						{!isAll && turingPlacesGroup}

						{!isAll && glassLightsGroup}

						{!isAll && lightRowsGroup}

						{!isAll && figuresGroup}

						{!isAll && placedListIn("rosettes", true)}

						{!isAll && kind.id === "botanical" && (
							<SpeciesRows isFolded settings={settings} keyOf={keyOf} onChange={change} />
						)}

						{!isAll && placedListIn("plants", true)}

						{!isAll && placedListIn("forms", true)}

						{!isAll && placedListIn("engravingLights", true)}

						{isAll && (
							<SeedField
								hint={SEED_HINT}
								value={settings.seed}
								onChange={changeSeed}
								word={seedWord}
							/>
						)}

						{strayField}

						{heightField}

						{shows("twist") && (
							<SliderField
								label="Twist"
								action={keyOf("twist", "twist")}
								hint="How far the rays curl on their way out to the corners: a whole turn is 360°, and below 0° they curl the other way."
								value={Math.round(settings.twist * 360)}
								min={-720}
								max={720}
								step={5}
								suffix="°"
								onChange={(value) => change({ twist: value / 360 })}
							/>
						)}

						{shows("cellGap") && (
							<SliderField
								label={kind.gapName ?? "Gap"}
								action={keyOf("cellGap", "gap")}
								hint={
									kind.gapHint ??
									"The room between neighbouring arches, as a share of a cell: at 0% they touch."
								}
								value={Math.round(settings.cellGap * 100)}
								min={0}
								max={40}
								step={1}
								suffix="%"
								onChange={(value) => change({ cellGap: value / 100 })}
							/>
						)}

						{shows("shading") && (
							<SliderField
								label="Shading"
								action={keyOf("shadeStrength", "shading")}
								hint="How much lighter each cube's top and darker its side are drawn than their colors: at 0% they're your colors exactly."
								value={Math.round(settings.shadeStrength * 100)}
								min={0}
								max={300}
								step={5}
								suffix="%"
								onChange={(value) => change({ shadeStrength: value / 100 })}
							/>
						)}

						{isAll && uses("center") && centerField}

						<RepeatFields settings={settings} tile={pictureSize} onChange={change} />
					</Group>

					<Group
						title="Colors"
						isFolding={isAll}
						isOpenAtFirst
						summary={<ColorStrip colors={settings.colors} />}
						keywords="colour colours palette gradient shading"
					>
						<HeldNote of="colors" />

						{shows("coloring") && (
							<OwnedFields
								name="Coloring"
								owner={
									<SelectField
										label="Coloring"
										hint="Gradient lays the colors across the cells. Mixed deals each cell one of them. Tiled colors each cell by its place in the tiling, so no neighbours are alike. Facets shades the first color by a light, which a shape can be."
										value={settings.coloring}
										options={COLORINGS}
										onChange={(coloring) => change({ coloring })}
									/>
								}
							>
								{isAll && isMesh && (
									<SelectField
										label="Gradient"
										hint={
											whyNoRoundGradient(settings) ??
											"How the colors are laid across the cells: along the angle, out from the middle, round the middle, or round and outward at once."
										}
										value={settings.gradientShape}
										options={GRADIENT_SHAPES.map((one) => ({
											...one,
											disabled: !!whyNoRoundGradient({ ...settings, gradientShape: one.value }),
										}))}
										disabled={settings.coloring !== "gradient"}
										onChange={(gradientShape) => change({ gradientShape })}
									/>
								)}

								{isAll &&
									isMesh &&
									!uses("angle") &&
									settings.coloring === "gradient" &&
									angleField}

								{isAll &&
									isMesh &&
									!uses("center") &&
									settings.coloring === "gradient" &&
									settings.gradientShape !== "linear" &&
									centerField}
							</OwnedFields>
						)}

						{isAll && uses("angle") && !kind.leavesOutUnused && angleField}

						<Searchable words="Color set">
							<div className={styles.setsColumn} data-tour="colors">
								<PatternColorSets
									settings={base}
									colors={settings.colors}
									pictureSize={pictureSize}
									onPick={(colors, set) => change(colorSetPatch(settings, set ?? { colors }))}
								/>

								{/* Under Simple, colors no set has (a link's, or changed under All) are named here,
					    since no chip is pressed and the colors' own rows are under All. */}
								{!isAll && isOwnColors && (
									<div className={styles.ownColors}>
										<span className={styles.ownSwatches}>
											{settings.colors.map((color, index) => (
												// biome-ignore lint/suspicious/noArrayIndexKey: two of the colours can be alike
												<span key={index} style={{ background: color }} />
											))}
										</span>

										<span className={styles.ownName}>Your colors</span>

										<Button size="sm" variant="ghost" onClick={() => showMode("all")}>
											Edit
										</Button>
									</div>
								)}
							</div>
						</Searchable>

						{isAll && (
							<>
								{settings.colors.map((color, index) => (
									// biome-ignore lint/suspicious/noArrayIndexKey: the colours are a list by place, with nothing else to tell two apart
									<div key={index} className={styles.colorRow} data-grip-row>
										<ColorField
											label={`Color ${index + 1}`}
											hint={
												index === 0
													? "The background, behind everything but a tiling's cells. The rest are used in order."
													: undefined
											}
											value={color}
											swatches={palette}
											action={
												<>
													<RowGrip
														index={index}
														count={settings.colors.length}
														itemName="color"
														onMove={(from, to) =>
															change({
																colors: movedIn(settings.colors, from, to),
																colorShares: sharesFor(
																	settings.colorShares,
																	settings.colors.length,
																	(list) => movedIn(list, from, to),
																),
																weave: withStripeColors(settings.weave, (number) =>
																	number > settings.colors.length
																		? number
																		: movedIn([...settings.colors.keys()], from, to).indexOf(
																				number - 1,
																			) + 1,
																),
															})
														}
													/>

													<IconButton
														icon="trash"
														label={`Remove color ${index + 1}`}
														size="sm"
														disabled={settings.colors.length <= 1}
														onClick={() =>
															change({
																colors: settings.colors.filter((_, other) => other !== index),
																colorShares: sharesFor(
																	settings.colorShares,
																	settings.colors.length,
																	(list) => list.filter((_, other) => other !== index),
																),
																weave: withStripeColors(settings.weave, (number) =>
																	number > index + 1 ||
																	(number === index + 1 && number === settings.colors.length)
																		? Math.max(number - 1, 1)
																		: number,
																),
															})
														}
													/>
												</>
											}
											onChange={(next) =>
												change({
													colors: settings.colors.map((old, other) =>
														other === index ? next : old,
													),
												})
											}
										/>
									</div>
								))}

								<Field label="">
									<Button
										size="sm"
										icon="plus"
										disabled={settings.colors.length >= (kind.mostColors ?? MOST_COLORS)}
										onClick={() =>
											change({ colors: [...settings.colors, settings.colors.at(-1) ?? "#ffffff"] })
										}
									>
										Add color
									</Button>
								</Field>

								{isMesh && (
									<ColorShares
										colors={settings.colors}
										shares={sharesOf(settings)}
										isEven={settings.colorShares.every((one) => one === settings.colorShares[0])}
										whyNot={whySharesDontApply(settings)}
										// Kept so they average 1, which is what a colour added later takes.
										onChange={(next) =>
											change({
												colorShares: next.map((one) => Math.round(one * next.length * 1000) / 1000),
											})
										}
										onEven={() => change({ colorShares: [] })}
									/>
								)}
							</>
						)}
					</Group>

					{isAll && moodGroup}

					{isAll && !isSearched && hasOwnSections && <p className={styles.chapter}>{kind.name}</p>}

					{isAll && kind.id === "heatmap" && placedHotspots && (
						<Group
							title="Hotspots"
							foldId="heat-hotspots"
							isFolding
							summary={howManyIn("hotspots")}
							keywords="center points coordinates attractors weight focus place"
						>
							<Hotspots
								settings={settings}
								list={placedHotspots}
								places={placesOfList(places, "hotspots")}
								keyOf={keyOf}
								onChange={change}
							/>
						</Group>
					)}

					{isAll && kind.id === "heatmap" && (
						<Group
							title="Connections"
							foldId="heat-connections"
							isFolding
							keywords="lines between points join link straight curved routes"
						>
							<Connections
								heat={settings.heat}
								keyOf={keyOf}
								onChange={(heat) => change({ heat })}
							/>
						</Group>
					)}

					{isAll && kind.id === "ridgelines" && (
						<Group
							title={listOf("landforms")?.names ?? ""}
							foldId="ridgelines-landforms"
							isFolding
							summary={howManyIn("landforms")}
							keywords="mountain summit hill crater hollow center height place"
						>
							{placedListIn("landforms")}
						</Group>
					)}

					{isAll && kind.id === "isometricCity" && (
						<Group
							title={listOf("cityPlaces")?.names ?? ""}
							foldId="city-places"
							isFolding
							summary={howManyIn("cityPlaces")}
							keywords="center downtown skyline tower landmark park lake water place height reach"
						>
							{placedListIn("cityPlaces")}
						</Group>
					)}

					{isAll && kind.id === "oneLine" && (
						<Group
							title="Shapes in the line"
							foldId="one-line-shapes"
							isFolding
							summary={howManyIn("shapes")}
							keywords="heart star ball disc ring moon band hills focus density finer picture pull lens place"
						>
							{placedListIn("shapes")}
						</Group>
					)}

					{isAll && listOf("tunnels") && (
						<Group
							title={listOf("tunnels")?.names ?? ""}
							foldId="op-art-tunnels"
							isFolding
							summary={howManyIn("tunnels")}
							keywords="end hole vortex vanishing point center place"
						>
							{placedListIn("tunnels")}
						</Group>
					)}

					{isAll && thingsGroup}

					{isAll && soundsGroup}

					{isAll && picturesGroup}

					{isAll && asciiScenesGroup}

					{isAll && readoutCardsGroup}

					{isAll && figureCardsGroup}

					{isAll && coralPiecesGroup}

					{isAll && mapPiecesGroup}

					{isAll && circuitPartsGroup}

					{isAll && turingPlacesGroup}

					{isAll && glassLightsGroup}

					{isAll && lightRowsGroup}

					{isAll && figuresGroup}

					{isAll && kind.id === "scanlines" && (
						<Group
							title={strokeListOf(settings).names}
							foldId="scanlines-cell"
							isFolding
							keywords="cell triad phosphor red green blue subpixel mask color drop"
						>
							<CellStrokes settings={settings} keyOf={keyOf} onChange={change} />
						</Group>
					)}

					{isAll && kind.id === "scanlines" && (
						<Group
							title={listOf("bands")?.names ?? ""}
							foldId="scanlines-bands"
							isFolding
							isOpenAtFirst={settings.scanlines.bands.length > 0}
							keywords="roll rolling bar hum light dark place"
						>
							{placedListIn("bands")}
						</Group>
					)}

					{isAll && kind.id === "scanlines" && (
						<Group
							title={listOf("faults")?.names ?? ""}
							foldId="scanlines-faults"
							isFolding
							isOpenAtFirst={settings.scanlines.faults.length > 0}
							keywords="glitch tear slide shift lost color broken signal tracking place"
						>
							{placedListIn("faults")}
						</Group>
					)}

					{isAll && kind.id === "scanlines" && (
						<Group
							title={ghostListOf(settings).names}
							foldId="scanlines-ghosts"
							isFolding
							isOpenAtFirst={settings.scanlines.ghosts.length > 0}
							keywords="afterglow trail burn-in echo double image"
						>
							<ScreenGhosts settings={settings} keyOf={keyOf} onChange={change} />
						</Group>
					)}

					{isAll && kind.id === "opArt" && (
						<Group
							title={listOf("warps")?.names ?? ""}
							foldId="op-art-warps"
							isFolding
							keywords="bulge pinch twirl roll fold wave bend distort swell place"
						>
							{placedListIn("warps")}
						</Group>
					)}

					{isAll && kind.id === "guilloche" && (
						<>
							<Group
								title="Rosettes"
								foldId="guilloche-rosettes"
								isFolding
								keywords="flower petals star wheel medallion center place"
							>
								{placedListIn("rosettes")}
							</Group>

							<Group
								title="Ribbons"
								foldId="guilloche-ribbons"
								isFolding
								keywords="band path wave place"
							>
								{placedListIn("ribbons")}
							</Group>

							<Group
								title="Engraved borders"
								foldId="guilloche-borders"
								isFolding
								keywords="edge frame braid scallops corner"
							>
								<GuillocheBorders settings={settings} keyOf={keyOf} onChange={change} />
							</Group>

							<Group
								title="Fields"
								foldId="guilloche-fields"
								isFolding
								keywords="background waves moire net silk basket"
							>
								<GuillocheFields settings={settings} keyOf={keyOf} onChange={change} />
							</Group>
						</>
					)}

					{isAll && kind.id === "botanical" && (
						<>
							<Group
								title="Species"
								foldId="botanical-species"
								isFolding
								keywords="plant leaf leaves flower blossom berries fern ivy rose peony"
							>
								<SpeciesRows settings={settings} keyOf={keyOf} onChange={change} />
							</Group>

							<Group
								title={listOf("plants")?.names ?? ""}
								foldId="botanical-plants"
								isFolding
								keywords="root tip stem arch place plant by hand"
							>
								{placedListIn("plants")}
							</Group>
						</>
					)}

					{isAll && kind.id === "engraving" && (
						<Group
							title={listOf("forms")?.names ?? ""}
							foldId="engraving-forms"
							isFolding
							summary={howManyIn("forms")}
							keywords="things ball sphere ring torus shell snail knot cloud solid still life place"
						>
							{placedListIn("forms")}
						</Group>
					)}

					{isAll && kind.id === "engraving" && (
						<Group
							title={listOf("engravingLights")?.names ?? ""}
							foldId="engraving-lights"
							isFolding
							summary={howManyIn("engravingLights")}
							keywords="sun moon lamp rays shine direction place"
						>
							{placedListIn("engravingLights")}
						</Group>
					)}

					{isAll && kind.id === "engraving" && (
						<Group
							title={hatchListOf(settings).names}
							foldId="engraving-hatches"
							isFolding
							keywords="cross-hatching lines layers angle second ink plate misprint"
						>
							<Hatches settings={settings} keyOf={keyOf} onChange={change} />
						</Group>
					)}

					{isAll && kind.id === "engraving" && settings.variant !== "clouds" && (
						<Group
							title={foldListOf(settings).names}
							foldId="engraving-folds"
							isFolding
							keywords="cloth drapery folds pleats waves sea water swell depth wander"
						>
							<Folds settings={settings} keyOf={keyOf} onChange={change} />
						</Group>
					)}

					{isAll &&
						ownGroupsOf(kind.id)
							.filter(hasShown)
							.map((group) => (
								<Group
									key={group.id}
									title={group.title}
									foldId={group.id}
									isFolding
									summary={group.saysWhatIsOn ? whatIsOnIn(group) : whatIsIn(group)}
									keywords={group.keywords}
								>
									{group.id === "weave-structure" && draftFields}

									{group.id === WEAVE_STRIPES_GROUP &&
										(["warp", "weft"] as const).map((way) => (
											<WeaveStripes
												key={way}
												way={way}
												settings={settings}
												keyOf={keyOf}
												mirror={group.settings
													.filter((one) => isMirrorOf(one.path, way))
													.map(ownField)}
												onChange={(weave) => change({ weave: { ...settings.weave, ...weave } })}
											/>
										))}

									{group.id === WEAVE_AREAS_GROUP && (
										<WeaveAreas
											settings={settings}
											keyOf={keyOf}
											onChange={(areas) => change({ weave: { ...settings.weave, areas } })}
										/>
									)}

									{group.settings
										.filter(
											(one) =>
												!one.ownerPath && isOwnShown(one) && group.id !== WEAVE_STRIPES_GROUP,
										)
										.map((one) => {
											const owned = group.settings.filter(
												(other) => other.ownerPath === one.path && isOwnShown(other),
											);
											const hasAngle = one.path === anglesOwner;

											return owned.length === 0 && !hasAngle ? (
												ownField(one)
											) : (
												<OwnedFields
													key={one.path}
													name={one.name}
													namePrefix={one.name}
													owner={ownField(one)}
												>
													{owned.map(ownField)}

													{hasAngle && angleField}
												</OwnedFields>
											);
										})}

									{group.id === SASHIKO_MOTIFS_GROUP && (
										<Motifs
											settings={settings}
											keyOf={keyOf}
											onChange={(motifs) => change({ sashiko: { ...settings.sashiko, motifs } })}
										/>
									)}
								</Group>
							))}

					{isAll &&
						kind.id === "isometricCity" &&
						CITY_THINGS.map(({ list, keywords, hint, textOf }) => (
							<Group
								key={list}
								title={CITY_LISTS[list].names}
								foldId={`city-${list}`}
								isFolding
								summary={
									[
										...new Set(
											(settings.city[list] as object[]).map((one) => cityThingNameOf(list, one)),
										),
									].join(", ") || "None"
								}
								keywords={keywords}
							>
								<CityThings
									list={list}
									hint={hint}
									textOf={textOf}
									settings={settings}
									keyOf={keyOf}
									onChange={change}
								/>
							</Group>
						))}

					{isAll && kind.id === "oneLine" && (
						<Group
							title="Lines beside it"
							foldId="one-line-beside"
							isFolding
							summary={settings.oneLine.companions.map(companionNameOf).join(", ") || "None"}
							keywords="second line inline casing shadow track road tube outline"
						>
							<LinesBeside settings={settings} keyOf={keyOf} onChange={change} />
						</Group>
					)}

					{isAll && kind.id === "ridgelines" && settings.variant === "waves" && (
						<Group
							title="Waves"
							foldId="ridgelines-waves"
							isFolding
							summary={`${settings.ridgelines.waves.length || "None"}`}
							keywords="wave water sea swell pulse sine swing crest trough length height speed step pendulum direction angle place"
						>
							{placedListIn("waves")}
						</Group>
					)}

					{isAll && kind.id === "ridgelines" && (
						<Group
							title="Rims"
							foldId="ridgelines-rims"
							isFolding
							summary={`${settings.ridgelines.rims.length || "None"}`}
							keywords="rim edge outline border slab table block plinth front sides"
						>
							<Rims settings={settings} keyOf={keyOf} onChange={change} />
						</Group>
					)}

					{isAll && kind.id === "ridgelines" && (
						<Group
							title={listOf("orbs")?.names ?? ""}
							foldId="ridgelines-orbs"
							isFolding
							summary={howManyIn("orbs")}
							keywords="sun moon planet orb disk disc circle sky eclipse reflection water place"
						>
							{placedListIn("orbs")}
						</Group>
					)}

					{(isAll ? lines !== "none" : isDrawn && !noLineWidth) && (
						<Group
							title={linesToggle ? lineSwitch.label : "Lines"}
							foldId="lines"
							isFolding={isAll}
							toggle={linesToggle}
							summary={linesOff ? "Off" : linesInWords(settings)}
							keywords="lines stroke outline dashes"
						>
							{/* Lines of its own are drawn whether or not it's on: a setting among theirs. */}
							{isAll && lineSwitch && !linesToggle && (
								<SwitchField
									label={lineSwitch.label}
									hint={lineSwitch.hint}
									checked={settings.hasLines}
									onChange={(hasLines) => change({ hasLines })}
								/>
							)}

							{lineWidthField}

							{isAll && (
								<OwnedFields
									name="Line style"
									owner={
										<SegmentedField
											label="Line style"
											hint={linesOff ?? styleOff ?? "Drawn through, in dashes or in dots."}
											value={settings.lineStyle}
											options={LINE_STYLES}
											disabled={!!linesOff || !!styleOff}
											onChange={(lineStyle) => change({ lineStyle })}
										/>
									}
								>
									{showsLine(settings.lineStyle === "solid") && (
										<SliderField
											label="Gap"
											action={keyOf("lineGapScale", "line gap")}
											hint={
												linesOff ??
												styleOff ??
												(settings.lineStyle === "solid"
													? "Solid lines have no gaps. Choose Dashed or Dotted."
													: "How far apart the dashes or dots are: 100% as the style spaces them, growing with the width.")
											}
											value={Math.round(settings.lineGapScale * 100)}
											min={25}
											max={400}
											step={5}
											suffix="%"
											disabled={!!linesOff || !!styleOff || settings.lineStyle === "solid"}
											onChange={(value) => change({ lineGapScale: value / 100 })}
										/>
									)}

									{showsLine(settings.lineStyle !== "dashed") && (
										<SliderField
											label="Dash length"
											action={keyOf("lineDashScale", "dash length")}
											hint={
												linesOff ??
												styleOff ??
												(settings.lineStyle === "dashed"
													? "How long each dash is: 100% as the style draws it, growing with the width."
													: "Only dashed lines have dashes. Choose Dashed.")
											}
											value={Math.round(settings.lineDashScale * 100)}
											min={25}
											max={400}
											step={5}
											suffix="%"
											disabled={!!linesOff || !!styleOff || settings.lineStyle !== "dashed"}
											onChange={(value) => change({ lineDashScale: value / 100 })}
										/>
									)}
								</OwnedFields>
							)}

							{isAll && showsLine(settings.lineStyle === "dotted") && (
								<SegmentedField
									label="Line ends"
									hint={
										linesOff ??
										(settings.lineStyle === "dotted"
											? "Dots are always round. Choose Solid or Dashed to change how lines end."
											: "How its lines and dashes end: Auto as each style draws them.")
									}
									value={settings.lineEnds}
									options={LINE_ENDS}
									disabled={!!linesOff || settings.lineStyle === "dotted"}
									onChange={(lineEnds) => change({ lineEnds })}
								/>
							)}

							{isAll && showsLine(whyLinePositionIsOff(settings)) && (
								<SegmentedField
									label="Line position"
									hint={
										whyLinePositionIsOff(settings) ??
										linesOff ??
										(lines === "contours"
											? "Where each contour line lies on its edge: centered, uphill (Inside) or downhill (Outside)."
											: "Where each outline lies on its shape's edge: centered, inside it or outside it.")
									}
									value={settings.linePosition}
									options={LINE_POSITIONS}
									disabled={!!whyLinePositionIsOff(settings) || !!linesOff}
									onChange={(linePosition) => change({ linePosition })}
								/>
							)}

							{isAll && (
								<ColorField
									label="Line color"
									hint={colorOff ?? `${AUTO_LINE_COLOR[lines]} Pick one to draw them all in it.`}
									value={settings.lineColor ?? autoLineColorOf(settings, lines)}
									isAuto={settings.lineColor === null}
									onAuto={() => change({ lineColor: null })}
									swatches={palette}
									disabled={!!colorOff}
									onChange={(lineColor) => change({ lineColor })}
								/>
							)}

							{isAll && (
								<SliderField
									label="Line opacity"
									action={keyOf("lineOpacity", "line opacity")}
									hint={colorOff ?? "How see-through its lines are, whatever their color."}
									value={Math.round(settings.lineOpacity * 100)}
									min={0}
									max={100}
									step={1}
									suffix="%"
									disabled={!!colorOff}
									onChange={(value) => change({ lineOpacity: value / 100 })}
								/>
							)}

							{isAll && uses("heavyLines") && (
								<SliderField
									label="Heavier every"
									hint={
										linesOff ??
										"Every how many lines one is drawn heavier, as a map's index contours are. 0 is never."
									}
									value={settings.heavyLineEvery}
									min={0}
									max={10}
									step={1}
									disabled={!!linesOff}
									onChange={(heavyLineEvery) => change({ heavyLineEvery })}
								/>
							)}
						</Group>
					)}

					{isAll && !isSearched && <p className={styles.chapter}>Whole picture</p>}

					{isAll && (
						<Group
							title="Frame"
							isFolding
							summary={frameInWords(settings)}
							keywords="border margin edge"
						>
							<SliderField
								label="Margin"
								action={keyOf("margin", "margin")}
								hint={frameOff ?? "How far inside what it fills the pattern stops."}
								disabled={!!frameOff}
								value={settings.margin}
								min={0}
								max={200}
								step={1}
								suffix="px"
								onChange={(margin) => change({ margin })}
							/>

							{/* What cuts it off at the margin and fills it is only there once there's one. */}
							{settings.margin > 0 && !frameOff && (
								<SwitchField
									label="Clip to margin"
									hint="Cuts the pattern off where the margin starts, so nothing of it reaches into the margin."
									checked={settings.clipsToMargin}
									onChange={(clipsToMargin) => change({ clipsToMargin })}
								/>
							)}

							{settings.margin > 0 && !frameOff && (
								<PaintField
									label="Margin fill"
									value={settings.marginPaint}
									isOneSurface
									fallbackColor={settings.colors[0]}
									swatches={palette}
									onChange={(marginPaint) => change({ marginPaint })}
								/>
							)}

							<PickList
								label="Borders"
								keywords={settings.borders.length === 0 ? "color width style offset" : ""}
								hint={
									frameOff ??
									"Lines round the pattern, from its edge out into the margin: one, or several for a frame."
								}
								add={
									<Button
										size="sm"
										icon="plus"
										disabled={!!frameOff || settings.borders.length >= MOST_BORDERS}
										disabledReason={frameOff ?? `${MOST_BORDERS} borders at most`}
										onClick={addBorder}
									>
										Add border
									</Button>
								}
							>
								{(frameOff ? [] : bordersByOffset).map(({ border, index }, place) => (
									<OwnedFields
										key={index}
										name={`Border ${place + 1}`}
										namePrefix="Border"
										owner={
											<PickRow
												name={`Border ${place + 1}`}
												sample={
													<span className={styles.borderChip}>
														<span
															className={styles.borderSample}
															style={{
																borderTop: `${Math.min(Math.max(border.width, 1), 6)}px ${border.style} ${border.color}`,
															}}
														/>
													</span>
												}
												text={`${border.width} px ${border.style} · ${Math.min(border.offset, settings.margin)} px out`}
												isPicked={border === picked}
												onPick={() => setPickedBorder(index)}
												onRemove={() => {
													change({
														borders: settings.borders.filter((_, other) => other !== index),
													});
													setPickedBorder((now) => Math.max(now > index ? now - 1 : now, 0));
												}}
											/>
										}
									>
										{border === picked && (
											<>
												<ColorField
													label="Color"
													value={picked.color}
													swatches={palette}
													onChange={(color) => changeBorder(pickedBorder, { color })}
												/>

												<SliderField
													label="Width"
													value={picked.width}
													min={0.5}
													max={40}
													step={0.5}
													suffix="px"
													onChange={(width) => changeBorder(pickedBorder, { width })}
												/>

												<SegmentedField
													label="Style"
													value={picked.style}
													options={LINE_STYLES}
													onChange={(style) => changeBorder(pickedBorder, { style })}
												/>

												<SliderField
													label="Offset"
													hint="How far out into the margin the border lies: 0 is along the pattern's edge."
													value={Math.min(picked.offset, settings.margin)}
													min={0}
													max={Math.max(settings.margin, 1)}
													step={1}
													suffix="px"
													disabled={settings.margin === 0}
													onChange={(offset) => changeBorder(pickedBorder, { offset })}
												/>
											</>
										)}
									</OwnedFields>
								))}
							</PickList>
						</Group>
					)}

					{isAll && (
						<Group
							title="Crop"
							isFolding
							keywords="reposition move zoom rotate turn pan position frame"
							summary={cropInWords(settings.crop, pictureSize)}
						>
							<CropFields
								settings={settings}
								pictureSize={pictureSize}
								keyOf={keyOf}
								onChange={change}
							/>
						</Group>
					)}

					{!isAll && moodGroup}

					{!isTile && (
						<Finishes
							settings={settings}
							base={moves?.base}
							pictureSize={pictureSize}
							swatches={palette}
							isAll={isAll}
							isAnimate={isAnimate}
							places={places}
							keyOf={keyOf}
							onChange={change}
							onLook={pickLook}
						/>
					)}

					{/*
					 * Folding in every mode; under Simple its own fold, folded at first, so Simple stays short
					 * until motion is wanted, and saying what moves it while it's folded.
					 */}
					{moves && (
						<Group
							title="Motion"
							keywords="animate animation animated move moving play loop keyframes speed"
							isFolding
							foldId={isAnimate ? "animate.motion" : isAll ? "motion" : "simple.motion"}
							isOpenAtFirst={isAnimate}
							summary={motionSummaryOf(moves)}
						>
							<MotionSettings
								moves={moves}
								settings={settings}
								isAnimate={isAnimate}
								keyOf={keyOf}
								onChange={change}
								onShowAnimate={() => showMode("animate")}
							/>
						</Group>
					)}

					{after}
				</PanelFilter>

				<p className={styles.nothingFound}>No matching settings.</p>
			</div>

			{/* Under Simple, the way to the rest where the fields end, as well as in the footer. */}
			{!isAll && (
				<div className={styles.more}>
					<span>Looking for more?</span>

					<Button size="sm" variant="ghost" onClick={() => showMode("all")}>
						{`Show ${moreCount} more settings`}
					</Button>
				</div>
			)}

			<SettingsShown
				value={mode}
				onChange={showMode}
				hasSimple={!shown}
				hiddenChanges={hiddenChanges}
				moreCount={moreCount}
				isSearched={isSearched}
				animateOff={moves ? undefined : "Only one pattern moves, not a grid's tiles yet."}
			/>
		</SectionFolds>
	);
};
