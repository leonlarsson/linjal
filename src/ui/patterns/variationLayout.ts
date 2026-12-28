/**
 * Where the pattern in hand and its six variations go in the room there is: the one in hand in
 * the middle and clearly the largest, the six round it, as large as that lets them be.
 */

interface ISize {
	width: number;
	height: number;
}

export interface IPlaceOnStage extends ISize {
	left: number;
	top: number;
}

export interface IVariationLayout {
	inHand: IPlaceOnStage;
	/** The close three, then the three further off. */
	six: IPlaceOnStage[];
	/**
	 * Where what was in hand before goes, small, at the left of all of it, and what was gone back
	 * from at the right, the nearest step first. Room is kept for them in any window but a narrow
	 * one, as on a phone, where they're empty.
	 */
	earlier: IPlaceOnStage[];
	later: IPlaceOnStage[];
}

/** The words over a run of what was in hand before. */
export const RUN_LABEL_HEIGHT = 18;
/** How long their longer side is, at least and at most, and how many are at a side. */
const RUN_SIDES = { least: 56, kept: 84, most: 104 };
export const MOST_IN_RUN = 4;
const RUN_GAP = 8;

/** How many times as wide as the others the one in hand is, at least and at most. */
const LEAST_LARGER = 1.5;
const MOST_LARGER = 2.4;
/** A room narrower than this is a phone's. */
const NARROW = 600;
/** A room narrower than this is too narrow to keep any of it for what was in hand before. */
const LEAST_FOR_RUNS = 660;
/** The room between two, and for the words under each. */
const GAPS = { roomy: 16, tight: 8 };
export const CAPTION_HEIGHT = 20;

interface IPlan {
	/** How many are side by side, and one over the other, beside or over and under the one in hand. */
	across: number;
	down: number;
	/** `over`: rows over and under it. `sides`: a column at each side. `under`: all under it. */
	kind: "over" | "sides" | "under";
}

const PLANS: IPlan[] = [
	{ kind: "over", across: 3, down: 2 },
	{ kind: "sides", across: 2, down: 3 },
	{ kind: "under", across: 2, down: 3 },
	{ kind: "under", across: 3, down: 2 },
];

/**
 * The two runs, up and down beside the middle of the one in hand: from `edge` out, what lies
 * nearest them, and no taller than `tallest`. None where there's no room to spare for them.
 */
const runsBeside = (
	room: ISize,
	inHand: IPlaceOnStage,
	{ edge, tallest, gap, margin }: { edge: number; tallest: number; gap: number; margin: number },
): Pick<IVariationLayout, "earlier" | "later"> => {
	const shape = inHand.width / inHand.height;
	/** How tall each is with this many in a run. */
	const heightOf = (count: number) =>
		Math.min(
			(tallest - RUN_LABEL_HEIGHT + RUN_GAP) / count - RUN_GAP,
			(edge - gap * 1.5 - margin) / shape,
			RUN_SIDES.most / Math.max(shape, 1),
		);
	const isLargeEnough = (count: number) => heightOf(count) * Math.max(shape, 1) >= RUN_SIDES.least;
	// As many as can be made out, in a low window.
	let count = room.width < LEAST_FOR_RUNS ? 0 : MOST_IN_RUN;

	while (count > 0 && !isLargeEnough(count)) {
		count -= 1;
	}

	if (count === 0) {
		return { earlier: [], later: [] };
	}

	const height = heightOf(count);
	const size = { width: Math.floor(height * shape), height: Math.floor(height) };
	const whole = count * (size.height + RUN_GAP) - RUN_GAP;
	// Its words level with the top of the one in hand, or round its middle when it's the taller.
	const spare = inHand.height - whole - RUN_LABEL_HEIGHT;
	const top = Math.round(inHand.top + RUN_LABEL_HEIGHT + Math.min(spare / 2, 0));
	const runAt = (left: number) =>
		Array.from({ length: count }, (_, index) => ({
			...size,
			left: Math.round(left),
			top: top + index * (size.height + RUN_GAP),
		}));

	return {
		earlier: runAt(edge - gap * 1.5 - size.width),
		later: runAt(room.width - edge + gap * 1.5),
	};
};

/**
 * Where everything goes in a room. Its margins, what's between the pictures and what's kept for
 * the runs are the same for every plan; the plan that shows them all the largest is taken, the one
 * in hand and the small ones counting alike.
 */
export const variationLayout = (room: ISize, picture: ISize): IVariationLayout => {
	const shape = picture.width / picture.height;
	const gap = room.width < NARROW ? GAPS.tight : GAPS.roomy;
	const margin = room.width < NARROW ? 10 : 20;
	const width = Math.max(room.width - margin * 2, 1);
	const height = Math.max(room.height - margin * 2 + CAPTION_HEIGHT / 2, 1);
	// Kept free at both sides before anything is sized, so a run never depends on what's left over,
	// and nothing moves when the first one is taken.
	const hasRuns = room.width >= LEAST_FOR_RUNS;
	const kept = hasRuns ? RUN_SIDES.kept * Math.min(shape, 1) + gap * 1.5 : 0;
	const between = width - kept * 2;

	/** How wide the small ones can be with the one in hand `larger` times as wide. */
	const smallIn = ({ kind, across, down }: IPlan, larger: number) =>
		kind === "sides"
			? Math.min(
					(between - 2 * gap) / (across + larger),
					((height - (down - 1) * gap - down * CAPTION_HEIGHT) / down) * shape,
					((height - CAPTION_HEIGHT) / larger) * shape,
				)
			: Math.min(
					(width - (across - 1) * gap) / across,
					between / larger,
					((height - down * gap - (down + 1) * CAPTION_HEIGHT) / (down + larger)) * shape,
				);
	/** The widest the one in hand can be with small ones this wide. */
	const largeIn = ({ kind, across, down }: IPlan, small: number) =>
		kind === "sides"
			? Math.min(between - 2 * gap - across * small, (height - CAPTION_HEIGHT) * shape)
			: Math.min(
					between,
					(height - down * gap - (down + 1) * CAPTION_HEIGHT - (down * small) / shape) * shape,
				);

	const sizesIn = (plan: IPlan) => {
		const small = Math.max(smallIn(plan, LEAST_LARGER * 1.15), 1);
		const large = Math.max(Math.min(largeIn(plan, small), small * MOST_LARGER), small);

		return { plan, small, large };
	};
	const [{ plan, small, large }] = PLANS.map(sizesIn).sort(
		(one, other) => other.small * other.large - one.small * one.large,
	);
	const size = { width: Math.round(small), height: Math.round(small / shape) };
	const inHandSize = { width: Math.round(large), height: Math.round(large / shape) };
	const middle = room.width / 2;
	const tall = (one: ISize) => one.height + CAPTION_HEIGHT;
	const { kind, across, down } = plan;

	if (kind === "sides") {
		const columnHeight = down * tall(size) + (down - 1) * gap;
		const whole = Math.max(columnHeight, tall(inHandSize));
		const top = (room.height - whole + CAPTION_HEIGHT / 2) / 2;
		const inHand = {
			...inHandSize,
			left: Math.round(middle - inHandSize.width / 2),
			top: Math.round(top + (whole - tall(inHandSize)) / 2),
		};
		const columns = [inHand.left - gap - size.width, inHand.left + inHandSize.width + gap];

		return {
			inHand,
			...runsBeside(room, inHand, {
				edge: columns[0],
				tallest: room.height - margin * 2,
				gap,
				margin,
			}),
			six: columns.flatMap((left) =>
				Array.from({ length: down }, (_, row) => ({
					...size,
					left,
					top: Math.round(top + (whole - columnHeight) / 2 + row * (tall(size) + gap)),
				})),
			),
		};
	}

	const whole = tall(inHandSize) + down * (tall(size) + gap);
	const top = (room.height - whole + CAPTION_HEIGHT / 2) / 2;
	const rowsOver = kind === "over" ? 1 : 0;
	const inHandTop = top + rowsOver * (tall(size) + gap);
	const rowWidth = across * size.width + (across - 1) * gap;
	const inHand = {
		...inHandSize,
		left: Math.round(middle - inHandSize.width / 2),
		top: Math.round(inHandTop),
	};

	return {
		inHand,
		// A run no taller than the one in hand keeps off the rows over and under it.
		...runsBeside(room, inHand, {
			edge: inHand.left,
			tallest: inHand.height,
			gap,
			margin,
		}),
		six: Array.from({ length: down }, (_, row) =>
			Array.from({ length: across }, (_unused, column) => ({
				...size,
				left: Math.round(middle - rowWidth / 2 + column * (size.width + gap)),
				top: Math.round(
					row < rowsOver
						? top + row * (tall(size) + gap)
						: inHandTop + tall(inHandSize) + gap + (row - rowsOver) * (tall(size) + gap),
				),
			})),
		).flat(),
	};
};
