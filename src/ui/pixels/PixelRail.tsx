import { useState } from "react";

import { hexOf } from "#/doc/pixels/draw";
import { SHADES } from "#/doc/pixels/ramps";
import { colorIdsOf, tableOf } from "#/doc/pixels/schema";
import { type IPixelTool, OWN_BRUSH_ID, TOOL_GROUPS, TOOLS, toolOf } from "#/doc/pixels/tools";
import { usePixelBrowser } from "#/editor/pixels/browser";
import { LIGHTS_ID, PICK_ID, pickTool, SELECT_ID, usePixelOptions } from "#/editor/pixels/options";
import { makeColor } from "#/editor/pixels/pictures";
import { useEditor } from "#/editor/store";
import { toolOf as vectorToolOf } from "#/editor/tools";

import { ColorWell, IconButton, PictureTile, Popover, type TIconName } from "../kit";
import { RailFrame } from "../RailFrame";

import { Sample } from "./Sample";
import { pictureOfTool } from "./samples";
import { usePicture } from "./usePicture";

import styles from "./Pixels.module.css";

/** The tools with a button of their own; the others are behind their group's. */
const ON_THE_RAIL: { id: string; icon: TIconName }[] = [
	{ id: "pencil", icon: "pencil" },
	{ id: "eraser", icon: "eraser" },
	{ id: "line", icon: "line" },
	{ id: "rectangle", icon: "rect" },
	{ id: "ellipse", icon: "ellipse" },
	{ id: "text", icon: "text" },
	{ id: "fill", icon: "bucket" },
	{ id: "gradient", icon: "gradient" },
];

const GROUP_ICONS: Record<IPixelTool["group"], TIconName> = {
	draw: "brush",
	nature: "sprout",
	light: "sun",
	change: "replace",
};

/** The rest of the tools, by group. */
const GROUPS = TOOL_GROUPS.map(({ id, name }) => ({
	id,
	name: id === "draw" ? "Brushes" : name,
	tools: TOOLS.filter(
		(tool) =>
			tool.group === id &&
			tool.id !== OWN_BRUSH_ID &&
			!ON_THE_RAIL.some((other) => other.id === tool.id),
	),
}));

const pick = (id: string) => {
	pickTool(id);
	useEditor.getState().setTool("pixels");
};

/** A group's button, and its tools by their pictures. */
const ToolGroup = ({
	group,
	inHand,
}: {
	group: (typeof GROUPS)[number];
	inHand: string | null;
}) => {
	const [isOpen, setIsOpen] = useState(false);
	const { pixels } = usePicture();
	const tool = group.tools.find(({ id }) => id === inHand);
	return (
		<Popover
			label={group.name}
			side="right"
			open={isOpen}
			onOpenChange={setIsOpen}
			trigger={
				<IconButton
					icon={GROUP_ICONS[group.id]}
					label={tool ? `${group.name}: ${tool.name}` : group.name}
					tooltipSide="right"
					isActive={tool !== undefined}
					data-opens=""
				/>
			}
		>
			<div className={styles.tools}>
				{isOpen &&
					group.tools.map((one) => (
						<PictureTile
							key={one.id}
							name={one.name}
							isPicked={one.id === inHand}
							onPick={() => {
								pick(one.id);
								setIsOpen(false);
							}}
						>
							<Sample url={pictureOfTool(one, pixels)} />
						</PictureTile>
					))}
			</div>
		</Popover>
	);
};

/** The color in hand, at the foot of the rail; any other can be picked there. */
const ColorInHand = () => {
	const { pixels } = usePicture();
	const { of, shade, ownColor } = usePixelOptions();
	const place = colorIdsOf(pixels).indexOf(of);
	const color =
		place >= 0
			? hexOf(tableOf(pixels), place * SHADES + shade)
			: ((ownColor?.id === of ? ownColor.shades[shade] : null) ?? "#808080");
	return (
		<ColorWell
			label="Color to draw with"
			color={color}
			swatches={pixels.colors.map(({ name }) => name).filter((name) => name.startsWith("#"))}
			size={22}
			side="right"
			onChange={makeColor}
		/>
	);
};

const SHARED_ICONS = {
	select: "select",
	artboard: "artboard",
	hand: "hand",
	zoom: "zoom",
} as const;

/** A tool for either kind of drawing. */
const SharedTool = ({ id }: { id: keyof typeof SHARED_ICONS }) => {
	const isActive = useEditor((s) => s.tool === id);
	const setTool = useEditor((s) => s.setTool);
	const { name, key } = vectorToolOf(id);
	return (
		<IconButton
			icon={SHARED_ICONS[id]}
			label={name}
			shortcut={key}
			tooltipSide="right"
			isActive={isActive}
			onClick={() => setTool(id)}
		/>
	);
};

const SLOT_COUNT = ON_THE_RAIL.length + GROUPS.length + 9;

/** The pixel tools, where the vector ones are. */
export const PixelRail = () => {
	const tool = useEditor((s) => s.tool);
	const toolId = usePixelOptions((s) => s.toolId);
	const { isOpen, set } = usePixelBrowser();
	const inHand = tool === "pixels" ? toolId : null;
	return (
		<RailFrame slotCount={SLOT_COUNT} dividerCount={2}>
			<SharedTool id="select" />

			<IconButton
				icon="selectPixels"
				label="Select pixels"
				about="Part of the picture, to move, copy, flip or paint in."
				shortcut="M"
				tooltipSide="right"
				isActive={inHand === SELECT_ID}
				onClick={() => pick(SELECT_ID)}
			/>

			{ON_THE_RAIL.map(({ id, icon }) => (
				<IconButton
					key={id}
					icon={icon}
					label={toolOf(id)?.name ?? id}
					about={toolOf(id)?.hint}
					shortcut={toolOf(id)?.key}
					tooltipSide="right"
					isActive={inHand === id}
					onClick={() => pick(id)}
				/>
			))}

			<div className={styles.divider} data-rail-divider="" />

			{GROUPS.map((group) => (
				<ToolGroup key={group.id} group={group} inHand={inHand} />
			))}

			<div className={styles.divider} data-rail-divider="" />

			<IconButton
				icon="lamp"
				label="Lights"
				about="The sun and lamps in the picture, moved on the canvas."
				shortcut="Y"
				tooltipSide="right"
				isActive={inHand === LIGHTS_ID}
				onClick={() => pick(LIGHTS_ID)}
			/>

			<IconButton
				icon="eyedropper"
				label="Eyedropper"
				about="Takes a color from the picture. With any tool: Alt+click."
				shortcut="I"
				tooltipSide="right"
				isActive={inHand === PICK_ID}
				onClick={() => pick(PICK_ID)}
			/>

			<IconButton
				icon="shapes"
				label={isOpen ? "Close the browser" : "Open the browser"}
				about="Blocks, brushes, textures and palettes, by their pictures."
				shortcut="K"
				tooltipSide="right"
				isActive={isOpen}
				onClick={() => set({ isOpen: !isOpen })}
			/>

			<SharedTool id="artboard" />

			<SharedTool id="hand" />

			<SharedTool id="zoom" />

			<div className={styles.spacer} data-rail-divider="" />

			<ColorInHand />
		</RailFrame>
	);
};
