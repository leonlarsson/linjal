import type { IColorSet } from "#/doc/patterns";
import type { IKeptSets } from "#/lib/keptLook";

import { Tooltip } from "../kit";

import { bandsOf } from "./tones";

import styles from "./ColorStrip.module.css";

/** How each set is painted on a wall. Only the one in use looks any different from the rest. */
export const stripOf = (sets: IColorSet[], inUse: string[], wall: string): IKeptSets => ({
	strip: sets.map(({ colors }) => bandsOf(colors, wall)),
	inUse: sets.findIndex(({ colors }) => colors.join() === inUse.join()),
});

interface IColorStripProps {
	sets: IColorSet[];
	painted: IKeptSets;
	isHidden: boolean;
	onPick: (set: IColorSet) => void;
}

/** The sets as one strip of paint beside the print, the one in use standing up out of it. */
export const ColorStrip = ({
	sets,
	painted: { strip, inUse },
	isHidden,
	onPick,
}: IColorStripProps) => (
	<fieldset className={styles.strip} aria-label="Colors" hidden={isHidden} suppressHydrationWarning>
		{strip.map(([loud, far], place) => {
			const set = sets[place];
			return (
				// By its place: a script may have painted what's there before the page knows of it (`lib/keptLook.ts`).
				// biome-ignore lint/suspicious/noArrayIndexKey: a place is painted anew, never moved
				<Tooltip key={place} label={set.name}>
					<button
						type="button"
						className={styles.set}
						aria-label={set.name}
						aria-pressed={place === inUse}
						onClick={() => onPick(set)}
						suppressHydrationWarning
					>
						<span className={styles.paint} data-paint>
							<span style={{ background: loud }} suppressHydrationWarning />

							<span style={{ background: far }} suppressHydrationWarning />
						</span>
					</button>
				</Tooltip>
			);
		})}
	</fieldset>
);
