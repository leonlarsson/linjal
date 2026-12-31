import { Button as BaseButton } from "@base-ui/react/button";
import { Link, type LinkProps } from "@tanstack/react-router";
import type { ComponentPropsWithRef, MouseEvent, ReactNode } from "react";

import { releaseFocusAfterPointerClick } from "./focus";
import { Icon, type TIconName } from "./Icon";
import { useAriaKeys } from "./Kbd";
import { Tooltip } from "./Tooltip";

import styles from "./Button.module.css";

/**
 * What a part that wraps a button hands down to it: a ref, event handlers and ARIA state.
 * A button given as a tooltip's child, a popover's `trigger` or a menu's trigger gets these as props.
 * So both buttons pass them on to the element.
 */
type TPassedDownProps = Omit<
	ComponentPropsWithRef<"button">,
	"children" | "className" | "disabled" | "onClick" | "style" | "type"
>;

interface IButtonProps extends TPassedDownProps {
	children: ReactNode;
	onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
	/**
	 * `primary` for the one main action in a place, `danger` for confirming a delete.
	 * `soft` and `solid` are for a bar of a few large ones, `solid` the one to press first.
	 */
	variant?: "primary" | "secondary" | "ghost" | "danger" | "soft" | "solid";
	/**
	 * `md` in dialogs and bars, `sm` inside panels, `lg` on a page to read.
	 * `xl` is a thumb's: what's pressed the most on a phone.
	 */
	size?: "sm" | "md" | "lg" | "xl";
	icon?: TIconName;
	disabled?: boolean;
	block?: boolean;
	type?: "button" | "submit";
	isDone?: boolean;
	/** It's at work (making a file): its icon turns and it takes no click till it's done. */
	isBusy?: boolean;
	/** For a button that's on or off: pressed in, and `aria-pressed`, as an `IconButton`'s is. */
	isActive?: boolean;
	/** Its icon alone, where a bar has no room for its words: they're its tooltip then. */
	isCompact?: boolean;
	/** What's set in what it opens, in a few words: a dot after its own, which its tooltip explains. */
	mark?: string | null;
	/** What it's for, in a few words: its tooltip, before what's set. */
	hint?: string;
	/** Why it's disabled, shown as its tooltip, with a cursor that says it can't be pressed. */
	disabledReason?: string;
}

/** The app's button. Use it instead of styling a `<button>` by hand. */
export const Button = ({
	children,
	onClick,
	variant = "secondary",
	size = "md",
	icon,
	disabled,
	block,
	type = "button",
	isDone,
	isBusy,
	isActive,
	isCompact,
	mark,
	hint,
	disabledReason,
	...passedDown
}: IButtonProps) => {
	const shownIcon = isBusy ? "loader" : isDone ? "check" : icon;
	const button = (
		<BaseButton
			{...passedDown}
			className={styles.button}
			data-variant={variant}
			data-size={size}
			data-block={block || undefined}
			data-compact={isCompact || undefined}
			data-marked={mark ? true : undefined}
			data-done={(isDone && !isBusy) || undefined}
			data-busy={isBusy || undefined}
			aria-busy={isBusy || undefined}
			aria-pressed={isActive}
			type={type}
			disabled={disabled}
			// Still reachable when it says why it can't be pressed.
			focusableWhenDisabled={Boolean(disabledReason)}
			aria-description={(disabled && disabledReason) || mark || hint || undefined}
			onClick={(event) => {
				if (!isBusy) {
					onClick?.(event);
				}

				releaseFocusAfterPointerClick(event);
			}}
		>
			{shownIcon && <Icon name={shownIcon} size={14} />}

			<span className={styles.text}>{children}</span>

			{mark && <span className={styles.mark} />}
		</BaseButton>
	);

	if (disabled && disabledReason) {
		// A disabled button takes no pointer, so what's round it tells why.
		return (
			<Tooltip label={disabledReason}>
				<span className={styles.whyDisabled} data-block={block || undefined}>
					{button}
				</span>
			</Tooltip>
		);
	}

	if (!isCompact && !mark && !hint) {
		return button;
	}

	const about = [hint, mark && hint ? `Now: ${mark}` : mark].filter(Boolean).join(". ");
	const said = isCompact && about ? `${children}: ${about}` : about || children;

	return <Tooltip label={said}>{button}</Tooltip>;
};

interface ILinkButtonProps {
	children: ReactNode;
	href: string;
	icon?: TIconName;
}

/** A link to another site that looks like a button, opening in a tab of its own. */
export const LinkButton = ({ children, href, icon }: ILinkButtonProps) => (
	<a
		className={styles.button}
		data-variant="secondary"
		data-size="md"
		href={href}
		target="_blank"
		rel="noopener noreferrer"
	>
		{icon && <Icon name={icon} size={14} />}

		<span className={styles.text}>{children}</span>
	</a>
);

interface IPageButtonProps {
	children: ReactNode;
	/** The page of this site it goes to, what comes after its `#`, and what that page is told of it. */
	to: LinkProps["to"];
	params?: LinkProps["params"];
	hash?: string;
	state?: LinkProps["state"];
	variant?: "primary" | "secondary" | "ghost" | "soft";
	/**
	 * `lg` for the one main action of a page to read, `xl` for one that stands alone under a wall.
	 * `sm` in a line of small text, `md` elsewhere.
	 */
	size?: "sm" | "md" | "lg" | "xl";
	icon?: TIconName;
	/** The page stays scrolled as it is: where it goes is the same one, with more or less on it. */
	keepsPlace?: boolean;
	/** What a click does before it goes there. */
	onClick?: (event: MouseEvent) => void;
}

/** A link to another page of this site that looks like a button. */
export const PageButton = ({
	children,
	to,
	params,
	hash,
	state,
	variant = "secondary",
	size = "md",
	icon,
	keepsPlace = false,
	onClick,
}: IPageButtonProps) => (
	<Link
		className={styles.button}
		data-variant={variant}
		data-size={size}
		to={to}
		params={params}
		hash={hash}
		state={state}
		resetScroll={!keepsPlace}
		activeOptions={{ exact: true }}
		onClick={onClick}
	>
		{icon && <Icon name={icon} size={ICON_SIZES[size]} />}

		<span className={styles.text}>{children}</span>
	</Link>
);

const ICON_SIZES = { sm: 14, md: 16, lg: 16, xl: 18 } as const;

interface IIconButtonProps extends TPassedDownProps {
	icon: TIconName;
	label: string;
	onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
	/** For on/off buttons and the chosen tool: pressed in, and `aria-pressed`. */
	isActive?: boolean;
	/**
	 * Its label already says whether it's on, by what a click does.
	 * So it isn't read out as pressed as well: "Unlock, pressed" could mean either.
	 */
	isSaidByLabel?: boolean;
	/** Squares of 24 and 28px. */
	size?: "sm" | "md" | "lg" | "xl";
	disabled?: boolean;
	shortcut?: string;
	about?: string;
	tooltipSide?: "top" | "bottom" | "left" | "right";
	tone?: "default" | "hot" | "amber";
	/** Active shows by the icon's colour alone, with no tint or outline: a mark beside a field. */
	isBare?: boolean;
	/** It just did what it does: a green tick in its icon's place for a moment (`useDone()`). */
	isDone?: boolean;
}

/** A square button with just an icon. Its label is the accessible name and the tooltip. */
export const IconButton = ({
	icon,
	label,
	onClick,
	isActive,
	isSaidByLabel,
	size = "md",
	disabled,
	shortcut,
	about,
	tooltipSide,
	tone = "default",
	isBare,
	isDone,
	...passedDown
}: IIconButtonProps) => {
	const ariaKeys = useAriaKeys(shortcut);

	return (
		<Tooltip label={label} shortcut={shortcut} about={about} side={tooltipSide}>
			<BaseButton
				{...passedDown}
				className={styles.iconButton}
				data-size={size}
				data-tone={tone}
				data-bare={isBare || undefined}
				data-done={isDone || undefined}
				data-active={isActive || undefined}
				aria-label={label}
				aria-pressed={isSaidByLabel ? undefined : isActive}
				aria-description={about}
				aria-keyshortcuts={ariaKeys}
				disabled={disabled}
				// Still reachable, so its tooltip can say what it would do.
				focusableWhenDisabled
				onClick={(event) => {
					onClick?.(event);
					releaseFocusAfterPointerClick(event);
				}}
			>
				<Icon name={isDone ? "check" : icon} size={ICON_SIZES[size]} />
			</BaseButton>
		</Tooltip>
	);
};

interface IIconPageButtonProps {
	icon: TIconName;
	label: string;
	to: LinkProps["to"];
	params: LinkProps["params"];
	state?: LinkProps["state"];
	replace?: boolean;
	size?: "sm" | "md" | "xl";
	shortcut?: string;
}

/** A link to another page of this site that looks like a square button with just an icon. */
export const IconPageButton = ({
	icon,
	label,
	size = "md",
	shortcut,
	...link
}: IIconPageButtonProps) => {
	const ariaKeys = useAriaKeys(shortcut);

	return (
		<Tooltip label={label} shortcut={shortcut}>
			<Link
				className={styles.iconButton}
				data-size={size}
				aria-label={label}
				aria-keyshortcuts={ariaKeys}
				{...link}
				draggable={false}
			>
				<Icon name={icon} size={ICON_SIZES[size]} />
			</Link>
		</Tooltip>
	);
};

/** Icon buttons joined into one segmented strip, e.g. the align buttons. */
export const IconButtonGroup = ({ children }: { children: ReactNode }) => {
	return <div className={styles.group}>{children}</div>;
};
