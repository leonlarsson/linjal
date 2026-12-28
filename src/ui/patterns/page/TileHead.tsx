import { Button, Tooltip } from "#/ui/kit";

import styles from "../PatternPage.module.css";

interface ITileHeadProps {
	index: number;
	/** Whether it's been given a pattern of its own instead of the grid's throw. */
	hasOwn: boolean;
	onBack: () => void;
	onUseAlone: () => void;
	onBackToRandom: () => void;
}

/** Which of a grid's tiles is worked on, and what can be done with it whole. */
export const TileHead = ({ index, hasOwn, onBack, onUseAlone, onBackToRandom }: ITileHeadProps) => (
	<>
		<div className={styles.tile}>
			<span className={styles.tileName}>Tile {index + 1}</span>

			<Button size="sm" icon="chevronLeft" onClick={onBack}>
				Back
			</Button>
		</div>

		<div className={styles.tileActions}>
			<Tooltip label="Makes this the one pattern, filling the whole picture. The grid is kept: Shows brings it back.">
				<Button size="sm" icon="maximize" block onClick={onUseAlone}>
					Use alone
				</Button>
			</Tooltip>

			<Button size="sm" icon="undo" block disabled={!hasOwn} onClick={onBackToRandom}>
				Back to random
			</Button>
		</div>
	</>
);
