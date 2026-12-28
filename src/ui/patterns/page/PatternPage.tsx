import { useHotkeys } from "@tanstack/react-hotkeys";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";

import { allPlacedOf } from "#/doc/finishes/finishSettings";
import { unfinishedMarginOf } from "#/doc/finishes/finishSheet";
import { shuffled, thrownFrom } from "#/doc/patterns/holds";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { withSettingsEdit } from "#/doc/patterns/motion/keys";
import type { TPatternMotion } from "#/doc/patterns/motion/patternMotion";
import { motionAfterThrow, withMovingSkyKept } from "#/doc/patterns/motion/usingPresets";
import { addressOfExample, addressOfKind } from "#/doc/patterns/pages";
import { pickedIn } from "#/doc/patterns/settings/itemLists";
import type { IPlacedList } from "#/doc/patterns/settings/items";
import { cropOf, whyNoCrop } from "#/doc/patterns/shared/crop";
import { isRepeating } from "#/doc/patterns/shared/repeats";
import { notify, notifyUnreadableLink } from "#/editor/asking/toasts";
import { unlessTyping } from "#/editor/asking/typing";
import {
	readSettingsMode,
	rememberSettingsMode,
	type TPatternSettings,
} from "#/editor/commands/patterns";
import { exampleInHand, PATTERN_EXAMPLES } from "#/editor/examples/patternExamples";
import { openOnArrival, readKeptSoon } from "#/editor/keeping/persistence";
import { startWithNewPattern } from "#/editor/keeping/startAnew";
import { sizeOfThrow } from "#/editor/patterns/firstPatterns";
import { kindOfPicture } from "#/editor/patterns/kindShowcase";
import { patternBrought } from "#/editor/patterns/patternBrought";
import {
	heldNow,
	newThrow,
	readPatternView,
	readShowsHandles,
	rememberChosenSize,
	rememberPatternView,
	rememberShowsHandles,
	type TPatternView,
} from "#/editor/patterns/patternChoices";
import {
	DEFAULT_GRID,
	docOfPicture,
	fullTileOf,
	gridTilesOf,
	type IPatternPicture,
	MOST_GRID_SIDE,
	MOST_PICTURE_SIDE,
	patternFromLink,
	patternToLink,
	remixedGrid,
	shuffledGrid,
	tileAloneOf,
	tileSettingsOf,
	wholeSizeOf,
} from "#/editor/patterns/patternLink";
import { nearStepsOf, pageHistory } from "#/editor/patterns/pictureHistory";
import { thrownApart } from "#/editor/patterns/randomize";
import { patternShare, patternSourceOf } from "#/editor/sharing/shares";
import { forgetHash } from "#/lib/forgetHash";
import { AboutDialog } from "#/ui/dialogs/AboutDialog";
import { ShareDialog } from "#/ui/dialogs/ShareDialog";
import {
	Button,
	ColorField,
	Hint,
	IconButton,
	MenuItem,
	MenuSeparator,
	Popover,
	ResizeHandle,
	Section,
	Segmented,
	SegmentedField,
	SelectField,
	SliderField,
	Toaster,
	Tooltip,
	TooltipProvider,
	TourCard,
	Unseen,
	useDialogInFront,
	VectorField,
} from "#/ui/kit";
import { SimpleBar } from "#/ui/patternSimple/SimpleBar";
import type { TShelf } from "#/ui/patternSimple/shelves";
import type { IUndoButtonsProps } from "#/ui/shell/UndoButtons";
import { useCopiedAddress } from "#/ui/shell/useCopiedAddress";
import { useStackedLayout } from "#/ui/shell/useMediaQuery";

import { cropInWords, type ICropping } from "../handles/CropOverlay";
import type { IPlacingOnPicture } from "../handles/PlaceHandles";
import { PatternBar } from "../PatternBar";
import { fitsInPng, nameOfPicture, PatternExportMenu } from "../PatternExportMenu";
import { PatternVariations } from "../PatternVariations";
import { PatternWelcome } from "../PatternWelcome";
import { PictureBoundary } from "../PictureBoundary";
import { PLAY_PAGES, type TPlayAddress } from "../playPages";
import { Finishes } from "../settings/Finishes";
import type { IPatternMoves } from "../settings/MotionSettings";
import { PatternSettings } from "../settings/PatternSettings";
import type { IPicturePlaces } from "../settings/Placing";
import { SettingsShown, type TFullSettingsMode } from "../settings/SettingsShown";
import { Throws } from "../settings/Throws";
import { useTilesLook } from "../TilesLook";
import { usePatternKept } from "../usePatternKept";
import { usePatternPlayback } from "../usePatternPlayback";
import { usePatternTour } from "../usePatternTour";
import { usePictureHistory } from "../usePictureHistory";
import { MOST_IN_RUN } from "../variationLayout";

import { withCropOf } from "./crop";
import { BACK_TO_LINK_ABOUT, openingOf } from "./opening";
import { SharedPatternView } from "./PatternView";
import { type IPreviewProps, Preview } from "./Preview";
import { keptSideWidth, SIDE_WIDTH_KEY, SIDE_WIDTHS } from "./sideWidth";
import { LAYOUTS, SIZE_OPTIONS, SIZE_OWNERS, SIZES } from "./sizes";

import styles from "../PatternPage.module.css";

/**
 * The pattern generator as a page of its own: the settings beside a large picture, to save
 * as an image, send as a link or carry into the editor. For someone who wants a background
 * and nothing else.
 */
/** The grid's own settings, which its Reset puts back; its tiles' patterns are left as they are. */
const GRID_LAYOUT = ["columns", "rows", "gap", "backgroundColor"] as const;

interface IPatternPageProps {
	/** The generator: a pattern, its colors and the throws; else the editor, with every setting. */
	isGenerator?: boolean;
	/** A short link's id (`/p/<id>`): the page opens on the pattern it holds once it's read. */
	sharedId?: string;
}

export const PatternPage = ({ sharedId, isGenerator = false }: IPatternPageProps) => {
	// Each start over is a page of its own, which opens as a visit does.
	const [start, setStart] = useState(0);
	const startAnew = () => {
		startWithNewPattern();
		setStart(start + 1);
	};

	return sharedId ? (
		<SharedPatternView id={sharedId} />
	) : (
		<OwnPatternPage key={start} isGenerator={isGenerator} onStartAnew={startAnew} />
	);
};

/** The generator: the settings beside the picture, kept in this browser as it changes. */
const OwnPatternPage = ({
	isGenerator,
	onStartAnew,
}: Required<Pick<IPatternPageProps, "isGenerator">> & { onStartAnew: () => void }) => {
	const navigate = useNavigate();
	const [opening] = useState(openingOf);
	const { picture, setPicture, undoneTo, redoneTo, undo, redo, past, future, stepBy, endCrop } =
		usePictureHistory(opening.history, pageHistory);
	// The pattern as a link opened in this tab had it, so changes can be taken back to it.
	const [linkedPicture, setLinkedPicture] = useState(opening.linked);
	const [isSharing, setIsSharing] = useState(false);
	const [isAboutOpen, setIsAboutOpen] = useState(false);
	const [pickedTile, setPickedTile] = useState<number | null>(null);
	const [keepsProportion, setKeepsProportion] = useState(false);
	const isNarrow = useStackedLayout();
	const [isCustom, setIsCustom] = useState(false);
	const [sideWidth, setSideWidth] = useState(keptSideWidth);
	const { settings, grid, width, height } = picture;
	// One pattern is looked at alone or among variations of it; one a link brought,
	// alone.
	const [keptView, setView] = useState<TPatternView>(opening.fromLink ? "one" : readPatternView);
	const view = isGenerator ? "one" : keptView;
	const showView = (next: TPatternView) => {
		setView(next);
		rememberPatternView(next);
	};
	// The generator is the picture and a bar under it, for one pattern: a grid is the editor's.
	const [settingsMode, setSettingsMode] = useState<TFullSettingsMode>(() =>
		readSettingsMode() === "animate" ? "animate" : "all",
	);
	const isSimple = isGenerator && !grid.enabled;
	useEffect(() => {
		if (isGenerator && grid.enabled) {
			notify("A grid opens in the pattern editor.");
			void navigate({ to: "/patterns/editor", replace: true });
		}
	}, [isGenerator, grid.enabled]);
	const [shelf, setShelf] = useState<TShelf | null>(null);
	const showSettings = (mode: TFullSettingsMode) => {
		setSettingsMode(mode);
		rememberSettingsMode(mode);
	};
	const hasUndoInColumn = isNarrow;
	const changeGrid = (patch: Partial<typeof grid>) =>
		setPicture({ ...picture, grid: { ...grid, ...patch } });
	// How one pattern moves, and where the playhead is: the settings column and the picture show
	// the settings as they are there. One a link brought is still until it's played.
	const {
		motion,
		playhead,
		setTime,
		setPlaying,
		isHeld,
		setHeld,
		shownSettings,
		shownPicture,
		player,
		loop,
		isPlaying,
	} = usePatternPlayback(picture, opening.startsAt);
	// The generator and the pattern editor are one page, kept from one to the other: what played on
	// the one is still on the other, until it's played there.
	useEffect(() => {
		setPlaying(false);
	}, [isGenerator]);
	// A pattern that starts moving plays, so the choice shows at once; one that stops, stops. An
	// example put in hand is still, at its start, until someone plays it: it was picked for its
	// looks. A first keyframe set by hand moves nothing yet: the playhead stays where it is, to be
	// moved to where the next one goes.
	const followMotion = (next: TPatternMotion | undefined, startsOver = false) => {
		const moves = !!next && next.tracks.length > 0;
		const isFirstKey = !!next && next.tracks.every((track) => track.keys.length === 1);

		if (moves && !isFirstKey && motion.tracks.length === 0 && !startsOver) {
			setTime(0);
			setPlaying(true);
		}

		if (!moves || startsOver) {
			setPlaying(false);
			setTime(0);
		}
	};
	// Asked once: it's gone from the address at the next render.
	const [hasBrought] = useState(
		() => opening.fromLink !== null || !!window.history.state?.isNewHere,
	);
	const tour = usePatternTour({
		settings,
		isNewcomer: opening.isNewcomer,
		hasBrought,
		isGenerator,
	});
	const patternMoves: IPatternMoves = {
		motion,
		base: settings,
		time: playhead,
		onChange: (next, base, startsOver) => {
			setPicture({ ...picture, motion: next, settings: base ?? picture.settings });
			followMotion(next, startsOver);
		},
		onHold: setHeld,
	};
	// What's undone or redone is a picture as it was, named by its own size again.
	const step = (to: IPatternPicture | undefined, take: () => void) => {
		if (to) {
			take();
			followMotion(to.motion);
			setIsCustom(false);
		}
	};
	const undoButtons: IUndoButtonsProps = {
		canUndo: !!undoneTo,
		canRedo: !!redoneTo,
		onUndo: () => step(undoneTo, undo),
		onRedo: () => step(redoneTo, redo),
	};
	const hasDialog = useDialogInFront() !== null;
	const undoKey = unlessTyping(undoButtons.onUndo);
	const redoKey = unlessTyping(undoButtons.onRedo);
	useHotkeys(
		[
			{ hotkey: "Mod+Z", ...undoKey, options: { ...undoKey.options, meta: { name: "Undo" } } },
			{
				hotkey: "Mod+Shift+Z",
				...redoKey,
				options: { ...redoKey.options, meta: { name: "Redo" } },
			},
			{ hotkey: "Mod+Y", ...redoKey, options: { ...redoKey.options, meta: { name: "Redo" } } },
		],
		{ enabled: !hasDialog },
	);
	const changeSettings = (next: TPatternSettings) =>
		setPicture({
			...picture,
			...withSettingsEdit(settings, motion, shownSettings, next, playhead),
		});
	// What was in hand before, shown beside the variations to go back to by its picture.
	const { earlier, later } = useMemo(
		() => nearStepsOf({ past, picture, future }, MOST_IN_RUN),
		[past, picture, future],
	);
	// A throw is new settings, a variation taken too: what moves the pattern is made again for it,
	// and of keyframes of one's own Remix (`keepsOwn`) keeps those it didn't change.
	const takeThrow = (taken: TPatternSettings, keepsOwn = true, size = { width, height }) => {
		const next = keepsOwn ? withMovingSkyKept(motion, settings, taken) : taken;

		if (motion.tracks.length === 0) {
			setPicture({ ...picture, ...size, settings: next });

			return;
		}

		const moved = motionAfterThrow(motion, settings, next, keepsOwn);
		setPicture({ ...picture, ...size, settings: next, motion: moved });
		followMotion(moved);
	};
	/** The generator's throws fit the phone it's on; a tile that repeats is the size it is. */
	const sizeToThrow = () =>
		isRepeating(settings) ? { width, height } : sizeOfThrow({ width, height });
	// Hotspots or orbs placed on the picture itself; it ends when another kind is picked, and with a throw or an example (`PatternSettings`).
	const [placingIn, setPlacingIn] = useState<IPlacedList["id"] | null>(null);
	const placedList = grid.enabled
		? undefined
		: allPlacedOf(shownSettings, picture).find((one) => one.id === placingIn);
	const [pickedPlaceIds, setPickedPlaceIds] = useState<IPicturePlaces["pickedIds"]>({});
	const pickPlace = (list: IPlacedList["id"], id: string) =>
		setPickedPlaceIds((ids) => ({ ...ids, [list]: id }));
	const [addingToPicture, setAddingToPicture] = useState<string | null>(null);
	useEffect(() => {
		setPlacingIn(null);
	}, [grid.enabled, settings.kind, isSimple]);
	const pickedPlace =
		placedList && pickedIn(placedList.items, pickedPlaceIds[placedList.id] ?? null);
	// What a click adds: what was chosen for it, else another like the one picked.
	const adding = addingToPicture ?? pickedPlace?.addedAs ?? null;
	const placing: IPlacingOnPicture | undefined =
		placedList && view === "one"
			? {
					list: placedList,
					// A finish is on all of the picture, its margin too where it's filled.
					margin: placedList.isOnWhole ? unfinishedMarginOf(shownSettings) : shownSettings.margin,
					crop: placedList.isOnWhole ? null : cropOf(shownSettings),
					pickedId: pickedPlaceIds[placedList.id] ?? null,
					onPick: (id) => pickPlace(placedList.id, id),
					adding,
					onAddingChange: setAddingToPicture,
					onAdd: (x, y) => {
						if ((placedList.count ?? placedList.items.length) < placedList.most) {
							const { patch, id } = placedList.withAdded(
								{ x, y },
								adding ?? undefined,
								pickedPlace?.id,
							);
							changeSettings({ ...shownSettings, ...patch });
							pickPlace(placedList.id, id);
						}
					},
					onMove: (id, x, y) =>
						changeSettings({ ...shownSettings, ...placedList.withMoved(id, x, y) }),
					onRemove: (id) => changeSettings({ ...shownSettings, ...placedList.without(id) }),
					onTip: (id, size, tip) =>
						changeSettings({ ...shownSettings, ...placedList.withTip?.(id, size, tip) }),
					onEnd: (id, x, y) =>
						changeSettings({ ...shownSettings, ...placedList.withEndAt?.(id, x, y) }),
					onDone: () => setPlacingIn(null),
				}
			: undefined;
	const resizeSide = (next: number) => {
		setSideWidth(next);

		try {
			window.localStorage.setItem(SIDE_WIDTH_KEY, String(next));
		} catch {
			// A browser that keeps nothing still resizes for this visit.
		}
	};
	usePatternKept({ past, picture, future, linked: linkedPicture });
	// The address stays clean: a link that brought a pattern is taken off once it's applied.
	// Copy link makes the link to send.
	useEffect(() => {
		if (window.location.hash) {
			window.history.replaceState(window.history.state, "", window.location.pathname);
		}
	}, [picture]);
	const kindInHand = kindOfPicture(picture);
	const kindName = kindInHand && patternKindOf(kindInHand).name;
	// An example just as it came has a page of its own.
	const example = useMemo(
		() => (kindInHand ? exampleInHand(PATTERN_EXAMPLES, settings, motion) : null),
		[kindInHand, settings, motion],
	);
	useEffect(() => {
		// The editor is a click away: what it opens on is read in the meantime.
		readKeptSoon();

		if (opening.isUnreadable) {
			notifyUnreadableLink("pattern");
		}
	}, [opening]);
	// A link pasted into the address bar of this page, which doesn't load it again.
	useEffect(() => {
		const arrive = () => {
			if (window.location.hash.length < 2) {
				return;
			}

			const shared = patternFromLink(window.location.hash, picture);

			if (shared) {
				setPicture(shared);
				setLinkedPicture(shared);
				setView("one");
				setTime(0);
				setPlaying(false);
			} else {
				notifyUnreadableLink("pattern");
				forgetHash();
			}
		};
		window.addEventListener("hashchange", arrive);

		return () => window.removeEventListener("hashchange", arrive);
	}, [picture]);
	const preset = SIZES.find((size) => size.width === width && size.height === height);
	const sizeName = isCustom || !preset ? "custom" : preset.value;
	// A tile is worked on only while the grid shows and still has it.
	const tile =
		grid.enabled && pickedTile !== null && pickedTile < grid.columns * grid.rows
			? pickedTile
			: null;
	const tileSettings = tile === null ? null : tileSettingsOf(grid, tile);
	const setTile = (index: number, own: TPatternSettings | null) => {
		const { [index]: _dropped, ...others } = grid.ownTiles;
		changeGrid({ ownTiles: own ? { ...others, [index]: own } : others });
	};
	const whole = wholeSizeOf(picture);
	const [firstTile] = grid.enabled ? gridTilesOf(picture) : [];
	const tileSize = firstTile
		? `${Math.round(firstTile.box.maxX - firstTile.box.minX)} × ${Math.round(firstTile.box.maxY - firstTile.box.minY)}`
		: "";
	const canSavePng = fitsInPng(whole, 1);
	const colorsShown = tileSettings?.colors ?? settings.colors;
	const palette = useMemo(() => [...new Set(colorsShown)], [colorsShown]);
	const { copyAddress, isCopied } = useCopiedAddress();
	const copyLink = () =>
		copyAddress(`/patterns#${patternToLink(picture)}`, "Anyone who opens it sees this pattern.");
	// What a short link is listed as in this browser: the kind of pattern, or a grid.
	const shareName = nameOfPicture(picture);
	const isAsLinked =
		linkedPicture !== null && patternToLink(linkedPicture) === patternToLink(picture);
	const goBackTo = (linked: IPatternPicture) => {
		setPickedTile(null);
		setPicture(linked);
	};
	const openInEditor = () => {
		openOnArrival(docOfPicture(picture));
		void navigate({ to: "/editor" });
	};
	const openInPlayPage = (to: TPlayAddress) => {
		patternBrought.picture = picture;
		void navigate({ to });
	};
	/** By its name in the top bar, which works for a grid too: there's no one pattern to bring then. */
	const goToPlayPage = (to: TPlayAddress) =>
		grid.enabled ? void navigate({ to }) : openInPlayPage(to);
	const { look: tilesLook, control: tilesControl } = useTilesLook(picture);
	const [showsHandles, setShowsHandles] = useState(readShowsHandles);
	// The picture as it was when something on it was taken hold of, for a drag that's dropped.
	const heldFrom = useRef<IPatternPicture | null>(null);
	const grips: IPreviewProps["grips"] = {
		settings: tileSettings ?? shownSettings,
		onChange: tile === null ? changeSettings : (next) => setTile(tile, next),
		// A pattern that moves waits where it is meanwhile, and goes on from there.
		onHold: (isHeldNow, isDropped) => {
			setHeld(isHeldNow);

			if (isHeldNow) {
				heldFrom.current = picture;
			} else if (isDropped && heldFrom.current) {
				setPicture(heldFrom.current);
			}
		},
		onPick: pickPlace,
	};
	// Cropped on the picture itself: how it was when that began, to be put back to.
	const [croppedFrom, setCroppedFrom] = useState<IPatternPicture | null>(null);
	const cropButton = useRef<HTMLButtonElement>(null);
	const inHand = tileSettings ?? shownSettings;
	const cropOff =
		!grid.enabled && view === "variations"
			? "Variations show six patterns at once. Pick One to crop yours."
			: grid.enabled && tile === null
				? "Click a pattern in the picture to crop it"
				: whyNoCrop(inHand);
	const stopCropping = () => {
		setCroppedFrom(null);
		setHeld(false);
	};
	useEffect(() => {
		if (croppedFrom) {
			stopCropping();
		}
	}, [grid.enabled, tile, settings.kind, view, placingIn, isSimple, cropOff === null]);
	const cropping: ICropping | undefined =
		croppedFrom && !cropOff
			? {
					crop: inHand.crop,
					onChange: (crop) => grips.onChange({ ...inHand, crop }),
					onDone: () => {
						endCrop(croppedFrom, true);
						stopCropping();
					},
					onCancel: () => {
						endCrop(croppedFrom, false, () => setPicture(withCropOf(croppedFrom, picture, tile)));
						stopCropping();
					},
				}
			: undefined;
	// The keyboard goes back to the button that began it, which was away meanwhile.
	const isCropping = cropping !== undefined;
	const wasCropping = useRef(false);
	useEffect(() => {
		if (wasCropping.current && !isCropping && document.activeElement === document.body) {
			cropButton.current?.focus({ preventScroll: true });
		}

		wasCropping.current = isCropping;
	}, [isCropping]);
	const crop = cropOff ? null : cropOf(inHand);
	// Each of the variations is shown as one tile.
	const tilesShown = grid.enabled || view === "one" ? tilesControl : null;
	// What's set about the picture itself sits under it, apart from the pattern's settings: its
	// size in a popup (named by its preset and the size it comes out at), one pattern or a grid,
	// and how many of a tile's copies show.
	const presetField = (label: string) => (
		<SelectField
			label={label}
			hint="How large the picture is, by what it's for: with Repeats on, how large its tile is. Custom takes any width and height."
			value={sizeName}
			options={SIZE_OPTIONS}
			onChange={(name) => {
				const size = SIZES.find((one) => one.value === name);
				setIsCustom(name === "custom");

				if (size && name !== "custom") {
					rememberChosenSize(size);
					setPicture({ ...picture, width: size.width, height: size.height });
				}
			}}
		/>
	);
	const sidesField = (label: string) => (
		<VectorField
			label={label}
			hint="The picture's width and height, in pixels."
			labels={["W", "H"]}
			value={[width, height]}
			min={16}
			max={MOST_PICTURE_SIDE}
			suffix="px"
			link={{
				isLinked: keepsProportion,
				onChange: setKeepsProportion,
				label: keepsProportion ? "Unlink width and height" : "Link width and height",
				about: "Linked, changing one changes the other by as much, so the shape stays the same.",
			}}
			onChange={([nextWidth, nextHeight]) => {
				setIsCustom(true);
				const sideOf = (side: number) =>
					Math.min(Math.max(Math.round(side), 16), MOST_PICTURE_SIDE);
				const size = { width: sideOf(nextWidth), height: sideOf(nextHeight) };
				rememberChosenSize(size);
				setPicture({ ...picture, ...size });
			}}
		/>
	);
	const pictureControls = (
		<div
			className={styles.controls}
			data-is-crowded=""
			data-has-tiles={tilesShown ? "" : undefined}
			data-moves={player ? "" : undefined}
		>
			<Popover
				label="Image size"
				side="top"
				trigger={
					<Button size="sm" icon="maximize">
						<span className={styles.sizeName}>
							{preset && !isCustom ? preset.name : "Custom"} ·{" "}
						</span>

						<span className={styles.sizeNumbers}>{`${whole.width} × ${whole.height}`}</span>
					</Button>
				}
			>
				<div className={styles.sizeFields}>
					{presetField("Preset")}

					{sidesField("Size")}

					<SegmentedField
						label="Size is of"
						hint="For a grid: whether the size is the whole grid's, with the patterns sharing it, or each pattern's, with the whole image as large as they add up to."
						value={grid.sizesEachTile ? "each" : "whole"}
						options={SIZE_OWNERS}
						disabled={!grid.enabled}
						onChange={(owner) => changeGrid({ sizesEachTile: owner === "each" })}
					/>
				</div>
			</Popover>

			<Tooltip label="Choose the part of the pattern that shows: move, zoom and turn it. The picture keeps its size.">
				<span className={styles.shows}>
					<Button
						ref={cropButton}
						size="sm"
						icon="crop"
						disabled={!!cropOff}
						disabledReason={cropOff ?? undefined}
						onClick={() => {
							setPlacingIn(null);
							setCroppedFrom(picture);
							// A pattern that moves waits where it is meanwhile.
							setHeld(true);
						}}
					>
						<span className={styles.actionName}>Crop</span>

						{crop && (
							<span className={styles.cropShown}>
								{` · ${cropInWords(crop, tile === null ? picture : fullTileOf(picture))}`}
							</span>
						)}
					</Button>
				</span>
			</Tooltip>

			<Tooltip label="One pattern, that pattern among six variations to choose from, or a grid of tiles with a different one in each">
				<span className={styles.shows}>
					<Segmented
						size="sm"
						label="Shows"
						value={grid.enabled ? "grid" : view}
						options={LAYOUTS}
						onChange={(layout) => {
							if (layout !== "grid") {
								showView(layout);
								setPlacingIn(null);
							}

							if (grid.enabled !== (layout === "grid")) {
								changeGrid({ enabled: layout === "grid" });
							}
						}}
					/>
				</span>
			</Tooltip>

			{tilesShown}
		</div>
	);

	const shareItems = (
		<>
			<MenuItem
				label="Share this pattern…"
				icon="link"
				description="A short link anyone can open"
				onClick={() => setIsSharing(true)}
			/>

			<MenuItem
				label={`Copy link to the ${kindName ?? "kind's"} page`}
				icon="file"
				description={
					kindName
						? `What ${kindName} can be, not this exact pattern`
						: "A grid holds many kinds, so it has no page"
				}
				disabled={!kindInHand}
				onClick={() =>
					kindInHand &&
					void copyAddress(
						addressOfKind(kindInHand),
						`It shows what ${kindName} can be, not this exact pattern.`,
					)
				}
			/>

			<MenuItem
				label={`Copy link to ${example ? `“${example.name}”` : "the example"}`}
				icon="image"
				description={
					example
						? "This example's own page, previewed with its picture"
						: "Once an example is in hand, just as it came"
				}
				disabled={!example}
				onClick={() =>
					example &&
					void copyAddress(addressOfExample(example), "Anyone who opens it sees this example.")
				}
			/>
		</>
	);
	const openItems = PLAY_PAGES.map(({ id, name, icon, takesIn, address }) => (
		<MenuItem
			key={id}
			label={`Open in ${name}`}
			icon={icon}
			description={grid.enabled ? "For one pattern, not a grid" : takesIn}
			disabled={grid.enabled}
			onClick={() => openInPlayPage(address)}
		/>
	));

	return (
		<TooltipProvider>
			<div
				className={styles.page}
				data-view={isSimple ? "simple" : grid.enabled ? "grid" : view}
				style={
					{
						"--side-width": `${sideWidth}px`,
						"--picture-color": shownSettings.colors[0],
					} as CSSProperties
				}
			>
				<PatternBar
					at={isGenerator ? "/patterns/generator" : "/patterns/editor"}
					onPlay={goToPlayPage}
					className={styles.top}
					// On a phone they're beside the throws, under a thumb.
					undo={isNarrow ? undefined : undoButtons}
					copyLink={{ isDone: isCopied, onClick: () => void copyLink() }}
					back={
						linkedPicture && {
							about: BACK_TO_LINK_ABOUT,
							isThere: isAsLinked,
							onBack: () => goBackTo(linkedPicture),
						}
					}
					openIn={{ label: "Open in editor", icon: "edit", onClick: openInEditor }}
					exportMenu={(look) => (
						<PatternExportMenu
							picture={picture}
							time={playhead}
							onHold={setHeld}
							// The generator doesn't make them move, but one that came moving can be saved so.
							hasAnimation={!isGenerator || motion.tracks.length > 0}
							{...look}
						/>
					)}
					more={
						<>
							{openItems}

							<MenuSeparator />

							{shareItems}
						</>
					}
					onAbout={() => setIsAboutOpen(true)}
				/>

				{/* Beside what it's about, and out of the way of anything done on the picture. */}
				{tour.welcome && (
					<PatternWelcome {...tour.welcome} brought={tour.hasBrought ? shownPicture : null} />
				)}

				{tour.card && !grid.enabled && !cropping && !placing && !hasDialog && (
					<TourCard
						{...tour.card}
						side={isNarrow ? "bottom" : tour.card.side}
						howToReturn="To see it again, open About in the menu at the top right."
					>
						{tour.card.text}
					</TourCard>
				)}

				{isSimple ? (
					<SimpleBar
						settings={shownSettings}
						onChange={changeSettings}
						onRandomize={() => {
							const size = sizeToThrow();
							takeThrow(thrownApart(settings, size), false, size);
						}}
						onRemix={() => {
							const size = sizeToThrow();
							takeThrow(thrownFrom(settings, newThrow(), heldNow(), true, size), true, size);
						}}
						onShuffle={() =>
							changeSettings(
								withMovingSkyKept(
									motion,
									shownSettings,
									shuffled(shownSettings, undefined, picture),
								),
							)
						}
						undo={hasUndoInColumn ? undoButtons : undefined}
						pictureSize={{ width, height }}
						swatches={palette}
						sizeFields={
							<>
								{presetField("Image size")}

								{sizeName === "custom" && sidesField("Dimensions")}
							</>
						}
						onGoToEditor={() => void navigate({ to: "/patterns/editor" })}
						shelf={shelf}
						onShelfChange={setShelf}
						example={example}
						onExample={({ motion: its, settings: whole }) =>
							patternMoves.onChange(its, whole, true)
						}
						onFinish={(finishes) => {
							const next = { ...settings, finishes };
							patternMoves.onChange(motionAfterThrow(motion, settings, next, true), next);
						}}
						moves={patternMoves}
					/>
				) : (
					<aside className={styles.side}>
						<ResizeHandle
							label="Resize settings"
							edge="right"
							value={sideWidth}
							min={SIDE_WIDTHS.min}
							max={SIDE_WIDTHS.max}
							onChange={resizeSide}
							onReset={() => resizeSide(SIDE_WIDTHS.start)}
						/>

						<Unseen as="h2">Settings</Unseen>

						<div className={styles.settings}>
							{tile !== null && tileSettings ? (
								<>
									<div className={styles.tile}>
										<span className={styles.tileName}>Tile {tile + 1}</span>

										<Button size="sm" icon="chevronLeft" onClick={() => setPickedTile(null)}>
											Back
										</Button>
									</div>

									<div className={styles.tileActions}>
										<Tooltip label="Makes this the one pattern, filling the whole picture. The grid is kept: Shows brings it back.">
											<Button
												size="sm"
												icon="maximize"
												block
												onClick={() => {
													setPickedTile(null);
													setPicture({
														...picture,
														settings: tileAloneOf(picture, tile),
														grid: { ...grid, enabled: false },
													});
												}}
											>
												Use alone
											</Button>
										</Tooltip>

										<Button
											size="sm"
											icon="undo"
											block
											disabled={!grid.ownTiles[tile]}
											onClick={() => setTile(tile, null)}
										>
											Back to random
										</Button>
									</div>

									<PatternSettings
										settings={tileSettings}
										swatches={palette}
										undo={hasUndoInColumn ? undoButtons : undefined}
										isTile
										shown={{ mode: settingsMode, onChange: showSettings }}
										pictureSize={fullTileOf(picture)}
										onChange={(next) => setTile(tile, next)}
									/>
								</>
							) : grid.enabled ? (
								<>
									<Throws
										isForAll
										undo={hasUndoInColumn ? undoButtons : undefined}
										onRandomize={() => changeGrid({ seed: grid.seed + 1, ownTiles: {} })}
										onRemix={() =>
											changeGrid(remixedGrid(picture, Math.floor(Math.random() * 1e9)))
										}
										onShuffle={() => changeGrid(shuffledGrid(picture))}
									/>

									<div className={styles.section}>
										<Section
											title="Grid"
											id="patterns.grid"
											action={
												<IconButton
													size="sm"
													icon="reset"
													label="Reset the grid's columns, rows, gap and background"
													disabled={GRID_LAYOUT.every((key) => grid[key] === DEFAULT_GRID[key])}
													onClick={() =>
														changeGrid(
															Object.fromEntries(
																GRID_LAYOUT.map((key) => [key, DEFAULT_GRID[key]]),
															),
														)
													}
												/>
											}
										>
											<Hint>
												{grid.sizesEachTile
													? `The whole image is ${whole.width} × ${whole.height} px.`
													: `Each pattern is ${tileSize} px.`}{" "}
												Click one in the picture to change it.
											</Hint>

											{!canSavePng && (
												<Hint tone="warning">
													That's too large to save as a PNG. SVG still works, or use fewer columns
													and rows.
												</Hint>
											)}

											<SliderField
												label="Columns"
												value={grid.columns}
												min={1}
												max={MOST_GRID_SIDE}
												step={1}
												onChange={(columns) => changeGrid({ columns })}
											/>

											<SliderField
												label="Rows"
												value={grid.rows}
												min={1}
												max={MOST_GRID_SIDE}
												step={1}
												onChange={(rows) => changeGrid({ rows })}
											/>

											<SliderField
												label="Gap"
												hint="The space between tiles and round the edge, which shows the background."
												value={grid.gap}
												min={0}
												max={200}
												step={1}
												suffix="px"
												onChange={(gap) => changeGrid({ gap })}
											/>

											<ColorField
												label="Background"
												value={grid.backgroundColor}
												swatches={palette}
												onChange={(backgroundColor) => changeGrid({ backgroundColor })}
											/>
										</Section>
									</div>

									{/* The finishes are the whole picture's, shown on its first tile. */}
									<Finishes
										isAll
										settings={{ ...tileSettingsOf(grid, 0), finishes: settings.finishes }}
										pictureSize={fullTileOf(picture)}
										swatches={palette}
										keyOf={() => undefined}
										onChange={(patch) =>
											setPicture({ ...picture, settings: { ...settings, ...patch } })
										}
									/>

									<SettingsShown
										value={settingsMode}
										onChange={() => {}}
										disabledReason="Click a pattern in the picture to change its settings"
									/>
								</>
							) : (
								<PatternSettings
									settings={shownSettings}
									swatches={palette}
									moves={patternMoves}
									undo={hasUndoInColumn ? undoButtons : undefined}
									places={{
										placingIn: placing ? placing.list.id : null,
										// They're placed on the pattern alone, where it's large.
										onPlacingIn: (list) => {
											setPlacingIn(list);
											// In a land it starts with another like the one picked.
											setAddingToPicture((what) => (list === "things" ? null : what));

											if (list) {
												showView("one");
											}
										},
										pickedIds: pickedPlaceIds,
										onPick: pickPlace,
									}}
									shown={{ mode: settingsMode, onChange: showSettings }}
									pictureSize={{ width, height }}
									onChange={changeSettings}
								/>
							)}
						</div>
					</aside>
				)}

				<main className={styles.main}>
					<PictureBoundary
						picture={shownPicture}
						controls={isSimple ? null : pictureControls}
						player={player}
						onStartAnew={onStartAnew}
					>
						{view === "variations" && !grid.enabled ? (
							<PatternVariations
								picture={shownPicture}
								loop={loop}
								settings={settings}
								onTake={(taken) => takeThrow(taken)}
								earlier={earlier}
								later={later}
								onStep={({ picture: to, by }) => step(to, () => stepBy(by))}
								controls={pictureControls}
								player={player}
							/>
						) : (
							<Preview
								picture={shownPicture}
								pickedTile={tile}
								onPickTile={setPickedTile}
								controls={pictureControls}
								player={player}
								loop={loop}
								isPlaying={isPlaying}
								isHeld={isHeld}
								placing={placing}
								grips={showsHandles && (tile !== null || !grid.enabled) ? grips : undefined}
								cropping={cropping}
								handles={{
									areShown: showsHandles,
									onChange: (shows) => {
										setShowsHandles(shows);
										rememberShowsHandles(shows);
									},
								}}
								tiles={tilesLook}
								isBare={isSimple}
								isPeek={isSimple && shelf !== null && isNarrow}
							/>
						)}
					</PictureBoundary>
				</main>
			</div>

			<AboutDialog
				open={isAboutOpen}
				onOpenChange={setIsAboutOpen}
				// The generator needs no showing round: it's a picture and a few buttons.
				onShowAround={
					isGenerator
						? undefined
						: () => {
								setIsAboutOpen(false);
								tour.start();
							}
				}
				whyNoTour={grid.enabled ? "For one pattern, not a grid" : undefined}
			/>

			<ShareDialog
				kind="pattern"
				open={isSharing}
				onClose={() => setIsSharing(false)}
				name={shareName}
				of={patternSourceOf(picture)}
				request={() => patternShare(picture, shareName)}
			/>

			<Toaster />
		</TooltipProvider>
	);
};
