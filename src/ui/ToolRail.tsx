import { type CSSProperties, useEffect, useRef, useState } from "react";

import { mainColorOf } from "#/doc/paint";
import { openPatternDialog, usePatternCommandName } from "#/editor/patterns";
import { type TToolId, useEditor } from "#/editor/store";
import { TOOL_RAIL, toolOf } from "#/editor/tools";

import { ColorWell, IconButton, type TIconName } from "./kit";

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

/** A tool's button and the gap under it, in a narrow window's rail (matches the stylesheet). */
const SLOT_HEIGHT = 32;

/** The tools, Generate pattern and the brush's colors: what a narrow window's rail lays out in columns. */
const SLOT_COUNT = TOOL_RAIL.filter(Boolean).length + 2;

/**
 * How tall the rail is with room between everything, by its stylesheet: the padding, a button
 * and its gap for every tool and Generate pattern, the dividers and the brush's colors.
 */
const DIVIDER_COUNT = TOOL_RAIL.filter((entry) => entry === null).length + 1;
const ROOMY_HEIGHT = 12 + (SLOT_COUNT - 1) * 30 + DIVIDER_COUNT * 9 + 34;

/** The tools, down the left edge. */
export const ToolRail = () => {
	const tool = useEditor((s) => s.tool);
	const setTool = useEditor((s) => s.setTool);
	const rail = useRef<HTMLElement>(null);
	// How many of them fit in one column: a narrow window's rail takes another column when it's
	// too short for all (a panel is open under the canvas), instead of hiding the lower tools.
	const [rowCount, setRowCount] = useState(SLOT_COUNT);
	// Shorter than all of it, the rail closes up its gaps before anything scrolls out of sight.
	const [isTight, setIsTight] = useState(false);
	useEffect(() => {
		const element = rail.current;
		if (!element) {
			return;
		}
		const observer = new ResizeObserver(() => {
			setIsTight(element.clientHeight < ROOMY_HEIGHT);
			const fits = Math.max(Math.floor((element.clientHeight - 10) / SLOT_HEIGHT), 1);
			// Columns as even as they can be: 18 in 10 rows is two columns of 9.
			setRowCount(Math.ceil(SLOT_COUNT / Math.ceil(SLOT_COUNT / fits)));
		});
		observer.observe(element);
		return () => observer.disconnect();
	}, []);
	const patternCommand = usePatternCommandName();
	let dividerCount = 0;
	return (
		<nav
			ref={rail}
			className={styles.rail}
			aria-label="Tools"
			data-part=""
			data-tight={isTight || undefined}
			style={{ "--rail-rows": rowCount } as CSSProperties}
		>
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
		</nav>
	);
};
