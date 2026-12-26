import { Button as BaseButton } from "@base-ui/react/button";
import type { ComponentPropsWithRef } from "react";

import { releaseFocusAfterPointerClick } from "./focus";
import { Icon } from "./Icon";

import styles from "./TitleButton.module.css";

type TPassedDownProps = Omit<
	ComponentPropsWithRef<"button">,
	"children" | "className" | "disabled" | "onClick" | "style" | "type"
>;

interface ITitleButtonProps extends TPassedDownProps {
	/** What it says, large: what's in hand. */
	title: string;
	/** The small words over it: what kind of thing that is. */
	about: string;
	/** Whether what it opens is open. */
	isOpen: boolean;
	onClick: () => void;
}

/** The name of what's in hand, in a bar of few things, which opens the choice of another. */
export const TitleButton = ({
	title,
	about,
	isOpen,
	onClick,
	...passedDown
}: ITitleButtonProps) => (
	<BaseButton
		{...passedDown}
		className={styles.button}
		aria-expanded={isOpen}
		onClick={(event) => {
			onClick();
			releaseFocusAfterPointerClick(event);
		}}
	>
		<span className={styles.about}>{about}</span>

		<span className={styles.title}>
			<span className={styles.name}>{title}</span>

			<Icon name={isOpen ? "chevronUp" : "chevronDown"} size={16} />
		</span>
	</BaseButton>
);
