import type { TVec } from "#/lib/math";

import { faceOf, type IHorizonPart, newHorizon } from "../../shared/horizon";
import type { IVolume } from "../cityBuildings";
import type { IPlot } from "../cityPlan";
import { type ICityLayer, LEVEL, newCitySheet, PART } from "../citySheet";

import type { TCityPen } from "./cityPen";
import { unitedPlots } from "./unitedPlots";

/** A flat roof that others throw their shadows on, and what stood before it as it was drawn. */
export interface IShadedRoof {
	roof: IVolume;
	level: number;
	front: IHorizonPart;
}

/** What a box throws on what lies so high, along the plan. */
const shadowOf = (one: IVolume, z: number, length: number): IPlot => {
	const [near, far] = [Math.max(one.z0 - z, 0) * length, (one.z1 - z) * length];

	return {
		i0: one.i0 + Math.min(near, far),
		i1: one.i1 + Math.max(near, far),
		j0: one.j0,
		j1: one.j1,
	};
};

/** What the houses throw on the ground, but for shadows that lie inside the one of what they stand on. */
const shadowsOnGround = (houses: IVolume[], length: number) => {
	const thrown: IPlot[] = [];
	const throwAll = (one: IVolume, under: IPlot | null) => {
		const shadow = shadowOf(one, 0, length);
		const isInside =
			under !== null &&
			shadow.i1 <= under.i1 &&
			shadow.i0 >= under.i0 &&
			shadow.j0 >= under.j0 &&
			shadow.j1 <= under.j1;

		if (!isInside) {
			thrown.push(shadow);
		}

		for (const other of one.on) {
			throwAll(other, isInside ? under : shadow);
		}
	};

	for (const one of houses) {
		throwAll(one, null);
	}

	return unitedPlots(thrown);
};

/** The houses by the rows of the plan they're in, so a roof asks only those that could shade it. */
const castersOf = (houses: IVolume[]) => {
	const volumes: IVolume[] = [];
	const gather = (one: IVolume) => {
		volumes.push(one);
		one.on.forEach(gather);
	};
	houses.forEach(gather);
	const casters = new Map<number, IVolume[]>();

	for (const one of volumes) {
		for (let j = Math.floor(one.j0); j < one.j1; j++) {
			const known = casters.get(j);

			if (known) {
				known.push(one);
			} else {
				casters.set(j, [one]);
			}
		}
	}

	return casters;
};

const shadowsOn = (casters: Map<number, IVolume[]>, roof: IVolume, length: number): IPlot[] => {
	const plots: IPlot[] = [];
	const seen = new Set<IVolume>();

	for (let j = Math.floor(roof.j0); j < roof.j1; j++) {
		for (const one of casters.get(j) ?? []) {
			const over = one.z1 - roof.z1;

			if (over <= 0.03 || one === roof || seen.has(one)) {
				continue;
			}

			seen.add(one);
			const shadow = shadowOf(one, roof.z1, length);
			const plot: IPlot = {
				i0: Math.max(shadow.i0, roof.i0),
				i1: Math.min(shadow.i1, roof.i1),
				j0: Math.max(shadow.j0, roof.j0),
				j1: Math.min(shadow.j1, roof.j1),
			};

			if (plot.i1 - plot.i0 > 0.01 && plot.j1 - plot.j0 > 0.01) {
				plots.push(plot);
			}
		}
	}

	return plots.length > 1 ? unitedPlots(plots) : plots;
};

/** The shadows of a city at any length: on the ground, and on roofs. */
export const cityShadowsOf = (
	{ view, box, flatOn, withinTop }: TCityPen,
	houses: IVolume[],
	roofs: IShadedRoof[],
	origin: TVec,
) => {
	const casters = castersOf(houses);
	/** The shadows at one length are asked again and again while something else moves. */
	let last: { length: number; made: { layers: ICityLayer[]; ground: IPlot[] } } | null = null;

	return (length: number) => {
		if (last?.length !== length) {
			const on = newCitySheet();
			const ground = shadowsOnGround(houses, length);
			flatOn(on, LEVEL.shadow, PART.shadow, ground);

			for (const { roof, level, front } of roofs) {
				const plots = shadowsOn(casters, roof, length);
				// Every story has its shape at every hour, so a day keeps the same ones.
				on.put(level, PART.shadow, []);

				if (plots.length === 0) {
					continue;
				}

				const over = newHorizon(box, front);

				for (const { i0, i1, j0, j1 } of plots) {
					const face = faceOf([
						view.at(i0, j0, roof.z1),
						view.at(i1, j0, roof.z1),
						view.at(i1, j1, roof.z1),
						view.at(i0, j1, roof.z1),
					]);
					on.put(level, PART.shadow, withinTop(over.seenOf(face)));
				}
			}

			last = { length, made: { ground, layers: on.layers("s", origin) } };
		}

		return last.made;
	};
};
