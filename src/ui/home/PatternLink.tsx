import type { ReactNode } from "react";

import { type IPatternsPlace, openPatternPage } from "#/editor/keeping/patternsPlace";
import { sizeOfThrow } from "#/editor/patterns/firstPatterns";
import { type IPatternPicture, patternToLink } from "#/editor/patterns/patternLink";

import { isPlainClick } from "../shell/plainClick";

interface IPatternLinkProps {
	/** Where it leads without a picture. */
	to?: IPatternsPlace["to"];
	/** What the generator opens with, made when it's asked for. */
	picture?: () => IPatternPicture;
	/** Its accessible name, where what's in it isn't that. */
	label?: string;
	className?: string;
	children: ReactNode;
}

/**
 * The way to the pattern generator with a pattern in hand, or to one of the patterns pages: a real link.
 * So it opens in a tab of its own too, whose plain click leaves without loading the page again.
 * The pattern goes into the address as it's pointed at or pressed.
 */
export const PatternLink = ({
	to = "/patterns",
	picture,
	label,
	className,
	children,
}: IPatternLinkProps) => {
	const placeOf = (): IPatternsPlace => {
		if (!picture) {
			return { to };
		}

		const shown = picture();

		return {
			to: "/patterns/generator",
			link: patternToLink({ ...shown, ...sizeOfThrow(shown) }),
		};
	};
	const write = (element: HTMLAnchorElement) => {
		const place = placeOf();
		element.href = place.link ? `${place.to}#${place.link}` : place.to;
	};

	return (
		<a
			href={picture ? "/patterns/generator" : to}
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
