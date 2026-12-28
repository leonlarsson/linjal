import { MOST_PICTURE_SIDE } from "#/editor/patterns/patternLink";
import { SelectField, VectorField } from "#/ui/kit";

import { SIZE_OPTIONS } from "./sizes";
import { LEAST_PICTURE_SIDE, type TImageSize } from "./useImageSize";

interface IImageSizeFieldProps {
	label: string;
	size: TImageSize;
}

/** The picture's size by what it's for. */
export const SizePresetField = ({ label, size }: IImageSizeFieldProps) => (
	<SelectField
		label={label}
		hint="How large the picture is, by what it's for: with Repeats on, how large its tile is. Custom takes any width and height."
		value={size.id}
		options={SIZE_OPTIONS}
		onChange={size.pick}
	/>
);

/** The picture's width and height as numbers. */
export const SizeSidesField = ({ label, size }: IImageSizeFieldProps) => (
	<VectorField
		label={label}
		hint="The picture's width and height, in pixels."
		labels={["W", "H"]}
		value={[size.width, size.height]}
		min={LEAST_PICTURE_SIDE}
		max={MOST_PICTURE_SIDE}
		suffix="px"
		link={{
			isLinked: size.keepsProportion,
			onChange: size.setKeepsProportion,
			label: size.keepsProportion ? "Unlink width and height" : "Link width and height",
			about: "Linked, changing one changes the other by as much, so the shape stays the same.",
		}}
		onChange={([width, height]) => size.type(width, height)}
	/>
);
