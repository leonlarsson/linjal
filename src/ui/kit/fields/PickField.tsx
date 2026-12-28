import { Combobox } from "@base-ui/react/combobox";
import { type ReactNode, useId, useRef } from "react";

import { releaseFocusAfterClosing } from "../focus";
import { Icon } from "../Icon";

import { useDescription } from "./description";
import { Field } from "./Field";

import styles from "./Fields.module.css";

interface IPickOption {
	value: string;
	label: string;
}

interface IPickFieldProps {
	label: string;
	/** The chosen option's value, or null when nothing is chosen yet. */
	value: string | null;
	options: IPickOption[];
	onChange: (value: string) => void;
	/** Shown on the button while nothing is chosen. */
	placeholder?: string;
	/** Called as the highlight moves down the list (null when it leaves), to show what an option is. */
	onHighlight?: (value: string | null) => void;
	action?: ReactNode;
	disabled?: boolean;
	hint?: ReactNode;
}

/** The button the list opens from, which says what its field is for. */
const PickTrigger = ({ id, children }: { id: string; children: ReactNode }) => {
	const description = useDescription();

	return (
		<Combobox.Trigger id={id} className={styles.selectTrigger} aria-description={description}>
			{children}
		</Combobox.Trigger>
	);
};

/** A dropdown for a long list: a search box on top narrows the options by name as you type. */
export const PickField = ({
	label,
	value,
	options,
	onChange,
	placeholder = "None",
	onHighlight,
	action,
	disabled,
	hint,
}: IPickFieldProps) => {
	const id = useId();
	const search = useRef<HTMLInputElement>(null);
	const chosen = options.find((option) => option.value === value) ?? null;

	return (
		<Field label={label} htmlFor={id} action={action} hint={hint} disabled={disabled}>
			<Combobox.Root
				items={options}
				value={chosen}
				disabled={disabled}
				itemToStringLabel={(option: IPickOption) => option.label}
				isItemEqualToValue={(a: IPickOption, b: IPickOption) => a.value === b.value}
				onValueChange={(next) => {
					if (next) {
						onChange(next.value);
					}
				}}
				onItemHighlighted={(option) => onHighlight?.(option?.value ?? null)}
				onOpenChange={(open) => {
					if (!open) {
						onHighlight?.(null);
					}
				}}
				onOpenChangeComplete={(open) => {
					if (!open) {
						releaseFocusAfterClosing();
					}
				}}
			>
				<PickTrigger id={id}>
					<span className={styles.selectValue} data-empty={chosen ? undefined : ""}>
						{chosen ? chosen.label : placeholder}
					</span>

					<Combobox.Icon className={styles.selectIcon}>
						<Icon name="chevronDown" size={12} />
					</Combobox.Icon>
				</PickTrigger>

				<Combobox.Portal>
					<Combobox.Positioner className={styles.selectPositioner} sideOffset={3}>
						<Combobox.Popup
							className={styles.pickPopup}
							aria-label={label}
							// Open, the keys go to the search box: typing narrows the list at once.
							initialFocus={search}
						>
							<Combobox.Input ref={search} className={styles.pickSearch} placeholder="Search" />

							<Combobox.Empty className={styles.pickEmpty}>Nothing by that name.</Combobox.Empty>

							<Combobox.List className={styles.pickList}>
								{(option: IPickOption) => (
									<Combobox.Item key={option.value} value={option} className={styles.selectItem}>
										<span className={styles.selectCheck}>
											<Combobox.ItemIndicator>
												<Icon name="check" size={12} />
											</Combobox.ItemIndicator>
										</span>

										{option.label}
									</Combobox.Item>
								)}
							</Combobox.List>
						</Combobox.Popup>
					</Combobox.Positioner>
				</Combobox.Portal>
			</Combobox.Root>
		</Field>
	);
};
