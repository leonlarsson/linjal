import { Button as BaseButton } from "@base-ui/react/button";
import type { ComponentPropsWithRef } from "react";

import { isPlainClick } from "../shell/plainClick";

import { releaseFocusAfterPointerClick } from "./focus";

interface IAddressButtonProps
	extends Omit<ComponentPropsWithRef<"button">, "onClick" | "type" | "disabled"> {
	/** The address of what it picks. */
	href: string;
	onPick: () => void;
}

/**
 * A button that picks something with an address of its own, and is a link to it as well: a click
 * picks it, while a right click or a long press copies the link, and a click with Ctrl or the
 * middle button opens it in a tab, all of them the browser's own doing.
 */
export const AddressButton = ({ href, onPick, children, ...passedDown }: IAddressButtonProps) => (
	<BaseButton
		{...passedDown}
		nativeButton={false}
		render={
			<a href={href} draggable={false}>
				{children}
			</a>
		}
		onClick={(event) => {
			if (isPlainClick(event)) {
				event.preventDefault();
				onPick();
				releaseFocusAfterPointerClick(event);
			}
		}}
	/>
);
