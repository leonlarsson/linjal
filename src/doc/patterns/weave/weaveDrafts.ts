import { type TPattern } from "#/doc/patterns/patternSchema";
import { mod } from "#/lib/math";

/**
 * What a weaver calls a draft: which strand is on top wherever a warp (the strands that run
 * down) crosses a weft (the ones that run across), as far as it repeats. Every woven structure
 * of the Weave pattern is one of these, so what draws them knows nothing of twills or satins.
 */
export interface IDraft {
	/** How many warps, and how many wefts, until it comes again. */
	columns: number;
	rows: number;
	/** Whether the warp is on top where warp `i` crosses weft `j`, from 0 up to its repeat. */
	isWarpOver: (i: number, j: number) => boolean;
}

/** The styles of Weave, the first the one it starts in. All but Cane and Hexagonal are drafts. */
export const WEAVE_STYLES = [
	{ value: "twill", label: "Twill" },
	{ value: "plain", label: "Plain" },
	{ value: "herringbone", label: "Herringbone" },
	{ value: "diamond", label: "Diamond" },
	{ value: "satin", label: "Satin" },
	{ value: "basket", label: "Basket" },
	{ value: "cane", label: "Cane" },
	{ value: "hexagonal", label: "Hexagonal" },
	{ value: "own", label: "Own draft", isMadeByHand: true },
];

/** The style a weave is in: the one asked for, or the first when it's another kind's. */
export const weaveStyleOf = (variant: string) =>
	WEAVE_STYLES.some((one) => one.value === variant) ? variant : WEAVE_STYLES[0].value;

/** Whether a style is woven by a draft: a warp crossing a weft, rather than cane with holes. */
export const hasDraft = (variant: string) => !["cane", "hexagonal"].includes(weaveStyleOf(variant));

/** Whether anything shows between a cloth's strands: a gap, a narrower strand, or a round end. */
export const showsUnder = ({
	cellGap,
	stray,
	weave,
}: Pick<TPattern, "cellGap" | "stray" | "weave">) =>
	cellGap > 0 ||
	stray > 0 ||
	weave.endRoundness > 0 ||
	weave.finishes.some(
		(one) => one.share > 0 && (one.endRoundness > 0 || one.widthShare < 1 || one.stray > 0),
	);

/** A stretch of a strand on top of the ones it crosses: where it starts, and how many it goes over. */
export interface IFloat {
	from: number;
	length: number;
}

const commonDivisor = (a: number, b: number): number => (b === 0 ? a : commonDivisor(b, a % b));

const isCoprime = (a: number, b: number) => commonDivisor(a, b) === 1;

/** Whether every strand of a draft goes under somewhere and over somewhere, or it isn't cloth. */
export const holdsTogether = ({ columns, rows, isWarpOver }: IDraft) => {
	const goesBothWays = (count: number, isOver: (n: number) => boolean) => {
		const overs = Array.from({ length: count }, (_, n) => isOver(n)).filter(Boolean).length;

		return overs > 0 && overs < count;
	};

	return (
		Array.from({ length: columns }, (_, i) => i).every((i) =>
			goesBothWays(rows, (j) => isWarpOver(i, j)),
		) &&
		Array.from({ length: rows }, (_, j) => j).every((j) =>
			goesBothWays(columns, (i) => isWarpOver(i, j)),
		)
	);
};

/**
 * How far each warp of a satin moves on from the one before, so the places it's tied down lie as
 * far apart as they can and never side by side: what makes a satin smooth. Weavers call it the
 * counter. It has to share no factor with the repeat, or some strands would never be tied.
 */
export const satinMove = (repeat: number) => {
	let best = 1;
	let widest = 0;

	for (let move = 2; move < repeat - 1; move++) {
		if (!isCoprime(move, repeat)) {
			continue;
		}

		// How near the nearest other tie is, over the few warps to one side.
		let nearest = Number.POSITIVE_INFINITY;

		for (let i = 1; i < repeat; i++) {
			const down = mod(i * move, repeat);
			nearest = Math.min(nearest, Math.hypot(i, Math.min(down, repeat - down)));
		}

		if (nearest > widest + 1e-9) {
			widest = nearest;
			best = move;
		}
	}

	return best;
};

/** The repeats no counter exists for, and the uneven orders weavers tie them in instead. */
const UNEVEN_SATINS: Record<number, number[]> = { 4: [0, 1, 3, 2], 6: [0, 2, 4, 1, 5, 3] };

/** Which weft of the repeat each warp of a satin is tied down by, in turn. */
export const satinTies = (repeat: number): number[] => {
	const move = satinMove(repeat);

	return UNEVEN_SATINS[repeat] ?? Array.from({ length: repeat }, (_, i) => mod(i * move, repeat));
};

/** Back and forth between 0 and `reach`, turning on a point: 0, 1, 2, 1, 0 for a reach of 2. */
const pointed = (n: number, reach: number) => reach - Math.abs(mod(n, reach * 2) - reach);

const twillOf = (
	over: number,
	repeat: number,
	shiftOf: (i: number) => number,
	columns: number,
) => ({
	columns,
	rows: repeat,
	isWarpOver: (i: number, j: number) => mod(j + shiftOf(i), repeat) < over,
});

/** The settings a draft is made from. */
export type TDraftSettings = Pick<
	TPattern["weave"],
	"overCount" | "underCount" | "twillStep" | "leansLeft" | "turnEvery" | "ownDraft"
>;

/** Rows of `1` (the warp on top) and `0`, made even, or null when there's nothing in them. */
export const readOwnDraft = (rows: string[]): IDraft | null => {
	const columns = Math.max(0, ...rows.map((row) => row.length));

	return columns === 0
		? null
		: { columns, rows: rows.length, isWarpOver: (i, j) => rows[j]?.[i] === "1" };
};

const PLAIN: IDraft = { columns: 2, rows: 2, isWarpOver: (i, j) => (i + j) % 2 === 0 };

/** The first of a few drafts that holds together, tried from `start` on. */
const firstThatHolds = (start: number, tries: number, draftFor: (n: number) => IDraft) => {
	for (let n = start; n < start + tries; n++) {
		const draft = draftFor(n);

		if (holdsTogether(draft)) {
			return draft;
		}
	}

	return PLAIN;
};

/** The draft of a woven structure, by its style and settings. */
export const draftOf = (style: string, settings: TDraftSettings): IDraft => {
	const { overCount: over, underCount: under } = settings;
	const repeat = over + under;
	// A twill climbs to the right as it's looked at, down being on in a picture.
	const lean = settings.leansLeft ? -1 : 1;

	switch (style) {
		case "twill":
			// A step that would leave a strand always over, or always under, goes on to the next.
			return firstThatHolds(settings.twillStep, repeat, (step) =>
				twillOf(over, repeat, (i) => i * step * lean, repeat),
			);
		case "herringbone": {
			// At each turn the twill breaks: the next warp does the opposite of the last, so no
			// strand floats further there. The two breaks add up to a whole repeat.
			const broken = Math.floor(repeat / 2);

			return firstThatHolds(settings.turnEvery, repeat, (turn) =>
				twillOf(
					over,
					repeat,
					(i) => {
						const at = mod(i, turn * 2);

						return lean * (at < turn ? at : turn * 2 - 1 + broken - at);
					},
					turn * 2,
				),
			);
		}
		case "diamond": {
			// Far enough from point to point that every strand goes both over and under.
			const reach = Math.max(settings.turnEvery, over, under);

			return {
				columns: reach * 2,
				rows: reach * 2,
				isWarpOver: (i, j) => mod(pointed(i, reach) + pointed(j, reach), repeat) < over,
			};
		}
		case "satin": {
			const ties = satinTies(repeat);

			return {
				columns: repeat,
				rows: repeat,
				isWarpOver: (i, j) => mod(lean * j - ties[mod(i, repeat)], repeat) >= under,
			};
		}
		case "basket":
			// So many side by side down, and so many across: alike, a basket, and unlike, the ribs
			// of an oxford or a poplin.
			return {
				columns: over * 2,
				rows: under * 2,
				isWarpOver: (i, j) =>
					(Math.floor(mod(i, over * 2) / over) + Math.floor(mod(j, under * 2) / under)) % 2 === 0,
			};
		case "own":
			return readOwnDraft(settings.ownDraft) ?? PLAIN;
		default:
			return PLAIN;
	}
};

/** The most strands a draft of one's own holds each way: as many as its rows in the document may. */
export const MOST_OWN_STRANDS = 16;

/** How many times a repeat goes to come to at least `least`, without passing what a draft holds. */
const timesTo = (repeat: number, least: number) => {
	const most = Math.max(Math.floor(MOST_OWN_STRANDS / repeat), 1);

	return Math.min(Math.ceil(least / repeat), most);
};

/**
 * A draft written out as rows of `1` and `0`, to be drawn or gone on from by hand: whole repeats,
 * so many that there's something to work on, and a larger one as far as a draft goes.
 */
export const rowsOfDraft = ({ columns, rows, isWarpOver }: IDraft, least = 8): string[] => {
	const count = (repeat: number) => Math.min(repeat * timesTo(repeat, least), MOST_OWN_STRANDS);

	return Array.from({ length: count(rows) }, (_, j) =>
		Array.from({ length: count(columns) }, (_, i) =>
			isWarpOver(i % columns, j % rows) ? "1" : "0",
		).join(""),
	);
};

/** Rows with one crossing the other way round, or the way asked for. */
export const withCrossing = (rows: string[], i: number, j: number, isWarpOver: boolean) =>
	rows.map((row, at) =>
		at === j ? `${row.slice(0, i)}${isWarpOver ? "1" : "0"}${row.slice(i + 1)}` : row,
	);

/** Rows made so many across and down: cut off, or gone on with as they repeat. */
export const resizedRows = (rows: string[], columns: number, count: number) => {
	const draft = readOwnDraft(rows) ?? PLAIN;

	return Array.from({ length: count }, (_, j) =>
		Array.from({ length: columns }, (_, i) =>
			draft.isWarpOver(i % draft.columns, j % draft.rows) ? "1" : "0",
		).join(""),
	);
};

/** How many crossings long each float in a draft is, over or under. */
const floatLengthsOf = ({ columns, rows, isWarpOver }: IDraft) => {
	const along = (repeat: number, isOver: (n: number) => boolean) =>
		[...floatsOf(repeat, isOver), ...floatsOf(repeat, (n) => !isOver(n))].map((one) => one.length);

	return new Set([
		...Array.from({ length: columns }, (_, i) => along(rows, (j) => isWarpOver(i, j))).flat(),
		...Array.from({ length: rows }, (_, j) => along(columns, (i) => isWarpOver(i, j))).flat(),
	]);
};

/** A hooked cross, as its rows: a mark no cloth thrown here may show, either way round or in either strand. */
const HOOKED = ["10111", "10100", "11111", "00101", "11101"];

/** Whether a hooked cross can be seen anywhere in a draft. */
export const showsHookedCross = ({ columns, rows, isWarpOver }: IDraft) => {
	const isAt = (left: number, top: number, isMirrored: boolean, isInverse: boolean) =>
		HOOKED.every((row, j) =>
			[...row].every((mark, i) => {
				const at = left + (isMirrored ? HOOKED.length - 1 - i : i);

				return isWarpOver(at % columns, (top + j) % rows) === ((mark === "1") !== isInverse);
			}),
		);

	return Array.from({ length: columns * rows }, (_, n) => n).some((n) =>
		[false, true].some((isMirrored) =>
			[false, true].some((isInverse) =>
				isAt(n % columns, Math.floor(n / columns), isMirrored, isInverse),
			),
		),
	);
};

/**
 * A draft nobody drew, made as cloth is on a loom. Each warp goes through one of a few shafts,
 * straight up through them or up and back down; the weft follows the same way; and the tie-up
 * says which shafts are up for each step of it. So even a tie-up thrown at random comes out as
 * something with an order to it: a fancy twill, a bird's eye, a snowflake.
 */
export const randomDraft = (random: () => number): IDraft => {
	for (let tries = 0; tries < 60; tries++) {
		// Up through the shafts and back down, more often than not: that's what mirrors.
		const isPointed = random() < 0.85;
		const shafts = isPointed ? 5 + Math.floor(random() * 4) : 8;
		const isTwill = random() < 0.5;
		const repeat = isPointed ? shafts * 2 - 2 : shafts;
		const shaftOf = (n: number) => (isPointed ? pointed(n, shafts - 1) : n % shafts);
		const thrown = Array.from({ length: shafts * shafts }, () => random() < 0.5);
		// The same shafts one further on at each step, as in a twill, or a tie-up alike both ways.
		const isUp = (shaft: number, step: number) =>
			isTwill
				? thrown[mod(shaft + step, shafts)]
				: thrown[Math.min(shaft, step) * shafts + Math.max(shaft, step)];
		const draft: IDraft = {
			columns: repeat,
			rows: repeat,
			isWarpOver: (i, j) => isUp(shaftOf(i), shaftOf(j)),
		};
		const lengths = floatLengthsOf(draft);
		// As long as a strand can float and still be held down, and not one length alone: that's
		// plain cloth, or a basket, with no figure in it.
		const isFigured = lengths.size > 1 && Math.max(...lengths) <= 5;

		if (isFigured && holdsTogether(draft) && !showsHookedCross(draft)) {
			return draft;
		}
	}

	return PLAIN;
};

/** The floats of one strand over a repeat, each whole: one that runs on past the end is joined up. */
export const floatsOf = (repeat: number, isOver: (n: number) => boolean): IFloat[] => {
	const over = Array.from({ length: repeat }, (_, n) => isOver(n));
	// Begun just after a place it's under, so no float is cut in two.
	const start = over.indexOf(false) + 1;

	if (start === 0) {
		return [{ from: 0, length: repeat }];
	}

	const floats: IFloat[] = [];

	for (let n = 0; n < repeat; n++) {
		if (!over[(start + n) % repeat]) {
			continue;
		}

		const last = floats.at(-1);

		if (last && last.from + last.length === start + n) {
			last.length++;
		} else {
			floats.push({ from: start + n, length: 1 });
		}
	}

	return floats;
};
