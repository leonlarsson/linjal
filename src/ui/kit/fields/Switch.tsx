import { Switch as BaseSwitch } from "@base-ui/react/switch";

import { useDescription } from "./description";

import styles from "./Fields.module.css";

interface ISwitchProps {
	checked: boolean;
	onChange: (checked: boolean) => void;
	/** The accessible name: what it turns on, e.g. "Glow". */
	label: string;
	disabled?: boolean;
	/** For a `<label htmlFor>` that names it instead (SwitchField); `label` is then not read out. */
	id?: string;
	/** More about it, read out after its name: in a field, that field's hint unless given. */
	description?: string;
}

/** A bare small switch, e.g. a feature's on/off in its section's header. In a row, use SwitchField. */
export const Switch = ({ checked, onChange, label, disabled, id, description }: ISwitchProps) => {
	const hint = useDescription();

	return (
		<BaseSwitch.Root
			id={id}
			className={styles.switch}
			aria-label={id ? undefined : label}
			aria-description={description ?? hint}
			checked={checked}
			disabled={disabled}
			onCheckedChange={(next) => onChange(next)}
		>
			<BaseSwitch.Thumb className={styles.switchThumb} />
		</BaseSwitch.Root>
	);
};
