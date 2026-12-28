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

/** The field of a setting only the kind in hand goes by. */
export const KindField = ({ setting: one }: { setting: TOwnSetting }) => {
	const { settings, base, isPictured, keyOf, change } = useSettingsPanel();

	return (
		<OwnField
			setting={
				one.laysOut && hasOwnThings(settings)
					? { ...one, hint: `${one.hint} Changing it lays out again what you've placed.` }
					: one
			}
			value={ownValueOf(settings, one.path)}
			off={one.whyOff?.(settings) ?? null}
			options={optionsFor(one, settings, ownValueOf(settings, one.path))}
			action={keyOf(ownPathIn(settings, one.path), one.name.toLowerCase())}
			track={
				one.type === "number" &&
				isPictured(one.path) && (
					<AmountTrack
						at={(value) => patchByHand(base, one, value / (one.by ?? 1))}
						range={[one.min, one.max]}
						step={one.step}
					/>
				)
			}
			onChange={(value) => change(patchByHand(settings, one, value))}
		/>
	);
};
