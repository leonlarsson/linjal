import { type IBounds, lerp, type TVec } from "#/lib/math";

import { type IPart } from "../parts";

/** The motions that bring a drawing in, and take it out again before the loop ends. */

/** How lively a part can be: a small thing hops and spins, a large one would make the page lurch. */
export const nimbleness = (part: IPart) => lerp(1, 0.3, Math.min(part.bulk * 2.2, 1));

export const leaning = (part: IPart) => 1 - Math.min(part.bulk * 5, 1);

export const foot = (part: IPart): TVec => [part.middle[0], part.box.maxY];

export const cornersOf = ({ minX, minY, maxX, maxY }: IBounds): TVec[] => [
	[minX, minY],
	[maxX, minY],
	[maxX, maxY],
	[minX, maxY],
];
