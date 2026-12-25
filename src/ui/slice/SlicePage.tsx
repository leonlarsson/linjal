import { useHotkeys } from "@tanstack/react-hotkeys";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { docOfSlice, PIECES_OFFERED, type TSlice, type TSliceSize } from "#/doc/slice";
import { patternBrought } from "#/editor/patternBrought";
import { DEFAULT_GRID } from "#/editor/patternLink";
import { openOnArrival, readKeptSoon } from "#/editor/persistence";
import { arrivedAt, startHistory } from "#/editor/pictureHistory";
import {
	changedBetweenSlices,
	keepSlice,
	openingSlice,
	slicePage,
	type TSliceInHand,
} from "#/editor/sliceInHand";
import { sliceFromLink, sliceToLink } from "#/editor/sliceLink";
import {
	anotherPiece,
	firstSlice,
	nameOfPiece,
	nameOfSlice,
	randomSlice,
	sizeFor,
	uncut,
	withPiece,
} from "#/editor/slices";
import { notifyUnreadableLink } from "#/editor/toasts";
import { unlessTyping } from "#/editor/typing";
import { APP_NAME } from "#/lib/app";
import { keepSlicePicture } from "#/lib/keptSlice";
import { drawSlice } from "#/render/sliceDraw";

import { AboutDialog } from "../AboutDialog";
import { BottomBar } from "../BottomBar";
import { DocExportMenu } from "../DocExportMenu";
import { generatorLinkTo } from "../generatorLink";
import {
	Button,
	IconButton,
	Toaster,
	Tooltip,
	TooltipProvider,
	useDialogInFront,
	ZoomControls,
} from "../kit";
import { PageSwitch } from "../PageSwitch";
import { PlayPageName } from "../PlayPageName";
import { SupportLink } from "../SupportLink";
import { TopBar } from "../TopBar";
import { UndoButtons } from "../UndoButtons";
import { useCopiedAddress } from "../useCopiedAddress";
import { useFoldsToFit } from "../useFoldsToFit";
import { useMediaQuery, useStackedLayout } from "../useMediaQuery";
import { useHistoryOf } from "../usePictureHistory";
import { usePictureView } from "../usePictureView";

import { SliceStage, type TSliceNote, type TSlicePicked } from "./SliceStage";
import { isShapedAs, SliceTools } from "./SliceTools";

import pageStyles from "../PatternPage.module.css";
import styles from "./SlicePage.module.css";

const BACK_TO_LINK_ABOUT = "Puts the picture back as the link you opened had it.";

const newSeed = () => Math.floor(Math.random() * 1e9);

/** How long a picture rests before it's written down, in ms. */
const KEEP_AFTER = 400;

/** How wide the small picture kept of it is, in pixels. */
const KEPT_WIDTH = 720;

const ZOOMS = [0.5, 1, 2, 4];
const ZOOM_RANGE = { min: 0.1, max: 8 };

/** The room left round a picture that isn't the window's shape, in px. */
const ROUND_PICTURE = 28;
const ROUND_PICTURE_NARROW = 14;

const pictureToKeep = (slice: TSlice) => {
	const canvas = document.createElement("canvas");
	const scale = KEPT_WIDTH / slice.width;
	canvas.width = KEPT_WIDTH;
	canvas.height = Math.round(slice.height * scale);
	const context = canvas.getContext("2d");
	if (!context) {
		return "";
	}
	drawSlice(context, slice, { x: 0, y: 0, scale });
	return canvas.toDataURL("image/webp", 0.85);
};

/**
 * What the page opens on in a room of a size: a pattern the generator handed over, uncut, comes
 * before what was in hand, and is an undo away from it.
 */
const openingIn = (size: TSliceSize): TSliceInHand & { isUnreadable: boolean } => {
	const { inHand, isUnreadable } = openingSlice(window.location.hash);
	const { picture } = patternBrought;
	if (picture && !picture.grid.enabled) {
		const { width, height, settings } = picture;
		const brought = uncut(settings, { width, height });
		return {
			linked: null,
			isUnreadable: false,
			history: inHand ? arrivedAt(inHand.history, brought) : startHistory(brought),
		};
	}
	return {
		...(inHand ?? { history: startHistory(firstSlice(size)), linked: null }),
		isUnreadable,
	};
};

const NOTES: Record<Exclude<TSliceNote, "rest">, string> = {
	drawing: "Let go to cut",
	full: `${PIECES_OFFERED} pieces is the most. Take a cut away to make another`,
	keyboard: "Arrows move the line, with Shift they turn it. Enter cuts",
	moving: "Let go where it should be",
};

interface ISlicePageProps {
	/** The picture is on the page, so the one that stood in for it can go. */
	onShown: () => void;
}

/** One picture to cut by drawing lines across it: each time the other side becomes something else. */
export const SlicePage = ({ onShown }: ISlicePageProps) => {
	const main = useRef<HTMLDivElement>(null);
	const [opening, setOpening] = useState<ReturnType<typeof openingIn> | null>(null);
	// How large the room is isn't known before it's there, and a first picture takes its shape.
	useLayoutEffect(() => {
		const { clientWidth, clientHeight } = main.current ?? { clientWidth: 1600, clientHeight: 1000 };
		setOpening((now) => now ?? openingIn(sizeFor(clientWidth, clientHeight)));
	}, []);
	return opening ? (
		<SliceInHand opening={opening} onShown={onShown} />
	) : (
		<div className={styles.page}>
			<div className={styles.top} />

			<div ref={main} className={styles.room} />

			<div className={styles.foot} />
		</div>
	);
};

const SliceInHand = ({
	opening,
	onShown,
}: ISlicePageProps & { opening: ReturnType<typeof openingIn> }) => {
	const navigate = useNavigate();
	const {
		picture: slice,
		setPicture,
		undoneTo,
		redoneTo,
		undo,
		redo,
		past,
		future,
	} = useHistoryOf(opening.history, changedBetweenSlices, slicePage);
	const [linked, setLinked] = useState(opening.linked);
	const [chosen, setChosen] = useState<TSlicePicked>(null);
	// What was picked may be gone since, by an undo.
	const picked =
		chosen && [...slice.pieces, ...slice.cuts].some(({ id }) => id === chosen.id) ? chosen : null;
	const [seed, setSeed] = useState(newSeed);
	const [note, setNote] = useState<TSliceNote>("rest");
	const [isAboutOpen, setIsAboutOpen] = useState(false);

	const stage = useRef<HTMLDivElement>(null);
	const view = usePictureView(stage, {
		name: "picture",
		size: slice,
		range: ZOOM_RANGE,
		fitIn: (room) => {
			const [across, down] = [room.width / slice.width, room.height / slice.height];
			if (isShapedAs(slice, { width: room.width || 1, height: room.height || 1 })) {
				return Math.max(across, down);
			}
			const round = (room.width < 540 ? ROUND_PICTURE_NARROW : ROUND_PICTURE) * 2;
			return Math.max(
				Math.min((room.width - round) / slice.width, (room.height - round) / slice.height),
				0.02,
			);
		},
	});
	const windowSize = sizeFor(view.room.width || 1600, view.room.height || 1000);

	useLayoutEffect(() => {
		patternBrought.picture = null;
		// The address stays the page's own; Copy link is where a picture's link is made.
		if (window.location.hash) {
			window.history.replaceState(window.history.state, "", window.location.pathname);
		}
	}, []);
	useEffect(() => {
		slicePage.linked = linked;
		const keep = () => keepSlice({ history: { past, picture: slice, future, step: null }, linked });
		const wait = window.setTimeout(() => {
			keep();
			keepSlicePicture({ of: sliceToLink(slice), src: pictureToKeep(slice) });
		}, KEEP_AFTER);
		// Leaving before then keeps it too.
		window.addEventListener("pagehide", keep);
		return () => {
			window.clearTimeout(wait);
			window.removeEventListener("pagehide", keep);
		};
	}, [past, slice, future, linked]);
	// The editor and the generator are a click away: what they open on is read in the meantime.
	useEffect(() => {
		readKeptSoon();
	}, []);
	// Not before what shows it is there to hear.
	const isUnreadable = useRef(opening.isUnreadable);
	useEffect(() => {
		if (isUnreadable.current) {
			isUnreadable.current = false;
			notifyUnreadableLink("picture");
		}
	}, []);
	// A link pasted into the address bar of this page, which doesn't load it again.
	useEffect(() => {
		const arrive = () => {
			if (window.location.hash.length < 2) {
				return;
			}
			const arrived = sliceFromLink(window.location.hash);
			if (arrived) {
				setPicture(arrived);
				setLinked(arrived);
				setChosen(null);
			} else {
				notifyUnreadableLink("picture");
			}
			window.history.replaceState(window.history.state, "", window.location.pathname);
		};
		window.addEventListener("hashchange", arrive);
		return () => window.removeEventListener("hashchange", arrive);
	}, [setPicture]);

	const undoKey = unlessTyping(undo);
	const redoKey = unlessTyping(redo);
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
		{ enabled: useDialogInFront() === null },
	);

	const isNarrow = useStackedLayout();
	const isTouch = useMediaQuery("(hover: none)");
	const topBar = useRef<HTMLElement>(null);
	const folds = useFoldsToFit(topBar, 4, isNarrow ? "stacked" : "row");
	const about = (
		<IconButton icon="info" label={`About ${APP_NAME}`} onClick={() => setIsAboutOpen(true)} />
	);
	const { copyAddress, isCopied } = useCopiedAddress();
	const isAsLinked = linked !== null && sliceToLink(linked) === sliceToLink(slice);

	const pickedPiece =
		picked?.kind === "piece" ? slice.pieces.find(({ id }) => id === picked.id) : undefined;
	const said =
		note !== "rest"
			? NOTES[note]
			: pickedPiece
				? nameOfPiece(pickedPiece)
				: picked
					? "Drag an end to turn the cut, or the line to move it"
					: isTouch
						? "Draw a line to cut, tap a piece to change it"
						: "Draw a line to cut, click a piece to change it";

	return (
		<TooltipProvider>
			<div className={styles.page}>
				<div className={styles.top}>
					<TopBar
						ref={topBar}
						keepsName={folds < 4}
						linksToEditor
						narrow="stacked"
						lead={
							<>
								<PageSwitch current={null} />

								<PlayPageName current="/patterns/slice" />

								{isNarrow && (
									<span className={pageStyles.cup}>
										{about}

										<SupportLink isCompact />
									</span>
								)}
							</>
						}
						trail={
							<div className={pageStyles.actions}>
								{!isNarrow && about}

								<UndoButtons
									canUndo={!!undoneTo}
									canRedo={!!redoneTo}
									onUndo={undo}
									onRedo={redo}
								/>

								<Button
									icon="link"
									isDone={isCopied}
									isCompact={folds >= 2}
									onClick={() =>
										void copyAddress(
											`/patterns/slice#${sliceToLink(slice)}`,
											"Anyone who opens it sees this picture.",
										)
									}
								>
									Copy link
								</Button>

								{linked && (
									<Tooltip label={BACK_TO_LINK_ABOUT}>
										<Button
											icon="undo"
											isCompact={isNarrow || folds >= 1}
											disabled={isAsLinked}
											onClick={() => setPicture(linked)}
										>
											Back to link
										</Button>
									</Tooltip>
								)}

								{!isNarrow && <SupportLink isCompact={folds >= 1} />}

								<DocExportMenu
									docNow={() => ({ ...docOfSlice(slice), name: nameOfSlice(slice) })}
									size={slice}
									isCompact={folds >= 3}
								/>

								<Button
									variant="primary"
									icon="edit"
									isCompact={folds >= 4}
									onClick={() => {
										openOnArrival({ ...docOfSlice(slice), name: nameOfSlice(slice) });
										void navigate({ to: "/" });
									}}
								>
									Open in editor
								</Button>
							</div>
						}
					/>
				</div>

				<main className={styles.main}>
					<SliceStage
						slice={slice}
						view={view}
						stage={stage}
						seed={seed}
						picked={picked}
						onPick={setChosen}
						onChange={setPicture}
						onCut={(cut) => {
							setPicture(cut);
							setSeed(newSeed());
						}}
						onShown={onShown}
						onSay={setNote}
					/>
				</main>

				<div className={styles.foot}>
					<BottomBar
						start={
							<p className={styles.said} role="status">
								{said}
							</p>
						}
						middle={
							<div className={styles.tools}>
								<SliceTools
									slice={slice}
									windowSize={windowSize}
									picked={picked}
									onPick={setChosen}
									onChange={setPicture}
									onRandomize={() => {
										const size = isShapedAs(slice, windowSize) ? windowSize : slice;
										setPicture(
											randomSlice(newSeed(), {
												size: { width: size.width, height: size.height },
												gap: slice.gap,
											}),
										);
										setChosen(null);
									}}
									onAnother={(piece) =>
										setPicture(withPiece(slice, anotherPiece(slice, piece, newSeed())))
									}
									onOpen={({ pattern }) => {
										if (pattern) {
											const { width, height } = slice;
											void navigate(
												generatorLinkTo({ settings: pattern, grid: DEFAULT_GRID, width, height }),
											);
										}
									}}
									isCompact={isNarrow}
								/>
							</div>
						}
						end={
							<ZoomControls
								zoom={view.zoom}
								levels={ZOOMS}
								fitLabel="Fit picture"
								isFitted={view.isFitted}
								onFit={view.fit}
								onZoomTo={view.zoomTo}
								onZoomIn={view.zoomIn}
								onZoomOut={view.zoomOut}
							/>
						}
					/>
				</div>
			</div>

			<AboutDialog open={isAboutOpen} onOpenChange={setIsAboutOpen} />

			<Toaster />
		</TooltipProvider>
	);
};
