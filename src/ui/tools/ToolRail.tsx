import { mainColorOf } from "#/doc/look/paint";
import { openPatternDialog, usePatternCommandName } from "#/editor/commands/patterns";
import { type TToolId, useEditor } from "#/editor/store/store";
import { TOOL_RAIL, toolOf } from "#/editor/tools";

import { ColorWell, IconButton, type TIconName } from "../kit";
import { PixelRail } from "../pixels/PixelRail";

import { RailFrame } from "./RailFrame";

import styles from "./ToolRail.module.css";

const TOOL_ICONS: Record<TToolId, TIconName> = {
	select: "select",
	edit: "edit",
	pen: "pen",
	pencil: "pencil",
	dot: "dot",
	rect: "rect",
	ellipse: "ellipse",
	polygon: "polygon",
	star: "star",
	grid: "grid",
	text: "text",
	bucket: "bucket",
	gradient: "gradient",
	eyedropper: "eyedropper",
	artboard: "artboard",
	hand: "hand",
	zoom: "zoom",
	pixels: "pixel",
};

/** The brush's two colours, at the foot of the rail: what the next line and fill will be. */
const BrushColors = () => {
	const brush = useEditor((s) => s.brush);
	const setBrush = useEditor((s) => s.setBrush);
	const palette = useEditor((s) => s.doc.palette);
	const strokeColor = mainColorOf(brush.stroke.paint);
	const fillColor = brush.fill ? mainColorOf(brush.fill) : null;

	return (
		<div className={styles.brush}>
			<ColorWell
				label="Stroke color for new shapes"
				color={strokeColor}
				swatches={palette}
				size={18}
				side="right"
				onChange={(color) =>
					setBrush({ stroke: { ...brush.stroke, enabled: true, paint: { kind: "solid", color } } })
				}
			/>

			<ColorWell
				label="Fill color for new shapes"
				color={fillColor}
				fallbackColor={strokeColor}
				swatches={palette}
				size={18}
				side="right"
				onChange={(color) => setBrush({ fill: { kind: "solid", color } })}
			/>
		</div>
	);
};

/** The tools, Generate pattern and the brush's colors: what a narrow window's rail lays out in columns. */
const SLOT_COUNT = TOOL_RAIL.filter(Boolean).length + 2;
const DIVIDER_COUNT = TOOL_RAIL.filter((entry) => entry === null).length + 1;

/** The vector tools. */
const VectorRail = () => {
	const tool = useEditor((s) => s.tool);
	const setTool = useEditor((s) => s.setTool);
	const patternCommand = usePatternCommandName();
	let dividerCount = 0;

	return (
		<RailFrame slotCount={SLOT_COUNT} dividerCount={DIVIDER_COUNT}>
			{TOOL_RAIL.map((entry) => {
				if (!entry) {
					dividerCount += 1;

					return <div key={`divider-${dividerCount}`} className={styles.divider} />;
				}

				return (
					<IconButton
						key={entry.id}
						icon={TOOL_ICONS[entry.id]}
						label={entry.name}
						shortcut={entry.key}
						tooltipSide="right"
						isActive={tool === entry.id}
						onClick={() => {
							toolOf(tool).onCancel?.();
							setTool(entry.id);
						}}
					/>
				);
			})}

			<div className={styles.divider} />

			<IconButton
				icon="wand"
				label={patternCommand}
				shortcut="Shift+G"
				tooltipSide="right"
				onClick={() => openPatternDialog()}
			/>

			<div className={styles.spacer} />

			<BrushColors />
		</RailFrame>
	);
};

/** The tools at hand, down the left edge: the vector ones, or the pixel ones. */
export const ToolRail = () => (useEditor((s) => s.isInPixels) ? <PixelRail /> : <VectorRail />);
