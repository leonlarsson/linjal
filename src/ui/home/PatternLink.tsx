import type { ReactNode } from "react";

import { type IPatternPicture, patternToLink } from "#/editor/patternLink";
import { openPatternPage } from "#/editor/persistence";

import { isPlainClick } from "../plainClick";

interface IPatternLinkProps {
	/** What the generator opens with: made when it's asked for; as it was last without one. */
	picture?: () => IPatternPicture;
	/** Its accessible name, where what's in it isn't that. */
	label?: string;
	className?: string;
	children: ReactNode;
}

/**
 * The way to the pattern generator with a pattern in hand: a real link, so it opens in a tab of
 * its own too, whose plain click leaves without loading the page again. The pattern goes into the
 * address as it's pointed at or pressed, since a page full of them needn't write them all.
 */
export const PatternLink = ({ picture, label, className, children }: IPatternLinkProps) => {
	const linkOf = () => (picture ? patternToLink(picture()) : "");
	const write = (element: HTMLAnchorElement) => {
		const link = linkOf();
		element.href = link ? `/patterns#${link}` : "/patterns";
	};
	return (
		<a
			href="/patterns"
			className={className}
			aria-label={label}
			draggable={false}
			onPointerDown={(event) => write(event.currentTarget)}
			onFocus={(event) => write(event.currentTarget)}
			onClick={(event) => {
				if (isPlainClick(event)) {
					event.preventDefault();
					void openPatternPage(linkOf());
				}
			}}
		>
			{children}
		</a>
	);
};
