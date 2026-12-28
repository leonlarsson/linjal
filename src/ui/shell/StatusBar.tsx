import { formatForDisplay } from "@tanstack/react-hotkeys";

import { topologyOf } from "#/doc/geometry/topology";
import { wholeGroupOf } from "#/doc/groups";
import { fitArtboard, zoomAt, zoomToActualSize, zoomToSelection } from "#/editor/canvas/view";
import { showDocumentSettings } from "#/editor/commands/selecting";
import { canRepeat, SYMMETRY_KEY } from "#/editor/commands/symmetry";
import { usePixelOptions } from "#/editor/pixels/options";
import { layerInHand } from "#/editor/pixels/pictures";
import { editedShape, selectedShapes, useEditor } from "#/editor/store/store";
import { toolOf } from "#/editor/tools";
import { pixelToolInfo } from "#/editor/tools/pixels";

import { Button, Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger, Tooltip } from "../kit";
import { nameOfBlocks, useBlocksShown } from "../pixels/BlockPanel";
import { PixelReadout } from "../pixels/PixelReadout";
import { useBlocks } from "../pixels/useBlocks";
import { usePicture } from "../pixels/usePicture";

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
	const whole = count > 0 ? wholeGroupOf(doc, selectedShapes({ doc, selection })) : undefined;
	// One thing goes by its name, the one the inspector and the layers have for it.
	const only =
		whole?.name ??
		(count === 1 ? doc.shapes.find(({ id }) => id === selection.shapeIds[0])?.name : undefined);

	return (
		<span className={styles.item}>
			<span className={styles.mode}>Object</span>

			<span className={styles.name}>
				{only ??
					(count === 0
						? `${doc.shapes.length} shapes`
						: `${count} of ${doc.shapes.length} selected`)}
			</span>
		</span>
	);
};

/** In a pixel picture: the layer drawn on with a tool in hand, else the block or layer selected. */
const PixelSummary = () => {
	const isDrawing = useEditor((s) => s.tool === "pixels");
	const layerId = usePixelOptions((s) => s.layerId);
	const { shape, pixels } = usePicture();
	const shown = useBlocksShown();
	const kit = useBlocks();
	const layer = shape && layerInHand(pixels, layerId);
	const layerName = layer?.name || "Layer";
	const [mode, name] = shown
		? [shown.arePicked ? "Selected" : "Placing", nameOfBlocks(shown.looks, kit)]
		: isDrawing
			? ["Drawing on", layer ? layerName : "New picture"]
			: layer && layerId !== null
				? ["Selected", layerName]
				: ["Selected", "Nothing"];

	return (
		<span className={styles.item}>
			<span className={styles.mode}>{mode}</span>

			<span className={styles.name}>{name}</span>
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

/** The line along the bottom: what the tool does, what's selected, the artboard and the zoom. */
export const StatusBar = () => {
	const isInPixels = useEditor((s) => s.isInPixels);
	const tool = useEditor((s) => s.tool);
	const status = useEditor((s) => s.status);
	const isOverTimeline = useEditor((s) => s.isOverTimeline);
	const isRepeating = useEditor((s) => s.toolOptions.symmetry.enabled && canRepeat(s.tool));
	const pixelHint = usePixelOptions((s) => pixelToolInfo(s).hint);
	const width = useEditor((s) => s.doc.width);
	const height = useEditor((s) => s.doc.height);

	return (
		<footer className={styles.bar} data-part="">
			{isInPixels ? <PixelSummary /> : <SelectionSummary />}

			<span className={styles.hint}>
				{status ??
					(isOverTimeline
						? TIMELINE_HINT
						: `${isRepeating ? SYMMETRY_HINT : ""}${tool === "pixels" ? pixelHint : toolOf(tool).hint}`)}
			</span>

			{tool === "pixels" && <PixelReadout />}

			<Tooltip label="Artboard size" about="Click to change it.">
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
