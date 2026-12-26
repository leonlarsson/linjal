import { formatForDisplay } from "@tanstack/react-hotkeys";

import { topologyOf } from "#/doc/topology";
import { showDocumentSettings } from "#/editor/commands";
import {
	LIGHTS_ID,
	PLACE_ID,
	pixelToolOf,
	SELECT_ID,
	usePixelOptions,
} from "#/editor/pixels/options";
import { editedShape, useEditor } from "#/editor/store";
import { canRepeat, SYMMETRY_KEY } from "#/editor/symmetry";
import { toolOf } from "#/editor/tools";
import { fitArtboard, zoomAt, zoomToActualSize, zoomToSelection } from "#/editor/view";

import { Button, Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger, Tooltip } from "./kit";
import { PixelReadout } from "./pixels/PixelReadout";

import styles from "./StatusBar.module.css";

const ZOOMS = [0.25, 0.5, 1, 2, 4, 8, 16];

/** What's selected, in a few words. */
const SelectionSummary = () => {
	const doc = useEditor((s) => s.doc);
	const selection = useEditor((s) => s.selection);
	const editing = editedShape({ doc, selection });
	if (editing) {
		const picked = [
			selection.pointIds.length > 0 && `${selection.pointIds.length} pt`,
			selection.edgeIds.length > 0 && `${selection.edgeIds.length} edge`,
			selection.surfaceKeys.length > 0 && `${selection.surfaceKeys.length} surface`,
		].filter(Boolean);
		const summary =
			`${editing.name}: ${editing.points.length} points, ${editing.edges.length} edges, ` +
			`${topologyOf(editing).surfaces.length} surfaces` +
			(picked.length > 0 ? ` · selected ${picked.join(", ")}` : "");
		return (
			<span className={styles.item}>
				<span className={styles.mode} data-editing="">
					Edit
				</span>

				{summary}
			</span>
		);
	}
	const count = selection.shapeIds.length;
	return (
		<span className={styles.item}>
			<span className={styles.mode}>Object</span>

			{count === 0 ? `${doc.shapes.length} shapes` : `${count} of ${doc.shapes.length} selected`}
		</span>
	);
};

const ZoomMenu = () => {
	const zoom = useEditor((s) => s.view.zoom);
	const hasSelection = useEditor((s) => s.selection.shapeIds.length > 0);
	return (
		<Menu>
			<MenuTrigger label={`Zoom, ${Math.round(zoom * 100)}%`}>
				{Math.round(zoom * 100)}%
			</MenuTrigger>

			<MenuPopup side="top" align="end">
				{ZOOMS.map((level) => (
					<MenuItem
						key={level}
						label={`${level * 100}%`}
						onClick={() => {
							const { view, viewportSize } = useEditor.getState();
							zoomAt([viewportSize.width / 2, viewportSize.height / 2], level / view.zoom);
						}}
					/>
				))}

				<MenuSeparator />

				<MenuItem label="Fit artboard" icon="fit" onClick={fitArtboard} />

				<MenuItem label="Actual size" onClick={zoomToActualSize} />

				<MenuItem label="Zoom to selection" disabled={!hasSelection} onClick={zoomToSelection} />
			</MenuPopup>
		</Menu>
	);
};

/** What the pointer does on the timeline, said while it's there instead of what the tool does. */
const TIMELINE_HINT =
	"Click: move the playhead · Drag: select keyframes · Shift+click: add · Drag a keyframe: move the selected ones · Alt+drag: stretch two or more";

/** Before what the tool does, while what it draws repeats: that it does, and how to stop it. */
const SYMMETRY_HINT = `Symmetry repeats what you draw · ${formatForDisplay(SYMMETRY_KEY)}: off · `;

/** What holds for every pixel tool, after what the one in hand does. */
const PLACE_HINT =
	"Click: place · Drag: a row, level with Shift · X: flip · [ ]: size · Escape: pick and move blocks";
const SELECT_HINT =
	"Drag: select, or move what's selected · Shift: add · Alt: take away · Ctrl+Alt+drag: copy · Arrow keys: a pixel at a time";
const LIGHTS_HINT =
	"Click: put a lamp · Drag: move a light, or how far it reaches · Delete: remove · Arrow keys: a pixel at a time";
const PIXEL_HINT = "Shift: straight line · Alt+click: take a color";
const SIZE_HINT = " · Alt+right-drag: size and hardness";

/** The line along the bottom: what the tool does, what's selected, the artboard and the zoom. */
export const StatusBar = () => {
	const tool = useEditor((s) => s.tool);
	const status = useEditor((s) => s.status);
	const isOverTimeline = useEditor((s) => s.isOverTimeline);
	const isRepeating = useEditor((s) => s.toolOptions.symmetry.enabled && canRepeat(s.tool));
	const pixelHint = usePixelOptions((s) =>
		s.toolId === PLACE_ID
			? PLACE_HINT
			: s.toolId === SELECT_ID
				? SELECT_HINT
				: s.toolId === LIGHTS_ID
					? LIGHTS_HINT
					: `${pixelToolOf(s)?.hint ?? "Click: take a color"} · ${PIXEL_HINT}${pixelToolOf(s)?.takes.includes("size") ? SIZE_HINT : ""}`,
	);
	const width = useEditor((s) => s.doc.width);
	const height = useEditor((s) => s.doc.height);
	return (
		<footer className={styles.bar} data-part="">
			<SelectionSummary />

			<span className={styles.hint}>
				{status ??
					(isOverTimeline
						? TIMELINE_HINT
						: `${isRepeating ? SYMMETRY_HINT : ""}${tool === "pixels" ? pixelHint : toolOf(tool).hint}`)}
			</span>

			{tool === "pixels" && <PixelReadout />}

			<Tooltip
				label="Artboard size"
				about="Click to change it in the Document tab, which shows when nothing is selected."
			>
				<Button variant="ghost" size="sm" onClick={showDocumentSettings}>
					<span className={styles.size}>
						<span className={styles.sizeLabel}>Artboard</span>

						<span>
							{width} × {height}
						</span>
					</span>
				</Button>
			</Tooltip>

			<ZoomMenu />
		</footer>
	);
};
