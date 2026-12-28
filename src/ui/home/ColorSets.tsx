import { DRAWING_COLOR_SETS } from "#/editor/patterns/drawnLines";

import { Tooltip } from "../kit";
import { ColorsInRow } from "../patterns/settings/ColorsInRow";

import styles from "./ColorSets.module.css";

interface IColorSetsProps {
	/** The place in the list of the one in use. */
	value: number;
	onChange: (value: number) => void;
}

/** The sets of colors to draw in, on the drawing. */
export const ColorSets = ({ value, onChange }: IColorSetsProps) => (
	<fieldset className={styles.sets} aria-label="Colors of your lines">
		{DRAWING_COLOR_SETS.map((one, i) => (
			<Tooltip key={one.name} label={one.name} about="Draw in these colors">
				<button
					type="button"
					className={styles.set}
					aria-label={`Colors: ${one.name}`}
					aria-pressed={i === value}
					onClick={() => onChange(i)}
				>
					<ColorsInRow colors={one.colors.slice(1, 4)} />
				</button>
			</Tooltip>
		))}
	</fieldset>
);
