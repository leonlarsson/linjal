import { type ReactNode, useId } from "react";

import { Field } from "./Field";
import { Switch } from "./Switch";

interface ISwitchFieldProps {
	label: string;
	checked: boolean;
	onChange: (checked: boolean) => void;
	disabled?: boolean;
	hint?: ReactNode;
	action?: ReactNode;
}

/** An on/off switch as a row: the label on the left like every field's, the switch where controls start. */
export const SwitchField = ({
	label,
	checked,
	onChange,
	disabled,
	hint,
	action,
}: ISwitchFieldProps) => {
	const id = useId();

	return (
		<Field label={label} htmlFor={id} action={action} hint={hint} disabled={disabled} hugsControl>
			<Switch id={id} label={label} checked={checked} onChange={onChange} disabled={disabled} />
		</Field>
	);
};
