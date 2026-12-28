import { type IColorSet } from "#/doc/patterns/kinds/kindTypes";
import type { IKeptSets } from "#/lib/keptLook";

import { Tooltip } from "../kit";

import { bandsOf, distanceOf, TOLD_APART } from "./tones";

import styles from "./ColorStrip.module.css";

/** The two as one color where the other is the wall's own, so what stands on the strip doesn't float over it. */
const standingOn = (wall: string, [loud, beside]: [string, string]): [string, string] => {
	const isSeen = (color: string) => distanceOf(color, wall) >= TOLD_APART;

	return [isSeen(loud) ? loud : beside, isSeen(beside) ? beside : loud];
};

/** How each set is painted: the same whichever is picked, but for the one in use on its own wall. */
export const stripOf = (sets: IColorSet[], colorsInUse: string[], wall: string): IKeptSets => {
	const inUse = sets.findIndex(({ colors }) => colors.join() === colorsInUse.join());

	return {
		strip: sets.map(({ colors }, place) =>
			place === inUse ? standingOn(wall, bandsOf(colors)) : bandsOf(colors),
		),
		inUse,
	};
};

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
