import { degToRad, lerp, mod, TAU, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";

import type { THole } from "./blackHoleSchema";
import { diskLightOf } from "./diskLight";
import type { ILensing } from "./lensing";
import { diskOf, unitOf } from "./trace";

/** A line of one brightness along a ring of a disk, as it's seen. */
export interface IOrbitRun {
	spots: TVec[];
	/** How bright it is, from 0 to 1. */
	tone: number;
	/** From the outer edge of the disk to the inner one, and from the side that goes to the one that comes. */
	inward: number;
	side: number;
	/** Whether it goes all the way round. */
	isClosed?: boolean;
}

const PLACES = 260;

/** How many corners a ring has when it's cut that much, or 0 where it's round. */
export const cornersOf = (angularity: number) =>
	angularity > 0 ? Math.round(lerp(48, 5, Math.min(angularity, 1) ** 0.5)) : 0;
const TONES = 8;

/** How far off the middle a ring is seen, the first time a ray meets the disk or the second. */
const offOf = ({ farAt, edge }: ILensing, angle: number, far: number) => {
	let [low, high] = [0.02, far * 1.3 + 6];

	for (let i = 0; i < 22; i++) {
		const middle = (low + high) / 2;
		const there = farAt(middle, angle);
		const isNear = there === 0 ? middle < edge : there < far;

		if (isNear) {
			low = middle;
		} else {
			high = middle;
		}
	}

	return (low + high) / 2;
};

/** The rings of one hole's disk as lines, each cut where its brightness changes. */
export const orbitsOf = (
	options: TPattern,
	hole: THole,
	index: number,
	lensing: ILensing,
	many: number,
	/** Whether a place is in the dark of another, which only that one's disk goes before. */
	isInDark: (spot: TVec) => boolean,
): IOrbitRun[] => {
	const { box, blackHole: own } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const unit = unitOf(hole, Math.min(width, height), lensing);
	const { from, to } = diskOf(hole, lensing);
	const light = diskLightOf(options, index);
	const tilt = degToRad(hole.tilt);
	const [flat, up] = [Math.cos(tilt), Math.sin(tilt)];
	const [cos, sin] = [Math.cos(degToRad(hole.turn)), Math.sin(degToRad(hole.turn))];
	const way = hole.isReversed ? -1 : 1;
	const [mx, my] = [box.minX + hole.x * width, box.minY + hole.y * height];
	const runs: IOrbitRun[] = [];
	const corners = cornersOf(own.angularity);
	const isCut = corners > 0;
	const spotAt = (at: number, order: number, far: number) => {
		const [across, high] = [Math.cos(at), Math.sin(at)];
		const angle = mod(Math.atan2(-flat, high * up), Math.PI) + order * Math.PI;
		const off = offOf(lensing, angle, far);
		const [x, y] = [across * off, high * off];
		const spot: TVec = [mx + (x * cos + y * sin) * unit, my + (x * sin - y * cos) * unit];

		return { across, high, angle, off, spot };
	};

	for (const order of own.bend > 0.25 ? [1, 0] : [0]) {
		for (let ring = 0; ring < many; ring++) {
			const share = ((ring + 0.5) / many) ** 1.35;
			const far = lerp(from, to, share);
			const first = runs.length;
			let run: TVec[] = [];
			let [last, towards, startsLit] = [-1, 0, false];
			const end = () => {
				if (run.length > 1 && last > 0) {
					runs.push({ spots: run, tone: last / TONES, inward: 1 - share, side: towards });
				}

				run = [];
			};

			const cut = Array.from(
				{ length: isCut ? corners + 1 : 0 },
				(_, corner) => spotAt((corner / corners) * TAU, order, far).spot,
			);
			const onSide = (i: number): TVec => {
				const along = (i / PLACES) * corners;
				const side = Math.min(Math.floor(along), corners - 1);
				const [a, b] = [cut[side], cut[side + 1]];

				return [lerp(a[0], b[0], along - side), lerp(a[1], b[1], along - side)];
			};

			for (let i = 0; i <= PLACES; i++) {
				// Closer together at its two tips, where a ring seen from the side turns sharply.
				const even = (i / PLACES) * TAU;
				const at = isCut ? even : even - 0.47 * Math.abs(up) * Math.sin(2 * even);
				const place = spotAt(at, order, far);
				const { across, high, angle, off } = place;
				const spot = isCut ? onSide(i) : place.spot;
				const speed = Math.sqrt(0.5 / Math.max(far, 1.6));
				const shift = -Math.log(1 + speed * way * up * across * Math.min(off / far, 1.6));
				const [cp, sp] = [Math.cos(angle), Math.sin(angle)];
				const around = Math.atan2(cp * up - sp * high * flat, sp * across) * way;
				const lit =
					light(share, around) *
					Math.exp(shift * own.lopsided * 3.4) *
					hole.light *
					(order === 0 ? 1 : 0.55);
				const tone = isInDark(spot)
					? 0
					: Math.round((1 - Math.exp(-lit * own.brightness * 1.5)) * TONES);

				if (tone !== last) {
					run.push(spot);
					end();
				}

				if (i === 0) {
					startsLit = tone > 0;
				}

				run.push(spot);
				last = tone;
				towards = 0.5 + shift * 1.15;
			}

			const isLit = last > 0;
			end();

			// Both ends are at one place: two of them there would show as a line across the rings.
			if (isLit && runs.length === first + 1 && runs[first].spots.length > PLACES) {
				runs[first].spots.pop();
				runs[first].isClosed = true;
			} else if (isLit && startsLit && runs[first].tone === runs[runs.length - 1].tone) {
				const [ending] = runs.splice(-1);
				runs[first].spots = [...ending.spots, ...runs[first].spots.slice(1)];
			}
		}
	}

	return runs;
};
