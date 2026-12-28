/**
 * How an engraving's lines are laid and cut.
 * Lines lie on a surface at even steps of a coordinate of its own.
 */

/** A line as it's cut: where it runs, close together, and how wide it is there, 0 where it's lifted. */
export interface ICut {
	/** How many places it has: what its rows hold after those was another line's. */
	count: number;
	xs: Float64Array;
	ys: Float64Array;
	widths: Float64Array;
	/** How near each place is, in px towards whoever looks: 0 for what lies on the page. */
	depths: Float64Array;
	/** How far along itself each place is and how whole it is there (`wholeAt()`). */
	alongs: Float64Array;
	wholes: Float64Array;
	/** Which line it is, and after how many flicks it's back where it began, if it goes round. */
	line: number;
	flicksRound: number;
}

const ROWS = ["xs", "ys", "widths", "depths", "alongs", "wholes"] as const;

export const newCut = (): ICut => {
	const [xs, ys, widths, depths, alongs, wholes] = ROWS.map(() => new Float64Array(512));

	return { count: 0, xs, ys, widths, depths, alongs, wholes, line: 0, flicksRound: 0 };
};

/** Begins the next line in the same rows. */
export const startCut = (cut: ICut, line: number, flicksRound = 0) => {
	cut.count = 0;
	cut.line = line;
	cut.flicksRound = flicksRound;
};

/** Takes a line on to its next place. */
export const cutTo = (
	cut: ICut,
	x: number,
	y: number,
	width: number,
	depth = 0,
	along = 0,
	whole = 1,
) => {
	const { widths } = cut;
	let at = cut.count;

	if (width <= HAIR && at > 0 && widths[at - 1] <= HAIR && (at === 1 || widths[at - 2] <= HAIR)) {
		at--;
	}

	if (at === widths.length) {
		for (const row of ROWS) {
			cut[row] = withRoom(cut[row], at + 1);
		}
	}

	cut.xs[at] = x;
	cut.ys[at] = y;
	cut.widths[at] = width;
	cut.depths[at] = depth;
	cut.alongs[at] = along;
	cut.wholes[at] = whole;
	cut.count = at + 1;
};

/** The same numbers with room for at least so many, twice what there was where it isn't enough. */
export const withRoom = (numbers: Float64Array, count: number) => {
	if (count <= numbers.length) {
		return numbers;
	}

	const more = new Float64Array(Math.max(count, numbers.length * 2));
	more.set(numbers);

	return more;
};

/** Takes each line as it's cut, so none has to be held on to. */
export type TOnCut = (cut: ICut) => void;

/** A line that was known whole before it's cut, place by place. */
export interface ILine {
	xs: number[];
	ys: number[];
	widths: number[];
	depths?: number[];
}

const lineCut = newCut();

/** Cuts such a line, so many times as wide. */
export const cutAlong = ({ xs, ys, widths, depths }: ILine, onCut: TOnCut, wide = 1) => {
	startCut(lineCut, 0);

	for (let i = 0; i < xs.length; i++) {
		cutTo(lineCut, xs[i], ys[i], widths[i] * wide, depths?.[i]);
	}

	onCut(lineCut);
};

/**
 * A hair, in px, line spacings or turns alike.
 * Two things that are as long as each other come out a digit apart in one browser and not in the next.
 * So nothing is decided by which is longer: only by whether one is longer by more than this.
 */
export const HAIR = 1e-6;

/** From where to where a straight line lies within its limits. */
export const spanWithin = (
	limits: [start: number, pace: number, low: number, high: number][],
): [number, number] => {
	let [from, to] = [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];

	for (const [start, pace, low, high] of limits) {
		if (Math.abs(pace) < HAIR) {
			if (start < low - HAIR || start > high + HAIR) {
				return [0, -1];
			}

			continue;
		}

		const [a, b] = [(low - start) / pace, (high - start) / pace];
		from = Math.max(from, Math.min(a, b));
		to = Math.min(to, Math.max(a, b));
	}

	return from <= to ? [from, to] : [0, -1];
};

/** The highest rank there is: a line of it is there however close they come. */
export const MOST_RANK = 12;

/** How many times 2 goes into a line's number: every other line has 0, every fourth but those 1 ... */
export const rankOf = (line: number) => {
	if (line === 0) {
		return MOST_RANK;
	}

	return Math.min(31 - Math.clz32(line & -line), MOST_RANK);
};

/** Whether a line isn't there at all where all of them lie `apart` px from each other. */
export const isCrowdedOut = (spacing: number, line: number, apart: number) =>
	apart * (2 << rankOf(line)) <= spacing + HAIR;
