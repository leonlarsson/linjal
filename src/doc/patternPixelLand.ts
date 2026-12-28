import { clamp, lerp, mod, TAU } from "#/lib/math";

import { makeGroup } from "./makers";
import { backdropOf, type IPatternMade, type TPatternOptions, throwOfId } from "./patternParts";
import { CANOE_LONG, drawCanoe, type TCanoeInk } from "./patternPixelCanoe";
import { paintFir, paintTallPine } from "./patternPixelConifers";
import { sideOfLight, thingsIn } from "./patternPixelDealt";
import {
	paintBranch,
	paintBroadleaf,
	paintSpruce,
	paintTrunk,
	paintUndergrowth,
	paintYoungSpruce,
	type TBark,
} from "./patternPixelForest";
import { headlandLines, paintHeadland, shoalOfHeadland } from "./patternPixelHeadland";
import { hourOf, type IHour } from "./patternPixelHours";
import { CLASS_INKS, type IMountain, mountainMap, outlineOf } from "./patternPixelMountains";
import {
	overcastOf,
	paintCrestCloud,
	paintLowCloud,
	paintOvercast,
	paintSlopeCloud,
} from "./patternPixelOvercast";
import { paletteOf, type TLandPaint, TONES } from "./patternPixelPaints";
import { paintHill, paintRange, type TRangeForm } from "./patternPixelRange";
import {
	brushOf,
	depthOf,
	fromRightAt,
	type ILayer,
	type IScene,
	inksAt,
	lightAt,
	mistOver,
	restLightAt,
	SKY_GLOW,
	settled,
	skyToneAt,
	steppedSky,
	type TPen,
	type TTone,
	tonesAt,
} from "./patternPixelScene";
import {
	LAND,
	makeScreen,
	OWN_LAND_FROM,
	SKY,
	screenPlaceOf,
	shapesOfPixels,
	type TRamp,
} from "./patternPixelScreen";
import { type IShore, paintShore, shoalOfShore } from "./patternPixelShore";
import {
	bumpsField,
	bumpsOf,
	chanceOf,
	chimneyOf,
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
	type ISpriteLook,
	type TInk,
	type TPut,
	waveOf,
} from "./patternPixelSprites";
import {
	bankTopAt,
	paintBank,
	paintBoulder,
	paintTuft,
	type TRockLook,
} from "./patternPixelStones";
import {
	isInSky,
	landStyleOf,
	type TLandStyle,
	type TPixelThing,
	unitOf,
} from "./patternPixelThings";
import {
	comesAndGoes,
	drifting,
	lightColumn,
	spellOf,
	stirred,
	swaying,
	thingsAtDay,
	turnOf,
} from "./patternPixelTime";
import {
	mirroredTone,
	paintColoredWater,
	paintGlints,
	stillnessOf,
	swayAt,
	type TShoal,
} from "./patternPixelWater";

/**
 * Pixel land: a landscape as pixel art. It's painted from the back to the front on a screen of
 * whole pixels (`patternPixelScreen.ts`), each pixel a step on a ramp of the pattern's own colors,
 * and only then made shapes. The sky and the land's layers come first, each layer knowing where
 * its ground is at every column, so whatever is put in the picture finds the ground it stands on.
 */

const paintMountain = (scene: IScene, mountain: IMountain, depth: number) => {
	const { screen, columns, rows, options, unit } = scene;
	const { x, peak, foot } = mountain;
	// Lit from the sun's side, and from the left where the sun is right behind it.
	const right = fromRightAt(scene, x + (foot - peak) * 0.1);
	const { from, wide, first, rows: high, map } = mountainMap(mountain, right > 0 ? 1 : -1);
	// While the sun passes, the light comes down the slope a row at a time.
	const over = right > 0 && right < 1 ? mountainMap(mountain, -1).map : null;
	const inks = inksAt(scene, depth, "rock");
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
			const own = (over && row >= right * high ? over : map)[row * wide + i];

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
	fir: drawPine,
	tall: drawPine,
};
type TTree = keyof typeof TREES;
const LAND_TREES: Record<TLandStyle, TTree> = {
	lake: "pine",
	islands: "palm",
	desert: "cactus",
	forest: "pine",
	city: "leafy",
	alpine: "fir",
	shore: "fir",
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
	const inks = inksAt(scene, depth, "tree");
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
	const { starAmount } = options.pixelLand;
	const last = Math.min(horizon + 1, rows);
	const steps = Math.max(screen.steps[SKY], 1);
	const far = unit * (0.35 + SKY_GLOW * 0.5);
	// The glow of one that has gone down goes after it.
	const glows = scene.lights
		.map((one) => ({ ...one, share: clamp(1 - (one.y - horizon) / (far * 0.45), 0, 1) }))
		.filter((one) => one.share > 0);

	for (let y = 0; y < last; y++) {
		const tone = skyToneAt(scene, y);
		const level = steppedSky(scene, tone);

		for (let x = 0; x < columns; x++) {
			// Rings of light round the sun, a step at a time.
			let lift = 0;

			for (const one of glows) {
				const away = Math.hypot(x - one.x, (y - one.y) * 1.15);

				if (away < far) {
					const near = (1 - away / far) ** 1.6 * one.share;
					lift = Math.max(lift, (near * SKY_GLOW * 0.9) / Math.sqrt(steps));
				}
			}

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
			// Each goes faint for a moment, some more often than others, and out at the middle of it.
			const spell = spellOf(
				scene.flow,
				1 + Math.floor(chanceOf(seed, i, j + 1700) * 3),
				chanceOf(seed, i, j + 2100),
				0.12,
			);

			if (level - under < 0.8 || (spell !== null && spell > 0.25 && spell < 0.75)) {
				continue;
			}

			screen.set(x, y, SKY, level);

			if (luck < stars * 0.035 * high && unit > 70 && spell === null) {
				const arm = Math.min(Math.round(under) + 1, steps);
				screen.set(x + 1, y, SKY, arm);
				screen.set(x - 1, y, SKY, arm);
				screen.set(x, y + 1, SKY, arm);
				screen.set(x, y - 1, SKY, arm);
			}
		}
	}
};

/** A shooting star, once in every turn, where the stars are out. */
const paintShooting = (scene: IScene) => {
	const { screen, columns, horizon, hour, options, seed, unit, flow } = scene;
	const out = (flow - 0.62) / 0.045;

	if (out <= 0 || out >= 1 || hour.stars * options.pixelLand.starAmount < 0.25) {
		return;
	}

	const steps = screen.steps[SKY];
	const side = chanceOf(seed, 47) < 0.5 ? -1 : 1;
	const long = unit * 0.45;
	const from = columns * (0.5 - side * (0.05 + chanceOf(seed, 48) * 0.3));
	const top = horizon * (0.08 + chanceOf(seed, 49) * 0.15);
	const tail = long * 0.4 * Math.min(1, (1 - out) * 2.5);

	for (let i = 0; i < tail; i++) {
		const along = long * out - i;

		if (along >= 0) {
			const [x, y] = [Math.round(from + side * along), Math.round(top + along * 0.5)];
			screen.set(x, y, SKY, Math.max(steps - (i > tail * 0.35 ? 1 : 0), 0));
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
	const dim = Math.max(steps - 1, Math.min(settled(scene, hour.low * steps), steps));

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

/** How far the wind takes a cloud in a turn, as a share of the picture. */
const CLOUD_WAY = 0.2;

/**
 * A cloud, on its way with the wind: it comes up out of nothing, is whole for a while and is
 * worn away from its ends in, as another takes its place behind it. At rest it's the first alone,
 * whole and where it was put.
 */
const paintCloud = (scene: IScene, thing: TPixelThing) => {
	const { screen, columns, rows, unit, hour, seed, flow } = scene;
	const steps = screen.steps[SKY];
	const own = seedOfThing(scene, thing);
	// Those of one sky are of one sort, and go one way.
	const look = thing.look === "auto" ? (chanceOf(seed, 79) < 0.5 ? "flat" : "puffy") : thing.look;
	const way = chanceOf(seed, 78) < 0.5 ? -1 : 1;
	const wide = thing.size * unit;

	for (const isNext of flow > 0 ? [true, false] : [false]) {
		const along = mod(flow + (isNext ? 0 : 0.5), 1);
		const worn = (1 - comesAndGoes(along, 0.3)) * wide * 0.56;
		const cx = Math.round((thing.x + (along - 0.5) * CLOUD_WAY * way) * columns);
		const cy = Math.round(thing.y * rows + (isNext ? (chanceOf(own, 41) - 0.5) * unit * 0.06 : 0));
		// Told from the sky it's in: at least a step lighter on top, its underside between the two.
		const sky = skyToneAt(scene, cy) * steps;
		const lit = clamp(
			Math.max(settled(scene, hour.cloud * steps), settled(scene, sky + 1.1)),
			0,
			steps,
		);
		const belly = clamp(
			Math.max(settled(scene, hour.belly * steps), settled(scene, sky - 0.5)),
			0,
			Math.max(lit - 1, 0),
		);
		const base = lit - clamp(lit - belly - 1, 0, 1);
		const rowsOf = new Map<number, Map<number, TInk>>();
		(look === "flat" ? drawFlat : drawPuffy)(
			(x, y, ink) => {
				const row = rowsOf.get(y) ?? new Map<number, TInk>();
				rowsOf.set(y, row.set(x, ink));
			},
			{
				wide: wide * (isNext ? 0.75 + chanceOf(own, 42) * 0.35 : 1),
				seed: own + (isNext ? 5113 : 0),
				light: lightAt(scene, cx) * (thing.isFlipped ? -1 : 1),
			},
		);
		// How far each row is left standing once its ends are worn away.
		const ends = new Map(
			[...rowsOf].map(([y, row]) => {
				const across = [...row.keys()];

				return [y, [Math.min(...across) + worn, Math.max(...across) - worn]] as const;
			}),
		);
		const has = (x: number, y: number) => {
			const [from, to] = ends.get(y) ?? [1, 0];

			return x >= from && x <= to && !!rowsOf.get(y)?.has(x);
		};

		for (const [y, row] of rowsOf) {
			for (const [x, ink] of row) {
				if (!has(x, y)) {
					continue;
				}

				// What was inside it and is its top now takes the light.
				const isTop = ink === "base" && worn > 0 && !has(x, y + 1) && rowsOf.get(y + 1)?.has(x);
				const tone = ink === "lit" || isTop ? lit : ink === "base" ? base : belly;
				screen.set(cx + (thing.isFlipped ? -x : x), cy - y, SKY, tone);
			}
		}
	}
};

const paintBirds = (scene: IScene, thing: TPixelThing) => {
	const { screen, columns, rows, unit, flow } = scene;
	const own = seedOfThing(scene, thing);
	const each = clamp((thing.size * unit) / 7, 3, Math.max(unit * 0.06, 3));
	const side = thing.isFlipped ? -1 : 1;
	// Over the picture and out of it, and in again at the other side.
	const flock = Math.ceil(thing.count / 2 + 1) * each * 1.6;
	const lap = columns + flock * 2;
	const lead = mod(thing.x * columns + flock + side * flow * lap, lap) - flock;
	const lift = Math.sin(TAU * flow * 2) * unit * 0.025;

	for (let i = 0; i < thing.count; i++) {
		// A loose wedge behind the one that leads.
		const arm = i % 2 === 0 ? 1 : -1;
		const back = Math.ceil(i / 2);
		const x = Math.round(lead - side * back * each * (1.1 + chanceOf(own, i, 61) * 0.5));
		const y = Math.round(
			thing.y * rows + lift + arm * back * each * (0.55 + chanceOf(own, i, 62) * 0.35),
		);
		drawBird((dx, dy) => screen.set(x + dx, y - dy, LAND, 0), {
			wide: each,
			beat: Math.floor(chanceOf(own, i, 63) * 4) + Math.floor(flow * 96),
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

			const inks = inksAt(scene, depth, wood && wood.share > 0 ? "tree" : "ground");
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
				const roll = stirred(scene.flow, 1, (again) => waveOf(seed + 3 + again, x / (unit * 0.3)));
				const drift = top[x] + (roll - 0.6) * high * 0.8;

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
	const right = fromRightAt(scene, columns / 2);

	return {
		top,
		paint: () => {
			const inks = inksAt(scene, depth, "ground");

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
					const isFromLeft = right <= screen.threshold(x, y);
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
	const { columns, horizon, screen, unit, hour, flow, day } = scene;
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
			const inks = inksAt(scene, depth, "rock");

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

				if (hour.lamps <= 0.1 || depth <= 0.15 || wide <= 4) {
					continue;
				}

				// Windows on a grid of the block's own, some floors lit nearly whole.
				const gap = chanceOf(own, 2) < 0.5 ? 2 : 3;

				for (let y = roof + (step ? 3 : 2); y < horizon - 1; y += gap) {
					const share = chanceOf(own, y, 3) < 0.3 ? 0.6 : 0.16;

					for (let x = from + 1 + edge; x < to - 1; x += 2) {
						const luck = chanceOf(own, x, y + 9);
						const often = chanceOf(own, x, y + 13);
						// Lit one after another as it gets dark, and now and then somebody comes or goes.
						const isGone = often < 0.16 && spellOf(flow, 1, often / 0.16, 0.35) !== null;
						const isHome =
							luck < share * 1.25 && spellOf(flow, 1, (luck / share - 1) * 4, 0.35) !== null;

						if (
							hour.lamps > 0.12 + often * 0.85 * (day > 0 ? 1 : 0) &&
							(luck < share ? !isGone : isHome)
						) {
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
	const { screen, rows, horizon, seed, unit, options, flow, day } = scene;
	const { waterStir } = options.pixelLand;
	const steps = screen.steps[SKY];
	const deep = Math.max(rows - horizon, 1);
	const own = seed + light.restX;
	const thrown = (stroke: number, which: number) =>
		stirred(flow, 4, (again) => chanceOf(own + again, stroke, which));
	// It narrows to nothing as the last of the light goes down, once a day is going by.
	const seenShare = Math.min(inSight(scene, light) / Math.max(light.r * 0.5, 1), 1);
	const shown = lerp(1, seenShare, Math.min(Math.min(day, 1 - day) / 0.02, 1));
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
		const push = (thrown(stroke, 83) - 0.5) * light.r * waterStir * (0.3 + near * 1.6);
		const luck = thrown(stroke, 84);
		const half =
			shown *
			light.r *
			lerp(0.95, 0.55, near) *
			lerp(1, 0.3 + luck * 0.95, Math.min(0.35 + waterStir, 1));

		if (stroke > 1 && luck < 0.1 + near * 0.6 * waterStir) {
			continue;
		}

		const x = light.x + push;
		put(x - half, x + half, y, Math.max(steps - 1, Math.min(1, steps)));
		put(x - half * 0.72, x + half * 0.72, y, steps);

		// A stray gleam to one side.
		if (thrown(stroke, 85) < waterStir * 0.5 && near > 0.08) {
			const side = chanceOf(own, stroke, 86) < 0.5 ? -1 : 1;
			const off = x + side * half * (1.35 + chanceOf(own, stroke, 87) * 0.6);
			put(off - half * 0.16, off + half * 0.16, y, steps);
		}
	}
};

/**
 * The same on water with a color of its own, which keeps more of it to itself: loose strokes that
 * spread as they come nearer, in the water's lightest tone and only at heart in the light's own.
 */
const paintColoredGlitter = (scene: IScene, light: IScene["lights"][number]) => {
	const { screen, columns, rows, horizon, seed, unit, options, flow, day, palette } = scene;
	const ramp = palette.rampOf("water", 0) ?? SKY;
	const steps = screen.steps[SKY];
	const deep = Math.max(rows - horizon, 1);
	const own = seed + light.restX;
	const thrown = (stroke: number, which: number) =>
		stirred(flow, 4, (again) => chanceOf(own + again, stroke, which));
	const seen = Math.min(inSight(scene, light) / Math.max(light.r * 0.5, 1), 1);
	const shown = lerp(1, seen, Math.min(Math.min(day, 1 - day) / 0.02, 1));
	const { waterStir } = options.pixelLand;

	for (let y = horizon + 1; y < rows; y++) {
		const near = (y - horizon) / deep;
		const spread = light.r * lerp(0.7, 1.5 + waterStir * 2, near ** 0.7) * shown;
		const thick = near * unit > 90 ? 2 : 1;
		const stroke = Math.floor((y - horizon) / thick) * 3;

		// Fewer strokes to a row the nearer it is, and rows between with none.
		for (let i = 0; i < 2; i++) {
			const luck = thrown(stroke + i, 84);

			if (luck < lerp(0.2, 0.62, near) + i * 0.2) {
				continue;
			}

			const x = light.x + (thrown(stroke + i, 83) - 0.5) * spread * (i === 0 ? 0.7 : 1.9);
			const half = spread * lerp(0.12, 0.62, thrown(stroke + i, 85)) * (i === 0 ? 1 : 0.4);

			for (let px = Math.round(x - half); px <= Math.round(x + half); px++) {
				const at = y * columns + px;

				// What lies in the water, and the shallows near by, aren't lit by it.
				if (px < 0 || px >= columns || screen.ramp[at] !== ramp) {
					continue;
				}

				const isHeart = i === 0 && Math.abs(px - x) < half * 0.62 && luck > 0.55;
				screen.set(px, y, isHeart ? SKY : ramp, isHeart ? steps : 5);
			}
		}
	}
};

const waterLayer = (scene: IScene): ILayer => {
	if (scene.palette.rampOf("water", 0) !== null) {
		return {
			top: new Int16Array(scene.columns).fill(scene.horizon),
			isWater: true,
			paint: () => {
				const seen = scene.lights.filter((light) => inSight(scene, light) > 0);
				paintColoredWater(scene, scene.shoals);
				paintGlints(scene);

				for (const light of seen) {
					paintColoredGlitter(scene, light);
				}
			},
		};
	}

	const { screen, columns, rows, horizon, options, seed, unit, lights, flow } = scene;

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
							? Math.max((isSun ? scene.bare[at] : level[at]) - 0.3 - near * 0.35, 0)
							: level[at];
					// Waves: long level strokes, a step lighter or darker.
					const wave =
						y > horizon + 1
							? stirred(flow, 2, (again) => bumpsOf(seed + 81 + again, x / long, y * 0.8))
							: 0.5;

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
					screen.set(x, horizon, SKY, settled(scene, shine));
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
	alpine: (scene) => [airLayer(scene), waterLayer(scene)],
	shore: (scene) => [airLayer(scene), waterLayer(scene)],
};

/** Nothing but air: what's far off in an alpine lake is all things. */
const airLayer = (scene: IScene): ILayer => ({
	top: new Int16Array(scene.columns),
	paint: () => {},
});

/** The ramps water with a color of its own is painted in; none where it has none. */
const waterRampsOf = ({ palette }: IScene) =>
	new Set(
		(
			[
				["water", 0],
				["water", 1],
				["shoal", 0],
				["bottom", 0],
			] as const
		)
			.map(([paint, haze]) => palette.rampOf(paint, haze))
			.filter((ramp) => ramp !== null),
	);

/** A pen that paints what stands in the water upside down under its foot too. */
const mirrored = (scene: IScene, pen: TPen, foot: number | Int16Array, share = 1): TPen => {
	const { seed, options, flow } = scene;
	const { waterStir } = options.pixelLand;
	const { palette, screen, columns, rows } = scene;
	const water = waterRampsOf(scene);
	const still = stillnessOf(waterStir);
	const isMirror = still > 0.5;
	/** The first row anything of it can be seen in, and what breaks it up the farther down it is. */
	const first = typeof foot === "number" ? foot : foot.reduce((a, b) => Math.min(a, b));
	const ripples = bumpsField(seed + 95);
	/** How far aside each row of the picture is pushed, or null where the row is lost. */
	const pushes: (number | null)[] = [];
	/** Where a still water shows this by now, for what's nearer to go over. */
	const seen = new Set<number>();
	const pushAt = (row: number, down: number) => {
		if (isMirror) {
			// Hardly at first, and then in ripples that take a few rows together.
			const wave = stirred(flow, 1, (again) => waveOf(seed + 96 + again, row * 0.42));
			const lone = stirred(flow, 2, (again) => chanceOf(seed + 97 + again, row));
			const reach = Math.min(0.6 + (row - first) * 0.075, 5) * Math.max(scene.unit / 270, 0.6);

			return Math.round(((wave - 0.5) * 1.5 + (lone - 0.5) * 0.7) * 2 * reach);
		}

		// Whole rows of it are lost between the waves, more the farther down.
		const lost = (0.15 + waterStir * 0.6) * Math.min(down / 14, 1) * (1 - still * 0.96);
		const luck = stirred(flow, 3, (again) => chanceOf(seed + again, row, 93));

		return luck < lost ? null : swayAt(scene, row);
	};

	return (x, y, tone) => {
		pen(x, y, tone);
		const own = typeof foot === "number" ? foot : foot[clamp(x, 0, columns - 1)];
		const down = Math.floor((own - y) * share) + 1;

		if (down < 1) {
			return;
		}

		const row = own + down;

		if (pushes[row] === undefined) {
			// Along a shore a row is lost whole, however far under each column it is.
			pushes[row] = pushAt(row, typeof foot === "number" ? down : 14);
		}

		const push = pushes[row];

		if (push === null) {
			return;
		}

		const [ramp, level] = tone;
		const [px, py] = [x + push, row];

		if (water.size > 0) {
			const at = py * columns + px;

			// Only water mirrors, not the sand that comes up through it.
			if (px < 0 || px >= columns || py >= rows || !(water.has(screen.ramp[at]) || seen.has(at))) {
				return;
			}

			if (isMirror) {
				// Short streaks of water lie across it, more of them the farther down.
				const streak = drifting(flow, scene.unit * 0.12, (by) =>
					ripples((px - by) / (scene.unit * 0.055), row * 0.83),
				);

				if (streak > 0.9 - Math.min((row - first) / scene.unit, 0.3) * 1.1) {
					return;
				}

				// A mirror shows things in their own colors, a shade deeper.
				seen.add(at);
				pen(px, py, [ramp, Math.max(level - 1, 0)]);

				return;
			}

			const of = palette.ramps[ramp];
			const light = palette.lightness[of[clamp(Math.round(level), 0, of.length - 1)]];
			const isOwn = scene.thingRamps.has(ramp);
			const held = screen.ramp[py * columns + px];
			pen(px, py, isOwn ? [ramp, Math.max(level - 1, 0)] : [held, mirroredTone(light, still)]);

			return;
		}

		pen(px, py, [ramp, Math.max(level - 1, 0)]);
	};
};

/** Smoke from a cabin's chimney: puffs that rise, lean with the wind and thin out. */
const paintSmoke = (
	scene: IScene,
	sprite: ISpriteLook,
	{ x, stand, side }: { x: number; stand: number; side: number },
) => {
	const { screen, columns, rows, seed, flow } = scene;
	const chimney = chimneyOf(sprite);

	if (!chimney) {
		return;
	}

	const steps = screen.steps[SKY];
	const PUFFS = 5;
	const way = chanceOf(seed, 78) < 0.5 ? -1 : 1;
	const [fromX, fromY] = [x + side * chimney.x, stand - chimney.y];
	const tone = Math.min(
		settled(scene, skyToneAt(scene, Math.min(fromY, scene.horizon)) * steps) + 1,
		steps,
	);

	for (let i = 0; i < PUFFS; i++) {
		const along = mod((i + 0.6) / PUFFS + flow * 4, 1);
		const r = sprite.tall * 0.12 * Math.min(along * 4, 1, (1 - along) * 1.8);
		const cx = fromX + way * sprite.tall * 0.5 * along ** 1.6;
		const cy = fromY - 1 - sprite.tall * 0.95 * along;

		for (let py = Math.floor(cy - r); py <= cy + r; py++) {
			for (let px = Math.floor(cx - r * 1.3); px <= cx + r * 1.3; px++) {
				const isIn = Math.hypot((px - cx) / 1.3, py - cy) <= r;

				if (isIn && px >= 0 && px < columns && py >= 0 && py < rows) {
					screen.set(px, py, SKY, tone);
				}
			}
		}
	}
};

/** A shore or a wooded island as it lies in the picture. */
const shoreOf = (scene: IScene, thing: TPixelThing, foot: number): IShore => {
	const { columns, unit, options } = scene;
	const x = thing.x * columns;
	const tall = Math.max(thing.size * unit, 2);
	const side = thing.sort === "shore" ? (thing.x < 0.5 ? -1 : 1) : 0;
	const half = tall * (1.25 + chanceOf(seedOfThing(scene, thing), 3) * 0.4);

	return {
		from: side === 0 ? x - half : side < 0 ? -unit * 0.02 : x,
		to: side === 0 ? x + half : side < 0 ? x : columns + unit * 0.02,
		foot,
		tall,
		seed: seedOfThing(scene, thing),
		light: lightAt(scene, x),
		growth: options.pixelLand.growth,
		side,
		unit,
	};
};

const bankOf = (scene: IScene, thing: TPixelThing) => ({
	x: thing.x * scene.columns,
	y: thing.y * scene.rows,
	half: thing.size * scene.unit,
	seed: seedOfThing(scene, thing),
	unit: scene.unit,
	ruggedness: thing.roughness === null ? 1 : thing.roughness * 2,
});

const isShore = ({ sort, look }: TPixelThing) =>
	sort === "shore" || (sort === "island" && look === "wooded");

/** Where the things in the water make it shallow. */
const shoalsOf = (scene: IScene, standing: { thing: TPixelThing; foot: number }[]): TShoal[] => {
	const { rows, columns } = scene;

	return standing.flatMap(({ thing, foot }): TShoal[] => {
		if (isShore(thing)) {
			const shoalOf = thing.look === "headland" ? shoalOfHeadland : shoalOfShore;

			return [shoalOf(shoreOf(scene, thing, foot), columns)];
		}

		if (thing.sort === "bank") {
			const topAt = bankTopAt(bankOf(scene, thing), rows);
			const tops = Array.from({ length: columns }, (_, x) => topAt(x));
			const reach = Math.max((rows - scene.horizon) * 0.42, 1);

			return [(x, y) => 1 - (tops[x] - y) / reach];
		}

		return [];
	});
};

/** Whether there's land at a place by now, and not water or air. */
const groundIn = (scene: IScene) => {
	const { columns, rows, screen } = scene;
	const water = waterRampsOf(scene);

	return (px: number, py: number) => {
		if (px < 0 || py < 0 || px >= columns || py >= rows) {
			return false;
		}

		const ramp = screen.ramp[py * columns + px];

		return ramp !== SKY && !water.has(ramp);
	};
};

/** The trees that are drawn for somebody standing right among them. */
const isNearTree = (look: TPixelThing["look"]) => ["spruce", "young", "broad"].includes(look);

const RANGE_FORMS: Partial<Record<TPixelThing["look"], TRangeForm>> = {
	rocky: "crags",
	massif: "massif",
	summit: "summit",
};

/** What an alpine lake is made of, each painted with a brush for how far off it is. */
/** How many strokes a canoe's paddles make on its way ahead. */
const CANOE_STROKES = 5;

const paintScenery = (scene: IScene, thing: TPixelThing, layer: ILayer, foot: number): boolean => {
	const { columns, rows, unit, options } = scene;
	const x = Math.round(thing.x * columns);
	const seed = seedOfThing(scene, thing);
	const tall = Math.max(thing.size * unit, 2);
	const light = lightAt(scene, x);
	const depth = depthOf(scene, foot);

	if (thing.sort === "range" || thing.sort === "hills") {
		const long = { x, foot, tall, seed, depth, roughness: options.stray };

		if (thing.sort === "range") {
			const form = RANGE_FORMS[thing.look] ?? "ridge";
			const far = form === "massif" || form === "summit" ? 0.35 : 0.75;
			const turn = thing.isFlipped ? -1 : 1;
			paintRange(scene, { ...long, turn, depth: Math.min(depth * far, 0.4) }, form);
		} else {
			paintHill(
				scene,
				long,
				Math.max(unit * lerp(0.012, 0.03, clamp((depth - 0.36) / 0.14, 0, 1)), 2),
			);
		}

		return true;
	}

	const plain: TPen = (px, py, tone) => scene.screen.set(px, py, ...tone);
	const pen = layer.isWater ? mirrored(scene, plain, foot, 0.85) : plain;
	const brushWith = (own: TPen) =>
		brushOf(scene, thing.sort === "branch" ? 1 : Math.max(depth, 0.5), own);

	if (isShore(thing)) {
		const shore = shoreOf(scene, thing, foot);

		if (thing.look === "headland") {
			// Large as it is, it stands well off, and the air shows on it.
			const off = clamp(
				0.4 + ((foot - scene.horizon) / Math.max(rows - scene.horizon, 1)) * 0.9,
				0.3,
				1,
			);
			const { waterAt } = headlandLines(shore);
			const lines = Int16Array.from({ length: columns }, (_, at) => waterAt(at));
			paintHeadland(brushOf(scene, off, mirrored(scene, plain, lines, 0.85)), shore, columns);
		} else {
			paintShore(brushWith(pen), shore, columns);
		}

		return true;
	}

	if (thing.sort === "bank") {
		const { growth } = options.pixelLand;
		const isStony = thing.look === "stony";
		paintBank(brushWith(plain), bankOf(scene, thing), { columns, rows, growth, light, isStony });

		return true;
	}

	const side = thing.isFlipped ? -1 : 1;

	if (thing.sort === "rock") {
		const look: TRockLook =
			(["sharp", "rocky"] as const).find((one) => one === thing.look) ??
			(thing.look === "auto" ? "sharp" : "round");
		const isGround = groundIn(scene);

		for (let i = thing.count - 1; i >= 0; i--) {
			const size = i === 0 ? tall : tall * (0.3 + chanceOf(seed, i, 4) * 0.35);
			const at = Math.round((i % 2 ? 1 : -1) * Math.ceil(i / 2) * tall * 0.7);
			const own = { isGround, x: x + at, y: foot, tall: size, seed: seed + i, light, look, side };
			paintBoulder(brushWith(pen), own);
		}

		return true;
	}

	if (thing.sort === "reeds") {
		for (let i = 0; i < thing.count; i++) {
			const at = Math.round((chanceOf(seed, i, 1) - 0.5) * thing.count * tall * 0.9);
			const blades = Math.round(6 + tall * 0.9);
			const sway = swaying(scene.flow, 3, chanceOf(seed, i, 7)) * Math.min(tall * 0.12, 2);
			paintTuft(brushWith(pen), { x: x + at, y: foot, tall, seed: seed + i, blades, sway });
		}

		return true;
	}

	const isRooted = groundIn(scene)(clamp(x, 0, columns - 1), Math.min(foot + 1, rows - 1));
	const near = { x, y: foot, tall, seed, light };
	const soil = tonesAt(scene, 1, "ground");
	// By itself bark is the darkest of the ground's color; in one of its own it's all its tones.
	const lightest = thing.groundColor ? TONES - 1 : 2;
	const barkWith =
		(own: TPen): TBark =>
		(px, py, tone) =>
			own(px, py, soil(Math.min(tone, lightest)));

	if (thing.sort === "undergrowth") {
		const flowers = thing.flowers.map(({ amount, color }) => {
			const petal = color ? scene.palette.rampOfColor(color) : null;

			return {
				amount,
				bloom: (px: number, py: number, tone: number) =>
					plain(px, py, petal === null ? soil(tone) : [petal, tone]),
			};
		});
		paintUndergrowth(brushWith(plain), {
			...near,
			columns,
			rows,
			unit,
			flowers,
		});

		return true;
	}

	if (thing.sort === "trunk") {
		paintTrunk(brushWith(pen), near, { bark: barkWith(pen), moss: thing.moss, side, isRooted });

		return true;
	}

	if (thing.sort === "branch") {
		paintBranch(brushWith(plain), near, { bark: barkWith(plain), side });

		return true;
	}

	if (thing.sort === "tree" && isNearTree(thing.look)) {
		for (let i = 0; i < thing.count; i++) {
			// The rest of a row to either side of the first, some behind it and some before.
			const stray = (chanceOf(seed, i, 6) - 0.5) * tall * 0.3;
			const at = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * tall * 0.36 + stray;
			const size = i === 0 ? tall : tall * (0.38 + chanceOf(seed, i, 2) * 0.55);
			const one = {
				...near,
				x: Math.round(x + at),
				y: foot + Math.round((chanceOf(seed, i, 7) - 0.4) * tall * (i === 0 ? 0 : 0.12)),
				tall: size,
				seed: seed + i * 5,
			};

			if (thing.look === "spruce") {
				paintSpruce(brushWith(pen), one, isRooted);
			} else if (thing.look === "young") {
				paintYoungSpruce(brushWith(pen), one, isRooted);
			} else {
				paintBroadleaf(brushWith(pen), one, {
					bark: barkWith(pen),
					moss: thing.moss,
					side,
					isRooted,
				});
			}
		}

		return true;
	}

	if (thing.sort === "tree" && (thing.look === "fir" || thing.look === "tall")) {
		for (let i = 0; i < thing.count; i++) {
			const at = Math.round((i % 2 ? 1 : -1) * Math.ceil(i / 2) * tall * 0.3);
			const size = i === 0 ? tall : tall * (0.6 + chanceOf(seed, i, 2) * 0.35);
			const tree = {
				x: x + at,
				y: foot,
				tall: size,
				seed: seed + i,
				light,
				sun: thing.look === "tall" ? 0.25 : 0.5,
			};
			(thing.look === "fir" ? paintFir : paintTallPine)(brushWith(pen), tree);
		}

		return true;
	}

	if (thing.sort === "boat" && thing.look === "canoe") {
		const hull = thing.color ? scene.palette.rampOfColor(thing.color) : null;
		const of = (paint: TLandPaint) => tonesAt(scene, 1, paint);
		const [ground, water, rock, tree] = [of("ground"), of("water"), of("rock"), of("tree")];
		const own = (tone: number): TTone => (hull === null ? ground(tone + 1) : [hull, tone]);
		const pens = new Map<number, TPen>();
		const coats = [own, rock, water, tree];
		// It's paddled ahead a little, and drifts back while they rest, rocking all the while.
		const { flow } = scene;
		const ahead = Math.round((1 - Math.cos(TAU * flow)) * 0.5 * tall * 1.1);
		const stroke = flow < 0.5 ? mod(flow * 2 * CANOE_STROKES, 1) : 0;
		const tilt = swaying(flow, 5) * 0.012;
		const ride = tall > 8 ? Math.round(swaying(flow, 4) * 0.7) : 0;
		const { blades } = drawCanoe(
			(dx, up, { ink, tone, who = 0, isDry }) => {
				const tones: Record<TCanoeInk, () => TTone> = {
					hull: () => own(tone),
					inside: () => ground(tone),
					rim: () => ground(tone + 1),
					skin: () => ground(tone),
					hair: () => ground(tone - 1),
					wood: () => ground(tone),
					coat: () => coats[who % coats.length](tone),
				};
				// It heads a little away, so the far end lies higher up in the picture.
				const higher = Math.round(dx * (0.17 + tilt) + ahead * 0.17);
				const penAt = pens.get(higher) ?? mirrored(scene, plain, foot - higher, 0.85);
				pens.set(higher, penAt);
				(isDry ? plain : penAt)(x + (dx + ahead) * side, foot - higher - up - ride, tones[ink]());
			},
			{
				tall,
				people: thing.people,
				stroke,
				isLively: thing.crewMood === "lively",
				seed,
				flow,
			},
		);
		// What it leaves on the water while it goes ahead: strokes of light astern, and at the paddles.
		const lit = scene.palette.rampOf("water", 0);
		const ramps = waterRampsOf(scene);
		const speed = Math.max(Math.sin(TAU * flow), 0);
		const strokeAt = (dx: number, down: number, half: number) => {
			const y = foot - Math.round((dx + ahead) * 0.17) + down;

			for (let i = -half; i <= half; i++) {
				const px = x + (dx + ahead) * side + i;
				const isIn = px >= 0 && px < columns && y >= 0 && y < rows;

				if (isIn && lit !== null && ramps.has(scene.screen.ramp[y * columns + px])) {
					plain(px, y, [lit, 5]);
				}
			}
		};

		for (let i = 0; i < 6 && flow > 0; i++) {
			const reach = speed * 6 - i;

			if (reach > 0) {
				const astern = Math.round(-tall * (CANOE_LONG * 0.5 + 0.12 + i * 0.3));
				strokeAt(
					astern,
					1 + (i % 2) * (1 + (i >> 1)),
					Math.round(Math.min(reach, 1) * tall * 0.09),
				);
			}
		}

		for (const blade of flow > 0 && speed > 0 ? blades : []) {
			strokeAt(blade, 1, Math.max(Math.round(tall * 0.07), 1));
		}

		return true;
	}

	return false;
};

/** Paints a thing that stands on the land or in the water, with what it needs to stand on. */
const paintStanding = (scene: IScene, thing: TPixelThing, layer: ILayer, foot: number) => {
	if (paintScenery(scene, thing, layer, foot)) {
		return;
	}

	const { screen, columns, rows, unit, style, options } = scene;
	const { growth, snowCover, waterStir } = options.pixelLand;
	const x = Math.round(thing.x * columns);
	const depth = depthOf(scene, foot);
	// Darker than the ground it's on, to be told from it.
	const inks = inksAt(
		scene,
		thing.sort === "house" ? depth : Math.min(depth + 0.25, 1),
		thing.sort === "tree" || thing.sort === "island" ? "tree" : "ground",
	);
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
	const isTurned = thing.sort === "house" || thing.sort === "boat";
	const light = (isTurned ? restLightAt : lightAt)(scene, x) * (thing.isFlipped ? -1 : 1);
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
		const stand = foot - Math.max(heightAt(0) - 1, 0);
		const sprite = { tall, seed: own, light, snow };
		draw(put(x, stand), sprite);

		if (!isTower) {
			paintSmoke(scene, sprite, { x, stand, side: thing.isFlipped ? -1 : 1 });
		}

		return;
	}

	const draw = thing.look === "rowing" ? drawRowing : drawSail;

	for (let i = 0; i < thing.count; i++) {
		// The rest of a fleet to either side of the first, a little smaller.
		const at = Math.round((i % 2 ? 1 : -1) * Math.ceil(i / 2) * tall * 1.3);
		// They ride the waves, a pixel up and down.
		const ride = tall > 6 && waterStir > 0 ? Math.round(Math.sin(TAU * scene.flow * 4) * 0.8) : 0;
		draw(put(x + at, foot + (i % 2 ? -ride : ride)), {
			tall: tall * (i === 0 ? 1 : 0.8),
			seed: own + i,
			light,
			snow: 0,
		});
	}
};

type TFall = TPatternOptions["pixelLand"]["falls"][number];

/** Rain or snow, over everything. */
const paintFall = (scene: IScene, { id, sort: fall, amount: fallAmount }: TFall) => {
	const { screen, columns, rows, unit, hour, flow } = scene;
	const seed = scene.seed + throwOfId(id) * 977;
	const steps = screen.steps[SKY];
	const apart = Math.max(Math.round(unit / (10 + fallAmount * 22)), 3);
	// They come in over the top and go out at the foot, a whole number of times a turn.
	const [across, down] = [Math.ceil(columns / apart), Math.ceil(rows / apart)];
	const [lapX, lapY] = [across * apart, down * apart];

	for (let j = 0; j < down; j++) {
		for (let i = 0; i < across; i++) {
			const luck = chanceOf(seed, i, j + 4000);
			const laps = fall === "snow" ? (luck < 0.35 ? 2 : 1) : 9 + Math.floor(luck * 4);
			const y0 = Math.floor((j + chanceOf(seed, i, j + 3000)) * apart);
			const y = mod(y0 + Math.floor(flow * laps * lapY), lapY);
			const sway =
				fall === "snow"
					? (Math.sin(TAU * (flow * 3 + luck * 7)) - Math.sin(TAU * luck * 7)) * unit * 0.012
					: (y0 - y) / 2;
			const x = mod(Math.floor((i + chanceOf(seed, i, j + 2000)) * apart) + Math.round(sway), lapX);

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

	if (thing.sort === "range" || thing.sort === "hills") {
		return { thing, on: 0, foot: Math.min(wanted, scene.horizon) };
	}

	if (thing.sort === "branch") {
		return { thing, on: layers.length - 1, foot: wanted };
	}

	const on = layers.reduce((nearest, layer, i) => (layer.top[x] <= wanted ? i : nearest), -1);

	return on < 0 ? { thing, on: 0, foot: layers[0].top[x] } : { thing, on, foot: wanted };
};

/** An hour whose sky keeps its lightest color for the sun and the clouds. */
const skyUnder = (hour: IHour, steps: number): IHour => {
	const most = 1 - 0.66 / Math.max(steps, 1.4);

	return { ...hour, low: Math.min(hour.low, most), top: Math.min(hour.top, most) };
};

/** Where the land's light comes from: the first light there is, or whichever is up as a day goes by. */
const litFromOf = (lights: IScene["lights"], day: number, unit: number): IScene["litFrom"] => {
	const [first] = lights;

	if (!first) {
		return null;
	}

	const now = day > 0 ? lightColumn(lights, unit * 0.35) : first.x;

	return { rest: first.restX, now: now ?? first.x };
};

const PAINT_COLORS = { rock: "rockColor", tree: "treeColor", ground: "groundColor" } as const;

/** The colors a thing has of its own, and how far off it can be, in steps of haze. */
const colorsOfThing = (thing: TPixelThing) => {
	const isFar = ["range", "hills"].includes(thing.sort);
	const hazes = thing.sort === "peak" ? [0, 1, 2, 3] : isFar ? [1, 2, 3] : [0, 1, 2];
	const made = Object.values(PAINT_COLORS).map((key) => ({ color: thing[key], hazes }));
	const painted = [thing.color, ...thing.flowers.map(({ color }) => color)];

	return [...made, ...painted.map((color) => ({ color, hazes: [0] }))].flatMap(
		({ color, hazes: own }) => (color ? [{ color, hazes: own }] : []),
	);
};

/** The scene as a thing goes by it: with what it's made of, and how it is, where that's its own. */
const sceneFor = (scene: IScene, thing: TPixelThing): IScene => {
	const { options, palette } = scene;
	const { growth, snowCover, roughness } = thing;

	return {
		...scene,
		options: {
			...options,
			stray: roughness ?? options.stray,
			pixelLand: {
				...options.pixelLand,
				growth: growth ?? options.pixelLand.growth,
				snowCover: snowCover ?? options.pixelLand.snowCover,
			},
		},
		palette: {
			...palette,
			rampOf: (paint, haze) => {
				const own = paint in PAINT_COLORS ? thing[PAINT_COLORS[paint as "rock"]] : null;

				return own ? palette.rampOfColor(own, haze) : palette.rampOf(paint, haze);
			},
		},
	};
};

/** Everything there is to paint: the scene, its land from the back to the front, and its things. */
const setOut = (options: TPatternOptions) => {
	const { box, colors, seed, pixelLand } = options;
	const place = screenPlaceOf(box, options.size);
	const { columns, rows } = place;
	const unit = unitOf(columns, rows);
	const horizon = clamp(Math.round(pixelLand.horizon * rows), 1, Math.max(rows - 1, 1));
	const day = turnOf(pixelLand.dayShift);
	const rest = thingsIn(options);
	const hour = hourOf(day > 0 ? pixelLand.hour + day * 24 : pixelLand.hour);
	const palette = paletteOf(colors, pixelLand, hour, rest.flatMap(colorsOfThing));
	const screen = makeScreen(columns, rows, palette.ramps, pixelLand.ditherGrid);
	const things = thingsAtDay(rest, { rows, horizon, unit, hour: pixelLand.hour, day });
	const lights = [
		...things.filter((one) => one.sort === "sun"),
		...things.filter((one) => one.sort === "moon"),
	].map(({ id, x, y, size }) => ({
		restX: Math.round((rest.find((one) => one.id === id)?.x ?? 0.5) * columns),
		x: Math.round(x * columns),
		y: Math.round(y * rows),
		r: Math.max((size * unit) / 2, 1.2),
	}));
	const scene: IScene = {
		screen,
		columns,
		rows,
		unit,
		horizon,
		style: landStyleOf(options.variant),
		hour: skyUnder(hour, screen.steps[SKY]),
		options,
		seed,
		lights,
		litFrom: litFromOf(lights, day, unit),
		flow: turnOf(options.flowShift),
		day,
		bare: screen.level,
		hasOwnLand: colors.length >= OWN_LAND_FROM,
		palette,
		thingRamps: new Set(rest.flatMap(({ color }) => (color ? [palette.rampOfColor(color)] : []))),
		shoals: [],
	};
	const layers = LANDS[scene.style](scene, clamp(Math.round(options.count), 1, 8));
	const standing = things
		.filter((one) => !isInSky(one.sort))
		.map((thing) => standOn(scene, layers, thing))
		// A branch hangs before everything that stands.
		.sort(
			(a, b) =>
				a.on - b.on ||
				Number(a.thing.sort === "branch") - Number(b.thing.sort === "branch") ||
				a.foot - b.foot,
		);
	scene.shoals = shoalsOf(scene, standing);

	return { scene, place, palette, things, layers, standing };
};

/** How far down a picture each thing that stands in it has its foot, by its id. */
export const standsOf = (options: TPatternOptions): Map<string, number> => {
	const { scene, standing } = setOut(options);

	return new Map(standing.map(({ thing, foot }) => [thing.id, Math.min(foot / scene.rows, 1)]));
};

/** The picture, pixel by pixel: which of the colors each one has. */
export const paintPixelLand = (options: TPatternOptions) => {
	const { scene, place, palette, things, layers, standing } = setOut(options);
	const decks = options.pixelLand.cloudDecks.filter(({ cover }) => cover > 0);
	paintSky(scene);
	paintShooting(scene);
	scene.bare = scene.screen.level.slice();
	const inTurn = (sorts: TPixelThing["sort"][], paint: typeof paintSun) => {
		for (const thing of things) {
			if (sorts.includes(thing.sort)) {
				paint(scene, thing);
			}
		}
	};
	inTurn(["sun", "moon"], paintSun);
	const isLow = ({ sort, look }: TPixelThing) =>
		sort === "cloud" && ["low", "slope", "crest"].includes(look);
	const lows = things.filter(isLow);
	const painted = decks.map((deck) => {
		const heaps = overcastOf(scene, deck);
		paintOvercast(scene, heaps, deck);

		return heaps;
	});
	// Cloud lying low is of the nearest deck, or by itself under a clear sky.
	const heaps =
		lows.length > 0 ? (painted.at(-1) ?? overcastOf(scene, { id: "d1", layering: 0 })) : null;

	for (const thing of things) {
		if (thing.sort === "cloud" && !isLow(thing)) {
			paintCloud(scene, thing);
		}
	}

	layers.forEach((layer, i) => {
		layer.paint();
		const here = standing.filter(({ on }) => on === i);
		const isFar = ({ thing }: (typeof here)[number]) => ["range", "peak"].includes(thing.sort);
		const paintAll = (some: typeof here) => {
			for (const { thing, foot } of some) {
				paintStanding(sceneFor(scene, thing), thing, layer, foot);
			}
		};

		if (i > 0 || !heaps) {
			paintAll(here);

			return;
		}

		// Low cloud lies on the mountains, behind the hills.
		const { screen, columns, horizon } = scene;
		const sky = { ramp: screen.ramp.slice(), level: screen.level.slice() };
		paintAll(here.filter(isFar));
		const tops = Int16Array.from({ length: columns }, (_, x) => {
			let row = 0;

			for (let at = x; row < horizon; row++, at += columns) {
				if (screen.ramp[at] !== sky.ramp[at] || screen.level[at] !== sky.level[at]) {
					break;
				}
			}

			return row;
		});

		for (const thing of lows) {
			const cloud = {
				x: thing.x * scene.columns,
				y: thing.y * scene.rows,
				wide: thing.size * scene.unit,
				seed: seedOfThing(scene, thing),
			};

			if (thing.look === "slope") {
				paintSlopeCloud(scene, { ...cloud, side: thing.isFlipped ? -1 : 1 });
			} else if (thing.look === "crest") {
				paintCrestCloud(scene, heaps, cloud, tops);
			} else {
				paintLowCloud(scene, heaps, cloud);
			}
		}

		paintAll(here.filter((one) => !isFar(one)));
	});
	inTurn(["birds"], paintBirds);

	for (const fall of options.pixelLand.falls) {
		if (fall.sort !== "none" && fall.amount > 0) {
			paintFall(scene, fall);
		}
	}

	return { pixels: scene.screen.resolved(), place, palette };
};

export const pixelLandIn = (options: TPatternOptions): IPatternMade => {
	const group = makeGroup("Pixel land");
	const { pixels, place, palette } = paintPixelLand(options);
	const { colors } = palette;
	const [sky, land, ...paints] = palette.ramps;
	// The sky's under the land's, each from dark to light: what's dithered over what.
	const order = [...new Set([...sky, ...land, ...paints.flat()])];
	// What's left over the first row is as most of that row is.
	const first = new Map<number, number>();

	for (let x = 0; x < place.columns; x++) {
		first.set(pixels[x], (first.get(pixels[x]) ?? 0) + 1);
	}

	const [[most]] = [...first].sort((a, b) => b[1] - a[1]);
	const backdrop = backdropOf({ ...options, colors: [colors[most]] }, group.id);

	return {
		shapes: [
			backdrop,
			...shapesOfPixels(pixels, place, order, { box: options.box, colors }, group.id),
		],
		groups: [group],
	};
};
