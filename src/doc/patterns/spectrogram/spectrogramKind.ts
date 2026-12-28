import { type IPatternKind } from "../kinds/kindTypes";

import { finestSoundSize } from "./spectrogram";
import { PICTURED_SPECTROGRAM } from "./spectrogramLook";

export const spectrogramKind: IPatternKind = {
	id: "spectrogram",
	name: "Spectrogram",
	family: "lines",
	uses: ["size"],
	addedIn: 16,
	sizeName: "Cell size",
	sizeHint: "How large a cell of sound is. Smaller is finer.",
	variants: [
		{ value: "voice", label: "Voice" },
		{ value: "birdsong", label: "Birdsong" },
		{ value: "whale", label: "Whale" },
		{ value: "drums", label: "Drums" },
		{ value: "strings", label: "Strings" },
		{ value: "radio", label: "Radio" },
	],
	randomSizes: [3, 5],
	sizeRange: [2, 24],
	sizeStep: 0.5,
	finestSize: ({ box, ...settings }) =>
		finestSoundSize(settings, { width: box.maxX - box.minX, height: box.maxY - box.minY }),
	picture: { size: 1.5, spectrogram: PICTURED_SPECTROGRAM },
	simpleOwn: ["spectrogram.layout", "spectrogram.drawnAs"],
	// The ground, then from the quietest to the loudest.
	colorSets: [
		{
			name: "Furnace",
			colors: ["#05030f", "#2b0f4d", "#8a1f63", "#e2553a", "#fbb03c", "#fff6cf"],
		},
		{ name: "Deep water", colors: ["#030a14", "#08304a", "#0d6f86", "#4fc1ae", "#e9fbd8"] },
		{ name: "Night call", colors: ["#07060d", "#1f2358", "#4b56c9", "#a9b8ff", "#ffffff"] },
		{ name: "Red heat", colors: ["#0a0406", "#4d0d1f", "#c2262e", "#ff8a2b", "#fff3b0"] },
		{ name: "Soot on paper", colors: ["#f3ecdc", "#d9cdb8", "#8c8378", "#3a3634", "#121113"] },
		{ name: "Dial", colors: ["#04070c", "#0b2b4f", "#126b8f", "#27c07d", "#f2e85c", "#fffbe0"] },
	],
};
