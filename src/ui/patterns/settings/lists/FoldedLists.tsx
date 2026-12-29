import { fillingsIn } from "#/doc/patterns/folded/foldedDeals";
import type { TFilling, TScreen } from "#/doc/patterns/folded/foldedSchema";
import {
	FILLING_NAMES,
	FILLING_SETTINGS,
	FOLD_NAMES,
	fillingListOf,
	SCREEN_SETTINGS,
	screensAsShown,
} from "#/doc/patterns/folded/foldedSettings";
import { percentOf } from "#/lib/words";

import { BackToAuto } from "../BackToAuto";
import { PlacedRows } from "../Placing";
import { FillingSample, FoldSample } from "../samples/FoldedSamples";

import type { IOrbsProps } from "./RidgelineLists";

/** The strips of panels in a picture, as a list, and the settings of the one picked. */
export const FoldedScreens = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { colors, folded } = settings;
	const withScreens = (dealsScreens: boolean, screens: TScreen[]) =>
		rest.onChange({ folded: { ...folded, dealsScreens, screens } });

	return (
		<>
			<PlacedRows
				{...rest}
				keyOf={folded.dealsScreens ? () => null : rest.keyOf}
				items={screensAsShown(settings)}
				path="folded.screens"
				itemSettings={SCREEN_SETTINGS}
				hint="Puts one more strip of panels in the picture."
				nameOf={({ fold }) => FOLD_NAMES[fold]}
				textOf={({ panelCount }) => (panelCount === 1 ? "1 panel" : `${panelCount} panels`)}
				sampleOf={({ fold }) => <FoldSample fold={fold} colors={colors} />}
				onItemsChange={(screens) => withScreens(false, screens)}
			/>

			{!folded.dealsScreens && (
				<BackToAuto
					hint="Drops these and lets the seed put strips in the picture again."
					onClick={() => withScreens(true, [])}
				/>
			)}
		</>
	);
};

/** What the panels are filled with, as a list, and the settings of the one picked. */
export const FoldedFillings = ({
	settings,
	...rest
}: Pick<IOrbsProps, "settings" | "keyOf" | "onChange" | "isFolded">) => {
	const { colors, folded } = settings;
	const withFillings = (dealsFillings: boolean, fillings: TFilling[]) =>
		rest.onChange({ folded: { ...folded, dealsFillings, fillings } });

	return (
		<>
			<PlacedRows
				{...rest}
				keyOf={folded.dealsFillings ? () => null : rest.keyOf}
				list={fillingListOf(settings)}
				items={fillingsIn(settings)}
				path="folded.fillings"
				itemSettings={FILLING_SETTINGS}
				hint="One more thing for panels to be filled with."
				nameOf={({ kind }) => FILLING_NAMES[kind]}
				textOf={({ share }) => `${percentOf(share)}%`}
				sampleOf={(filling) => <FillingSample filling={filling} colors={colors} />}
				onItemsChange={(fillings) => withFillings(false, fillings)}
			/>

			{!folded.dealsFillings && (
				<BackToAuto
					hint="Drops these and lets the seed fill the panels again."
					onClick={() => withFillings(true, [])}
				/>
			)}
		</>
	);
};
