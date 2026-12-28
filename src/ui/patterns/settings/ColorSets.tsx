import { randomColors } from "#/doc/patterns/colors";
import { type IColorSet } from "#/doc/patterns/kinds/kindTypes";
import { colorSetKey } from "#/render/pictures/usePatternPieces";
import { Icon, Tooltip } from "#/ui/kit";

import { ImageCanvas } from "../ImageCanvas";

import { ColorsInRow } from "./ColorsInRow";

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
	/**
	 * What each set does, as a picture by its `colorSetKey()`, shown in its chip in place of the
	 * colors once there is one: drawn just now, or the address of a ready-made one. The chips are
	 * then taller, whether or not there is.
	 */
	pictures?: ReadonlyMap<string, ImageBitmap | string>;
}

/** What a chip shows: the pattern in its colors, or until there's a picture of that the colors alone. */
const Shown = ({ set, picture }: { set: IColorSet; picture?: ImageBitmap | string }) => {
	if (typeof picture === "string") {
		return <img className={styles.picture} src={picture} alt="" draggable={false} />;
	}

	return picture ? (
		<ImageCanvas image={picture} className={styles.picture} />
	) : (
		<ColorsInRow colors={set.colors} />
	);
};

/** Color sets to take whole, each a chip of its colors side by side, six to a row. */
export const ColorSets = ({
	sets,
	colors,
	onPick,
	label,
	hasRandom,
	pictures,
}: IColorSetsProps) => (
	<fieldset
		className={styles.sets}
		aria-label={label}
		data-for-pictures={pictures ? "" : undefined}
	>
		{sets.map((set) => (
			<Tooltip key={set.name} label={set.name}>
				<button
					type="button"
					className={styles.set}
					aria-label={set.name}
					aria-pressed={set.colors.join() === colors.join()}
					onClick={() => onPick(set.colors, set)}
				>
					<Shown set={set} picture={pictures?.get(colorSetKey(set))} />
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
