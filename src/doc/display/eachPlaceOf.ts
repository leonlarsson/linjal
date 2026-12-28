import type { TPath } from "#/doc/geometry/path";

/** Calls `include` with every place a path can reach out to, with how far round it for a dot. */
export const eachPlaceOf = (
	path: TPath,
	include: (x: number, y: number, radius?: number) => void,
) => {
	for (const segment of path) {
		if (segment[0] === "M" || segment[0] === "L") {
			include(segment[1], segment[2]);
		} else if (segment[0] === "C") {
			include(segment[1], segment[2]);
			include(segment[3], segment[4]);
			include(segment[5], segment[6]);
		} else if (segment[0] === "O") {
			include(segment[1], segment[2], segment[3]);
		} else if (segment[0] === "D") {
			const [, outline, size, spots, height = size] = segment;
			// A square's corners are farther out than its sides, however it's turned.
			const radius = (Math.max(size, height) / 2) * (outline === "square" ? Math.SQRT2 : 1);

			for (let i = 0; i < spots.length; i += 2) {
				include(spots[i], spots[i + 1], radius);
			}
		} else if (segment[0] === "R") {
			const [, rows] = segment;

			for (let i = 0; i < rows.length; i += 3) {
				include(rows[i], rows[i + 2]);
				include(rows[i + 1], rows[i + 2]);
			}
		}
	}
};
