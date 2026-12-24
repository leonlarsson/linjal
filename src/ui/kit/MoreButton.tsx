import { Button as BaseButton } from "@base-ui/react/button";

import { releaseFocusAfterPointerClick } from "./focus";
import { Icon } from "./Icon";

import styles from "./MoreButton.module.css";

interface IMoreButtonProps {
	/** What there's more of, after More of and Less of: "Bubbles", "the lines". */
	of: string;
	isOpen: boolean;
	onChange: (isOpen: boolean) => void;
}

/**
 * At the end of a group, the way to the settings of it used less often, and back: they show among
 * the others, each where it belongs (`useKeptOpen()` remembers it). Where they're a block of their
 * own under the rest, `More` is that.
 */
export const MoreButton = ({ of, isOpen, onChange }: IMoreButtonProps) => (
	<BaseButton
		className={styles.more}
		aria-expanded={isOpen}
		onClick={(event) => {
			onChange(!isOpen);
			releaseFocusAfterPointerClick(event);
		}}
	>
		<span className={styles.words}>{`${isOpen ? "Less" : "More"} of ${of}`}</span>

		<Icon name={isOpen ? "chevronUp" : "chevronDown"} size={12} />
	</BaseButton>
);
