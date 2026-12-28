import { CatchBoundary } from "@tanstack/react-router";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { type TFinish } from "#/doc/finishes/finishSchema";
import { allPlacedOf } from "#/doc/finishes/finishSettings";
import { CITY_LISTS, cityThingNameOf } from "#/doc/patterns/city/cityThings";
import { colorSetPatch, colorSetsFor } from "#/doc/patterns/colors";
import { foldListOf, hatchListOf } from "#/doc/patterns/engraving/engravingSettings";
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
	type TPatternSetting,
} from "#/doc/patterns/kinds/kindTypes";
import { drawsOwnLines, lineSwitchNameOf, linesAreOn, linesOf } from "#/doc/patterns/lines";
import { keyStateIn, withDuration, withKeyClicked } from "#/doc/patterns/motion/keys";
import { isKeyframable, type TPatternMotion } from "#/doc/patterns/motion/patternMotion";
import { motionAfterThrow, withMovingSkyKept } from "#/doc/patterns/motion/usingPresets";
import { companionNameOf } from "#/doc/patterns/oneLine/oneLineSettings";
import { withPlacesDealt } from "#/doc/patterns/opArt/opArtLook";
import { SASHIKO_MOTIFS_GROUP } from "#/doc/patterns/sashiko/sashikoSettings";
import { ghostListOf, strokeListOf } from "#/doc/patterns/scanlines/scanlineSettings";
import { type IPlacedList } from "#/doc/patterns/settings/items";
import { type IOwnGroup, type TOwnSetting } from "#/doc/patterns/settings/kinds";
import {
	ownGroupsOf,
	ownPathIn,
	ownSettingsOf,
	ownValueOf,
	patchByHand,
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
import { dealtAnew, hasOwnThings } from "#/doc/patterns/shared/dealt";
import { sharesOf } from "#/doc/patterns/shared/parts";
import { isRepeating, whyNoRoundGradient } from "#/doc/patterns/shared/repeats";
import { SIZE_LIMITS, sizeRangeIn } from "#/doc/patterns/sizes";
import { hasDraft } from "#/doc/patterns/weave/weaveDrafts";
import { WEAVE_AREAS_GROUP, WEAVE_STRIPES_GROUP } from "#/doc/patterns/weave/weaveSettings";
import { withStripeColors } from "#/doc/patterns/weave/weaveStripes";
import {
	readSettingsMode,
	rememberSettingsMode,
	type TPatternSettings,
	type TPatternSettingsMode,
} from "#/editor/commands/patterns";
import { type IPatternExample } from "#/editor/examples/patternExamples";
import { holdNothing, newThrow } from "#/editor/patterns/patternChoices";
import { thrownApart } from "#/editor/patterns/randomize";
import { matchesFilter } from "#/lib/matchesFilter";
import { round } from "#/lib/math";
import { KeyToggle } from "#/ui/inspector/KeyButton";
import { PaintField } from "#/ui/inspector/PaintField";
import {
	Button,
	ColorField,
	Field,
	IconButton,
	OwnedFields,
	PanelFilter,
	PictureTile,
	SectionFolds,
	SegmentedField,
	SelectField,
	SliderField,
	SwitchField,
	Tabs,
	VectorField,
} from "#/ui/kit";
import { type IUndoButtonsProps } from "#/ui/shell/UndoButtons";

import { PatternExamples } from "../examples/PatternExamples";
import { cropInWords } from "../handles/CropOverlay";

import { ColorShares } from "./ColorShares";
import { CropFields } from "./CropFields";
import { Finishes } from "./Finishes";
import { EmptyPicture, KindPicture } from "./KindPicture";
import {
	AUTO_LINE_COLOR,
	autoLineColorOf,
	LINE_ENDS,
	LINE_POSITIONS,
	LINE_STYLES,
	LINE_SWITCH_HINTS,
} from "./lineChoices";
import { SpeciesRows } from "./lists/BotanicalLists";
import { CITY_THINGS, CityThings } from "./lists/CityLists";
import { Folds, Hatches } from "./lists/EngravingLists";
import { GuillocheBorders, GuillocheFields } from "./lists/GuillocheLists";
import { Connections, Hotspots } from "./lists/HeatLists";
import { LinesBeside } from "./lists/OneLineLists";
import { PLACED_LISTS } from "./lists/placedLists";
import { Rims } from "./lists/RidgelineLists";
import { Motifs } from "./lists/SashikoMotifs";
import { CellStrokes, ScreenGhosts } from "./lists/ScreenLists";
import { isMirrorOf, WeaveAreas, WeaveStripes } from "./lists/WeaveLists";
import { motionSummaryOf } from "./MotionPresets";
import { type IPatternMoves, MotionSettings } from "./MotionSettings";
import { ChoiceField, OwnField } from "./OwnField";
import { PatternColorSets } from "./PatternColorSets";
import { HeldNote, useHeld } from "./PatternHolds";
import { PatternMoods } from "./PatternMoods";
import { optionsFor, PickList, PickRow } from "./PickList";
import { type IPicturePlaces, placesOfList } from "./Placing";
import { RepeatFields } from "./RepeatFields";
import { movedIn, RowGrip } from "./RowGrip";
import { SeedField, useSeedWord } from "./SeedField";
import { ColorStrip, Group, Searchable } from "./SettingsGroup";
import { SettingsShown, type TFullSettingsMode } from "./SettingsShown";
import { familyNameOf, KIND_WORDS } from "./searchWords";
import {
	countInWords,
	frameInWords,
	linesInWords,
	MOST_COLORS,
	PICTURE_SIZE,
	sharesFor,
} from "./sharedWords";
import { SEED_HINT, Throws } from "./Throws";
import { TrackPicture } from "./TrackPicture";
import { WeaveDraft } from "./WeaveDraft";

import styles from "./PatternSettings.module.css";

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

const MOST_BORDERS = 6;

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
