import { formatForDisplay, useHotkeys } from "@tanstack/react-hotkeys";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { docMoves } from "#/doc/animation/pose";
import { openReadyMotions, useReadyMotionsCommandName } from "#/editor/animating/readyMotions";
import { usePlayback } from "#/editor/animating/usePlayback";
import { useQuestion } from "#/editor/asking/ask";
import { useShortcuts } from "#/editor/asking/useShortcuts";
import { setOverlay } from "#/editor/canvas/toolOverlay";
import { fitArtboard, zoomAt, zoomIn, zoomOut, zoomToActualSize } from "#/editor/canvas/view";
import { arrange, flipSelection } from "#/editor/commands/arranging";
import {
	copySelection,
	cutSelection,
	deleteSelection,
	duplicateSelection,
	pasteClipboard,
	takePaste,
} from "#/editor/commands/clipboard";
import {
	connectSelection,
	dissolveSelection,
	fanSelection,
	shadeSelectionAsFacets,
	subdivideSelection,
} from "#/editor/commands/editingPoints";
import { keySelection } from "#/editor/commands/keyframes";
import {
	openPatternDialog,
	outlineForPattern,
	usePatternCommandName,
} from "#/editor/commands/patterns";
import {
	deselectAll,
	invertSelection,
	selectAll,
	selectAllSurfaces,
	selectConnected,
	shapesUnderPointer,
	toggleEditing,
} from "#/editor/commands/selecting";
import { importFiles, importFromPaste } from "#/editor/importing";
import { useLinkArrival } from "#/editor/keeping/linkArrival";
import {
	closeViewedDoc,
	editViewedDoc,
	isOpenAlready,
	openPatternPage,
	openStored,
	saveDocAs,
	saveDocToFile,
	setPatternPageGoer,
	startAutosave,
} from "#/editor/keeping/persistence";
import { usePixelBrowser } from "#/editor/pixels/browser";
import { NO_SELECTION, PANEL_SIZES, useEditor } from "#/editor/store/store";
import { APP_NAME } from "#/lib/app";
import { Viewport } from "#/render/canvas/Viewport";
import { openingTimeOf } from "#/render/playing/openingTime";

import { Commands } from "../dialogs/Commands";
import { EaseDialog } from "../dialogs/EaseDialog";
import { EditorAboutDialog } from "../dialogs/EditorAboutDialog";
import { GuidePositionDialog } from "../dialogs/GuidePositionDialog";
import { KeysDialog } from "../dialogs/KeysDialog";
import { NewDialog } from "../dialogs/NewDialog";
import { OffsetDialog } from "../dialogs/OffsetDialog";
import { PasteSvgDialog } from "../dialogs/PasteSvgDialog";
import { PreferencesDialog } from "../dialogs/PreferencesDialog";
import { ReadyMotionsDialog } from "../dialogs/ReadyMotionsDialog";
import { RepeatDialog } from "../dialogs/RepeatDialog";
import { ScatterDialog } from "../dialogs/ScatterDialog";
import { DocumentShareDialog } from "../dialogs/ShareDialog";
import { TextDialog } from "../dialogs/TextDialog";
import { ExportDialog } from "../export/ExportDialog";
import { GuideDialog } from "../guide/GuideDialog";
import { HomeScreen } from "../home/HomeScreen";
import { Inspector } from "../inspector/Inspector";
import {
	Button,
	ConfirmDialog,
	ContextMenu,
	dialogInFront,
	Icon,
	IconButton,
	InlineText,
	Menu,
	MenuGroupLabel,
	MenuItem,
	MenuPopup,
	MenuSeparator,
	MenuTrigger,
	ResizeHandle,
	SubMenu,
	Toaster,
	Tooltip,
	TooltipProvider,
	useDialogInFront,
	ZoomControls,
} from "../kit";
import { LayersPanel } from "../layers/LayersPanel";
import { PatternDialog } from "../patterns/PatternDialog";
import { usePixelLook } from "../pixelLook/usePixelLook";
import { PixelBrowser } from "../pixels/PixelBrowser";
import { PixelSizeDialog } from "../pixels/PixelSizeDialog";
import { TurnIntoPixelsDialog } from "../pixels/TurnIntoPixelsDialog";
import { PlayBar } from "../timeline/PlayBar";
import { Timeline } from "../timeline/Timeline";
import { OptionsBar } from "../tools/OptionsBar";
import { ToolRail } from "../tools/ToolRail";

import { AppMenuBar } from "./AppMenuBar";
import { BottomBar } from "./BottomBar";
import { DocumentLinkScreen } from "./LinkScreen";
import { PageMenu } from "./PageMenu";
import { StatusBar } from "./StatusBar";
import { SupportLink } from "./SupportLink";
import { TopBar } from "./TopBar";
import { UndoButtons } from "./UndoButtons";
import { useEditorAddress } from "./useEditorAddress";
import { useFileDrop } from "./useFileDrop";
import { useFoldsToFit } from "./useFoldsToFit";
import { useMediaQuery, useNarrowLayout } from "./useMediaQuery";
import { useParts } from "./useParts";
import { usePrintKey } from "./usePrintKey";
import { sharedByLinkWords, ViewNote } from "./ViewNote";

import styles from "./AppShell.module.css";

/** The commands for what's under the pointer, on a right click on the canvas. */
const CanvasMenu = ({
	at,
	onClose,
}: {
	at: { x: number; y: number } | null;
	onClose: () => void;
}) => {
	const count = useEditor((s) => s.selection.shapeIds.length);
	const isEditing = useEditor((s) => s.selection.editingId !== null);
	const pointCount = useEditor((s) => s.selection.pointIds.length);
	const surfaceCount = useEditor((s) => s.selection.surfaceKeys.length);
	const selectedIds = useEditor((s) => s.selection.shapeIds);
	const select = useEditor((s) => s.select);
	const none = count === 0;
	// Read when the menu opens: the pointer is on the menu after that.
	const under = at ? shapesUnderPointer() : [];
	const isInPixels = useEditor((s) => s.isInPixels);
	const patternCommand = usePatternCommandName();
	const motionCommand = useReadyMotionsCommandName();
	const canFillWithPattern = at !== null && outlineForPattern() !== null;

	return (
		<ContextMenu at={at} onClose={onClose}>
			{isEditing ? (
				<>
					<MenuItem
						label="Connect points"
						shortcut="F"
						disabled={pointCount !== 2}
						onClick={connectSelection}
					/>

					<MenuItem label="Subdivide" shortcut="U" onClick={subdivideSelection} />

					<MenuItem
						label="Dissolve points"
						shortcut="X"
						disabled={pointCount === 0}
						onClick={dissolveSelection}
					/>

					<MenuSeparator />

					<MenuItem
						label="Select connected"
						shortcut={formatForDisplay("Mod+L")}
						onClick={selectConnected}
					/>

					<MenuItem label="Select all surfaces" onClick={selectAllSurfaces} />

					<MenuItem label="Triangulate" disabled={surfaceCount === 0} onClick={fanSelection} />

					<MenuItem label="Shade facets" onClick={() => shadeSelectionAsFacets()} />

					<MenuSeparator />

					<MenuItem label="Add keyframe" shortcut="K" onClick={keySelection} />

					<MenuItem label="Exit point editing" shortcut="Tab" onClick={toggleEditing} />
				</>
			) : (
				<>
					<SubMenu label="Select under pointer" disabled={under.length === 0}>
						{under.map((shape) => (
							<MenuItem
								key={shape.id}
								label={shape.name}
								icon={selectedIds.includes(shape.id) ? "check" : undefined}
								onClick={() => {
									setOverlay({ hover: null });
									select({ ...NO_SELECTION, shapeIds: [shape.id] });
								}}
								// Outlined on the canvas while its name is under the pointer.
								onHighlight={(isOn) => setOverlay({ hover: isOn ? { shapeId: shape.id } : null })}
							/>
						))}
					</SubMenu>

					<MenuSeparator />

					{!isInPixels && (
						<>
							<MenuItem
								label="Edit points"
								shortcut="Tab"
								disabled={count !== 1}
								onClick={toggleEditing}
							/>

							<MenuSeparator />
						</>
					)}

					<MenuItem
						label="Cut"
						shortcut={formatForDisplay("Mod+X")}
						disabled={none}
						onClick={cutSelection}
					/>

					<MenuItem
						label="Copy"
						shortcut={formatForDisplay("Mod+C")}
						disabled={none}
						onClick={copySelection}
					/>

					<MenuItem label="Paste" shortcut={formatForDisplay("Mod+V")} onClick={pasteClipboard} />

					<MenuItem
						label="Duplicate"
						shortcut={formatForDisplay("Mod+D")}
						disabled={none}
						onClick={duplicateSelection}
					/>

					<MenuSeparator />

					<MenuItem
						label="Bring to front"
						shortcut={formatForDisplay("Mod+Shift+]")}
						disabled={none}
						onClick={() => arrange("front")}
					/>

					<MenuItem
						label="Send to back"
						shortcut={formatForDisplay("Mod+Shift+[")}
						disabled={none}
						onClick={() => arrange("back")}
					/>

					<MenuItem
						label="Flip horizontal"
						disabled={none}
						onClick={() => flipSelection("horizontal")}
					/>

					{!isInPixels && (
						<MenuItem
							label="Shade facets"
							disabled={none}
							onClick={() => shadeSelectionAsFacets()}
						/>
					)}

					<MenuItem label="Add keyframe" shortcut="K" disabled={none} onClick={keySelection} />

					<MenuItem
						label={motionCommand}
						shortcut={formatForDisplay("Shift+K")}
						onClick={openReadyMotions}
					/>

					<MenuSeparator />

					{!isInPixels && (
						<>
							<MenuItem
								label={patternCommand}
								shortcut={formatForDisplay("Shift+G")}
								onClick={() => openPatternDialog()}
							/>

							<MenuItem
								label="Fill with pattern…"
								disabled={!canFillWithPattern}
								onClick={() => openPatternDialog("outline")}
							/>

							<MenuSeparator />
						</>
					)}

					<MenuItem label="Select all" shortcut={formatForDisplay("Mod+A")} onClick={selectAll} />

					<MenuItem
						label="Invert selection"
						shortcut={formatForDisplay("Mod+I")}
						onClick={invertSelection}
					/>

					<MenuItem
						label="Deselect all"
						shortcut={formatForDisplay("Mod+Shift+A")}
						disabled={none}
						onClick={deselectAll}
					/>

					<MenuSeparator />

					<MenuItem
						label="Delete"
						shortcut="Del"
						tone="danger"
						disabled={none}
						onClick={deleteSelection}
					/>
				</>
			)}
		</ContextMenu>
	);
};

/** The question the editor is asking before something that can't be taken back. */
const Question = () => {
	const question = useQuestion((s) => s.question);
	const setQuestion = useQuestion((s) => s.setQuestion);
	// Kept while the dialog closes, so its words don't vanish mid-fade.
	const [shown, setShown] = useState(question);

	if (question && question !== shown) {
		setShown(question);
	}

	return (
		<ConfirmDialog
			open={question !== null}
			onOpenChange={(open) => {
				if (!open) {
					setQuestion(null);
				}
			}}
			title={shown?.title ?? ""}
			description={shown?.description}
			confirmLabel={shown?.confirmLabel ?? "OK"}
			danger={shown?.isDangerous}
			confirmDelaySeconds={shown?.confirmDelaySeconds}
			onConfirm={() => {
				shown?.onConfirm();
				setQuestion(null);
			}}
		/>
	);
};

/** How far each panel's edge can be dragged, in px. The window's own size limits them further. */
const SIDE_WIDTHS = { min: 276, max: 560 };
const LAYERS_HEIGHTS = { min: 96, max: 900 };
const TIMELINE_HEIGHTS = { min: 96, max: 700 };

/** Where the document's latest changes are: in a file, only in this browser, or nowhere. */
const SaveStatus = () => {
	const isInFile = useEditor((s) => s.doc === s.docOnFile);
	const isKeptInBrowser = useEditor((s) => s.isKeptInBrowser);
	const fileName = useEditor((s) => s.fileName);
	const setDialog = useEditor((s) => s.setDialog);
	const status = !isKeptInBrowser
		? { label: "Not saved", detail: "Browser storage is full or disabled." }
		: isInFile
			? { label: "Saved", detail: fileName ? `Saved to ${fileName}.` : "No unsaved changes." }
			: {
					label: "Autosaved",
					detail: fileName
						? `Saved in this browser as you work. Save writes to ${fileName}.`
						: "Saved in this browser as you work.",
				};

	// A menu, not a button that saves: a download shouldn't come from clicking a status.
	return (
		<span className={styles.saveStatus} data-warns={!isKeptInBrowser || undefined}>
			<Menu>
				<MenuTrigger>
					{!isKeptInBrowser && <Icon name="warning" size={12} />}

					{/* On a phone only a mark, so the document's name keeps its room. */}
					{isKeptInBrowser && (
						<span className={styles.saveMark}>
							<Icon name="check" size={14} />
						</span>
					)}

					<span className={styles.saveLabel}>{status.label}</span>
				</MenuTrigger>

				<MenuPopup align="end">
					<MenuGroupLabel>{status.detail}</MenuGroupLabel>

					<MenuItem
						label="Save"
						shortcut={formatForDisplay("Mod+S")}
						onClick={() => void saveDocToFile()}
					/>

					<MenuItem
						label="Save as…"
						shortcut={formatForDisplay("Mod+Shift+S")}
						onClick={() => void saveDocAs()}
					/>

					<MenuItem label="All documents…" onClick={() => setDialog("new")} />
				</MenuPopup>
			</Menu>
		</span>
	);
};

const EditorBar = () => {
	const name = useEditor((s) => s.doc.name);
	const commit = useEditor((s) => s.commit);
	const [isRenaming, setRenaming] = useState(false);
	const canUndo = useEditor((s) => s.past.length > 0);
	const canRedo = useEditor((s) => s.future.length > 0);
	const undo = useEditor((s) => s.undo);
	const redo = useEditor((s) => s.redo);
	const setDialog = useEditor((s) => s.setDialog);
	const isNarrow = useNarrowLayout();
	// Folded as far as it takes to fit: the menus into one, then the switch and the words of
	// the buttons at the end.
	const bar = useRef<HTMLElement>(null);
	const folds = useFoldsToFit(bar, 2);
	const isTight = isNarrow || folds >= 2;

	return (
		<TopBar
			ref={bar}
			linksHome
			lead={
				<>
					{!isTight && (
						<PageMenu at="document" onGoToPatterns={(to) => void openPatternPage({ to })} />
					)}

					<div className={styles.menus}>
						<AppMenuBar isFolded={isNarrow || folds >= 1} />
					</div>
				</>
			}
			middle={
				<h1 className={styles.docName}>
					{isRenaming ? (
						<span className={styles.docNameBox}>
							<InlineText
								label="Document name"
								value={name}
								startsFocused
								onChange={(next) =>
									commit(
										(doc) => {
											doc.name = next.trim() || doc.name;
										},
										{ coalesce: "document-name" },
									)
								}
								onDone={() => setRenaming(false)}
							/>
						</span>
					) : (
						<Tooltip label="Rename document">
							<button
								type="button"
								className={styles.docNameButton}
								onClick={() => setRenaming(true)}
							>
								{name}
							</button>
						</Tooltip>
					)}
				</h1>
			}
			trail={
				<>
					<SaveStatus />

					<SupportLink isCompact={isTight} />

					<span className={styles.rule} />

					<IconButton
						icon="search"
						label="Search commands"
						shortcut={formatForDisplay("Mod+K")}
						onClick={() => setDialog("commands")}
					/>

					<UndoButtons canUndo={canUndo} canRedo={canRedo} onUndo={undo} onRedo={redo} />

					<span className={styles.rule} />

					{isTight ? (
						<IconButton icon="download" label="Export" onClick={() => setDialog("export")} />
					) : (
						<Button variant="secondary" icon="download" onClick={() => setDialog("export")}>
							Export
						</Button>
					)}
				</>
			}
		/>
	);
};

const SHEET_TABS = [
	{ value: "layers", label: "Layers" },
	{ value: "inspector", label: "Inspector" },
	{ value: "timeline", label: "Timeline" },
] as const;
type TSheet = (typeof SHEET_TABS)[number]["value"];

/**
 * The panels on a narrow window: a strip of tabs under the canvas, and the one that's open in
 * a sheet above it. Tapping the open tab closes the sheet and gives the canvas its room back.
 */
const PanelSheet = () => {
	const [open, setOpen] = useState<TSheet | null>(null);
	// A search of the settings from elsewhere (the command palette) opens the inspector to show it.
	const inspectorQuery = useEditor((s) => s.inspectorQuery);
	useEffect(() => {
		if (inspectorQuery !== "") {
			setOpen("inspector");
		}
	}, [inspectorQuery]);

	return (
		<div className={styles.sheet} data-open={open ?? undefined}>
			<div className={styles.sheetTabs} role="toolbar" aria-label="Panels" data-part="">
				{SHEET_TABS.map((tab) => (
					<Button
						key={tab.value}
						variant={open === tab.value ? "secondary" : "ghost"}
						aria-pressed={open === tab.value}
						onClick={() => setOpen(open === tab.value ? null : tab.value)}
					>
						{tab.label}
					</Button>
				))}
			</div>

			{open && (
				<aside className={styles.sheetBody} aria-label="Open panel">
					{open === "layers" && <LayersPanel />}

					{open === "inspector" && <Inspector />}

					{open === "timeline" && <Timeline />}
				</aside>
			)}
		</div>
	);
};

/** The editor's shortcuts and playback, there only while a document shows. */
const EditorKeys = () => {
	const dialog = useDialogInFront();
	useShortcuts(dialog);
	// One of those shortcuts prints. This one keeps the key from the browser where that can't.
	usePrintKey(null);
	useParts(dialog === null);
	usePlayback();

	return null;
};

/** The start page under a bar of its own: no document is open, so no tools and only a File menu. */
const HomeShell = () => (
	<TooltipProvider>
		<div className={styles.homeShell}>
			<HomeScreen />
		</div>

		<PasteSvgDialog />

		<PreferencesDialog />

		<GuideDialog />

		<EditorAboutDialog />

		<Question />

		<Toaster />
	</TooltipProvider>
);

/**
 * A document from a link, open to be looked at (the store's `viewing`): the artwork alone across
 * the window, playing, under a bar that says where it's from, with Close, Export… and Edit a
 * copy. The canvas still zooms and moves, and nothing is kept until then; no menus, tools or
 * panels, and none of the editor's shortcuts but Ctrl+P.
 */
const ViewShell = () => {
	const viewing = useEditor((s) => s.viewing);
	const name = useEditor((s) => s.doc.name);
	const doc = useEditor((s) => s.doc);
	// Asked again only when the document changes, not on every frame that plays.
	const moves = useMemo(() => docMoves(doc), [doc]);
	// Held where there's something to see until it's played, before it's first drawn.
	useLayoutEffect(() => {
		if (viewing) {
			useEditor.getState().setTime(openingTimeOf(useEditor.getState().doc));
		}
	}, [viewing]);
	const setDialog = useEditor((s) => s.setDialog);
	// On a phone the bar keeps its buttons whole: the name moves to the line under it, which
	// wraps, and Export is its icon.
	const isSmall = useMediaQuery("(max-width: 600px)");
	usePlayback();
	usePrintKey(useDialogInFront() === null ? () => setDialog("print") : null);
	const edit = () => void editViewedDoc();
	const where =
		viewing?.from === "shared"
			? sharedByLinkWords(viewing.expiresAt)
			: `A template that comes with ${APP_NAME}.`;

	return (
		<TooltipProvider>
			<div className={styles.viewShell}>
				<TopBar
					keepsName
					narrow="ends"
					middle={!isSmall && <h1 className={styles.docName}>{name}</h1>}
					trail={
						<>
							<SupportLink isCompact={isSmall} />

							<Button variant="ghost" onClick={() => void closeViewedDoc()}>
								Close
							</Button>

							{isSmall ? (
								<IconButton icon="download" label="Export…" onClick={() => setDialog("export")} />
							) : (
								<Button variant="secondary" icon="download" onClick={() => setDialog("export")}>
									Export…
								</Button>
							)}

							<Button variant="primary" icon="pen" onClick={edit}>
								Edit a copy
							</Button>
						</>
					}
				/>

				<ViewNote name={isSmall ? name : undefined}>
					{`${where} Not kept in this browser until you edit a copy.`}
				</ViewNote>

				<main className={styles.canvas}>
					<Viewport hasRulers={false} onContextMenu={() => {}} isViewOnly />
				</main>

				<ViewFoot moves={moves} />
			</div>

			<ExportDialog />

			<Question />

			<Toaster />
		</TooltipProvider>
	);
};

const PREVIEW_ZOOMS = [0.25, 0.5, 1, 2, 4, 8];

/**
 * Under a previewed document: play and a scrub bar with the time, when anything in it moves
 * (a still drawing has nothing to play), and the zoom controls, with their keys.
 */
const ViewFoot = ({ moves }: { moves: boolean }) => {
	const isPlaying = useEditor((s) => s.isPlaying);
	const setPlaying = useEditor((s) => s.setPlaying);
	const time = useEditor((s) => s.time);
	const setTime = useEditor((s) => s.setTime);
	const duration = useEditor((s) => s.doc.animation.duration);
	const frameRate = useEditor((s) => s.doc.animation.framesPerSecond);
	const zoom = useEditor((s) => s.view.zoom);
	const zoomTo = (level: number) => {
		const { view, viewportSize } = useEditor.getState();
		zoomAt([viewportSize.width / 2, viewportSize.height / 2], level / view.zoom);
	};
	useHotkeys([
		{ hotkey: "Mod+0", callback: fitArtboard, options: { meta: { name: "Fit artboard" } } },
		{ hotkey: "Mod+1", callback: zoomToActualSize, options: { meta: { name: "Actual size" } } },
		{ hotkey: "Mod+=", callback: zoomIn, options: { meta: { name: "Zoom in" } } },
		{ hotkey: "Mod+-", callback: zoomOut, options: { meta: { name: "Zoom out" } } },
	]);

	return (
		<BottomBar
			start={
				moves && (
					<PlayBar
						isPlaying={isPlaying}
						onPlayingChange={setPlaying}
						time={time}
						duration={duration}
						onScrub={setTime}
						frameRate={frameRate}
					/>
				)
			}
			end={
				<ZoomControls
					zoom={zoom}
					levels={PREVIEW_ZOOMS}
					onZoomTo={zoomTo}
					onZoomIn={zoomIn}
					onZoomOut={zoomOut}
					onFit={fitArtboard}
					fitLabel="Fit artboard"
				/>
			}
		/>
	);
};

/** The whole editor: bars, tools, the canvas, the panels and the timeline. */
export const AppShell = () => {
	const preferences = useEditor((s) => s.preferences);
	const isInPixels = useEditor((s) => s.isInPixels);
	const showsBrowser = usePixelBrowser((s) => s.isOpen) && isInPixels;
	const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
	const setPreferences = useEditor((s) => s.setPreferences);
	// A file held over the canvas: it says it can be let go there.
	const { isDropping, dropHandlers } = useFileDrop(importFiles);
	// Whether the document to show is known. Until it is, nothing of the editor is drawn: the
	// store begins with a starter in it, and showing that for a moment before the document
	// that was open last would be showing the wrong thing.
	// Back from the patterns page, it's known already: shown in the first frame, not after an
	// empty one.
	const [isReady, setReady] = useState(isOpenAlready);
	const isHome = useEditorAddress(isReady);
	const isViewing = useEditor((s) => s.viewing !== null);
	usePixelLook(isInPixels && isReady && !isHome && !isViewing && preferences.hasPixelLook);
	const isLinkArriving = useLinkArrival((s) => s.isFetching || s.failure !== null);
	const navigate = useNavigate();
	// Going to the patterns page is the router's to do, so nothing is loaded again.
	useEffect(() => {
		// A pattern handed over from here is one the site offered: there's no link to go back to.
		setPatternPageGoer(
			({ to, link }) =>
				void navigate({ to, ...(link && { hash: link, state: { isOfferedPattern: true } }) }),
		);
	}, [navigate]);

	useEffect(() => {
		// Kept documents are read in a moment; nothing is saved until the open one is known.
		let stop = () => {};
		let isGone = false;
		void openStored().then((asksWhatToMake) => {
			if (isGone) {
				return;
			}

			if (asksWhatToMake) {
				// Nothing was open last: the start page, with no document behind it.
				useEditor.getState().setHome(true);
			} else if (
				window.location.pathname !== "/" &&
				useEditor.getState().preferences.opensNewOnStart
			) {
				useEditor.getState().setDialog("new");
			}

			stop = startAutosave();
			// The canvas mounts now, and fits the artboard to itself before it first draws.
			setReady(true);
		});
		// A paste anywhere but in a text box: an SVG or a picture from outside comes in.
		const onPaste = (event: ClipboardEvent) => {
			const target = event.target;
			const isTyping =
				target instanceof HTMLElement &&
				(target.isContentEditable || target.matches("input, textarea, select"));

			if (
				!isTyping &&
				!useEditor.getState().isHome &&
				useEditor.getState().viewing === null &&
				dialogInFront() === null &&
				importFromPaste(event.clipboardData)
			) {
				takePaste();
				event.preventDefault();
			}
		};
		window.addEventListener("paste", onPaste);

		return () => {
			window.removeEventListener("paste", onPaste);
			isGone = true;
			stop();
		};
	}, []);

	const isNarrow = useNarrowLayout();
	// On a narrow window the panels are in the sheet, not beside the canvas.
	const hasSide = !isNarrow && (preferences.showsLayers || preferences.showsInspector);

	if (!isReady) {
		// A shared link's document on its way, or why it can't be opened.
		if (isLinkArriving) {
			return <DocumentLinkScreen />;
		}

		// The app's own background, for the few milliseconds the read takes.
		return <div className={styles.shell} aria-busy="true" />;
	}

	if (isHome) {
		return <HomeShell />;
	}

	if (isViewing) {
		return <ViewShell />;
	}

	return (
		<TooltipProvider>
			<EditorKeys />

			<div
				className={styles.shell}
				data-mode={isInPixels ? "pixels" : "vector"}
				style={
					{
						"--timeline-height": `${preferences.timelineHeight}px`,
						"--side-panel-width": `${preferences.sidePanelWidth}px`,
						"--layers-height": `${preferences.layersHeight}px`,
					} as CSSProperties
				}
				data-no-side={!hasSide || undefined}
			>
				<EditorBar />

				<OptionsBar />

				<div className={styles.main}>
					<div className={styles.tools}>
						<ToolRail />

						{showsBrowser && <PixelBrowser />}
					</div>

					<main
						className={styles.canvas}
						data-part=""
						data-dropping={isDropping || undefined}
						{...dropHandlers}
					>
						<Viewport hasRulers={!isNarrow} onContextMenu={setMenuAt} />
					</main>

					{hasSide && (
						<aside
							className={styles.side}
							data-only-one={!(preferences.showsLayers && preferences.showsInspector) || undefined}
							data-layers-folded={preferences.isLayersFolded || undefined}
						>
							<ResizeHandle
								label="Resize side panel"
								edge="left"
								value={preferences.sidePanelWidth}
								min={SIDE_WIDTHS.min}
								max={SIDE_WIDTHS.max}
								onChange={(sidePanelWidth) => setPreferences({ sidePanelWidth })}
								onReset={() => setPreferences({ sidePanelWidth: PANEL_SIZES.sidePanelWidth })}
							/>

							{preferences.showsLayers && (
								<div className={styles.layers}>
									<LayersPanel />

									{preferences.showsInspector && !preferences.isLayersFolded && (
										<ResizeHandle
											label="Resize layers"
											edge="bottom"
											value={preferences.layersHeight}
											min={LAYERS_HEIGHTS.min}
											max={LAYERS_HEIGHTS.max}
											onChange={(layersHeight) => setPreferences({ layersHeight })}
											onReset={() => setPreferences({ layersHeight: PANEL_SIZES.layersHeight })}
										/>
									)}
								</div>
							)}

							{preferences.showsInspector && <Inspector />}
						</aside>
					)}
				</div>

				{isNarrow && <PanelSheet />}

				{!isNarrow && preferences.showsTimeline && (
					<div className={styles.timeline} data-folded={preferences.isTimelineFolded || undefined}>
						{!preferences.isTimelineFolded && (
							<ResizeHandle
								label="Resize timeline"
								edge="top"
								value={preferences.timelineHeight}
								min={TIMELINE_HEIGHTS.min}
								max={TIMELINE_HEIGHTS.max}
								onChange={(timelineHeight) => setPreferences({ timelineHeight })}
								onReset={() => setPreferences({ timelineHeight: PANEL_SIZES.timelineHeight })}
							/>
						)}

						<Timeline />
					</div>
				)}

				<StatusBar />
			</div>

			<CanvasMenu at={menuAt} onClose={() => setMenuAt(null)} />

			<Commands />

			<ExportDialog />

			<DocumentShareDialog />

			<NewDialog />

			<KeysDialog />

			<PreferencesDialog />

			<GuideDialog />

			<EditorAboutDialog />

			<TextDialog />

			<PasteSvgDialog />

			<OffsetDialog />

			<GuidePositionDialog />

			<ScatterDialog />

			<TurnIntoPixelsDialog />

			<PixelSizeDialog />

			<PatternDialog />

			<ReadyMotionsDialog />

			<RepeatDialog />

			<EaseDialog />

			<Question />

			<Toaster />
		</TooltipProvider>
	);
};
