import type { ReactNode } from "react";

import type { IPreferences } from "#/editor/store/store";
import type { IRailTab } from "#/ui/kit";

import type { IOwner, TScope } from "../PanelHeader";

/** The tabs of a selected shape, whose last one open is remembered between visits. */
export type TShapeTab = IPreferences["inspectorTab"];

const SHAPE_TABS: TShapeTab[] = ["shape", "style", "motion", "effects"];

export const isShapeTab = (value: string): value is TShapeTab =>
	SHAPE_TABS.some((tab) => tab === value);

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
