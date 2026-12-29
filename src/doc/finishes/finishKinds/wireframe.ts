import { amount, type IFinishKind, share } from "./kindParts";

export const WIREFRAME_KIND: IFinishKind<"wireframe"> = {
	name: "Wireframe",
	drawsAnew: true,
	hint: "The lines the picture is built of: every shape as its outline alone.",
	startsWith: { pointSize: 6 },
	settings: [
		amount("lineWidth", "Line width", "How wide its lines are.", [0.25, 16, 0.25]),
		share("fill", "Fill", "How much of its color each shape keeps inside its outline."),
		{
			type: "switch",
			path: "isSeeThrough",
			name: "See-through",
			hint: "Shapes hide nothing, so the lines of what's behind them show too.",
			thrown: 0,
		},
		amount("pointSize", "Points", "How large the mark in each corner is.", [0, 40, 0.5]),
		{
			type: "choice",
			path: "pointShape",
			name: "Point shape",
			hint: "What marks a corner.",
			options: [
				{ value: "square", label: "Square" },
				{ value: "circle", label: "Circle" },
				{ value: "cross", label: "Cross" },
			],
			thrown: [],
			isLeftOut: ({ pointSize }) => pointSize === 0,
		},
		share(
			"handleStrength",
			"Handles",
			"How plainly the handles that bend its curves show. Straight shapes have none.",
		),
		amount(
			"overshoot",
			"Overshoot",
			"How far lines run on past sharp corners, as on a drawing board.",
			[0, 200, 1],
		),
		amount("echoes", "Echoes", "More lines round each outline, one outside the other.", [0, 8, 1]),
		amount("echoDistance", "Echo distance", "How far apart those lines are.", [1, 80, 0.5], {
			isLeftOut: ({ echoes }) => echoes === 0,
		}),
		share("gap", "Gaps", "How much of each line is left out.", { max: 98 }),
		amount("dashLength", "Dash length", "How long a dash and its gap are together.", [2, 400, 1], {
			isLeftOut: ({ gap }) => gap === 0,
		}),
		share(
			"shift",
			"Run",
			"How far the dashes have run along their lines: at 100% each is where the next was.",
			{
				min: -200,
				max: 200,
				isForMotion: true,
				isLeftOut: ({ gap }) => gap === 0,
			},
		),
		{
			type: "choice",
			path: "inks",
			name: "Inks",
			hint: "Lines in the picture's own colors, or all of them in one.",
			options: [
				{ value: "own", label: "Its colors" },
				{ value: "one", label: "One ink" },
			],
			thrown: [],
		},
	],
	colors: [
		{
			path: "color",
			name: "Ink color",
			hint: "The color of all its lines.",
			isLeftOut: (finish) => finish.kind === "wireframe" && finish.inks !== "one",
		},
		{
			path: "paperColor",
			name: "Paper color",
			hint: "What the lines are drawn on.",
			auto: "Auto is the picture's own background.",
		},
	],
	textOf: ({ lineWidth, inks }) => `${lineWidth} wide${inks === "one" ? ", one ink" : ""}`,
};
