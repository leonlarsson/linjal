import { Button as BaseButton } from "@base-ui/react/button";
import type { ReactNode, Ref } from "react";

import { releaseFocusAfterPointerClick } from "./focus";
import { Tooltip } from "./Tooltip";

import styles from "./PictureTile.module.css";

interface IPictureTileProps {
	ref?: Ref<HTMLButtonElement>;
	/** The picture, as wide as the tile and of its own height. */
	children: ReactNode;
	/** The words under it. */
	name: string;
	/** Its name is its tooltip instead, where the picture says it all. */
	isNameless?: boolean;
	/** What it is, in its tooltip. */
	hint?: string;
	/** What a screen reader says, when that's more than the name. */
	label?: string;
	/** It's the one in hand: pressed, with a thicker outline and a louder name. */
	isPicked: boolean;
	onPick: () => void;
}

/** One of several things picked by its picture, with its name under it. */
export const PictureTile = ({
	ref,
	children,
	name,
	isNameless = false,
	hint,
	label,
	isPicked,
	onPick,
}: IPictureTileProps) => {
	const tile = (
		<BaseButton
			ref={ref}
			className={styles.tile}
			aria-label={label ?? (isNameless ? name : undefined)}
			aria-pressed={isPicked}
			onClick={(event) => {
				onPick();
				releaseFocusAfterPointerClick(event);
			}}
		>
			<span className={styles.picture}>{children}</span>

			{!isNameless && <span className={styles.name}>{name}</span>}
		</BaseButton>
	);
	return hint || isNameless ? <Tooltip label={hint ?? name}>{tile}</Tooltip> : tile;
};
