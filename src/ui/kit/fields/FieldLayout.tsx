import { cloneElement, type ReactElement, type ReactNode, useEffect, useState } from "react";

import { wasPressed } from "../focus";
import { Tooltip } from "../Tooltip";

import { DescriptionContext } from "./description";

import styles from "./Fields.module.css";

interface IFieldLayoutProps {
	/** The label cell: a `<label>` in a box, or a number field's scrub area around one. */
	labelCell: ReactElement<{ "data-explains"?: string }>;
	/** The control. */
	children: ReactNode;
	action?: ReactNode;
	/** What the field is for: a tooltip on its label. */
	hint?: ReactNode;
	/** Greyed out: the hint, which then says why, is a tooltip on the control too. */
	disabled?: boolean;
}

/** How long the keyboard rests on a control before its field's hint shows, in ms: tabbing past shows none. */
const SHOWN_AFTER = 700;

/**
 * What goes inside every field's wrapper (`styles.field`): the row (label cell, control,
 * action slot). A hint is a tooltip on the label, which is underlined with dots to say so:
 * panels stay rows of controls, and the explaining is there for whoever points at a name.
 * A greyed field's hint says why it's greyed, so it's on the control as well, where the pointer
 * goes first. Reached with the keyboard, the control shows the same tooltip after a moment, and it's
 * read out with the control (`useDescription()`). The wrapper is the caller's, because a number field's has to be the number root that its
 * label and its box both sit in.
 */
export const FieldLayout = ({ labelCell, children, action, hint, disabled }: IFieldLayoutProps) => {
	const [isReached, setIsReached] = useState(false);
	const [isShown, setIsShown] = useState(false);
	useEffect(() => {
		if (!isReached) {
			setIsShown(false);

			return;
		}

		const timer = setTimeout(() => setIsShown(true), SHOWN_AFTER);

		return () => clearTimeout(timer);
	}, [isReached]);
	const control = (
		<DescriptionContext value={typeof hint === "string" ? hint : undefined}>
			{children}
		</DescriptionContext>
	);

	return (
		<div className={styles.row}>
			{hint ? (
				<Tooltip
					label={hint}
					// Over the label, or where there's no room beside it, it would cover the control in use.
					side={isShown ? "top" : "left"}
					isShown={isShown}
					onDismiss={() => setIsReached(false)}
				>
					{cloneElement(labelCell, { "data-explains": "" })}
				</Tooltip>
			) : (
				labelCell
			)}

			{hint && disabled ? (
				// A greyed control takes no pointer, so the box round it tells why, as the label does.
				<Tooltip label={hint}>
					<div className={styles.control} data-explains-why="">
						{control}
					</div>
				</Tooltip>
			) : (
				<div
					className={styles.control}
					onFocus={hint ? () => setIsReached(!wasPressed()) : undefined}
					onBlur={hint ? () => setIsReached(false) : undefined}
				>
					{control}
				</div>
			)}

			{action && <div className={styles.action}>{action}</div>}
		</div>
	);
};
