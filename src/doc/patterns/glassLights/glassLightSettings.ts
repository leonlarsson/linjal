import { MOST_GLASS_PIECES } from "#/doc/patterns/glassLights/glassLightSchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { thousandths } from "#/lib/math";
import type { ISize } from "#/lib/size";
import { FULL_HD } from "#/lib/size";

import { freeIdIn, type IPlacedList, insideMargin, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import { glassLightsIn, newGlassLight, type TGlassLight } from "./glassLayout";
import { GLASS_SHAPE_OPTIONS, glassShapeOf } from "./glassShapes";

/** The settings of each piece of Glass lights (`glassLights.pieces`). */
export const GLASS_LIGHT_SETTINGS: TOwnSetting<TGlassLight>[] = [
	{
		type: "choice",
		path: "shape",
		name: "Shape",
		hint: "What it's shaped as. With Auto, it's as the others are.",
		options: [{ value: "auto", label: "Auto" }, ...GLASS_SHAPE_OPTIONS],
		thrown: [],
	},
	percent("size", "Size", "How large it is across, next to the picture's shorter side.", {
		min: 1,
		max: 800,
	}),
	{
		type: "number",
		path: "turn",
		name: "Turn",
		hint: "How far it's turned, next to the others.",
		min: -360,
		max: 360,
		step: 1,
		suffix: "°",
	},
	percent("strength", "Strength", "How strong its light is, next to the others.", { max: 300 }),
	percent("film", "Film", "How much more than the others it glows right through.", {}),
	{
		type: "number",
		path: "angle",
		name: "Light from",
		hint: "Which way its light comes from, next to the others.",
		min: -360,
		max: 360,
		step: 1,
		suffix: "°",
	},
	percent("colorShift", "Color start", "How far along the colors it begins.", {
		min: -200,
		max: 200,
	}),
	percent("rim", "Rim width", "How far in its light reaches, next to the others.", {
		min: 10,
		max: 400,
		isUnderAll: true,
	}),
	{
		type: "number",
		path: "pace",
		name: "Flow speed",
		hint: "How many times its light goes round while Flow goes once, below 0 the other way.",
		min: -8,
		max: 8,
		step: 1,
		suffix: "",
		isUnderAll: true,
	},
	percent("x", "Across", "How far across the picture it is.", {
		min: -300,
		max: 400,
		isUnderAll: true,
	}),
	percent("y", "Down", "How far down the picture it is.", {
		min: -300,
		max: 400,
		isUnderAll: true,
	}),
];

/** The pieces of Glass lights in a picture of a size, which says where the seed puts them. */
export const glassLightsAt = (settings: TPatternSettings, picture = FULL_HD) => {
	const { width, height } = insideMargin(settings, picture);

	return glassLightsIn({ ...settings, box: { minX: 0, minY: 0, maxX: width, maxY: height } });
};

/** The pieces of glass. Those the seed dealt are taken over, all of them, once one is changed. */
export const placedGlassLightsOf = (settings: TPatternSettings, picture: ISize): IPlacedList => {
	const { glassLights } = settings;
	const pieces = glassLightsAt(settings, picture);
	const withThem = (next: TGlassLight[]) => ({
		glassLights: { ...glassLights, dealsPieces: false, pieces: next },
	});

	return {
		id: "glassLights",
		name: "Piece",
		names: "Pieces",
		items: pieces.map(({ id, x, y }) => ({ id, x, y })),
		most: MOST_GLASS_PIECES,
		withAdded: (at, _what, pickedId) => {
			const id = freeIdIn(pieces, "b");
			const like = pieces.find((one) => one.id === pickedId);
			const added = like ? { ...like, id } : newGlassLight(id);
			const placed = at ? { ...added, x: thousandths(at.x), y: thousandths(at.y) } : added;

			return { patch: withThem([...pieces, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(
				pieces.map((one) =>
					one.id === id ? { ...one, x: thousandths(x), y: thousandths(y) } : one,
				),
			),
		without: (id) => withThem(pieces.filter((one) => one.id !== id)),
	};
};

export const GLASS_LIGHT_GROUPS: IOwnGroup[] = [
	{
		id: "glass-shape",
		title: "Shape",
		keywords: "bubble circle triangle square star flower heart drop blob mixed outline turn",
		settings: [
			{
				type: "choice",
				path: "glassLights.shape",
				name: "Shape",
				hint: "What each piece of glass is shaped as. With Mixed, Shuffle deals them again.",
				options: [...GLASS_SHAPE_OPTIONS, { value: "mixed", label: "Mixed" }],
				thrown: [],
				whyOff: ({ glassLights: { dealsPieces, pieces } }) =>
					!dealsPieces && pieces.every(({ shape }) => shape !== "auto")
						? "Each piece has a shape of its own: change them in the list."
						: null,
			},
			{
				type: "number",
				path: "glassLights.turn",
				name: "Turn",
				hint: "How far every piece is turned. The light stays where it is.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				whyOff: (settings) =>
					settings.glassLights.squash === 0 &&
					settings.glassLights.angularity === 0 &&
					settings.glassLights.wobbleDepth === 0 &&
					glassLightsIn(settings).every(
						(one) =>
							glassShapeOf(one, { ...settings.glassLights, seed: settings.seed }) === "bubble",
					)
						? "A bubble looks the same whichever way it's turned: pick another Shape first."
						: null,
			},
		],
	},
	{
		id: "glass-light",
		title: "Light",
		keywords: "glow bright rim glass soap film iridescent rainbow",
		settings: [
			percent("glassLights.scale", "Size", "How large every piece is, next to its own size.", {
				min: 10,
				max: 400,
				thrown: [85, 120],
			}),
			percent(
				"glassLights.brightness",
				"Brightness",
				"How strong the light is. Past 100% it burns towards white.",
				{ max: 400, thrown: [90, 135] },
			),
			percent("glassLights.rimWidth", "Rim width", "How far in from each rim its light reaches.", {
				min: 4,
				thrown: [25, 75],
			}),
			percent(
				"glassLights.litShare",
				"Lit",
				"How much of the way round a rim is lit: a glint, or all of it.",
				{ min: 5 },
			),
			percent(
				"glassLights.split",
				"Color fringe",
				"How far the colors part at each rim, as light does through glass.",
				{},
			),
			{
				type: "number",
				path: "glassLights.filmBands",
				name: "Color changes",
				hint: "How much the colors change on their way round a rim.",
				min: 0,
				max: 8,
				step: 0.1,
				suffix: "",
				thrown: [0.8, 3],
			},
			percent("glassLights.film", "Film", "How much they glow right through.", {
				thrown: [0, 25],
			}),
			{
				type: "choice",
				path: "glassLights.mixing",
				name: "Colors mix",
				hint: "As light, which adds up to white, or as ink, which adds up to black.",
				options: [
					{ value: "auto", label: "Auto", hint: "Light on a dark ground, ink on a pale one." },
					{ value: "light", label: "Light" },
					{ value: "ink", label: "Ink" },
				],
				thrown: ["auto"],
			},
		],
	},
	{
		id: "glass-inside",
		title: "Inside and around",
		keywords: "echo reflection rings glow halo sparks haze clouds",
		settings: [
			{
				type: "number",
				path: "glassLights.echoCount",
				name: "Rims inside",
				hint: "How many times a rim is seen again inside its glass.",
				min: 0,
				max: 8,
				step: 1,
				suffix: "",
				thrown: [1, 4],
			},
			percent("glassLights.echoStrength", "Strength", "How bright those are.", {
				ownerPath: "glassLights.echoCount",
				thrown: [40, 80],
				whyOff: ({ glassLights }) =>
					glassLights.echoCount === 0 ? "Turn Rims inside up first." : null,
			}),
			percent(
				"glassLights.lopsided",
				"Lopsided",
				"How far to one side the light inside lies, or below 0% to the other.",
				{ min: -100, thrown: [15, 80] },
			),
			percent("glassLights.glow", "Glow", "How much light gets out round each piece.", {
				thrown: [15, 60],
			}),
			percent(
				"glassLights.sparkAmount",
				"Slivers",
				"Slivers of light that got past a rim, bent as it is.",
				{ thrown: [0, 45] },
			),
			percent(
				"glassLights.hazeStrength",
				"Haze",
				"How strong the faint clouds of color behind are.",
				{ thrown: [0, 35] },
			),
		],
	},
	{
		id: "glass-warp",
		title: "Warp",
		keywords: "squash oval corners triangle polygon star wobble swirl trail distort",
		settings: [
			percent("glassLights.squash", "Squash", "How flat they are, or below 0% how tall.", {
				min: -80,
				max: 80,
			}),
			percent(
				"glassLights.angularity",
				"Angular",
				"How much of the round is cut into straight sides.",
				{},
			),
			{
				type: "number",
				path: "glassLights.cornerCount",
				name: "Corners",
				hint: "How many corners they then have.",
				min: 3,
				max: 9,
				step: 1,
				suffix: "",
				ownerPath: "glassLights.angularity",
				whyOff: ({ glassLights }) =>
					glassLights.angularity === 0 ? "Turn Angular up first." : null,
			},
			percent("glassLights.wobbleDepth", "Wobble", "How far their outline swells in and out.", {
				max: 50,
			}),
			{
				type: "number",
				path: "glassLights.wobbleCount",
				name: "Swells",
				hint: "How many times it does on the way round.",
				min: 2,
				max: 16,
				step: 1,
				suffix: "",
				ownerPath: "glassLights.wobbleDepth",
				whyOff: ({ glassLights }) =>
					glassLights.wobbleDepth === 0 ? "Turn Wobble up first." : null,
			},
			{
				type: "number",
				path: "glassLights.swirl",
				name: "Swirl",
				hint: "How far round the light has turned by the middle of a piece.",
				min: -720,
				max: 720,
				step: 5,
				suffix: "°",
			},
			{
				type: "number",
				path: "glassLights.trailCount",
				name: "Trail",
				hint: "How many fainter copies of each trail off behind it.",
				min: 0,
				max: 8,
				step: 1,
				suffix: "",
			},
			percent("glassLights.trailStep", "Trail step", "How far apart those are.", {
				max: 200,
				ownerPath: "glassLights.trailCount",
				whyOff: ({ glassLights }) => (glassLights.trailCount === 0 ? "Turn Trail up first." : null),
			}),
			percent("glassLights.drift", "Float", "How far they float about while Flow plays.", {
				whyOff: ({ flowShift }) => (flowShift === 0 ? "Shows while Flow plays." : null),
			}),
		],
	},
	{
		id: "glass-grain",
		title: "Grain",
		keywords: "noise film texture speckle",
		settings: [
			percent("glassLights.grainStrength", "Grain", "How strong the specks over all of it are.", {
				thrown: [10, 30],
			}),
			{
				type: "number",
				path: "glassLights.grainSize",
				name: "Speck size",
				hint: "How large a speck is.",
				min: 0.5,
				max: 8,
				step: 0.1,
				suffix: "px",
				isInPx: true,
				ownerPath: "glassLights.grainStrength",
				whyOff: ({ glassLights }) =>
					glassLights.grainStrength === 0 ? "Turn Grain up first." : null,
			},
		],
	},
];
