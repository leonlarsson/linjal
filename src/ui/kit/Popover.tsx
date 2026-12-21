import { Popover as BasePopover } from "@base-ui/react/popover";
import type { ReactElement, ReactNode, RefObject } from "react";

import styles from "./Popover.module.css";

interface IPopoverProps {
	/** The element that opens it. It must accept a ref and props: a Button, an IconButton, a `<button>`. */
	trigger?: ReactElement;
	/**
	 * Without a trigger: the element it's placed against, opened from outside (`open`), as by a
	 * right-click on a button whose click does something else.
	 */
	anchor?: RefObject<Element | null>;
	/** What the panel holds. */
	children: ReactNode;
	side?: "top" | "bottom" | "left" | "right";
	align?: "start" | "center" | "end";
	/** Give both to control it from outside; leave out and it opens from its trigger. */
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	/** The panel's accessible name, when nothing in it names it. */
	label?: string;
}

/**
 * A floating panel anchored to its trigger, for controls that don't fit in a row (a colour
 * picker, a few settings). A press outside or Escape closes it.
 */
export const Popover = ({
	trigger,
	anchor,
	children,
	side = "bottom",
	align = "start",
	open,
	onOpenChange,
	label,
}: IPopoverProps) => {
	return (
		<BasePopover.Root open={open} onOpenChange={onOpenChange && ((next) => onOpenChange(next))}>
			{trigger && <BasePopover.Trigger render={trigger} />}

			<BasePopover.Portal>
				<BasePopover.Positioner
					className={styles.positioner}
					anchor={anchor}
					side={side}
					align={align}
					sideOffset={6}
					collisionPadding={8}
				>
					<BasePopover.Popup className={styles.popup} aria-label={label}>
						{children}
					</BasePopover.Popup>
				</BasePopover.Positioner>
			</BasePopover.Portal>
		</BasePopover.Root>
	);
};
