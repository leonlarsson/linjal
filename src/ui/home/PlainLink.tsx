import type { ComponentPropsWithRef } from "react";

import { isPlainClick } from "../shell/plainClick";

interface IPlainLinkProps extends Omit<ComponentPropsWithRef<"a">, "href" | "onClick"> {
	href: string;
	/** Its accessible name, where what's in it isn't that. */
	label?: string;
	/** What a plain click does instead of going there. */
	onOpen: () => void;
}

/**
 * A real link to something this page can also open by itself, without loading another page.
 * So it opens in a tab of its own too, and a search engine finds where it leads.
 */
export const PlainLink = ({ href, label, onOpen, ...ofLink }: IPlainLinkProps) => (
	<a
		{...ofLink}
		href={href}
		aria-label={label}
		draggable={false}
		onClick={(event) => {
			if (isPlainClick(event)) {
				event.preventDefault();
				onOpen();
			}
		}}
	/>
);
