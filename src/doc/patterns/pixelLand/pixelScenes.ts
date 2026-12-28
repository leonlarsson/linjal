import { clamp } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { thingsIn } from "./pixelDealt";
import { hourOf, type IHour } from "./pixelHours";
import { LANDS } from "./pixelLands";
import { paletteOf } from "./pixelPaints";
import { type ILayer, type IScene } from "./pixelScene";
import { shoalsOf } from "./pixelScenery";
import { makeScreen, OWN_LAND_FROM, SKY, screenPlaceOf } from "./pixelScreen";
import { isInSky, landStyleOf, type TPixelThing, unitOf } from "./pixelThings";
import { lightColumn, thingsAtDay, turnOf } from "./pixelTime";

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

const litFromOf = (lights: IScene["lights"], day: number, unit: number): IScene["litFrom"] => {
	const [first] = lights;

	if (!first) {
		return null;
	}

	const now = day > 0 ? lightColumn(lights, unit * 0.35) : first.x;

	return { rest: first.restX, now: now ?? first.x };
};

const PAINT_COLORS = { rock: "rockColor", tree: "treeColor", ground: "groundColor" } as const;

const colorsOfThing = (thing: TPixelThing) => {
	const isFar = ["range", "hills"].includes(thing.sort);
	const hazes = thing.sort === "peak" ? [0, 1, 2, 3] : isFar ? [1, 2, 3] : [0, 1, 2];
	const made = Object.values(PAINT_COLORS).map((key) => ({ color: thing[key], hazes }));
	const painted = [thing.color, ...thing.flowers.map(({ color }) => color)];

	return [...made, ...painted.map((color) => ({ color, hazes: [0] }))].flatMap(
		({ color, hazes: own }) => (color ? [{ color, hazes: own }] : []),
	);
};

export const sceneFor = (scene: IScene, thing: TPixelThing): IScene => {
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

export const setOut = (options: TPattern) => {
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
export const standsOf = (options: TPattern): Map<string, number> => {
	const { scene, standing } = setOut(options);

	return new Map(standing.map(({ thing, foot }) => [thing.id, Math.min(foot / scene.rows, 1)]));
};
