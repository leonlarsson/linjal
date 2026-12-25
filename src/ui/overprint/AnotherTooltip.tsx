import { formatForDisplay } from "@tanstack/react-hotkeys";
import type { ReactElement } from "react";

import { Tooltip } from "../kit";

interface IAnotherTooltipProps {
	/** An ink is held, and stays through it. */
	isAnyHeld: boolean;
	children: ReactElement;
}

/** What Another does, on its button at the table and on the wall. */
export const AnotherTooltip = ({ isAnyHeld, children }: IAnotherTooltipProps) => (
	<Tooltip
		label="A whole new print"
		shortcut={formatForDisplay("R")}
		about={
			isAnyHeld
				? "New patterns and inks round the ones you hold."
				: "New patterns, inks and paper. To keep an ink, hold it first."
		}
	>
		{children}
	</Tooltip>
);
