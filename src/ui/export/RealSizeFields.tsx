import { PRINT_UNITS } from "#/doc/print/paper";
import {
	type IRealSize,
	inchesOf,
	lengthOf,
	MOST_DOTS_PER_INCH,
	mostDotsPerInchOf,
	USUAL_DOTS_PER_INCH,
} from "#/render/exports/realSize";

import { NumberField, OwnedFields, SegmentedField } from "../kit";

interface IRealSizeFieldsProps {
	size: IRealSize;
	/** The drawing, which says how high it is for its width. */
	drawing: { width: number; height: number };
	/** A PNG is made of pixels, so it has a resolution too. */
	hasPixels: boolean;
	onChange: (size: IRealSize) => void;
}

const CUSTOM = "custom";

/** How large a PNG or an SVG is in a real unit, from the unit down. */
export const RealSizeFields = ({ size, drawing, hasPixels, onChange }: IRealSizeFieldsProps) => {
	const { unit, inches, dotsPerInch } = size;
	const { step, label: suffix } = PRINT_UNITS.find(({ id }) => id === unit) ?? PRINT_UNITS[0];
	const isReal = unit !== "px";
	const most = mostDotsPerInchOf(drawing, inches);
	const isUsual = USUAL_DOTS_PER_INCH.includes(dotsPerInch);

	return (
		<OwnedFields
			name="Unit"
			owner={
				<SegmentedField
					label="Unit"
					value={unit}
					options={["px" as const, "mm" as const, "cm" as const, "in" as const].map((id) => ({
						value: id,
						label: id,
					}))}
					onChange={(next) => onChange({ ...size, unit: next })}
					hint={
						hasPixels
							? "In mm, cm or in, it's made for a real size, and opens at that size in a program that prints."
							: "In mm, cm or in, it opens at that size in a program that cuts, engraves or prints."
					}
				/>
			}
		>
			{(isReal || !hasPixels) && (
				<NumberField
					label="Width"
					value={isReal ? lengthOf(size) : drawing.width}
					min={0.1}
					max={10_000}
					step={step}
					suffix={suffix}
					disabled={!isReal}
					onChange={(next) => onChange({ ...size, inches: inchesOf(next, unit) })}
					hint={isReal ? "The height follows." : "In px it's as wide as the artboard."}
				/>
			)}

			{isReal && hasPixels && (
				<OwnedFields
					name="Resolution"
					owner={
						<SegmentedField
							label="Resolution"
							value={isUsual ? String(dotsPerInch) : CUSTOM}
							options={[
								...USUAL_DOTS_PER_INCH.map((dots) => ({
									value: String(dots),
									label: String(dots),
									disabled: dots > most,
									disabledReason: `More pixels than a browser can draw. This wide, it takes up to ${most} dpi.`,
								})),
								{ value: CUSTOM, label: "Custom" },
							]}
							keepsLabelsWhole
							onChange={(next) =>
								onChange({
									...size,
									// Any other than those three, so it's its own from here on.
									dotsPerInch:
										next === CUSTOM ? Math.min(isUsual ? 200 : dotsPerInch, most) : Number(next),
								})
							}
							hint="Pixels to an inch (dpi). Print shops ask for 300, or 150 for a large poster."
						/>
					}
				>
					{!isUsual && (
						<NumberField
							label="Pixels"
							value={dotsPerInch}
							min={1}
							max={Math.max(Math.min(most, MOST_DOTS_PER_INCH), 1)}
							step={1}
							suffix="dpi"
							onChange={(next) => onChange({ ...size, dotsPerInch: Math.round(next) })}
							hint={`This wide, a browser can draw up to ${most} dpi.`}
						/>
					)}
				</OwnedFields>
			)}
		</OwnedFields>
	);
};
