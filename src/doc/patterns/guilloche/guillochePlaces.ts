import {
	clamp,
	type IBounds,
	lerp,
	multiply,
	rotation,
	scaling,
	TAU,
	type TMatrix,
	type TVec,
	translation,
} from "#/lib/math";
import type { ISize } from "#/lib/size";

import { type TBorder, type TField, type TRibbon, type TRosette } from "./guillocheDesigns";
import { type ILay } from "./guillocheLines";

export interface IPlace {
	x: number;
	y: number;
}

const COMPOSED_FOR = 16 / 9;

/** How far from either end nothing moves as the picture gets longer or shorter, in shorter sides. */
const HELD_AT_ENDS = 0.25;

/** How a style takes to a picture shorter than it's composed for. */
interface IFitting {
	/** How large its parts still are in a square one. */
	least: number;
	isSpread?: boolean;
	fillsUp?: boolean;
	/** They lie as much nearer its middle line as they're smaller, so what bends does so as gently. */
	isFlattened?: boolean;
}
const FITTINGS: Record<string, IFitting> = {
	banknote: { least: 0.82 },
	lace: { least: 0.84, isSpread: true },
	waves: { least: 0.62, isSpread: true, isFlattened: true },
	friezes: { least: 1, isSpread: true, fillsUp: true },
};
const PLAIN: IFitting = { least: 1 };
const fittingOf = (variant: string) => FITTINGS[variant] ?? PLAIN;

export const isTall = ({ width, height }: ISize) => height > width;

const longOf = ({ width, height }: ISize) => Math.max(width, height) / Math.min(width, height);

/** How large what's placed is drawn in a picture of a size, beside what it's set to. */
export const fitOf = (variant: string, size: ISize) => {
	const { least, fillsUp } = fittingOf(variant);

	return fillsUp
		? longOf(size) / COMPOSED_FOR
		: lerp(least, 1, clamp((longOf(size) - 1) / (COMPOSED_FOR - 1), 0, 1));
};

/** How far along the picture a share of it is, in shorter sides. */
export const alongOf = (variant: string, x: number, size: ISize) => {
	const long = longOf(size);
	const wanted = x * COMPOSED_FOR;

	if (fittingOf(variant).isSpread) {
		return x * long;
	}

	const end = COMPOSED_FOR - HELD_AT_ENDS;

	if (wanted <= HELD_AT_ENDS) {
		return wanted;
	}

	return wanted >= end
		? long - (COMPOSED_FOR - wanted)
		: HELD_AT_ENDS + ((wanted - HELD_AT_ENDS) * (long - 2 * HELD_AT_ENDS)) / (end - HELD_AT_ENDS);
};

/** The other way round: what share is so far along it. */
const shareAlong = (variant: string, along: number, size: ISize) => {
	const long = longOf(size);

	if (fittingOf(variant).isSpread) {
		return along / long;
	}

	const end = COMPOSED_FOR - HELD_AT_ENDS;
	const wanted =
		along <= HELD_AT_ENDS
			? along
			: along >= long - HELD_AT_ENDS
				? COMPOSED_FOR - (long - along)
				: HELD_AT_ENDS +
					((along - HELD_AT_ENDS) * (end - HELD_AT_ENDS)) / (long - 2 * HELD_AT_ENDS);

	return wanted / COMPOSED_FOR;
};

/** How far across the picture a share of it is, in shorter sides. */
export const acrossOf = (variant: string, y: number, size: ISize) =>
	fittingOf(variant).isFlattened ? 0.5 + (y - 0.5) * fitOf(variant, size) : y;

/** Where a part's place is in a picture, as shares of the way across and down it. */
export const placeIn = (variant: string, { x, y }: IPlace, size: ISize): IPlace => {
	const along = alongOf(variant, x, size) / longOf(size);
	const across = acrossOf(variant, y, size);

	return isTall(size) ? { x: across, y: along } : { x: along, y: across };
};

/** The place a part is given to be there. */
export const placeFrom = (variant: string, { x, y }: IPlace, size: ISize): IPlace => {
	const [along, across] = isTall(size) ? [y, x] : [x, y];

	return {
		x: shareAlong(variant, along * longOf(size), size),
		y: fittingOf(variant).isFlattened ? 0.5 + (across - 0.5) / fitOf(variant, size) : across,
	};
};

export type TPart = TRosette | TBorder | TRibbon | TField;

/** The picture as parts are laid in it: lying on its longer side, from 0, 0. */
export interface IFrame {
	long: number;
	short: number;
	variant: string;
	fit: number;
	matrix: TMatrix;
	size: { width: number; height: number };
	key: string;
}

export const frameOf = (box: IBounds, variant: string): IFrame => {
	const size = { width: box.maxX - box.minX, height: box.maxY - box.minY };
	const matrix: TMatrix = isTall(size)
		? [0, 1, 1, 0, box.minX, box.minY]
		: [1, 0, 0, 1, box.minX, box.minY];

	return {
		long: Math.max(size.width, size.height),
		short: Math.min(size.width, size.height),
		variant,
		fit: fitOf(variant, size),
		matrix,
		size,
		key: [variant, box.minX, box.minY, box.maxX, box.maxY].join(),
	};
};

export const placeOf = (
	{ x, y }: { x: number; y: number },
	{ variant, size, short }: IFrame,
): TVec => [alongOf(variant, x, size) * short, acrossOf(variant, y, size) * short];

const onPage = (lay: ILay, { matrix: [a, b, c, d, e, f] }: IFrame): ILay => ({
	...lay,
	at: (u, v, spot) => {
		lay.at(u, v, spot);
		const x = spot[0];
		const y = spot[1];
		spot[0] = a * x + c * y + e;
		spot[1] = b * x + d * y + f;
	},
});

export const layOfRosette = (rosette: TRosette, frame: IFrame): ILay => {
	const { size, stretch, turn } = rosette;
	const reach = (size * frame.fit * frame.short) / 2;
	const wide = Math.sqrt(stretch);

	return {
		at: (u, v, spot) => {
			const round = TAU * u;
			spot[0] = Math.sin(round) * v * reach;
			spot[1] = -Math.cos(round) * v * reach;
		},
		isClosed: true,
		lengthAt: (v) => TAU * v * reach,
		width: reach,
		matrix: [
			frame.matrix,
			translation(...placeOf(rosette, frame)),
			rotation((turn * TAU) / 360),
			scaling(wide, 1 / wide),
		].reduce(multiply),
		key: `${reach}`,
	};
};

/** All round the picture, from the middle of its top on clockwise; `v` runs from its inside out. */
export const layOfBorder = (border: TBorder, frame: IFrame): ILay => {
	const { long, short } = frame;
	const width = border.width * short;
	const inset = border.inset * short;
	const [cx, cy] = [long / 2, short / 2];
	const halfWide = Math.max(cx - inset - width / 2, 1);
	const halfTall = Math.max(cy - inset - width / 2, 1);
	const least = Math.min(width * 0.75, halfWide, halfTall);
	const radius = lerp(least, Math.min(halfWide, halfTall), border.cornerRoundness);
	const [flatWide, flatTall] = [halfWide - radius, halfTall - radius];
	const arc = (TAU / 4) * radius;
	const quarter = flatWide + arc + flatTall;
	const lay: ILay = {
		at: (u, v, spot) => {
			const along = (((u % 1) + 1) % 1) * 4;
			const part = Math.floor(along);
			const isBack = part % 2 === 1;
			const s = (isBack ? 1 - along + part : along - part) * quarter;
			const right = part < 2 ? 1 : -1;
			const down = part === 0 || part === 3 ? 1 : -1;
			const off = (v - 0.5) * width;

			if (s <= flatWide) {
				spot[0] = cx + right * s;
				spot[1] = cy - down * (halfTall + off);

				return;
			}

			if (s >= flatWide + arc) {
				spot[0] = cx + right * (halfWide + off);
				spot[1] = cy + down * (s - flatWide - arc - flatTall);

				return;
			}

			const round = (s - flatWide) / radius;
			spot[0] = cx + right * (flatWide + Math.sin(round) * (radius + off));
			spot[1] = cy - down * (flatTall + Math.cos(round) * (radius + off));
		},
		isClosed: true,
		lengthAt: () => quarter * 4,
		width,
		key: `${frame.key} ${width} ${inset} ${radius}`,
	};

	return onPage(lay, frame);
};

const throughPlaces = (places: TVec[]): TVec[] => {
	const corners = places.map(([x, y]): TVec => [x, y]);
	const last = places.length - 1;
	const shares: number[] = [0];

	for (let i = 1; i < last; i++) {
		const own = 4 - shares[i - 1];
		shares.push(1 / own);
		const before = corners[i - 1];
		corners[i] = [(places[i][0] * 6 - before[0]) / own, (places[i][1] * 6 - before[1]) / own];
	}

	for (let i = last - 1; i > 0; i--) {
		const after = corners[i + 1];
		corners[i] = [corners[i][0] - shares[i] * after[0], corners[i][1] - shares[i] * after[1]];
	}

	return corners;
};

/** Slower than this, in px, a line stands still: what's left of its speed is rounding. */
const STILL = 1e-6;

export const layOfRibbon = ({ points, width: share }: TRibbon, frame: IFrame): ILay => {
	const spots = throughPlaces(points.map((point) => placeOf(point, frame)));
	const width = share * frame.fit * frame.short;
	const [first, last] = [spots[0], spots[spots.length - 1]];
	const all = [
		[2 * first[0] - spots[1][0], 2 * first[1] - spots[1][1]] as TVec,
		...spots,
		[2 * last[0] - spots[spots.length - 2][0], 2 * last[1] - spots[spots.length - 2][1]] as TVec,
	];
	const pieces = spots.length - 1;
	const found = new Float64Array(4);
	const splineAt = (t: number) => {
		const along = t * pieces;
		const i = Math.min(Math.max(Math.floor(along), 0), pieces - 1);
		const s = along - i;
		const r = 1 - s;
		const p0 = all[i];
		const p1 = all[i + 1];
		const p2 = all[i + 2];
		const p3 = all[i + 3];
		const w0 = (r * r * r) / 6;
		const w1 = (3 * s * s * s - 6 * s * s + 4) / 6;
		const w2 = (-3 * s * s * s + 3 * s * s + 3 * s + 1) / 6;
		const w3 = (s * s * s) / 6;
		const d0 = (-r * r) / 2;
		const d1 = (3 * s * s - 4 * s) / 2;
		const d2 = (-3 * s * s + 2 * s + 1) / 2;
		const d3 = (s * s) / 2;
		found[0] = p0[0] * w0 + p1[0] * w1 + p2[0] * w2 + p3[0] * w3;
		found[1] = p0[1] * w0 + p1[1] * w1 + p2[1] * w2 + p3[1] * w3;
		found[2] = p0[0] * d0 + p1[0] * d1 + p2[0] * d2 + p3[0] * d3;
		found[3] = p0[1] * d0 + p1[1] * d1 + p2[1] * d2 + p3[1] * d3;
	};
	const speedAt = (t: number) => {
		splineAt(t);
		const speed = Math.hypot(found[2], found[3]) * pieces;

		return speed < STILL ? 0 : speed;
	};
	// Even steps along it, by its length up to each of many places.
	const STEPS = 48 * pieces;
	const lengths = [0];
	const speeds: number[] = [];

	for (let i = 0; i <= STEPS; i++) {
		speeds.push(speedAt(i / STEPS) || 1);

		if (i > 0) {
			const half = speedAt((i - 0.5) / STEPS);
			lengths.push(lengths[i - 1] + (speeds[i - 1] + 4 * half + speeds[i]) / 6 / STEPS);
		}
	}

	const whole = lengths[STEPS] || 1;
	const shareAt = (u: number) => {
		const wanted = u * whole;

		if (wanted <= 0 || wanted >= whole) {
			return wanted <= 0 ? wanted / speeds[0] : 1 + (wanted - whole) / speeds[STEPS];
		}

		let low = 0;
		let high = STEPS;

		while (high - low > 1) {
			const half = (low + high) >> 1;

			if (lengths[half] <= wanted) {
				low = half;
			} else {
				high = half;
			}
		}

		// A curve between the two, as fast at each as it goes there, so nothing drawn along it has a kink.
		const room = lengths[high] - lengths[low];
		const s = (wanted - lengths[low]) / room;
		const r = 1 - s;
		const into = r * r * s * (room / speeds[low]) - r * s * s * (room / speeds[high]);

		return (low + s * s * (3 - 2 * s)) / STEPS + into;
	};
	const lay: ILay = {
		at: (u, v, spot) => {
			splineAt(shareAt(u));
			const dx = found[2];
			const dy = found[3];
			const speed = Math.sqrt(dx * dx + dy * dy);
			const off = speed < STILL ? 0 : ((v - 0.5) * width) / speed;
			spot[0] = found[0] + dy * off;
			spot[1] = found[1] - dx * off;
		},
		isClosed: false,
		lengthAt: () => whole,
		width,
		key: `${frame.key} ${width} ${points.map(({ x, y }) => `${x} ${y}`).join()}`,
	};

	return onPage(lay, frame);
};

export const acrossAt = (angle: number, { long, short }: IFrame) => {
	const turn = (angle * TAU) / 360;
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];

	return {
		long: Math.abs(cos) * long + Math.abs(sin) * short,
		deep: Math.abs(sin) * long + Math.abs(cos) * short,
		cos,
		sin,
	};
};

/** Straight across the whole picture at an angle, `long` px, and past its edges. */
export const layOfField = ({ angle }: TField, frame: IFrame, long: number, past: number): ILay => {
	const [cx, cy] = [frame.long / 2, frame.short / 2];
	const { deep: inside, cos, sin } = acrossAt(angle, frame);
	const deep = inside + past * 2;
	const lay: ILay = {
		at: (u, v, spot) => {
			const px = (u - 0.5) * long;
			const py = (v - 0.5) * deep;
			spot[0] = cx + px * cos - py * sin;
			spot[1] = cy + px * sin + py * cos;
		},
		isClosed: false,
		lengthAt: () => long,
		width: deep,
		key: `${frame.key} ${angle} ${long} ${deep}`,
	};

	return onPage(lay, frame);
};

/** The most points a guilloche is drawn with: past that its lines are laid further apart. */
export const MOST_POINTS = 60_000;
