import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import {
	type CSSProperties,
	createContext,
	type ReactElement,
	type ReactNode,
	useContext,
	useState,
} from "react";

import { keysText } from "./Kbd";

import styles from "./Tooltip.module.css";

/**
 * Shared hover delay, so moving between nearby buttons opens the next tooltip
 * instantly. Tooltips close the moment the pointer leaves (no close delay).
 */
export const TooltipProvider = ({ children }: { children: ReactNode }) => {
	return (
		<BaseTooltip.Provider delay={450} closeDelay={0}>
			{children}
		</BaseTooltip.Provider>
	);
};

interface ITooltipColors {
	background: string;
	text: string;
	/** For the key and the second line. */
	quiet: string;
}

/**
 * The colors of the tooltips on a page that isn't in the app's own, which on one as dark as theirs
 * would be lost and on a bright one not be the page's. Null is the app's.
 */
export const TooltipColors = createContext<ITooltipColors | null>(null);

interface ITooltipProps {
	/** What the tooltip says. */
	label: ReactNode;
	/** The element it describes. It must accept a ref and props (a button, a link…). */
	children: ReactElement;
	side?: "top" | "bottom" | "left" | "right";
	/** The key that does the same, shown after the label, e.g. "Ctrl+Z". */
	shortcut?: string;
	/** One more line saying what it does, for a name that doesn't say enough alone. */
	about?: string;
	/** Shows it whether or not it's pointed at: what it explains has the keyboard. */
	isShown?: boolean;
	/** Escape was pressed while it was shown so. */
	onDismiss?: () => void;
}

/** A short hint on hover or focus. Use it instead of `title` attributes. */
export const Tooltip = ({
	label,
	children,
	side = "top",
	shortcut,
	about,
	isShown = false,
	onDismiss,
}: ITooltipProps) => {
	const [isPointedAt, setIsPointedAt] = useState(false);
	const colors = useContext(TooltipColors);
	const paint = colors && {
		"--tooltip-bg": colors.background,
		"--tooltip-border": colors.background,
		"--tooltip-text": colors.text,
		"--text-muted-lit": colors.quiet,
	};

	return (
		<BaseTooltip.Root
			disableHoverablePopup
			open={isPointedAt || isShown}
			onOpenChange={(open, { reason }) => {
				setIsPointedAt(open);

				if (reason === "escape-key") {
					onDismiss?.();
				}
			}}
		>
			<BaseTooltip.Trigger render={children} />

			<BaseTooltip.Portal>
				<BaseTooltip.Positioner className={styles.positioner} side={side} sideOffset={6}>
					<BaseTooltip.Popup className={styles.popup} style={(paint ?? undefined) as CSSProperties}>
						<span className={styles.line}>
							<span>{label}</span>

							{shortcut && <kbd className={styles.shortcut}>{keysText(shortcut)}</kbd>}
						</span>

						{about && <span className={styles.about}>{about}</span>}
					</BaseTooltip.Popup>
				</BaseTooltip.Positioner>
			</BaseTooltip.Portal>
		</BaseTooltip.Root>
	);
};
