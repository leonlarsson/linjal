import { clamp, lerp, seededRandom, type TVec } from "#/lib/math";

import type { IFace } from "../../shared/horizon";
import type { IVolume } from "../cityBuildings";
import type { TFacing } from "../cityColors";
import { facePart } from "../citySheet";

import type { TCityPen } from "./cityPen";
import type { TCityWindows } from "./cityWindows";

/** Draws a round tower or a dome, and gives the faces that hide what's behind them. */
export const drawRound = (
	{ view, unit, city, seen, shareOf }: TCityPen,
	{ floors, lightIn }: TCityWindows,
	one: IVolume,
	level: number,
) => {
	const radius = Math.min(one.i1 - one.i0, one.j1 - one.j0) / 2;
	const [i, j] = [(one.i0 + one.i1) / 2, (one.j0 + one.j1) / 2];
	const share = shareOf(one.shade);
	const [wide, deep] = [
		radius * Math.SQRT2 * view.halfWidth,
		radius * Math.SQRT2 * view.halfHeight,
	];
	const sides = clamp(Math.round(wide / (3 * unit)), 4, 14);
	const foot = view.at(i, j, one.z0);
	const head = view.at(i, j, one.z1);
	/**
	 * From the left at 0 to the right at 1, along the front of a ring: always round the same corners.
	 * So what meets there meets exactly.
	 */
	const front = ([x, y]: TVec, from: number, to: number): TVec[] => {
		const stops = new Set([from, to]);

		for (const stop of [0.42, 0.68, ...Array.from({ length: sides + 1 }, (_, k) => k / sides)]) {
			if (stop > from && stop < to) {
				stops.add(stop);
			}
		}

		return [...stops]
			.sort((a, b) => a - b)
			.map((stop) => {
				const angle = Math.PI * (1 - stop);

				return [x + Math.cos(angle) * wide, y + Math.sin(angle) * deep];
			});
	};
	const parts: [TFacing, number, number][] = [
		["light", 0, 0.42],
		["slopeShade", 0.42, 0.68],
		["shade", 0.68, 1],
	];
	const faces: IFace[] = [];

	if (one.kind === "dome") {
		const tall = Math.max(head[1] < foot[1] ? foot[1] - head[1] : 1, 1);
		const over = (from: number, to: number) =>
			Array.from({ length: sides + 1 }, (_, k): TVec => {
				const angle = Math.PI * (1 - lerp(from, to, k / sides));

				return [foot[0] + Math.cos(angle) * wide, foot[1] - Math.sin(angle) * tall];
			});
		const whole: IFace = { upper: over(0, 1), lower: front(foot, 0, 1) };
		seen(level, facePart(share, "up", 0, one.roofSet), whole, true);
		const bend = Array.from({ length: sides + 1 }, (_, k): TVec => {
			const angle = (Math.PI / 2) * (k / sides);

			return [
				foot[0] + Math.sin(angle) * wide * 0.35,
				foot[1] + deep * 0.92 - (tall + deep * 0.92) * Math.cos(angle),
			];
		});
		const [lastX] = bend[bend.length - 1];
		const right = over(0.5, 1);
		const under = front(foot, 0, 1).filter(([x]) => x > lastX + 0.01);
		seen(level + 0.3, facePart(share, "slopeShade", 0, one.roofSet), {
			upper: right,
			lower: [...bend, ...under],
		});
		faces.push(whole);

		return faces;
	}

	for (const [facing, from, to] of parts) {
		const face: IFace = { upper: front(head, from, to), lower: front(foot, from, to) };
		seen(level, facePart(share, facing, 0, one.wallSet), face);
		faces.push(face);
	}

	const lid: IFace = {
		upper: Array.from({ length: sides + 1 }, (_, k): TVec => {
			const angle = Math.PI * (1 - k / sides);

			return [head[0] + Math.cos(angle) * wide, head[1] - Math.sin(angle) * deep];
		}),
		lower: front(head, 0, 1),
	};
	seen(level, facePart(shareOf(one.roofShade), "up", 0, one.roofSet), lid, true);
	faces.push(lid);

	if (one.windows !== "none" && city.detail > 0 && !one.isPlain) {
		const count = Math.floor((one.z1 - one.z0 - 0.12) / floors);
		const random = seededRandom(one.salt);

		for (let floor = 0; floor < count; floor++) {
			const low = one.z0 + 0.1 + (floor + 0.2) * floors;
			const band: IFace = {
				upper: front(view.at(i, j, low + floors * 0.5), 0.04, 0.96),
				lower: front(view.at(i, j, low), 0.04, 0.96),
			};
			const litFrom = random() / 0.4;
			seen(level + 0.3, facePart(share, "shade", -0.05, one.wallSet), band);
			lightIn(band, litFrom, random);
		}
	}

	return faces;
};
