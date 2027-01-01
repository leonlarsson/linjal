import type { ReactNode } from "react";

import { type IPatternsPlace, openPatternPage } from "#/editor/keeping/patternsPlace";

import { isPlainClick } from "../shell/plainClick";

interface IPatternLinkProps {
	to?: IPatternsPlace["to"];
	className?: string;
	children: ReactNode;
}

/**
 * The way to one of the patterns pages: a real link, so it opens in a tab of its own too.
 * A plain click leaves without loading the page again.
 */
export const PatternLink = ({ to = "/patterns", className, children }: IPatternLinkProps) => (
	<a
		href={to}
		className={className}
		draggable={false}
		onClick={(event) => {
			if (isPlainClick(event)) {
				event.preventDefault();
				void openPatternPage({ to });
			}
		}}
	>
		{children}
	</a>
);
