import { type IColorSet, randomColors } from "#/doc/patterns";

import { Icon, Tooltip } from "./kit";

import styles from "./ColorSets.module.css";

interface IColorSetsProps {
	sets: IColorSet[];
	/** The colors in use: a set that's just these is shown pressed. */
	colors: string[];
	/** A set taken, or colors made up on the spot, which are no set's. */
	onPick: (colors: string[], set?: IColorSet) => void;
	/** Names them as a group of their own, where there's more than one. */
	label?: string;
	/** Ends on a throw of the dice: colors made up on the spot that go together. */
	hasRandom?: boolean;
}

/** Color sets to take whole, each a chip of its colors side by side, six to a row. */
export const ColorSets = ({ sets, colors, onPick, label, hasRandom }: IColorSetsProps) => (
	<fieldset className={styles.sets} aria-label={label}>
		{sets.map((set) => (
			<Tooltip key={set.name} label={set.name}>
				<button
					type="button"
					className={styles.set}
					aria-label={set.name}
					aria-pressed={set.colors.join() === colors.join()}
					onClick={() => onPick(set.colors, set)}
				>
					{set.colors.map((color) => (
						<span key={color} style={{ background: color }} />
					))}
				</button>
			</Tooltip>
		))}

		{hasRandom && (
			<Tooltip label="Random colors">
				<button
					type="button"
					className={`${styles.set} ${styles.dice}`}
					aria-label="Random colors"
					onClick={() => onPick(randomColors(Math.floor(Math.random() * 1e9)))}
				>
					<Icon name="dice" size={12} />
				</button>
			</Tooltip>
		)}
	</fieldset>
);
