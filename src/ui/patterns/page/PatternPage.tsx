import { useHotkeys } from "@tanstack/react-hotkeys";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";

import { shuffled, thrownFrom } from "#/doc/patterns/holds";
import { withSettingsEdit } from "#/doc/patterns/motion/keys";
import type { TPatternMotion } from "#/doc/patterns/motion/patternMotion";
import { motionAfterThrow, withMovingSkyKept } from "#/doc/patterns/motion/usingPresets";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { isRepeating } from "#/doc/patterns/shared/repeats";
import { notify, notifyUnreadableLink } from "#/editor/asking/toasts";
import { unlessTyping } from "#/editor/asking/typing";
import { readSettingsMode, rememberSettingsMode } from "#/editor/commands/patterns";
import { exampleInHand, PATTERN_EXAMPLES } from "#/editor/examples/patternExamples";
import { openOnArrival, readKeptSoon } from "#/editor/keeping/persistence";
import { startWithNewPattern } from "#/editor/keeping/startAnew";
import { sizeOfThrow } from "#/editor/patterns/firstPatterns";
import { kindOfPicture } from "#/editor/patterns/kindShowcase";
import { patternBrought } from "#/editor/patterns/patternBrought";
import {
	heldNow,
	readPatternView,
	readShowsHandles,
	rememberPatternView,
	rememberShowsHandles,
	type TPatternView,
} from "#/editor/patterns/patternChoices";
import {
	docOfPicture,
	fullTileOf,
	type IPatternPicture,
	patternFromLink,
	patternToLink,
	wholeSizeOf,
} from "#/editor/patterns/patternLink";
import { nearStepsOf, pageHistory } from "#/editor/patterns/pictureHistory";
import { thrownApart } from "#/editor/patterns/randomize";
import { patternShare, patternSourceOf } from "#/editor/sharing/shares";
import { forgetHash } from "#/lib/forgetHash";
import { newSeed } from "#/lib/newSeed";
import { AboutDialog } from "#/ui/dialogs/AboutDialog";
import { ShareDialog } from "#/ui/dialogs/ShareDialog";
import {
	MenuItem,
	MenuSeparator,
	Toaster,
	TooltipProvider,
	TourCard,
	useDialogInFront,
} from "#/ui/kit";
import { SimpleBar } from "#/ui/patternSimple/SimpleBar";
import type { TShelf } from "#/ui/patternSimple/shelves";
import type { IUndoButtonsProps } from "#/ui/shell/UndoButtons";
import { useCopiedAddress } from "#/ui/shell/useCopiedAddress";
import { useStackedLayout } from "#/ui/shell/useMediaQuery";

import { PatternBar } from "../PatternBar";
import { nameOfPicture, PatternExportMenu } from "../PatternExportMenu";
import { PatternVariations } from "../PatternVariations";
import { PatternWelcome } from "../PatternWelcome";
import { PictureBoundary } from "../PictureBoundary";
import { PLAY_PAGES, type TPlayAddress } from "../playPages";
import type { IPatternMoves } from "../settings/MotionSettings";
import { PatternSettings } from "../settings/PatternSettings";
import { SettingsShown, type TFullSettingsMode } from "../settings/SettingsShown";
import { useTilesLook } from "../TilesLook";
import { usePatternKept } from "../usePatternKept";
import { usePatternPlayback } from "../usePatternPlayback";
import { usePatternTour } from "../usePatternTour";
import { usePictureHistory } from "../usePictureHistory";
import { MOST_IN_RUN } from "../variationLayout";

import { GridSettings } from "./GridSettings";
import { SizePresetField, SizeSidesField } from "./ImageSizeFields";
import { BACK_TO_LINK_ABOUT, openingOf } from "./opening";
import { SharedPatternView } from "./PatternView";
import { PictureControls } from "./PictureControls";
import { type IPreviewProps, Preview } from "./Preview";
import { SettingsColumn } from "./SettingsColumn";
import { ShareItems } from "./ShareItems";
import { useSideWidth } from "./sideWidth";
import { TileHead } from "./TileHead";
import { useCropping } from "./useCropping";
import { useImageSize } from "./useImageSize";
import { usePickedTile } from "./usePickedTile";
import { usePlacing } from "./usePlacing";

import styles from "../PatternPage.module.css";

interface IPatternPageProps {
	/** The generator: a pattern, its colors and the throws; else the editor, with every setting. */
	isGenerator?: boolean;
	/** A short link's id (`/p/<id>`): the page opens on the pattern it holds once it's read. */
	sharedId?: string;
}

/** The pattern generator as a page of its own: the settings beside a large picture, to save or carry on with. */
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
	const isNarrow = useStackedLayout();
	const { sideWidth, resizeSide } = useSideWidth();
	const size = useImageSize(picture, setPicture);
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
	const { tile, tileSettings, setTile, setPickedTile, putAlone } = usePickedTile(
		picture,
		setPicture,
	);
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
			size.nameAgain();
		}
	};
	const undoButtons: IUndoButtonsProps = {
		canUndo: !!undoneTo,
		canRedo: !!redoneTo,
		onUndo: () => step(undoneTo, undo),
		onRedo: () => step(redoneTo, redo),
	};
	// On a phone they're beside the throws, under a thumb.
	const undoInColumn = isNarrow ? undoButtons : undefined;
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
	const { placingIn, placing, places, pickPlace, endPlacing } = usePlacing({
		picture,
		shownSettings,
		isAlone: view === "one",
		isSimple,
		onStart: () => showView("one"),
		onChange: changeSettings,
	});
	usePatternKept({ past, picture, future, linked: linkedPicture });
	// The address stays clean: a link that brought a pattern is taken off once it's applied.
	// Copy link makes the link to send.
	useEffect(() => {
		if (window.location.hash) {
			window.history.replaceState(window.history.state, "", window.location.pathname);
		}
	}, [picture]);
	const kindInHand = kindOfPicture(picture);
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
	const whole = wholeSizeOf(picture);
	const colorsShown = tileSettings?.colors ?? settings.colors;
	const swatches = useMemo(() => [...new Set(colorsShown)], [colorsShown]);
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
	const { cropping, crop, cropOff, cropButton, startCropping } = useCropping({
		picture,
		setPicture,
		endCrop,
		inHand: tileSettings ?? shownSettings,
		onChange: grips.onChange,
		tile,
		view,
		placingIn,
		isSimple,
		onHold: setHeld,
	});
	// Each of the variations is shown as one tile.
	const tilesShown = grid.enabled || view === "one" ? tilesControl : null;
	const layout = grid.enabled ? "grid" : view;
	const pictureControls = (
		<PictureControls
			size={size}
			whole={whole}
			sizesEachTile={grid.sizesEachTile}
			onSizesEachTile={(sizesEachTile) => changeGrid({ sizesEachTile })}
			layout={layout}
			onLayoutChange={(next) => {
				if (next !== "grid") {
					showView(next);
					endPlacing();
				}

				if (grid.enabled !== (next === "grid")) {
					changeGrid({ enabled: next === "grid" });
				}
			}}
			crop={{
				now: crop,
				pictureSize: tile === null ? picture : fullTileOf(picture),
				whyOff: cropOff,
				button: cropButton,
				onStart: () => {
					endPlacing();
					startCropping();
				},
			}}
			tiles={tilesShown}
			isMoving={!!player}
		/>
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
				data-view={isSimple ? "simple" : layout}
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

							<ShareItems
								kind={kindInHand}
								example={example}
								onShare={() => setIsSharing(true)}
								copyAddress={(address, about) => void copyAddress(address, about)}
							/>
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
							takeThrow(thrownFrom(settings, newSeed(), heldNow(), true, size), true, size);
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
						undo={undoInColumn}
						pictureSize={{ width, height }}
						swatches={swatches}
						sizeFields={
							<>
								<SizePresetField label="Image size" size={size} />

								{size.isCustom && <SizeSidesField label="Dimensions" size={size} />}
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
					<SettingsColumn width={sideWidth} onResize={resizeSide}>
						{tile !== null && tileSettings ? (
							<>
								<TileHead
									index={tile}
									hasOwn={!!grid.ownTiles[tile]}
									onBack={() => setPickedTile(null)}
									onUseAlone={() => putAlone(tile)}
									onBackToRandom={() => setTile(tile, null)}
								/>

								<PatternSettings
									settings={tileSettings}
									swatches={swatches}
									undo={undoInColumn}
									isTile
									shown={{ mode: settingsMode, onChange: showSettings }}
									pictureSize={fullTileOf(picture)}
									onChange={(next) => setTile(tile, next)}
								/>
							</>
						) : grid.enabled ? (
							<>
								<GridSettings
									picture={picture}
									onChange={setPicture}
									swatches={swatches}
									undo={undoInColumn}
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
								swatches={swatches}
								moves={patternMoves}
								undo={undoInColumn}
								places={places}
								shown={{ mode: settingsMode, onChange: showSettings }}
								pictureSize={{ width, height }}
								onChange={changeSettings}
							/>
						)}
					</SettingsColumn>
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
