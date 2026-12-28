import { type ILettersInHand, LETTERS, spotsOfText } from "../letters";
import { type IStampInHand, NO_STAMP, pixelsOfBrush } from "../paint/ownBrush";

import type { IBrushTip } from "./canvas";
import { CHANGE_TOOLS } from "./change";
import { DRAW_TOOLS } from "./draw";
import { LIGHT_TOOLS } from "./light";
import { NATURE_TOOLS } from "./nature";
import { type TSpot, visitTip } from "./places";
import type { IPixelTool, TToolGroup } from "./tool";

export { type IBrushTip, type ICanvas, type IToolOptions, newCanvas } from "./canvas";
export { OWN_BRUSH_ID } from "./draw";
export { amountIn, isOnIn, type TToolSets, type TToolSetting } from "./ownSettings";
export { alongLine, isInked, type TSpot, visitTip } from "./places";
export { type ISight, sightOf } from "./sight";
export { drawOnce, strokeWith, type TPenTip } from "./stroke";
export type { IPixelTool, TToolGroup } from "./tool";

/**
 * Every tool that paints.
 * A new one is an entry in its group's file: the rail, the options, the browser and its key follow.
 */
export const TOOLS: readonly IPixelTool[] = [
	...DRAW_TOOLS,
	...NATURE_TOOLS,
	...LIGHT_TOOLS,
	...CHANGE_TOOLS,
];

/** The pixels a tool works on, from the one it's held at: what its outline under the pointer goes round. */
export const reachOf = (
	{ reach, takes }: IPixelTool,
	{ size, shape }: Pick<IBrushTip, "size" | "shape">,
	letters: ILettersInHand = LETTERS,
	stamp: IStampInHand = NO_STAMP,
): TSpot[] => {
	const spots: TSpot[] = [];

	if (takes.includes("stamp")) {
		return stamp.brush ? pixelsOfBrush(stamp.brush).map(({ x, y }) => [x, y]) : [[0, 0]];
	}

	if (takes.includes("text")) {
		return spotsOfText(letters.text, letters.face, letters.size);
	}

	if (reach) {
		return reach(size);
	}

	const tip = { size: takes.includes("size") ? size : 1, shape };
	visitTip(takes.includes("tip") ? tip : { ...tip, shape: "round" }, (x, y) => {
		spots.push([x, y]);
	});

	return spots;
};

export const TOOL_GROUPS: readonly { id: TToolGroup; name: string }[] = [
	{ id: "draw", name: "Draw" },
	{ id: "nature", name: "Nature" },
	{ id: "light", name: "Light" },
	{ id: "change", name: "Change" },
];
export const toolOf = (id: string) => TOOLS.find((tool) => tool.id === id);
