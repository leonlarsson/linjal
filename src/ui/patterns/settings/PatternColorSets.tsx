import { useRef } from "react";

import { colorSetsFor, colorsFor } from "#/doc/patterns/colors";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import type { IColorSet } from "#/doc/patterns/kinds/kindTypes";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { useColorSetPictures } from "#/render/pictures/usePatternPieces";
import { useIsNear } from "#/ui/shell/useIsNear";

import { ColorSets } from "./ColorSets";

import styles from "./PatternColorSets.module.css";

/** How large a set's picture is drawn, in pixels: about twice what its chip shows it at. */
const PICTURE = { width: 96, height: 60 };

interface IPatternColorSetsProps {
	/** The pattern at rest, which each set is shown on. */
	settings: TPatternSettings;
	/** The colors in use just now. */
	colors: string[];
	pictureSize: { width: number; height: number };
	/** A set taken, or colors made up on the spot, which are no set's. */
	onPick: (colors: string[], set?: IColorSet) => void;
}

/** The sets of colors a pattern can take, each as the pattern in hand in those colors. */
export const PatternColorSets = ({
	settings,
	colors,
	pictureSize,
	onPick,
}: IPatternColorSetsProps) => {
	const element = useRef<HTMLDivElement>(null);
	const kind = patternKindOf(settings.kind);
	const own = kind.colorSets ?? [];
	const any = colorSetsFor(kind.id);
	const pictures = useColorSetPictures(
		settings,
		[...own, ...any],
		pictureSize,
		PICTURE,
		useIsNear(element),
	);

	return (
		<div ref={element} className={styles.sets}>
			<span className={styles.name}>
				{own.length > 0 ? `Color sets made for ${kind.name}` : "Color set"}
			</span>

			{/* The colors this kind was made for come first, and what any kind takes after. */}
			{own.length > 0 && (
				<>
					<ColorSets
						sets={own}
						colors={colors}
						label={`Made for ${kind.name}`}
						onPick={onPick}
						pictures={pictures}
					/>

					<span className={styles.name}>Color sets for any pattern</span>
				</>
			)}

			<ColorSets
				sets={any}
				colors={colors}
				// Colors made up on the spot are put in the kind's own order, as a set is.
				onPick={(picked, set) => onPick(set ? picked : colorsFor(kind.id, picked), set)}
				hasRandom
				pictures={pictures}
			/>
		</div>
	);
};
