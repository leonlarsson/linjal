import { amount, type IFinishKind, share, type TFinishOf } from "./kindParts";

type TGlass = TFinishOf<"glass">;

type TGlasses = TGlass["glass"][];

/** Leaves a setting out of every glass but these. */
const onlyFor =
	(...glasses: TGlasses) =>
	({ glass }: TGlass) =>
		!glasses.includes(glass);

const RIBS: TGlasses = ["ribbed", "rings"];

const VARIED: TGlasses = ["blocks", "hammered", "scales", "prism", "crackle"];

/** What each is called; the first is what it starts as. */
export const GLASS_NAMES: Record<TGlass["glass"], { label: string; hint: string }> = {
	ribbed: { label: "Ribbed", hint: "Ribs from top to bottom, straight or swinging" },
	rings: { label: "Rings", hint: "Ribs that go round and round a middle" },
	blocks: { label: "Blocks", hint: "Thick square blocks in a wall" },
	hammered: { label: "Hammered", hint: "Uneven round dimples" },
	scales: { label: "Scales", hint: "Rows that lie over each other, round or pointed" },
	prism: { label: "Prism", hint: "Diamonds with four flat faces" },
	crackle: { label: "Crackle", hint: "Cracked into pieces, each in small facets" },
	rain: { label: "Rain", hint: "A window with drops running down it" },
	frosted: { label: "Frosted", hint: "Rough all over, so only soft shapes come through" },
};

/** Why another throw of its seed would change nothing just now. */
export const whyNoGlassThrow = ({ glass, unevenness, variety }: TGlass) => {
	if (RIBS.includes(glass)) {
		return unevenness === 0 ? "The ribs are all alike. Turn up Uneven ribs first." : undefined;
	}

	if (glass === "frosted") {
		return "Frosted glass is the same all over.";
	}

	return variety === 0 && VARIED.includes(glass) && glass !== "crackle"
		? "Its pieces are all alike. Turn up Variety first."
		: undefined;
};

export const GLASS_KIND: IFinishKind<"glass"> = {
	name: "Glass",
	hint: "The picture seen through glass: ribbed, hammered, cracked, frosted or wet with rain.",
	settings: [
		{
			type: "choice",
			path: "glass",
			name: "Glass",
			hint: "Which glass it is.",
			options: Object.entries(GLASS_NAMES).map(([value, about]) => ({ value, ...about })),
			thrown: [],
		},
		amount(
			"size",
			"Size",
			"How wide a rib is, and the pieces of other glass with it. It grows with the picture.",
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
			isLeftOut: onlyFor(...RIBS),
		},
		share("swing", "Swing", "How far the ribs swing from side to side: a whole rib at 100%.", {
			max: 1200,
			step: 5,
			isLeftOut: onlyFor("ribbed"),
		}),
		amount("swingLength", "Swing length", "How long one swing is, in rib widths.", [2, 80, 1], {
			isLeftOut: ({ glass, swing }) => glass !== "ribbed" || swing === 0,
		}),
		share("stretch", "Height", "How tall a piece is for its width: 100% is as it comes.", {
			min: 20,
			max: 500,
			isLeftOut: onlyFor(...VARIED, "rain"),
		}),
		share("variety", "Variety", "How much its pieces differ, each leaning a way of its own.", {
			isLeftOut: onlyFor(...VARIED),
		}),
		share("edgeWidth", "Edge width", "How wide a block's thick edge is, or a crack.", {
			isLeftOut: onlyFor("blocks", "crackle"),
		}),
		share("rowShift", "Row shift", "How far every other row is moved along: bricks at 50%.", {
			isLeftOut: onlyFor("blocks"),
		}),
		share(
			"pointedness",
			"Points",
			"Round scales as on a fish at 0%, pointed as on a dragon at 100%.",
			{
				isLeftOut: onlyFor("scales"),
			},
		),
		amount("facetCount", "Facets", "How many small facets lie across a piece.", [1, 12, 1], {
			isLeftOut: onlyFor("crackle"),
		}),
		share("rainAmount", "Rain", "How much of the glass is wet.", { isLeftOut: onlyFor("rain") }),
		share("wind", "Wind", "How far the wind blows the drops to the side.", {
			min: -300,
			max: 300,
			isLeftOut: onlyFor("rain"),
		}),
		share("bend", "Bend", "How far it bends what's behind it. Below 0% it's turned over.", {
			min: -200,
			max: 200,
			isLeftOut: ({ glass }) => glass === "frosted",
		}),
		amount("turn", "Angle", "Which way it lies: upright at 0°.", [-90, 90, 1], {
			suffix: "°",
			isLeftOut: ({ glass, paneStart, paneEnd }) =>
				(glass === "rings" || glass === "frosted") && paneStart === 0 && paneEnd === 1,
		}),
		amount("softness", "Blur", "How much the glass blurs what's behind it.", [0, 60, 0.5]),
		share("frost", "Frost", "How rough its face is, so what's behind it breaks up into specks."),
		share("parting", "Color split", "How far red and blue are bent apart, as in thick glass.", {
			isLeftOut: ({ bend, glass }) => bend === 0 || glass === "frosted",
		}),
		share("shine", "Shine", "How bright it is where light falls on it."),
		share("shade", "Edge shade", "How dark it is away from the light, and where two pieces meet."),
		amount(
			"lightAngle",
			"Light from",
			"Where the light comes from: straight above at -90°.",
			[-180, 180, 1],
			{
				suffix: "°",
				isLeftOut: onlyFor(...VARIED, "rain"),
			},
		),
		share("unevenness", "Uneven ribs", "How much some ribs are wider than others.", {
			isLeftOut: onlyFor(...RIBS),
		}),
		share("paneStart", "Starts at", "Where the glass starts, of the way across the picture."),
		share("paneEnd", "Ends at", "Where the glass ends, of the way across the picture."),
		share(
			"shift",
			"Glass shift",
			"How far it has moved on. At 100% ribs are one rib on, and other glass is back where it was.",
			{
				min: -400,
				max: 400,
				isForMotion: true,
				isLeftOut: ({ glass }) => glass === "frosted",
			},
		),
	],
	colors: [],
	throws: "Shuffle glass",
	textOf: ({ glass, size, shape }) =>
		glass === "ribbed"
			? `${size} wide, ${shape}`
			: `${GLASS_NAMES[glass].label.toLowerCase()}, ${size} wide`,
};
