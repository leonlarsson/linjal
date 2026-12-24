import { useRef, useState } from "react";

import { Button, Popover, Tooltip } from "./kit";
import { type ISeedWord, SeedField } from "./SeedField";

import styles from "./ShuffleButton.module.css";

/** What the Seed field says, wherever it shows. */
export const SEED_HINT =
	"Any word or number. The same one always gives the same pattern, so you can share it or come back to it.";

interface IShuffleButtonProps {
	/** Shuffle, or for every tile of a grid Shuffle all. */
	name?: string;
	/** What it does, in its tooltip. */
	hint: string;
	onShuffle: () => void;
	/** The seed it steps, typed in a popup a right-click opens (one pattern's). */
	seed?: { value: number; onChange: (seed: number) => void; word: ISeedWord };
}

/**
 * Shuffle, which steps the seed: the same settings, arranged anew. With a seed to type, a
 * right-click on it (a long press where that's what a right-click is) opens the Seed field in a
 * popup, a quicker way to a seed than its field among the rest of the settings.
 */
export const ShuffleButton = ({ name = "Shuffle", hint, onShuffle, seed }: IShuffleButtonProps) => {
	const anchor = useRef<HTMLButtonElement>(null);
	const [isTyping, setIsTyping] = useState(false);
	return (
		<>
			<Tooltip label={hint} about={seed && "Right-click to type a seed"}>
				<Button
					ref={anchor}
					size="sm"
					variant="ghost"
					icon="dice"
					onClick={onShuffle}
					onContextMenu={
						seed &&
						((event) => {
							event.preventDefault();
							setIsTyping(true);
						})
					}
				>
					{name}
				</Button>
			</Tooltip>

			{seed && (
				<Popover
					anchor={anchor}
					open={isTyping}
					onOpenChange={setIsTyping}
					label="Seed"
					align="end"
				>
					<div className={styles.seed}>
						<SeedField hint={SEED_HINT} {...seed} />
					</div>
				</Popover>
			)}
		</>
	);
};
