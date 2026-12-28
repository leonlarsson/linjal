import { Select } from "@base-ui/react/select";
import { type ReactNode, useId, useRef } from "react";

import { Icon } from "../Icon";

import { useDescription } from "./description";
import { Field } from "./Field";

import styles from "./Fields.module.css";

interface ISelectFieldProps<TValue extends string> {
	label: string;
	value: TValue;
	/** A disabled option is shown greyed out and can't be picked. */
	options: { value: TValue; label: string; disabled?: boolean }[];
	onChange: (value: TValue) => void;
	action?: ReactNode;
	disabled?: boolean;
	hint?: ReactNode;
}

interface ISelectBoxProps<TValue extends string> {
	/** The id its label points at. */
	id: string;
	value: TValue;
	options: { value: TValue; label: string; disabled?: boolean }[];
	onChange: (value: TValue) => void;
	disabled?: boolean;
}

/** The dropdown by itself, for a row that words its own label. */
export const SelectBox = <TValue extends string>({
	id,
	value,
	options,
	onChange,
	disabled,
}: ISelectBoxProps<TValue>) => {
	const description = useDescription();
	const trigger = useRef<HTMLButtonElement>(null);
	const letsGo = useRef(false);

	return (
		<Select.Root
			items={options}
			value={value}
			disabled={disabled}
			onValueChange={(next) => {
				if (next !== null) {
					onChange(next as TValue);
				}
			}}
			onOpenChange={(_, { event }) => {
				letsGo.current =
					event instanceof MouseEvent &&
					event.detail > 0 &&
					!trigger.current?.closest("[role=dialog]");
			}}
			// A closed select takes letters as a search of its options, so after a click the tools'
			// keys would do nothing. Picked by key, or in a dialog, the keyboard stays where it was.
			onOpenChangeComplete={(isOpen) => {
				if (!isOpen && letsGo.current) {
					trigger.current?.blur();
				}
			}}
		>
			<Select.Trigger
				ref={trigger}
				id={id}
				className={styles.selectTrigger}
				aria-description={description}
			>
				<Select.Value className={styles.selectValue} />

				<Select.Icon className={styles.selectIcon}>
					<Icon name="chevronDown" size={12} />
				</Select.Icon>
			</Select.Trigger>

			<Select.Portal>
				<Select.Positioner
					className={styles.selectPositioner}
					sideOffset={3}
					alignItemWithTrigger={false}
				>
					<Select.Popup className={styles.selectPopup} finalFocus={() => !letsGo.current}>
						<Select.List>
							{options.map((option) => (
								<Select.Item
									key={option.value}
									value={option.value}
									disabled={option.disabled}
									className={styles.selectItem}
								>
									<span className={styles.selectCheck}>
										<Select.ItemIndicator>
											<Icon name="check" size={12} />
										</Select.ItemIndicator>
									</span>

									<Select.ItemText>{option.label}</Select.ItemText>
								</Select.Item>
							))}
						</Select.List>
					</Select.Popup>
				</Select.Positioner>
			</Select.Portal>
		</Select.Root>
	);
};

/** A dropdown of options, styled like the menus. */
export const SelectField = <TValue extends string>({
	label,
	value,
	options,
	onChange,
	action,
	disabled,
	hint,
}: ISelectFieldProps<TValue>) => {
	const id = useId();

	return (
		<Field label={label} htmlFor={id} action={action} hint={hint} disabled={disabled}>
			<SelectBox id={id} value={value} options={options} onChange={onChange} disabled={disabled} />
		</Field>
	);
};
