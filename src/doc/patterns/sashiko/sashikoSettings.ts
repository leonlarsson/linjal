import type { TPattern, TPatternSettings } from "#/doc/patterns/patternSchema";
import { SashikoMotifSchema } from "#/doc/patterns/sashiko/sashikoSchema";

import { freeIdIn, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import { dealtMotifs, listedMotifs, threadsOn } from "./cloth";
import { MOTIF_IDS, type TMotifId } from "./motifs";

/** Whether Sashiko is of more than one piece of cloth. */
const isPieced = ({ sashiko }: TPatternSettings) =>
	sashiko.patchCount > 1 || sashiko.mends.some((lot) => lot.count > 0);

const noPieces = (settings: TPatternSettings) =>
	isPieced(settings) ? null : "There's only one piece of cloth: turn up Patches or Mends first.";

const noMends = ({ sashiko }: TPatternSettings) =>
	(sashiko.mends[0]?.count ?? 0) === 0 ? "Turn up Mends first." : null;

const noHem = ({ sashiko }: TPatternSettings) =>
	(sashiko.hems[0]?.rowCount ?? 0) === 0 ? "Turn up Hem rows first." : null;

const noSeam = (settings: TPatternSettings) =>
	noPieces(settings) ??
	((settings.sashiko.seams[0]?.style ?? "none") === "none" ? "Choose a Seam stitch first." : null);

const noStripes = (settings: TPatternSettings) =>
	noPieces(settings) ??
	((settings.sashiko.stripes[0]?.share ?? 0) === 0 ? "Turn up Striped cloth first." : null);

/** Why what deals motifs to the pieces does nothing. */
const noDeal = (settings: TPatternSettings) =>
	noPieces(settings) ??
	(listedMotifs(settings.sashiko).length > 0
		? "The pieces are sewn with the motifs chosen below."
		: null);

/** Why all of it is sewn in one color, or null when there are more to choose from. */
const oneThread = (settings: TPatternSettings) => {
	if (settings.lineColor) {
		return "Line color sews it all in one color.";
	}

	const cloths = isPieced(settings) && settings.sashiko.accentShare > 0;
	const all = cloths ? [...settings.colors.keys()] : [0];

	return all.some((cloth) => threadsOn(settings.colors, cloth).length > 1)
		? null
		: "Needs a second thread color that shows on the cloth: add a color.";
};

/** The motifs whose every line is one stitch long. */
const ONE_STITCH: TMotifId[] = ["persimmon", "steps", "rice"];

/** Why a stitch has no length of its own: every motif there is has lines of one, and no edge is sewn. */
const noStitchLength = (settings: TPatternSettings) => {
	const { sashiko, variant } = settings;
	const listed = listedMotifs(sashiko).map((one) => one.motif);
	const dealt = isPieced(settings) ? dealtMotifs(settings) : [variant as TMotifId];
	const isSewnDown = isPieced(settings) && sashiko.seams.some((one) => one.style !== "none");

	return (listed.length > 0 ? listed : dealt).every((id) => ONE_STITCH.includes(id)) &&
		!isSewnDown &&
		sashiko.hems.every((hem) => hem.rowCount === 0)
		? "Every line of this motif is one stitch: use Size."
		: null;
};

/** The group that has the list of chosen motifs under its settings. */
export const SASHIKO_MOTIFS_GROUP = "sashiko-motifs";

export const SASHIKO_GROUPS: IOwnGroup[] = [
	{
		id: "sashiko",
		title: "Stitches",
		keywords: "sewing thread running stitch embroidery hand tension guide",
		settings: [
			percent(
				"sashiko.stitchLength",
				"Stitch length",
				"How long a stitch is, as a share of the motif's size. Each line takes a whole number of them.",
				{
					min: 4,
					max: 40,
					thrown: [8, 15],
					whyOff: noStitchLength,
				},
			),
			percent(
				"sashiko.stitchGap",
				"Stitch gap",
				"The room between stitches, against their length.",
				{
					min: 15,
					max: 200,
					thrown: [35, 80],
				},
			),
			percent(
				"sashiko.meetingGap",
				"Open centers",
				"How much room the threads leave where lines meet: at 100% they just don't touch.",
				{ max: 300, step: 5 },
			),
			{
				type: "number",
				path: "sashiko.strandCount",
				name: "Threads",
				hint: "How many threads lie side by side in each stitch.",
				min: 1,
				max: 3,
				step: 1,
				thrown: [2, 2],
				thrownOften: 0.15,
			},
			percent(
				"sashiko.lengthVariation",
				"Uneven length",
				"How much the stitches differ in length, as they do by hand.",
				{ thrown: [10, 50], moods: { wild: 1 } },
			),
			percent("sashiko.wobble", "Wobble", "How far stitches stray from their line.", {
				thrown: [5, 45],
				moods: { wild: 1 },
			}),
			percent(
				"sashiko.slack",
				"Slack",
				"How loosely the thread lies: 0% is pulled straight, more lets each stitch bow.",
				{ thrown: [0, 40], moods: { wild: 1 } },
			),
			percent(
				"sashiko.relief",
				"Relief",
				"How much the thread stands up from the cloth: its shadow, its twist, and the shade along seams.",
				{ thrown: [35, 80], moods: { loud: 1 } },
			),
			{
				type: "choice",
				path: "sashiko.threadColoring",
				name: "Thread colors",
				hint: "What decides a thread's color, among those that show on its cloth.",
				options: [
					{ value: "one", label: "One for all" },
					{ value: "patch", label: "By patch" },
					{ value: "motif", label: "By motif" },
					{ value: "line", label: "By line" },
					{ value: "blend", label: "Blended across" },
				],
				thrown: ["patch", "patch", "motif", "line", "blend", "one"],
				whyOff: oneThread,
			},
			{
				type: "number",
				path: "sashiko.hems.*.rowCount",
				name: "Hem rows",
				hint: "How many rows of stitches run round the edge of the cloth, the motif stopping at them.",
				min: 0,
				max: 8,
				step: 1,
				thrown: [1, 3],
				thrownOften: 0.2,
			},
			percent(
				"sashiko.hems.*.inset",
				"Hem inset",
				"How much farther in from the edge the hem starts, against the motif's size.",
				{
					max: 300,
					step: 5,
					ownerPath: "sashiko.hems.*.rowCount",
					label: "Inset",
					whyOff: noHem,
				},
			),
			percent(
				"sashiko.hems.*.spacing",
				"Hem spacing",
				"How far apart the hem's rows are: 100% is close together.",
				{
					min: 50,
					max: 600,
					step: 10,
					ownerPath: "sashiko.hems.*.rowCount",
					label: "Spacing",
					whyOff: (settings) =>
						noHem(settings) ??
						(settings.sashiko.hems[0]?.rowCount === 1 ? "There's only one row." : null),
				},
			),
			percent(
				"sashiko.hems.*.stitchScale",
				"Hem stitches",
				"How long the hem's stitches are, against Stitch length.",
				{
					min: 40,
					max: 300,
					step: 5,
					ownerPath: "sashiko.hems.*.rowCount",
					label: "Stitches",
					whyOff: noHem,
				},
			),
			{
				type: "number",
				path: "sashiko.hems.*.threadOffset",
				name: "Hem thread",
				label: "Thread",
				hint: "Which thread color the hem is sewn in, counted on from the motif's: 0 is the same.",
				ownerPath: "sashiko.hems.*.rowCount",
				min: 0,
				max: 8,
				step: 1,
				thrown: [1, 1],
				thrownOften: 0.35,
				whyOff: (settings) => noHem(settings) ?? oneThread(settings),
			},
			percent(
				"sashiko.chalkStrength",
				"Marked lines",
				"How strongly the lines drawn on the cloth to sew along show, as a guide to follow.",
				{ thrown: [30, 80], thrownOften: 0.1 },
			),
			percent(
				"sashiko.unpickedShare",
				"Unpicked",
				"How much of it is without stitches at once as Flow plays: at 100% it's all taken out, then sewn again.",
				{ min: 5 },
			),
		],
	},
	{
		id: "sashiko-patches",
		title: "Patchwork",
		keywords: "patches boro mending quilt pieces seams hems fray",
		settings: [
			{
				type: "number",
				path: "sashiko.patchCount",
				name: "Patches",
				hint: "How many pieces of cloth it's pieced from, each with a motif of its own. 1 is one cloth.",
				min: 1,
				max: 60,
				step: 1,
				thrown: [4, 28],
				thrownOften: 0.6,
				moods: { busy: 1 },
			},
			percent(
				"sashiko.patchVariation",
				"Varied sizes",
				"How much the patches differ in size: 0% cuts every one in half.",
				{
					thrown: [15, 100],
					moods: { wild: 1 },
					whyOff: ({ sashiko }) => (sashiko.patchCount === 1 ? "Turn up Patches first." : null),
				},
			),
			percent(
				"sashiko.crookedness",
				"Crooked cuts",
				"How far from straight the pieces are cut and laid.",
				{ thrown: [0, 70], moods: { wild: 1 }, whyOff: noPieces },
			),
			{
				type: "choice",
				path: "sashiko.seams.*.style",
				name: "Seam stitch",
				hint: "How the edges of the cloth are sewn down.",
				options: [
					{ value: "running", label: "Running" },
					{ value: "whip", label: "Whip" },
					{ value: "cross", label: "Cross" },
					{ value: "none", label: "None" },
				],
				thrown: ["running", "running", "running", "whip", "cross"],
				whyOff: noPieces,
			},
			percent(
				"sashiko.seams.*.inset",
				"Seam inset",
				"How much farther in from the seam a running stitch is, against the motif's size.",
				{
					ownerPath: "sashiko.seams.*.style",
					label: "Inset",
					whyOff: (settings) =>
						noSeam(settings) ??
						(settings.sashiko.seams[0]?.style === "running"
							? null
							: "Only Running lies beside the seam: this goes over it."),
				},
			),
			percent(
				"sashiko.seams.*.stitchScale",
				"Seam stitches",
				"How long the seams' stitches are, against Stitch length.",
				{
					min: 40,
					max: 300,
					step: 5,
					ownerPath: "sashiko.seams.*.style",
					label: "Stitches",
					whyOff: noSeam,
				},
			),
			{
				type: "number",
				path: "sashiko.seams.*.threadOffset",
				name: "Seam thread",
				label: "Thread",
				hint: "Which thread color the seams are sewn in, counted on from the motif's: 0 is the same.",
				ownerPath: "sashiko.seams.*.style",
				min: 0,
				max: 8,
				step: 1,
				thrown: [1, 1],
				thrownOften: 0.25,
				whyOff: (settings) => noSeam(settings) ?? oneThread(settings),
			},
			{
				type: "number",
				path: "sashiko.mends.*.count",
				name: "Mends",
				hint: "How many smaller pieces are sewn on over the rest, as over a worn place.",
				min: 0,
				max: 60,
				step: 1,
				thrown: [1, 9],
				thrownOften: 0.4,
				moods: { busy: 1 },
			},
			percent(
				"sashiko.mends.*.size",
				"Mend size",
				"How large the mends are, against the picture's shorter side.",
				{ min: 4, max: 60, thrown: [16, 36], ownerPath: "sashiko.mends.*.count", whyOff: noMends },
			),
			percent(
				"sashiko.mends.*.frayLength",
				"Frayed edges",
				"How far the loose threads at the mends' raw edges reach.",
				{ thrown: [0, 90], ownerPath: "sashiko.mends.*.count", whyOff: noMends },
			),
		],
	},
	{
		id: SASHIKO_MOTIFS_GROUP,
		title: "Motifs",
		keywords: "choose chosen dealt share size turn",
		settings: [
			{
				type: "number",
				path: "sashiko.motifCount",
				name: "Motif count",
				hint: "How many different motifs are dealt to the pieces, the style's own first.",
				min: 1,
				max: 14,
				step: 1,
				thrown: [3, 14],
				whyOff: noDeal,
			},
			percent(
				"sashiko.turnedShare",
				"Turned motifs",
				"How many pieces have their motif turned a quarter.",
				{ thrown: [15, 50], thrownOften: 0.35, moods: { wild: 1 }, whyOff: noPieces },
			),
		],
	},
	{
		id: "sashiko-cloth",
		title: "Cloth",
		keywords: "fabric indigo linen weave worn faded stripes dye",
		settings: [
			percent(
				"sashiko.shadeVariation",
				"Shades",
				"How much the pieces differ in shade, some faded and some deep.",
				{ thrown: [20, 100], whyOff: noPieces },
			),
			percent(
				"sashiko.accentShare",
				"Other colors",
				"How many pieces are cut from cloth in the later colors.",
				{
					thrown: [0, 45],
					moods: { loud: 1 },
					whyOff: (settings) =>
						noPieces(settings) ??
						(settings.colors.length < 2 ? "Needs a second color: add one." : null),
				},
			),
			percent("sashiko.stripes.*.share", "Striped cloth", "How many pieces have woven stripes.", {
				thrown: [0, 40],
				whyOff: noPieces,
			}),
			{
				type: "choice",
				path: "sashiko.stripes.*.direction",
				name: "Stripe direction",
				label: "Direction",
				hint: "Which way the stripes run: each piece its own way, or all of them one.",
				ownerPath: "sashiko.stripes.*.share",
				options: [
					{ value: "mixed", label: "Mixed" },
					{ value: "upright", label: "Upright" },
					{ value: "across", label: "Across" },
				],
				thrown: ["mixed"],
				whyOff: noStripes,
			},
			percent(
				"sashiko.stripes.*.spacing",
				"Stripe spacing",
				"How far apart the stripes are. Each piece has a spacing of its own, which this widens.",
				{
					min: 30,
					max: 600,
					step: 10,
					ownerPath: "sashiko.stripes.*.share",
					label: "Spacing",
					whyOff: noStripes,
				},
			),
			percent(
				"sashiko.stripes.*.thickness",
				"Stripe thickness",
				"How thick the stripes are, against how far apart they are.",
				{
					min: 20,
					max: 300,
					step: 5,
					ownerPath: "sashiko.stripes.*.share",
					label: "Thickness",
					whyOff: noStripes,
				},
			),
			percent("sashiko.weaveStrength", "Weave", "How much of the cloth's own threads shows.", {
				thrown: [15, 70],
			}),
			percent(
				"sashiko.fadeStrength",
				"Fade",
				"How worn the cloth is: paler in one place, deeper far from it.",
				{ thrown: [10, 70], moods: { loud: -1 } },
			),
		],
	},
];

/** Why what picks among the colors does nothing: only one is drawn with. */
export const oneColor = ({ colors }: Pick<TPatternSettings, "colors">) =>
	colors.length < 3 ? "There's only one color to draw with. Add another." : null;

export type TChosenMotif = TPattern["sashiko"]["motifs"][number];

const MOTIF_NAMES: Record<TMotifId, string> = {
	hemp: "Hemp leaf",
	circles: "Linked circles",
	waves: "Waves",
	tortoiseshell: "Tortoiseshell",
	nested: "Nested hexagons",
	feathers: "Arrow feathers",
	persimmon: "Persimmon",
	steps: "Steps",
	mountains: "Mountains",
	net: "Fishing net",
	squares: "Linked squares",
	crosses: "Crosses",
	fence: "Cypress fence",
	rice: "Rice stitch",
};

/** The motifs to choose from, by the names they have as styles too. */
export const MOTIF_OPTIONS = MOTIF_IDS.map((value) => ({ value, label: MOTIF_NAMES[value] }));

/** The settings of each motif chosen for the pieces of a Sashiko (`sashiko.motifs`). */
export const MOTIF_SETTINGS: TOwnSetting<TChosenMotif>[] = [
	{
		type: "choice",
		path: "motif",
		name: "Motif",
		hint: "What it's stitched in. The same one can be chosen again, at another size or turned.",
		options: MOTIF_OPTIONS,
		thrown: [],
	},
	percent("share", "Share", "How often it comes up, against the others chosen."),
	percent(
		"scale",
		"Size",
		"How large it is against the pattern's size, its stitches staying as long.",
		{ min: 25, max: 400, step: 5 },
	),
	{
		type: "number",
		path: "turn",
		name: "Turn",
		hint: "How far it's turned from the pattern's angle.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
	},
];

/** The most motifs that can be chosen: enough for every one at another size too. */
export const MOST_MOTIFS = 24;

/** Another chosen motif: the style's own first, then those dealt beside it, then any not there yet. */
export const newMotif = (settings: TPatternSettings): TChosenMotif => {
	const { motifs } = settings.sashiko;
	const inTurn = dealtMotifs({ ...settings, sashiko: { ...settings.sashiko, motifCount: 14 } });
	const motif = inTurn.find((id) => !motifs.some((one) => one.motif === id));

	return SashikoMotifSchema.parse({ id: freeIdIn(motifs, "m"), motif: motif ?? inTurn[0] });
};

/** The motifs a Sashiko's pieces are dealt now, as chosen ones, to go on from. */
export const dealtAsChosen = (settings: TPatternSettings): TChosenMotif[] =>
	dealtMotifs(settings).map((motif, i) => SashikoMotifSchema.parse({ id: `m${i + 1}`, motif }));
