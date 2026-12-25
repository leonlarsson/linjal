import { useHotkeys } from "@tanstack/react-hotkeys";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { docOfOverprint, framesRound, savedSizeOf, type TOverprint } from "#/doc/overprint";
import {
	changedBetweenPrints,
	keepOverprint,
	openingPrint,
	overprintPage,
} from "#/editor/overprintInHand";
import { overprintFromLink, overprintToLink } from "#/editor/overprintLink";
import {
	inksSaidOf,
	nameOfOverprint,
	patternForPlate,
	printAround,
	randomOverprint,
} from "#/editor/overprints";
import { patternBrought } from "#/editor/patternBrought";
import { openOnArrival, readKeptSoon } from "#/editor/persistence";
import { arrivedAt } from "#/editor/pictureHistory";
import { notifyUnreadableLink } from "#/editor/toasts";
import { unlessTyping } from "#/editor/typing";
import { APP_NAME } from "#/lib/app";
import { prefersCalm } from "#/lib/calm";
import { keepPrintPicture } from "#/lib/keptPrint";
import { plateNow } from "#/render/plates";
import { drawInks, drawPaper } from "#/render/printPicture";

import { AboutDialog } from "../AboutDialog";
import {
	Button,
	IconButton,
	Toaster,
	Tooltip,
	TooltipProvider,
	Unseen,
	useDialogInFront,
} from "../kit";
import { PageSwitch } from "../PageSwitch";
import { PlayPageName } from "../PlayPageName";
import { SupportLink } from "../SupportLink";
import { TopBar } from "../TopBar";
import { UndoButtons } from "../UndoButtons";
import { useCopiedAddress } from "../useCopiedAddress";
import { useFoldsToFit } from "../useFoldsToFit";
import { useStackedLayout, useTinyLayout } from "../useMediaQuery";
import { useHistoryOf } from "../usePictureHistory";

import { PrintExportMenu } from "./PrintExportMenu";
import { PrintLabel } from "./PrintLabel";
import { PrintPanel } from "./PrintPanel";
import { PrintStage, type TPrintStage } from "./PrintStage";

import styles from "./OverprintPage.module.css";

const BACK_TO_LINK_ABOUT = "Puts the print back as the link you opened had it.";

/** What the page opens on: a pattern the generator handed over comes before what was in hand. */
const openingOf = () => {
	const opening = openingPrint(window.location.hash);
	const { picture } = patternBrought;
	if (!picture || picture.grid.enabled) {
		return opening;
	}
	const before = opening.history.picture;
	const seed = picture.settings.seed;
	return {
		linked: null,
		isUnreadable: false,
		history: arrivedAt(
			opening.history,
			printAround(patternForPlate(picture, before), seed, before),
		),
	};
};

const newSeed = () => Math.floor(Math.random() * 1e9);

/** How long a print rests before it's written down, in ms. */
const KEEP_AFTER = 400;

/** How wide the picture kept of it is, in pixels. */
const KEPT_WIDTH = 480;

/** The print as it lies on the table, any frame it's saved in round it. */
const pictureToKeep = (print: TOverprint) => {
	const canvas = document.createElement("canvas");
	const saved = savedSizeOf(print);
	const scale = KEPT_WIDTH / saved.width;
	canvas.width = KEPT_WIDTH;
	canvas.height = Math.round(saved.height * scale);
	const context = canvas.getContext("2d");
	if (!context) {
		return "";
	}
	const sheetAt = (saved.width - print.width) / 2;
	for (const { color, to } of framesRound(print).reverse()) {
		context.fillStyle = color;
		context.fillRect(
			(sheetAt - to) * scale,
			(sheetAt - to) * scale,
			(print.width + to * 2) * scale,
			(print.height + to * 2) * scale,
		);
	}
	const place = { x: sheetAt * scale, y: sheetAt * scale, scale };
	drawPaper(context, print, place);
	drawInks(context, print, print.inks, place);
	return canvas.toDataURL("image/webp", 0.8);
};

/** What a screen reader hears of the press, which is otherwise only seen. */
const saidOf = (stage: TPrintStage, print: TOverprint) =>
	stage === "press"
		? `Printing: ${inksSaidOf(print)}`
		: stage === "wall"
			? `Printed: ${nameOfOverprint(print)}`
			: "";

interface IOverprintPageProps {
	/** The print is on the page, so the still picture that stood in for it can go. */
	onShown: () => void;
}

/**
 * Patterns printed over each other: the sheet on a table with what it's made of beside it, and once
 * it's printed, framed on a wall. It's kept in this browser as it changes.
 */
export const OverprintPage = ({ onShown }: IOverprintPageProps) => {
	const navigate = useNavigate();
	const [opening] = useState(openingOf);
	const { picture, setPicture, undoneTo, redoneTo, undo, redo, past, future } = useHistoryOf(
		opening.history,
		changedBetweenPrints,
		overprintPage,
	);
	const print = picture;
	const [linked, setLinked] = useState(opening.linked);
	const [stage, setStage] = useState<TPrintStage>("table");
	const [downCount, setDownCount] = useState(0);
	const [isReady, setIsReady] = useState(false);
	// One ink is always the one whose patterns are shown; its handles are there once it's taken.
	const [pickedId, setPickedId] = useState<string | null>(null);
	const [isInHand, setIsInHand] = useState(false);
	const picked = print.inks.find(({ id }) => id === pickedId) ?? print.inks.at(-1) ?? null;
	const [heldIds, setHeldIds] = useState<string[]>([]);
	// What Another gives is thrown ahead, so it can be drawn before it's asked for.
	const [seed, setSeed] = useState(newSeed);
	const held = heldIds.filter((id) => print.inks.some((ink) => ink.id === id));
	const { width, height, margin, clipsToMargin, frames, texture } = print;
	const next = useMemo(
		() => randomOverprint(seed, { before: print, heldIds: held }),
		// With nothing held, only the sheet it's on counts.
		[
			seed,
			held.length > 0 ? print : null,
			held.join(),
			width,
			height,
			margin,
			clipsToMargin,
			frames,
			texture,
		],
	);
	const [isAboutOpen, setIsAboutOpen] = useState(false);

	useLayoutEffect(() => {
		patternBrought.picture = null;
		// The address stays the page's own; Copy link is where a print's link is made.
		if (window.location.hash) {
			window.history.replaceState(window.history.state, "", window.location.pathname);
		}
	}, []);
	useEffect(() => {
		overprintPage.linked = linked;
		const keep = () => keepOverprint({ history: { past, picture, future, step: null }, linked });
		let wait = 0;
		const keepPicture = () => {
			if (print.inks.every((ink) => plateNow(ink, print))) {
				keepPrintPicture({ of: overprintToLink(print), src: pictureToKeep(print) });
			} else {
				wait = window.setTimeout(keepPicture, KEEP_AFTER);
			}
		};
		wait = window.setTimeout(() => {
			keep();
			keepPicture();
		}, KEEP_AFTER);
		// Leaving before then keeps it too.
		window.addEventListener("pagehide", keep);
		return () => {
			window.clearTimeout(wait);
			window.removeEventListener("pagehide", keep);
		};
	}, [past, picture, future, linked]);
	// The editor is a click away: what it opens on is read in the meantime.
	useEffect(() => {
		readKeptSoon();
	}, []);
	// Not before what shows it is there to hear.
	const isUnreadable = useRef(opening.isUnreadable);
	useEffect(() => {
		if (isUnreadable.current) {
			isUnreadable.current = false;
			notifyUnreadableLink("print");
		}
	}, []);
	// A link pasted into the address bar of this page, which doesn't load it again.
	useEffect(() => {
		const arrive = () => {
			if (window.location.hash.length < 2) {
				return;
			}
			const arrived = overprintFromLink(window.location.hash);
			if (arrived) {
				setPicture(arrived);
				setLinked(arrived);
				setStage("table");
			} else {
				notifyUnreadableLink("print");
			}
			window.history.replaceState(window.history.state, "", window.location.pathname);
		};
		window.addEventListener("hashchange", arrive);
		return () => window.removeEventListener("hashchange", arrive);
	}, [setPicture]);

	// What hangs on the wall is done: anything that changes the print is back at the table.
	const atTable = (change: () => void) => () => {
		setStage("table");
		change();
	};
	const undoButtons = {
		canUndo: !!undoneTo,
		canRedo: !!redoneTo,
		onUndo: atTable(undo),
		onRedo: atTable(redo),
	};
	const undoKey = unlessTyping(undoButtons.onUndo);
	const redoKey = unlessTyping(undoButtons.onRedo);
	const isAllHeld = held.length > 0 && held.length === print.inks.length;
	const another = atTable(() => {
		setPicture(next);
		setSeed(newSeed());
		setIsInHand(false);
	});
	const startPrint = () => {
		setIsInHand(false);
		setDownCount(prefersCalm() ? print.inks.length : 0);
		setStage(prefersCalm() ? "wall" : "press");
	};
	const removePicked = () => {
		if (picked) {
			setPicture({ ...print, inks: print.inks.filter((ink) => ink !== picked) });
			setIsInHand(false);
		}
	};
	const isOnTable = stage === "table";
	const hasKeys = useDialogInFront() === null;
	useHotkeys([
		...(["1", "2", "3", "4"] as const).map((hotkey, at) => ({
			hotkey,
			callback: () => {
				const ink = print.inks.at(at);
				if (ink) {
					setPickedId(ink.id);
					setIsInHand(true);
				}
			},
			options: { enabled: hasKeys && isOnTable, meta: { name: `Pick ink ${hotkey}` } },
		})),
		// The ink that's outlined beside the sheet, wherever it was picked.
		...(["Delete", "Backspace"] as const).map((hotkey) => ({
			hotkey,
			callback: removePicked,
			options: { enabled: hasKeys && isOnTable && !!picked, meta: { name: "Remove ink" } },
		})),
		{
			hotkey: "R",
			callback: another,
			options: { enabled: hasKeys && !isAllHeld, meta: { name: "Another print" } },
		},
		{
			hotkey: "P",
			callback: startPrint,
			options: {
				enabled: hasKeys && isOnTable && print.inks.length > 0,
				meta: { name: "Print it" },
			},
		},
		{
			hotkey: "Escape",
			callback: () => setStage("table"),
			options: { enabled: hasKeys && !isOnTable, meta: { name: "Back to the table" } },
		},
	]);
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
		{ enabled: hasKeys },
	);

	const isNarrow = useStackedLayout();
	const isTiny = useTinyLayout();
	const topBar = useRef<HTMLElement>(null);
	const folds = useFoldsToFit(topBar, 4, isNarrow ? "phone" : "row");
	const about = (
		<IconButton icon="info" label={`About ${APP_NAME}`} onClick={() => setIsAboutOpen(true)} />
	);
	const { copyAddress, isCopied } = useCopiedAddress();
	const isAsLinked = linked !== null && overprintToLink(linked) === overprintToLink(print);
	const backToLink = linked && (
		<Tooltip label={BACK_TO_LINK_ABOUT}>
			<Button
				icon="undo"
				isCompact={isNarrow || folds >= 1}
				disabled={isAsLinked}
				onClick={atTable(() => setPicture(linked))}
			>
				Back to link
			</Button>
		</Tooltip>
	);

	return (
		<TooltipProvider>
			<div className={styles.page}>
				<TopBar
					ref={topBar}
					keepsName={!isNarrow && folds < 4}
					linksHome
					narrow="ends"
					lead={
						<>
							<PageSwitch current={null} />

							{isNarrow ? (
								<h1 className={styles.title}>Overprint</h1>
							) : (
								<PlayPageName current="/patterns/overprint" />
							)}
						</>
					}
					trail={
						<div className={styles.actions}>
							{!isNarrow && about}

							<UndoButtons {...undoButtons} />

							<Button
								icon="link"
								isDone={isCopied}
								isCompact={isNarrow || folds >= 2}
								onClick={() =>
									void copyAddress(
										`/patterns/overprint#${overprintToLink(print)}`,
										"Anyone who opens it sees this print.",
									)
								}
							>
								Copy link
							</Button>

							{!isTiny && backToLink}

							{!(isNarrow && (isTiny || linked)) && (
								<SupportLink isCompact={isNarrow || folds >= 1} />
							)}

							<PrintExportMenu
								print={print}
								isCompact={isNarrow || folds >= 3}
								onAbout={isNarrow ? () => setIsAboutOpen(true) : undefined}
							/>

							<Button
								variant="primary"
								icon="edit"
								isCompact={isNarrow || folds >= 4}
								onClick={() => {
									openOnArrival(docOfOverprint(print, { framed: true }));
									void navigate({ to: "/editor" });
								}}
							>
								Open in editor
							</Button>
						</div>
					}
				/>

				<main className={styles.shop} data-stage={stage}>
					<PrintStage
						print={print}
						next={next}
						pickedId={isInHand ? (picked?.id ?? null) : null}
						onPick={(id) => {
							setIsInHand(id !== null);
							setPickedId((before) => id ?? before);
						}}
						onChange={setPicture}
						onShown={() => {
							setIsReady(true);
							onShown();
						}}
						stage={stage}
						onPressed={(count, isDone) => {
							setDownCount(count);
							if (isDone) {
								setStage("wall");
							}
						}}
					/>

					<div className={styles.side}>
						<PrintPanel
							print={print}
							linked={linked}
							onChange={setPicture}
							picked={picked}
							onPick={(id) => {
								setIsInHand(true);
								setPickedId(id);
							}}
							onRemove={removePicked}
							heldIds={held}
							onHold={setHeldIds}
							onAnother={another}
							onPrint={startPrint}
							isInert={stage !== "table"}
							isReady={isReady}
						/>

						<PrintLabel
							print={print}
							stage={stage}
							downCount={stage === "table" ? 0 : downCount}
							onChange={setPicture}
							onChangeIt={() => setStage("table")}
							isAnyHeld={held.length > 0}
							onAnother={another}
						/>
					</div>
				</main>
			</div>

			<div role="status">
				<Unseen>{saidOf(stage, print)}</Unseen>
			</div>

			<AboutDialog open={isAboutOpen} onOpenChange={setIsAboutOpen} />

			<Toaster />
		</TooltipProvider>
	);
};
