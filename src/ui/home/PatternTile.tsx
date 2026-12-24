import type { CSSProperties, ReactNode, Ref } from "react";

import type { IPatternPicture } from "#/editor/patternLink";
import { lightnessOf } from "#/lib/color";

import { Icon } from "../kit";

import { PatternLink } from "./PatternLink";

import styles from "./PatternTile.module.css";

/** The ground under a tile and the ink on it, of whatever it shows. */
export interface ITileColors {
	ground: string;
	ink: string;
}

/** For a line's pattern: the darkest of its colors under the lightest. */
export const tileColorsOf = (colors: string[]): ITileColors => {
	const byLight = [...colors].sort((a, b) => lightnessOf(a) - lightnessOf(b));
	return { ground: byLight[0], ink: byLight[byLight.length - 1] };
};

interface IPatternTileProps extends ITileColors {
	/** The place its picture fills, to be measured. */
	placeRef: Ref<HTMLSpanElement>;
	name: string;
	/** Beside the others, over all their rows. */
	isLarge?: boolean;
	/** What a press opens. */
	picture: () => IPatternPicture;
	/** A button of its own in its corner, beside the link and not in it. */
	corner?: ReactNode;
	children: ReactNode;
}

/** A pattern as a picture to press, its name along its foot: it opens in the generator as it is here. */
export const PatternTile = ({
	placeRef,
	name,
	isLarge,
	ground,
	ink,
	picture,
	corner,
	children,
}: IPatternTileProps) => (
	<li
		className={styles.tile}
		data-large={isLarge || undefined}
		style={{ "--ground": ground, "--ink": ink } as CSSProperties}
	>
		<PatternLink
			className={styles.link}
			label={`Open ${name} in pattern generator`}
			picture={picture}
		>
			<span ref={placeRef} className={styles.place}>
				{children}
			</span>

			<span className={styles.name}>
				{name}

				<Icon name="chevronRight" size={14} />
			</span>
		</PatternLink>

		{corner && <div className={styles.corner}>{corner}</div>}
	</li>
);
