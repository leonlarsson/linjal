import { clamp, lerp } from "#/lib/math";

import { makeGroup } from "./makers";
import { backdropOf, type IPatternMade, type TPatternOptions } from "./patternParts";
import { hourOf, type IHour } from "./patternPixelHours";
import { CLASS_INKS, type IMountain, mountainMap, outlineOf } from "./patternPixelMountains";
import {
	type IScreen,
	LAND,
	makeScreen,
	OWN_LAND_FROM,
	rampsOf,
	SKY,
	screenPlaceOf,
	shapesOfPixels,
	type TRamp,
} from "./patternPixelScreen";
import {
	bumpsOf,
	chanceOf,
	drawBare,
	drawBird,
	drawCabin,
	drawCactus,
	drawFlat,
	drawLeafy,
	drawLighthouse,
	drawPalm,
	drawPine,
	drawPuffy,
	drawRowing,
	drawSail,
	type TInk,
	type TPut,
	waveOf,
} from "./patternPixelSprites";
import {
	isInSky,
	landStyleOf,
	sideOfLight,
	type TLandStyle,
	type TPixelThing,
	thingsIn,
	unitOf,
} from "./patternPixelThings";

/**
 * Pixel land: a landscape as pixel art. It's painted from the back to the front on a screen of
 * whole pixels (`patternPixelScreen.ts`), each pixel a step on a ramp of the pattern's own colors,
 * and only then made shapes. The sky and the land's layers come first, each layer knowing where
 * its ground is at every column, so whatever is put in the picture finds the ground it stands on.
 */

/** A layer of the land: where it begins at each column, and how it's painted. */
interface ILayer {
	top: Int16Array;
	isWater?: boolean;
	paint: () => void;
}

/** A color on a ramp. */
type TTone = [TRamp, number];

interface IScene {
	screen: IScreen;
	columns: number;
	rows: number;
	/** The picture's measure: about its height, less in one that's tall and narrow. */
	unit: number;
	/** The row the land or the water begins at. */
	horizon: number;
	style: TLandStyle;
	hour: IHour;
	options: TPatternOptions;
	seed: number;
	/** The suns and moons, the one the land is lit by first. */
	lights: { x: number; y: number; r: number }[];
	/** The sky as it was before any of them was painted on it. */
	bare: Float32Array;
	hasOwnLand: boolean;
}

/** How far off a row is, from 0 for the farthest land to 1 at the picture's foot. */
const depthOf = ({ horizon, rows, unit }: IScene, y: number) =>
	y <= horizon
		? 0.5 * clamp(1 - (horizon - y) / (unit * 0.24), 0, 1)
		: 0.5 + (0.5 * (y - horizon)) / Math.max(rows - horizon, 1);

/** The sky's tone at a row, before the light's glow. */
const skyToneAt = ({ hour, horizon }: IScene, y: number) =>
	lerp(hour.top, hour.low, clamp(y / Math.max(horizon, 1), 0, 1) ** 1.25);

/** How much of the way from one of the sky's colors to the next is dithered. */
const DITHER_REACH = 0.6;
/** How far the light of the sun or moon spreads through the sky. */
const SKY_GLOW = 0.4;

/** Flat for most of the way from one color to the next, and dithered where the one turns into the other. */
const steppedSky = ({ screen }: IScene, tone: number) => {
	const level = clamp(tone, 0, 1) * screen.steps[SKY];
	const under = Math.floor(level);
	return under + clamp((level - under - 0.5) / DITHER_REACH + 0.5, 0, 1);
};

/** What each ink is at a depth: farther off more like the sky behind. */
const inksAt = (scene: IScene, depth: number): Record<TInk, TTone> => {
	const { hour, screen, options, hasOwnLand } = scene;
	const [skySteps, landSteps] = screen.steps;
	// Whole colors, but for a row so short that it has nothing between light and dark.
	const by = landSteps > 2 ? 1 : 2;
	const settle = (tone: number, steps: number) => Math.round(clamp(tone, 0, 1) * steps * by) / by;
	const air = (1 - depth) ** 1.3 * options.pixelLand.mist * 0.55;
	const day = clamp((hour.bright - 0.42) / 0.58, 0, 1);
	const own = hasOwnLand
		? lerp(lerp(0.74, 0.9, day), lerp(-0.1, 0.3, day), depth ** 0.8)
		: lerp(lerp(hour.far, hour.near, depth), hour.low, air);
	const base = settle(own, landSteps);
	const lit = Math.min(Math.max(settle(own + hour.lit, landSteps), base + 1 / by), landSteps);
	const pale = lerp(0.6, 1, clamp((hour.bright - 0.42) / 0.12, 0, 1));
	const paleLevel = settle(lerp(pale, hour.low, air), skySteps);
	const dimLevel = settle(lerp(pale - 0.3, hour.low, air), skySteps);
	return {
		base: [LAND, base],
		lit: [LAND, lit],
		dark: [LAND, Math.max(base - 1 / by, 0)],
		snow: [SKY, paleLevel],
		snowDim: [SKY, clamp(dimLevel, 0, Math.max(paleLevel - 1 / by, 0))],
		pale: [SKY, paleLevel],
		paleDim: [SKY, clamp(dimLevel, 0, Math.max(paleLevel - 1 / by, 0))],
		lamp: hour.lamps > 0.3 ? [SKY, skySteps] : [LAND, 0],
	};
};

/**
 * Mist over a layer, for how thick it is at a place, or null where the land shows through it: first
 * the land a step paler and then, far off alone, the sky's own light, so no dark land is ever
 * dotted with the sky's lightest.
 */
const mistOver = ({ hour, screen }: IScene, depth: number, inks: Record<TInk, TTone>) => {
	const [skySteps, landSteps] = screen.steps;
	const sky: TTone = [SKY, Math.round(hour.low * skySteps)];
	const pale: TTone = [LAND, Math.min(Math.floor(inks.base[1]) + 1, landSteps)];
	return (x: number, y: number, veil: number): TTone | null => {
		if (veil <= 0) {
			return null;
		}
		const threshold = screen.threshold(x, y);
		if (depth < 0.35 && veil * 2 - 1 > threshold) {
			return sky;
		}
		return veil * (depth < 0.35 ? 2 : 1) > threshold ? pale : null;
	};
};

const lightAt = ({ lights }: IScene, x: number) => (lights[0] && lights[0].x > x ? 1 : -1);

const paintMountain = (scene: IScene, mountain: IMountain, depth: number) => {
	const { screen, columns, rows, options, unit } = scene;
	const { x, peak, foot } = mountain;
	// Lit from the sun's side, and from the left where the sun is right behind it.
	const light = lightAt(scene, x + (foot - peak) * 0.1);
	const { from, wide, first, rows: high, map } = mountainMap(mountain, light);
	const inks = inksAt(scene, depth);
	const mist = mistOver(scene, depth, inks);
	for (let row = 0; row < high; row++) {
		const y = first + row;
		if (y < 0 || y >= rows) {
			continue;
		}
		// Mist lies at its foot, thinning upward in a few even steps.
		const t = clamp((y - (foot - unit * 0.2)) / (unit * 0.2), 0, 1);
		const veil = Math.round(t ** 1.5 * options.pixelLand.mist * (1 - depth) * 12) / 8;
		for (let i = Math.max(-from, 0); i < wide && from + i < columns; i++) {
			const own = map[row * wide + i];
			if (own === 0) {
				continue;
			}
			screen.set(from + i, y, ...(mist(from + i, y, veil) ?? inks[CLASS_INKS[own]]));
		}
	}
};

const TREES = {
	pine: drawPine,
	leafy: drawLeafy,
	palm: drawPalm,
	cactus: drawCactus,
	bare: drawBare,
};
type TTree = keyof typeof TREES;
const LAND_TREES: Record<TLandStyle, TTree> = {
	lake: "pine",
	islands: "palm",
	desert: "cactus",
	forest: "pine",
	city: "leafy",
};

/** How much snow lies on trees and roofs, once it's well down the mountains. */
const lowSnowOf = ({ snowCover }: TPatternOptions["pixelLand"]) =>
	snowCover > 0.45 ? snowCover : 0;

interface IWood {
	tall: number;
	/** How much of the ground it covers, from 0 to 1. */
	share: number;
	/** The columns it's kept to. */
	from?: number;
	to?: number;
}

/** A row of trees along a layer's top, close where the wood is thick. */
const paintWood = (
	scene: IScene,
	top: Int16Array,
	depth: number,
	seed: number,
	{ tall, share, from = 0, to = scene.columns }: IWood,
) => {
	const kind = LAND_TREES[scene.style];
	const inks = inksAt(scene, depth);
	// Far off a tree is a silhouette and no more.
	const isPlain = depth < 0.75 || tall < 9;
	const apart = Math.max(tall * (kind === "pine" ? 0.3 : 0.5), 2);
	const many = Math.ceil((to - from) / apart);
	const snow = lowSnowOf(scene.options.pixelLand);
	for (let i = 0; i <= many; i++) {
		const x = Math.round(from + (i + (chanceOf(seed, i, 1) - 0.5) * 0.8) * apart);
		// A wood has clearings: where it's thin only its thickest parts stand.
		const wood =
			waveOf(seed + 5, x / Math.max(scene.unit * 0.22, 6)) * 0.75 + chanceOf(seed, i, 2) * 0.25;
		if (x < 0 || x >= scene.columns || wood > share * 1.15) {
			continue;
		}
		const own = tall * (0.55 + 0.6 * chanceOf(seed, i, 3)) * (1.1 - 0.35 * wood);
		TREES[kind](
			(dx, dy, ink) =>
				scene.screen.set(
					x + dx,
					top[x] + 1 - dy,
					...inks[isPlain && !ink.startsWith("snow") ? "base" : ink],
				),
			{ tall: own, seed: seed * 31 + i, light: lightAt(scene, x), snow },
		);
	}
};

const paintSky = (scene: IScene) => {
	const { screen, columns, rows, horizon, hour, options, seed, unit } = scene;
	const sun = scene.lights[0];
	const { starAmount } = options.pixelLand;
	const last = Math.min(horizon + 1, rows);
	const steps = Math.max(screen.steps[SKY], 1);
	const far = unit * (0.35 + SKY_GLOW * 0.5);
	for (let y = 0; y < last; y++) {
		const tone = skyToneAt(scene, y);
		const level = steppedSky(scene, tone);
		for (let x = 0; x < columns; x++) {
			// Rings of light round the sun, a step at a time.
			const away = sun ? Math.hypot(x - sun.x, (y - sun.y) * 1.15) : far;
			const lift = away < far ? ((1 - away / far) ** 1.6 * SKY_GLOW * 0.9) / Math.sqrt(steps) : 0;
			const isLifted = lift > 0 && tone < hour.low;
			screen.set(x, y, SKY, isLifted ? steppedSky(scene, Math.min(tone + lift, hour.low)) : level);
		}
	}
	const stars = hour.stars * starAmount;
	if (stars <= 0) {
		return;
	}
	// A star at most to each square of a grid, so none crowd each other.
	const apart = Math.max(Math.round(unit / 22), 3);
	for (let j = 0; j * apart < horizon; j++) {
		for (let i = 0; i * apart < columns; i++) {
			const x = Math.floor((i + 0.12 + chanceOf(seed, i, j + 500) * 0.76) * apart);
			const y = Math.floor((j + 0.12 + chanceOf(seed, i, j + 900) * 0.76) * apart);
			const high = Math.max(1 - y / Math.max(horizon, 1), 0);
			const luck = chanceOf(seed, i, j + 1300);
			if (x >= columns || y >= horizon || luck > stars * 0.75 * high ** 0.7) {
				continue;
			}
			const under = screen.level[y * columns + x];
			const isBright = luck < stars * 0.16 * high;
			const level = Math.round(
				Math.min(under + (isBright ? steps : Math.max(steps / 2, 1)), steps),
			);
			if (level - under < 0.8) {
				continue;
			}
			screen.set(x, y, SKY, level);
			if (luck < stars * 0.035 * high && unit > 70) {
				const arm = Math.min(Math.round(under) + 1, steps);
				screen.set(x + 1, y, SKY, arm);
				screen.set(x - 1, y, SKY, arm);
				screen.set(x, y + 1, SKY, arm);
				screen.set(x, y - 1, SKY, arm);
			}
		}
	}
};

/** A moon's craters: where each is and how wide, as shares of its radius. */
const CRATERS = [
	[-0.3, -0.35, 0.26],
	[0.35, 0.1, 0.2],
	[-0.15, 0.45, 0.17],
	[0.3, -0.5, 0.11],
	[-0.6, 0.12, 0.12],
];

const paintSun = (scene: IScene, thing: TPixelThing) => {
	const { screen, columns, rows, unit, hour, seed } = scene;
	const steps = screen.steps[SKY];
	const r = Math.max((thing.size * unit) / 2, 1.2);
	const [cx, cy] = [Math.round(thing.x * columns), Math.round(thing.y * rows)];
	const isMoon = thing.sort === "moon";
	const auto = isMoon && chanceOf(seed, 77) < 0.55 ? "crescent" : "full";
	const look = thing.look === "auto" ? auto : thing.look;
	const side = thing.isFlipped ? -1 : 1;
	const dim = Math.max(steps - 1, Math.min(Math.round(hour.low * steps), steps));
	for (let dy = -Math.floor(r); dy <= r; dy++) {
		const half = Math.floor(Math.sqrt(r * r - dy * dy));
		// Bars cut from its lower half, thicker the lower they are.
		const bar = Math.max(Math.round(r * 0.2), 2);
		if (look === "striped" && dy > 0 && (dy % bar) / bar < 0.2 + (dy / r) * 0.4) {
			continue;
		}
		for (let dx = -half; dx <= half; dx++) {
			if (look === "crescent" && Math.hypot(dx + side * r * 0.5, dy + r * 0.18) < r * 0.88) {
				continue;
			}
			const isCrater =
				isMoon &&
				look === "full" &&
				r > 4 &&
				CRATERS.some(([u, v, w]) => Math.hypot(dx / r - u * side, dy / r - v) < w);
			screen.set(cx + dx, cy + dy, SKY, isCrater ? dim : steps);
		}
	}
};

/** What a thing's own shape is thrown from: its id, so taking one away changes no other. */
const seedOfThing = ({ seed }: IScene, { id }: TPixelThing) =>
	seed * 19 + [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 99991, 7);

const paintCloud = (scene: IScene, thing: TPixelThing) => {
	const { screen, columns, rows, unit, hour, seed } = scene;
	const steps = screen.steps[SKY];
	const own = seedOfThing(scene, thing);
	const [cx, cy] = [Math.round(thing.x * columns), Math.round(thing.y * rows)];
	// Those of one sky are of one sort.
	const look = thing.look === "auto" ? (chanceOf(seed, 79) < 0.5 ? "flat" : "puffy") : thing.look;
	// Told from the sky it's in: at least a step lighter on top, its underside between the two.
	const sky = skyToneAt(scene, cy) * steps;
	const lit = clamp(Math.max(Math.round(hour.cloud * steps), Math.ceil(sky + 0.6)), 0, steps);
	const belly = clamp(
		Math.max(Math.round(hour.belly * steps), Math.floor(sky)),
		0,
		Math.max(lit - 1, 0),
	);
	const base = lit - belly > 1 ? lit - 1 : lit;
	const draw = look === "flat" ? drawFlat : drawPuffy;
	draw(
		(x, y, ink) =>
			screen.set(
				cx + (thing.isFlipped ? -x : x),
				cy - y,
				SKY,
				ink === "lit" ? lit : ink === "base" ? base : belly,
			),
		{ wide: thing.size * unit, seed: own, light: lightAt(scene, cx) * (thing.isFlipped ? -1 : 1) },
	);
};

const paintBirds = (scene: IScene, thing: TPixelThing) => {
	const { screen, columns, rows, unit } = scene;
	const own = seedOfThing(scene, thing);
	const each = clamp((thing.size * unit) / 7, 3, Math.max(unit * 0.06, 3));
	const side = thing.isFlipped ? -1 : 1;
	for (let i = 0; i < thing.count; i++) {
		// A loose wedge behind the one that leads.
		const arm = i % 2 === 0 ? 1 : -1;
		const back = Math.ceil(i / 2);
		const x = Math.round(
			thing.x * columns - side * back * each * (1.1 + chanceOf(own, i, 61) * 0.5),
		);
		const y = Math.round(thing.y * rows + arm * back * each * (0.55 + chanceOf(own, i, 62) * 0.35));
		drawBird((dx, dy) => screen.set(x + dx, y - dy, LAND, 0), {
			wide: each,
			beat: Math.floor(chanceOf(own, i, 63) * 4),
		});
	}
};

interface IRange {
	high: number;
	depth: number;
	seed: number;
	look: IMountain["look"];
	/** How far it is from one summit to the next. */
	apart: number;
}

/** A range of mountains across the picture, those behind first. */
const rangeLayer = (scene: IScene, { high, depth, seed, look, apart }: IRange): ILayer => {
	const { columns, horizon, options } = scene;
	const { snowCover } = options.pixelLand;
	const many = Math.max(Math.ceil(columns / apart) + 2, 2);
	const mountains = Array.from({ length: many }, (_, i): IMountain => {
		const tall = Math.max(high * (0.45 + chanceOf(seed, i, 1) * 0.6), 2);
		const wide = tall * (look === "round" ? 2.6 : 1.35) * (0.85 + chanceOf(seed, i, 2) * 0.5);
		return {
			x: Math.round((i - 0.5 + (chanceOf(seed, i, 3) - 0.5) * 0.7) * apart),
			peak: Math.round(horizon - tall),
			foot: horizon,
			left: wide,
			right: wide * (0.8 + chanceOf(seed, i, 4) * 0.4),
			seed: seed * 17 + i,
			look,
			roughness: options.stray,
			snow: Math.max(snowCover - 0.5, 0) * 2,
		};
	}).sort((a, b) => a.peak - b.peak);
	const top = new Int16Array(columns).fill(horizon);
	for (const { from, wide, tops } of mountains.map(outlineOf)) {
		for (let i = Math.max(-from, 0); i < wide && from + i < columns; i++) {
			top[from + i] = Math.min(top[from + i], tops[i]);
		}
	}
	return {
		top,
		paint: () => {
			for (const mountain of mountains) {
				paintMountain(scene, mountain, depth);
			}
		},
	};
};

interface IGround {
	topAt: (x: number) => number;
	depth: number;
	seed: number;
	/** How high its grass stands, in pixels. */
	grass?: number;
	wood?: IWood;
	/** Whether mist lies on it, before what stands nearer. */
	isMisty?: boolean;
}

/** Ground that rolls: a hill, a bank, down to the picture's foot. */
const groundLayer = (
	scene: IScene,
	{ topAt, depth, seed, grass = 0, wood, isMisty }: IGround,
): ILayer => {
	const { columns, rows, screen, options, unit } = scene;
	const top = Int16Array.from({ length: columns }, (_, x) => Math.round(topAt(x)));
	return {
		top,
		paint: () => {
			if (wood && wood.share > 0) {
				paintWood(scene, top, depth, seed, wood);
			}
			const inks = inksAt(scene, depth);
			const isWhite = lowSnowOf(options.pixelLand) > 0;
			for (let x = 0; x < columns; x++) {
				const isTuft = chanceOf(seed, x, 21) < 0.4;
				const tuft = isTuft ? Math.round(chanceOf(seed, x, 22) ** 2 * grass) : 0;
				for (let y = Math.max(top[x] - tuft, 0); y < rows; y++) {
					screen.set(
						x,
						y,
						...(isWhite && y >= top[x] ? (y < top[x] + 2 ? inks.snow : inks.snowDim) : inks.base),
					);
				}
			}
			const { mist } = options.pixelLand;
			if (!isMisty || mist === 0) {
				return;
			}
			// Drifts of mist, thickest at the trees' feet and gone at their tops.
			const mistAt = mistOver(scene, depth, inks);
			const high = unit * 0.13;
			for (let x = 0; x < columns; x++) {
				const drift = top[x] + (waveOf(seed + 3, x / (unit * 0.3)) - 0.6) * high * 0.8;
				for (let y = Math.max(Math.round(drift - high), 0); y < rows; y++) {
					// Out of it again further down, where the ground is near.
					const t = Math.min((y - drift + high) / high, 1 - (y - drift) / (high * 1.4));
					if (t <= 0) {
						continue;
					}
					const veil = Math.round(t ** 1.6 * mist * (1.1 - depth) * 14) / 8;
					const tone = mistAt(x, y, veil);
					if (tone) {
						screen.set(x, y, ...tone);
					}
				}
			}
		},
	};
};

interface IDunes {
	base: number;
	high: number;
	depth: number;
	seed: number;
	/** How far it is from one crest to the next. */
	long: number;
}

/** Dunes: long crests, each with a face in the light and a slip face in shade under a sharp edge. */
const duneLayer = (scene: IScene, { base, high, depth, seed, long }: IDunes): ILayer => {
	const { columns, rows, screen, options, unit } = scene;
	const TURN = 0.68;
	// A long climb and a short fall.
	const at = (x: number) => {
		const u = x / long + chanceOf(seed, 1) * 9 + (waveOf(seed + 2, x / (long * 1.7)) - 0.5) * 0.5;
		const i = Math.floor(u);
		const t = u - i;
		const size = 0.45 + chanceOf(seed, i, 3) * 0.55;
		const rise =
			t < TURN
				? Math.sin(((t / TURN) * Math.PI) / 2) ** 1.5
				: Math.cos((((t - TURN) / (1 - TURN)) * Math.PI) / 2) ** 1.6;
		return { rise: rise * size, t, i, crest: base - size * high };
	};
	const spots = Array.from({ length: columns }, (_, x) => at(x));
	const top = Int16Array.from(spots, ({ rise }) => Math.round(base - rise * high));
	const isFromLeft = lightAt(scene, columns / 2) < 0;
	return {
		top,
		paint: () => {
			const inks = inksAt(scene, depth);
			for (let x = 0; x < columns; x++) {
				for (let y = Math.max(top[x], 0); y < rows; y++) {
					// The slip face is a wedge from the crest down to the hollow, its edge bending a little.
					const down = (y - (base - high)) / Math.max(high, 1);
					const bend = Math.sin(down * 2.3 + chanceOf(seed, spots[x].i, 4) * 4) * long * 0.025;
					const { t, crest } = at(x + bend);
					const fall = clamp((y - crest) / Math.max((base - crest) * 1.15, 1), 0, 1);
					const isSlip = t > TURN + fall ** 2 * (1 - TURN);
					const isRipple =
						options.stray > 0.25 &&
						down > 0.7 &&
						(y + Math.round(waveOf(seed + 9, x / (unit * 0.09)) * 3)) % 4 === 0 &&
						waveOf(seed + 8, x / (unit * 0.05) + y * 3) > 0.72;
					const ink =
						isSlip === isFromLeft ? (isSlip ? "dark" : "base") : isRipple ? "base" : "lit";
					screen.set(x, y, ...inks[ink]);
				}
			}
		},
	};
};

/** A city's edge: blocks in a row, their windows lit once it's dark. */
const skylineLayer = (scene: IScene, high: number, depth: number, seed: number): ILayer => {
	const { columns, horizon, screen, unit, hour } = scene;
	const top = new Int16Array(columns).fill(horizon);
	const blocks: { from: number; to: number; roof: number; seed: number; crown: number }[] = [];
	const least = Math.max(Math.round(unit * 0.05), 3);
	// Highest downtown, off the middle, and lower towards the ends.
	const middle = columns * (0.3 + chanceOf(seed, 1, 99) * 0.4);
	for (let x = -Math.round(chanceOf(seed, 0) * least), n = 0; x < columns; n++) {
		const wide = least + Math.round(chanceOf(seed, n, 1) ** 1.4 * unit * 0.08);
		const town = Math.exp(-(((x - middle) / (unit * 0.55)) ** 2));
		const uneven = 0.4 + scene.options.stray * 1.2;
		const share =
			0.34 +
			uneven * 0.28 * (chanceOf(seed, n, 2) - 0.5) +
			town * (0.32 + uneven * (0.8 * chanceOf(seed, n, 3) ** 1.5 - 0.32));
		blocks.push({
			from: x,
			to: x + wide,
			roof: Math.round(horizon - high * share),
			seed: seed * 7 + n,
			crown: chanceOf(seed, n, 4),
		});
		x += wide + (chanceOf(seed, n, 5) < 0.25 ? Math.round(chanceOf(seed, n, 6) * least * 0.8) : 0);
	}
	for (const { from, to, roof } of blocks) {
		for (let x = Math.max(from, 0); x < Math.min(to, columns); x++) {
			top[x] = Math.min(top[x], roof);
		}
	}
	return {
		top,
		paint: () => {
			const inks = inksAt(scene, depth);
			for (const { from, to, roof, seed: own, crown } of blocks) {
				const wide = to - from;
				const light = lightAt(scene, from);
				const edge = depth > 0.35 && wide > 7 ? Math.max(Math.round(wide * 0.16), 1) : 0;
				const step = crown < 0.3 && wide > 6 ? Math.round(wide * 0.22) : 0;
				for (let y = Math.max(roof, 0); y < horizon; y++) {
					const inset = y < roof + (horizon - roof) * 0.14 ? step : 0;
					for (let x = from + inset; x < to - inset; x++) {
						const isEdge = light < 0 ? x < from + inset + edge : x >= to - inset - edge;
						screen.set(x, y, ...(isEdge ? inks.lit : inks.base));
					}
				}
				const cap = Math.round(lowSnowOf(scene.options.pixelLand) * unit * 0.014 * (0.6 + crown));
				for (let y = roof; y < roof + cap && y < horizon; y++) {
					const inset = step;
					for (let x = from + inset; x < to - inset; x++) {
						screen.set(x, y, ...(y === roof + cap - 1 && cap > 1 ? inks.snowDim : inks.snow));
					}
				}
				if (crown > 0.72 && wide > 4) {
					const mast = Math.round(unit * (0.02 + chanceOf(own, 1) * 0.045));
					for (let y = 1; y <= mast; y++) {
						screen.set(from + (wide >> 1), roof - y, ...inks.base);
					}
				}
				if (hour.lamps <= 0.3 || depth <= 0.15 || wide <= 4) {
					continue;
				}
				// Windows on a grid of the block's own, some floors lit nearly whole.
				const gap = chanceOf(own, 2) < 0.5 ? 2 : 3;
				for (let y = roof + (step ? 3 : 2); y < horizon - 1; y += gap) {
					const share = chanceOf(own, y, 3) < 0.3 ? 0.6 : 0.16;
					for (let x = from + 1 + edge; x < to - 1; x += 2) {
						if (chanceOf(own, x, y + 9) < share) {
							const isDim = chanceOf(own, x, y + 5) < 0.35;
							screen.set(x, y, SKY, Math.max(screen.steps[SKY] - (isDim ? 1 : 0), 0));
						}
					}
				}
			}
			// Haze between one row of blocks and the next, thickest at their feet.
			const { mist } = scene.options.pixelLand;
			const mistAt = mistOver(scene, depth, inks);
			const from = Math.round(horizon - high * 0.55);
			for (let y = Math.max(from, 0); mist > 0 && depth < 0.7 && y < horizon; y++) {
				const t = (y - from) / Math.max(horizon - from, 1);
				const veil = Math.round(t ** 1.4 * mist * (1 - depth) * 12) / 8;
				for (let x = 0; x < columns && veil > 0; x++) {
					const tone = y >= top[x] ? mistAt(x, y, veil) : null;
					if (tone) {
						screen.set(x, y, ...tone);
					}
				}
			}
		},
	};
};

/** How far a row of water is pushed aside, in whole pixels: not at all far off, more close by. */
const swayAt = ({ options, seed, unit, horizon, rows }: IScene, y: number) => {
	const near = (y - horizon) / Math.max(rows - horizon, 1);
	const reach = options.pixelLand.waterStir * (0.6 + near * 3) * Math.max(unit / 130, 0.6);
	return Math.round((waveOf(seed + 71, y * 0.55) - 0.5) * 2 * reach);
};

/** How many rows of a sun or moon are in sight over the hills. */
const inSight = (
	{ screen, horizon, columns }: IScene,
	{ x, y: middle, r }: { x: number; y: number; r: number },
) => {
	let seen = 0;
	const last = Math.min(middle + r, horizon);
	for (let y = Math.max(middle - Math.floor(r), 0); x >= 0 && x < columns && y < last; y++) {
		const at = y * columns + x;
		seen += screen.ramp[at] === SKY && screen.level[at] >= screen.steps[SKY] - 1 ? 1 : 0;
	}
	return seen;
};

/** The way a sun or moon lays over the water: a stroke a row, whole far off, broken close by. */
const paintGlitter = (scene: IScene, light: IScene["lights"][number]) => {
	const { screen, rows, horizon, seed, unit, options } = scene;
	const { waterStir } = options.pixelLand;
	const steps = screen.steps[SKY];
	const deep = Math.max(rows - horizon, 1);
	const own = seed + light.x;
	const put = (from: number, to: number, y: number, level: number) => {
		for (let x = Math.round(from); x <= Math.round(to); x++) {
			screen.set(x, y, SKY, level);
		}
	};
	for (let y = horizon; y < rows; y++) {
		const near = (y - horizon) / deep;
		// Strokes grow thicker towards the front, where the waves are nearer.
		const thick = Math.max(Math.round(near * unit * 0.022), 1);
		const stroke = Math.floor((y - horizon) / thick);
		const push = (chanceOf(own, stroke, 83) - 0.5) * light.r * waterStir * (0.3 + near * 1.6);
		const luck = chanceOf(own, stroke, 84);
		const half =
			light.r * lerp(0.95, 0.55, near) * lerp(1, 0.3 + luck * 0.95, Math.min(0.35 + waterStir, 1));
		if (stroke > 1 && luck < 0.1 + near * 0.6 * waterStir) {
			continue;
		}
		const x = light.x + push;
		put(x - half, x + half, y, Math.max(steps - 1, Math.min(1, steps)));
		put(x - half * 0.72, x + half * 0.72, y, steps);
		// A stray gleam to one side.
		if (chanceOf(own, stroke, 85) < waterStir * 0.5 && near > 0.08) {
			const side = chanceOf(own, stroke, 86) < 0.5 ? -1 : 1;
			const off = x + side * half * (1.35 + chanceOf(own, stroke, 87) * 0.6);
			put(off - half * 0.16, off + half * 0.16, y, steps);
		}
	}
};

const waterLayer = (scene: IScene): ILayer => {
	const { screen, columns, rows, horizon, options, seed, unit, lights, bare } = scene;
	return {
		top: new Int16Array(columns).fill(horizon),
		isWater: true,
		paint: () => {
			const { waterStir } = options.pixelLand;
			const { level, ramp } = screen;
			const steps = screen.steps[SKY];
			const deep = Math.max(rows - horizon, 1);
			const seen = lights.filter((light) => inSight(scene, light) > 0);
			for (let y = horizon; y < rows; y++) {
				const near = (y - horizon) / deep;
				// Seen from a little above, the water holds what's over it a little shorter.
				const up = clamp(horizon - 1 - Math.floor((y - horizon) * 1.35), 0, rows - 1);
				const push = swayAt(scene, y);
				const long = unit * (0.08 + near * 0.2);
				for (let x = 0; x < columns; x++) {
					const from = clamp(x + push, 0, columns - 1);
					const at = up * columns + from;
					const of = ramp[at] as TRamp;
					// A sun's own picture is in pieces, so the sky behind it is what's mirrored here.
					const isSun =
						of === SKY &&
						level[at] >= steps - 1 &&
						lights.some((one) => Math.hypot(from - one.x, up - one.y) <= one.r + 1);
					// The water keeps some of the light to itself.
					let own =
						of === SKY
							? Math.max((isSun ? bare[at] : level[at]) - 0.3 - near * 0.35, 0)
							: level[at];
					// Waves: long level strokes, a step lighter or darker.
					const wave = y > horizon + 1 ? bumpsOf(seed + 81, x / long, y * 0.8) : 0.5;
					if (wave > 0.96 - waterStir * 0.16) {
						own = Math.min(Math.floor(own) + 1, screen.steps[of]);
					} else if (wave < 0.02 + waterStir * 0.12) {
						own = Math.max(Math.ceil(own) - 1, 0);
					}
					screen.set(x, y, of, own);
				}
			}
			// A line of light where the land meets the water.
			const shine = scene.hour.low * steps;
			for (let x = 0; x < columns; x++) {
				if (waveOf(seed + 91, x / (unit * 0.12)) > 0.28) {
					screen.set(x, horizon, SKY, Math.round(shine));
				}
			}
			for (const light of seen) {
				paintGlitter(scene, light);
			}
		},
	};
};

/** Ground at one side that frames the picture: its first row at each column. */
const bankTop = (scene: IScene, side: number, high: number) => {
	const { columns, rows, unit, seed } = scene;
	return (x: number) => {
		const u = side < 0 ? x / columns : 1 - x / columns;
		const rise = clamp(1 - u / 0.52, 0, 1) ** 0.9;
		const bumps =
			(waveOf(seed + 43, x / (unit * 0.16)) - 0.5) * 0.36 +
			(waveOf(seed + 44, x / (unit * 0.05)) - 0.5) * 0.12;
		return rise === 0 ? rows + 1 : rows + 1 - unit * high * rise * (1 + bumps);
	};
};

/** The land of each style, from the horizon to the front. */
const LANDS: Record<TLandStyle, (scene: IScene, many: number) => ILayer[]> = {
	lake: (scene, many) => {
		const { unit, horizon, rows, columns, options, seed } = scene;
		const { growth } = options.pixelLand;
		// The bank is under the mountains, so the light has the open water.
		const side = -sideOfLight(seed);
		const ranges = Array.from({ length: many }, (_, i) => {
			const t = many === 1 ? 0.5 : i / (many - 1);
			const high = unit * lerp(0.24, 0.08, t) * (0.5 + options.height);
			return rangeLayer(scene, {
				high,
				depth: 0.08 + t * 0.34,
				seed: seed * 5 + i,
				look: t > 0.7 && many > 1 ? "round" : "rocky",
				apart: Math.max(high * 1.7, 6),
			});
		});
		return [
			...ranges,
			groundLayer(scene, {
				topAt: (x) => horizon - unit * (0.004 + 0.022 * waveOf(seed + 41, x / (unit * 0.3))),
				depth: 0.5,
				seed: seed + 42,
				wood: { tall: Math.max(unit * 0.055, 3), share: growth * 1.1 },
			}),
			waterLayer(scene),
			groundLayer(scene, {
				topAt: bankTop(scene, side, Math.min(0.2, ((rows - horizon) / unit) * 0.55)),
				depth: 1,
				seed: seed + 45,
				grass: unit * 0.025,
				wood: {
					tall: Math.max(unit, rows * 0.7) * 0.4,
					share: growth * 0.95,
					from: side < 0 ? 0 : columns * 0.72,
					to: side < 0 ? columns * 0.28 : columns,
				},
			}),
		];
	},
	islands: (scene, many) => {
		const { unit, options, seed } = scene;
		return [
			...Array.from({ length: many - 1 }, (_, i) => {
				const t = many <= 2 ? 0 : i / (many - 2);
				return rangeLayer(scene, {
					high: unit * lerp(0.1, 0.06, t) * (0.5 + options.height),
					depth: 0.05 + t * 0.25,
					seed: seed * 5 + i,
					look: "round",
					apart: unit * (0.75 + i * 0.3),
				});
			}),
			waterLayer(scene),
		];
	},
	desert: (scene, many) => {
		const { unit, horizon, rows, options, seed } = scene;
		return Array.from({ length: many }, (_, i) => {
			const t = many === 1 ? 0.5 : i / (many - 1);
			return duneLayer(scene, {
				base: horizon + (rows - horizon) * t * 0.72,
				high: unit * lerp(0.05, 0.2, t) * (0.4 + options.height),
				depth: 0.42 + t * 0.58,
				seed: seed * 5 + i,
				long: unit * lerp(0.5, 1.5, t),
			});
		});
	},
	forest: (scene, many) => {
		const { unit, horizon, rows, options, seed } = scene;
		const { growth } = options.pixelLand;
		const hills = many + 2;
		return [
			rangeLayer(scene, {
				high: unit * 0.26 * (0.5 + options.height),
				depth: 0,
				seed: seed * 5,
				look: "rocky",
				apart: unit * 0.4,
			}),
			...Array.from({ length: hills }, (_, i) => {
				const t = i / (hills - 1);
				const base = lerp(horizon, rows + unit * 0.04, t ** 1.15);
				const high = unit * (0.05 + 0.1 * t) * (0.4 + options.height);
				return groundLayer(scene, {
					topAt: (x) =>
						base -
						high * (waveOf(seed * 9 + i, x / (unit * lerp(0.35, 0.7, t)) + i * 3) * 1.6 - 0.5),
					depth: 0.1 + t * 0.9,
					seed: seed * 9 + i,
					isMisty: t < 1,
					wood: {
						tall: Math.max(unit, rows * 0.7) * lerp(0.07, 0.42, t ** 1.4),
						share: growth === 0 ? 0 : t === 1 ? growth * 0.72 : 0.35 + growth * 0.8,
					},
				});
			}),
		];
	},
	city: (scene, many) => [
		...Array.from({ length: many }, (_, i) => {
			const t = many === 1 ? 1 : i / (many - 1);
			const high = scene.unit * lerp(0.34, 0.16, t) * (0.5 + scene.options.height);
			return skylineLayer(scene, high, 0.05 + t * 0.75, scene.seed * 5 + i);
		}),
		groundLayer(scene, {
			topAt: () => scene.horizon - Math.max(Math.round(scene.unit * 0.012), 1),
			depth: 1,
			seed: scene.seed + 46,
			wood: { tall: Math.max(scene.unit * 0.045, 3), share: scene.options.pixelLand.growth * 0.7 },
		}),
		waterLayer(scene),
	],
};

type TPen = (x: number, y: number, tone: TTone) => void;

/** A pen that paints what stands in the water upside down under its foot too. */
const mirrored = (scene: IScene, pen: TPen, foot: number, share = 1): TPen => {
	const { seed, options } = scene;
	const { waterStir } = options.pixelLand;
	return (x, y, [ramp, level]) => {
		pen(x, y, [ramp, level]);
		const down = Math.floor((foot - y) * share) + 1;
		// Whole rows of it are lost between the waves, more the farther down.
		const lost = (0.15 + waterStir * 0.6) * Math.min(down / 14, 1);
		if (down < 1 || chanceOf(seed, foot + down, 93) < lost) {
			return;
		}
		pen(x + swayAt(scene, foot + down), foot + down, [ramp, Math.max(level - 1, 0)]);
	};
};

/** Paints a thing that stands on the land or in the water, with what it needs to stand on. */
const paintStanding = (scene: IScene, thing: TPixelThing, layer: ILayer, foot: number) => {
	const { screen, columns, rows, unit, style, options } = scene;
	const { growth, snowCover } = options.pixelLand;
	const x = Math.round(thing.x * columns);
	const depth = depthOf(scene, foot);
	// Darker than the ground it's on, to be told from it.
	const inks = inksAt(scene, thing.sort === "house" ? depth : Math.min(depth + 0.25, 1));
	const own = seedOfThing(scene, thing);
	const tall = Math.max(thing.size * unit, 2);
	const plain: TPen = (px, py, tone) => screen.set(px, py, ...tone);
	// The water holds what stands in it a little shorter, as it does the land behind.
	const share = thing.sort === "island" ? 0.6 : 0.8;
	const pen = layer.isWater ? mirrored(scene, plain, foot, share) : plain;
	const put =
		(at: number, stand: number): TPut =>
		(dx, dy, ink) =>
			pen(at + (thing.isFlipped ? -dx : dx), stand - dy, inks[ink]);
	const light = lightAt(scene, x) * (thing.isFlipped ? -1 : 1);
	const snow = lowSnowOf(options.pixelLand);
	/** A mound under what stands in the water; gives how high it is at a place. */
	const mound = (half: number, high: number) => {
		const heightAt = (dx: number) =>
			Math.round(
				high *
					Math.max(1 - (dx / half) ** 2, 0) ** 0.8 *
					(0.35 + waveOf(own, (dx / half) * 2.2 + 9) * 0.95),
			);
		for (let dx = -Math.ceil(half); dx <= half; dx++) {
			const top = heightAt(dx);
			for (let y = 0; y <= top; y++) {
				const isLit = y >= top - high * 0.12 && dx * light > -half * 0.3;
				pen(x + dx, foot - y, isLit ? inks.lit : inks.base);
			}
		}
		// A strip of sand along its foot, that the water doesn't show.
		const sand = Math.max(Math.round(high * 0.14), high > 3 ? 1 : 0);
		for (let y = 0; y < sand; y++) {
			const reach = Math.ceil(half * 1.04) - y * 2;
			for (let dx = -reach; dx <= reach; dx++) {
				plain(x + dx, foot - y, inks.paleDim);
			}
		}
		return heightAt;
	};
	const level = () => 0;
	if (thing.sort === "island" && layer.isWater && !["rocky", "round"].includes(thing.look)) {
		const half = tall * (0.95 + chanceOf(own, 3) * 0.4);
		const heightAt = mound(half, Math.max(tall * 0.24, 1));
		const palms = growth > 0 ? Math.round(1 + growth * Math.min(tall / 9, 5)) : 0;
		for (let i = 0; i < palms; i++) {
			const stray = (chanceOf(own, i, 5) - 0.5) * 0.2;
			const dx = Math.round((((i + 0.5) / palms - 0.5) * 1.15 + stray) * half);
			const high = tall * (0.5 + 0.35 * chanceOf(own, i, 6)) * (1 - Math.abs(dx / half) * 0.3);
			if (high >= 7) {
				TREES[LAND_TREES[style]](put(x + dx, foot - heightAt(dx)), {
					tall: high,
					seed: own + i,
					light,
					snow,
				});
			}
		}
		return;
	}
	if (thing.sort === "island" || thing.sort === "peak") {
		const look = thing.look === "round" || thing.look === "mesa" ? thing.look : "rocky";
		const wide = tall * { round: 1.9, mesa: 1.35, rocky: 1.15 }[look];
		const mountain: IMountain = {
			x,
			peak: Math.round(foot - tall),
			foot,
			left: wide * (0.85 + chanceOf(own, 1) * 0.4),
			right: wide * (0.85 + chanceOf(own, 2) * 0.4),
			seed: own,
			look,
			roughness: options.stray,
			snow: snowCover,
		};
		paintMountain(scene, mountain, layer.isWater ? depth : Math.min(depth, 0.42) * 0.7);
		if (!layer.isWater) {
			return;
		}
		// Its other half, read back from what was just painted.
		const { from, wide: across, tops } = outlineOf(mountain);
		for (let px = Math.max(from, 0); px < Math.min(from + across, columns); px++) {
			for (let y = Math.max(tops[px - from], 0); y <= foot; y++) {
				const below = 2 * foot + 1 - y;
				if (below < rows) {
					const at = y * columns + px;
					const [ramp, light0] = [screen.ramp[at] as TRamp, screen.level[at]];
					screen.set(px + swayAt(scene, below), below, ramp, Math.max(light0 - 0.5, 0));
				}
			}
		}
		return;
	}
	if (thing.sort === "tree") {
		const kind = thing.look in TREES ? (thing.look as TTree) : LAND_TREES[style];
		const apart = tall * (kind === "pine" ? 0.42 : 0.55);
		const half = ((thing.count - 1) / 2) * apart;
		const heightAt = layer.isWater ? mound(half + tall * 0.34, Math.max(tall * 0.12, 1)) : level;
		for (let i = 0; i < thing.count; i++) {
			const stray = thing.count > 1 ? (chanceOf(own, i, 1) - 0.5) * apart * 0.5 : 0;
			const dx = Math.round(i * apart - half + stray);
			const size = thing.count > 1 ? tall * (0.7 + chanceOf(own, i, 2) * 0.3) : tall;
			TREES[kind](put(x + dx, foot - heightAt(dx)), { tall: size, seed: own + i, light, snow });
		}
		return;
	}
	if (thing.sort === "house") {
		const isTower = thing.look === "lighthouse";
		const heightAt = layer.isWater
			? mound(tall * (isTower ? 0.8 : 1.7), Math.max(tall * 0.16, 1))
			: level;
		const draw = isTower ? drawLighthouse : drawCabin;
		draw(put(x, foot - Math.max(heightAt(0) - 1, 0)), { tall, seed: own, light, snow });
		return;
	}
	const draw = thing.look === "rowing" ? drawRowing : drawSail;
	for (let i = 0; i < thing.count; i++) {
		// The rest of a fleet to either side of the first, a little smaller.
		const at = Math.round((i % 2 ? 1 : -1) * Math.ceil(i / 2) * tall * 1.3);
		draw(put(x + at, foot), { tall: tall * (i === 0 ? 1 : 0.8), seed: own + i, light, snow: 0 });
	}
};

/** Rain or snow, over everything. */
const paintFall = (scene: IScene) => {
	const { screen, columns, rows, options, seed, unit, hour } = scene;
	const { fall, fallAmount } = options.pixelLand;
	if (fall === "none" || fallAmount === 0) {
		return;
	}
	const steps = screen.steps[SKY];
	const apart = Math.max(Math.round(unit / (10 + fallAmount * 22)), 3);
	for (let j = 0; j * apart < rows; j++) {
		for (let i = 0; i * apart < columns; i++) {
			const x = Math.floor((i + chanceOf(seed, i, j + 2000)) * apart);
			const y = Math.floor((j + chanceOf(seed, i, j + 3000)) * apart);
			const luck = chanceOf(seed, i, j + 4000);
			if (fall === "snow") {
				const wide = luck < 0.16 && unit > 90 ? 2 : 1;
				const level = hour.bright > 0.5 || luck < 0.5 ? steps : Math.max(steps - 1, 1);
				for (let k = 0; k < wide * wide; k++) {
					screen.set(x + (k % wide), y + Math.floor(k / wide), SKY, level);
				}
				continue;
			}
			const long = Math.max(Math.round(unit * (0.015 + luck * 0.03)), 2);
			for (let k = 0; k < long; k++) {
				const [px, py] = [x - (k >> 1), y + k];
				if (py < rows && px >= 0 && px < columns) {
					const under = Math.round(screen.level[py * columns + px]);
					screen.set(px, py, SKY, Math.min(under + 1, steps));
				}
			}
		}
	}
};

/** Where a thing stands: the nearest layer whose ground is over its foot; one in the air comes down. */
const standOn = (scene: IScene, layers: ILayer[], thing: TPixelThing) => {
	const x = clamp(Math.round(thing.x * scene.columns), 0, scene.columns - 1);
	const wanted = Math.round(thing.y * scene.rows);
	const water = layers.findIndex((layer) => layer.isWater);
	if (thing.sort === "boat" && water >= 0) {
		return { thing, on: water, foot: Math.max(wanted, scene.horizon + 1) };
	}
	const on = layers.reduce((nearest, layer, i) => (layer.top[x] <= wanted ? i : nearest), -1);
	return on < 0 ? { thing, on: 0, foot: layers[0].top[x] } : { thing, on, foot: wanted };
};

/** An hour whose sky keeps its lightest color for the sun and the clouds. */
const skyUnder = (hour: IHour, steps: number): IHour => {
	const most = 1 - 0.66 / Math.max(steps, 1.4);
	return { ...hour, low: Math.min(hour.low, most), top: Math.min(hour.top, most) };
};

/** Everything there is to paint: the scene, its land from the back to the front, and its things. */
const setOut = (options: TPatternOptions) => {
	const { box, colors, seed, pixelLand } = options;
	const place = screenPlaceOf(box, options.size);
	const { columns, rows } = place;
	const ramps = rampsOf(colors);
	const screen = makeScreen(columns, rows, ramps, pixelLand.ditherGrid);
	const unit = unitOf(columns, rows);
	const things = thingsIn(options);
	const lights = [
		...things.filter((one) => one.sort === "sun"),
		...things.filter((one) => one.sort === "moon"),
	].map(({ x, y, size }) => ({
		x: Math.round(x * columns),
		y: Math.round(y * rows),
		r: Math.max((size * unit) / 2, 1.2),
	}));
	const scene: IScene = {
		screen,
		columns,
		rows,
		unit,
		horizon: clamp(Math.round(pixelLand.horizon * rows), 1, Math.max(rows - 1, 1)),
		style: landStyleOf(options.variant),
		hour: skyUnder(hourOf(pixelLand.hour), screen.steps[SKY]),
		options,
		seed,
		lights,
		bare: screen.level,
		hasOwnLand: colors.length >= OWN_LAND_FROM,
	};
	const layers = LANDS[scene.style](scene, clamp(Math.round(options.count), 1, 8));
	const standing = things
		.filter((one) => !isInSky(one.sort))
		.map((thing) => standOn(scene, layers, thing))
		.sort((a, b) => a.on - b.on || a.foot - b.foot);
	return { scene, place, ramps, things, layers, standing };
};

/** How far down a picture each thing that stands in it has its foot, by its id. */
export const standsOf = (options: TPatternOptions): Map<string, number> => {
	const { scene, standing } = setOut(options);
	return new Map(standing.map(({ thing, foot }) => [thing.id, Math.min(foot / scene.rows, 1)]));
};

/** The picture, pixel by pixel: which of the colors each one has. */
export const paintPixelLand = (options: TPatternOptions) => {
	const { scene, place, ramps, things, layers, standing } = setOut(options);
	paintSky(scene);
	scene.bare = scene.screen.level.slice();
	const inTurn = (sorts: TPixelThing["sort"][], paint: typeof paintSun) => {
		for (const thing of things) {
			if (sorts.includes(thing.sort)) {
				paint(scene, thing);
			}
		}
	};
	inTurn(["sun", "moon"], paintSun);
	inTurn(["cloud"], paintCloud);
	layers.forEach((layer, i) => {
		layer.paint();
		for (const { thing, on, foot } of standing) {
			if (on === i) {
				paintStanding(scene, thing, layer, foot);
			}
		}
	});
	inTurn(["birds"], paintBirds);
	paintFall(scene);
	return { pixels: scene.screen.resolved(), place, ramps };
};

export const pixelLandIn = (options: TPatternOptions): IPatternMade => {
	const group = makeGroup("Pixel land");
	const { pixels, place, ramps } = paintPixelLand(options);
	const [sky, land] = ramps.ramps;
	// The sky's under the land's, each from dark to light: what's dithered over what.
	const order = [...sky, ...land.filter((color) => !sky.includes(color))];
	const backdrop = backdropOf({ ...options, colors: [options.colors[pixels[0]]] }, group.id);
	return {
		shapes: [backdrop, ...shapesOfPixels(pixels, place, order, options, group.id)],
		groups: [group],
	};
};
