import { applyMatrix, TAU, type TMatrix, type TVec } from "#/lib/math";

import { type TPath, type TSegment, walkPath } from "../../geometry/path";

/**
 * What an outline is built of: its corners, the handles that bend its curves, and which way its lines go on.
 * All on the page, so marks of one size can be put on any of them.
 */
export interface IBones {
	corners: TVec[];
	/** From a point of a curve to its handle. */
	handles: [TVec, TVec][];
	/** Where a line ends or turns sharply, the way it would have gone on, and how long the line was. */
	tails: { at: TVec; way: TVec; long: number }[];
}

/** A line that turns less than this in a point runs on through it: some fifteen degrees. */
const RUNS_ON = 0.965;

const wayFrom = (from: TVec, to: TVec): TVec => {
	const [x, y] = [to[0] - from[0], to[1] - from[1]];
	const long = Math.sqrt(x * x + y * y) || 1;

	return [x / long, y / long];
};

/** One run of an outline: its points, with the handles of the piece that leads to each. */
interface IRunPoint {
	at: TVec;
	handles?: [TVec, TVec];
}

const isSame = (a: TVec, b: TVec) => Math.abs(a[0] - b[0]) < 1e-3 && Math.abs(a[1] - b[1]) < 1e-3;

const addRun = (bones: IBones, run: IRunPoint[], isClosed: boolean) => {
	const points = run.filter(
		(point, i) => i === 0 || point.handles || !isSame(point.at, run[i - 1].at),
	);
	const closesItself = points.length > 2 && isSame(points[0].at, points[points.length - 1].at);
	const isLoop = isClosed || closesItself;

	if (closesItself) {
		points[0] = { at: points[0].at, handles: points[points.length - 1].handles };
		points.pop();
	}

	const count = points.length;

	if (count < 2) {
		return;
	}

	/** The way in to a point and the way out of it, straight or along the curve. */
	const waysAt = (i: number) => {
		const { at, handles } = points[i];
		const next = points[(i + 1) % count];

		return {
			into: wayFrom(handles ? handles[1] : points[(i + count - 1) % count].at, at),
			out: wayFrom(at, next.handles ? next.handles[0] : next.at),
		};
	};
	const turns = points.map((_, i): "end" | "sharp" | "none" => {
		if (!isLoop && (i === 0 || i === count - 1)) {
			return "end";
		}

		const { into, out } = waysAt(i);

		return into[0] * out[0] + into[1] * out[1] < RUNS_ON ? "sharp" : "none";
	});
	const isCorner = points.map(
		({ handles }, i) => turns[i] !== "none" || handles || points[(i + 1) % count].handles,
	);
	const first = turns.findIndex((turn) => turn !== "none");
	const start = Math.max(first, 0);
	let long = 0;
	let from: { at: TVec; way: TVec } | null = null;

	for (let step = 0; step <= (isLoop ? count : count - 1 - start); step++) {
		const i = (start + step) % count;
		const { at, handles } = points[i];
		const before = points[(i + count - 1) % count].at;

		if (step > 0) {
			long += Math.hypot(at[0] - before[0], at[1] - before[1]);

			if (handles) {
				bones.handles.push([before, handles[0]], [at, handles[1]]);
			}
		}

		if (isCorner[i] && step < count) {
			bones.corners.push(at);
		}

		if (turns[i] !== "none") {
			const { into, out } = waysAt(i);

			if (step > 0 && from) {
				bones.tails.push({ ...from, long }, { at, way: into, long });
			}

			from = { at, way: [-out[0], -out[1]] };
			long = 0;
		}
	}
};

/**
 * An outline without the sides that others have drawn already, which it adds its own to.
 * Drawn twice, once from either end, the dashes of a side would fill each other's gaps.
 */
export const sidesNotIn = (path: TPath, drawn: Set<string>): TPath => {
	const made: TPath = [];
	const nameOf = ([x, y]: TVec) => `${Math.round(x * 20)} ${Math.round(y * 20)}`;
	let start: TVec = [0, 0];
	let at: TVec = [0, 0];
	let isDown = false;
	const side = (to: TVec, piece: TSegment) => {
		const [from, end] = [nameOf(at), nameOf(to)];
		const bend = piece[0] === "C" ? ` ${nameOf([piece[1] + piece[3], piece[2] + piece[4]])}` : "";
		const name = (from < end ? `${from} ${end}` : `${end} ${from}`) + bend;

		if (from !== end && !drawn.has(name)) {
			if (!isDown) {
				made.push(["M", ...at]);
			}

			made.push(piece);
			drawn.add(name);
			isDown = true;
		} else if (from !== end) {
			isDown = false;
		}

		at = to;
	};

	for (const segment of path) {
		switch (segment[0]) {
			case "M":
				start = [segment[1], segment[2]];
				at = start;
				isDown = false;
				break;
			case "L":
				side([segment[1], segment[2]], segment);
				break;
			case "C":
				side([segment[5], segment[6]], segment);
				break;
			case "Z":
				side(start, ["L", ...start]);
				break;
			default:
				made.push(segment);
				isDown = false;
		}
	}

	return made;
};

/** How thick what an outline goes round is, taken as a band: small letters and hairlines are thin. */
export const thicknessOf = (path: TPath): number => {
	let [area, round] = [0, 0];
	let start: TVec = [0, 0];
	let at: TVec = [0, 0];
	const on = (x: number, y: number) => {
		area += (at[0] * y - at[1] * x) / 2;
		round += Math.hypot(x - at[0], y - at[1]);
		at = [x, y];
	};
	const alone = (its: number, itsRound: number) => {
		area += its;
		round += itsRound;
	};

	walkPath(path, {
		move: (x, y) => {
			on(...start);
			start = [x, y];
			at = start;
		},
		line: on,
		curve: (x1, y1, x2, y2, x, y) => {
			on((at[0] + 3 * x1 + 3 * x2 + x) / 8, (at[1] + 3 * y1 + 3 * y2 + y) / 8);
			on(x, y);
		},
		close: () => on(...start),
		circle: (_x, _y, r) => alone(Math.PI * r * r, TAU * r),
		rect: (_x, _y, width, height) => alone(width * height, 2 * (width + height)),
		pill: (_x, _y, width, height) => alone(width * height * 0.7, 2 * (width + height)),
		row: () => undefined,
	});
	on(...start);

	return round > 0 ? (2 * Math.abs(area)) / round : 0;
};

/** The bones of an outline; what's round, a circle or a pill, has none. */
export const bonesOf = (path: TPath, matrix: TMatrix): IBones => {
	const bones: IBones = { corners: [], handles: [], tails: [] };
	let run: IRunPoint[] = [];
	const on = (x: number, y: number) => applyMatrix(matrix, [x, y]);
	const end = (isClosed: boolean) => {
		addRun(bones, run, isClosed);
		run = [];
	};

	walkPath(path, {
		move: (x, y) => {
			end(false);
			run = [{ at: on(x, y) }];
		},
		line: (x, y) => run.push({ at: on(x, y) }),
		curve: (x1, y1, x2, y2, x, y) => run.push({ at: on(x, y), handles: [on(x1, y1), on(x2, y2)] }),
		close: () => end(true),
		circle: () => end(false),
		rect: (x, y, width, height) => {
			end(false);
			run = [
				{ at: on(x, y) },
				{ at: on(x + width, y) },
				{ at: on(x + width, y + height) },
				{ at: on(x, y + height) },
			];
			end(true);
		},
		pill: () => end(false),
		row: (from, to, y) => {
			end(false);
			run = [{ at: on(from, y) }, { at: on(to, y) }];
			end(false);
		},
	});
	end(false);

	return bones;
};
