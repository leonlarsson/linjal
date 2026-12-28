import { type TPattern } from "../patternSchema";

import { clothOf, widthsOf } from "./weaveCloth";
import { caneOf, hexagonalOf } from "./weaveOpen";
import { type IPass } from "./weaveParts";
import { pitchOf, settFor } from "./weavePitch";

/** The smallest size that still brings the strands of a weave closer in this box. */
export const finestWeave = ({ box, weave, variant }: TPattern) => {
	const isOpen = variant === "hexagonal" || variant === "cane";
	const widths = isOpen ? 1 : widthsOf([settFor(weave, 0), settFor(weave, 1)]);

	return pitchOf({ box, weave, size: 0 }, widths);
};

export const passesOf = (options: TPattern): IPass[] =>
	options.variant === "hexagonal"
		? hexagonalOf(options)
		: options.variant === "cane"
			? caneOf(options)
			: clothOf(options);
