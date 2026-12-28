import { Button as BaseButton } from "@base-ui/react/button";
import type { ReactNode, Ref } from "react";

import { AddressButton } from "./AddressButton";
import { releaseFocusAfterPointerClick } from "./focus";
import { Tooltip } from "./Tooltip";

import styles from "./PictureTile.module.css";

interface IPictureTileProps {
	ref?: Ref<HTMLButtonElement>;
	children: ReactNode;
	name: ReactNode;
	hidesName?: boolean;
	/** What it does, when it's pointed at, for a name that doesn't say enough alone. */
	about?: string;
	/** What a screen reader says, when that's more than the name. */
	label?: string;
	isPicked: boolean;
	tabIndex?: number;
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
