import { applyMatrix, invert, multiply, radToDeg, type TMatrix, type TVec } from "#/lib/math";

import { eachRow, type IPathRun, Rows } from "./follow";

/**
 * Where a thing goes, turns and grows, apart from what it looks like: so that it's drawn once,
 * and what moves is a place, an angle and a size. Things that move as one say it once together.
 */

/** From how a thing is written to where it is at each moment. */
export interface IMove {
	/** The first moment it says anything of. */
	from: number;
	matrices: Rows;
}

const matrixAt = (rows: Rows, at: number) => rows.row(at) as unknown as TMatrix;

/** How much a matrix grows what it's grown most by. */
export const mostScaleOf = (matrix: ArrayLike<number>) => {
	const [a, b, c, d] = [matrix[0], matrix[1], matrix[2], matrix[3]];
	// The larger of its two stretches.
	const sum = a * a + b * b + c * c + d * d;
	const turned = a * d - b * c;

	return Math.sqrt((sum + Math.sqrt(Math.max(sum * sum - 4 * turned * turned, 0))) / 2);
};

/** The points a path's numbers hold, and how large each piece is that has a size of its own. */
const pointsOf = (make: string, row: ArrayLike<number>) => {
	const points: number[] = [];
	const sizes: number[] = [];

	if (make.startsWith("D")) {
		sizes.push(row[0]);

		for (let i = 1; i < row.length; i++) {
			points.push(row[i]);
		}

		return { points, sizes };
	}

	if (!make.includes("O")) {
		return { points: row, sizes };
	}

	let at = 0;

	for (const letter of make) {
		const count = letter === "C" ? 6 : letter === "Z" ? 0 : 2;

		for (let i = 0; i < count; i++) {
			points.push(row[at++]);
		}

		if (letter === "O") {
			sizes.push(row[at++]);
		}
	}

	return { points, sizes };
};

/**
 * How a path that keeps its make is moved, turned and resized from its first moment to each of
 * the others, where that's all that happens to it; null when it changes its shape too.
 */
export const moveOfPath = (
	{ make, rows }: IPathRun,
	tolerance: number,
	keepsSize: boolean,
	isUnseen: (at: number) => boolean,
): Rows | null => {
	const first = pointsOf(make, rows.row(0));
	const count = first.points.length / 2;

	if (count < 2) {
		return null;
	}

	let [middleX, middleY] = [0, 0];

	for (let i = 0; i < count; i++) {
		middleX += first.points[i * 2] / count;
		middleY += first.points[i * 2 + 1] / count;
	}

	let spread = 0;

	for (let i = 0; i < count; i++) {
		spread += (first.points[i * 2] - middleX) ** 2 + (first.points[i * 2 + 1] - middleY) ** 2;
	}

	if (spread < 1e-9) {
		return null;
	}

	const matrices = new Rows(6);
	matrices.push([1, 0, 0, 1, 0, 0]);

	for (let at = 1; at < rows.stored; at++) {
		if (isUnseen(at)) {
			matrices.holdTo(at + 1);
			continue;
		}

		const now = pointsOf(make, rows.row(at));
		let [toX, toY] = [0, 0];

		for (let i = 0; i < count; i++) {
			toX += now.points[i * 2] / count;
			toY += now.points[i * 2 + 1] / count;
		}

		// The turn and size that bring the first points nearest to these.
		let [along, across] = [0, 0];

		for (let i = 0; i < count; i++) {
			const [x, y] = [first.points[i * 2] - middleX, first.points[i * 2 + 1] - middleY];
			const [u, v] = [now.points[i * 2] - toX, now.points[i * 2 + 1] - toY];
			along += x * u + y * v;
			across += x * v - y * u;
		}

		let [a, b] = [along / spread, across / spread];

		if (keepsSize) {
			const size = Math.hypot(a, b) || 1;
			[a, b] = [a / size, b / size];
		}

		const size = Math.hypot(a, b);

		if (now.sizes.some((one, i) => Math.abs(one - first.sizes[i] * size) > tolerance)) {
			return null;
		}

		const e = toX - a * middleX + b * middleY;
		const f = toY - b * middleX - a * middleY;

		for (let i = 0; i < count; i++) {
			const [x, y] = [first.points[i * 2], first.points[i * 2 + 1]];

			if (
				Math.abs(a * x - b * y + e - now.points[i * 2]) > tolerance ||
				Math.abs(b * x + a * y + f - now.points[i * 2 + 1]) > tolerance
			) {
				return null;
			}
		}

		matrices.push([a, b, -b, a, e, f]);
	}

	matrices.holdTo(rows.count);

	return matrices;
};

/** Two moves one after the other, `then` of the page and `first` of the thing itself. */
export const bothMoves = (then: Rows, first: Rows | null): Rows => {
	if (!first) {
		return then;
	}

	const longer = then.stored > first.stored ? then : first;

	return eachRow(longer, 6, (_, at) => multiply(matrixAt(then, at), matrixAt(first, at)));
};

/** The moves as seen from where the thing is at its first moment; null when it has no size then. */
export const fromFirst = (matrices: Rows): Rows | null => {
	const first = matrixAt(matrices, 0);

	if (Math.abs(first[0] * first[3] - first[1] * first[2]) < 1e-6) {
		return null;
	}

	const back = invert(first);

	return eachRow(matrices, 6, (_, at) =>
		at === 0 ? [1, 0, 0, 1, 0, 0] : multiply(matrixAt(matrices, at), back),
	);
};

/** Whether two moves take these places to the same spots, at every moment either is seen. */
export const isSameMove = (
	one: Rows,
	other: Rows,
	places: TVec[],
	tolerance: number,
	isUnseen: (at: number) => boolean,
) => {
	if (one === other) {
		return true;
	}

	if (one.count !== other.count) {
		return false;
	}

	for (let at = Math.max(one.stored, other.stored) - 1; at >= 0; at--) {
		if (isUnseen(at)) {
			continue;
		}

		const [a, b] = [matrixAt(one, at), matrixAt(other, at)];

		for (const place of places) {
			const [x1, y1] = applyMatrix(a, place);
			const [x2, y2] = applyMatrix(b, place);

			if (Math.abs(x1 - x2) > tolerance || Math.abs(y1 - y2) > tolerance) {
				return false;
			}
		}
	}

	return true;
};

/** A move taken apart: how far its pivot goes, how far round it things turn, and how they grow. */
export interface ITurn {
	pivot: TVec;
	/** Each a row a moment. */
	places: Rows;
	angles: Rows;
	sizes: Rows;
	/** How far it leans, in degrees; null when it never does. */
	leans: Rows | null;
}

/**
 * The point that stays most still under a move: what a wheel turns round, however it's pushed
 * about while it does. Found by least squares over how each moment differs from the one before.
 */
const pivotOf = (matrices: Rows, isUnseen: (at: number) => boolean): TVec => {
	let [xx, xy, yy, x, y] = [0, 0, 0, 0, 0];

	for (let at = 1; at < matrices.stored; at++) {
		if (isUnseen(at) || isUnseen(at - 1)) {
			continue;
		}

		const now = matrixAt(matrices, at);
		const before = matrixAt(matrices, at - 1);
		const [a, b, c, d, e, f] = now.map((value, i) => value - before[i]);
		xx += a * a + b * b;
		xy += a * c + b * d;
		yy += c * c + d * d;
		x -= a * e + b * f;
		y -= c * e + d * f;
	}

	const whole = xx * yy - xy * xy;
	const most = Math.max(xx, yy);

	if (most < 1e-9) {
		return [0, 0];
	}

	// Grown one way alone, there's a line of such points: the nearest to the corner will do.
	if (whole < most * most * 1e-6) {
		return xx >= yy ? [x / xx, 0] : [0, y / yy];
	}

	return [(x * yy - y * xy) / whole, (y * xx - x * xy) / whole];
};

/** A move as places, angles and sizes, which a browser can go between; a matrix it can't. */
export const takenApart = (
	matrices: Rows,
	isUnseen: (at: number) => boolean,
	/** How finely the pivot is written, so it's the same one wherever it's said. */
	decimals: number,
): ITurn => {
	const pivot = pivotOf(matrices, isUnseen).map(
		(value) => Math.round(value * 10 ** decimals) / 10 ** decimals,
	) as TVec;
	const places = new Rows(2);
	const angles = new Rows(1);
	const sizes = new Rows(2);
	const leans = new Rows(1);
	let leansEver = false;
	let last = 0;
	let widest = 0;
	let lastAcross = 0;

	for (let at = 0; at < matrices.stored; at++) {
		const matrix = matrixAt(matrices, at);
		const [a, b, c, d] = matrix;
		const [x, y] = applyMatrix(matrix, pivot);
		places.push([x - pivot[0], y - pivot[1]]);
		const across = Math.hypot(a, b);
		const turned = a * d - b * c;
		const hasSize = across > 1e-9;
		const hasHeight = Math.hypot(c, d) > 1e-9;
		// With no size it has no angle either: the last one it had.
		let angle = hasSize
			? radToDeg(Math.atan2(b, a))
			: hasHeight
				? radToDeg(Math.atan2(-c, d))
				: last;
		widest = Math.max(widest, across);
		// Turned over like a card, a thing goes through nothing and comes out the other way: a
		// size under 0, not half a turn made in no time.
		const isEdgeOn = Math.min(across, lastAcross) < widest * 0.3;
		const step = isEdgeOn ? 180 : 360;
		const steps = Math.round((last - angle) / step);
		const facing = isEdgeOn && Math.abs(steps) % 2 === 1 ? -1 : 1;
		angle += steps * step;
		last = angle;
		lastAcross = across;
		angles.push([angle]);
		const down = hasSize ? turned / across : Math.hypot(c, d);
		sizes.push([across * facing, down * facing]);
		const lean = hasSize && Math.abs(turned) > 1e-9 ? (a * c + b * d) / turned : 0;
		leansEver ||= Math.abs(lean) > 1e-5;
		leans.push([radToDeg(Math.atan(lean))]);
	}

	for (const rows of [places, angles, sizes, leans]) {
		rows.holdTo(matrices.count);
	}

	return { pivot, places, angles, sizes, leans: leansEver ? leans : null };
};
