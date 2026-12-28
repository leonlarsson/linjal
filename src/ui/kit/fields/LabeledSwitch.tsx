import { useId } from "react";

import { Tooltip } from "../Tooltip";

import { Switch } from "./Switch";

import styles from "./Fields.module.css";

interface ILabeledSwitchProps {
	label: string;
	checked: boolean;
	onChange: (checked: boolean) => void;
	disabled?: boolean;
	/** What it does, in a tooltip on the switch and its words alike. */
	about?: string;
}

/**
 * A switch with its words beside it, for a bar, where there's no column of labels. The words
 * work it too. In a panel's row, use SwitchField.
 */
export const LabeledSwitch = ({
	label,
	checked,
	onChange,
	disabled,
	about,
}: ILabeledSwitchProps) => {
	const id = useId();
	const control = (
		<span className={styles.labeledSwitch} data-disabled={disabled || undefined}>
			<Switch
				id={id}
				label={label}
				checked={checked}
				disabled={disabled}
				description={about}
				onChange={onChange}
			/>

			<label htmlFor={id}>{label}</label>
		</span>
	);

	return about ? (
		<Tooltip label={label} about={about}>
			{control}
		</Tooltip>
	) : (
		control
	);
};
