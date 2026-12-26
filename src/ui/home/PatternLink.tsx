import type { ReactNode } from "react";

import { takeInHand } from "#/editor/patternInHand";
import { type IPatternPicture, patternToLink } from "#/editor/patternLink";
import { openPatternPage } from "#/editor/persistence";

import { isPlainClick } from "../plainClick";

interface IPatternLinkProps {
	/** What's to hang there, made when it's asked for; without one, whatever does already. */
	picture?: () => IPatternPicture;
	/** Its accessible name, where what's in it isn't that. */
	label?: string;
	className?: string;
	children: ReactNode;
}

/**
 * The way to the patterns' start page, with a pattern to hang on its wall: a real link, whose plain
 * click leaves without loading the page again. In a tab of its own the pattern opens in the
 * generator, since an address can hold one there alone. It goes into the address as it's pointed at
 * or pressed, since a page full of them needn't write them all.
 */
export const PatternLink = ({ picture, label, className, children }: IPatternLinkProps) => {
	const write = (element: HTMLAnchorElement) => {
		if (picture) {
			element.href = `/patterns/generator#${patternToLink(picture())}`;
		}
	};
	return (
		<a
			href={picture ? "/patterns/generator" : "/patterns"}
			className={className}
			aria-label={label}
			draggable={false}
			onPointerDown={(event) => write(event.currentTarget)}
			onFocus={(event) => write(event.currentTarget)}
			onClick={(event) => {
				if (isPlainClick(event)) {
					event.preventDefault();
					if (picture) {
						takeInHand(picture());
					}
					void openPatternPage({ to: "/patterns" });
				}
			}}
		>
			{children}
		</a>
	);
};
