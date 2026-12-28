import { Menu as BaseMenu } from "@base-ui/react/menu";
import { type ReactNode, useState } from "react";

import { Button } from "./Button";
import { Icon, type TIconName } from "./Icon";
import { keysText } from "./Kbd";
import { Tooltip } from "./Tooltip";

import styles from "./Menu.module.css";

/*
 * Dropdown menus. The menu library handles focus, arrow keys, type-ahead, submenus and ARIA;
 * this file adds the app's look. Every item keeps a 16px slot before its label (an icon, a
 * tick or nothing), so labels line up down the menu.
 */

type TSide = "top" | "bottom" | "left" | "right";

interface IMenuProps {
	/** A MenuTrigger and a MenuPopup. */
	children: ReactNode;
	/** Give both to control it from outside; leave out and it opens from its trigger. */
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
}

export const Menu = ({ children, open, onOpenChange }: IMenuProps) => {
	return (
		<BaseMenu.Root open={open} onOpenChange={onOpenChange}>
			{children}
		</BaseMenu.Root>
	);
};

interface IMenuTriggerProps {
	children: ReactNode;
	/** The accessible name, for a trigger that is just an icon. */
	label?: string;
	/** False leaves out the down arrow. */
	chevron?: boolean;
	/** Just an icon (the children), as a square the size of a medium IconButton. */
	iconOnly?: boolean;
	/**
	 * "sm" with `iconOnly` is the 20px square of a row's own button (a section header's); without, it
	 * fills the strip it's in (the page switch's).
	 */
	size?: "md" | "sm";
	/** A tooltip on hover, for a trigger that is just an icon, or a `button`. */
	tooltip?: string;
	/** Shown greyed, and doesn't open: there's nothing for its menu to act on. */
	disabled?: boolean;
	/**
	 * Looks like the kit's secondary `Button`, its icon first: for a bar's action whose choices are
	 * in a menu (Export). Its icon ticks and turns as a Button's does (`isDone`, `isBusy`), and
	 * stands alone where there's no room for the words (`isCompact`).
	 */
	button?: {
		icon: TIconName;
		/** "sm" is as tall as a panel's fields. */
		size?: "sm" | "md";
		variant?: "secondary" | "soft";
		isDone?: boolean;
		isBusy?: boolean;
		isCompact?: boolean;
	};
}

export const MenuTrigger = ({
	children,
	label,
	chevron = true,
	iconOnly = false,
	size = "md",
	tooltip,
	disabled,
	button,
}: IMenuTriggerProps) => {
	if (button) {
		const made = (
			<BaseMenu.Trigger
				aria-label={label}
				disabled={disabled}
				render={
					<Button {...button}>
						{children}

						{chevron && !button.isCompact && (
							<span className={styles.chevron} data-in-button>
								<Icon name="chevronDown" size={12} />
							</span>
						)}
					</Button>
				}
			/>
		);

		return tooltip ? <Tooltip label={tooltip}>{made}</Tooltip> : made;
	}

	const trigger = (
		<BaseMenu.Trigger
			className={styles.trigger}
			aria-label={label}
			disabled={disabled}
			data-icon-only={iconOnly || undefined}
			data-size={size}
		>
			{children}

			{chevron && !iconOnly && (
				<span className={styles.chevron}>
					<Icon name="chevronDown" size={12} />
				</span>
			)}
		</BaseMenu.Trigger>
	);

	return tooltip ? <Tooltip label={tooltip}>{trigger}</Tooltip> : trigger;
};

interface ISplitButtonProps {
	/** The main part's label: what a click on it does. */
	children: ReactNode;
	icon: TIconName;
	onClick: () => void;
	/** The arrow's accessible name and tooltip: what more its menu offers. */
	moreLabel: string;
	/** The menu's items (MenuItem and the rest), shown under the arrow. */
	menu: ReactNode;
	isDone?: boolean;
	isBusy?: boolean;
	/** Its main part's icon alone, as a `Button`'s `isCompact`. */
	isCompact?: boolean;
	/** The one main action of its place, as a `Button`'s. */
	variant?: "secondary" | "primary";
}

/**
 * A button with more choices beside it: a click on its main part does the quick, usual thing
 * (Copy link), and the arrow at its end, a part of its own parted by a line, opens a menu of
 * the rest (Share this pattern…). Looks like the kit's secondary `Button`, or its primary one.
 */
export const SplitButton = ({
	children,
	icon,
	onClick,
	moreLabel,
	menu,
	isDone,
	isBusy,
	isCompact,
	variant = "secondary",
}: ISplitButtonProps) => {
	return (
		<div className={styles.split}>
			<Button
				variant={variant}
				icon={icon}
				isDone={isDone}
				isBusy={isBusy}
				isCompact={isCompact}
				onClick={onClick}
			>
				{children}
			</Button>

			<BaseMenu.Root>
				<Tooltip label={moreLabel}>
					<BaseMenu.Trigger
						className={styles.splitMore}
						data-variant={variant}
						aria-label={moreLabel}
					>
						<Icon name="chevronDown" size={12} />
					</BaseMenu.Trigger>
				</Tooltip>

				<MenuPopup align="end">{menu}</MenuPopup>
			</BaseMenu.Root>
		</div>
	);
};

interface IMenuPopupProps {
	/** MenuItem, MenuCheckboxItem, MenuRadioGroup, SubMenu, MenuSeparator and MenuGroupLabel. */
	children: ReactNode;
	align?: "start" | "end";
	side?: TSide;
	/** The gap to the trigger, in px. */
	sideOffset?: number;
}

export const MenuPopup = ({
	children,
	align = "start",
	side = "bottom",
	sideOffset = 4,
}: IMenuPopupProps) => {
	return (
		<BaseMenu.Portal>
			<BaseMenu.Positioner
				className={styles.positioner}
				side={side}
				align={align}
				sideOffset={sideOffset}
			>
				<BaseMenu.Popup
					className={styles.popup}
					// Closed with the mouse, a menu leaves the keyboard free for the editor's single-key
					// shortcuts; closed from the keyboard, focus goes back to what opened it.
					finalFocus={(closeType) => closeType === "keyboard"}
				>
					{children}
				</BaseMenu.Popup>
			</BaseMenu.Positioner>
		</BaseMenu.Portal>
	);
};

/** The slot before every label: the item's icon, or empty so labels stay in line. */
const Lead = ({ icon }: { icon?: TIconName }) => {
	return <span className={styles.lead}>{icon && <Icon name={icon} size={14} />}</span>;
};

interface IMenuItemProps {
	label: string;
	icon?: TIconName;
	/** Keyboard shortcut shown on the right, e.g. "Ctrl+O". */
	shortcut?: string;
	/** A second, muted line under the label. */
	description?: string;
	/** Shown greyed out: the command can't apply right now. */
	disabled?: boolean;
	onClick: () => void;
	/** "danger" for a command that deletes. */
	tone?: "danger";
	/** The pointer or the keyboard came to the item, or left it: to preview what it would do. */
	onHighlight?: (isHighlighted: boolean) => void;
}

export const MenuItem = ({
	label,
	icon,
	shortcut,
	description,
	disabled,
	onClick,
	tone,
	onHighlight,
}: IMenuItemProps) => {
	return (
		<BaseMenu.Item
			className={styles.item}
			data-tone={tone}
			disabled={disabled}
			onClick={() => onClick()}
			onPointerEnter={onHighlight && (() => onHighlight(true))}
			onPointerLeave={onHighlight && (() => onHighlight(false))}
			onFocus={onHighlight && (() => onHighlight(true))}
			onBlur={onHighlight && (() => onHighlight(false))}
		>
			<Lead icon={icon} />

			<span className={styles.text}>
				{label}

				{description && <span className={styles.description}>{description}</span>}
			</span>

			{shortcut && <kbd className={styles.shortcut}>{keysText(shortcut)}</kbd>}
		</BaseMenu.Item>
	);
};

interface IMenuLinkItemProps {
	label: string;
	/** A second line that explains it. */
	description?: string;
	icon?: TIconName;
	href: string;
	/** "brand" for the maker's own things. */
	tone?: "brand";
}

/** An item that's a real link, to a page elsewhere: it opens in a tab of its own. */
export const MenuLinkItem = ({ label, description, icon, href, tone }: IMenuLinkItemProps) => {
	return (
		<BaseMenu.LinkItem
			className={styles.item}
			data-tone={tone}
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			closeOnClick
		>
			<Lead icon={icon} />

			<span className={styles.text}>
				{label}

				{description && <span className={styles.description}>{description}</span>}
			</span>
		</BaseMenu.LinkItem>
	);
};

interface IMenuCheckboxItemProps {
	label: string;
	icon?: TIconName;
	checked: boolean;
	onCheckedChange: (checked: boolean) => void;
	shortcut?: string;
	/** Leave the menu open after picking it, for menus of several switches to flip in a row. */
	keepOpen?: boolean;
	disabled?: boolean;
}

/**
 * A setting that is on or off. While on it's ticked: in the slot before the label, or after
 * the label when an icon has that slot.
 */
export const MenuCheckboxItem = ({
	label,
	icon,
	checked,
	onCheckedChange,
	shortcut,
	keepOpen = false,
	disabled,
}: IMenuCheckboxItemProps) => {
	const tick = (
		<BaseMenu.CheckboxItemIndicator className={styles.indicator}>
			<Icon name="check" size={14} />
		</BaseMenu.CheckboxItemIndicator>
	);

	return (
		<BaseMenu.CheckboxItem
			className={styles.item}
			checked={checked}
			disabled={disabled}
			onCheckedChange={(next) => onCheckedChange(next)}
			closeOnClick={!keepOpen}
		>
			{icon ? <Lead icon={icon} /> : <span className={styles.lead}>{tick}</span>}

			<span className={styles.text}>{label}</span>

			{icon && tick}

			{shortcut && <kbd className={styles.shortcut}>{keysText(shortcut)}</kbd>}
		</BaseMenu.CheckboxItem>
	);
};

interface IMenuRadioGroupProps<TValue extends string> {
	value: TValue;
	onValueChange: (value: TValue) => void;
	/** MenuRadioItems. */
	children: ReactNode;
}

/** A choice of one among its MenuRadioItems. */
export const MenuRadioGroup = <TValue extends string>({
	value,
	onValueChange,
	children,
}: IMenuRadioGroupProps<TValue>) => {
	return (
		<BaseMenu.RadioGroup value={value} onValueChange={(next) => onValueChange(next as TValue)}>
			{children}
		</BaseMenu.RadioGroup>
	);
};

interface IMenuRadioItemProps {
	value: string;
	label: string;
	shortcut?: string;
	disabled?: boolean;
	/** Leave the menu open after picking it. */
	keepOpen?: boolean;
}

/** One option of a MenuRadioGroup, marked with a dot while it's the chosen one. */
export const MenuRadioItem = ({
	value,
	label,
	shortcut,
	disabled,
	keepOpen = false,
}: IMenuRadioItemProps) => {
	return (
		<BaseMenu.RadioItem
			className={styles.item}
			value={value}
			disabled={disabled}
			closeOnClick={!keepOpen}
		>
			<span className={styles.lead}>
				<BaseMenu.RadioItemIndicator className={styles.indicator}>
					<span className={styles.radioDot} />
				</BaseMenu.RadioItemIndicator>
			</span>

			<span className={styles.text}>{label}</span>

			{shortcut && <kbd className={styles.shortcut}>{keysText(shortcut)}</kbd>}
		</BaseMenu.RadioItem>
	);
};

export const MenuSeparator = () => {
	return <BaseMenu.Separator className={styles.separator} />;
};

/** A small heading over the items that follow it. */
export const MenuGroupLabel = ({ children }: { children: ReactNode }) => {
	return (
		<div className={styles.groupLabel} role="presentation">
			{children}
		</div>
	);
};

interface ISubMenuProps {
	label: string;
	icon?: TIconName;
	/** The submenu's items. */
	children: ReactNode;
	disabled?: boolean;
}

/** An item that opens another menu beside it. */
export const SubMenu = ({ label, icon, children, disabled }: ISubMenuProps) => {
	return (
		<BaseMenu.SubmenuRoot disabled={disabled}>
			<BaseMenu.SubmenuTrigger className={styles.item}>
				<Lead icon={icon} />

				<span className={styles.text}>{label}</span>

				<span className={styles.submenuArrow}>
					<Icon name="chevronRight" size={12} />
				</span>
			</BaseMenu.SubmenuTrigger>

			<BaseMenu.Portal>
				<BaseMenu.Positioner className={styles.positioner} sideOffset={2} alignOffset={-5}>
					<BaseMenu.Popup
						className={styles.popup}
						// Closed with the mouse, a menu leaves the keyboard free for the editor's single-key
						// shortcuts; closed from the keyboard, focus goes back to what opened it.
						finalFocus={(closeType) => closeType === "keyboard"}
					>
						{children}
					</BaseMenu.Popup>
				</BaseMenu.Positioner>
			</BaseMenu.Portal>
		</BaseMenu.SubmenuRoot>
	);
};

interface IContextMenuProps {
	/** Where it opens, in screen px (usually where the right-click was); null while it's closed. */
	at: { x: number; y: number } | null;
	/** Called when it closes: an item was picked, Escape, or a press outside. Set `at` to null. */
	onClose: () => void;
	/** MenuItems and the other menu parts. */
	children: ReactNode;
}

/** A menu that opens at a point instead of under a trigger, for right-clicks. */
export const ContextMenu = ({ at, onClose, children }: IContextMenuProps) => {
	// The last place it was opened, so it stays put while it fades out after `at` turns null.
	const [shownAt, setShownAt] = useState(at ?? { x: 0, y: 0 });

	if (at && (at.x !== shownAt.x || at.y !== shownAt.y)) {
		setShownAt(at);
	}

	const point = at ?? shownAt;
	const anchor = {
		getBoundingClientRect: () => DOMRect.fromRect({ x: point.x, y: point.y, width: 0, height: 0 }),
	};

	return (
		<BaseMenu.Root
			open={at !== null}
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
		>
			<BaseMenu.Portal>
				<BaseMenu.Positioner
					className={styles.positioner}
					anchor={anchor}
					side="bottom"
					align="start"
					sideOffset={2}
				>
					{/* No trigger to give focus back to; an action may open something that takes it. */}
					<BaseMenu.Popup className={styles.popup} finalFocus={false}>
						{children}
					</BaseMenu.Popup>
				</BaseMenu.Positioner>
			</BaseMenu.Portal>
		</BaseMenu.Root>
	);
};
