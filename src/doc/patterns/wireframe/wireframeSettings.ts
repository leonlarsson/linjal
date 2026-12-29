import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, IOwnNumber, TOwnSetting } from "../settings/kinds";
import { placedEdits } from "../settings/placedEdits";

import { GOES_ON } from "./room";
import { thingsIn } from "./wireframeDeals";
import {
	MOST_THINGS,
	type TColoredBy,
	type TWireShape,
	type TWireThing,
	WireThingSchema,
} from "./wireframeSchema";

export const WIRE_SHAPE_NAMES: Record<TWireShape, string> = {
	cube: "Cube",
	pyramid: "Pyramid",
	octahedron: "Octahedron",
	dodecahedron: "Dodecahedron",
	icosahedron: "Icosahedron",
	crystal: "Crystal",
	globe: "Globe",
	ring: "Ring",
	knot: "Knot",
	band: "Twisted band",
	vase: "Vase",
	shell: "Shell",
	disc: "Disc",
	spiral: "Spiral stair",
	funnel: "Well",
	tunnel: "Tunnel",
	land: "Land",
	ripples: "Ripples",
	city: "City",
	hypercube: "Hypercube",
	sun: "Sun",
};

const COLORED_BY_NAMES: Record<TColoredBy, string> = {
	thing: "Shape",
	depth: "Depth",
	height: "Height",
};

const optionsOf = <T extends string>(names: Record<T, string>) =>
	(Object.keys(names) as T[]).map((value) => ({ value, label: names[value] }));

const FORMLESS: ReadonlySet<TWireShape> = new Set([
	"cube",
	"pyramid",
	"octahedron",
	"dodecahedron",
	"icosahedron",
]);

const degrees = <T = TPatternSettings>(
	path: string,
	name: string,
	hint: string,
	rest: Partial<IOwnNumber<T>> = {},
): IOwnNumber<T> => ({
	type: "number",
	path,
	name,
	hint,
	min: -180,
	max: 180,
	step: 1,
	suffix: "°",
	...rest,
});

/** The settings of each thing in the room (`wireframe.things`). */
export const THING_SETTINGS: TOwnSetting<TWireThing>[] = [
	{
		type: "choice",
		path: "shape",
		name: "Shape",
		hint: "What it is.",
		options: optionsOf(WIRE_SHAPE_NAMES),
		thrown: [],
	},
	percent("size", "Size", "How large it is, next to the picture's shorter side.", {
		min: 1,
		max: 500,
	}),
	{
		type: "number",
		path: "lineCount",
		name: "Lines",
		hint: "How many lines go round it, or how many pieces each side of a solid is in.",
		min: 1,
		max: 120,
		step: 1,
	},
	percent(
		"form",
		"Form",
		"What makes it itself: how thick a ring is, how deep a well, how high the land.",
		{
			whyOff: ({ shape }) => (FORMLESS.has(shape) ? "This solid has just the one form." : null),
		},
	),
	percent("tallness", "Height", "How tall it is, next to usual.", {
		min: 5,
		max: 600,
		step: 5,
		whyOff: ({ shape }) => (shape === "disc" ? "A disc is flat." : null),
	}),
	{
		type: "number",
		path: "twist",
		name: "Twist",
		hint: "How far it's wrung about its own axis, in turns.",
		min: -2,
		max: 2,
		step: 0.05,
		whyOff: ({ shape }) =>
			shape === "sun" || shape === "disc" ? "It's flat, so there's nothing to wring." : null,
	},
	degrees("tilt", "Tilt", "How far it leans towards you."),
	degrees("turn", "Turn", "How far it's turned about its own axis."),
	degrees("roll", "Roll", "How far it leans to the side."),
	{
		type: "number",
		path: "colorNumber",
		name: "Color",
		hint: "Which of the pattern's colors it is, so a color set or Cycle colors changes it too.",
		min: 2,
		max: 12,
		step: 1,
	},
	percent("nearness", "Nearness", "How far in front of the picture it stands, or behind it.", {
		min: -800,
		step: 5,
	}),
	{
		type: "number",
		path: "spin",
		name: "Spin",
		hint: "How many times it goes round as Flow does; under 0 it goes the other way.",
		min: -8,
		max: 8,
		step: 1,
		isForMotion: true,
	},
	percent("x", "Across", "How far across the picture its middle is.", {
		min: -100,
		max: 200,
		isUnderAll: true,
	}),
	percent("y", "Down", "How far down the picture its middle is.", {
		min: -100,
		max: 200,
		isUnderAll: true,
	}),
];

/** The panel's settings have no box: the things dealt are shown as they'd be in a wide picture. */
export const thingsAsShown = (settings: TPatternSettings & { box?: object }) =>
	thingsIn({ box: { minX: 0, minY: 0, maxX: 16, maxY: 9 }, ...settings } as never);

/** The things of a picture, each held by its middle. */
export const placedThingsOf = (settings: TPatternSettings): IPlacedList => {
	const { wireframe } = settings;
	const things = thingsAsShown(settings);

	return {
		id: "wireThings",
		name: "Shape",
		names: "Shapes",
		items: things.map(({ id, x, y }) => ({ id, x, y })),
		most: MOST_THINGS,
		...placedEdits({
			items: things,
			letter: "t",
			withThem: (next: TWireThing[]) => ({
				wireframe: { ...wireframe, dealsThings: false, things: next },
			}),
			newOne: (id) =>
				WireThingSchema.parse({
					id,
					size: 0.35,
					lineCount: 2,
					colorNumber: 2 + (things.length % 3),
				}),
			isLike: () => true,
		}),
	};
};

const noThings = (settings: TPatternSettings) =>
	thingsAsShown(settings).length === 0 ? "There's nothing in it: add a Shape first." : null;

/** Only what has faces hides, bursts or is lit. */
export const whyNoFaces = (settings: TPatternSettings) =>
	noThings(settings) ??
	(thingsAsShown(settings).every(({ shape }) => shape === "hypercube")
		? "A Hypercube is a bare frame, with no faces."
		: null);

const noEchoes = (settings: TPatternSettings) =>
	noThings(settings) ?? (settings.wireframe.echoCount === 0 ? "Add Echoes first." : null);

const isAlways = (settings: TPatternSettings, shapes: ReadonlySet<TWireShape>) =>
	thingsAsShown(settings).every(({ shape }) => shapes.has(shape));

/** Whether Flow has something to move. */
export const whyWireframeIsStill = (settings: TPatternSettings) =>
	noThings(settings) ??
	(thingsAsShown(settings).every(({ spin }) => spin === 0)
		? "Nothing spins: turn up Spin on a Shape first."
		: null);

const ENDLESS: ReadonlySet<TWireShape> = new Set([...GOES_ON, "sun"]);

export const WIREFRAME_GROUPS: IOwnGroup[] = [
	{
		id: "wireframe-lines",
		title: "Lines",
		keywords: "mesh wire thickness detail hidden see-through outline contour points vertices dots",
		settings: [
			percent("wireframe.lineWidth", "Line width", "How thick the lines are.", {
				min: 5,
				max: 1200,
				step: 5,
				thrown: [80, 160],
				whyOff: noThings,
			}),
			percent(
				"wireframe.outlineWidth",
				"Outline",
				"How heavy each shape's outline is, next to the lines on it.",
				{ max: 800, step: 5, whyOff: whyNoFaces },
			),
			percent(
				"wireframe.behind",
				"Lines behind",
				"How strong the lines behind something are: 0% hides them, 100% makes it all of glass.",
				{ whyOff: whyNoFaces },
			),
			{
				type: "number",
				path: "wireframe.pointSize",
				name: "Points",
				hint: "How large the points where lines meet are, next to the lines' width.",
				min: 0,
				max: 20,
				step: 0.5,
				whyOff: noThings,
			},
			percent("wireframe.loss", "Missing lines", "The share of the lines that's gone.", {
				moods: { wild: 1 },
				whyOff: noThings,
			}),
			{
				type: "choice",
				path: "wireframe.coloredBy",
				name: "Colored by",
				hint: "Whether each shape has a color, or the colors run away from you or down the picture.",
				options: optionsOf(COLORED_BY_NAMES),
				thrown: [],
				whyOff: (settings) =>
					noThings(settings) ??
					(settings.colors.length < 3 ? "It needs two colors besides the background." : null),
			},
		],
	},
	{
		id: "wireframe-view",
		title: "View and depth",
		keywords:
			"camera angle perspective tilt turn rotate distance fade light shading engraving stars",
		settings: [
			percent("wireframe.zoom", "Zoom", "How large everything is: 100% is as the style has it.", {
				min: 10,
				max: 600,
				step: 5,
				whyOff: noThings,
			}),
			percent(
				"wireframe.perspective",
				"Perspective",
				"How much larger what's near is than what's far away.",
				{ whyOff: noThings },
			),
			degrees("wireframe.tilt", "Tilt", "Leans everything towards you.", { whyOff: noThings }),
			degrees("wireframe.turn", "Turn", "Turns everything about its own axis.", {
				whyOff: noThings,
			}),
			percent("wireframe.fade", "Fade with depth", "How faint what's far away is.", {
				thrown: [30, 80],
				whyOff: noThings,
			}),
			percent("wireframe.thinning", "Thin with depth", "How thin lines get as they go away.", {
				thrown: [10, 60],
				whyOff: noThings,
			}),
			percent(
				"wireframe.shade",
				"Shading",
				"Makes lines heavy in the shadow and light in the light, as an engraver does.",
				{ whyOff: whyNoFaces },
			),
			{
				type: "number",
				path: "wireframe.lightAngle",
				name: "Light angle",
				hint: "Where the light comes from.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				whyOff: (settings) =>
					whyNoFaces(settings) ??
					(settings.wireframe.shade === 0 ? "Turn up Shading first." : null),
				ownerPath: "wireframe.shade",
				label: "Angle",
			},
			{
				type: "number",
				path: "wireframe.starCount",
				name: "Stars",
				hint: "How many specks there are behind it all.",
				min: 0,
				max: 600,
				step: 5,
			},
		],
	},
	{
		id: "wireframe-bend",
		title: "Bend and break",
		keywords: "deform distort melt soft round sphere explode burst apart echo ghost trail copies",
		settings: [
			percent("wireframe.melt", "Melt", "How far everything is bent out of shape.", {
				moods: { wild: 1 },
				whyOff: noThings,
			}),
			percent("wireframe.roundness", "Roundness", "Pushes every corner out onto a ball.", {
				whyOff: (settings) =>
					noThings(settings) ??
					(isAlways(settings, ENDLESS) ? "Land, tunnels and suns can't be made round." : null),
			}),
			percent("wireframe.burst", "Burst", "Pulls the faces apart, each out from the rest.", {
				max: 200,
				whyOff: whyNoFaces,
			}),
			{
				type: "number",
				path: "wireframe.echoCount",
				name: "Echoes",
				hint: "How many fainter copies of it there are behind it.",
				min: 0,
				max: 12,
				step: 1,
				whyOff: noThings,
			},
			percent("wireframe.echoStrength", "Echo strength", "How strong the first of them is.", {
				whyOff: noEchoes,
				ownerPath: "wireframe.echoCount",
				label: "Strength",
			}),
			{
				type: "number",
				path: "wireframe.echoTurn",
				name: "Echo turn",
				hint: "How much further each is turned than the one before.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				whyOff: noEchoes,
				ownerPath: "wireframe.echoCount",
				label: "Turn",
			},
			percent("wireframe.echoShift", "Echo shift", "How far each is moved from the one before.", {
				whyOff: noEchoes,
				ownerPath: "wireframe.echoCount",
				label: "Shift",
			}),
			{
				type: "number",
				path: "wireframe.echoAngle",
				name: "Echo angle",
				hint: "Which way they're moved.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				whyOff: (settings) =>
					noEchoes(settings) ??
					(settings.wireframe.echoShift === 0 ? "Turn up Echo shift first." : null),
				ownerPath: "wireframe.echoCount",
				label: "Angle",
			},
		],
	},
	{
		id: "wireframe-print",
		title: "Print",
		keywords: "retro old worn faded hand drawn pen wobble rough misprint washed out ink",
		settings: [
			percent(
				"wireframe.wear",
				"Wear",
				"How worn the lines are: thinner here, all but gone there.",
				{
					thrown: [0, 25],
					whyOff: noThings,
				},
			),
			percent("wireframe.shake", "Shake", "How far lines are from straight, as if drawn by hand.", {
				moods: { wild: 1 },
				whyOff: noThings,
			}),
			percent("wireframe.misprint", "Misprint", "How far out of place each color is printed.", {
				whyOff: noThings,
			}),
			percent("wireframe.washed", "Washed out", "How pale all of it has gone.", {
				thrown: [0, 30],
			}),
		],
	},
];
