import type { TFontId } from "#/doc/schema/shape";
import { fontChoices } from "#/editor/commands/text/fonts";

import { SelectField } from "../kit";

interface IFontFieldProps {
	value: TFontId;
	onChange: (fontId: TFontId) => void;
}

/** The font a text is set in, one of those that come with the app. Wherever a font is chosen. */
export const FontField = ({ value, onChange }: IFontFieldProps) => (
	<SelectField
		label="Font"
		value={value}
		options={fontChoices().map((choice) => ({ value: choice.id, label: choice.label }))}
		onChange={onChange}
	/>
);
