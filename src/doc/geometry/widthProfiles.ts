import { type TEdge, type TPoint } from "../schema/shape";

/**
 * A stroke whose width changes along its line.
 * Thin at the ends, swelling in the middle, tapering to a point.
 */
export type TWidthStop = [number, number];

/** The profiles offered by name. "Uniform" is no profile at all. */
export const WIDTH_PROFILES: { id: string; label: string; stops: TWidthStop[] }[] = [
	{ id: "uniform", label: "Uniform", stops: [] },
	{
		id: "taperEnd",
		label: "Taper end",
		stops: [
			[0, 1],
			[0.55, 0.8],
			[1, 0],
		],
	},
	{
		id: "taperStart",
		label: "Taper start",
		stops: [
			[0, 0],
			[0.45, 0.8],
			[1, 1],
		],
	},
	{
		id: "taperBoth",
		label: "Taper both ends",
		stops: [
			[0, 0],
			[0.2, 0.85],
			[0.5, 1],
			[0.8, 0.85],
			[1, 0],
		],
	},
	{
		id: "lens",
		label: "Lens",
		stops: [
			[0, 0],
			[0.25, 0.7],
			[0.5, 1],
			[0.75, 0.7],
			[1, 0],
		],
	},
	{
		id: "wedge",
		label: "Wedge",
		stops: [
			[0, 1],
			[1, 0],
		],
	},
	{
		id: "pinch",
		label: "Pinch",
		stops: [
			[0, 1],
			[0.5, 0.2],
			[1, 1],
		],
	},
];

const sorted = (stops: TWidthStop[]) => [...stops].sort((a, b) => a[0] - b[0]);

/** The name of the offered profile these stops are, or "custom". */
export const profileIdOf = (stops: TWidthStop[]) =>
	WIDTH_PROFILES.find(
		(profile) =>
			profile.stops.length === stops.length &&
			sorted(stops).every(
				(stop, i) =>
					Math.abs(stop[0] - profile.stops[i][0]) < 1e-6 &&
					Math.abs(stop[1] - profile.stops[i][1]) < 1e-6,
			),
	)?.id ?? "custom";

/** How much of the stroke's width the line has at `share` of its length. */
export const widthShareAt = (stops: TWidthStop[], share: number) => {
	if (stops.length === 0) {
		return 1;
	}

	const ordered = sorted(stops);

	if (share <= ordered[0][0]) {
		return ordered[0][1];
	}

	for (let i = 1; i < ordered.length; i++) {
		const [at, value] = ordered[i];

		if (share <= at) {
			const [before, valueBefore] = ordered[i - 1];
			const span = at - before;

			return span < 1e-9 ? value : valueBefore + ((value - valueBefore) * (share - before)) / span;
		}
	}

	return ordered[ordered.length - 1][1];
};

/** How much of its width an edge has at its two ends (`widthShare`), or null where it has all. */
export const sharesOfEdge = (
	edge: Pick<TEdge, "a" | "b">,
	points: Pick<Map<string, TPoint>, "get">,
): [number, number] | null => {
	const [a = 1, b = 1] = [points.get(edge.a)?.widthShare, points.get(edge.b)?.widthShare];

	return a === 1 && b === 1 ? null : [a, b];
};

/** A named profile's stops. */
export const stopsOfProfile = (id: string) =>
	WIDTH_PROFILES.find((each) => each.id === id)?.stops ?? [];
