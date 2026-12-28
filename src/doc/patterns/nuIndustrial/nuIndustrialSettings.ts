import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { percent } from "../settings/items";
import type { IOwnGroup } from "../settings/kinds";

import { compositionOf } from "./nuIndustrial";

const isSheet = ({ variant }: TPatternSettings) => variant === "" || variant === "sheet";

const noDealtMarks = ({ variant }: TPatternSettings) => {
	if (variant === "poster") {
		return "A Poster has only what its composition has.";
	}

	return variant === "icons" ? "The Icons style has icons alone." : null;
};

const noIcons = ({ variant, nuIndustrial }: TPatternSettings) => {
	const hasHero =
		isSheet({ variant } as TPatternSettings) && nuIndustrial.heroes[0]?.subject === "icon";

	return variant === "icons" || hasHero || nuIndustrial.iconShare > 0
		? null
		: "Turn up Icons first.";
};

const noCorners = ({ variant, nuIndustrial, seed, cellGap, hasLines }: TPatternSettings) => {
	if (variant === "poster") {
		return compositionOf(nuIndustrial, seed) === "block"
			? null
			: "Only a Poster's Block has a plate with corners.";
	}

	// Plates of the sheet's own color show by the room between them, or by their lines.
	const showsAll = ["panels", "icons"].includes(variant) && (cellGap > 0 || hasLines);

	return nuIndustrial.accentShare === 0 && !showsAll
		? "There are no plates: turn up Accents first."
		: null;
};

const noHero = (settings: TPatternSettings) => {
	if (!isSheet(settings)) {
		return "Only the Sheet style has a large mark.";
	}

	return (settings.nuIndustrial.heroes[0]?.subject ?? "none") === "none"
		? "Choose its Subject first."
		: null;
};

const noGridMarks = (settings: TPatternSettings) => {
	if (settings.variant === "tape" || settings.variant === "poster") {
		return "Only Sheet, Panels and Icons have a grid.";
	}

	return (settings.nuIndustrial.grids[0]?.style ?? "none") === "none"
		? "Choose a Grid style first."
		: null;
};

export const NU_INDUSTRIAL_GROUPS: IOwnGroup[] = [
	{
		id: "nuIndustrial",
		title: "Layout",
		keywords: "density empty space accent plates corners print",
		settings: [
			percent(
				"nuIndustrial.fullness",
				"Fullness",
				"How much of it has something printed on it: low leaves it nearly empty.",
				{
					thrown: [3, 38],
					moods: { busy: 1 },
					whyOff: ({ variant }) =>
						variant === "icons" ? "The Icons style has icons alone." : null,
				},
			),
			{
				type: "number",
				path: "nuIndustrial.markKinds",
				name: "Different marks",
				hint: "How many different marks there are: a few that come again are calm, many are busy.",
				min: 1,
				max: 12,
				step: 1,
				thrown: [1, 6],
				moods: { busy: 1 },
				whyOff: noDealtMarks,
			},
			percent(
				"nuIndustrial.accentShare",
				"Accents",
				"How much of it is plates and fields in the other colors.",
				{
					thrown: [5, 45],
					moods: { loud: 1 },
					whyOff: ({ variant }) =>
						variant === "poster" ? "A Poster has the fields its composition has." : null,
				},
			),
			{
				type: "choice",
				path: "nuIndustrial.composition",
				name: "Composition",
				hint: "Where a poster's few things are. Auto leaves it to the seed.",
				options: [
					{ value: "auto", label: "Auto" },
					{ value: "corner", label: "Corner" },
					{ value: "band", label: "Band" },
					{ value: "crop", label: "Cropped" },
					{ value: "split", label: "Split" },
					{ value: "row", label: "Row" },
					{ value: "block", label: "Block" },
					{ value: "middle", label: "Middle" },
					{ value: "stripe", label: "Stripe" },
				],
				thrown: ["auto"],
				whyOff: ({ variant }) =>
					variant === "poster" ? null : "Only the Poster style has a composition.",
			},
			percent(
				"nuIndustrial.finePrint",
				"Small print",
				"How many plates have a code and a number along their top.",
				{
					thrown: [20, 90],
					moods: { busy: 1 },
					whyOff: ({ variant }) =>
						variant === "panels" ? null : "Only the Panels style has small print.",
				},
			),
			{
				type: "choice",
				path: "nuIndustrial.cornerStyle",
				name: "Corners",
				hint: "How the plates' corners are made.",
				options: [
					{ value: "square", label: "Square" },
					{ value: "cut", label: "Cut" },
					{ value: "round", label: "Round" },
				],
				thrown: ["square", "square", "square", "cut", "cut", "round"],
				whyOff: noCorners,
			},
			percent(
				"nuIndustrial.cornerSize",
				"Corner size",
				"How much of a corner is taken off, as a share of a cell.",
				{
					max: 50,
					thrown: [10, 35],
					whyOff: (settings) =>
						settings.nuIndustrial.cornerStyle === "square"
							? "Square corners have no size."
							: noCorners(settings),
				},
			),
		],
	},
	{
		id: "nu-industrial-marks",
		title: "Marks",
		keywords: "icons barcode codes gauges dials hatch texture letters numbers",
		settings: [
			percent(
				"nuIndustrial.iconShare",
				"Icons",
				"How often a mark is an icon, against the others. A Poster has them unless it's 0%.",
				{
					thrown: [20, 100],
					whyOff: ({ variant }) =>
						variant === "icons" ? "The Icons style has icons alone." : null,
				},
			),
			percent(
				"nuIndustrial.codeShare",
				"Codes",
				"How often a mark is a barcode, a block of squares or a column of numbers.",
				{ thrown: [0, 70], whyOff: noDealtMarks },
			),
			percent(
				"nuIndustrial.gaugeShare",
				"Gauges",
				"How often a mark is a ruler, a dial or a set of levels.",
				{ thrown: [0, 70], whyOff: noDealtMarks },
			),
			percent(
				"nuIndustrial.textureShare",
				"Textures",
				"How often a mark is hatching, checks, specks or grooves.",
				{ thrown: [0, 70], whyOff: noDealtMarks },
			),
			percent(
				"nuIndustrial.letteringShare",
				"Lettering",
				"How often a mark is a code or a word in large letters, or arrows. A Poster has text unless it's 0%.",
				{
					thrown: [10, 80],
					whyOff: ({ variant }) =>
						variant === "icons" ? "The Icons style has icons alone." : null,
				},
			),
			{
				type: "choice",
				path: "nuIndustrial.iconSet",
				name: "Icon set",
				hint: "Which icons there are: machine parts, marks that stand for nothing, signs, or all of them.",
				options: [
					{ value: "all", label: "All" },
					{ value: "parts", label: "Parts" },
					{ value: "marks", label: "Marks" },
					{ value: "signs", label: "Signs" },
				],
				thrown: ["all", "all", "parts", "marks", "marks"],
				whyOff: noIcons,
			},
			{
				type: "choice",
				path: "nuIndustrial.iconStyle",
				name: "Icon style",
				hint: "Icons solid, cut out of a plate, in outline, or some of each. A large mark is always solid.",
				options: [
					{ value: "mixed", label: "Mixed" },
					{ value: "solid", label: "Solid" },
					{ value: "plate", label: "Cut out" },
					{ value: "outline", label: "Outline" },
				],
				thrown: ["mixed", "solid", "solid", "solid", "plate", "outline"],
				whyOff: ({ variant, nuIndustrial }) => {
					if (variant === "poster") {
						return "A Poster's icons are solid.";
					}

					return variant === "icons" || nuIndustrial.iconShare > 0 ? null : "Turn up Icons first.";
				},
			},
		],
	},
	{
		id: "nu-industrial-hero",
		title: "Large mark",
		keywords: "hero big icon number dial ribs burst callouts grooves",
		settings: [
			{
				type: "choice",
				path: "nuIndustrial.heroes.*.subject",
				name: "Subject",
				hint: "What's drawn large on the sheet.",
				options: [
					{ value: "none", label: "None" },
					{ value: "icon", label: "Icon" },
					{ value: "number", label: "Code" },
					{ value: "dial", label: "Dial" },
					{ value: "ribs", label: "Grooved plate" },
					{ value: "burst", label: "Burst" },
				],
				thrown: ["icon", "icon", "icon", "number", "dial", "ribs", "burst", "none"],
				whyOff: (settings) => (isSheet(settings) ? null : noHero(settings)),
			},
			{
				type: "number",
				path: "nuIndustrial.heroes.*.take",
				name: "Take",
				hint: "Which one it is: every number is another, and the rest of the sheet stays as it is.",
				min: 1,
				max: 999,
				step: 1,
				whyOff: noHero,
			},
			percent(
				"nuIndustrial.heroes.*.size",
				"Mark size",
				"How large it is, as a share of the picture's shorter side. Past 100% it runs off the edges.",
				{ min: 10, max: 200, thrown: [50, 115], whyOff: noHero },
			),
			percent("nuIndustrial.heroes.*.x", "Across", "How far across the picture it is.", {
				thrown: [28, 72],
				whyOff: noHero,
			}),
			percent("nuIndustrial.heroes.*.y", "Down", "How far down the picture it is.", {
				thrown: [42, 58],
				whyOff: noHero,
			}),
			{
				type: "number",
				path: "nuIndustrial.heroes.*.turn",
				name: "Turn",
				hint: "How far it's turned.",
				min: -360,
				max: 360,
				step: 1,
				suffix: "°",
				whyOff: noHero,
			},
			percent(
				"nuIndustrial.heroes.*.grooveDepth",
				"Grooves",
				"How deep the lines are that cut across it, deeper towards its foot. Only where it lies on one color.",
				{ thrown: [40, 95], thrownOften: 0.4, whyOff: noHero },
			),
			{
				type: "switch",
				path: "nuIndustrial.heroes.*.hasCallouts",
				name: "Callouts",
				hint: "Corners, a scale and labels round it, as on a drawing of a part.",
				thrown: 0.75,
				whyOff: noHero,
			},
		],
	},
	{
		id: "nu-industrial-grid",
		title: "Grid marks",
		keywords: "registration crosses squares corners lines",
		settings: [
			{
				type: "choice",
				path: "nuIndustrial.grids.*.style",
				name: "Grid style",
				hint: "The small marks at even steps that everything lines up with.",
				options: [
					{ value: "none", label: "None" },
					{ value: "crosses", label: "Crosses" },
					{ value: "squares", label: "Squares" },
					{ value: "corners", label: "Corners" },
					{ value: "lines", label: "Lines" },
				],
				thrown: ["crosses", "crosses", "squares", "corners", "lines", "none"],
				whyOff: (settings) =>
					["tape", "poster"].includes(settings.variant) ? noGridMarks(settings) : null,
			},
			{
				type: "number",
				path: "nuIndustrial.grids.*.step",
				name: "Every",
				hint: "How many cells lie from one grid mark to the next.",
				min: 1,
				max: 12,
				step: 1,
				thrown: [1, 4],
				moods: { busy: -1 },
				whyOff: noGridMarks,
			},
			percent("nuIndustrial.grids.*.size", "Grid mark size", "How large a grid mark is.", {
				min: 1,
				thrown: [6, 24],
				whyOff: (settings) =>
					noGridMarks(settings) ??
					(settings.nuIndustrial.grids[0]?.style === "lines"
						? "Lines run all the way across."
						: null),
			}),
			percent(
				"nuIndustrial.grids.*.strength",
				"Grid strength",
				"How strongly the grid marks stand out from what they lie on.",
				{ thrown: [25, 80], whyOff: noGridMarks },
			),
		],
	},
];
