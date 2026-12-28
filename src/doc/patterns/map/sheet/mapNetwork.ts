import { clamp, lerp, round, type TVec } from "#/lib/math";

import { simplified } from "../../shared/outlines";

import type { TMapBase } from "./mapBase";
import type { TMapPen } from "./mapPen";

/** What runs over the land and lies on it: rivers, towns, roads and railways, none of it in the sea. */
export const mapNetworkOf = ({ own, land, isDry, places, share }: TMapBase, { line }: TMapPen) => {
	const dryRuns = (spots: TVec[]) => {
		const runs: TVec[][] = [];
		let run: TVec[] = [];

		for (const spot of spots) {
			if (isDry(spot)) {
				run.push(spot);
			} else {
				runs.push(run);
				run = [];
			}
		}

		return [...runs, run].filter(({ length }) => length > 2);
	};

	const rivers = (color: string, strength = 1) => {
		const amount = share("rivers");

		if (amount <= 0) {
			return;
		}

		// More water shows smaller streams, and those already there grow.
		const least = lerp(16, 1.2, Math.sqrt(amount));

		for (const { spots, flows } of land.rivers) {
			const first = flows.findIndex((flow) => flow > least);

			if (first < 0 || spots.length - first < 5) {
				continue;
			}

			const most = Math.sqrt(flows[flows.length - 1]);
			const wide = clamp(0.3 + most * 0.3 * strength, 0.5, 6.5);

			for (const run of dryRuns(spots.slice(Math.max(first - 1, 0)))) {
				const [step, last] = [Math.max(Math.round(run.length / 22), 1), run.length - 1];
				const slim = run.filter((_, i) => i % step === 0 || i === last);
				line(slim, {
					color,
					width: round(Math.ceil(wide * 2) / 2),
					isRound: true,
					isSmooth: true,
					widthShares: slim.map((_, i) => 0.35 + (0.65 * i) / Math.max(slim.length - 1, 1)),
				});
			}
		}
	};

	const towns = () => {
		const amount = share("towns");
		const placed = own.pieces.filter(({ kind }) => kind === "town").length;
		const all = places().towns;

		return all
			.slice(0, placed + Math.round((all.length - placed) * amount))
			.filter(({ at }) => isDry(at));
	};

	const roads = () => {
		const amount = share("roads");
		const all = places().roads;

		return all
			.slice(0, Math.ceil(all.length * amount))
			.flatMap(({ spots, isMain }) =>
				dryRuns(spots).map((run) => ({ spots: simplified(run, 0.7), isMain })),
			);
	};

	const railways = () => {
		const amount = share("railways");
		const all = places().railways;

		return all.slice(0, Math.ceil(all.length * amount)).flatMap(dryRuns);
	};

	return { dryRuns, rivers, towns, roads, railways };
};
