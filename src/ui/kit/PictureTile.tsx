import { Button as BaseButton } from "@base-ui/react/button";
import type { ReactNode, Ref } from "react";

import { releaseFocusAfterPointerClick } from "./focus";

import styles from "./PictureTile.module.css";

interface IPictureTileProps {
	ref?: Ref<HTMLElement>;
	/** The picture, as wide as the tile and of its own height. */
	children: ReactNode;
	/** The words under it. */
	name: string;
	/** What a screen reader says, when that's more than the name. */
	label?: string;
	/** It's the one in hand: pressed, with a thicker outline and a louder name. */
	isPicked: boolean;
	onPick: () => void;
	/**
	 * A page of its own, for a thing that has one: the tile is then a real link there, so the
	 * browser's menu copies its address or opens it in a tab, as Ctrl and the middle button do. A
	 * plain click still only picks it, so it's called a button all the same.
	 */
	href?: string;
}

/** One of several things picked by its picture, with its name under it. */
export const PictureTile = ({
	ref,
	children,
	name,
	label,
	isPicked,
	onPick,
	href,
}: IPictureTileProps) => (
	<BaseButton
		ref={ref}
		className={styles.tile}
		aria-label={label}
		aria-pressed={isPicked}
		nativeButton={href === undefined}
		// biome-ignore lint/a11y/useAnchorContent: the tile's picture and name go inside it
		render={href === undefined ? undefined : <a href={href} draggable={false} />}
		onClick={(event) => {
			if (href !== undefined) {
				if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
					return;
				}
				event.preventDefault();
			}
			onPick();
			releaseFocusAfterPointerClick(event);
		}}
	>
		<span className={styles.picture}>{children}</span>

		<span className={styles.name}>{name}</span>
	</BaseButton>
);
