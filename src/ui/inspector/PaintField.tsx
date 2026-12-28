import type { ReactNode } from "react";

import { hasStops, isGradient, mainColorOf } from "#/doc/look/paint";
import { type TGradientStop, type TPaint, type TPaintKind } from "#/doc/schema/paint";
import { withAlpha } from "#/lib/color";

import {
	ColorField,
	NumberField,
	OwnedFields,
	SegmentedField,
	SelectField,
	SliderField,
	SwitchField,
	VectorField,
} from "../kit";

import { GradientStops } from "./GradientStops";

type TChoice = TPaintKind | "none";

const CHOICES: { value: TChoice; label: string }[] = [
	{ value: "none", label: "None" },
	{ value: "solid", label: "Solid color" },
	{ value: "linear", label: "Linear gradient" },
	{ value: "radial", label: "Radial gradient" },
	{ value: "conic", label: "Conic gradient" },
	{ value: "edge", label: "Edge gradient" },
	{ value: "dots", label: "Halftone dots" },
	{ value: "hatch", label: "Hatch" },
	{ value: "grain", label: "Grain" },
];

/** A paint of another kind that keeps the look as close as it can: the same main colour. */
const paintOfKind = (kind: TPaintKind, from: TPaint | null, fallback: string): TPaint => {
	const color = from ? mainColorOf(from) : fallback;
	const stops: TGradientStop[] = hasStops(from)
		? from.stops
		: [
				{ offset: 0, color },
				{ offset: 1, color: withAlpha(color, 0) },
			];
	const span = from && "span" in from ? from.span : "surface";
	// One gradient changed for another stays flat on each surface if it was.
	const perSurface = isGradient(from) ? from.perSurface : undefined;

	switch (kind) {
		case "solid":
			return { kind, color };
		case "linear":
			return { kind, stops, gradientAngle: 90, span, perSurface };
		case "radial":
			return { kind, stops, gradientCenter: [0.5, 0.5], gradientRadius: 0.6, span, perSurface };
		case "conic":
			return {
				kind,
				stops,
				gradientCenter: [0.5, 0.5],
				gradientAngle: 0,
				gradientTurns: 0,
				gradientRadius: 0.6,
				span,
				perSurface,
			};
		case "edge":
			return { kind, stops, edgeReach: 40, runsFromHoles: true };
		case "dots":
			return {
				kind,
				color,
				backgroundColor: null,
				dotSpacing: 8,
				dotSizeShare: 0.7,
				dotSizeShareAtEnd: 0.1,
				fadeAngle: 90,
				gridAngle: 45,
				span,
			};
		case "hatch":
			return {
				kind,
				color,
				backgroundColor: null,
				lineSpacing: 6,
				lineWidth: 1,
				hatchAngle: 45,
				isCrossed: false,
				span,
			};
		case "grain":
			return {
				kind,
				color,
				backgroundColor: null,
				grainSize: 1.5,
				grainStrength: 0.5,
				grainSeed: 1,
			};
	}
};

interface IPaintFieldProps {
	label: string;
	value: TPaint | null;
	onChange: (paint: TPaint | null) => void;
	/** Strokes take colours and gradients only, and always have a paint. */
	isForStroke?: boolean;
	/** The colour a fill starts with when switched on from None. */
	fallbackColor?: string;
	swatches?: string[];
	/**
	 * The paint's keyframe button. A paint is keyframed whole, and two of a kind blend, so the
	 * same button is shown beside the kind and beside every setting that blends: it's seen where
	 * the setting is changed that it can move.
	 */
	action?: ReactNode;
	/** What it paints is switched off: the kind and the colour are shown greyed. */
	disabled?: boolean;
	/**
	 * It paints one surface (a pattern's margin): Fit to and Flat per surface would change
	 * nothing there, so they're left out.
	 */
	isOneSurface?: boolean;
	/** Its section is about this paint and nothing else, so its settings aren't set in under it. */
	isSectionsOwn?: boolean;
}

/** Picks what something is painted with: a colour, a gradient, a pattern, or nothing. */
export const PaintField = ({
	label,
	value,
	onChange,
	isForStroke = false,
	fallbackColor = "#2ff0b4",
	swatches,
	action,
	disabled,
	isOneSurface = false,
	isSectionsOwn = false,
}: IPaintFieldProps) => {
	const choices = isForStroke
		? CHOICES.filter((choice) => ["solid", "linear", "radial", "conic"].includes(choice.value))
		: CHOICES;
	const spanField = value && "span" in value && !isForStroke && !isOneSurface && (
		<SegmentedField
			label="Fit to"
			hint="What the paint is laid across: each surface by itself, or the whole shape."
			value={value.span}
			options={[
				{ value: "surface", label: "Surface" },
				{ value: "shape", label: "Shape" },
			]}
			onChange={(span) => onChange({ ...value, span })}
		/>
	);
	const kindField = (
		<SelectField
			label={label}
			value={(value?.kind ?? "none") as TChoice}
			options={choices}
			disabled={disabled}
			action={action}
			onChange={(kind) =>
				onChange(kind === "none" ? null : paintOfKind(kind, value, fallbackColor))
			}
		/>
	);
	const fields = (
		<>
			{value?.kind === "solid" && (
				<ColorField
					label="Color"
					action={action}
					value={value.color}
					swatches={swatches}
					disabled={disabled}
					onChange={(color) => onChange({ ...value, color })}
				/>
			)}

			{hasStops(value) && (
				<GradientStops
					stops={value.stops}
					swatches={swatches}
					onChange={(stops) => onChange({ ...value, stops })}
				/>
			)}

			{value?.kind === "linear" && (
				<>
					<SliderField
						label="Angle"
						action={action}
						value={value.gradientAngle}
						min={-180}
						max={180}
						step={1}
						suffix="°"
						// An angle typed here lays it across the whole box again, whatever line was dragged on the canvas.
						onChange={(gradientAngle) => onChange({ ...value, gradientAngle, gradientLine: null })}
					/>
				</>
			)}

			{value?.kind === "edge" && (
				<>
					<SliderField
						label="Reach"
						hint="How far in from the outline the colors run: the first color along every side, the last this far in and across the rest."
						action={action}
						value={value.edgeReach}
						min={1}
						max={400}
						step={1}
						suffix="px"
						onChange={(edgeReach) => onChange({ ...value, edgeReach })}
					/>

					<SwitchField
						label="From holes"
						hint="The colors also run in from the edges of a hole, not only from the outer edge."
						checked={value.runsFromHoles}
						onChange={(runsFromHoles) => onChange({ ...value, runsFromHoles })}
					/>
				</>
			)}

			{value?.kind === "conic" && (
				<>
					<VectorField
						label="Center"
						action={action}
						value={[
							Math.round(value.gradientCenter[0] * 100),
							Math.round(value.gradientCenter[1] * 100),
						]}
						step={1}
						suffix="%"
						onChange={([x, y]) => onChange({ ...value, gradientCenter: [x / 100, y / 100] })}
					/>

					<SliderField
						label="Angle"
						hint="Where the first color lies: 0° points right, 90° down."
						action={action}
						value={value.gradientAngle}
						min={-180}
						max={180}
						step={1}
						suffix="°"
						onChange={(gradientAngle) => onChange({ ...value, gradientAngle })}
					/>

					{!isForStroke && (
						<SliderField
							label="Spiral"
							hint="How many times the colors go round on their way out to the radius. 0 is a plain turn round the middle."
							action={action}
							value={value.gradientTurns}
							min={-8}
							max={8}
							step={0.25}
							onChange={(gradientTurns) => onChange({ ...value, gradientTurns })}
						/>
					)}

					<SliderField
						label="Radius"
						hint="How far out the spiral's turns are counted to."
						action={action}
						value={Math.round(value.gradientRadius * 100)}
						min={1}
						max={200}
						step={1}
						suffix="%"
						disabled={value.gradientTurns === 0}
						onChange={(reach) => onChange({ ...value, gradientRadius: reach / 100 })}
					/>
				</>
			)}

			{value?.kind === "radial" && (
				<>
					<VectorField
						label="Center"
						action={action}
						value={[
							Math.round(value.gradientCenter[0] * 100),
							Math.round(value.gradientCenter[1] * 100),
						]}
						step={1}
						suffix="%"
						onChange={([x, y]) => onChange({ ...value, gradientCenter: [x / 100, y / 100] })}
					/>

					<SliderField
						label="Radius"
						action={action}
						value={Math.round(value.gradientRadius * 100)}
						min={1}
						max={200}
						step={1}
						suffix="%"
						onChange={(reach) => onChange({ ...value, gradientRadius: reach / 100 })}
					/>
				</>
			)}

			{(value?.kind === "dots" || value?.kind === "hatch" || value?.kind === "grain") && (
				<>
					<ColorField
						label={
							value.kind === "dots"
								? "Dot color"
								: value.kind === "hatch"
									? "Line color"
									: "Grain color"
						}
						value={value.color}
						swatches={swatches}
						action={action}
						onChange={(color) => onChange({ ...value, color })}
					/>

					<OwnedFields
						name="Background"
						keywords="color"
						namePrefix="Background"
						owner={
							<SwitchField
								label="Background"
								checked={value.backgroundColor !== null}
								onChange={(on) => onChange({ ...value, backgroundColor: on ? "#07080b" : null })}
							/>
						}
					>
						{value.backgroundColor !== null && (
							<ColorField
								label="Color"
								action={action}
								value={value.backgroundColor}
								swatches={swatches}
								onChange={(backgroundColor) => onChange({ ...value, backgroundColor })}
							/>
						)}
					</OwnedFields>
				</>
			)}

			{value?.kind === "dots" && (
				<>
					<SliderField
						label="Dot spacing"
						action={action}
						value={value.dotSpacing}
						min={2}
						max={60}
						step={0.5}
						onChange={(dotSpacing) => onChange({ ...value, dotSpacing })}
					/>

					<SliderField
						label="Largest"
						hint="How large the largest dots are, as a share of the spacing."
						action={action}
						value={Math.round(value.dotSizeShare * 100)}
						min={2}
						max={150}
						step={1}
						suffix="%"
						onChange={(share) => onChange({ ...value, dotSizeShare: share / 100 })}
					/>

					<SliderField
						label="Smallest"
						hint="How large the smallest dots are, as a share of the spacing."
						action={action}
						value={Math.round(value.dotSizeShareAtEnd * 100)}
						min={0}
						max={150}
						step={1}
						suffix="%"
						onChange={(share) => onChange({ ...value, dotSizeShareAtEnd: share / 100 })}
					/>

					<SliderField
						label="Direction"
						hint="Which way the dots shrink, from the largest to the smallest."
						action={action}
						value={value.fadeAngle}
						min={-180}
						max={180}
						step={1}
						suffix="°"
						onChange={(fadeAngle) => onChange({ ...value, fadeAngle })}
					/>

					<SliderField
						label="Grid angle"
						action={action}
						value={value.gridAngle}
						min={0}
						max={90}
						step={1}
						suffix="°"
						onChange={(gridAngle) => onChange({ ...value, gridAngle })}
					/>
				</>
			)}

			{value?.kind === "hatch" && (
				<>
					<SliderField
						label="Line spacing"
						action={action}
						value={value.lineSpacing}
						min={1}
						max={60}
						step={0.5}
						onChange={(lineSpacing) => onChange({ ...value, lineSpacing })}
					/>

					<SliderField
						label="Line width"
						action={action}
						value={value.lineWidth}
						min={0.25}
						max={20}
						step={0.25}
						onChange={(lineWidth) => onChange({ ...value, lineWidth })}
					/>

					<SliderField
						label="Line angle"
						action={action}
						value={value.hatchAngle}
						min={-90}
						max={90}
						step={1}
						suffix="°"
						onChange={(hatchAngle) => onChange({ ...value, hatchAngle })}
					/>

					<SwitchField
						label="Crossed"
						checked={value.isCrossed}
						onChange={(isCrossed) => onChange({ ...value, isCrossed })}
					/>
				</>
			)}

			{value?.kind === "grain" && (
				<>
					<SliderField
						label="Grain size"
						action={action}
						value={value.grainSize}
						min={0.25}
						max={16}
						step={0.25}
						onChange={(grainSize) => onChange({ ...value, grainSize })}
					/>

					<SliderField
						label="Strength"
						action={action}
						hint="How strong the strongest specks are. Most are fainter."
						value={Math.round(value.grainStrength * 100)}
						min={0}
						max={100}
						step={1}
						suffix="%"
						onChange={(strength) => onChange({ ...value, grainStrength: strength / 100 })}
					/>

					<NumberField
						label="Seed"
						hint="Each number gives a different grain, the same every time."
						value={value.grainSeed}
						min={0}
						max={9999}
						step={1}
						onChange={(grainSeed) =>
							onChange({ ...value, grainSeed: Math.round(Math.min(Math.max(grainSeed, 0), 9999)) })
						}
					/>
				</>
			)}

			{spanField}

			{isGradient(value) && !isForStroke && !isOneSurface && (
				<SwitchField
					label="Flat per surface"
					hint="Each surface takes the one color the gradient has at its middle, in place of the gradient running through it. The gradient is then laid across the whole shape."
					checked={!!value.perSurface}
					onChange={(isOn) => onChange({ ...value, perSurface: isOn ? { variation: 0 } : null })}
				/>
			)}

			{isGradient(value) && !isForStroke && !isOneSurface && (
				<SliderField
					label="Variation"
					hint="How far each surface strays along the gradient from where it lies."
					value={Math.round((value.perSurface?.variation ?? 0) * 100)}
					min={0}
					max={100}
					step={1}
					suffix="%"
					disabled={!value.perSurface}
					onChange={(amount) => onChange({ ...value, perSurface: { variation: amount / 100 } })}
				/>
			)}
		</>
	);

	return isSectionsOwn ? (
		<>
			{kindField}

			{fields}
		</>
	) : (
		<OwnedFields name={label} keywords="color gradient" owner={kindField}>
			{fields}
		</OwnedFields>
	);
};
