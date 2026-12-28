import { type IBounds } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { throwOfId } from "../shared/shares";

import { type TFinish, type TWeave } from "./weaveParts";
import { ofStrand, SALT, settOfStripes, stripesFor, type TWeaveStripe } from "./weaveStripes";

/**
 * Where a Weave's strands are, before any of it is drawn.
 * Each way they run is a **lay**, and where a strand is on top of those it crosses is a **float**.
 * `passesOf()` says in which order they're drawn so that every crossing comes out.
 */

/** No finer than this many crossings, however small the strands are asked for. */
const MOST_CROSSINGS = 26000;

/** How much of each step a strand takes to turn into its next color. */
export const TURN_LENGTH = 0.65;

/** How much narrower than its place a strand is woven by hand, in a few steps so many are alike. */
const handWidth = (stray: number, seed: number, lay: number, index: number) =>
	1 - stray * stray * 0.62 * (Math.floor(ofStrand(seed, SALT.width + lay, index) * 6) / 5);

/** What a px of a picture of 1920 × 1080 comes to in one of this size. */
export const desktopPxOf = ({ minX, minY, maxX, maxY }: IBounds) =>
	Math.sqrt(((maxX - minX) * (maxY - minY)) / (1920 * 1080)) || 1;

/** The stripes the strands of a sort lie in, or null while they're dealt. */
export const settFor = (weave: TWeave, sort: number) => {
	const listed = stripesFor(weave, sort);

	return listed && settOfStripes(listed);
};

export const pitchOf = (
	{ box, size, weave }: Pick<TPattern, "box" | "size" | "weave">,
	widths = 1,
) => {
	const area = (box.maxX - box.minX) * (box.maxY - box.minY);

	return Math.max(size, Math.sqrt(area / weave.weftScale / widths / MOST_CROSSINGS), 2);
};

export const spunAs = (
	{ weave, seed, stray }: TPattern,
	{ sort, layIndex, index }: { sort: number; layIndex: number; index: number },
	stripe: TWeaveStripe | undefined,
): { finish: TFinish | null; widthShare: number } => {
	const wovenBy = (by: number) => handWidth(by, seed, layIndex, index);

	if (stripe?.finish.enabled) {
		const { enabled, ...finish } = stripe.finish;
		const { endRoundness } = weave;

		return { finish: { ...finish, endRoundness }, widthShare: wovenBy(stray) };
	}

	const other = weave.finishes
		.filter(
			({ id, share, strands }) =>
				(strands === "both" || strands === (sort === 0 ? "warp" : "weft")) &&
				ofStrand(seed, SALT.finish + (throwOfId(id) * 16 + layIndex) * 100, index) < share,
		)
		.at(-1);

	if (!other) {
		return { finish: null, widthShare: wovenBy(stray) };
	}

	const { roundness, gloss, fiberCount, endRoundness } = other;

	return {
		finish: { roundness, gloss, fiberCount, endRoundness },
		widthShare: other.widthShare * wovenBy(other.stray),
	};
};

/** The strands of a lay from one side of the picture to the other, `spacing` apart, the middle one's index 0. */
export const strandsAcross = <T>(
	reach: number,
	spacing: number,
	strandAt: (index: number) => T,
) => {
	const outmost = Math.ceil(reach / spacing + 1);

	return Array.from({ length: outmost * 2 + 1 }, (_, n) => strandAt(n - outmost));
};
