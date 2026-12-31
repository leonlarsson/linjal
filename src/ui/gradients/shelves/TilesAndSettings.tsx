import { type ReactNode, useEffect, useRef } from "react";

import styles from "./Shelves.module.css";

interface ITilesAndSettingsProps {
	/** What there is to pick from. */
	label: string;
	children: ReactNode;
	/** Which of the tiles is in hand, or -1. */
	inHand: number;
	/** What there is to set on that one. */
	settings: ReactNode;
}

/** Tiles to pick from, and what the one in hand is set to: beside them, or under them on a phone. */
export const TilesAndSettings = ({ label, children, inHand, settings }: ITilesAndSettingsProps) => {
	const tiles = useRef<HTMLFieldSetElement>(null);
	useEffect(() => {
		// The settings take room from the tiles, which may be where it was.
		tiles.current?.children[inHand]?.scrollIntoView({ block: "nearest" });
	}, [inHand]);

	return (
		<div className={styles.effects}>
			<fieldset ref={tiles} className={styles.tiles} aria-label={label}>
				{children}
			</fieldset>

			{settings && <div className={styles.inHand}>{settings}</div>}
		</div>
	);
};
