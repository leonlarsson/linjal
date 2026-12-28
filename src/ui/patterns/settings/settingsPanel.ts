import { createContext, type ReactNode, useContext } from "react";

import { patternKindOf, whyLeftOut } from "#/doc/patterns/kinds/kinds";
import type { TPatternSetting } from "#/doc/patterns/kinds/kindTypes";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { simpleSettingsOf } from "#/doc/patterns/settings/simple";

import type { IPatternMoves } from "./MotionSettings";
import type { IPicturePlaces } from "./Placing";

interface IPanelState {
	settings: TPatternSettings;
	/** The settings at rest, for a pattern that moves. */
	base: TPatternSettings;
	swatches: string[];
	pictureSize: { width: number; height: number };
	places?: IPicturePlaces;
	moves?: IPatternMoves;
	/** Every setting shows, not only Simple's. */
	isAll: boolean;
	isAnimate: boolean;
	isSearched: boolean;
	/** Only the few fields that shape the pattern the most. */
	isBasics: boolean;
	change: (patch: Partial<TPatternSettings>) => void;
	/** The diamond that keyframes a number setting, while there's one. */
	keyOf: (path: string, name: string) => ReactNode;
}

/** The settings in hand, how they're changed and which of them show. */
export const settingsPanelOf = (state: IPanelState) => {
	const { settings, isAll, isBasics } = state;
	const kind = patternKindOf(settings.kind);
	const simple = [...simpleSettingsOf(kind), ...(isBasics ? (["height", "stray"] as const) : [])];
	const uses = (setting: TPatternSetting) => kind.uses.includes(setting);
	const leftOut = (setting: TPatternSetting) => whyLeftOut(settings, setting);

	return {
		...state,
		kind,
		uses,
		shows: (setting: TPatternSetting) => uses(setting) && (isAll || simple.includes(setting)),
		/** Why the style doesn't draw by a setting, which its greyed field says. */
		leftOut,
		/** A few kinds leave such a field out instead. */
		isLeftOut: (setting: TPatternSetting) => !!kind.leavesOutUnused && !!leftOut(setting),
		/** Whether a slider has the pattern along its track. */
		isPictured: (path: string) => kind.pictured?.includes(path) ?? false,
	};
};

export const SettingsPanelContext = createContext<ReturnType<typeof settingsPanelOf> | null>(null);

export const useSettingsPanel = () => {
	const panel = useContext(SettingsPanelContext);

	if (!panel) {
		throw new Error("A section of the pattern settings is outside them");
	}

	return panel;
};
