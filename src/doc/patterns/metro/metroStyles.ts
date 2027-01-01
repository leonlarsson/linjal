import type { TVec } from "#/lib/math";

import type { TLatticeName } from "../shared/lattice";

import { METRO_STYLES, type TMetroStyle } from "./metroSchema";

/** What the styles of a Metro are. */

interface IMetroLook {
	label: string;
	corners: TLatticeName;
	/**
	 * Where hubs go, as shares of the picture's long and short side, the most needed first.
	 * The seed moves each by up to `strays`, and takes some number between `hubs`.
	 */
	spots: TVec[];
	strays: number;
	/** How far all of them move together to one side, where a style lies along the picture. */
	sways?: number;
	hubs: [number, number];
	/** How many hubs a line goes through, and whether lines lie along the picture's long side. */
	through: [number, number];
	isAlong?: boolean;
	loops?: number;
	/** The most lines there are, where that's few. */
	mostLines?: number;
}

const ROUND_A_MIDDLE: TVec[] = [
	[0.5, 0.5],
	[0.3, 0.34],
	[0.7, 0.66],
	[0.68, 0.28],
	[0.32, 0.72],
	[0.5, 0.2],
];

export const METRO_LOOKS: Record<TMetroStyle, IMetroLook> = {
	interchange: {
		label: "Interchange",
		corners: "eighths",
		spots: ROUND_A_MIDDLE,
		strays: 0.07,
		hubs: [4, 6],
		through: [2, 3],
	},
	trunk: {
		label: "Trunk",
		corners: "eighths",
		spots: [
			[0.5, 0.5],
			[0.28, 0.5],
			[0.72, 0.5],
		],
		strays: 0.04,
		sways: 0.12,
		hubs: [2, 3],
		through: [2, 3],
		isAlong: true,
	},
	orbital: {
		label: "Orbital",
		corners: "eighths",
		spots: [
			[0.5, 0.5],
			[0.3, 0.5],
			[0.7, 0.5],
			[0.5, 0.2],
			[0.5, 0.8],
			[0.36, 0.24],
			[0.64, 0.76],
		],
		strays: 0.03,
		hubs: [5, 7],
		through: [2, 3],
		loops: 1,
	},
	corridor: {
		label: "Corridor",
		corners: "eighths",
		spots: [
			[0.52, 0.42],
			[0.24, 0.66],
			[0.8, 0.42],
			[0.66, 0.42],
		],
		strays: 0.03,
		sways: 0.08,
		hubs: [3, 4],
		through: [3, 4],
		isAlong: true,
	},
	grid: {
		label: "Square corners",
		corners: "square",
		spots: ROUND_A_MIDDLE,
		strays: 0.08,
		hubs: [3, 5],
		through: [1, 2],
	},
	sixty: {
		label: "Six ways",
		corners: "hex",
		spots: ROUND_A_MIDDLE,
		strays: 0.07,
		hubs: [4, 6],
		through: [1, 3],
	},
	calm: {
		label: "A few lines",
		corners: "eighths",
		spots: [[0.64, 0.42]],
		strays: 0.06,
		hubs: [1, 1],
		through: [1, 1],
		mostLines: 3,
	},
};

export const METRO_NAMES = METRO_STYLES.map((value) => ({
	value,
	label: METRO_LOOKS[value].label,
}));

export const styleOfMetro = (variant: string) =>
	METRO_LOOKS[variant as TMetroStyle] ?? METRO_LOOKS.interchange;
