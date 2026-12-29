import { drawsOwnLines } from "#/doc/patterns/lines";
import { whyNoLineWidth } from "#/doc/patterns/settings/whyGreyed";

import { useSettingsPanel } from "../settingsPanel";

import {
	CountField,
	HeightField,
	LayoutOwnFields,
	MarkShapeField,
	SimpleOwnFields,
	SizeField,
	StrayField,
	StyleField,
} from "./LayoutFields";
import { LineWidthField } from "./LinesSection";

/** The few fields that shape the kind in hand the most, on their own. */
export const BasicFields = () => {
	const { settings, leftOut } = useSettingsPanel();

	return (
		<>
			<StyleField />

			<MarkShapeField />

			<LayoutOwnFields />

			<SizeField />

			<CountField />

			<SimpleOwnFields />

			{!leftOut("height") && <HeightField />}

			{!leftOut("stray") && <StrayField />}

			{drawsOwnLines(settings) && !whyNoLineWidth(settings) && <LineWidthField />}
		</>
	);
};
