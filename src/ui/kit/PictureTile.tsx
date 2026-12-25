import { Button as BaseButton } from "@base-ui/react/button";
import type { ReactNode, Ref } from "react";

import { AddressButton } from "./AddressButton";
import { releaseFocusAfterPointerClick } from "./focus";

import styles from "./PictureTile.module.css";

interface IPictureTileProps {
	ref?: Ref<HTMLButtonElement>;
	/** The picture, as wide as the tile and of its own height. */
	children: ReactNode;
	/** The words under it, unless the picture says it all: it then needs a `label`. */
	name?: string;
	/** What a screen reader says, when that's more than the name. */
	label?: string;
	/** It's the one in hand: pressed, with a thicker outline and a louder name. */
	isPicked: boolean;
	/** Where it has an address of its own: it's a link to that as well. */
	href?: string;
	onPick: () => void;
}

/** One of several things picked by its picture, with its name under it. */
export const PictureTile = ({
	ref,
	children,
	name,
	label,
	isPicked,
	href,
	onPick,
}: IPictureTileProps) => {
	const tile = {
		ref,
		className: styles.tile,
		"aria-label": label,
		"aria-pressed": isPicked,
		children: (
			<>
				<span className={styles.picture}>{children}</span>

				{name && <span className={styles.name}>{name}</span>}
			</>
		),
	};
	return href ? (
		<AddressButton {...tile} href={href} onPick={onPick} />
	) : (
		<BaseButton
			{...tile}
			onClick={(event) => {
				onPick();
				releaseFocusAfterPointerClick(event);
			}}
		/>
	);
};
