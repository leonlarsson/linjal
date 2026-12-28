import type { IPatternKind } from "../kinds/kindTypes";

import { lightsFrom, PICTURED_SCANLINES } from "./scanlinesLook";

export const scanlinesKind: IPatternKind = {
	id: "scanlines",
	name: "Scanlines",
	family: "strewn",
	uses: ["size"],
	addedIn: 17,
	sizeName: "Row height",
	sizeHint:
		"How tall a row of the screen is. Small is a whole picture seen from far off, large only color.",
	variants: [
		{ value: "closeup", label: "Close up" },
		{ value: "dots", label: "Dots" },
		{ value: "wireframe", label: "Wireframe" },
		{ value: "slot", label: "Slot" },
		{ value: "rolling", label: "Rolling" },
		{ value: "torn", label: "Torn" },
	],
	randomSizes: [70, 130],
	sizeRange: [6, 300],
	picture: { size: 11, scanlines: PICTURED_SCANLINES },
	simpleOwn: ["scanlines.strokeLayout"],
	// The dark of the glass, then a color for each stroke of a cell.
	colorSets: [
		{ name: "Color tube", colors: ["#040406", "#ff2a1c", "#34f56e", "#2430ff"] },
		{ name: "White tube", colors: ["#050508", "#dfe7ff", "#1a20e0", "#ff4130"] },
		{ name: "Amber tube", colors: ["#0a0502", "#ffb02e", "#c2400c"] },
		{ name: "Green tube", colors: ["#020a06", "#63ffa0", "#0a8a58"] },
		{ name: "Late show", colors: ["#0b0412", "#ff4d6a", "#ffb03a", "#5a35ff"] },
		{ name: "Cold signal", colors: ["#03080f", "#7fe9ff", "#2a62ff", "#c45bff"] },
		{ name: "Printed", colors: ["#f0eadd", "#d6402b", "#2f9d78", "#2a3fb0"] },
	],
	takesColors: lightsFrom,
};
