import { applyMatrix, clamp, scaleOf, type TMatrix, type TVec } from "#/lib/math";

import type { IDrawItem } from "../../display/drawList";
import type { TPath } from "../../geometry/path";
import { runsOf, sortUpward } from "../pictureInks";

const CROSSING = 256;

const LOOKS = 3;

/** Marks smaller than this, in places, are put down by how much of a place they cover. */
const SMALL_MARK = 2;

/** How much of each place in a grid a path covers. One is used again and again, wiped between paths. */
export const makeCover = (width: number, height: number) => {
	const cover = new Float32Array(width * height);
	const met = { minX: width, minY: height, maxX: 0, maxY: 0 };
	const rows: number[][] = Array.from({ length: height * LOOKS }, () => []);

	const addEdge = (from: TVec, to: TVec, looks: number) => {
		const isDown = to[1] > from[1];
		const [top, foot] = isDown ? [from, to] : [to, from];
		const first = Math.max(Math.ceil(top[1] * looks - 0.5), 0);
		const last = Math.min(Math.ceil(foot[1] * looks - 0.5), height * looks);

		if (last <= first) {
			return;
		}

		const slope = (foot[0] - top[0]) / (foot[1] - top[1]);

		for (let row = first; row < last; row++) {
			const x = top[0] + ((row + 0.5) / looks - top[1]) * slope;
			rows[row].push(Math.round((clamp(x, -1, width + 1) + 1) * CROSSING) * 2 + (isDown ? 1 : 0));
		}

		met.minY = Math.min(met.minY, Math.floor(first / looks));
		met.maxY = Math.max(met.maxY, Math.ceil(last / looks));
	};

	const coverStretch = (y: number, from: number, to: number, share: number) => {
		const [a, b] = [Math.max(from, 0), Math.min(to, width)];

		if (b <= a) {
			return;
		}

		const isWhole = share === 1;
		const first = isWhole ? Math.ceil(a - 0.5) : Math.floor(a);
		const last = isWhole ? Math.ceil(b - 0.5) : Math.min(Math.ceil(b), width);

		for (let x = first; x < last; x++) {
			cover[y * width + x] += isWhole ? 1 : (Math.min(b, x + 1) - Math.max(a, x)) * share;
		}

		met.minX = Math.min(met.minX, first);
		met.maxX = Math.max(met.maxX, last);
	};

	/** What the edges added enclose, by the nonzero rule or the even-odd one. */
	const coverEnclosed = (looks: number, isNonzero: boolean) => {
		for (let row = met.minY * looks; row < Math.min(met.maxY, height) * looks; row++) {
			const crossings = rows[row];
			sortUpward(crossings);
			let depth = 0;

			for (let i = 0; i + 1 < crossings.length; i++) {
				depth += isNonzero ? (crossings[i] % 2 === 1 ? 1 : -1) : i % 2 === 0 ? 1 : -1;

				if (depth !== 0) {
					const [from, to] = [Math.floor(crossings[i] / 2), Math.floor(crossings[i + 1] / 2)];
					coverStretch(Math.floor(row / looks), from / CROSSING - 1, to / CROSSING - 1, 1 / looks);
				}
			}

			crossings.length = 0;
		}
	};

	const coverBox = (x0: number, y0: number, x1: number, y1: number) => {
		const [minX, minY] = [Math.max(Math.floor(x0), 0), Math.max(Math.floor(y0), 0)];
		const [maxX, maxY] = [Math.min(Math.ceil(x1), width), Math.min(Math.ceil(y1), height)];

		if (maxX <= minX || maxY <= minY) {
			return;
		}

		for (let y = minY; y < maxY; y++) {
			const high = Math.min(y1, y + 1) - Math.max(y0, y);

			for (let x = minX; x < maxX; x++) {
				cover[y * width + x] += (Math.min(x1, x + 1) - Math.max(x0, x)) * high;
			}
		}

		met.minX = Math.min(met.minX, minX);
		met.minY = Math.min(met.minY, minY);
		met.maxX = Math.max(met.maxX, maxX);
		met.maxY = Math.max(met.maxY, maxY);
	};

	/** Whether a path is nothing but marks too small for their outlines to be worth walking; covers them if so. */
	const coverSmallMarks = (path: TPath, toGrid: TMatrix) => {
		const by = scaleOf(toGrid);

		if (
			!path.every(
				(segment) => segment[0] === "D" && Math.max(segment[2], segment[4] ?? 0) * by < SMALL_MARK,
			)
		) {
			return false;
		}

		for (const segment of path) {
			if (segment[0] !== "D") {
				continue;
			}

			const [, outline, size, spots, tall = size] = segment;
			const full =
				outline === "square"
					? 1
					: outline === "diamond"
						? 0.5
						: outline === "plus"
							? 5 / 9
							: outline === "cross" || outline.startsWith("char ")
								? 0.5
								: outline === "pill"
									? 0.9
									: Math.PI / 4;
			const [w, h] = [(size * by * Math.sqrt(full)) / 2, (tall * by * Math.sqrt(full)) / 2];

			for (let i = 0; i < spots.length; i += 2) {
				const [x, y] = applyMatrix(toGrid, [spots[i], spots[i + 1]]);
				coverBox(x - w, y - h, x + w, y + h);
			}
		}

		return true;
	};

	const coverFill = (path: TPath, toGrid: TMatrix, isNonzero: boolean, isHard: boolean) => {
		if (path.length === 0 || coverSmallMarks(path, toGrid)) {
			return;
		}

		// Cells that lie side by side each take whole places, or what's under would show between them.
		const looks = isHard ? 1 : LOOKS;

		for (const { points } of runsOf(path, toGrid)) {
			for (let i = 0; points.length > 1 && i < points.length; i++) {
				addEdge(points[i], points[(i + 1) % points.length], looks);
			}
		}

		coverEnclosed(looks, isNonzero);
	};

	/** Covers a line, each piece of it a box; gives how strongly it's seen, as a hair is less than a place wide. */
	const coverStroke = (
		path: TPath,
		toGrid: TMatrix,
		{ width: wide, cap, dash, dashOffset }: NonNullable<IDrawItem["stroke"]>,
	) => {
		const by = scaleOf(toGrid);
		const own = wide * by;
		const half = Math.max(own, 1) / 2;
		const [on, off] = dash ? [dash[0] * by, dash[1] * by] : [0, 0];
		const past = cap === "butt" ? 0 : cap === "square" ? own / 2 : own * 0.44;
		const isDashed = on + off > 1.5;
		// The eye makes more of a hairline than its width.
		let seen = Math.min(own, 1) ** 0.6;

		if (dash && !isDashed && on + off > 0) {
			seen *= Math.min((on + past * 2) / (on + off), 1);
		}

		const piece = (a: TVec, b: TVec, from: number, to: number) => {
			const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
			const [ux, uy] = [(b[0] - a[0]) / far, (b[1] - a[1]) / far];
			const [nx, ny] = [-uy * half, ux * half];
			const [ax, ay] = [a[0] + ux * from, a[1] + uy * from];
			const [bx, by1] = [a[0] + ux * to, a[1] + uy * to];
			const corners: TVec[] = [
				[ax + nx, ay + ny],
				[bx + nx, by1 + ny],
				[bx - nx, by1 - ny],
				[ax - nx, ay - ny],
			];
			corners.forEach((corner, i) => {
				addEdge(corner, corners[(i + 1) % 4], LOOKS);
			});
		};

		for (const { points, isClosed } of runsOf(path, toGrid)) {
			const all = isClosed ? [...points, points[0]] : points;
			let gone = isDashed ? dashOffset * by : 0;

			for (let i = 0; i + 1 < all.length; i++) {
				const [a, b] = [all[i], all[i + 1]];
				const far = Math.hypot(b[0] - a[0], b[1] - a[1]);

				if (isDashed) {
					for (let k = Math.floor(gone / (on + off)); k * (on + off) < gone + far; k++) {
						const [from, to] = [k * (on + off) - gone, k * (on + off) + on - gone];

						if (to >= 0) {
							piece(a, b, Math.max(from, 0) - past, Math.min(to, far) + past);
						}
					}
				} else if (far > 0) {
					// A little past a bend, so there's no notch on its outer side.
					const bend = Math.min(half * 0.6, far);
					const isEnd = !isClosed && i + 2 === all.length;
					const isStart = !isClosed && i === 0;
					piece(a, b, isStart ? -past : -bend, far + (isEnd ? past : bend));
				}

				gone += far;
			}
		}

		coverEnclosed(LOOKS, true);

		return seen;
	};

	const wipeCover = () => {
		for (let y = met.minY; y < Math.min(met.maxY, height); y++) {
			cover.fill(0, y * width + met.minX, y * width + met.maxX);
		}

		Object.assign(met, { minX: width, minY: height, maxX: 0, maxY: 0 });
	};

	return { cover, met, coverFill, coverStroke, wipeCover };
};

export type TCover = ReturnType<typeof makeCover>;
