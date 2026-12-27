import type { z } from "zod";

import { lightnessOf, mixColors } from "#/lib/color";
import { clamp, degToRad, lerp, mod, seededRandom, TAU } from "#/lib/math";

import { CHARACTER_WIDTH } from "./characters";
import { makeGroup, newShapeOf } from "./makers";
import { sceneOf } from "./patternAsciiScenes";
import {
	backdropOf,
	type IPatternMade,
	markColorsOf,
	middleOf,
	NO_STROKE,
	type TPatternOptions,
	throwOfId,
} from "./patternParts";
import {
	ASCII_SCENES,
	AsciiSceneSchema,
	type AsciiSchema,
	type TPoint,
	type TShape,
} from "./schema";

/**
 * ASCII: a picture typed in characters. A scene says how bright each place of a grid is, and the
 * place gets a character with as much ink as that. All alike characters of one color are one shape,
 * so a page of ten thousand of them is a few dozen shapes.
 */

export type TAsciiScene = z.output<typeof AsciiSceneSchema>;

/** Never more than this many places: smaller characters come out larger instead. */
const MOST_PLACES = 26000;

/** Each set from least ink to most. Blank isn't in them: a place that's dark enough is left empty. */
const SETS: Record<TPatternOptions["ascii"]["characters"], string[]> = {
	classic: [".", ":", "-", "=", "+", "*", "o", "x", "#", "%", "@"],
	code: [".", ";", "/", "<", "{", "$", "&", "#", "@"],
	dots: ["·", "•", "●", "⬤"],
	blocks: ["░", "▒", "▓", "█"],
	binary: ["1", "0"],
	numbers: ["1", "7", "4", "2", "3", "5", "6", "9", "0", "8"],
	letters: ["i", "l", "r", "c", "v", "n", "a", "k", "S", "G", "R", "N", "W"],
	slashes: ["·", "-", "/", "╱", "x", "X", "▒"],
	brackets: ["'", "(", ")", "[", "]", "{", "}", "8"],
	arrows: ["·", "-", "→", "↓", "←", "↑"],
	cards: ["·", "♦", "♣", "♥", "♠"],
	stars: ["·", "+", "*", "✦", "★"],
};

/** How wide and tall a character's cell is, for a character 1 tall. Blocks have to touch. */
const cellOf = (own: TPatternOptions["ascii"]) => [
	CHARACTER_WIDTH * own.letterSpacing,
	own.lineSpacing * (own.characters === "blocks" ? 1 : 0.95),
];

/** The smallest a character gets in its box: under it, there'd be more places than it can hold. */
export const finestCharacter = ({ box, ascii: own }: Pick<TPatternOptions, "box" | "ascii">) => {
	const [wide, tall] = cellOf(own);
	return Math.sqrt(((box.maxX - box.minX) * (box.maxY - box.minY)) / (MOST_PLACES * wide * tall));
};

/** The four ways an edge can lie, as characters. */
const LEANS = ["|", "/", "-", "\\"];

const SECOND_THINGS = ["planet", "sea", "links", "cube", "tunnel", "galaxy", "mountains", "eye"];

const LIT_THINGS = ["planet", "donut", "links", "cube", "gem", "head", "heart", "eye", "mountains"];

/** The scenes by name, as the style and a scene's own setting offer them. */
export const ASCII_SCENE_NAMES: { value: TAsciiScene["scene"]; label: string }[] = [
	{ value: "planet", label: "Planet" },
	{ value: "fire", label: "Fire" },
	{ value: "rain", label: "Rain" },
	{ value: "sea", label: "Sea" },
	{ value: "donut", label: "Donut" },
	{ value: "links", label: "Links" },
	{ value: "cube", label: "Cube" },
	{ value: "gem", label: "Gem" },
	{ value: "head", label: "Bust" },
	{ value: "eye", label: "Eye" },
	{ value: "heart", label: "Heart" },
	{ value: "galaxy", label: "Galaxy" },
	{ value: "mountains", label: "Mountains" },
	{ value: "tunnel", label: "Tunnel" },
	{ value: "lava", label: "Lava lamp" },
	{ value: "clouds", label: "Clouds" },
	{ value: "ripples", label: "Ripples" },
];

/** Why keeping the last color apart changes nothing just now, in a few words. */
export const whyNoAccent = (
	settings: Pick<TPatternOptions, "variant" | "seed" | "ascii" | "colors">,
) =>
	markColorsOf(settings.colors).length < 3
		? "It takes four colors or more."
		: asciiScenesIn(settings).some(({ scene }) => SECOND_THINGS.includes(scene)) ||
				isLastApart(settings.colors)
			? null
			: "Nothing in this scene takes it.";

/** Whether a last color stands out less than the one before it: then it's for second things alone. */
const isLastApart = (colors: string[]) => {
	const marks = markColorsOf(colors);
	const standsOut = (color: string) => Math.abs(lightnessOf(color) - lightnessOf(colors[0]));
	return (
		marks.length > 2 && standsOut(marks[marks.length - 1]) < standsOut(marks[marks.length - 2])
	);
};

/** How many steps the colors go through from the first to the last. */
const COLOR_STEPS = 9;

const rounded = (value: number) => Math.round(value * 1000) / 1000 + 0;

export const newAsciiScene = (id: string): TAsciiScene => AsciiSceneSchema.parse({ id });

/** The scenes there are: those someone placed, or the one of the pattern's style, as the seed has it. */
export const asciiScenesIn = ({
	variant,
	seed,
	ascii,
}: Pick<TPatternOptions, "variant" | "seed" | "ascii">): TAsciiScene[] => {
	if (!ascii.dealsScenes) {
		return ascii.scenes;
	}
	const scene = ASCII_SCENES.find((one) => one === variant) ?? "planet";
	const random = seededRandom(seed * 389 + 21);
	const [size, across] = [random(), random()];
	const isThing = ["planet", "donut", "links", "cube", "gem", "heart", "eye", "galaxy"].includes(
		scene,
	);
	return [
		AsciiSceneSchema.parse({
			id: "s1",
			scene,
			size: isThing ? rounded(0.92 + size * 0.22) : 1,
			x: isThing ? rounded(0.5 + (across - 0.5) * 0.04) : 0.5,
		}),
	];
};

export const ascii = (options: TPatternOptions): IPatternMade => {
	const { box, colors, ascii: own, seed, angle, center } = options;
	const group = makeGroup("ASCII");
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const shorter = Math.min(width, height);
	const isPictures = own.characters === "blocks";

	// Whole characters across and down, sharing the box out between them.
	const [wide, tall] = cellOf(own);
	const wanted = Math.max(options.size, finestCharacter(options), 2);
	const columns = Math.max(Math.round(width / (wanted * wide)), 1);
	const rows = Math.max(Math.round(height / (wanted * tall)), 1);
	const [cellWide, cellTall] = [width / columns, height / rows];
	// Blocks touch each other, so they fill the larger way and lap a hair; letters keep to the smaller.
	const fitted = isPictures
		? Math.max(cellWide / wide, cellTall / tall) * 1.02
		: Math.min(cellWide / wide, cellTall / tall);
	const size = fitted * own.characterScale;

	/** On paper, what stands in light is typed by its shadows; what gives light itself never is. */
	const boldest = markColorsOf(colors).reduce((best, color) =>
		Math.abs(lightnessOf(color) - lightnessOf(colors[0])) >
		Math.abs(lightnessOf(best) - lightnessOf(colors[0]))
			? color
			: best,
	);
	const isPaper = lightnessOf(colors[0]) > lightnessOf(boldest);
	const isShaded = (scene: string) =>
		own.typed === "shadow" || (own.typed === "auto" && isPaper && LIT_THINGS.includes(scene));

	const beats = own.beatCount;
	const flow = beats > 0 ? Math.floor(options.flowShift * beats + 1e-6) / beats : options.flowShift;
	const scenes = asciiScenesIn(options).map((one) => {
		const isDealt = own.dealsScenes;
		const turn = degToRad(angle + one.angle);
		const [cos, sin, half] = [Math.cos(turn), Math.sin(turn), (shorter / 2) * one.size];
		return {
			one,
			see: sceneOf(
				one.scene,
				isDealt ? seed : Math.floor(throwOfId(one.id) * 9973) + seed,
				flow * one.pace,
			),
			x: box.minX + (one.x + center[0] - 0.5) * width,
			y: box.minY + (one.y + center[1] - 0.5) * height,
			half,
			cos,
			sin,
			grid: {
				wide: cellWide / half,
				tall: cellTall / half,
				reach: (Math.abs(cos) * height + Math.abs(sin) * width) / 2 / half,
			},
		};
	});

	const isMirrored = own.mirrorCount > 1;
	const throws = seededRandom(seed * 1201 + 3);
	const pushes: number[] = [];
	while (pushes.length < rows) {
		const [long, off] = [1 + Math.floor(throws() ** 2 * 7), throws() < 0.5 ? throws() - 0.5 : 0];
		for (let i = 0; i < long; i++) {
			pushes.push(off);
		}
	}

	/** How bright it is at a place of the page, and whether that's a scene's second thing. */
	const lookAt = (column: number, row: number): [tone: number, isSecond: boolean] => {
		const wave = Math.sin((row / rows) * TAU * 1.5 + flow * TAU) * own.wave * 0.18;
		const push = pushes[row] * own.glitch * 0.7 + wave;
		const [atColumn, atRow] = [
			(Math.floor(column / own.chunk) + 0.5) * own.chunk,
			(Math.floor(row / Math.max(own.chunk * 0.55, 1)) + 0.5) * Math.max(own.chunk * 0.55, 1),
		];
		let px = box.minX + atColumn * cellWide + push * shorter;
		let py = box.minY + atRow * cellTall;
		const [cx, cy] = [box.minX + center[0] * width, box.minY + center[1] * height];
		if (own.twist !== 0 || isMirrored) {
			let way = Math.atan2(py - cy, px - cx);
			const far = Math.hypot(px - cx, py - cy);
			way += own.twist * Math.PI * Math.exp(-far / (shorter * 0.35));
			if (isMirrored) {
				const part = TAU / own.mirrorCount;
				way = Math.abs(mod(way + Math.PI / 2 + part / 2, part) - part / 2) - Math.PI / 2;
			}
			[px, py] = [cx + Math.cos(way) * far, cy + Math.sin(way) * far];
		}
		let best = 0;
		let isSecond = false;
		for (const { one, see, x, y, half, cos, sin, grid } of scenes) {
			const [dx, dy] = [(px - x) / half, (py - y) / half];
			const seen = see(dx * cos + dy * sin, dy * cos - dx * sin, grid);
			const tone = isShaded(one.scene) && seen.tone > 0 ? 1.04 - seen.tone * 0.98 : seen.tone;
			// A thing hides what's behind it; light, rain and the like are seen through.
			const isSolid = LIT_THINGS.includes(one.scene) && seen.tone > 0;
			if (isSolid || tone * one.strength > best) {
				[best, isSecond] = [tone * one.strength, seen.isSecond];
			}
		}
		return [best, isSecond];
	};

	const tones = new Float32Array(columns * rows);
	const seconds = new Uint8Array(columns * rows);
	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			const [tone, isSecond] = lookAt(column, row);
			const i = row * columns + column;
			const strong = tone <= 0 ? 0 : (tone - 0.5) * own.contrast + 0.5 + own.brightness;
			tones[i] = clamp(strong, 0, 1);
			seconds[i] = isSecond ? 1 : 0;
		}
	}

	const marks = markColorsOf(colors);
	const hasSecond =
		own.hasAccent &&
		marks.length > 2 &&
		scenes.some(({ one }) => SECOND_THINGS.includes(one.scene));
	const isApart = own.hasAccent && isLastApart(colors);
	const ramp = isApart ? marks.slice(0, -1) : marks;
	const rampAt = (share: number) => {
		const along = share * (ramp.length - 1);
		const at = Math.min(Math.floor(along), Math.max(ramp.length - 2, 0));
		return ramp.length === 1 ? ramp[0] : mixColors(ramp[at], ramp[at + 1], along - at);
	};
	/** A step's color, sunk into the ground by as much as it's dim. */
	const colorAt = (step: number, isSecond: boolean) => {
		const share = step / (COLOR_STEPS - 1);
		const color = isSecond ? marks[marks.length - 1] : rampAt(share);
		// Where the colors go by something else, brightness is told by the characters alone.
		const sunk = own.colorBy === "brightness" || isSecond ? own.fade * (1 - share) ** 1.4 : 0;
		return mixColors(color, colors[0], sunk * 0.85);
	};

	const set = SETS[own.characters] ?? SETS.classic;
	const all = own.edgeStrength > 0 ? [...set, ...LEANS] : set;
	const swells = own.swell > 0 ? 4 : 1;
	const looks = Array.from(
		{ length: all.length * COLOR_STEPS * swells * (hasSecond ? 2 : 1) },
		() => [] as TPoint[],
	);
	const cells = Array.from({ length: COLOR_STEPS * 2 }, () => [] as TPoint[]);
	const lookOf = (inColor: number, glyph: number, swell: number) =>
		(inColor * all.length + glyph) * swells + swell;
	/** How far a place's own character can be from the one its tone asks for. */
	const strays = own.unrest * 1.2;
	/**
	 * The looks that can ever come up. Each is a shape whether or not it has a character in it just
	 * now, so a picture that moves is the same shapes all the way through.
	 */
	const everUsed = new Set<number>();
	for (let i = 4; i <= 100; i++) {
		const tone = i / 100;
		const swell = Math.min(Math.floor(tone * swells), swells - 1);
		const least = own.pickedBy === "chance" ? 0 : Math.floor(tone * set.length - strays);
		const most = own.pickedBy === "chance" ? set.length : Math.floor(tone * set.length + strays);
		for (let glyph = 0; glyph < all.length; glyph++) {
			const isLean = glyph >= set.length;
			if (
				isLean ? tone < 0.6 : glyph < Math.max(Math.min(least, set.length - 1), 0) || glyph > most
			) {
				continue;
			}
			for (let step = 0; step < COLOR_STEPS; step++) {
				const isOwnStep = step === Math.round(tone * (COLOR_STEPS - 1));
				if (own.colorBy !== "brightness" || isOwnStep) {
					everUsed.add(lookOf(step, glyph, swell));
				}
				if (hasSecond && isOwnStep) {
					everUsed.add(lookOf(COLOR_STEPS + step, glyph, swell));
				}
			}
		}
	}
	const beat = beats > 0 ? Math.round(flow * beats) : 0;
	const middle = middleOf(box);
	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			const i = row * columns + column;
			// Each place throws for itself, so a setting turned changes no other's throw.
			let h = Math.imul(column * 7919 + row * 104729 + seed * 31 + 1, 2654435761) >>> 0;
			const next = () => {
				h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
				h = (h ^ (h >>> 13)) >>> 0;
				return h / 4294967296;
			};
			const [lost, dusty, dust, picked, colored, often] = [
				next(),
				next(),
				next(),
				next(),
				next(),
				next(),
			];
			// Characters change at a pace of their own: every few beats, each at another one.
			const every = 2 + Math.floor(often * 5);
			const turnsOver =
				beats > 0 ? Math.floor(mod(beat + Math.floor(picked * every), beats) / every) : 0;
			const restless = beat === 0 ? picked : mod(picked + turnsOver * 0.618034, 1);
			let tone = tones[i];
			const isDust = tone < 0.035 && dusty < own.dust;
			if (isDust) {
				tone = 0.05 + dust ** 3 * 0.4;
			}
			if (tone < 0.035 || lost < own.loss) {
				continue;
			}
			const count = set.length;
			const strayed = (restless - 0.5) * own.unrest * 2.4;
			let glyph =
				own.pickedBy === "chance"
					? Math.floor(restless * count)
					: clamp(Math.floor(tone * count + strayed), 0, count - 1);
			if (
				own.edgeStrength > 0 &&
				!isDust &&
				column > 0 &&
				row > 0 &&
				column < columns - 1 &&
				row < rows - 1
			) {
				const gx = tones[i + 1] - tones[i - 1];
				const gy = (tones[i + columns] - tones[i - columns]) * (cellWide / cellTall);
				if (Math.hypot(gx, gy) > lerp(0.75, 0.14, own.edgeStrength)) {
					// Along the edge, which is across the way it gets brighter.
					glyph = count + (Math.round((Math.atan2(gy, gx) / Math.PI) * 4 + 8) % 4);
					tone = Math.max(tone, 0.6);
				}
			}
			const isSecond = hasSecond && seconds[i] === 1 && !isDust;
			const share =
				own.colorBy === "brightness" || isSecond
					? tone
					: own.colorBy === "down"
						? row / Math.max(rows - 1, 1)
						: own.colorBy === "across"
							? column / Math.max(columns - 1, 1)
							: own.colorBy === "round"
								? 1 -
									Math.abs(
										Math.atan2(
											row + 0.5 - rows * center[1],
											(column + 0.5 - columns * center[0]) * 0.55,
										) / Math.PI,
									)
								: colored;
			const step = clamp(Math.round(share * (COLOR_STEPS - 1)), 0, COLOR_STEPS - 1);
			const swell = Math.min(Math.floor(tone * swells), swells - 1);
			let x = box.minX + (column + 0.5) * cellWide;
			let y = box.minY + (row + 0.5) * cellTall;
			if (own.bulge !== 0) {
				const [u, v] = [(x - middle[0]) / (width / 2), (y - middle[1]) / (height / 2)];
				const by = 1 - own.bulge * 0.16 * (u * u + v * v - (own.bulge > 0 ? 0 : 2));
				[x, y] = [middle[0] + (x - middle[0]) * by, middle[1] + (y - middle[1]) * by];
			}
			const inColor = (isSecond ? COLOR_STEPS : 0) + step;
			const place = { x: rounded(x), y: rounded(y), isDot: false, cornerRadius: null };
			if (own.backlight > 0 && !isDust) {
				cells[inColor].push({ id: `b${i}`, ...place });
			}
			looks[lookOf(inColor, glyph, swell)].push({ id: `c${i}`, ...place });
		}
	}

	const behind = cells.flatMap((points, colored) =>
		own.backlight === 0 || (colored >= COLOR_STEPS && !hasSecond)
			? []
			: [
					newShapeOf({
						name: `Backlight ${colored + 1}`,
						groupId: group.id,
						points,
						edges: [],
						origin: middle,
						fill: null,
						stroke: NO_STROKE,
						dots: {
							enabled: true,
							placement: "everyPoint",
							shape: "square",
							// As wide as its cell and as tall: they lap a hair, so no line shows between them.
							size: rounded(cellWide + 0.3),
							stretch: rounded((cellTall + 0.3) / (cellWide + 0.3)),
							color: mixColors(
								colors[0],
								colorAt(colored % COLOR_STEPS, colored >= COLOR_STEPS),
								own.backlight * 0.8,
							),
						},
					} as unknown as Partial<TShape>),
				],
	);
	const shapes = looks.flatMap((points, look) => {
		if (points.length === 0 && !everUsed.has(look)) {
			return [];
		}
		const swell = look % swells;
		const glyph = Math.floor(look / swells) % all.length;
		const colored = Math.floor(look / (swells * all.length));
		const step = colored % COLOR_STEPS;
		const grown =
			swells > 1 ? lerp(1 - own.swell * 0.35, 1 + own.swell * 0.6, swell / (swells - 1)) : 1;
		return [
			newShapeOf({
				name: `Characters ${all[glyph]}`,
				groupId: group.id,
				points,
				edges: [],
				origin: middle,
				fill: null,
				stroke: NO_STROKE,
				dots: {
					enabled: true,
					placement: "everyPoint",
					shape: "character",
					character: all[glyph],
					...(own.isBold && { isBold: true }),
					size: Math.max(rounded(size * grown), 0.5),
					color: colorAt(step, colored >= COLOR_STEPS),
				},
				glow: {
					// Only the brighter half has light to give.
					enabled: own.glowStrength > 0 && own.glowReach > 0 && step >= COLOR_STEPS * 0.6,
					color: null,
					radius: own.glowReach,
					strength: own.glowStrength,
				},
			} as unknown as Partial<TShape>),
		];
	});
	return { shapes: [backdropOf(options, group.id), ...behind, ...shapes], groups: [group] };
};

type TLook = z.output<typeof AsciiSchema>;

/** Sets of characters each scene is good in, over and over the better ones. */
const GOOD_SETS: TLook["characters"][] = [
	"classic",
	"classic",
	"classic",
	"code",
	"code",
	"dots",
	"blocks",
	"binary",
	"numbers",
	"letters",
	"slashes",
	"brackets",
	"arrows",
	"cards",
	"stars",
];

/** The scenes that fill the picture. */
const IS_WHOLE = ["fire", "sea", "clouds", "ripples", "galaxy", "mountains"];

/** A random look: a scene, a set of characters and at most one thing out of the ordinary. */
export const asciiLook = <T extends Omit<TPatternOptions, "box">>(
	thrown: T,
	sets: { name: string; colors: string[] }[],
	random: () => number,
): T => {
	const [scene, typed, isOwn, dealt, odd, much, other, bold] = Array.from({ length: 8 }, random);
	const variant = ASCII_SCENES[Math.floor(scene * ASCII_SCENES.length)];
	const characters = GOOD_SETS[Math.floor(typed * GOOD_SETS.length)];
	const oddities: Partial<TLook>[] = [
		{ glitch: rounded(0.12 + much * 0.4) },
		{ wave: rounded(0.2 + much * 0.6) },
		{ edgeStrength: rounded(0.4 + much * 0.5) },
		{ swell: rounded(0.4 + much * 0.8) },
		{ bulge: rounded(0.4 + much * 0.6) },
		{ chunk: 2 + Math.floor(much * 2.5) },
		{ twist: rounded((much - 0.5) * 2.4) },
		// One thing in the middle has nothing round it to be seen again.
		IS_WHOLE.includes(variant)
			? { mirrorCount: 3 + Math.floor(much * 6) }
			: { swell: rounded(0.4 + much * 0.8) },
		{ loss: rounded(0.15 + much * 0.35) },
		{ colorBy: other < 0.4 ? "down" : other < 0.7 ? "across" : "round" },
	];
	// A fire is a fire's colors, and rain a screen's, most of the time.
	const wanted = { fire: ["Hearth", "Amber screen"], rain: ["Green phosphor", "Blue hour"] }[
		variant as "fire" | "rain"
	];
	const fitting = wanted && other < 0.7 ? sets.filter(({ name }) => wanted.includes(name)) : sets;
	const from = fitting.length > 0 ? fitting : sets;
	return {
		...thrown,
		variant,
		angle: 0,
		colors: isOwn < 0.95 ? from[Math.floor(dealt * from.length)].colors : thrown.colors,
		ascii: {
			...thrown.ascii,
			characters,
			isBold: bold < 0.7,
			// Blocks are only blocks where they touch.
			...(characters === "blocks" && { letterSpacing: 1, lineSpacing: 1, characterScale: 1 }),
			...(odd < 0.4 ? oddities[Math.floor((odd / 0.4) * oddities.length)] : {}),
		},
	};
};
