import { type CSSProperties, type ReactNode, useId } from "react";

import { IconButton } from "../Button";
import { useFieldName } from "../PanelFilter";
import { Popover } from "../Popover";

import { ColorPicker } from "./ColorPicker";
import { DraftInput } from "./DraftInput";
import { Field } from "./Field";
import { readHex } from "./hex";

import styles from "./Fields.module.css";

interface IColorFieldProps {
	label: string;
	/** "#rrggbb", or "#rrggbbaa" when see-through. */
	value: string;
	onChange: (color: string) => void;
	swatches?: string[];
	/** Whether it can't be see-through, so there's no strip for that. */
	isOpaque?: boolean;
	action?: ReactNode;
	disabled?: boolean;
	hint?: ReactNode;
	/**
	 * Whether no colour is chosen, so something else decides it (Auto).
	 * The box says Auto and the swatch shows `value` as an example of it.
	 * A colour picked or typed chooses one.
	 */
	isAuto?: boolean;
	onAuto?: () => void;
}

/**
 * A colour: its swatch, which opens the picker, and its hex code, which can be typed.
 * The code is always shown, so a colour is never told by sight alone.
 */
export const ColorField = ({
	label,
	value,
	onChange,
	swatches,
	isOpaque,
	action,
	disabled,
	hint,
	isAuto,
	onAuto,
}: IColorFieldProps) => {
	const id = useId();
	const name = useFieldName(label);
	const toAuto = onAuto && !isAuto && (
		<IconButton
			icon="rotateCcw"
			label="Back to Auto"
			size="sm"
			disabled={disabled}
			onClick={onAuto}
		/>
	);

	return (
		<Field
			label={label}
			htmlFor={id}
			action={
				action && toAuto ? (
					<>
						{toAuto}

						{action}
					</>
				) : (
					(action ?? toAuto)
				)
			}
			hint={hint}
			disabled={disabled}
		>
			<div className={styles.well} data-disabled={disabled || undefined}>
				<Popover
					label={name}
					side="bottom"
					align="start"
					trigger={
						<button
							type="button"
							className={styles.colorChip}
							style={{ "--swatch-color": value } as CSSProperties}
							aria-label={`Pick ${name.toLowerCase()}`}
							disabled={disabled}
						/>
					}
				>
					<ColorPicker value={value} onChange={onChange} swatches={swatches} isOpaque={isOpaque} />
				</Popover>

				<DraftInput
					id={id}
					value={isAuto ? "" : value}
					placeholder={isAuto ? "Auto" : undefined}
					onCommit={onChange}
					parse={readHex}
					disabled={disabled}
					isCode
					maxLength={9}
				/>
			</div>
		</Field>
	);
};
