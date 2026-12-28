import { type CSSProperties, useEffect, useRef, useState } from "react";

import { colorSetsFor, colorsFor } from "#/doc/patterns/colors";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import type { IColorSet } from "#/doc/patterns/kinds/kindTypes";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { ColorSets } from "../patterns/settings/ColorSets";

import styles from "./ColorRow.module.css";

interface IColorRowProps {
	settings: TPatternSettings;
	/** A set taken, or colors made up on the spot. */
	onPick: (set: Pick<IColorSet, "colors" | "landColors">) => void;
}

const isIn = (sets: Pick<IColorSet, "colors">[], colors: string[]) =>
	sets.some((set) => set.colors.join() === colors.join());

/**
 * The sets of colors the pattern can take, in one row that's swiped along: those made for its kind
 * first. Colors no set has (a throw's, a link's) stay at its start while others are tried.
 */
export const ColorRow = ({ settings, onPick }: IColorRowProps) => {
	const row = useRef<HTMLDivElement>(null);
	const { colors, kind } = settings;
	const sets = [...(patternKindOf(kind).colorSets ?? []), ...colorSetsFor(kind)];
	const [own, setOwn] = useState<{ kind: string; colors: string[] } | null>(null);

	if (!isIn(sets, colors) && own?.colors.join() !== colors.join()) {
		setOwn({ kind, colors });
	}

	const shown =
		own?.kind === kind && !isIn(sets, own.colors)
			? [{ name: "Its own colors", colors: own.colors }, ...sets]
			: sets;
	// The set in use is in sight, wherever in the row a throw found it.
	const inUse = colors.join();
	useEffect(() => {
		const box = row.current;
		const chip = box?.querySelector<HTMLElement>('[aria-pressed="true"]');

		if (!box || !chip) {
			return;
		}

		const [around, at] = [box.getBoundingClientRect(), chip.getBoundingClientRect()];

		if (at.left < around.left || at.right > around.right) {
			const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
			box.scrollBy({
				left: (at.left + at.right - around.left - around.right) / 2,
				behavior: isCalm ? "auto" : "smooth",
			});
		}
	}, [inUse, kind]);

	return (
		<div ref={row} className={styles.row} data-tour="colors">
			<div
				className={styles.sets}
				// The die at its end is one more.
				style={{ "--set-columns": shown.length + 1 } as CSSProperties}
			>
				<ColorSets
					sets={shown}
					colors={colors}
					label="Colors"
					hasRandom
					onPick={(picked, set) => onPick(set ?? { colors: colorsFor(kind, picked) })}
				/>
			</div>
		</div>
	);
};
