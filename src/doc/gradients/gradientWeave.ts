import type { TVec } from "#/lib/math";

/** A piece of a ribbon between two places of it. */
export interface IRibbonPiece {
	from: TVec;
	to: TVec;
	/** How far it goes to each side. */
	width: number;
	/** How far along the ribbon it is, and how long that is all the way round when it's closed. */
	far: number;
	round: number;
	whose: number;
}

/**
 * The pieces of all ribbons in the order they're laid down, by their numbers.
 * Where ribbons cross they go over and under in turn, as long as none of them has to cut through another.
 * It names nothing outside itself: a web page a gradient is saved as holds this function as it is.
 */
export const wovenOrder = (pieces: IRibbonPiece[]) => {
	type TSpan = [first: number, last: number];
	interface IMeeting {
		spans: [one: TSpan, other: TSpan];
		isCrossing: boolean;
		/** Whether the one goes over the other, once that's settled. */
		isOneOver?: boolean;
	}
	const count = pieces.length;
	const middles = pieces.map(({ from, to }) => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]);
	const halves = pieces.map(({ from, to }) => Math.hypot(to[0] - from[0], to[1] - from[1]) / 2);
	/** What a shadow needs beside a ribbon. */
	const room = 0.04;

	const touch = (i: number, j: number) => {
		const [one, other] = [pieces[i], pieces[j]];
		const wide = one.width + other.width;
		const ends = halves[i] + halves[j] + room;

		if (Math.hypot(middles[i][0] - middles[j][0], middles[i][1] - middles[j][1]) > wide + ends) {
			return false;
		}

		const along = Math.abs(one.far - other.far);

		// Those that follow each other, round a bend too, don't meet: they go on.
		return (
			one.whose !== other.whose || Math.min(along, Math.abs(one.round - along)) > wide * 1.6 + ends
		);
	};
	const cross = (i: number, j: number) => {
		const [a, b, c, d] = [pieces[i].from, pieces[i].to, pieces[j].from, pieces[j].to];
		const [ux, uy, vx, vy] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]];
		const [wx, wy] = [c[0] - a[0], c[1] - a[1]];
		const across = ux * vy - uy * vx;
		const [one, other] = [(wx * vy - wy * vx) / across, (wx * uy - wy * ux) / across];

		return one >= 0 && one < 1 && other >= 0 && other < 1;
	};

	const touching = new Set<number>();

	for (let i = 0; i < count; i++) {
		for (let j = i + 1; j < count; j++) {
			if (touch(i, j)) {
				touching.add(i * count + j);
			}
		}
	}

	/** Where two stretches of ribbon meet, each of all the pieces that touch there. */
	const meetings: IMeeting[] = [];

	for (const start of touching) {
		const found = [start];
		const [i, j] = [Math.floor(start / count), start % count];
		const spans: IMeeting["spans"] = [
			[i, i],
			[j, j],
		];
		let crossings = 0;
		touching.delete(start);

		for (let next = found.pop(); next !== undefined; next = found.pop()) {
			const at = [Math.floor(next / count), next % count];
			crossings += cross(at[0], at[1]) ? 1 : 0;

			for (const [which, span] of spans.entries()) {
				span[0] = Math.min(span[0], at[which]);
				span[1] = Math.max(span[1], at[which]);
			}

			for (let beside = 0; beside < 9; beside++) {
				const [one, other] = [at[0] + Math.floor(beside / 3) - 1, at[1] + (beside % 3) - 1];
				const isOfSame =
					pieces[one]?.whose === pieces[i].whose && pieces[other]?.whose === pieces[j].whose;

				if (isOfSame && touching.delete(one * count + other)) {
					found.push(one * count + other);
				}
			}
		}

		meetings.push({ spans, isCrossing: crossings % 2 === 1 });
	}

	/** The stretch each piece is part of, all of which lies as high: from where it meets one to where it's free. */
	const stretches: number[] = pieces.map(() => -1);
	const spans = meetings.flatMap((meeting) => meeting.spans).sort((a, b) => a[0] - b[0]);

	for (const [first, last] of spans) {
		const stretch = stretches[first] < 0 ? first : stretches[first];

		for (let i = first; i <= last; i++) {
			stretches[i] = stretch;
		}
	}

	for (const [i, { round, whose }] of pieces.entries()) {
		const first = pieces.findIndex((piece) => piece.whose === whose);
		const isEnd = round > 0 && pieces[i + 1]?.whose !== whose;

		// The end of a closed one goes on into its beginning.
		if (isEnd && stretches[i] >= 0 && stretches[first] >= 0) {
			const last = stretches[i];

			for (let k = i; k > first && stretches[k] === last; k--) {
				stretches[k] = stretches[first];
			}
		}
	}

	/** The stretches right under each. */
	const under = new Map<number, Set<number>>();
	const isOver = (one: number, other: number, seen = new Set<number>()): boolean =>
		one === other ||
		[...(under.get(one) ?? [])].some((next) => {
			if (seen.has(next)) {
				return false;
			}

			seen.add(next);

			return isOver(next, other, seen);
		});
	const settle = (meeting: IMeeting, isOneWanted: boolean) => {
		const [one, other] = meeting.spans.map(([first]) => stretches[first]);
		// Over what is over it already, it would have to cut through something.
		const isOneOver = isOneWanted ? !isOver(other, one) : isOver(one, other);
		meeting.isOneOver = isOneOver;

		if (one !== other) {
			const [above, below] = isOneOver ? [one, other] : [other, one];
			under.set(above, (under.get(above) ?? new Set()).add(below));
		}
	};
	const visits = meetings
		.flatMap((meeting) =>
			meeting.spans.map(([first, last], which) => ({
				meeting,
				isOne: which === 0,
				at: (first + last) / 2,
				whose: pieces[first].whose,
			})),
		)
		.sort((a, b) => a.at - b.at);

	const isKnown = ({ meeting }: (typeof visits)[number]) => meeting.isOneOver !== undefined;
	const left = new Set(visits.map((visit) => visit.whose));

	while (left.size > 0) {
		// Next is one that crosses what's settled already, which says how it begins.
		const { whose } =
			visits.find((visit) => left.has(visit.whose) && isKnown(visit)) ??
			visits.filter((visit) => left.has(visit.whose))[0];
		left.delete(whose);
		const own = visits.filter((visit) => visit.whose === whose);
		const known = own.findIndex(isKnown);
		const before = own.slice(0, Math.max(known, 0)).filter(({ meeting }) => meeting.isCrossing);
		// It starts so that going over and under in turn fits the first one that's settled.
		let wentOver =
			known < 0 ||
			(own[known].meeting.isOneOver === own[known].isOne) === (before.length % 2 === 1);

		for (const { meeting, isOne } of own) {
			if (meeting.isOneOver === undefined) {
				const goesOver = meeting.isCrossing ? !wentOver : wentOver;
				settle(meeting, goesOver === isOne);
			}

			if (meeting.isCrossing) {
				wentOver = meeting.isOneOver === isOne;
			}
		}
	}

	const heights = new Map<number, number>();
	const heightOf = (stretch: number): number => {
		const known = heights.get(stretch);

		if (known !== undefined) {
			return known;
		}

		const below = [...(under.get(stretch) ?? [])].map(heightOf);
		const height = below.length > 0 ? Math.max(...below) + 1 : 0;
		heights.set(stretch, height);

		return height;
	};
	const lies = stretches.map((stretch) => (stretch < 0 ? 0 : heightOf(stretch)));

	return pieces.map((_, i) => i).sort((a, b) => lies[a] - lies[b] || a - b);
};
