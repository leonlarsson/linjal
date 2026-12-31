import { useEffect, useRef } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { isLoopFull, rowOf, withAnother, withInHand, withoutInHand } from "#/editor/gradients/loop";
import { nameOfGradient } from "#/editor/gradients/readyGradients";

import { Button, IconButton, PictureTile, useKeepsFocus } from "../../kit";
import { SmallGradient } from "../SmallGradient";

import styles from "./LoopStrip.module.css";

interface ILoopStripProps {
	gradient: TGradient;
	onChange: (gradient: TGradient) => void;
	/** Another of them taken in hand, which changes nothing in the picture. */
	onTurn: (gradient: TGradient) => void;
	/** Shows the variations of the one in hand. */
	onVary: () => void;
}

/** The gradients a loop goes through, over the picture: one is in hand, and there's room for more. */
export const LoopStrip = ({ gradient, onChange, onTurn, onVary }: ILoopStripProps) => {
	const strip = useRef<HTMLDivElement>(null);
	const bar = useRef<HTMLDivElement>(null);
	useKeepsFocus(bar, "button");
	const row = rowOf(gradient);
	useEffect(() => {
		// On a phone there's no room for all of them.
		strip.current?.children[gradient.place]?.scrollIntoView({ block: "nearest" });
	}, [gradient.place, row.length]);
	const isFull = isLoopFull(gradient);
	const add = () => onChange(withAnother(gradient));

	if (row.length === 1) {
		return (
			<div ref={bar} className={styles.strip}>
				<Button variant="ghost" icon="plus" onClick={add}>
					Add to loop
				</Button>

				<Button variant="ghost" icon="shapes" onClick={onVary}>
					Variations
				</Button>
			</div>
		);
	}

	return (
		<div ref={bar} className={styles.strip} role="toolbar" aria-label="Loop">
			<div ref={strip} className={styles.row}>
				{row.map((one, place) => (
					<PictureTile
						// biome-ignore lint/suspicious/noArrayIndexKey: its place is all that's its own.
						key={place}
						hidesName
						name={nameOfGradient(one)}
						label={`${place + 1}: ${nameOfGradient(one)}`}
						isPicked={place === gradient.place}
						onPick={() => onTurn(withInHand(gradient, place))}
					>
						<span className={styles.picture}>
							<SmallGradient gradient={one} width={112} height={72} />
						</span>
					</PictureTile>
				))}
			</div>

			<IconButton
				icon="plus"
				label="Add to loop"
				disabled={isFull}
				about={isFull ? `${row.length} are the most` : undefined}
				onClick={add}
			/>

			<IconButton
				icon="trash"
				label="Remove from loop"
				onClick={() => onChange(withoutInHand(gradient))}
			/>

			<IconButton icon="shapes" label="Variations" onClick={onVary} />
		</div>
	);
};
