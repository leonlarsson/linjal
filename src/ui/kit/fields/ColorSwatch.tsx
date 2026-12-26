import type { ComponentPropsWithRef, CSSProperties, MouseEvent } from "react";

import { contrastOn } from "#/lib/color";

import { releaseFocusAfterPointerClick } from "../focus";
import { Icon } from "../Icon";
import { Tooltip } from "../Tooltip";

import styles from "./Fields.module.css";

/** What a popover or menu hands down when the swatch is its trigger. */
type TPassedDownProps = Omit<
	ComponentPropsWithRef<"button">,
	"children" | "className" | "color" | "onClick" | "style" | "type"
>;

interface IColorSwatchProps extends TPassedDownProps {
	/** "#rrggbb" or "#rrggbbaa"; null is "none", drawn as a red slash. */
	color: string | null;
	/** The square's side, in px. */
	size?: number;
	/** The one in use: ringed and ticked. */
	isSelected?: boolean;
	/** With the click itself, which a popover or menu whose trigger it is asks for. */
	onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
	/** The accessible name, also shown as the tooltip: the colour's name or its hex code. */
	label: string;
}

/**
 * A small square of one colour to click, e.g. in a palette. See-through colours show the
 * checkerboard behind them.
 */
export const ColorSwatch = ({
	color,
	size = 18,
	isSelected,
	onClick,
	label,
	...passedDown
}: IColorSwatchProps) => {
	return (
		<Tooltip label={label}>
			<button
				{...passedDown}
				type="button"
				className={styles.swatch}
				style={
					{ "--swatch-size": `${size}px`, "--swatch-color": color ?? undefined } as CSSProperties
				}
				data-none={color === null ? "" : undefined}
				aria-label={label}
				aria-pressed={isSelected}
				onClick={(event) => {
					onClick?.(event);
					releaseFocusAfterPointerClick(event);
				}}
			>
				{/* The chosen one says so with a tick, not only its ring. */}
				{isSelected && (
					<span
						className={styles.swatchTick}
						style={color ? { color: contrastOn(color) } : undefined}
					>
						<Icon name="check" size={Math.max(8, size - 8)} />
					</span>
				)}
			</button>
		</Tooltip>
	);
};
