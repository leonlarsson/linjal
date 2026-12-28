import { partOfCurve } from "../geometry/bezier";
import { areaOf } from "../patterns/shared/parts";

import { type IPathRun, Rows } from "./follow";
import { cornersOf, STRAIGHT, sharedArea } from "./wholeMove";

/**
 * A path that's drawn on, or a trail that grows, gains a piece now and then, and a browser can't
 * go from a path to one with more pieces. Here the pieces of one moment are matched with those of
 * the next, and one that isn't there yet (or any more) is there with no length, where it's about
 * to grow from: so the path keeps its make, and glides where it would have stepped.
 */

/** One piece of a path: which of a moment's numbers are its own. */
interface IPiece {
	letter: string;
	at: number;
}

const COUNTS: Record<string, number> = { M: 2, L: 2, C: 6, Z: 0 };

const piecesOf = (make: string): IPiece[] | null => {
	const pieces: IPiece[] = [];
	let at = 0;

	for (const letter of make) {
		const count = COUNTS[letter];

		if (count === undefined) {
			return null;
		}

		pieces.push({ letter, at });
		at += count;
	}

	return pieces;
};

/** Where the pen is after each piece of a path, and how long each is. */
const measured = (pieces: IPiece[], row: ArrayLike<number>) => {
	const ends = new Float64Array((pieces.length + 1) * 2);
	const lengths = new Float64Array(pieces.length);
	let [x, y, startX, startY] = [0, 0, 0, 0];
	pieces.forEach(({ letter, at }, i) => {
		const [fromX, fromY] = [x, y];

		if (letter === "Z") {
			[x, y] = [startX, startY];
		} else {
			const last = at + COUNTS[letter] - 2;
			[x, y] = [row[last], row[last + 1]];

			if (letter === "M") {
				[startX, startY] = [x, y];
			}
		}

		if (letter === "C") {
			lengths[i] =
				Math.hypot(row[at] - fromX, row[at + 1] - fromY) +
				Math.hypot(row[at + 2] - row[at], row[at + 3] - row[at + 1]) +
				Math.hypot(x - row[at + 2], y - row[at + 3]);
		} else if (letter === "L") {
			lengths[i] = Math.hypot(x - fromX, y - fromY);
		}

		ends[(i + 1) * 2] = x;
		ends[(i + 1) * 2 + 1] = y;
	});

	return { ends, lengths };
};

/** Two paths' pieces side by side, in order: each of one, of the other, or of both. */
type TPairs = [one: number, other: number][];

/** The most ways of matching two stretches' pieces that are weighed up at one change of make. */
const MOST_WEIGHED = 60_000;

/** Two paths a moment apart: which of their pieces are plainly the same, and which aren't. */
interface IMeeting {
	apart: (i: number, j: number) => number;
	a: ReturnType<typeof measured>;
	b: ReturnType<typeof measured>;
	parts: {
		/** The move or close they both begin with, and how many pieces come after it in each. */
		i0: number;
		j0: number;
		n: number;
		m: number;
		/** Of those, how many are the same from the start on, and back from the end. */
		start: number;
		end: number;
	}[];
}

/** Takes two paths side by side, or gives null when they aren't made of as many lines and loops. */
const meetingOf = (
	one: IPiece[],
	oneRow: ArrayLike<number>,
	other: IPiece[],
	otherRow: ArrayLike<number>,
	reach: number,
): IMeeting | null => {
	const marksOf = (pieces: IPiece[]) =>
		pieces.flatMap(({ letter }, i) => (letter === "M" || letter === "Z" ? [i] : []));
	const [oneMarks, otherMarks] = [marksOf(one), marksOf(other)];

	if (
		oneMarks.length !== otherMarks.length ||
		oneMarks.some((mark, i) => one[mark].letter !== other[otherMarks[i]].letter)
	) {
		return null;
	}

	const a = measured(one, oneRow);
	const b = measured(other, otherRow);
	const apart = (i: number, j: number) =>
		Math.hypot(a.ends[i * 2] - b.ends[j * 2], a.ends[i * 2 + 1] - b.ends[j * 2 + 1]);
	const parts: IMeeting["parts"] = [];

	for (let part = 0; part < oneMarks.length; part++) {
		const [i0, j0] = [oneMarks[part], otherMarks[part]];

		if (one[i0].letter === "M" && apart(i0 + 1, j0 + 1) > reach) {
			return null;
		}

		const n = (oneMarks[part + 1] ?? one.length) - i0 - 1;
		const m = (otherMarks[part + 1] ?? other.length) - j0 - 1;
		// It has gone far less than it's long, and no farther than what it meets: the same piece.
		const isSame = (p: number, q: number) =>
			one[p].letter === other[q].letter &&
			apart(p + 1, q + 1) + apart(p, q) < Math.min(a.lengths[p], b.lengths[q]) * 0.6;
		const least = Math.min(n, m);
		let start = 0;

		while (start < least && isSame(i0 + start + 1, j0 + start + 1)) {
			start++;
		}

		let end = 0;

		while (end < least - start && isSame(i0 + n - end, j0 + m - end)) {
			end++;
		}

		parts.push({ i0, j0, n, m, start, end });
	}

	return { apart, a, b, parts };
};

/**
 * Which piece of one path is which of the other's, in the way that moves them least; null when
 * something would have to go further than `reach` in a moment, since they're not the same path
 * then.
 */
const matched = (
	one: IPiece[],
	oneRow: ArrayLike<number>,
	other: IPiece[],
	otherRow: ArrayLike<number>,
	reach: number,
): TPairs | null => {
	const meeting = meetingOf(one, oneRow, other, otherRow, reach);

	if (!meeting) {
		return null;
	}

	const { apart, a, b } = meeting;
	const pairs: TPairs = [];

	for (const part of meeting.parts) {
		pairs.push([part.i0, part.j0]);

		for (let i = 1; i <= part.start; i++) {
			pairs.push([part.i0 + i, part.j0 + i]);
		}

		// Between what's the same at both ends, every way of matching the rest is weighed up.
		const [i0, j0] = [part.i0 + part.start, part.j0 + part.start];
		const n = part.n - part.start - part.end;
		const m = part.m - part.start - part.end;

		if (n * m > MOST_WEIGHED) {
			return null;
		}

		const wide = m + 1;
		const cost = new Float64Array((n + 1) * wide);
		const step = new Uint8Array((n + 1) * wide);

		for (let i = 0; i <= n; i++) {
			for (let j = 0; j <= m; j++) {
				if (i === 0 && j === 0) {
					continue;
				}

				const at = i * wide + j;
				let best = Number.POSITIVE_INFINITY;

				if (i > 0 && j > 0) {
					const [p, q] = [i0 + i, j0 + j];
					best =
						cost[at - wide - 1] +
						apart(p + 1, q + 1) +
						apart(p, q) +
						(one[p].letter === other[q].letter ? 0 : 0.01);
					step[at] = 0;
				}

				if (i > 0 && cost[at - wide] + a.lengths[i0 + i] * 2 + 0.001 < best) {
					best = cost[at - wide] + a.lengths[i0 + i] * 2 + 0.001;
					step[at] = 1;
				}

				if (j > 0 && cost[at - 1] + b.lengths[j0 + j] * 2 + 0.001 < best) {
					best = cost[at - 1] + b.lengths[j0 + j] * 2 + 0.001;
					step[at] = 2;
				}

				cost[at] = best;
			}
		}

		const found: TPairs = [];
		let [i, j] = [n, m];

		while (i > 0 || j > 0) {
			const how = step[i * wide + j];
			const [p, q] = [i0 + i, j0 + j];

			if (how === 0) {
				if (apart(p + 1, q + 1) > reach) {
					return null;
				}

				found.push([p, q]);
				i--;
				j--;
			} else if (how === 1) {
				if (a.lengths[p] > reach) {
					return null;
				}

				found.push([p, -1]);
				i--;
			} else {
				if (b.lengths[q] > reach) {
					return null;
				}

				found.push([-1, q]);
				j--;
			}
		}

		pairs.push(...found.reverse());

		for (let i = part.end - 1; i >= 0; i--) {
			pairs.push([part.i0 + part.n - i, part.j0 + part.m - i]);
		}
	}

	return pairs;
};

/** At most this many of a path's changes of make are looked at to tell how much work it is. */
const LOOKED_AT = 4;

/** About how much there is to weigh up to join a path's runs, going by a few of them. */
export const joiningWork = (runs: IPathRun[], reach: number) => {
	const changes = runs.length - 1;
	const count = Math.min(changes, LOOKED_AT);
	let weighed = 0;

	for (let nth = 0; nth < count; nth++) {
		const at = Math.floor((nth * changes) / count);
		const [run, next] = [runs[at], runs[at + 1]];
		const [one, other] = [piecesOf(run.make), piecesOf(next.make)];
		const meeting =
			one &&
			other &&
			meetingOf(one, run.rows.row(run.rows.count - 1), other, next.rows.row(0), reach);

		for (const { n, m, start, end } of meeting ? meeting.parts : []) {
			weighed += (n - start - end) * (m - start - end);
		}
	}

	return count > 0 ? (weighed / count) * changes : 0;
};

/** Moments of one make, and which of its pieces is each of the pieces of the path it's part of. */
interface IPart {
	run: IPathRun;
	pieces: IPiece[];
	/** Which of its moments, from and up to. */
	first: number;
	count: number;
	/** By the whole path's pieces: this one's, or -1 where it has none. */
	places: number[];
}

/** Where a piece ends, by the numbers of the moment it's of. */
const endOf = ({ letter, at }: IPiece, row: ArrayLike<number>) => {
	const last = at + COUNTS[letter] - 2;

	return [row[last], row[last + 1]];
};

/**
 * How far along the piece that's drawn in its place each piece a part doesn't have would end: as
 * it does where the path next has it, or last had it. So one that comes in on the way of a line
 * is on that line before it comes, and nothing moves.
 */
const sharesOf = (parts: IPart[], nth: number) => {
	const { places } = parts[nth];

	return places.map((piece, place) => {
		if (piece >= 0) {
			return 1;
		}

		for (let away = 1; away < parts.length; away++) {
			for (const other of [parts[nth + away], parts[nth - away]]) {
				const its = other?.places[place] ?? -1;

				if (its < 1) {
					continue;
				}

				// The pieces around it that both have.
				let before = place - 1;

				while (before > 0 && (places[before] < 0 || other.places[before] < 0)) {
					before--;
				}

				let after = place + 1;

				while (after < places.length && (places[after] < 0 || other.places[after] < 0)) {
					after++;
				}

				const from = other.pieces[other.places[before]];
				const to = other.pieces[other.places[after]] as IPiece | undefined;

				if (!from || !to || to.letter === "M" || from.letter === "Z") {
					return 0;
				}

				const isLater = parts.indexOf(other) > nth;
				const row = other.run.rows.row(other.first + (isLater ? 0 : other.count - 1));
				const [x, y] = endOf(other.pieces[its], row);
				const [fromX, fromY] = endOf(from, row);
				const [toX, toY] = to.letter === "Z" ? [x, y] : endOf(to, row);
				const gone = Math.hypot(x - fromX, y - fromY);
				const left = Math.hypot(toX - x, toY - y);

				return gone + left > 0 ? gone / (gone + left) : 0;
			}
		}

		return 0;
	});
};

/** A row of a part, said in the whole path's pieces. */
const saidWhole = (
	part: IPart,
	letters: string[],
	shares: number[],
	row: ArrayLike<number>,
): number[] => {
	const whole: number[] = [];
	let [x, y, startX, startY] = [0, 0, 0, 0];

	for (let i = 0; i < letters.length; i++) {
		// The pieces it hasn't got that come before the next it has.
		let next = i;

		while (next < letters.length && part.places[next] < 0) {
			next++;
		}

		const piece = part.pieces[part.places[next]] as IPiece | undefined;
		const isDrawn = piece?.letter === "L" || piece?.letter === "C";

		if (!piece || !isDrawn) {
			// With nothing to be on the way of, they wait where the pen is.
			for (; i < next; i++) {
				for (let j = 0; j < COUNTS[letters[i]]; j += 2) {
					whole.push(x, y);
				}
			}

			if (!piece) {
				break;
			}

			if (letters[i] === "Z") {
				[x, y] = [startX, startY];
			} else {
				[x, y] = endOf(piece, row);
				[startX, startY] = [x, y];
				whole.push(x, y);
			}

			continue;
		}

		const { at } = piece;
		const [toX, toY] = endOf(piece, row);
		const curve: Parameters<typeof partOfCurve>[0] =
			piece.letter === "C"
				? [
						[x, y],
						[row[at], row[at + 1]],
						[row[at + 2], row[at + 3]],
						[toX, toY],
					]
				: [
						[x, y],
						[x + (toX - x) / 3, y + (toY - y) / 3],
						[x + ((toX - x) * 2) / 3, y + ((toY - y) * 2) / 3],
						[toX, toY],
					];
		let gone = 0;

		for (; i <= next; i++) {
			const share = i === next ? 1 : Math.min(Math.max(shares[i], gone), 1);

			if (letters[i] === "L") {
				whole.push(x + (toX - x) * share, y + (toY - y) * share);
			} else {
				const end = curve[3];
				const [, first, second, last] =
					gone < 1 ? partOfCurve(curve, gone, share) : [end, end, end, end];
				whole.push(...first, ...second, ...last);
			}

			gone = share;
		}

		i = next;
		[x, y] = [toX, toY];
	}

	return whole;
};

/**
 * Whether one outline mostly lies where the one before it did: it's that one then, however far
 * its corners went, as those of a stripe do that the edge cuts at a slant.
 */
const isStillThere = (make: string, before: ArrayLike<number>, { make: next, rows }: IPathRun) => {
	if (!STRAIGHT.test(make) || !STRAIGHT.test(next)) {
		return false;
	}

	const [one, other] = [cornersOf(before), cornersOf(rows.row(0))];

	return sharedArea(one, other) > Math.max(areaOf(one), areaOf(other)) / 2;
};

/**
 * A path's runs joined into as few as can be. Where one can't go on in the make it had, the next
 * starts at the very moment that one ends, with the same picture made of other pieces; a run that
 * starts a moment later than the last ended is a path that jumped.
 */
export const joinedRuns = (runs: IPathRun[], reach: number): IPathRun[] => {
	if (runs.length < 2) {
		return runs;
	}

	const joined: IPathRun[] = [];
	let letters: string[] = [];
	let parts: IPart[] = [];
	const finish = () => {
		const [first] = parts;

		if (!first) {
			return;
		}

		if (parts.length === 1 && first.count === first.run.rows.count) {
			joined.push(first.run);

			return;
		}

		let size = 0;

		for (const letter of letters) {
			size += COUNTS[letter];
		}

		const rows = new Rows(size);
		parts.forEach((part, nth) => {
			const shares = sharesOf(parts, nth);
			const start = rows.count;
			const kept = Math.min(part.count, Math.max(part.run.rows.stored - part.first, 1));

			for (let i = 0; i < kept; i++) {
				rows.push(saidWhole(part, letters, shares, part.run.rows.row(part.first + i)));
			}

			rows.holdTo(start + part.count);
		});
		joined.push({ from: first.run.from + first.first, make: letters.join(""), rows });
	};
	const startWith = (run: IPathRun, pieces: IPiece[] | null, first = 0) => {
		letters = [...run.make];
		parts = [
			{
				run,
				pieces: pieces ?? [],
				first,
				count: run.rows.count - first,
				places: letters.map((_, i) => i),
			},
		];
	};
	runs.forEach((run, i) => {
		const pieces = piecesOf(run.make);

		if (i === 0) {
			startWith(run, pieces);

			return;
		}

		const last = parts[parts.length - 1];
		const { rows } = last.run;
		// The moments of this run end where the next starts, however long it's held after.
		last.count = Math.min(last.count, run.from - last.run.from - last.first);
		const pairs =
			pieces && last.pieces.length > 0
				? matched(
						last.pieces,
						rows.row(last.first + last.count - 1),
						pieces,
						run.rows.row(0),
						isStillThere(last.run.make, rows.row(last.first + last.count - 1), run)
							? Number.POSITIVE_INFINITY
							: reach,
					)
				: null;

		if (!pairs || !pieces) {
			finish();
			startWith(run, pieces);

			return;
		}

		// Too many pieces with no length: on with only those that are there now.
		const placeOf = new Map(last.places.map((piece, place) => [piece, place]));
		const added = pairs.filter(([one]) => one < 0).length;

		if (letters.length + added > Math.max(last.pieces.length, pieces.length) * 1.2 + 2) {
			finish();
			startWith(last.run, last.pieces, last.first + last.count - 1);
			parts[0].count = 1;
			placeOf.clear();
			parts[0].places.forEach((piece, place) => {
				placeOf.set(piece, place);
			});
		}

		// The new ones go in where they are between those it had.
		const wholeLetters: string[] = [];
		const from: number[] = [];
		const places: number[] = [];
		let place = 0;
		const upTo = (end: number) => {
			for (; place < end; place++) {
				wholeLetters.push(letters[place]);
				from.push(place);
				places.push(-1);
			}
		};

		for (const [one, other] of pairs) {
			if (one >= 0) {
				const its = placeOf.get(one) ?? 0;
				upTo(its);
				const isCurve = letters[its] === "C" || (other >= 0 && pieces[other].letter === "C");
				wholeLetters.push(isCurve ? "C" : letters[its]);
				from.push(its);
				places.push(other);
				place = its + 1;
			} else {
				wholeLetters.push(pieces[other].letter);
				from.push(-1);
				places.push(other);
			}
		}

		upTo(letters.length);

		for (const part of parts) {
			part.places = from.map((its) => (its < 0 ? -1 : part.places[its]));
		}

		letters = wholeLetters;
		parts.push({ run, pieces, first: 0, count: run.rows.count, places });
	});
	finish();

	return joined;
};
