import { NumberField as BaseNumberField } from "@base-ui/react/number-field";
import { type ReactNode, useId } from "react";

import { IconButton } from "../Button";

import { Field } from "./Field";
import { NUMBER_FORMAT, NUMBER_LOCALE, NumberBox, ScrubCursor } from "./NumberBox";

import styles from "./Fields.module.css";

interface IAxisProps {
	/** The accessible name: the field's label and the axis, e.g. "Position X". */
	name: string;
	/** The letter inside the box. */
	letter: string;
	value: number;
	onChange: (value: number) => void;
	step: number;
	min?: number;
	max?: number;
	suffix?: string;
	disabled?: boolean;
	id?: string;
	/** Enter leaves the box, so it shows what its owner made of the number typed. */
	settles?: boolean;
}

/** One number of the pair: its letter scrubs, the box takes typed values. */
const Axis = ({
	name,
	letter,
	value,
	onChange,
	step,
	min,
	max,
	suffix,
	disabled,
	id,
	settles,
}: IAxisProps) => {
	return (
		<BaseNumberField.Root
			id={id}
			className={styles.axis}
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
			<NumberBox
				ariaLabel={name}
				suffix={suffix}
				drag={{ value, onChange, step, min, max }}
				settles={settles}
				prefix={
					<BaseNumberField.ScrubArea
						className={styles.axisLetter}
						data-word={letter.length > 1 || undefined}
					>
						<span aria-hidden="true">{letter}</span>

						<ScrubCursor />
					</BaseNumberField.ScrubArea>
				}
			/>
		</BaseNumberField.Root>
	);
};

interface IVectorFieldProps {
	label: string;
	value: [number, number];
	/** `changed` says which of the two the user changed, for a caller that works out the other itself. */
	onChange: (value: [number, number], changed: 0 | 1) => void;
	/** The letter inside each box. */
	labels?: [string, string];
	step?: number;
	min?: number;
	max?: number;
	/** A unit shown inside both boxes. */
	suffix?: string;
	action?: ReactNode;
	disabled?: boolean;
	hint?: ReactNode;
	/**
	 * A chain between the boxes. Linked, a change to one number changes the other by as much,
	 * so the two keep the proportion they had.
	 */
	link?: {
		isLinked: boolean;
		onChange: (isLinked: boolean) => void;
		label: string;
		about?: string;
	};
}

/** The other number, kept in proportion to one that went from `before` to `after`. */
const inProportion = (other: number, before: number, after: number) =>
	Math.abs(before) < 1e-9 ? after : Math.round(((other * after) / before) * 1000) / 1000;

/** Two numbers on one row (a position, a size); drag a box's letter to scrub its number. */
export const VectorField = ({
	label,
	value,
	onChange,
	labels = ["X", "Y"],
	step = 1,
	min,
	max,
	suffix,
	action,
	disabled,
	hint,
	link,
}: IVectorFieldProps) => {
	const id = useId();
	const isLinked = link?.isLinked === true;

	return (
		<Field label={label} htmlFor={id} action={action} hint={hint} disabled={disabled}>
			<div className={styles.vector}>
				<Axis
					id={id}
					name={`${label} ${labels[0]}`}
					letter={labels[0]}
					value={value[0]}
					onChange={(next) =>
						onChange([next, isLinked ? inProportion(value[1], value[0], next) : value[1]], 0)
					}
					step={step}
					min={min}
					max={max}
					suffix={suffix}
					disabled={disabled}
				/>

				{link ? (
					<span className={styles.vectorLink}>
						<IconButton
							size="sm"
							isBare
							icon={isLinked ? "link" : "unlink"}
							label={link.label}
							about={link.about}
							isActive={isLinked}
							disabled={disabled}
							onClick={() => link.onChange(!isLinked)}
						/>
					</span>
				) : null}

				<Axis
					name={`${label} ${labels[1]}`}
					letter={labels[1]}
					value={value[1]}
					onChange={(next) =>
						onChange([isLinked ? inProportion(value[0], value[1], next) : value[0], next], 1)
					}
					step={step}
					min={min}
					max={max}
					suffix={suffix}
					disabled={disabled}
				/>
			</div>
		</Field>
	);
};

interface INumbersFieldProps {
	label: string;
	/** The numbers in the row, each named by a word in its box. */
	numbers: (Omit<IAxisProps, "letter" | "id" | "disabled"> & { word: string })[];
	disabled?: boolean;
	hint?: ReactNode;
}

/**
 * Numbers on one row that aren't two of the same: the ends of a stretch, or one length told two
 * ways. Each goes by its own rules, and is found by its own name.
 */
export const NumbersField = ({ label, numbers, disabled, hint }: INumbersFieldProps) => {
	const id = useId();

	return (
		<Field label={label} htmlFor={id} hint={hint} disabled={disabled}>
			<div className={styles.vector}>
				{numbers.map(({ word, ...number }, index) => (
					<Axis
						key={word}
						{...number}
						id={index === 0 ? id : undefined}
						letter={word}
						disabled={disabled}
					/>
				))}
			</div>
		</Field>
	);
};
