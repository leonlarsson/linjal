import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { type ReactNode, useId } from "react";

import { Icon, type TIconName } from "../Icon";
import { Tooltip } from "../Tooltip";

import { useDescription } from "./description";
import { Field } from "./Field";

import styles from "./Fields.module.css";

interface ISegmentOption<TValue extends string> {
	value: TValue;
	label: string;
	icon?: TIconName;
	disabled?: boolean;
	/** Why it's disabled, as a tooltip on it. */
	disabledReason?: string;
	/** What choosing it does, as a tooltip on it, where its label can't say it all. */
	about?: string;
	/**
	 * Bold, with a dot after the label, while another option is pressed: what's chosen lies
	 * under this one (the family of the kind picked, while another family is shown). Not by
	 * colour, so it reads without it. `markLabel` says what, for screen readers.
	 */
	isMarked?: boolean;
	markLabel?: string;
}

interface ISegmentedFieldProps<TValue extends string> {
	label: string;
	value: TValue;
	/** With an `icon` the option shows just the icon; its label is the tooltip and accessible name. */
	/** An option with `disabled` is shown greyed out: there, but not to be had right now. */
	options: ISegmentOption<TValue>[];
	onChange: (value: TValue) => void;
	disabled?: boolean;
	/** A long label takes room from the short ones where it would be cut; else all are as wide. */
	keepsLabelsWhole?: boolean;
	action?: ReactNode;
	hint?: ReactNode;
}

interface ISegmentedProps<TValue extends string> {
	/** The accessible name, or `labelledBy` for the id of the element that names it. */
	label?: string;
	labelledBy?: string;
	value: TValue;
	options: ISegmentOption<TValue>[];
	onChange: (value: TValue) => void;
	disabled?: boolean;
	/** A long label takes room from the short ones where it would be cut; else all are as wide. */
	keepsLabelsWhole?: boolean;
	/**
	 * `sm`: a row's own height (20px), each option as wide as its label: for a header, where it
	 * mustn't read as one of the fields under it. `bar`: the same, as tall as a bar's buttons (28px).
	 */
	size?: "sm" | "bar";
}

/** The strip of buttons alone, e.g. in a panel's header. In a row with a label, use SegmentedField. */
export const Segmented = <TValue extends string>({
	label,
	labelledBy,
	value,
	options,
	onChange,
	disabled,
	size,
	keepsLabelsWhole,
}: ISegmentedProps<TValue>) => {
	const description = useDescription();
	const labelOf = (option: ISegmentOption<TValue>) => (
		<span className={styles.segmentLabel} data-marked={option.isMarked || undefined}>
			{option.label}

			{option.isMarked && (
				<span className={styles.segmentMark} role="img" aria-label={option.markLabel ?? "Chosen"} />
			)}
		</span>
	);

	return (
		<ToggleGroup<TValue>
			className={styles.segments}
			data-size={size}
			data-whole-labels={keepsLabelsWhole || undefined}
			aria-label={label}
			aria-labelledby={labelledBy}
			aria-description={description}
			value={[value]}
			disabled={disabled}
			onValueChange={(next) => {
				// Pressing the chosen one again leaves nothing pressed: it stays chosen.
				const picked = next[0];

				if (picked !== undefined) {
					onChange(picked);
				}
			}}
		>
			{options.map((option) =>
				option.icon ? (
					<Tooltip key={option.value} label={option.label}>
						<Toggle<TValue>
							className={styles.segment}
							value={option.value}
							aria-label={option.label}
							disabled={option.disabled}
						>
							<Icon name={option.icon} size={14} />
						</Toggle>
					</Tooltip>
				) : option.disabled && option.disabledReason ? (
					// A disabled button takes no pointer, so the tooltip is on a box round it. The keyboard
					// reaches it still, to say why.
					<Tooltip key={option.value} label={option.disabledReason}>
						<span className={styles.segmentRefused}>
							<Toggle<TValue>
								className={styles.segment}
								value={option.value}
								aria-description={option.disabledReason}
								disabled
							>
								{labelOf(option)}
							</Toggle>
						</span>
					</Tooltip>
				) : option.about ? (
					<Tooltip key={option.value} label={option.label} about={option.about}>
						<Toggle<TValue>
							className={styles.segment}
							value={option.value}
							aria-description={option.about}
							disabled={option.disabled}
						>
							{labelOf(option)}
						</Toggle>
					</Tooltip>
				) : (
					<Toggle<TValue>
						key={option.value}
						className={styles.segment}
						value={option.value}
						disabled={option.disabled}
					>
						{labelOf(option)}
					</Toggle>
				),
			)}
		</ToggleGroup>
	);
};

/** A choice of a few options, all visible at once as one strip of buttons. */
export const SegmentedField = <TValue extends string>({
	label,
	value,
	options,
	onChange,
	disabled,
	action,
	hint,
	keepsLabelsWhole,
}: ISegmentedFieldProps<TValue>) => {
	const labelId = useId();

	return (
		<Field label={label} labelId={labelId} action={action} hint={hint} disabled={disabled}>
			<Segmented
				labelledBy={labelId}
				value={value}
				options={options}
				disabled={disabled}
				keepsLabelsWhole={keepsLabelsWhole}
				onChange={onChange}
			/>
		</Field>
	);
};
