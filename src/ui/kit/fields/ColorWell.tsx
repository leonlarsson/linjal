import type { CSSProperties } from "react";

import { Popover } from "../Popover";

import { ColorPicker } from "./ColorPicker";

import styles from "./Fields.module.css";

interface IColorWellProps {
	/** "#rrggbb" or "#rrggbbaa"; null is "none", drawn as a red slash. */
	color: string | null;
	onChange: (color: string) => void;
	label: string;
	fallbackColor?: string;
	swatches?: string[];
	/** The square's side, in px. */
	size?: number;
	side?: "top" | "bottom" | "left" | "right";
}

/** A square of colour that opens the picker, for places with no room for a whole colour field. */
export const ColorWell = ({
	color,
	onChange,
	label,
	fallbackColor = "#ffffff",
	swatches,
	size = 22,
	side = "bottom",
}: IColorWellProps) => {
	return (
		<Popover
			label={label}
			side={side}
			align="end"
			trigger={
				<button
					type="button"
					className={styles.swatch}
					style={
						{ "--swatch-size": `${size}px`, "--swatch-color": color ?? undefined } as CSSProperties
					}
					data-none={color === null ? "" : undefined}
					aria-label={label}
				/>
			}
		>
			<ColorPicker value={color ?? fallbackColor} onChange={onChange} swatches={swatches} />
		</Popover>
	);
};
