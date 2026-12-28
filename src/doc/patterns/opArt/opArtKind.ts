import { type IPatternKind } from "../kinds/kindTypes";

export const opArtKind: IPatternKind = {
	id: "opArt",
	name: "Op art",
	family: "layers",
	uses: ["size", "angle"],
	addedIn: 9,
	sizeHint:
		"How large a square, a dot or a cube is, or how wide a stripe, where nothing bends it. In a tunnel, halfway out.",
	variants: [
		{ value: "checks", label: "Checks" },
		{ value: "stripes", label: "Stripes" },
		{ value: "dots", label: "Dots" },
		{ value: "cubes", label: "Cubes" },
		{ value: "tunnel", label: "Tunnel" },
	],
	cellsPerSquare: 0.5,
	randomSizes: [28, 60],
	picture: { size: 8 },
	startsWith: { angle: 0 },
	simpleOwn: ["opArt.overallStrength"],
	// The ground, the ink, then what gathers in the middle of a warp.
	colorSets: [
		{ name: "Poster red", colors: ["#f7f3ea", "#111013", "#d8291c"] },
		{ name: "Black and white", colors: ["#ffffff", "#0b0b0c"] },
		{ name: "Night red", colors: ["#111013", "#f7f3ea", "#ff4a2b"] },
		{ name: "Electric", colors: ["#f4f1e8", "#14213d", "#1f5bff", "#00b8a9"] },
		{ name: "Tangerine", colors: ["#fff4df", "#1d1a3a", "#ff7a00", "#e5127d"] },
		{ name: "Violet", colors: ["#16122b", "#efeafc", "#8f6bff", "#ff5fa8"] },
		{ name: "Olive", colors: ["#efe9d2", "#20261c", "#6f7d2a", "#d99a1c"] },
		{ name: "Teal", colors: ["#071c22", "#e6f4ee", "#19b5a5", "#ffb53b"] },
	],
};
