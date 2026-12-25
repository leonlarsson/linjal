import { useHotkeys } from "@tanstack/react-hotkeys";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { docOfSlice, placedOnce, type TSlice, type TSliceSize } from "#/doc/slice";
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
	composedSlice,
	nameOfSlice,
	randomSlice,
	seenAgain,
	sizeFor,
	uncut,
	withPiece,
} from "#/editor/slices";
import type { ISliceWorld } from "#/editor/sliceWorlds";
import { notifyUnreadableLink } from "#/editor/toasts";
import { unlessTyping } from "#/editor/typing";
import { APP_NAME } from "#/lib/app";
import { keepSlicePicture } from "#/lib/keptSlice";
import { drawSlice, wantPictures } from "#/render/sliceDraw";
import { isSmallDevice } from "#/render/smallDevice";
import { readAsAddress } from "#/render/usePictureKept";

import { AboutDialog } from "../AboutDialog";
import { atRest } from "../atRest";
import { DocExportMenu } from "../DocExportMenu";
import { generatorLinkTo } from "../generatorLink";
import { Button, IconButton, Toaster, Tooltip, TooltipProvider, useDialogInFront } from "../kit";
import { PageSwitch } from "../PageSwitch";
import { PlayPageName } from "../PlayPageName";
import { SupportLink } from "../SupportLink";
import { TopBar } from "../TopBar";
import { UndoButtons } from "../UndoButtons";
import { useCopiedAddress } from "../useCopiedAddress";
import { useFoldsToFit } from "../useFoldsToFit";
import { useMediaQuery, useStackedLayout, useTinyLayout } from "../useMediaQuery";
import { useHistoryOf } from "../usePictureHistory";
import { type IPicturePlace, usePictureView } from "../usePictureView";

import { isShapedAs, SliceBar } from "./SliceBar";
import { SliceStage, sharpnessOf, type TSliceNote, type TSlicePicked } from "./SliceStage";

import pageStyles from "../PatternPage.module.css";
import styles from "./SlicePage.module.css";

const BACK_TO_LINK_ABOUT = "Puts the picture back as the link you opened had it.";

const newSeed = () => Math.floor(Math.random() * 1e9);

/** How long a picture rests before it's written down, in ms. */
const KEEP_AFTER = 400;
const KEEP_PICTURE_AFTER = 1800;

/** How wide the picture kept of it is, in pixels: what a reload shows until it's drawn. */
const KEPT_WIDTH = 1800;
const KEPT_WIDTH_ON_SMALL = 900;

const ZOOM_RANGE = { min: 0.1, max: 8 };

/** The room left round a picture that isn't the window's shape, in px. */
const ROUND_PICTURE = 28;
const ROUND_PICTURE_NARROW = 14;

const pictureToKeep = async (slice: TSlice) => {
	const canvas = document.createElement("canvas");
	const width = isSmallDevice() ? KEPT_WIDTH_ON_SMALL : KEPT_WIDTH;
	const scale = width / slice.width;
	canvas.width = width;
	canvas.height = Math.round(slice.height * scale);
	const context = canvas.getContext("2d");
	if (!context) {
		return "";
	}
	drawSlice(context, slice, { x: 0, y: 0, scale });
	// Made beside the page's own work: the hand may be on to the next cut.
	const made = await new Promise<Blob | null>((done) => {
		canvas.toBlob(done, "image/webp", 0.75);
	});
	return made ? readAsAddress(made) : "";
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
		...(inHand ?? { history: startHistory(composedSlice(0, size)), linked: null }),
		isUnreadable,
	};
};

interface ISlicePageProps {
	/** The picture is on the page, so the one that stood in for it can go. */
	onShown: () => void;
}

/** How many pictures back Randomize looks, so as not to show the same two patterns together again. */
const SEEN_LATELY = 16;

/** How long the picture rests before the next random one is thrown, in ms. */
const BOARD_AFTER = 900;

/** What Randomize gives next, thrown and its patterns drawn while nothing else goes on. */
const useNextBoard = ({
	slice,
	past,
	size,
	shownScale,
}: {
	slice: TSlice;
	past: TSlice[];
	size: TSliceSize;
	/** How many pixels show one of a picture's own px. */
	shownScale: number;
}) => {
	const { width, height } = size;
	const waiting = useRef<{ board: TSlice; again: number } | null>(null);
	/** The one that's ready, unless what's been cut since shows more of what's in it. */
	const boardNow = () => {
		const again = seenAgain([...past.slice(-SEEN_LATELY), slice]);
		const { current } = waiting;
		if (
			current?.board.width === width &&
			current.board.height === height &&
			again(current.board) <= current.again
		) {
			return { ...current, board: { ...current.board, gap: slice.gap } };
		}
		const board = randomSlice(newSeed(), {
			size: { width, height },
			gap: slice.gap,
			lately: [...past.slice(-SEEN_LATELY), slice],
		});
		return { board, again: again(board) };
	};
	useEffect(() => {
		return atRest(() => {
			waiting.current = boardNow();
			wantPictures(
				"board",
				placedOnce(waiting.current.board).pieces.map(({ piece, laid }) => ({
					piece,
					scale: laid.scale * shownScale,
				})),
			);
		}, BOARD_AFTER);
	}, [slice, past, width, height, shownScale]);
	return () => {
		const { board } = boardNow();
		waiting.current = null;
		return board;
	};
};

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
		setPicture: setNow,
		undoneTo,
		redoneTo,
		undo,
		redo,
		past,
		future,
	} = useHistoryOf(opening.history, changedBetweenSlices, slicePage);
	// Always the same one, so the shelf isn't drawn anew for each move of the hand.
	const setPicture = useCallback(setNow, []);
	const [linked, setLinked] = useState(opening.linked);
	const [pickedNow, setPicked] = useState<TSlicePicked>(null);
	// What was picked may be gone since, by an undo.
	const picked =
		pickedNow && [...slice.pieces, ...slice.cuts].some(({ id }) => id === pickedNow.id)
			? pickedNow
			: null;
	/** What the next cut opens goes by the first, and by the other what the one after does. */
	const [[seed, seedAfter], setSeeds] = useState(() => [newSeed(), newSeed()]);
	/** What the next cut opens, where someone took it from the shelf. */
	const [chosen, setChosen] = useState<ISliceWorld | null>(null);
	/** A picked piece's pattern has the wheel before the picture's view does. */
	const wheel = useRef<(event: WheelEvent) => boolean>(() => false);
	const [note, setNote] = useState<TSliceNote>("rest");
	const [isAboutOpen, setIsAboutOpen] = useState(false);

	const stage = useRef<HTMLDivElement>(null);
	const drawsPinch = useRef<(place: IPicturePlace) => void>(() => {});
	const view = usePictureView(stage, {
		name: "picture",
		size: slice,
		range: ZOOM_RANGE,
		takesWheel: (event) => wheel.current(event),
		drawsPinch: (place) => drawsPinch.current(place),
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
	const nextBoard = useNextBoard({
		slice,
		past,
		size: isShapedAs(slice, windowSize) ? windowSize : slice,
		shownScale: view.zoom * sharpnessOf(window.devicePixelRatio),
	});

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
		const dropSteps = atRest(keep, KEEP_AFTER);
		// Drawing and writing it takes a moment, so not while the hand may be on to the next cut.
		const dropPicture = atRest(() => {
			void pictureToKeep(slice).then((src) => keepSlicePicture({ of: sliceToLink(slice), src }));
		}, KEEP_PICTURE_AFTER);
		// Leaving before then keeps it too.
		window.addEventListener("pagehide", keep);
		return () => {
			dropSteps();
			dropPicture();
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
				setPicked(null);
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
	// A phone's bar has room for some of its words, and none held sideways.
	const isTiny = useTinyLayout();
	const isPhone = useMediaQuery("(max-width: 539px)");
	const isLow = useMediaQuery("(min-width: 540px) and (max-height: 500px)");
	const isLowAndNarrow = useMediaQuery(
		"(min-width: 540px) and (max-width: 760px) and (max-height: 500px)",
	);
	const topBar = useRef<HTMLElement>(null);
	const folds = useFoldsToFit(topBar, 4, isNarrow ? "stacked" : "row");
	const about = (
		<IconButton icon="info" label={`About ${APP_NAME}`} onClick={() => setIsAboutOpen(true)} />
	);
	const { copyAddress, isCopied } = useCopiedAddress();
	const isAsLinked = linked !== null && sliceToLink(linked) === sliceToLink(slice);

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

								<span className={styles.undo}>
									<UndoButtons
										canUndo={!!undoneTo}
										canRedo={!!redoneTo}
										onUndo={undo}
										onRedo={redo}
									/>
								</span>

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
						drawsPinch={drawsPinch}
						seed={seed}
						seedAfter={seedAfter}
						chosen={chosen}
						wheel={wheel}
						picked={picked}
						onPick={setPicked}
						onChange={setPicture}
						onCut={(cut) => {
							setPicture(cut);
							setSeeds([seedAfter, newSeed()]);
							setChosen(null);
						}}
						onShown={onShown}
						onSay={setNote}
					/>
				</main>

				<div className={styles.foot}>
					<SliceBar
						slice={slice}
						windowSize={windowSize}
						stage={stage}
						picked={picked}
						chosen={chosen}
						note={note}
						isTouch={isTouch}
						foldsGap={isLowAndNarrow || (isPhone && !view.isFitted)}
						compact={isLow || isTiny ? "all" : isPhone ? "some" : "none"}
						onFit={view.isFitted ? null : view.fit}
						onPick={setPicked}
						onChoose={setChosen}
						onChange={setPicture}
						onRandomize={() => {
							setPicture(nextBoard());
							setPicked(null);
							setChosen(null);
						}}
						onAnother={(piece) =>
							setPicture(withPiece(slice, anotherPiece(slice, piece, newSeed())))
						}
						onOpen={({ pattern, patternSize }) => {
							if (pattern) {
								void navigate(
									generatorLinkTo({ settings: pattern, grid: DEFAULT_GRID, ...patternSize }),
								);
							}
						}}
					/>
				</div>
			</div>

			<AboutDialog open={isAboutOpen} onOpenChange={setIsAboutOpen} />

			<Toaster />
		</TooltipProvider>
	);
};
