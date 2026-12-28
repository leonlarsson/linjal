/**
 * Paths drawn with fewer points where nobody can see the difference. What's drawn is often made
 * of many short pieces (a line's outline, a wave's), and a path that moves says each of its
 * points at every keyframe. The same ones are left out at every one, so its make stays its own.
 */

/** A path's letters and its numbers at each of its moments. */
export interface IMade {
	make: string;
	rows: ArrayLike<number>[];
}

/** How many places along a curve are looked at to see whether another says the same. */
const PLACES = [0.25, 0.5, 0.75, 1];

/** The farthest piece one after `from` that `fits` from there, tried in steps that double. */
const farthestPiece = (from: number, last: number, fits: (to: number) => boolean) => {
	let good = from;
	let step = 1;
	let bad = last + 1;

	while (good < last) {
		const next = Math.min(from + step, last);

		if (!fits(next)) {
			bad = next;
			break;
		}

		good = next;
		step *= 2;
	}

	while (bad - good > 1) {
		const middle = (good + bad) >> 1;

		if (fits(middle)) {
			good = middle;
		} else {
			bad = middle;
		}
	}

	return good;
};

/** Whether the ends of lines `at` one to `to` another lie on the way from a place to the last. */
const isOneLine = (
	row: ArrayLike<number>,
	x: number,
	y: number,
	at: number,
	to: number,
	allowed: number,
) => {
	const [dx, dy] = [row[to] - x, row[to + 1] - y];
	const length = Math.hypot(dx, dy);
	let gone = -allowed;

	for (let i = at; i < to; i += 2) {
		const [px, py] = [row[i] - x, row[i + 1] - y];

		if (length < 1e-9) {
			if (Math.hypot(px, py) > allowed) {
				return false;
			}

			continue;
		}

		const along = (px * dx + py * dy) / length;

		// Off the way, or back along it: a corner is kept.
		if (Math.abs(px * dy - py * dx) / length > allowed || along < gone - allowed) {
			return false;
		}

		gone = Math.max(gone, along);

		if (along > length + allowed) {
			return false;
		}
	}

	return true;
};

/** Places along a stretch of a path, and how far along it each is. */
interface IPlaces {
	xs: number[];
	ys: number[];
	gone: number[];
}

type THandles = [x1: number, y1: number, x2: number, y2: number];

/** Whether a path turns too sharply for a curve to go round: more than about 20°. */
const isCorner = (inX: number, inY: number, outX: number, outY: number) => {
	const sizes = Math.hypot(inX, inY) * Math.hypot(outX, outY);

	return sizes > 1e-9 && inX * outX + inY * outY < sizes * 0.94;
};

/** Places along the curves from `at` to `to`; null when there's a corner between two of them. */
const alongCurves = (
	row: ArrayLike<number>,
	x: number,
	y: number,
	at: number,
	to: number,
): IPlaces | null => {
	const places: IPlaces = { xs: [], ys: [], gone: [] };
	let [fromX, fromY, lastX, lastY, gone] = [x, y, x, y, 0];

	for (let i = at; i <= to; i += 6) {
		for (const t of PLACES) {
			const u = 1 - t;
			const [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
			const px = a * fromX + b * row[i] + c * row[i + 2] + d * row[i + 4];
			const py = a * fromY + b * row[i + 1] + c * row[i + 3] + d * row[i + 5];
			gone += Math.hypot(px - lastX, py - lastY);
			places.xs.push(px);
			places.ys.push(py);
			places.gone.push(gone);
			[lastX, lastY] = [px, py];
		}

		if (
			i < to &&
			isCorner(
				row[i + 4] - row[i + 2],
				row[i + 5] - row[i + 3],
				row[i + 6] - row[i + 4],
				row[i + 7] - row[i + 5],
			)
		) {
			return null;
		}

		[fromX, fromY] = [row[i + 4], row[i + 5]];
	}

	return places;
};

/**
 * The handles of the one curve that goes from a place through others to the last of them, by
 * least squares, or null when it would be farther off than `allowed` somewhere.
 */
const oneCurve = (
	x: number,
	y: number,
	{ xs, ys, gone }: IPlaces,
	allowed: number,
): THandles | null => {
	const last = xs.length - 1;
	const whole = gone[last];

	if (whole < 1e-9) {
		return [x, y, x, y];
	}

	const [endX, endY] = [xs[last], ys[last]];
	const steps = gone.map((share) => share / whole);

	for (let go = 0; go < 4; go++) {
		let [aa, ab, bb, ax, bx, ay, by] = [0, 0, 0, 0, 0, 0, 0];

		for (let i = 0; i < last; i++) {
			const t = steps[i];
			const u = 1 - t;
			const [a, b] = [3 * u * u * t, 3 * u * t * t];
			const restX = xs[i] - u * u * u * x - t * t * t * endX;
			const restY = ys[i] - u * u * u * y - t * t * t * endY;
			aa += a * a;
			ab += a * b;
			bb += b * b;
			ax += a * restX;
			bx += b * restX;
			ay += a * restY;
			by += b * restY;
		}

		const size = aa * bb - ab * ab;

		if (Math.abs(size) < 1e-12) {
			return null;
		}

		const handles: THandles = [
			(ax * bb - bx * ab) / size,
			(ay * bb - by * ab) / size,
			(bx * aa - ax * ab) / size,
			(by * aa - ay * ab) / size,
		];
		const [x1, y1, x2, y2] = handles;
		let most = 0;

		for (let i = 0; i < last; i++) {
			const t = steps[i];
			const u = 1 - t;
			const [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
			const offX = a * x + b * x1 + c * x2 + d * endX - xs[i];
			const offY = a * y + b * y1 + c * y2 + d * endY - ys[i];
			most = Math.max(most, Math.hypot(offX, offY));
			// Each place's own spot on it, by a step of Newton's.
			const dx = 3 * u * u * (x1 - x) + 6 * u * t * (x2 - x1) + 3 * t * t * (endX - x2);
			const dy = 3 * u * u * (y1 - y) + 6 * u * t * (y2 - y1) + 3 * t * t * (endY - y2);
			const speed = dx * dx + dy * dy;

			if (speed > 1e-9) {
				steps[i] = Math.min(Math.max(t - (offX * dx + offY * dy) / speed, 0), 1);
			}
		}

		if (most <= allowed) {
			return handles;
		}

		// This far off, more goes won't bring it near.
		if (most > allowed * [30, 6, 3, 1][go]) {
			return null;
		}
	}

	return null;
};

/** A path with the pieces that say nothing left out, none of it moved by more than `allowed`. */
export const withFewerPoints = (made: IMade, allowed: number): IMade => {
	const { make, rows } = made;

	if (make.startsWith("D") || make.includes("O") || make.length < 5) {
		return made;
	}

	let less = "";
	const kept: number[][] = rows.map(() => []);
	// Where each row's pen is.
	const pens = rows.map(() => [0, 0]);
	/** One curve in each row, or null when one of them has none. */
	const curvesOver = (
		all: ArrayLike<number>[],
		along: (row: ArrayLike<number>, j: number) => IPlaces | null,
	) => {
		const found: THandles[] = [];

		for (let j = 0; j < all.length; j++) {
			const places = along(all[j], j);
			const one = places && oneCurve(pens[j][0], pens[j][1], places, allowed);

			if (!one) {
				return null;
			}

			found.push(one);
		}

		return found;
	};
	let at = 0;

	for (let i = 0; i < make.length; ) {
		const letter = make[i];

		if (letter === "Z") {
			less += letter;
			i++;
			// The pen goes home, but nothing is ever drawn on from there without a move.
			continue;
		}

		if (letter === "M") {
			rows.forEach((row, j) => {
				pens[j] = [row[at], row[at + 1]];
				kept[j].push(row[at], row[at + 1]);
			});
			less += letter;
			at += 2;
			i++;
			continue;
		}

		let end = i;

		while (make[end + 1] === letter) {
			end++;
		}

		const size = letter === "C" ? 6 : 2;
		const start = at;
		const first = i;

		while (i <= end) {
			const own = start + (i - first) * size;

			if (letter === "L") {
				const to = farthestPiece(i, end, (piece) =>
					rows.every((row, j) =>
						isOneLine(row, pens[j][0], pens[j][1], own, start + (piece - first) * size, allowed),
					),
				);
				const last = start + (to - first) * size;
				rows.forEach((row, j) => {
					pens[j] = [row[last], row[last + 1]];
					kept[j].push(...pens[j]);
				});
				i = to + 1;
			} else {
				let handles: THandles[] = [];
				const to = farthestPiece(i, end, (piece) => {
					const found = curvesOver(rows, (row, j) =>
						alongCurves(row, pens[j][0], pens[j][1], own, start + (piece - first) * size),
					);
					handles = found ?? handles;

					return found !== null;
				});
				const last = start + (to - first) * size;
				rows.forEach((row, j) => {
					kept[j].push(
						...(to > i ? handles[j] : [row[last], row[last + 1], row[last + 2], row[last + 3]]),
						row[last + 4],
						row[last + 5],
					);
					pens[j] = [row[last + 4], row[last + 5]];
				});
				i = to + 1;
			}

			less += letter;
		}

		at = start + (end - first + 1) * size;
	}

	return less.length === make.length ? made : { make: less, rows: kept };
};
