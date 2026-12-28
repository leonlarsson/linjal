import { amount, type IFinishKind, share } from "./kindParts";

export const GLASS_KIND: IFinishKind<"glass"> = {
	name: "Ribbed glass",
	hint: "The picture seen through the ribbed glass of a shower door or an office wall.",
	settings: [
		amount(
			"size",
			"Rib width",
			"How wide a rib is. It grows with the picture, so it looks the same at every size.",
			[8, 400, 1],
		),
		{
			type: "choice",
			path: "shape",
			name: "Ribs",
			hint: "Round ribs with an edge between them, waves that roll on, or flat facets.",
			options: [
				{ value: "round", label: "Round" },
				{ value: "wave", label: "Wave" },
				{ value: "flat", label: "Flat" },
			],
			thrown: [],
		},
		share("bend", "Bend", "How far each rib bends what's behind it. Below 0% it's turned over.", {
			min: -200,
			max: 200,
		}),
		amount("turn", "Angle", "Which way the ribs lie: upright at 0°.", [-90, 90, 1], {
			suffix: "°",
		}),
		amount("softness", "Blur", "How much the glass blurs what's behind it.", [0, 60, 0.5]),
		share("parting", "Color split", "How far red and blue are bent apart, as in thick glass.", {
			isLeftOut: ({ bend }) => bend === 0,
		}),
		share("shine", "Shine", "How bright the light down each rib is."),
		share("shade", "Edge shade", "How dark it is where two ribs meet."),
		share("unevenness", "Uneven ribs", "How much some ribs are wider than others."),
		share("paneStart", "Starts at", "Where the glass starts, of the way across the picture."),
		share("paneEnd", "Ends at", "Where the glass ends, of the way across the picture."),
		share(
			"shift",
			"Rib shift",
			"How far the ribs have moved on: at 100% each is where the next was.",
			{
				min: -400,
				max: 400,
				isForMotion: true,
			},
		),
	],
	colors: [],
	throws: "Shuffle ribs",
	textOf: ({ size, shape }) => `${size} wide, ${shape}`,
};
