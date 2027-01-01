import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import type { TOwnSetting } from "#/doc/patterns/settings/kinds";
import { ownPathIn, ownValueOf, patchByHand } from "#/doc/patterns/settings/ownSettings";
import { hasOwnThings } from "#/doc/patterns/shared/dealt";

import { OwnField } from "../OwnField";
import { optionsFor } from "../PickList";
import { useSettingsPanel } from "../settingsPanel";

import { AmountTrack } from "./AmountTrack";

/** Says whether one of a kind's own settings has a field just now. */
export const useOwnShown = () => {
	const { settings, isAnimate } = useSettingsPanel();

	return (one: TOwnSetting) => !one.isLeftOut?.(settings) && (!one.isForMotion || isAnimate);
};

/** A setting whose slider ends where it stops changing anything just now, on a step of its own. */
const endedNow = (one: TOwnSetting, settings: TPatternSettings): TOwnSetting => {
	if (one.type !== "number" || !one.mostNow) {
		return one;
	}

	const most = Math.floor(one.mostNow(settings) / one.step + 1e-6) * one.step;

	return { ...one, max: Math.min(Math.max(most, one.min), one.max) };
};

/** The field of a setting only the kind in hand goes by. */
export const KindField = ({ setting }: { setting: TOwnSetting }) => {
	const { settings, base, isPictured, keyOf, change } = useSettingsPanel();
	const one = endedNow(setting, settings);
	const held = ownValueOf(settings, one.path);
	const value =
		one.type === "number" && one.mostNow ? Math.min(held as number, one.max / (one.by ?? 1)) : held;

	return (
		<OwnField
			setting={
				one.laysOut && hasOwnThings(settings)
					? { ...one, hint: `${one.hint} Changing it lays out again what you've placed.` }
					: one
			}
			value={value}
			off={one.whyOff?.(settings) ?? null}
			options={optionsFor(one, settings, ownValueOf(settings, one.path))}
			action={keyOf(ownPathIn(settings, one.path), one.name.toLowerCase())}
			track={
				one.type === "number" &&
				isPictured(one.path) && (
					<AmountTrack
						at={(at) => patchByHand(base, one, at / (one.by ?? 1))}
						range={[one.min, one.max]}
						step={one.step}
					/>
				)
			}
			onChange={(next) => change(patchByHand(settings, one, next))}
		/>
	);
};
