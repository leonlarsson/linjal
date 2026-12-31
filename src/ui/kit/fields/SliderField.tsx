import { NumberField as BaseNumberField } from "@base-ui/react/number-field";
import { Slider } from "@base-ui/react/slider";
import { type ComponentProps, type CSSProperties, type ReactNode, useId } from "react";

import { clamp } from "#/lib/math";

import { useFieldFilter, useFieldName } from "../PanelFilter";

import { useDescription } from "./description";
import { FieldLabel } from "./FieldLabel";
import { FieldLayout } from "./FieldLayout";
import { NUMBER_FORMAT, NUMBER_LOCALE, NumberBox, ScrubCursor } from "./NumberBox";

import styles from "./Fields.module.css";

const valueTextWith = (suffix: string | undefined) =>
	suffix
		? (_: string, value: number) => `${value}${suffix === "%" ? "" : " "}${suffix}`
		: undefined;

const Thumb = (props: ComponentProps<typeof Slider.Thumb>) => {
	const id = useId();
	const description = useDescription();

	return (
		<>
			<Slider.Thumb
				{...props}
				className={styles.sliderThumb}
				aria-describedby={description ? id : undefined}
			/>

			{/* It takes no description but by id. */}
			{description && <span id={id} role="note" aria-label={description} hidden />}
		</>
	);
};

/** Which of the stops a value is nearest to. */
const nearestStop = (stops: readonly number[], value: number) =>
	stops.reduce(
		(best, stop, index) => (Math.abs(stop - value) < Math.abs(stops[best] - value) ? index : best),
		0,
	);

interface ISliderFieldProps {
	label: string;
	value: number;
	onChange: (value: number) => void;
	min: number;
	max: number;
	/** Where the slider ends when that's before `max`, which can still be typed or scrubbed to. */
	sliderMax?: number;
	step: number;
	/** The only values it takes, from the least to the most, each as far along the track as the next. */
	stops?: readonly number[];
	/** A unit shown inside the number box: "px", "°", "%". */
	suffix?: string;
	action?: ReactNode;
	disabled?: boolean;
	hint?: ReactNode;
	/** What fills the track, for one that shows its values as pictures; not while it's greyed. */
	track?: ReactNode;
}

/** A slider with a small number box: drag the slider or the label, or type an exact value. */
export const SliderField = ({
	label,
	value,
	onChange,
	min,
	max,
	sliderMax = max,
	step,
	stops,
	suffix,
	action,
	disabled,
	hint,
	track,
}: ISliderFieldProps) => {
	const id = useId();
	const filter = useFieldFilter(label);
	const name = useFieldName(label);
	// Over stops, the track and the drags go by their places in the list.
	const places = stops && {
		value: nearestStop(stops, value),
		onChange: (place: number) => onChange(stops[place]),
		min: 0,
		max: stops.length - 1,
		step: 1,
	};
	const valueText = valueTextWith(suffix);

	return (
		<BaseNumberField.Root
			id={id}
			className={styles.field}
			data-slider-field=""
			{...filter}
			value={value}
			min={min}
			max={max}
			step={step}
			format={NUMBER_FORMAT}
			locale={NUMBER_LOCALE}
			disabled={disabled}
			onValueChange={(next, { reason }) => {
				if (next === null) {
					return;
				}

				if (!places || !stops) {
					onChange(next);

					return;
				}

				// A step goes to the stop beside it, and a number typed to the one nearest.
				places.onChange(
					reason.startsWith("input")
						? nearestStop(stops, next)
						: clamp(places.value + Math.sign(next - value), places.min, places.max),
				);
			}}
		>
			<FieldLayout
				action={action}
				hint={hint}
				disabled={disabled}
				labelCell={
					<BaseNumberField.ScrubArea className={styles.labelCell} data-scrubs="">
						<FieldLabel label={label} htmlFor={id} />

						<ScrubCursor />
					</BaseNumberField.ScrubArea>
				}
			>
				<div
					className={styles.sliderRow}
					// The box widens by its unit, so the number keeps its room ("°", "px", "ms").
					style={{ "--suffix-chars": suffix?.length ?? 0 } as CSSProperties}
				>
					<Slider.Root
						className={styles.slider}
						disabled={disabled}
						value={places?.value ?? clamp(value, min, sliderMax)}
						min={places?.min ?? min}
						max={places?.max ?? sliderMax}
						step={places?.step ?? step}
						onValueChange={places?.onChange ?? ((next) => onChange(next))}
					>
						<Slider.Control className={styles.sliderControl}>
							<Slider.Track className={styles.sliderTrack}>
								<Slider.Indicator className={styles.sliderIndicator} />

								{!disabled && track}

								<Thumb
									aria-label={name}
									getAriaValueText={places ? () => valueText?.("", value) ?? `${value}` : valueText}
								/>
							</Slider.Track>
						</Slider.Control>
					</Slider.Root>

					<div className={styles.sliderNumber}>
						<NumberBox
							suffix={suffix}
							// Without a step of its own, a slider moves by a two-hundredth of its range.
							drag={places ?? { value, onChange, step: step ?? (max - min) / 200, min, max }}
						/>
					</div>
				</div>
			</FieldLayout>
		</BaseNumberField.Root>
	);
};

interface IBetweenFieldProps {
	from: string;
	to: string;
	/** Where it is between them, from 0 to 1. */
	value: number;
	onChange: (value: number) => void;
	disabled?: boolean;
	hint?: ReactNode;
	/** What fills the track, as a `SliderField`'s. */
	track?: ReactNode;
}

/**
 * A slider between two words, for something felt rather than measured.
 * The words are where a slider's label and its number are, so it lines up with the sliders round it.
 */
export const BetweenField = ({
	from,
	to,
	value,
	onChange,
	disabled,
	hint,
	track,
}: IBetweenFieldProps) => {
	const name = `${from} to ${to.toLowerCase()}`;
	const filter = useFieldFilter(name);
	const percent = Math.round(clamp(value, 0, 1) * 100);

	return (
		<div className={styles.field} {...filter} data-disabled={disabled || undefined}>
			<FieldLayout
				hint={hint}
				disabled={disabled}
				labelCell={
					<div className={styles.labelCell}>
						<FieldLabel label={from} />
					</div>
				}
			>
				<div className={styles.sliderRow}>
					<Slider.Root
						className={styles.slider}
						disabled={disabled}
						value={percent}
						min={0}
						max={100}
						step={1}
						onValueChange={(next) => onChange(next / 100)}
					>
						<Slider.Control className={styles.sliderControl}>
							<Slider.Track className={styles.sliderTrack}>
								{!disabled && track}

								<Thumb
									aria-label={name}
									getAriaValueText={() => `${percent}% ${to.toLowerCase()}`}
								/>
							</Slider.Track>
						</Slider.Control>
					</Slider.Root>

					<span className={styles.sliderWord}>{to}</span>
				</div>
			</FieldLayout>
		</div>
	);
};

interface IPlainSliderProps {
	/** What it sets, for screen readers: it shows no label of its own. */
	label: string;
	/** What it's at, read out in place of the bare number: "160%". */
	valueText?: string;
	value: number;
	onChange: (value: number) => void;
	min: number;
	max: number;
	step: number;
	/** How far Shift and an arrow key, or Page up and Page down, go: ten steps unless given. */
	largeStep?: number;
	marks?: number[];
	/** What fills the track, as a `SliderField`'s. */
	track?: ReactNode;
}

/** A slider alone, without a label or a number box: a scrub bar, say. */
export const PlainSlider = ({
	label,
	valueText,
	value,
	onChange,
	min,
	max,
	step,
	largeStep = step * 10,
	marks = [],
	track,
}: IPlainSliderProps) => (
	<Slider.Root
		className={styles.slider}
		value={clamp(value, min, max)}
		min={min}
		max={max}
		step={step}
		largeStep={largeStep}
		onValueChange={(next) => onChange(next)}
	>
		<Slider.Control className={styles.sliderControl}>
			<Slider.Track className={styles.sliderTrack}>
				<Slider.Indicator className={styles.sliderIndicator} />

				{track}

				{marks.map((mark) => (
					<span
						key={mark}
						className={styles.sliderMark}
						style={{ "--at": (clamp(mark, min, max) - min) / (max - min || 1) } as CSSProperties}
						aria-hidden
					/>
				))}

				<Slider.Thumb
					className={styles.sliderThumb}
					aria-label={label}
					getAriaValueText={valueText === undefined ? undefined : () => valueText}
				/>
			</Slider.Track>
		</Slider.Control>
	</Slider.Root>
);
