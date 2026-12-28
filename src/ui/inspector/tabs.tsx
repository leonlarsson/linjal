import { type ReactNode } from "react";

import { type IPreferences, type TToolId } from "#/editor/store/store";

import { type IRailTab, type TIconName } from "../kit";

import { type IOwner, type TScope } from "./PanelHeader";

// ---------------------------------------------------------------- the panel

/** The panel's tabs: one for each kind of work done on a shape. */
export type TTab = IPreferences["inspectorTab"];

export const TAB_ORDER: TTab[] = ["shape", "style", "motion", "effects"];

export const TAB_ABOUT: Record<TTab, string> = {
	shape: "Where it is, its size and turn",
	style: "Its fill, stroke and glow",
	motion: "Ready-made motions and paths to move along",
	effects: "Effects that loop, and symmetry",
};

export const TAB_ICONS: Record<TTab, TIconName> = {
	shape: "shapes",
	style: "droplet",
	motion: "waves",
	effects: "wand",
};

export const TAB_LABELS: Record<TTab, string> = {
	shape: "Shape",
	style: "Style",
	motion: "Motion",
	effects: "Effects",
};

/** A tab of the panel, and what's in it. */
export interface IPanelTab extends IRailTab {
	content: ReactNode;
}

/** The tabs of one thing the panel holds settings of. */
export interface IScopeTabs {
	id: TScope;
	owner: IOwner;
	tabs: IPanelTab[];
}

/** Whether a word is one of the tabs of a selected shape, which are remembered between visits. */
export const isShapeTab = (value: string): value is TTab => TAB_ORDER.some((tab) => tab === value);

/** The tools that make shapes: with one in hand and nothing selected, the look they'll draw with is shown. */
export const DRAWING_TOOLS: TToolId[] = [
	"pen",
	"pencil",
	"dot",
	"rect",
	"ellipse",
	"polygon",
	"star",
	"grid",
	"text",
];
