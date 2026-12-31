import { type ClipboardEvent, useState } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { keptIn } from "#/doc/gradients/keptColors";
import { inGivenColors, withNoneKept } from "#/editor/gradients/givenColors";

import { Button, TextField } from "../../kit";
import { notifyGiven } from "../usePastedColors";

import styles from "./OwnColors.module.css";

interface IOwnColorsProps {
	gradient: TGradient;
	onChange: (gradient: TGradient) => void;
}

/** Someone's own colors, which are the ones the gradient keeps: written or pasted here, or kept on the strip. */
export const OwnColors = ({ gradient, onChange }: IOwnColorsProps) => {
	const written = keptIn(gradient)
		.map(({ color }) => color)
		.join(", ");
	// What was written goes back to what's kept, which it needn't change.
	const [turn, setTurn] = useState(0);
	const take = (text: string) => {
		setTurn(turn + 1);

		if (text.trim() === "") {
			onChange(withNoneKept(gradient));

			return;
		}

		const given = inGivenColors(gradient, text);
		notifyGiven(given);

		if (given.gradient) {
			onChange(given.gradient);
		}
	};
	const parse = (text: string) => (text.trim() === written ? written : text);
	// What's pasted is whole, so it needs no Enter.
	const onPaste = ({ target }: ClipboardEvent) =>
		requestAnimationFrame(() => target instanceof HTMLInputElement && target.blur());

	return (
		<div className={styles.own}>
			<div className={styles.field} onPaste={onPaste}>
				<TextField
					key={turn}
					label="Your colors"
					placeholder="#ff5a36, #12224f"
					value={written}
					parse={parse}
					onChange={take}
				/>
			</div>

			{written && (
				<Button
					size="sm"
					variant="ghost"
					icon="unlock"
					onClick={() => onChange(withNoneKept(gradient))}
				>
					Let go
				</Button>
			)}
		</div>
	);
};
