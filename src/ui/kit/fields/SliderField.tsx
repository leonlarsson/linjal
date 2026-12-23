import { NumberField as BaseNumberField } from "@base-ui/react/number-field";
import { Slider } from "@base-ui/react/slider";
import { type CSSProperties, type ReactNode, useId } from "react";

import { clamp } from "#/lib/math";

import { useFieldFilter, useFieldName } from "../PanelFilter";

import { FieldLabel } from "./FieldLabel";
import { FieldLayout } from "./FieldLayout";
import { NUMBER_FORMAT, NUMBER_LOCALE, NumberBox, ScrubCursor } from "./NumberBox";

import styles from "./Fields.module.css";

interface ISliderFieldProps {
	label: string;
	value: number;
	onChange: (value: number) => void;
	min: number;
	max: number;
	step: number;
	/** A unit shown inside the number box: "px", "°", "%". */
	suffix?: string;
	action?: ReactNode;
	disabled?: boolean;
	hint?: ReactNode;
}

/** A slider with a small number box: drag the slider or the label, or type an exact value. */
export const SliderField = ({
	label,
	value,
	onChange,
	min,
	max,
	step,
	suffix,
	action,
	disabled,
	hint,
}: ISliderFieldProps) => {
	const id = useId();
	const filter = useFieldFilter(label);
	const name = useFieldName(label);
	return (
		<BaseNumberField.Root
			id={id}
			className={styles.field}
			{...filter}
			value={value}
			min={min}
			max={max}
			step={step}
			format={NUMBER_FORMAT}
			locale={NUMBER_LOCALE}
			disabled={disabled}
			onValueChange={(next) => {
				if (next !== null) {
					onChange(next);
				}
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
						// The thumb stops at the track's ends instead of overhanging them by half its width.
						thumbAlignment="edge"
						disabled={disabled}
						value={clamp(value, min, max)}
						min={min}
						max={max}
						step={step}
						onValueChange={(next) => onChange(next)}
					>
						<Slider.Control className={styles.sliderControl}>
							<Slider.Track className={styles.sliderTrack}>
								<Slider.Indicator className={styles.sliderIndicator} />

								<Slider.Thumb className={styles.sliderThumb} aria-label={name} />
							</Slider.Track>
						</Slider.Control>
					</Slider.Root>

					<div className={styles.sliderNumber}>
						<NumberBox
							suffix={suffix}
							// Without a step of its own, a slider moves by a two-hundredth of its range.
							drag={{ value, onChange, step: step ?? (max - min) / 200, min, max }}
						/>
					</div>
				</div>
			</FieldLayout>
		</BaseNumberField.Root>
	);
};

interface IPlainSliderProps {
	/** What it sets, for screen readers: it shows no label of its own. */
	label: string;
	value: number;
	onChange: (value: number) => void;
	min: number;
	max: number;
	step: number;
	/** How far Shift and an arrow key, or Page up and Page down, go: ten steps unless given. */
	largeStep?: number;
	/** Values marked along the track with a small diamond (a scrub bar's keyframes). */
	marks?: number[];
}

/** A slider alone, without a label or a number box: a scrub bar, say. */
export const PlainSlider = ({
	label,
	value,
	onChange,
	min,
	max,
	step,
	largeStep = step * 10,
	marks = [],
}: IPlainSliderProps) => (
	<Slider.Root
		className={styles.slider}
		thumbAlignment="edge"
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

				{marks.map((mark) => (
					<span
						key={mark}
						className={styles.sliderMark}
						style={{ "--at": (clamp(mark, min, max) - min) / (max - min || 1) } as CSSProperties}
						aria-hidden
					/>
				))}

				<Slider.Thumb className={styles.sliderThumb} aria-label={label} />
			</Slider.Track>
		</Slider.Control>
	</Slider.Root>
);
