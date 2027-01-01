import { useHotkeys } from "@tanstack/react-hotkeys";
import { useLayoutEffect, useMemo } from "react";

import { docMoves } from "#/doc/animation/pose";
import { usePlayback } from "#/editor/animating/usePlayback";
import { fitArtboard, zoomAt, zoomIn, zoomOut, zoomToActualSize } from "#/editor/canvas/view";
import { closeViewedDoc, editViewedDoc } from "#/editor/keeping/persistence";
import { useEditor } from "#/editor/store/store";
import { APP_NAME } from "#/lib/app";
import { Viewport } from "#/render/canvas/Viewport";
import { openingTimeOf } from "#/render/playing/openingTime";

import { ExportDialog } from "../export/ExportDialog";
import {
	Button,
	IconButton,
	Toaster,
	TooltipProvider,
	useDialogInFront,
	ZoomControls,
} from "../kit";
import { PlayBar } from "../timeline/PlayBar";

import { BottomBar } from "./BottomBar";
import { Question } from "./Question";
import { SupportLink } from "./SupportLink";
import { TopBar } from "./TopBar";
import { useMediaQuery } from "./useMediaQuery";
import { usePrintKey } from "./usePrintKey";
import { sharedByLinkWords, ViewNote } from "./ViewNote";

import styles from "./AppShell.module.css";

/**
 * A document from a link, open to be looked at (the store's `viewing`).
 * The canvas still zooms and moves, and nothing is kept until then.
 * No menus, tools or panels, and none of the editor's shortcuts but Ctrl+P.
 */
export const ViewShell = () => {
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
	// On a phone the bar keeps its buttons whole.
	// The name moves to the line under it, which wraps, and Export is its icon.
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

const ViewFoot = ({ moves }: { moves: boolean }) => {
	const isPlaying = useEditor((s) => s.isPlaying);
	const setPlaying = useEditor((s) => s.setPlaying);
	const time = useEditor((s) => s.time);
	const setTime = useEditor((s) => s.setTime);
	const duration = useEditor((s) => s.doc.animation.duration);
	const speed = useEditor((s) => s.doc.animation.speed ?? 1);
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
						time={time / speed}
						duration={duration / speed}
						onScrub={(next) => setTime(next * speed)}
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
