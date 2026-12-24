import { useRef } from "react";

import { colorSetsFor, type IColorSet, patternKindOf } from "#/doc/patterns";
import type { TPatternSettings } from "#/editor/patterns";
import { useColorSetPictures } from "#/render/usePatternPieces";

import { ColorSets } from "./ColorSets";
import { useIsNear } from "./useIsNear";

import styles from "./PatternColorSets.module.css";

/** How large a set's picture is drawn, in pixels: about twice what its chip shows it at. */
const PICTURE = { width: 120, height: 75 };

/** Two rows show until all of them are asked for: with sets of the kind's own, a row of each. */
const IN_ROW = 5;

/** How many sets there are for a kind: its own, and those any pattern takes. */
export const colorSetCountOf = (kind: TPatternSettings["kind"]) =>
	(patternKindOf(kind).colorSets?.length ?? 0) + colorSetsFor(kind).length;

/** The first few sets, with the one in use always among them. */
const fewOf = (sets: IColorSet[], count: number, isInUse: (set: IColorSet) => boolean) => {
	const few = sets.slice(0, count);
	const inUse = sets.find(isInUse);
	return inUse && !few.includes(inUse) ? [...few.slice(0, -1), inUse] : few;
};

interface IPatternColorSetsProps {
	/** The pattern at rest, which each set is shown on. */
	settings: TPatternSettings;
	/** The colors in use just now. */
	colors: string[];
	pictureSize: { width: number; height: number };
	/** Every set, not only two rows. */
	isAll: boolean;
	onPick: (set: IColorSet) => void;
}

/** The sets of colors a pattern can take, each as the pattern in hand in those colors. */
export const PatternColorSets = ({
	settings,
	colors,
	pictureSize,
	isAll,
	onPick,
}: IPatternColorSetsProps) => {
	const element = useRef<HTMLDivElement>(null);
	const kind = patternKindOf(settings.kind);
	const isInUse = (set: IColorSet) => set.colors.join() === colors.join();
	const made = kind.colorSets ?? [];
	const any = colorSetsFor(kind.id);
	// Colors no set has (a link's, or picked one by one) are shown first, as what they are.
	const yours = [...made, ...any].some(isInUse) ? [] : [{ name: "Your colors", colors }];
	const madeShown = isAll ? made : fewOf(made, IN_ROW, isInUse);
	const anyShown = isAll
		? [...yours, ...any]
		: fewOf([...yours, ...any], made.length > 0 ? IN_ROW : 2 * IN_ROW, isInUse);
	const pictures = useColorSetPictures(
		settings,
		[...madeShown, ...anyShown],
		pictureSize,
		PICTURE,
		useIsNear(element),
	);
	const pick = (_: string[], set?: IColorSet) => {
		if (set && !yours.includes(set)) {
			onPick(set);
		}
	};
	return (
		<div ref={element} className={styles.sets}>
			{/* The colors this kind was made for come first, and what any kind takes after. */}
			{made.length > 0 && (
				<>
					<span className={styles.name}>Color sets made for {kind.name}</span>

					<ColorSets
						sets={madeShown}
						colors={colors}
						label={`Color sets made for ${kind.name}`}
						onPick={pick}
						pictures={pictures}
					/>
				</>
			)}

			<span className={styles.name}>
				{made.length > 0 ? "Color sets for any pattern" : "Color set"}
			</span>

			<ColorSets
				sets={anyShown}
				colors={colors}
				label={made.length > 0 ? "Color sets for any pattern" : "Color set"}
				onPick={pick}
				pictures={pictures}
			/>
		</div>
	);
};
