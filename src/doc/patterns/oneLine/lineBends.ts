import { type TCurve } from "#/doc/geometry/bezier";
import type { TPattern } from "#/doc/patterns/patternSchema";
import { clamp, cross, distance, lerp, lerpVec, mod, type TVec } from "#/lib/math";

import { type IRoute } from "./oneLineRoutes";

export interface IBend {
	curve: TCurve;
	isStraight: boolean;
	sizes: [number, number];
	/** Whether it starts at a corner that isn't rounded. */
	startsSharp: boolean;
}

/** A place the line turns at, or its end. */
interface ICorner {
	at: TVec;
	size: number;
}

const straightOf = (a: TVec, b: TVec): TCurve => [a, lerpVec(a, b, 1 / 3), lerpVec(a, b, 2 / 3), b];

const shiftedRow = (y: number, zigzag: number) => {
	const up = mod(y - 0.5, 2);

	return (up < 1 ? up * 2 - 1 : 3 - up * 2) * 0.25 * zigzag;
};

const roundsOf = (corners: ICorner[], isClosed: boolean, roundness: number): number[] => {
	const count = corners.length;
	const keyOf = (x: number, y: number) => Math.round(x * 64) * 65536 + Math.round(y * 64);
	const byPlace = new Map<number, number>();

	if (roundness > 1) {
		corners.forEach(({ at }, i) => {
			byPlace.set(keyOf(...at), i);
		});
	}

	const ways = corners.map(({ at }, i): [TVec, TVec, number] | null => {
		if (!isClosed && (i === 0 || i === count - 1)) {
			return null;
		}

		const [before, after] = [corners[mod(i - 1, count)].at, corners[(i + 1) % count].at];
		const [back, on] = [distance(at, before), distance(at, after)];

		return [
			[(before[0] - at[0]) / back, (before[1] - at[1]) / back],
			[(after[0] - at[0]) / on, (after[1] - at[1]) / on],
			Math.min(back, on) / 2,
		];
	});
	const found = new Array<number>(count).fill(-1);
	const isSame = (a: TVec, b: TVec) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-6;
	const innerOf = (i: number): number => {
		const way = ways[i];
		const { at, size } = corners[i];

		if (!way) {
			return -1;
		}

		const [back, on] = way;
		const inner = byPlace.get(
			keyOf(at[0] + (back[0] + on[0]) * size, at[1] + (back[1] + on[1]) * size),
		);
		const other = inner === undefined ? null : ways[inner];

		return inner !== undefined &&
			other &&
			corners[inner].size === size &&
			((isSame(other[0], back) && isSame(other[1], on)) ||
				(isSame(other[0], on) && isSame(other[1], back)))
			? inner
			: -1;
	};
	const roundAt = (first: number): number => {
		const chain: number[] = [];

		for (let i = first; i >= 0 && found[i] < 0; i = roundness > 1 ? innerOf(i) : -1) {
			chain.push(i);
			found[i] = 0;
		}

		for (const i of chain.reverse()) {
			const way = ways[i];

			if (!way) {
				continue;
			}

			const { size } = corners[i];
			const inner = roundness > 1 ? innerOf(i) : -1;
			const most = roundness > 1 ? (inner >= 0 ? found[inner] + size : size) : size / 2;
			found[i] = Math.min((roundness * size) / 2, way[2], most);
		}

		return found[first];
	};

	return corners.map((_, i) => (found[i] >= 0 ? found[i] : roundAt(i)));
};

/** How many times as wide as the tightest turn the widest one can open out. */
const WIDEST_ROUND = 8;

/** A route as straight runs and rounded turns, in squares. */
export const bendsOf = (
	{ stops, isClosed }: IRoute,
	{ roundness: asked, zigzag }: Pick<TOneLine, "roundness" | "zigzag">,
): IBend[] => {
	// Half of it rounds the tightest turns all the way, the other half opens out the wider ones.
	const roundness = asked <= 0.5 ? asked * 2 : 1 + (asked - 0.5) * 2 * (WIDEST_ROUND - 1);
	const spots = stops.map(({ x, y, size }) => ({
		at: [x + (zigzag > 0 ? shiftedRow(y, zigzag) : 0), y] as TVec,
		size,
	}));
	const count = spots.length;
	const isPassed = (i: number) => {
		if (!isClosed && (i === 0 || i === count - 1)) {
			return false;
		}

		const [a, b, c] = [spots[mod(i - 1, count)], spots[i], spots[(i + 1) % count]];
		const turn = cross(
			[b.at[0] - a.at[0], b.at[1] - a.at[1]],
			[c.at[0] - b.at[0], c.at[1] - b.at[1]],
		);

		return Math.abs(turn) < 1e-9 && a.size === b.size && b.size === c.size;
	};
	const corners: ICorner[] = spots.filter((_, i) => !isPassed(i));
	const many = corners.length;
	const rounds = roundsOf(corners, isClosed, roundness);
	const bends: IBend[] = [];
	let isSharp = false;
	const lines = isClosed ? many : many - 1;

	for (let i = 0; i < lines; i++) {
		const [from, to] = [corners[i], corners[(i + 1) % many]];
		const [leave, arrive] = [rounds[i], rounds[(i + 1) % many]];
		const long = distance(from.at, to.at);
		const along = (far: number) => lerpVec(from.at, to.at, far / long);
		const sizeAt = (far: number) => lerp(from.size, to.size, far / long);

		if (i === 0) {
			isSharp = isClosed && leave === 0;
		}

		if (long - leave - arrive > 1e-6) {
			bends.push({
				curve: straightOf(along(leave), along(long - arrive)),
				isStraight: true,
				sizes: [sizeAt(leave), sizeAt(long - arrive)],
				startsSharp: isSharp,
			});
		}

		if (arrive > 0) {
			const next = corners[(i + 2) % many];
			const on = distance(to.at, next.at);
			const [into, out]: TVec[] = [
				[(to.at[0] - from.at[0]) / long, (to.at[1] - from.at[1]) / long],
				[(next.at[0] - to.at[0]) / on, (next.at[1] - to.at[1]) / on],
			];
			const turn = Math.acos(clamp(into[0] * out[0] + into[1] * out[1], -1, 1));
			const start: TVec = [to.at[0] - into[0] * arrive, to.at[1] - into[1] * arrive];
			const end: TVec = [to.at[0] + out[0] * arrive, to.at[1] + out[1] * arrive];
			const handle =
				turn < 1e-6 ? arrive / 3 : ((4 / 3) * Math.tan(turn / 4) * arrive) / Math.tan(turn / 2);
			bends.push({
				curve: [
					start,
					[start[0] + into[0] * handle, start[1] + into[1] * handle],
					[end[0] - out[0] * handle, end[1] - out[1] * handle],
					end,
				],
				isStraight: false,
				sizes: [sizeAt(long - arrive), lerp(to.size, next.size, arrive / on)],
				startsSharp: false,
			});
		}

		isSharp = arrive === 0;
	}

	return bends;
};

export type TOneLine = TPattern["oneLine"];
