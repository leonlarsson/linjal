import { NumberField as BaseNumberField } from "@base-ui/react/number-field";
import type { PointerEvent, ReactNode } from "react";

import { Icon } from "../Icon";

import { useDescription } from "./description";

import styles from "./Fields.module.css";

/** Numbers show up to three decimals, with a dot and no thousands separators. */
export const NUMBER_FORMAT: Intl.NumberFormatOptions = {
	maximumFractionDigits: 3,
	useGrouping: false,
};
export const NUMBER_LOCALE = "en-US";

/** The pointer shown while a number is dragged by its label or its letter. */
export const ScrubCursor = () => {
	return (
		<BaseNumberField.ScrubAreaCursor className={styles.scrubCursor}>
			<Icon name="scrub" size={16} />
		</BaseNumberField.ScrubAreaCursor>
	);
};

/** What a drag on the box changes: the field's number, by its step, within its range. */
export interface INumberDrag {
	value: number;
	onChange: (value: number) => void;
	step?: number;
	min?: number;
	max?: number;
}

/** How far the pointer goes, in px, for one step; and before a press counts as a drag. */
const PX_PER_STEP = 2;
const DRAG_AFTER = 3;

/** A number on its step, without the float noise steps like 0.1 leave. */
const onStep = (value: number, step: number) =>
	Number((Math.round(value / step) * step).toFixed(6));

/**
 * A press on a box not being typed in: a drag left and right changes the number (Shift for ten
 * steps at a time, Alt for a tenth), and a press let go without moving types, as a click would.
 */
const dragOnBox = (drag: INumberDrag) => (event: PointerEvent<HTMLInputElement>) => {
	const input = event.currentTarget;

	if (event.button !== 0 || document.activeElement === input || input.disabled) {
		return;
	}

	event.preventDefault();
	input.setPointerCapture(event.pointerId);
	const startX = event.clientX;
	const start = drag.value;
	const step = drag.step ?? 1;
	let isDragging = false;
	const onMove = (move: globalThis.PointerEvent) => {
		const by = move.clientX - startX;

		if (!isDragging && Math.abs(by) < DRAG_AFTER) {
			return;
		}

		isDragging = true;
		const each = move.shiftKey ? step * 10 : move.altKey ? step / 10 : step;
		const next = onStep(start + Math.round(by / PX_PER_STEP) * each, Math.min(each, step));
		drag.onChange(
			Math.min(
				Math.max(next, drag.min ?? Number.NEGATIVE_INFINITY),
				drag.max ?? Number.POSITIVE_INFINITY,
			),
		);
	};
	const onUp = () => {
		input.removeEventListener("pointermove", onMove);
		input.removeEventListener("pointerup", onUp);
		input.removeEventListener("pointercancel", onUp);

		if (!isDragging) {
			input.focus();
		}
	};
	input.addEventListener("pointermove", onMove);
	input.addEventListener("pointerup", onUp);
	input.addEventListener("pointercancel", onUp);
};

interface INumberBoxProps {
	/** The accessible name, when no `<label>` points at the box. */
	ariaLabel?: string;
	/** A unit shown muted inside the box, after the number: "px", "°", "%". */
	suffix?: string;
	/** Shown inside the box before the number, e.g. a vector's axis letter. */
	prefix?: ReactNode;
	/** Dragging the box itself changes the number, as its label does; a click still types. */
	drag?: INumberDrag;
	/** The box has the keyboard as it appears. */
	startsFocused?: boolean;
	/** Enter leaves the box, so it shows what its owner made of the number typed. */
	settles?: boolean;
}

/** The number box itself: a sunken well. Must sit inside a number field's root. */
export const NumberBox = ({
	ariaLabel,
	suffix,
	prefix,
	drag,
	startsFocused,
	settles,
}: INumberBoxProps) => {
	const description = useDescription(suffix);
	const input = (
		<BaseNumberField.Input
			className={styles.wellInput}
			data-number=""
			aria-label={ariaLabel}
			aria-description={description}
			data-drags={drag ? "" : undefined}
			onPointerDown={drag ? dragOnBox(drag) : undefined}
			autoFocus={startsFocused}
			// Typing replaces the number, as in any editor's number box.
			onFocus={(event) => event.currentTarget.select()}
		/>
	);

	return (
		<BaseNumberField.Group className={styles.well} data-number-box="">
			{prefix}

			{settles ? (
				<form
					className={styles.draftForm}
					onSubmit={(event) => {
						event.preventDefault();
						event.stopPropagation();
						event.currentTarget.querySelector("input")?.blur();
					}}
				>
					{input}
				</form>
			) : (
				input
			)}

			{suffix && (
				<span className={styles.suffix} data-tight={suffix === "°" || undefined}>
					{suffix}
				</span>
			)}
		</BaseNumberField.Group>
	);
};
