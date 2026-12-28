import { Button as BaseButton } from "@base-ui/react/button";
import type { ReactNode, Ref } from "react";

import { AddressButton } from "./AddressButton";
import { releaseFocusAfterPointerClick } from "./focus";
import { Tooltip } from "./Tooltip";

import styles from "./PictureTile.module.css";

interface IPictureTileProps {
	ref?: Ref<HTMLButtonElement>;
	/** The picture, as wide as the tile and of its own height. */
	children: ReactNode;
	/** The words under it. */
	name: ReactNode;
	/** Shows the picture alone, for many small ones: its name is its tooltip. */
	hidesName?: boolean;
	/** What it does, when it's pointed at, for a name that doesn't say enough alone. */
	about?: string;
	/** What a screen reader says, when that's more than the name. */
	label?: string;
	/** It's the one in hand: pressed, with a thicker outline and a louder name. */
	isPicked: boolean;
	/** For one of a row the arrow keys go along, which Tab stops at once. */
	tabIndex?: number;
	/** Where it has an address of its own: it's a link to that as well. */
	href?: string;
	onPick: () => void;
}

/** One of several things picked by its picture, with its name under it. */
export const PictureTile = ({
	ref,
	children,
	name,
	hidesName,
	about,
	label,
	isPicked,
	href,
	tabIndex,
	onPick,
}: IPictureTileProps) => {
	const tile = {
		ref,
		tabIndex,
		className: styles.tile,
		"aria-label": label ?? (hidesName && typeof name === "string" ? name : undefined),
		"aria-pressed": isPicked,
		children: (
			<>
				<span className={styles.picture}>{children}</span>

				{!hidesName && <span className={styles.name}>{name}</span>}
			</>
		),
	};
	const button = href ? (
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

	return hidesName || about ? (
		<Tooltip label={name} about={about}>
			{button}
		</Tooltip>
	) : (
		button
	);
};
