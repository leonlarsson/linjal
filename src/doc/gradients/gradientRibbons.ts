import type { carriedAlong } from "./gradientCarried";
import { momentAt } from "./gradientLoop";
import type { TGradient, TGradientRibbon } from "./gradientSchema";
import type { wovenOrder } from "./gradientWeave";

/** The most places all ribbons of a picture are drawn from together. */
export const MOST_PLACES = 2048;
/** How many rows of four numbers there are of those. */
export const PLACE_ROWS = 3;

/** One stroke of a ribbon: all of it, or for one that writes what a pen does before it's lifted. */
export interface IRibbonStroke extends Pick<TGradientRibbon, "path" | "isClosed" | "width"> {
	/** Whose it is, by the ribbon's place among them all. */
	of: number;
	/** Whether its way is fine already, with nothing to be found between its places. */
	isFine: boolean;
}

/** A piece of a stroke by whose it is, and how far along the way as it was drawn. */
interface ILaidPiece {
	whose: number;
	share: number;
}

/** What was done to the picture ribbons go along with, and how they lay before that, the lowest first. */
export interface ICarried {
	steps: ArrayLike<number>;
	along: typeof carriedAlong;
	laid: ILaidPiece[];
}

/**
 * Where ribbons go and how they lie, as `ribbonShader.ts` has it, closest where they bend.
 * Carried along with the picture, they lie over each other as they did before.
 * It names nothing outside itself: a web page a gradient is saved as holds this function as it is.
 */
export const ribbonPlaces = (
	strokes: IRibbonStroke[],
	most: number,
	inOrder: typeof wovenOrder,
	carried?: ICarried,
) => {
	const carry = carried?.along(carried.steps);
	// Only a pull or a beat makes the picture larger somewhere: what's stirred or combed keeps its size.
	const grows = Array.from(carried?.steps ?? []).some((kind, i) => i % 8 === 7 && kind % 4 === 0);
	const spansOf = ({ path, isClosed }: IRibbonStroke) => (isClosed ? path.length : path.length - 1);
	const fewest = Math.round(600 / strokes.reduce((sum, one) => sum + spansOf(one), 1));
	/** How many places of a way are looked at between two that were drawn. */
	const betweenOf = ({ isFine }: IRibbonStroke) => Math.min(Math.max(fewest, isFine ? 1 : 3), 60);
	type TPlace = [x: number, y: number];
	/** With how many times its own width a ribbon has there, and how far along its way that is. */
	type TWide = [x: number, y: number, wide: number, share: number];
	const mix = (from: number, to: number, by: number) => from + (to - from) * by;
	const axes = [0, 1, 2, 3];

	/** How much larger the picture got round a place of a way: stretched, it's no wider. */
	const grownOf = ([x, y]: TPlace, before: TPlace, after: TPlace, width: number) => {
		const [wayX, wayY] = [after[0] - before[0], after[1] - before[1]];
		const long = Math.hypot(wayX, wayY);

		if (!carry || !grows || long < 1e-6) {
			return 1;
		}

		const far = (width * 0.5) / long;
		const [left, right] = [far, -far].map((by) => carry([x - wayY * by, y + wayX * by]));
		const [from, to] = [before, after].map((place) => carry(place));
		const area =
			(to[0] - from[0]) * (left[1] - right[1]) - (to[1] - from[1]) * (left[0] - right[0]);

		return Math.min(Math.max(Math.sqrt(Math.max(area, 0) / (long * width)), 0.4), 4);
	};

	/** A smooth curve through a way, once what shook in the hand is evened out. */
	const curveOf = (ribbon: IRibbonStroke) => {
		const { path, isClosed, width } = ribbon;
		const at = <TOne>(all: TOne[], i: number) =>
			isClosed ? all[(i + all.length) % all.length] : all[Math.min(Math.max(i, 0), all.length - 1)];
		let way = path as TPlace[];

		for (let pass = 0; pass < 2; pass++) {
			const last = way;
			way = last.map((place, i) =>
				!isClosed && (i === 0 || i === last.length - 1)
					? place
					: (place.map(
							(value, axis) => value / 2 + (at(last, i - 1)[axis] + at(last, i + 1)[axis]) / 4,
						) as TPlace),
			);
		}

		const spans = spansOf(ribbon);
		const between = betweenOf(ribbon);
		const wide = way.map(
			(place, i): TWide => [...place, grownOf(place, at(way, i - 1), at(way, i + 1), width), 0],
		);
		const curve: TWide[] = [];

		for (let i = 0; i < spans * between; i++) {
			const t = (i % between) / between;
			const span = Math.floor(i / between);
			const [a, b, c, d] = [-1, 0, 1, 2].map((by) => at(wide, span + by));
			curve.push(
				axes.map(
					(axis) =>
						b[axis] +
						(t *
							(c[axis] -
								a[axis] +
								t *
									(2 * a[axis] -
										5 * b[axis] +
										4 * c[axis] -
										d[axis] +
										t * (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis])))) /
							2,
				) as TWide,
			);
		}

		const whole = [...curve, isClosed ? curve[0] : wide[wide.length - 1]];

		return whole.map(
			([x, y, grown], i): TWide => [
				...(carry ? carry([x, y]) : ([x, y] as TPlace)),
				grown,
				i / (whole.length - 1),
			],
		);
	};

	/** The same with places as far from each other all along, and its corners as round as it's wide. */
	const roundedOf = (ribbon: IRibbonStroke) => {
		const curve = curveOf(ribbon);
		const { isClosed, width } = ribbon;
		const last = curve.length - 1;
		const far = [0];

		for (let i = 1; i <= last; i++) {
			far.push(
				far[i - 1] + Math.hypot(curve[i][0] - curve[i - 1][0], curve[i][1] - curve[i - 1][1]),
			);
		}

		let from = 0;
		let even = curve.map((_, i) => {
			const goal = (far[last] * i) / last;

			while (from < last - 1 && far[from + 1] < goal) {
				from++;
			}

			const by = Math.min((goal - far[from]) / Math.max(far[from + 1] - far[from], 1e-9), 1);

			return axes.map((axis) => mix(curve[from][axis], curve[from + 1][axis], by)) as TWide;
		});
		const most = Math.round((width * 0.9 * last) / Math.max(far[last], 1e-6));
		const reach = Math.min(most, Math.floor(last / 8));

		for (let pass = 0; pass < 2; pass++) {
			// Each place becomes the average of those round it, by sums of all up to there.
			const sums = [[0, 0, 0]];
			const lead = isClosed ? reach : 0;
			const at = (i: number) => (isClosed ? even[(i + last * 2) % last] : even[i]);

			for (let i = -lead; i <= last + lead; i++) {
				const [x, y, wide] = sums[sums.length - 1];
				const [px, py, more] = at(i);
				sums.push([x + px, y + py, wide + more]);
			}

			even = even.map(([, , , share], i) => {
				const side = isClosed ? reach : Math.min(reach, i, last - i);
				const [before, after] = [sums[i + lead - side], sums[i + lead + side + 1]];

				const [x, y, wide] = after.map((value, axis) => (value - before[axis]) / (side * 2 + 1));

				return [x, y, wide, share];
			});
		}

		return even;
	};

	/** A curve with how far along each place of it is, how much it turns there, and how many are due by then. */
	const measured = (ribbon: IRibbonStroke) => {
		const curve = roundedOf(ribbon);
		const count = curve.length;
		const beside = (i: number) =>
			ribbon.isClosed
				? curve[(i + count - 1) % (count - 1)]
				: curve[Math.min(Math.max(i, 0), count - 1)];
		const far = [0];
		const due = [0];
		const turns: number[] = [];
		const ways: TPlace[] = [];

		for (let i = 0; i < count; i++) {
			const [before, after] = [beside(i - 3), beside(i + 3)];
			const [x, y] = curve[i];
			const [ax, ay, bx, by] = [x - before[0], y - before[1], after[0] - x, after[1] - y];
			const [one, other] = [Math.hypot(ax, ay), Math.hypot(bx, by)];
			const isEnd = one < 1e-6 || other < 1e-6;
			turns.push(
				isEnd ? 0 : (2 * Math.atan2(ax * by - ay * bx, ax * bx + ay * by)) / (one + other),
			);
			const [left, right] = [beside(i - 1), beside(i + 1)];
			const step = Math.hypot(right[0] - left[0], right[1] - left[1]);
			const [lastX, lastY] = ways[i - 1] ?? [1, 0];
			// Where it turns right back, it goes to the side.
			ways.push(
				step < 1e-6 ? [-lastY, lastX] : [(right[0] - left[0]) / step, (right[1] - left[1]) / step],
			);

			if (i > 0) {
				const by = Math.hypot(x - curve[i - 1][0], y - curve[i - 1][1]);
				far.push(far[i - 1] + by);
				due.push(due[i - 1] + Math.sqrt(Math.abs(turns[i]) + 0.6) * by * 8);
			}
		}

		return { ribbon, curve, far, due, turns, ways };
	};

	// Each has two ends at least, so past half as many there's no room for more.
	const all = strokes.slice(0, Math.floor(most / 2)).map(measured);
	const lengths: number[] = [];
	/** How far along its ribbon each stroke begins. */
	const begins = all.map(({ ribbon: { of }, far }) => {
		const before = lengths[of] ?? 0;
		lengths[of] = before + far[far.length - 1];

		return before;
	});
	const wanted = all.map(({ due }) => Math.max(Math.ceil(due[due.length - 1]), 8));
	const fits = Math.min(
		(most - wanted.length * 2) / wanted.reduce((sum, count) => sum + count - 2, 1),
		1,
	);
	const places: {
		at: TPlace;
		way: TPlace;
		width: number;
		far: number;
		whose: number;
		share: number;
		isFirst: boolean;
	}[] = [];

	for (const [whose, { ribbon, curve, far, due, turns, ways }] of all.entries()) {
		const count = 2 + Math.floor((wanted[whose] - 2) * fits);
		let i = 0;

		for (let k = 0; k < count; k++) {
			const goal = (due[due.length - 1] * k) / (count - 1);

			while (i < curve.length - 2 && due[i + 1] < goal) {
				i++;
			}

			const by = Math.min((goal - due[i]) / Math.max(due[i + 1] - due[i], 1e-9), 1);
			const along = (list: number[]) => mix(list[i], list[i + 1], by);
			const turn = along(turns);
			const [wayX, wayY] = [0, 1].map((axis) => mix(ways[i][axis], ways[i + 1][axis], by));
			const length = Math.max(Math.hypot(wayX, wayY), 1e-9);
			// Wider than the bend it goes round, it would run into itself there.
			const room = 0.85 / Math.max(Math.abs(turn), 1e-3);
			const [x, y, wide, share] = axes.map((axis) => mix(curve[i][axis], curve[i + 1][axis], by));
			places.push({
				at: [x, y],
				way: [wayX / length, wayY / length],
				width: ((ribbon.width * wide) ** -4 + room ** -4) ** -0.25,
				far: begins[whose] + along(far),
				whose,
				share,
				isFirst: k === 0,
			});
		}
	}

	const besideOf = (i: number, by: number) => {
		const { whose } = places[i];
		const beside = places[i + by];

		if (beside?.whose === whose) {
			return beside;
		}

		const own = places.filter((place) => place.whose === whose);

		// The last place of a closed one is where its first one is.
		return strokes[whose].isClosed ? own[by < 0 ? own.length - 2 : 1] : places[i];
	};

	// It narrows and widens evenly, however sharp a bend is.
	for (let pass = 0; pass < 3; pass++) {
		const widths = places.map(
			({ width }, i) => width / 2 + (besideOf(i, -1).width + besideOf(i, 1).width) / 4,
		);

		for (const [i, width] of widths.entries()) {
			places[i].width = Math.min(width, places[i].width * 1.08);
		}
	}

	const starts = places.map((_, i) => i).filter((i) => places[i + 1] && !places[i + 1].isFirst);
	const pieces = starts.map((i) => {
		const [{ at, width, far, whose, share }, next] = [places[i], places[i + 1]];
		const { ribbon, far: ways } = all[whose];

		return {
			from: at,
			to: next.at,
			width: Math.max(width, next.width),
			far,
			round: ribbon.isClosed ? ways[ways.length - 1] : 0,
			whose,
			share: (share + next.share) / 2,
		};
	});
	/** Which piece of the same stroke was there before, by its place in the order. */
	const ranks = strokes.map((_, whose) =>
		(carried?.laid ?? []).flatMap((piece, rank) =>
			piece.whose === whose ? [{ rank, share: piece.share }] : [],
		),
	);
	const rankOf = ({ whose, share }: ILaidPiece) =>
		ranks[whose].reduce((best, one) =>
			Math.abs(one.share - share) < Math.abs(best.share - share) ? one : best,
		).rank;
	const order = carried
		? pieces
				.map((piece, i) => ({ i, rank: rankOf(piece) }))
				.sort((one, other) => one.rank - other.rank || one.i - other.i)
				.map(({ i }) => i)
		: inOrder(pieces);
	// A row each of: where it is and which way it goes, how it lies, and the order with the ends of its stroke.
	const rows = new Float32Array(most * 3 * 4);

	for (const [i, { at, way, width, far, whose }] of places.entries()) {
		rows.set([...at, ...way], i * 4);
		rows.set([width, far, strokes[whose].of, whose], (most + i) * 4);
	}

	for (const [k, piece] of order.entries()) {
		const { whose } = pieces[piece];
		const { far } = all[whose];
		rows.set(
			[starts[piece], begins[whose], begins[whose] + far[far.length - 1]],
			(most * 2 + k) * 4,
		);
	}

	return {
		rows,
		count: starts.length,
		lengths,
		laid: order.map((i): ILaidPiece => ({ whose: pieces[i].whose, share: pieces[i].share })),
	};
};

/**
 * How much of its ribbons is drawn at a moment, from their beginning.
 * They're drawn again as it plays, for one that rewinds, and on the way from one of a loop to the next.
 * It names nothing outside itself: a web page a gradient is saved as holds this function as it is.
 */
export const ribbonsDrawn = (time: number, by: number, rewind: number, areSame: boolean) => {
	if (by > 0) {
		// Those of the next wait until the ones before are gone.
		return areSame ? 1 : Math.abs(1 - by * 2);
	}

	return 1 - rewind * (0.5 - 0.5 * Math.cos(time * Math.PI * 2));
};

export const areSameRibbons = (one: TGradientRibbon[], other: TGradientRibbon[]) =>
	one === other || JSON.stringify(one) === JSON.stringify(other);

/** The ribbons over a gradient at a moment, and how much of each is drawn by then. */
export interface IRibbonsNow {
	ribbons: TGradientRibbon[];
	seen: number;
	/** How many of them, from the first on, are there whole all the same. */
	kept?: number;
}

/** In a loop that builds up, those that two of it begin with stay while one becomes the other. */
export const ribbonsAt = (
	gradient: TGradient,
	time: number,
	arrived = 1,
	buildsUp = false,
): IRibbonsNow => {
	const { from, to, by } = momentAt(gradient, time);

	if (buildsUp && to) {
		const isLonger = to.ribbons.length > from.ribbons.length;
		const [some, all] = isLonger ? [from.ribbons, to.ribbons] : [to.ribbons, from.ribbons];

		if (areSameRibbons(some, all.slice(0, some.length))) {
			return { ribbons: all, seen: isLonger ? by : 1 - by, kept: some.length };
		}
	}

	const areSame = to !== null && areSameRibbons(from.ribbons, to.ribbons);
	const rewind = gradient.others.length > 0 ? 0 : gradient.rewind;
	const seen = ribbonsDrawn(time, by, rewind, areSame) * arrived;
	const { ribbons } = to && by >= 0.5 ? to : from;

	return { ribbons: seen > 0 ? ribbons : [], seen };
};
