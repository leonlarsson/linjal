import type { ReactNode } from "react";

import { type IPatternsPlace, openPatternPage } from "#/editor/keeping/persistence";
import { sizeOfThrow } from "#/editor/patterns/firstPatterns";
import { type IPatternPicture, patternToLink } from "#/editor/patterns/patternLink";

import { isPlainClick } from "../shell/plainClick";

interface IPatternLinkProps {
	/** What the generator opens with, made when it's asked for; the patterns' start page without one. */
	picture?: () => IPatternPicture;
	/** Its accessible name, where what's in it isn't that. */
	label?: string;
	className?: string;
	children: ReactNode;
}

/**
 * The way to the pattern generator with a pattern in hand, or to the patterns' start page: a real
 * link, so it opens in a tab of its own too, whose plain click leaves without loading the page
 * again. The pattern goes into the address as it's pointed at or pressed, since a page full of them
 * needn't write them all; on a phone it's one of a phone's shape.
 */
export const PatternLink = ({ picture, label, className, children }: IPatternLinkProps) => {
	const placeOf = (): IPatternsPlace => {
		if (!picture) {
			return { to: "/patterns" };
		}

		const shown = picture();

		return {
			to: "/patterns/generator",
			link: patternToLink({ ...shown, ...sizeOfThrow(shown) }),
		};
	};
	const write = (element: HTMLAnchorElement) => {
		const { to, link } = placeOf();
		element.href = link ? `${to}#${link}` : to;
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
					void openPatternPage(placeOf());
				}
			}}
		>
			{children}
		</a>
	);
};
