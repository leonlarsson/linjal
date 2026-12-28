import type { ReactNode } from "react";

import { useFieldFilter } from "../PanelFilter";

import { FieldLabel } from "./FieldLabel";
import { FieldLayout } from "./FieldLayout";

import styles from "./Fields.module.css";

interface IFieldProps {
	label: string;
	/** The control. */
	children: ReactNode;
	/** A small control at the far right of the row (a 20px square), e.g. a keyframe button. */
	action?: ReactNode;
	/** What the field is for: shown as a tooltip on the label. */
	hint?: ReactNode;
	/** The id of the control the label is for, so clicking the label focuses it. */
	htmlFor?: string;
	/** An id for the label itself, for a control named with `aria-labelledby` (a group of buttons). */
	labelId?: string;
	/** Greyed out; the control inside must be disabled by the caller. */
	disabled?: boolean;
	/** The label takes the room and the control only what it needs, at the right end (a switch). */
	hugsControl?: boolean;
}

/**
 * The bare field row, for custom controls: the label in a fixed column on the left, the
 * control filling the rest, an optional action at the far right, and an optional hint on the label.
 * Every field in the kit is laid out this way, so rows line up down a panel.
 */
export const Field = ({
	label,
	children,
	action,
	hint,
	htmlFor,
	labelId,
	disabled,
	hugsControl,
}: IFieldProps) => {
	const filter = useFieldFilter(label);

	return (
		<div
			className={styles.field}
			{...filter}
			data-disabled={disabled || undefined}
			data-hugs-control={hugsControl || undefined}
		>
			<FieldLayout
				action={action}
				hint={hint}
				disabled={disabled}
				labelCell={
					<div className={styles.labelCell}>
						<FieldLabel label={label} htmlFor={htmlFor} id={labelId} />
					</div>
				}
			>
				{children}
			</FieldLayout>
		</div>
	);
};
