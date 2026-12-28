import { createContext, useContext } from "react";

/**
 * What a field says about itself in a tooltip (its hint), handed to the controls in it: someone who
 * has the page read out hears it with the control, where others point at its label.
 */
export const DescriptionContext = createContext<string | undefined>(undefined);

/** The units shown after a number, as they're said. */
const UNITS: Record<string, string> = {
	px: "pixels",
	"%": "percent",
	"°": "degrees",
	s: "seconds",
	"×": "times",
};

/** What's read out after a control's name and value: its unit, then its field's hint. */
export const useDescription = (unit?: string) => {
	const hint = useContext(DescriptionContext);
	const said = unit && (UNITS[unit] ?? unit);

	return said && hint ? `${said}. ${hint}` : (said ?? hint);
};
