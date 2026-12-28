import { useState } from "react";

import { hexOf } from "#/doc/pixels/draw";
import { SHADES } from "#/doc/pixels/ramps";
import { colorIdsOf, tableOf } from "#/doc/pixels/schema";
import { type IPixelTool, OWN_BRUSH_ID, TOOL_GROUPS, TOOLS } from "#/doc/pixels/tools";
import { usePixelBrowser } from "#/editor/pixels/browser";
import {
	LAND_ID,
	LIGHTS_ID,
	PICK_ID,
	pickTool,
	SELECT_ID,
	usePixelOptions,
} from "#/editor/pixels/options";
import { makeColor } from "#/editor/pixels/pictures";
import { useEditor } from "#/editor/store/store";
import { toolOf as vectorToolOf } from "#/editor/tools";
import { pixelToolInfo } from "#/editor/tools/pixels";

import { ColorWell, IconButton, PictureTile, Popover, type TIconName } from "../kit";
import { RailFrame } from "../tools/RailFrame";

import { OwnBrushes } from "./OwnBrushes";
import { Sample } from "./Sample";
import { pictureOfTool } from "./samples";
import { usePicture } from "./usePicture";

import styles from "./Pixels.module.css";

/** The tools with a button of their own; the others are behind their group's. */
const ON_THE_RAIL: { id: string; icon: TIconName }[] = [
	{ id: SELECT_ID, icon: "selectPixels" },
	{ id: "pencil", icon: "pencil" },
	{ id: "eraser", icon: "eraser" },
	{ id: "line", icon: "line" },
	{ id: "rectangle", icon: "rect" },
	{ id: "ellipse", icon: "ellipse" },
	{ id: "text", icon: "text" },
	{ id: "fill", icon: "bucket" },
	{ id: "gradient", icon: "gradient" },
];

/** Those under the groups. */
const AT_THE_FOOT: typeof ON_THE_RAIL = [
	{ id: LAND_ID, icon: "mountain" },
	{ id: LIGHTS_ID, icon: "lamp" },
	{ id: PICK_ID, icon: "eyedropper" },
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

/** A pixel tool's own button. */
const PixelTool = ({
	id,
	icon,
	inHand,
}: {
	id: string;
	icon: TIconName;
	inHand: string | null;
}) => {
	const { name, about, key } = pixelToolInfo({ toolId: id });

	return (
		<IconButton
			icon={icon}
			label={name}
			about={about}
			shortcut={key}
			tooltipSide="right"
			isActive={inHand === id}
			onClick={() => pickTool(id)}
		/>
	);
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
	const hasOwnInHand = group.id === "draw" && inHand === OWN_BRUSH_ID;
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
					isActive={tool !== undefined || hasOwnInHand}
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
							about={one.hint}
							isPicked={one.id === inHand}
							onPick={() => {
								pickTool(one.id);
								setIsOpen(false);
							}}
						>
							<Sample url={pictureOfTool(one, pixels)} />
						</PictureTile>
					))}
			</div>

			{isOpen && group.id === "draw" && <OwnBrushes onPick={() => setIsOpen(false)} />}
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

const SLOT_COUNT = ON_THE_RAIL.length + GROUPS.length + AT_THE_FOOT.length + 6;

/** The pixel tools, where the vector ones are. */
export const PixelRail = () => {
	const tool = useEditor((s) => s.tool);
	const toolId = usePixelOptions((s) => s.toolId);
	const { isOpen, set } = usePixelBrowser();
	const inHand = tool === "pixels" ? toolId : null;

	return (
		<RailFrame slotCount={SLOT_COUNT} dividerCount={2}>
			<SharedTool id="select" />

			{ON_THE_RAIL.map((one) => (
				<PixelTool key={one.id} {...one} inHand={inHand} />
			))}

			<div className={styles.divider} data-rail-divider="" />

			{GROUPS.map((group) => (
				<ToolGroup key={group.id} group={group} inHand={inHand} />
			))}

			<div className={styles.divider} data-rail-divider="" />

			{AT_THE_FOOT.map((one) => (
				<PixelTool key={one.id} {...one} inHand={inHand} />
			))}

			<IconButton
				icon="shapes"
				label={isOpen ? "Close the browser" : "Open the browser"}
				about="Blocks, textures and palettes, by their pictures."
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
