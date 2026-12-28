import { amount, type IFinishKind, PAPER_COLOR, share } from "./kindParts";

export const FOLDS_KIND: IFinishKind<"folds"> = {
	name: "Folds",
	hint: "The paper has been folded and laid flat again.",
	settings: [
		share("strength", "Strength", "How deep the creases are."),
		amount("columns", "Across", "How many panels it was folded into, across.", [1, 8, 1]),
		amount("rows", "Down", "How many panels it was folded into, down.", [1, 8, 1]),
		share("wear", "Cracks", "How much of the ink has cracked off along the creases."),
	],
	colors: [{ path: "color", name: "Paper color", hint: PAPER_COLOR }],
	throws: "Shuffle cracks",
	textOf: ({ columns, rows }) => `${columns} × ${rows}`,
};
