import type { IMapLand } from "#/doc/patterns/map/landRaised";
import { type TVec } from "#/lib/math";

import { noiseField } from "../shared/noise";

import { drain } from "./landWorn";

const LEAST_FLOW = 1.2;

export const riversOf = (
	{ to, order, done }: ReturnType<typeof drain>,
	flows: Float64Array,
	placeOf: (i: number) => TVec,
	seed: number,
): IMapLand["rivers"] => {
	const isRiver = (i: number) => to[i] !== i && flows[i] > LEAST_FLOW;
	const feeder = new Map<number, number>();

	for (let k = 0; k < done; k++) {
		const j = order[k];

		if (isRiver(j)) {
			const known = feeder.get(to[j]);

			if (known === undefined || flows[known] < flows[j]) {
				feeder.set(to[j], j);
			}
		}
	}

	const isDone = new Set<number>();
	const rivers: IMapLand["rivers"] = [];
	const [bendX, bendY] = [31, 32].map((by) => noiseField(seed + by, 26, 0.4));

	for (let k = 0; k < done; k++) {
		const mouth = order[k];

		if (!isRiver(mouth) || isDone.has(mouth)) {
			continue;
		}

		const way = [to[mouth]];

		for (let at: number | undefined = mouth; at !== undefined; at = feeder.get(at)) {
			isDone.add(at);
			way.push(at);
		}

		if (way.length < 5) {
			continue;
		}

		let spots = way.map((i): TVec => {
			const [x, y] = placeOf(i);

			return [x + (bendX(x, y) - 0.5) * 17, y + (bendY(x, y) - 0.5) * 17];
		});

		for (let pass = 0; pass < 3; pass++) {
			spots = spots.map(([x, y], i) =>
				i === 0 || i === spots.length - 1
					? [x, y]
					: [
							(spots[i - 1][0] + 2 * x + spots[i + 1][0]) / 4,
							(spots[i - 1][1] + 2 * y + spots[i + 1][1]) / 4,
						],
			);
		}

		rivers.push({
			spots: spots.reverse(),
			flows: way.map((i) => flows[i]).reverse(),
		});
	}

	return rivers;
};
