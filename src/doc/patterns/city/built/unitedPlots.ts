import type { IPlot } from "../cityPlan";

const joinedStretches = (stretches: [number, number][]) => {
	const joined: [number, number][] = [];

	for (const [from, to] of stretches.sort((a, b) => a[0] - b[0])) {
		const last = joined[joined.length - 1];

		if (last && from <= last[1] + 1e-6) {
			last[1] = Math.max(last[1], to);
		} else {
			joined.push([from, to]);
		}
	}

	return joined;
};

/** Plots that may overlap as plots that don't, covering the same. */
export const unitedPlots = (plots: IPlot[]): IPlot[] => {
	const edges = [...new Set(plots.flatMap(({ j0, j1 }) => [j0, j1]))].sort((a, b) => a - b);
	const open = new Map<string, IPlot>();
	const made: IPlot[] = [];
	const sorted = [...plots].sort((a, b) => a.j0 - b.j0);
	let next = 0;
	let active: IPlot[] = [];

	for (let k = 0; k < edges.length - 1; k++) {
		const [j0, j1] = [edges[k], edges[k + 1]];

		while (next < sorted.length && sorted[next].j0 <= j0) {
			active.push(sorted[next++]);
		}

		active = active.filter((plot) => plot.j1 > j0);
		const here = new Set<string>();

		for (const [i0, i1] of joinedStretches(active.map((plot) => [plot.i0, plot.i1]))) {
			const key = `${i0}|${i1}`;
			here.add(key);
			const known = open.get(key);

			if (known) {
				known.j1 = j1;
			} else {
				const plot = { i0, i1, j0, j1 };
				open.set(key, plot);
				made.push(plot);
			}
		}

		for (const key of [...open.keys()]) {
			if (!here.has(key)) {
				open.delete(key);
			}
		}
	}

	return made;
};
