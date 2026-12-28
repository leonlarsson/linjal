import { CHARACTER_SET_NAMES } from "#/doc/finishes/asciiCharacters";
import { MOST_ASCII_SCENES } from "#/doc/patterns/ascii/asciiSchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { thousandths } from "#/lib/math";

import { freeIdIn, type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import {
	ASCII_SCENE_NAMES,
	asciiScenesIn,
	newAsciiScene,
	type TAsciiScene,
	whyNoAccent,
} from "./ascii";

/** The settings of each scene of ASCII (`ascii.scenes`). */
export const ASCII_SCENE_SETTINGS: TOwnSetting<TAsciiScene>[] = [
	{
		type: "choice",
		path: "scene",
		name: "Scene",
		hint: "What it's of.",
		options: ASCII_SCENE_NAMES,
		thrown: ["planet"],
	},
	percent("size", "Size", "How large it is: 100% fills the picture's shorter side.", {
		min: 5,
		max: 800,
	}),
	percent("strength", "Strength", "How bright it is, next to the others.", { max: 300 }),
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "How far it's turned.",
		min: -360,
		max: 360,
		step: 1,
		suffix: "°",
	},
	{
		type: "number",
		path: "pace",
		name: "Flow speed",
		hint: "How many times it goes round while Flow goes once, below 0 the other way.",
		min: -8,
		max: 8,
		step: 1,
		suffix: "",
		isUnderAll: true,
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

/** The scenes. The one the style has is taken over once it's changed or another is added. */
export const placedAsciiScenesOf = (settings: TPatternSettings): IPlacedList => {
	const { ascii } = settings;
	const scenes = asciiScenesIn(settings);
	const withThem = (next: TAsciiScene[]) => ({
		ascii: { ...ascii, dealsScenes: false, scenes: next },
	});
	// The pattern's center moves the whole picture, so they're seen elsewhere than they're kept.
	const [across, down] = settings.center.map((share) => share - 0.5);
	const keptAt = (x: number, y: number) => ({
		x: thousandths(x - across),
		y: thousandths(y - down),
	});

	return {
		id: "asciiScenes",
		name: "Scene",
		names: "Scenes",
		items: scenes.map(({ id, x, y }) => ({ id, x: x + across, y: y + down })),
		most: MOST_ASCII_SCENES,
		withAdded: (at, _what, pickedId) => {
			const id = freeIdIn(scenes, "s");
			const like = scenes.find((one) => one.id === pickedId);
			// A smaller one beside what's there, so that both are seen.
			const added = like ? { ...like, id } : { ...newAsciiScene(id), size: 0.5, x: 0.78, y: 0.28 };
			const placed = at ? { ...added, ...keptAt(at.x, at.y) } : added;

			return { patch: withThem([...scenes, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(scenes.map((one) => (one.id === id ? { ...one, ...keptAt(x, y) } : one))),
		without: (id) => withThem(scenes.filter((one) => one.id !== id)),
	};
};

export const ASCII_GROUPS: IOwnGroup[] = [
	{
		id: "ascii-type",
		title: "Characters",
		keywords: "letters text type font bold symbols glyphs numbers binary blocks dots",
		settings: [
			{
				type: "choice",
				path: "ascii.characters",
				name: "Characters",
				hint: "What it's typed with, from a character with little ink to one with much.",
				options: CHARACTER_SET_NAMES,
				thrown: ["classic"],
			},
			{
				type: "choice",
				path: "ascii.pickedBy",
				name: "Picked by",
				hint: "What says which character a place gets.",
				options: [
					{ value: "brightness", label: "Brightness", hint: "The brighter it is, the more ink." },
					{ value: "chance", label: "Chance", hint: "Any of them; the color alone draws." },
				],
				thrown: ["brightness", "brightness", "brightness", "brightness", "chance"],
			},
			{
				type: "switch",
				path: "ascii.isBold",
				name: "Bold",
				hint: "Heavier characters.",
				thrown: 0.7,
				whyOff: ({ ascii }) =>
					["dots", "blocks"].includes(ascii.characters) ? "These are drawn at one weight." : null,
			},
			percent("ascii.characterScale", "Scale", "How large a character is in its place.", {
				min: 30,
				max: 300,
				thrown: [95, 110],
			}),
			percent("ascii.letterSpacing", "Letter spacing", "How far apart they are across.", {
				min: 50,
				max: 300,
				thrown: [95, 115],
			}),
			percent("ascii.lineSpacing", "Line spacing", "How far apart lines are.", {
				min: 40,
				max: 300,
				thrown: [92, 110],
			}),
			percent("ascii.swell", "Swell", "How much larger bright characters are than dim ones.", {
				max: 200,
				thrown: [0, 0],
			}),
			percent(
				"ascii.unrest",
				"Unrest",
				"How often a place takes a character a little lighter or heavier than its own. Those change as Flow plays.",
				{ thrown: [10, 45] },
			),
		],
	},
	{
		id: "ascii-light",
		title: "Light and color",
		keywords: "brightness contrast glow backlight fade shadow gradient neon screen",
		settings: [
			percent("ascii.contrast", "Contrast", "How far light and dark lie from each other.", {
				min: 20,
				max: 400,
				thrown: [90, 130],
			}),
			percent("ascii.brightness", "Brightness", "How much of the picture is light.", {
				min: -100,
				thrown: [-4, 8],
			}),
			{
				type: "choice",
				path: "ascii.typed",
				name: "Typed",
				hint: "Whether the light or the shadows of what's drawn are typed.",
				options: [
					{ value: "auto", label: "Auto", hint: "Light on a dark ground, shadows on paper." },
					{ value: "light", label: "Light" },
					{ value: "shadow", label: "Shadow" },
				],
				thrown: ["auto"],
			},
			{
				type: "choice",
				path: "ascii.colorBy",
				name: "Colors go by",
				hint: "What the colors after the first go by.",
				options: [
					{ value: "brightness", label: "Brightness" },
					{ value: "down", label: "Down" },
					{ value: "across", label: "Across" },
					{ value: "round", label: "Round" },
					{ value: "chance", label: "Chance" },
				],
				thrown: ["brightness"],
			},
			percent("ascii.fade", "Fade", "How far dim characters sink into the ground.", {
				thrown: [25, 60],
				whyOff: ({ ascii }) =>
					ascii.colorBy === "brightness" ? null : "Only where the colors go by brightness.",
			}),
			{
				type: "switch",
				path: "ascii.hasAccent",
				name: "Last color apart",
				hint: "The last color is a ring's, a moon's or an iris's alone.",
				thrown: 1,
				whyOff: (settings) => whyNoAccent(settings),
			},
			percent(
				"ascii.backlight",
				"Backlight",
				"How much of its color each character has behind it.",
				{
					thrown: [5, 40],
				},
			),
			percent("ascii.glowStrength", "Glow", "How much the bright characters glow.", {
				max: 200,
				thrown: [15, 80],
			}),
			{
				type: "number",
				path: "ascii.glowReach",
				name: "Glow reach",
				hint: "How far it reaches.",
				min: 0,
				max: 200,
				step: 1,
				suffix: "px",
				isInPx: true,
				ownerPath: "ascii.glowStrength",
				thrown: [10, 26],
				whyOff: ({ ascii }) => (ascii.glowStrength === 0 ? "Turn Glow up first." : null),
			},
		],
	},
	{
		id: "ascii-disturb",
		title: "Disturbance",
		keywords:
			"glitch wave twist mirror kaleidoscope bulge screen pixels noise static edges outline",
		settings: [
			percent(
				"ascii.edgeStrength",
				"Edges",
				"Lines along what's drawn, in characters that lean as it does.",
				{ thrown: [0, 0] },
			),
			percent("ascii.dust", "Dust", "How many faint characters there are where there's nothing.", {
				thrown: [0, 8],
			}),
			percent("ascii.loss", "Loss", "How many characters are left out.", { thrown: [0, 0] }),
			{
				type: "number",
				path: "ascii.chunk",
				name: "Chunks",
				hint: "How many characters wide the pieces are that the picture is seen in.",
				min: 1,
				max: 24,
				step: 1,
				suffix: "",
				thrown: [1, 1],
			},
			percent("ascii.glitch", "Glitch", "How far some lines have slid aside.", { thrown: [0, 0] }),
			percent("ascii.wave", "Wave", "How far lines sway aside, as if under water.", {
				thrown: [0, 0],
			}),
			percent("ascii.twist", "Twist", "How far the picture is wound round its middle.", {
				min: -200,
				max: 200,
				thrown: [0, 0],
			}),
			{
				type: "number",
				path: "ascii.mirrorCount",
				name: "Mirrors",
				hint: "How many times it's seen round its middle, as in a kaleidoscope. 0 and 1 are none.",
				min: 0,
				max: 12,
				step: 1,
				suffix: "",
				thrown: [0, 0],
			},
			percent("ascii.bulge", "Bulge", "How far the page bows out as an old screen does, or in.", {
				min: -100,
				thrown: [0, 0],
			}),
			{
				type: "number",
				path: "ascii.beatCount",
				name: "Beats",
				hint: "How many pictures a turn of Flow is made of. 0 is as smooth as can be.",
				min: 0,
				max: 240,
				step: 1,
				suffix: "",
				thrown: [48, 48],
				whyOff: ({ flowShift }) => (flowShift === 0 ? "Shows while Flow plays." : null),
			},
		],
	},
];
