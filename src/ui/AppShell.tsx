import { formatForDisplay, useHotkeys } from "@tanstack/react-hotkeys";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";

import { docMoves } from "#/doc/pose";
import { useQuestion } from "#/editor/ask";
import {
	arrange,
	connectSelection,
	copySelection,
	cutSelection,
	deleteSelection,
	deselectAll,
	dissolveSelection,
	duplicateSelection,
	fanSelection,
	flipSelection,
	invertSelection,
	keySelection,
	pasteClipboard,
	selectAll,
	selectAllSurfaces,
	selectConnected,
	shadeSelectionAsFacets,
	shapesUnderPointer,
	subdivideSelection,
	takePaste,
	toggleEditing,
} from "#/editor/commands";
import type { IFileHandle } from "#/editor/fileHandles";
import { importFiles, importFromPaste } from "#/editor/importing";
import { setLinkAddressLeaver, useLinkArrival } from "#/editor/linkArrival";
import { openPatternDialog, outlineForPattern, usePatternCommandName } from "#/editor/patterns";
import {
	closeViewedDoc,
	editViewedDoc,
	isOpenAlready,
	openStored,
	saveDocAs,
	saveDocToFile,
	setPatternPageGoer,
	startAutosave,
} from "#/editor/persistence";
import { openReadyMotions, useReadyMotionsCommandName } from "#/editor/readyMotions";
import { NO_SELECTION, PANEL_SIZES, useEditor } from "#/editor/store";
import { setOverlay } from "#/editor/toolOverlay";
import { usePlayback } from "#/editor/usePlayback";
import { useShortcuts } from "#/editor/useShortcuts";
import { fitArtboard, zoomAt, zoomIn, zoomOut, zoomToActualSize } from "#/editor/view";
import { APP_NAME } from "#/lib/app";
import { Viewport } from "#/render/Viewport";

import { EditorAboutDialog } from "./AboutDialog";
import { AppMenuBar } from "./AppMenuBar";
import { BottomBar } from "./BottomBar";
import { Commands } from "./Commands";
import { EaseDialog } from "./EaseDialog";
import { ExportDialog } from "./ExportDialog";
import { GuideDialog } from "./GuideDialog";
import { GuidePositionDialog } from "./GuidePositionDialog";
import { HomeScreen } from "./HomeScreen";
import { Inspector } from "./Inspector";
import { KeysDialog } from "./KeysDialog";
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
} from "./kit";
import { LayersPanel } from "./LayersPanel";
import { DocumentLinkScreen } from "./LinkScreen";
import { NewDialog } from "./NewDialog";
import { OffsetDialog } from "./OffsetDialog";
import { OptionsBar } from "./OptionsBar";
import { PageSwitch } from "./PageSwitch";
import { PasteSvgDialog } from "./PasteSvgDialog";
import { PatternDialog } from "./PatternDialog";
import { PlayBar } from "./PlayBar";
import { PreferencesDialog } from "./PreferencesDialog";
import { ReadyMotionsDialog } from "./ReadyMotionsDialog";
import { RepeatDialog } from "./RepeatDialog";
import { ScatterDialog } from "./ScatterDialog";
import { DocumentShareDialog } from "./ShareDialog";
import { StatusBar } from "./StatusBar";
import { SupportLink } from "./SupportLink";
import { TextDialog } from "./TextDialog";
import { Timeline } from "./Timeline";
import { ToolRail } from "./ToolRail";
import { TopBar } from "./TopBar";
import { UndoButtons } from "./UndoButtons";
import { useFoldsToFit } from "./useFoldsToFit";
import { useMediaQuery, useNarrowLayout, useTinyLayout } from "./useMediaQuery";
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

					<MenuItem
						label="Edit points"
						shortcut="Tab"
						disabled={count !== 1}
						onClick={toggleEditing}
					/>

					<MenuSeparator />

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

					<MenuItem label="Shade facets" disabled={none} onClick={() => shadeSelectionAsFacets()} />

					<MenuItem label="Add keyframe" shortcut="K" disabled={none} onClick={keySelection} />

					<MenuItem
						label={motionCommand}
						shortcut={formatForDisplay("Shift+K")}
						onClick={openReadyMotions}
					/>

					<MenuSeparator />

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
const SIDE_WIDTHS = { min: 240, max: 560 };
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
			lead={
				<>
					{!isTight && <PageSwitch current="editor" />}

					<div className={styles.menus}>
						<AppMenuBar isFolded={isNarrow || folds >= 1} />
					</div>
				</>
			}
			middle={
				<span className={styles.docName}>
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
				</span>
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
			<div className={styles.sheetTabs} role="toolbar" aria-label="Panels">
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
				<div className={styles.sheetBody}>
					{open === "layers" && <LayersPanel />}

					{open === "inspector" && <Inspector />}

					{open === "timeline" && <Timeline />}
				</div>
			)}
		</div>
	);
};

/** The editor's shortcuts and playback, there only while a document shows. */
const EditorKeys = () => {
	useShortcuts(useDialogInFront());
	usePlayback();
	return null;
};

/** The start page under a bar of its own: no document is open, so no menus and no tools. */
const HomeShell = () => {
	const setDialog = useEditor((s) => s.setDialog);
	// The page itself has the whole button under its name, so a phone's bar keeps its room.
	const isNarrow = useNarrowLayout();
	const isTiny = useTinyLayout();
	return (
		<TooltipProvider>
			<div className={styles.homeShell}>
				<TopBar
					keepsName
					lead={<PageSwitch current="editor" />}
					trail={
						<>
							{!isNarrow && <SupportLink isCompact />}

							{/* A phone has room for one word: the rest are icons there. */}
							{isNarrow ? (
								<IconButton
									icon="info"
									label={`About ${APP_NAME}`}
									onClick={() => setDialog("about")}
								/>
							) : (
								<Button variant="ghost" onClick={() => setDialog("about")}>
									About
								</Button>
							)}

							{isTiny ? (
								<IconButton icon="book" label="Guide" onClick={() => setDialog("guide")} />
							) : (
								<Button variant="ghost" onClick={() => setDialog("guide")}>
									Guide
								</Button>
							)}

							{isNarrow ? (
								<IconButton
									icon="settings"
									label="Preferences"
									onClick={() => setDialog("preferences")}
								/>
							) : (
								<Button variant="ghost" onClick={() => setDialog("preferences")}>
									Preferences
								</Button>
							)}
						</>
					}
				/>

				<HomeScreen />
			</div>

			<PreferencesDialog />

			<GuideDialog />

			<EditorAboutDialog />

			<Question />

			<Toaster />
		</TooltipProvider>
	);
};

/**
 * A document from a link, open to be looked at (the store's `viewing`): the artwork alone across
 * the window, playing, under a bar that says where it's from, with Close, Export… and Edit a
 * copy. The canvas still zooms and moves, and nothing is kept until then; no menus, tools or panels, and none of the editor's shortcuts.
 */
const ViewShell = () => {
	const viewing = useEditor((s) => s.viewing);
	const name = useEditor((s) => s.doc.name);
	const doc = useEditor((s) => s.doc);
	// Asked again only when the document changes, not on every frame that plays.
	const moves = useMemo(() => docMoves(doc), [doc]);
	const setDialog = useEditor((s) => s.setDialog);
	// On a phone the bar keeps its buttons whole: the name moves to the line under it, which
	// wraps, and Export is its icon.
	const isSmall = useMediaQuery("(max-width: 600px)");
	usePlayback();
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
					middle={!isSmall && <span className={styles.docName}>{name}</span>}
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
	const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
	const setPreferences = useEditor((s) => s.setPreferences);
	// A file held over the canvas: it says it can be let go there.
	const [isDropping, setDropping] = useState(false);
	// Whether the document to show is known. Until it is, nothing of the editor is drawn: the
	// store begins with a starter in it, and showing that for a moment before the document
	// that was open last would be showing the wrong thing.
	// Back from the patterns page, it's known already: shown in the first frame, not after an
	// empty one.
	const [isReady, setReady] = useState(isOpenAlready);
	const isHome = useEditor((s) => s.isHome);
	const isViewing = useEditor((s) => s.viewing !== null);
	const isLinkArriving = useLinkArrival((s) => s.isFetching || s.failure !== null);
	const navigate = useNavigate();
	// Leaving a link's address for `/` is the router's to do, so it knows where it is.
	// So is going to the patterns page, which then isn't loaded again.
	useEffect(() => {
		setLinkAddressLeaver(() => void navigate({ to: "/", replace: true }));
		setPatternPageGoer(() => void navigate({ to: "/patterns" }));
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
			} else if (useEditor.getState().preferences.opensNewOnStart) {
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
					<ToolRail />

					<main
						className={styles.canvas}
						data-dropping={isDropping || undefined}
						onDragOver={(event) => {
							if (event.dataTransfer.types.includes("Files")) {
								event.preventDefault();
								event.dataTransfer.dropEffect = "copy";
								setDropping(true);
							}
						}}
						onDragLeave={(event) => {
							// Moving onto something inside the canvas isn't leaving it.
							if (
								!(
									event.relatedTarget instanceof Node &&
									event.currentTarget.contains(event.relatedTarget)
								)
							) {
								setDropping(false);
							}
						}}
						onDrop={(event) => {
							event.preventDefault();
							setDropping(false);
							// Where the browser hands over the files themselves, a dropped document is
							// saved back to its file. They must be asked for now, while the drop lasts.
							const files = [...event.dataTransfer.files];
							const asked = [...event.dataTransfer.items]
								.filter((item) => item.kind === "file")
								.map((item) => {
									const get = (item as { getAsFileSystemHandle?: () => Promise<unknown> })
										.getAsFileSystemHandle;
									return get ? get.call(item).catch(() => null) : null;
								});
							void Promise.all(asked).then((handles) =>
								importFiles(
									files,
									handles.map((handle) =>
										handle && (handle as { kind?: string }).kind === "file"
											? (handle as IFileHandle)
											: null,
									),
								),
							);
						}}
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

			<PatternDialog />

			<ReadyMotionsDialog />

			<RepeatDialog />

			<EaseDialog />

			<Question />

			<Toaster />
		</TooltipProvider>
	);
};
