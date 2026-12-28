import { Button as BaseButton } from "@base-ui/react/button";
import type { ReactNode, Ref } from "react";

import { contrastOn } from "#/lib/color";

import { releaseFocusAfterPointerClick } from "./focus";
import { Tooltip } from "./Tooltip";

import styles from "./BigButton.module.css";

interface IBigButtonProps {
	ref?: Ref<HTMLButtonElement>;
	children: ReactNode;
	/** What it's filled with, its words then black or white on it; the text's own color without one. */
	color?: string;
	/** `xl` for what a whole page leads up to, `lg` for what comes of it, `md` in a row of a few. */
	size?: "md" | "lg" | "xl";
	/** For one that's picked or not: outlined, with a louder name, and `aria-pressed`. */
	isActive?: boolean;
	/** What a screen reader says, when that's more than its words. */
	label?: string;
	disabled?: boolean;
	/** Why it's disabled, shown as its tooltip, with a cursor that says it can't be pressed. */
	disabledReason?: string;
	/** It's at work: it takes no click till it's done. */
	isBusy?: boolean;
	onClick: () => void;
}

/**
 * A large solid button, for a page of few things where one of them is the moment of it.
 * A bar, a panel or a dialog has a `Button`.
 */
export const BigButton = ({
	ref,
	children,
	color,
	size = "lg",
	isActive,
	label,
	disabled,
	disabledReason,
	isBusy,
	onClick,
}: IBigButtonProps) => {
	const button = (
		<BaseButton
			ref={ref}
			className={styles.button}
			data-size={size}
			style={color ? { background: color, color: contrastOn(color) } : undefined}
			aria-label={label}
			aria-pressed={isActive}
			aria-busy={isBusy || undefined}
			disabled={disabled}
			// Still reachable when it says why it can't be pressed.
			focusableWhenDisabled={Boolean(disabledReason)}
			aria-description={disabled ? disabledReason : undefined}
			onClick={(event) => {
				if (!isBusy) {
					onClick();
				}

				releaseFocusAfterPointerClick(event);
			}}
		>
			{children}
		</BaseButton>
	);

	// A disabled button takes no pointer, so what's round it tells why.
	return disabled && disabledReason ? (
		<Tooltip label={disabledReason}>
			<span className={styles.whyDisabled}>{button}</span>
		</Tooltip>
	) : (
		button
	);
};
