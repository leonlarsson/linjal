import type { TVec } from "#/lib/math";

import { withinBox } from "../../shared/outlines";
import { type ICityView, type IPlot, ownRandom } from "../cityPlan";
import { type ICityPart, LEVEL, lampPart, PART } from "../citySheet";
import { type ILamp, LAKE_DEPTH } from "../cityWater";

import type { TCityPen } from "./cityPen";
import type { TLaidCity } from "./laidCity";
import { unitedPlots } from "./unitedPlots";

const roundOf = (view: ICityView, i: number, j: number, reach: number, sides: number): TVec[] => {
	const [x, y] = view.at(i, j);
	const wide = reach * Math.SQRT2;

	return Array.from({ length: sides }, (_, k) => {
		const angle = (k / sides) * Math.PI * 2;

		return [
			x + Math.cos(angle) * wide * view.halfWidth,
			y + Math.sin(angle) * wide * view.halfHeight,
		];
	});
};

/** The walls down to water that's sunk so deep: along the two sides away from who looks. */
const layQuays = ({ view, box, sheet }: TCityPen, waters: IPlot[], deep: number) => {
	const down = (deep * view.rise) / (2 * view.halfHeight);
	const isWater = (i: number, j: number) =>
		waters.some(({ i0, i1, j0, j1 }) => i > i0 && i < i1 && j > j0 && j < j1);
	const lay = (part: ICityPart, corners: [number, number][]) => {
		const outline = withinBox(
			corners.map(([i, j]) => view.at(i, j)),
			box,
		);

		if (outline.length > 2) {
			sheet.put(LEVEL.water + 0.02, part, [outline]);
		}
	};

	for (const { i0, i1, j0, j1 } of waters) {
		const [mi, mj] = [(i0 + i1) / 2, (j0 + j1) / 2];

		if (!isWater(mi, j0 - 0.01)) {
			const end = isWater(i1 + 0.01, mj) ? i1 + down : i1;
			lay(PART.quayLight, [
				[i0, j0],
				[i1, j0],
				[end, j0 + down],
				[i0 + down, j0 + down],
			]);
		}

		if (!isWater(i0 - 0.01, mj)) {
			const end = isWater(mi, j1 + 0.01) ? j1 + down : j1;
			lay(PART.quayShade, [
				[i0, j0],
				[i0 + down, j0 + down],
				[i0 + down, end],
				[i0, j1],
			]);
		}
	}
};

/** The lamps along the streets, and the pools of light under them. */
const layLamps = ({ view, box, seed, city, unit, sheet }: TCityPen, lamps: TVec[]) => {
	const isClose = view.halfWidth * 0.3 >= unit * 10;
	const room = view.halfWidth;
	const streetLamps: ILamp[] = [];
	const lampLights = city.lights.flatMap(({ kind }, at) => (kind === "lamps" ? [at] : []));

	for (const [i, j] of lampLights.length > 0 ? lamps : []) {
		const own = ownRandom(seed, Math.round(i * 20), Math.round(j * 20), 51)();
		const at = lampLights[Math.floor(own * lampLights.length)];
		const [x, y] = view.at(i, j);
		streetLamps.push({ i, j, at });

		if (x < box.minX - room || x > box.maxX + room || y < box.minY - room || y > box.maxY + room) {
			continue;
		}

		for (const [reach, isNear] of [
			[0.5, false],
			[0.27, true],
		] as const) {
			if (isNear && !isClose) {
				continue;
			}

			const pool = withinBox(roundOf(view, i, j, reach, isClose ? 16 : 10), box);

			if (pool.length > 2) {
				sheet.put(LEVEL.lamp + (isNear ? 0.01 : 0), lampPart(at, isNear), [pool]);
			}
		}
	}

	return streetLamps;
};

/** Draws all that lies flat: pavements, lawns, paths, markings, lamplight and water. */
export const drawGround = (
	pen: TCityPen,
	{ lawns, patches, pavements, lakes, dashes, lamps }: TLaidCity,
) => {
	const { flat } = pen;
	flat(LEVEL.pavement, PART.pavement, pavements);
	flat(LEVEL.lawn, PART.lawn, [
		...unitedPlots(lawns),
		...patches.filter(({ kind }) => kind === "lawn"),
	]);
	flat(LEVEL.path, PART.path, unitedPlots(patches.filter(({ kind }) => kind === "path")));

	flat(LEVEL.marking, PART.marking, dashes);
	const streetLamps = layLamps(pen, lamps);
	const pools = patches.filter(({ kind }) => kind === "water");
	flat(LEVEL.water, PART.water, [...unitedPlots(lakes), ...pools]);
	layQuays(pen, lakes, LAKE_DEPTH);
	layQuays(pen, pools, 0.1);

	return { streetLamps };
};
