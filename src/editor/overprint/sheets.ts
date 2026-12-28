import { FIRST_FRAME, type TOverprint } from "#/doc/print/overprint";

/** The shapes a sheet comes in. */
export const SHEETS = [
	{ value: "portrait", label: "Portrait", width: 1200, height: 1600 },
	{ value: "square", label: "Square", width: 1400, height: 1400 },
	{ value: "landscape", label: "Landscape", width: 1600, height: 1200 },
] as const;

/** A print on a sheet of another shape: its patterns are made for that, and its inks lie as they did. */
export const turnedSheet = (
	print: TOverprint,
	shape: (typeof SHEETS)[number]["value"],
): TOverprint => {
	const { width, height } = SHEETS.find(({ value }) => value === shape) ?? SHEETS[0];

	return { ...print, width, height };
};

/** A print saved in a frame, or without any. */
export const framedPrint = (print: TOverprint, isFramed: boolean): TOverprint => ({
	...print,
	frames: isFramed ? [FIRST_FRAME] : [],
});

/** The papers the sets are on, each once. */
export const PAPERS = [
	{ name: "White", color: "#fbfaf6" },
	{ name: "Cream", color: "#f6ecd6" },
	{ name: "Ivory", color: "#f3eee3" },
	{ name: "Blush", color: "#f7dcd2" },
	{ name: "Linen", color: "#f4e9dd" },
	{ name: "Stone", color: "#e9e4d8" },
	{ name: "Midnight", color: "#14173a" },
	{ name: "Slate", color: "#16211e" },
];
