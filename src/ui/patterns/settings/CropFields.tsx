import type { ReactNode } from "react";

import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import {
	CROP_NAMES,
	cropWith,
	isWhole,
	MOST_CROP_ZOOM,
	type TCrop,
	WHOLE_PATTERN,
	whyNoCrop,
	zoomOfCrop,
} from "#/doc/patterns/shared/crop";
import { boxInsideMargin } from "#/doc/patterns/sizes";
import type { ISize } from "#/lib/size";
import { Button, SliderField } from "#/ui/kit";

interface ICropFieldsProps {
	settings: TPatternSettings;
	/** The whole picture's size, which the margin comes off. */
	pictureSize: ISize;
	keyOf: (path: string, name: string) => ReactNode;
	onChange: (patch: Pick<TPatternSettings, "crop">) => void;
}

/** How the whole pattern is moved, zoomed and turned in its picture, as numbers. */
export const CropFields = ({ settings, pictureSize, keyOf, onChange }: ICropFieldsProps) => {
	const { crop } = settings;
	const off = whyNoCrop(settings);
	const { box } = boxInsideMargin(
		{ minX: 0, minY: 0, maxX: pictureSize.width, maxY: pictureSize.height },
		settings.margin,
	);
	const size = { width: box.maxX - box.minX, height: box.maxY - box.minY };
	const nothingOutside = isWhole(crop)
		? "The whole pattern shows, so there's nothing to move to. Zoom in or turn it first."
		: null;
	const change = (next: TCrop) => onChange({ crop: next });
	const placeField = (axis: "x" | "y", hint: string) => (
		<SliderField
			label={CROP_NAMES[axis]}
			action={keyOf(`crop.${axis}`, `crop ${CROP_NAMES[axis].toLowerCase()}`)}
			hint={off ?? nothingOutside ?? hint}
			value={Math.round(crop[axis] * 1000) / 10}
			min={0}
			max={100}
			step={1}
			suffix="%"
			disabled={!!(off ?? nothingOutside)}
			onChange={(value) => change({ ...crop, [axis]: value / 100 })}
		/>
	);

	return (
		<>
			<SliderField
				label={CROP_NAMES.zoom}
				action={keyOf("crop.zoom", "crop zoom")}
				hint={
					off ??
					"How near the whole pattern is shown, its lines with it. It stays the same pattern: Size makes another of it. Turned, it's as near as its corners need."
				}
				value={Math.round(zoomOfCrop(crop, size) * 100)}
				min={100}
				max={MOST_CROP_ZOOM * 100}
				step={1}
				suffix="%"
				disabled={!!off}
				onChange={(value) => change(cropWith(crop, size, { zoom: value / 100 }))}
			/>

			<SliderField
				label={CROP_NAMES.rotation}
				action={keyOf("crop.rotation", "crop rotation")}
				hint={
					off ??
					"Turns the whole pattern in its picture, as it is. Angle, where a pattern has one, lays it out anew."
				}
				value={crop.rotation}
				min={-180}
				max={180}
				step={1}
				suffix="°"
				disabled={!!off}
				onChange={(rotation) => change(cropWith(crop, size, { rotation }))}
			/>

			{placeField("x", "Which part of the pattern shows: its left side at 0%, its right at 100%.")}

			{placeField("y", "Which part of the pattern shows: its top at 0%, its bottom at 100%.")}

			<Button
				size="sm"
				icon="reset"
				disabled={JSON.stringify(crop) === JSON.stringify(WHOLE_PATTERN)}
				onClick={() => change(WHOLE_PATTERN)}
			>
				Reset crop
			</Button>
		</>
	);
};
