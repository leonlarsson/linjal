import { type TVec } from "#/lib/math";

import { ringOf } from "../mapLines";
import { type TMapSheet } from "../mapSheet";

const PLANE: TVec[] = [
	[1, 0],
	[0.62, 0.13],
	[0.22, 0.14],
	[-0.2, 0.95],
	[-0.42, 0.95],
	[-0.2, 0.14],
	[-0.62, 0.1],
	[-0.82, 0.38],
	[-0.98, 0.38],
	[-0.86, 0],
	[-0.98, -0.38],
	[-0.82, -0.38],
	[-0.62, -0.1],
	[-0.2, -0.14],
	[-0.42, -0.95],
	[-0.2, -0.95],
	[0.22, -0.14],
	[0.62, -0.13],
];

const SHIP: TVec[] = [
	[1, 0],
	[0.55, 0.3],
	[-0.8, 0.3],
	[-0.95, 0],
	[-0.8, -0.3],
	[0.55, -0.3],
];

const ARROW: TVec[] = [
	[1, 0],
	[-0.7, 0.7],
	[-0.3, 0],
	[-0.7, -0.7],
];

const CARS: TVec[] = [
	[1, 0.24],
	[-1, 0.24],
	[-1, -0.24],
	[1, -0.24],
];

const TRAVELERS = { plane: PLANE, ship: SHIP, arrow: ARROW, train: CARS };

/** What goes by along lines as the map flows. */
export const drawTravelers = (
	sheet: TMapSheet,
	lines: TVec[][],
	{
		kind,
		color,
		size = 11,
		each,
		line,
	}: {
		kind: keyof typeof TRAVELERS | "dot";
		color: string;
		size?: number;
		each?: number;
		line?: string;
	},
) => {
	const going = sheet.travelers(
		lines.filter((one) => one.length > 1),
		each,
	);

	if (kind === "dot") {
		sheet.area(
			going.map(({ at, size: share }) => ringOf(at, Math.max(size * share, 0.01), 14)),
			color,
			{ name: "Travelers", ...(line && { line: { color: line, width: 1.2 } }) },
		);

		return;
	}

	for (const { at, way, size: share } of going) {
		sheet.area([sheet.placed(TRAVELERS[kind], at, Math.max(size * share, 0.01), way)], color, {
			name: "Travelers",
			...(line && { line: { color: line, width: 1.2 } }),
		});
	}
};
