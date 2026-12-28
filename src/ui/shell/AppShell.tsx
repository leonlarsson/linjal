import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, useEffect, useState } from "react";

import { usePlayback } from "#/editor/animating/usePlayback";
import { useShortcuts } from "#/editor/asking/useShortcuts";
import { takePaste } from "#/editor/commands/clipboard";
import { importFiles, importFromPaste } from "#/editor/importing";
import { useLinkArrival } from "#/editor/keeping/linkArrival";
import { setPatternPageGoer } from "#/editor/keeping/patternsPlace";
import { isOpenAlready, openStored, startAutosave } from "#/editor/keeping/persistence";
import { usePixelBrowser } from "#/editor/pixels/browser";
import { PANEL_SIZES, useEditor } from "#/editor/store/store";
import { Viewport } from "#/render/canvas/Viewport";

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
import { Inspector } from "../inspector/Inspector";
import { dialogInFront, ResizeHandle, Toaster, TooltipProvider, useDialogInFront } from "../kit";
import { LayersPanel } from "../layers/LayersPanel";
import { PatternDialog } from "../patterns/PatternDialog";
import { usePixelLook } from "../pixelLook/usePixelLook";
import { PixelBrowser } from "../pixels/PixelBrowser";
import { PixelSizeDialog } from "../pixels/PixelSizeDialog";
import { TurnIntoPixelsDialog } from "../pixels/TurnIntoPixelsDialog";
import { Timeline } from "../timeline/Timeline";
import { OptionsBar } from "../tools/OptionsBar";
import { ToolRail } from "../tools/ToolRail";

import { CanvasMenu } from "./CanvasMenu";
import { EditorBar } from "./EditorBar";
import { HomeShell } from "./HomeShell";
import { DocumentLinkScreen } from "./LinkScreen";
import { PanelSheet } from "./PanelSheet";
import { Question } from "./Question";
import { StatusBar } from "./StatusBar";
import { useEditorAddress } from "./useEditorAddress";
import { useFileDrop } from "./useFileDrop";
import { useNarrowLayout } from "./useMediaQuery";
import { useParts } from "./useParts";
import { usePrintKey } from "./usePrintKey";
import { ViewShell } from "./ViewShell";

import styles from "./AppShell.module.css";

/** How far each panel's edge can be dragged, in px. The window's own size limits them further. */
const SIDE_WIDTHS = { min: 276, max: 560 };

const LAYERS_HEIGHTS = { min: 96, max: 900 };

const TIMELINE_HEIGHTS = { min: 96, max: 700 };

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

/** The whole editor: bars, tools, the canvas, the panels and the timeline. */
export const AppShell = () => {
	const preferences = useEditor((s) => s.preferences);
	const isInPixels = useEditor((s) => s.isInPixels);
	const showsBrowser = usePixelBrowser((s) => s.isOpen) && isInPixels;
	const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
	const setPreferences = useEditor((s) => s.setPreferences);
	const { isDropping, dropHandlers } = useFileDrop(importFiles);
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
