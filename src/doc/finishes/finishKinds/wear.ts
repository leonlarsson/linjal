import { inPercent } from "#/lib/words";

import { amount, type IFinishKind, PAPER_COLOR, share } from "./kindParts";

export const WEAR_KIND: IFinishKind<"wear"> = {
	name: "Worn ink",
	hint: "Flecks where the ink never took or has worn off, in patches and along the edges.",
	settings: [
		share("amount", "Amount", "How much of the ink is gone."),
		amount("size", "Fleck size", "How large the largest flecks are.", [1, 40, 0.5]),
		share(
			"patchiness",
			"Patchiness",
			"How much the flecks gather in patches: at 0% they lie evenly.",
		),
		share("edges", "Edges", "How much more the picture's edges are worn."),
	],
	colors: [{ path: "color", name: "Paper color", hint: PAPER_COLOR }],
	throws: "Shuffle flecks",
	textOf: ({ amount: gone }) => inPercent(gone),
	startsWith: { amount: 0.25 },
};
