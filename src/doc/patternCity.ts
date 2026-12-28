import { TAU, type TVec } from "#/lib/math";

import { makeGroup } from "./makers";
import { builtCityOf, type IBuiltCity } from "./patternCityBuilt";
import { cloudsOver, type ICloud } from "./patternCityClouds";
import { cityColorsOf } from "./patternCityColors";
import { cityLightAt } from "./patternCityLight";
import type { IPlot } from "./patternCityPlan";
import {
	beaconPart,
	cloudPart,
	facePart,
	type ICityPart,
	LEVEL,
	lampPart,
	newCitySheet,
	PART,
	paintedLayer,
	type TCitySheet,
	vehiclePart,
	windowPart,
} from "./patternCitySheet";
import { dealtOf } from "./patternCityThings";
import { BODIES, boatAt, carsOn, type ICar, type TBody } from "./patternCityTraffic";
import type { IGlint, ILakeGlints } from "./patternCityWater";
import { faceOf, type IFace, type IHorizonPart, newHorizon } from "./patternHorizon";
import { patternStrokeOf } from "./patternMarks";
import {
	backdropOf,
	type IPatternMade,
	middleOf,
	type TPatternOptions,
	throwOfId,
	withinBox,
} from "./patternParts";

/**
 * Isometric city: a city seen from above at an angle, from edge to edge. What stands still is
 * built once (`patternCityBuilt.ts`) and kept; here it takes its colors by the hour, its windows
 * their light, and what moves is put where it is at this moment: cars, boats, glints and clouds
 * (`patternCityTraffic.ts`, `patternCityClouds.ts`). So a frame of a loop makes only what's
 * another in it, and with nothing moving it's the still picture by the same way.
 */

/** How much more than usual, and less, a window is lit as the flow goes round. */
const FLICKER = 0.55;
/** How often a beacon grows and shrinks in one turn of the flow. */
const BLINKS = 3;
/** The shades cars come in, as buildings have them: none as dark as the lowest houses. */
const CAR_SHARES = [0.2, 0.2 + 0.8 / 3, 0.2 + 1.6 / 3, 1];
/** What drives, among what goes by. */
const DRIVEN: TBody[] = ["cars", "buses"];

export const isometricCityIn = (options: TPatternOptions): IPatternMade => {
	const { box, seed, city } = options;
	const built = builtCityOf(options);
	const group = makeGroup("Isometric city");
	const light = cityLightAt(city.hour);
	const colors = cityColorsOf(options, light);
	const flow = ((options.flowShift % 1) + 1) % 1;
	const lines = options.hasLines
		? patternStrokeOf(options, { kind: "solid", color: options.lineColor ?? colors.ground })
		: null;
	const moving = newCitySheet();
	const shadows =
		city.shadowStrength > 0 ? built.shadowsAt(Math.round(light.shadowLength * 1000) / 1000) : null;

	lightWindows(moving, built, city.lights, light.windows, flow);
	lightBeacons(moving, built, city.lights, flow);
	layRipples(moving, built, box, flow);
	layGlints(moving, built.glints, box, flow);
	const cars = carsIn(built, options, flow);

	if (cars.length > 0) {
		keepRoomForCars(moving, city.traffic);
	}

	for (const front of nearestFirst(built, cars)) {
		drawCars(moving, built, box, front, light.night, city.traffic);
	}

	if (shadows) {
		layCarShadows(moving, built, box, cars, shadows.ground, light.shadowLength);
	}

	const boats = sortsOf(city.traffic, ["boats"]);

	for (const boat of built.boats) {
		if (boat.from < totalOf(boats)) {
			drawBoat(moving, built, box, boatAt(boat, flow), sortOf(boats, boat.deal));
		}
	}

	const within = (outlines: TVec[][]) =>
		outlines.map((outline) => withinBox(outline, box)).filter((outline) => outline.length > 2);
	// A cloud's shadow falls well below it, over whatever is there.
	const drop: TVec = [light.shadowLength * 0.05, 0.17].map(
		(share) => share * Math.min(box.maxX - box.minX, box.maxY - box.minY),
	) as TVec;
	const skies = city.clouds.map(({ id, amount, size }) =>
		cloudsOver(box, { seed: seed + throwOfId(id) * 977, amount, size, flow }),
	);
	const shadowsOf = (clouds: ICloud[]) =>
		clouds.map(({ outline }) => outline.map(([x, y]): TVec => [x + drop[0], y + drop[1]]));
	skies.forEach((clouds, at) => {
		moving.put(LEVEL.sky, PART.cloudShadow, within(shadowsOf(clouds)));
		const level = LEVEL.sky + 1 + at * 2;
		moving.put(level, cloudPart(at, "light"), within(clouds.map(({ outline }) => outline)));
		moving.put(level + 1, cloudPart(at, "shade"), within(clouds.map(({ shade }) => shade)));
	});

	const layers = [
		...built.layers,
		...(shadows?.layers ?? []),
		...moving.layers("m", middleOf(box)),
	].sort((one, other) => one.level - other.level);

	return {
		shapes: [
			{ ...backdropOf({ box, colors: [colors.ground] }, group.id), name: "Streets" },
			...layers.map((layer) => paintedLayer(layer, colors, group.id, lines)),
		],
		groups: [group],
	};
};

type TCity = TPatternOptions["city"];

/** Those of a list that are of some kinds, each with its place in the whole list. */
const sortsOf = <T extends { id: string; kind: string; amount: number }>(
	items: T[],
	kinds: T["kind"][],
) => items.flatMap((item, at) => (kinds.includes(item.kind) ? [{ ...item, at }] : []));

type TSorts = { id: string; amount: number; at: number }[];

const totalOf = (items: TSorts) =>
	Math.min(
		items.reduce((sum, { amount }) => sum + amount, 0),
		1,
	);

/** Which of them something is that was dealt a number from 0 to 1: its place in the whole list. */
const sortOf = (items: TSorts, deal: number) =>
	items[dealtOf(items, ({ amount }) => amount, deal)]?.at ?? 0;

/** Lights the windows that have a light on, each going on and off in its own time. */
const lightWindows = (
	sheet: TCitySheet,
	{ windows }: IBuiltCity,
	lights: TCity["lights"],
	atThisHour: number,
	flow: number,
) => {
	const sorts = sortsOf(lights, ["windows"]);
	const lit = totalOf(sorts) * atThisHour;
	// What can be seen of each is all there is of it, so they lie over every building at once.
	const halves = new Map<number, TVec[][]>(sorts.map(({ at }) => [at, []]));
	const wholes = new Map<number, TVec[][]>(sorts.map(({ at }) => [at, []]));
	const inWater = new Map<number, TVec[][]>(sorts.map(({ at }) => [at, []]));

	for (const { loops, inWater: mirrored, litFrom, turn, deal } of sorts.length > 0 ? windows : []) {
		const here = lit * (1 + FLICKER * Math.sin(TAU * (flow + turn)));
		const over = here - litFrom;

		if (over > 0) {
			// It comes on by way of half its light.
			(over < lit * 0.03 ? halves : wholes).get(sortOf(sorts, deal))?.push(...loops);
			inWater.get(sortOf(sorts, deal))?.push(...mirrored);
		}
	}

	for (const { at } of sorts) {
		sheet.put(LEVEL.window, windowPart(at, 0.5), halves.get(at) ?? []);
		sheet.put(LEVEL.window, windowPart(at, 1), wholes.get(at) ?? []);
		sheet.put(LEVEL.water + 0.007, windowPart(at, 0.55), inWater.get(at) ?? []);
	}
};

/** Lights the beacons on the tallest roofs, each growing and shrinking slowly in its own time. */
const lightBeacons = (
	sheet: TCitySheet,
	{ tips }: IBuiltCity,
	lights: TCity["lights"],
	flow: number,
) => {
	const sorts = sortsOf(lights, ["beacons"]);

	for (const { at } of sorts) {
		sheet.put(LEVEL.beacon, beaconPart(at, 0.22), []);
		sheet.put(LEVEL.beacon + 0.1, beaconPart(at, 1), []);
	}

	for (const { at: middle, light, glow, rank, turn, deal } of sorts.length > 0 ? tips : []) {
		if (rank >= totalOf(sorts)) {
			continue;
		}

		const at = sortOf(sorts, deal);
		const large = 0.72 + 0.28 * Math.sin(TAU * (flow * BLINKS + turn));
		const grown = (loops: TVec[][]) =>
			loops.map((loop) =>
				loop.map(
					([x, y]): TVec => [
						middle[0] + (x - middle[0]) * large,
						middle[1] + (y - middle[1]) * large,
					],
				),
			);
		sheet.put(LEVEL.beacon, beaconPart(at, 0.22), grown(glow));
		sheet.put(LEVEL.beacon + 0.1, beaconPart(at, 1), grown(light));
	}
};

/** An outline on the plan as one on the page, cut off at the picture's edges. */
const layFlat = (
	sheet: TCitySheet,
	{ view }: IBuiltCity,
	box: TPatternOptions["box"],
	level: number,
	part: ICityPart,
	corners: TVec[],
) => {
	const outline = withinBox(
		corners.map(([i, j]) => view.at(i, j)),
		box,
	);

	if (outline.length > 2) {
		sheet.put(level, part, [outline]);
	}
};

const cornersOf = ({ i0, i1, j0, j1 }: IPlot): TVec[] => [
	[i0, j0],
	[i1, j0],
	[i1, j1],
	[i0, j1],
];

/** The glints on the water, each growing and shrinking from its middle. */
const layRipples = (
	sheet: TCitySheet,
	built: IBuiltCity,
	box: TPatternOptions["box"],
	flow: number,
) => {
	for (const { i, j, long, turn } of built.ripples) {
		const half = (long / 2) * (0.55 + 0.45 * Math.sin(TAU * (flow * 2 + turn)));

		if (half > 0.02) {
			const plot = { i0: i - half, i1: i + half, j0: j, j1: j + 0.05 };
			layFlat(sheet, built, box, LEVEL.water + 0.01, PART.ripple, cornersOf(plot));
		}
	}
};

/** The strokes of light and of open water on the lakes, each growing and shrinking from its middle. */
const layGlints = (
	sheet: TCitySheet,
	{ breaks, morning, evening, lamps }: ILakeGlints,
	box: TPatternOptions["box"],
	flow: number,
) => {
	const strokes = (glints: IGlint[]) =>
		glints
			.map(({ x, y, half, thin, turn }) => {
				const long = half * (0.74 + 0.26 * Math.sin(TAU * (flow * 3 + turn)));

				return withinBox(
					[
						[x - long, y],
						[x - long * 0.3, y - thin],
						[x + long * 0.4, y - thin * 0.8],
						[x + long, y],
						[x + long * 0.3, y + thin],
						[x - long * 0.4, y + thin * 0.8],
					],
					box,
				);
			})
			.filter((outline) => outline.length > 2);
	sheet.put(LEVEL.water + 0.008, PART.water, strokes(breaks));
	sheet.put(LEVEL.water + 0.012, PART.morning, strokes(morning));
	sheet.put(LEVEL.water + 0.012, PART.evening, strokes(evening));

	for (const { at, glints } of lamps) {
		sheet.put(LEVEL.water + 0.011, lampPart(at, true), strokes(glints));
	}
};

const carsIn = (built: IBuiltCity, options: TPatternOptions, flow: number): ICar[] => {
	const { seed, city } = options;
	const amount = totalOf(sortsOf(city.traffic, DRIVEN));

	if (amount === 0 || BODIES.cars.width * built.view.halfWidth < built.unit * 3) {
		return [];
	}

	const { minX, maxX, minY, maxY } = options.box;
	const room = built.view.halfWidth;
	const isInSight = ({ i, j }: ICar) => {
		const [x, y] = built.view.at(i, j);

		return x > minX - room && x < maxX + room && y > minY - room && y < maxY + room;
	};

	return built.roads
		.flatMap((road) =>
			carsOn(road, {
				seed,
				flow,
				share: amount * (road.isAvenue ? 1 : 0.6),
				blockSize: city.blockSize,
			}),
		)
		.filter(isInSight);
};

/** Every shape cars can come to, so one is there still when no car is of that shade. */
const keepRoomForCars = (sheet: TCitySheet, traffic: TCity["traffic"]) => {
	for (const { at, color } of sortsOf(traffic, DRIVEN)) {
		for (const facing of ["light", "shade", "up"] as const) {
			if (color !== null) {
				sheet.put(LEVEL.traffic, vehiclePart(at, facing), []);
			}
		}

		if (color !== null) {
			sheet.put(LEVEL.traffic + 0.05, vehiclePart(at, "up"), []);
		}
	}

	for (const share of CAR_SHARES) {
		for (const facing of ["light", "shade", "up"] as const) {
			sheet.put(LEVEL.traffic, facePart(share, facing), []);
		}

		sheet.put(LEVEL.traffic + 0.05, facePart(share, "up"), []);
	}

	sheet.put(LEVEL.traffic + 0.05, PART.glass, []);
	sheet.put(LEVEL.lamp + 0.02, PART.beam, []);
	sheet.put(LEVEL.shadow, PART.shadow, []);
};

/** How far from its middle the longest of what drives reaches along the plan, and to its sides. */
const CAR_REACH = BODIES.buses.length / 2;
const CAR_ASIDE = BODIES.buses.width / 2;

interface IFrontOfCars {
	front: IHorizonPart;
	cars: ICar[];
}

/** Cars by what stands in front of them, the nearest first. */
const nearestFirst = (built: IBuiltCity, cars: ICar[]): IFrontOfCars[] => {
	const lots = new Map<IHorizonPart, ICar[]>();

	for (const car of cars) {
		// What's in front of its far end is in front of all of it.
		const front = built.frontOf(
			car.i - (Math.abs(car.heading[0]) > 0.7 ? CAR_REACH : CAR_ASIDE),
			car.j - (Math.abs(car.heading[1]) > 0.7 ? CAR_REACH : CAR_ASIDE),
		);

		if (front) {
			lots.set(front, [...(lots.get(front) ?? []), car]);
		}
	}

	return [...lots].map(([front, own]) => ({
		front,
		cars: own.sort((one, other) => other.i + other.j - one.i - one.j),
	}));
};

/** Something with upright sides standing on the plan, by its corners on the ground, clockwise from above. */
interface IBlock {
	corners: TVec[];
	z0: number;
	z1: number;
}

/** Its sides that can be seen, each with whether it looks to the left, and its top. */
const facesOfBlock = ({ view }: IBuiltCity, { corners, z0, z1 }: IBlock) => {
	const sides: { face: IFace; looksLeft: boolean }[] = [];
	corners.forEach(([i, j], k) => {
		const [nextI, nextJ] = corners[(k + 1) % corners.length];
		const out: TVec = [nextJ - j, i - nextI];

		if (out[0] + out[1] > 1e-6) {
			sides.push({
				looksLeft: out[1] > out[0],
				face: faceOf([
					view.at(i, j, z0),
					view.at(i, j, z1),
					view.at(nextI, nextJ, z1),
					view.at(nextI, nextJ, z0),
				]),
			});
		}
	});

	return { sides, top: faceOf(corners.map(([i, j]) => view.at(i, j, z1))) };
};

/** An outline given along a heading and to its right, laid on the plan about a place. */
const laidAlong = ({ i, j, heading: [hi, hj] }: Pick<ICar, "i" | "j" | "heading">, spots: TVec[]) =>
	spots.map(([along, aside]): TVec => [i + along * hi - aside * hj, j + along * hj + aside * hi]);

const rectangle = (from: number, to: number, wide: number): TVec[] => [
	[from, -wide / 2],
	[to, -wide / 2],
	[to, wide / 2],
	[from, wide / 2],
];

/** Puts what's seen of a face, over what stands in front of it, on the sheet. */
const seerOf =
	(sheet: TCitySheet, box: TPatternOptions["box"], horizon: ReturnType<typeof newHorizon>) =>
	(level: number, part: ICityPart, face: IFace) => {
		const pieces = horizon
			.seenOf(face)
			.map((piece) => (piece.some(([, y]) => y < box.minY) ? withinBox(piece, box) : piece))
			.filter((piece) => piece.length > 2);

		if (pieces.length > 0) {
			sheet.put(level, part, pieces);
		}
	};

const drawCars = (
	sheet: TCitySheet,
	built: IBuiltCity,
	box: TPatternOptions["box"],
	{ front, cars }: IFrontOfCars,
	night: number,
	traffic: TCity["traffic"],
) => {
	const horizon = newHorizon(box, front);
	const see = seerOf(sheet, box, horizon);
	const hasCabin = BODIES.cars.width * built.view.halfWidth > built.unit * 4;
	const sorts = sortsOf(traffic, DRIVEN);

	for (const car of cars) {
		const share = CAR_SHARES[Math.round(car.shade * (CAR_SHARES.length - 1))];
		const at = sortOf(sorts, car.deal);
		const { kind, color } = traffic[at];
		const { length, width, height, cabin: over } = BODIES[kind === "buses" ? "buses" : "cars"];
		const painted = (facing: "light" | "shade" | "up") =>
			color === null ? facePart(share, facing) : vehiclePart(at, facing);
		const body = facesOfBlock(built, {
			corners: laidAlong(car, rectangle(-length / 2, length / 2, width)),
			z0: 0.02,
			z1: height,
		});

		for (const { face, looksLeft } of body.sides) {
			see(LEVEL.traffic, painted(looksLeft ? "light" : "shade"), face);
		}

		see(LEVEL.traffic, painted("up"), body.top);

		if (hasCabin) {
			const cabin = facesOfBlock(built, {
				corners: laidAlong(car, rectangle(length * over.from, length * over.to, width * 0.82)),
				z0: height,
				z1: over.height,
			});

			for (const { face } of cabin.sides) {
				see(LEVEL.traffic + 0.05, PART.glass, face);
			}

			see(LEVEL.traffic + 0.05, painted("up"), cabin.top);

			for (const { face } of cabin.sides) {
				horizon.cover(face);
			}

			horizon.cover(cabin.top);
		}

		for (const { face } of body.sides) {
			horizon.cover(face);
		}

		horizon.cover(body.top);

		if (night > 0.25) {
			layFlat(
				sheet,
				built,
				box,
				LEVEL.lamp + 0.02,
				PART.beam,
				laidAlong(car, [
					[length / 2, -width * 0.35],
					[length / 2 + 0.42, -width * 0.8],
					[length / 2 + 0.42, width * 0.8],
					[length / 2, width * 0.35],
				]),
			);
		}
	}
};

/** What's left of a plot with others taken out of it. */
const without = (plot: IPlot, taken: IPlot[]): IPlot[] =>
	taken.reduce<IPlot[]>(
		(left, { i0, i1, j0, j1 }) =>
			left.flatMap((one) => {
				if (i0 >= one.i1 || i1 <= one.i0 || j0 >= one.j1 || j1 <= one.j0) {
					return [one];
				}

				const [from, to] = [Math.max(one.j0, j0), Math.min(one.j1, j1)];

				return [
					{ ...one, j1: from },
					{ ...one, j0: to },
					{ ...one, i1: i0, j0: from, j1: to },
					{ ...one, i0: i1, j0: from, j1: to },
				].filter((part) => part.i1 - part.i0 > 1e-3 && part.j1 - part.j0 > 1e-3);
			}),
		[plot],
	);

/** Looks up which of many plots come near a small one, by the cells they lie in. */
const byCell = (plots: IPlot[]) => {
	const cells = new Map<string, IPlot[]>();
	const keysOf = ({ i0, i1, j0, j1 }: IPlot) => {
		const keys: string[] = [];

		for (let i = Math.floor(i0); i <= Math.floor(i1); i++) {
			for (let j = Math.floor(j0); j <= Math.floor(j1); j++) {
				keys.push(`${i}|${j}`);
			}
		}

		return keys;
	};

	for (const plot of plots) {
		for (const key of keysOf(plot)) {
			const own = cells.get(key);

			if (own) {
				own.push(plot);
			} else {
				cells.set(key, [plot]);
			}
		}
	}

	return (plot: IPlot) => [...new Set(keysOf(plot).flatMap((key) => cells.get(key) ?? []))];
};

/** By the shade on the ground, which stays as it is while the light does, what's near a plot in it. */
const shadeNear = new WeakMap<IPlot[], ReturnType<typeof byCell>>();

/** The cars' own shadows, where the houses don't leave the street in shade already. */
const layCarShadows = (
	sheet: TCitySheet,
	built: IBuiltCity,
	box: TPatternOptions["box"],
	cars: ICar[],
	ground: IPlot[],
	length: number,
) => {
	if (built.view.halfWidth * 0.1 < built.unit * 1.5) {
		return;
	}

	const shaded = shadeNear.get(ground) ?? byCell(ground);
	shadeNear.set(ground, shaded);
	const { width, length: long } = BODIES.cars;

	for (const { i, j, heading } of cars) {
		const [along, down] = heading.map((share) => (width + (long - width) * Math.abs(share)) / 2);
		const reach = 0.14 * length;
		const plot = {
			i0: i - along + Math.min(reach, 0),
			i1: i + along + Math.max(reach, 0),
			j0: j - down,
			j1: j + down,
		};

		for (const part of without(plot, shaded(plot))) {
			layFlat(sheet, built, box, LEVEL.shadow, PART.shadow, cornersOf(part));
		}
	}
};

/** A boat: its hull, a sail out to one side, and what it leaves on the water behind it. */
const drawBoat = (
	sheet: TCitySheet,
	built: IBuiltCity,
	box: TPatternOptions["box"],
	boat: ReturnType<typeof boatAt>,
	sort: number,
) => {
	const front = built.frontOf(boat.i, boat.j);

	if (!front) {
		return;
	}

	const { view } = built;
	const horizon = newHorizon(box, front);
	const see = seerOf(sheet, box, horizon);
	const hull = facesOfBlock(built, {
		corners: laidAlong(boat, [
			[-0.27, -0.09],
			[0.08, -0.11],
			[0.33, 0],
			[0.08, 0.11],
			[-0.27, 0.09],
		]),
		z0: 0,
		z1: 0.09,
	});

	for (const { face } of hull.sides) {
		see(LEVEL.traffic, PART.hull, face);
	}

	see(LEVEL.traffic, vehiclePart(sort, "shade"), hull.top);
	const [mast, boom, bow] = laidAlong(boat, [
		[0.06, 0],
		[-0.27, 0.13],
		[0.3, 0.01],
	]);
	const head = view.at(...mast, 0.92);
	const foot = view.at(...mast, 0.15);
	see(LEVEL.traffic + 0.1, vehiclePart(sort, "up"), faceOf([head, foot, view.at(...boom, 0.17)]));
	see(
		LEVEL.traffic + 0.1,
		vehiclePart(sort, "shade"),
		faceOf([view.at(...mast, 0.8), foot, view.at(...bow, 0.13)]),
	);

	for (const side of [-1, 1]) {
		const wake = laidAlong(boat, [
			[-0.27, side * 0.07],
			[-0.27, side * 0.1],
			[-1, side * 0.3],
			[-1, side * 0.28],
		]);
		layFlat(sheet, built, box, LEVEL.water + 0.015, PART.ripple, wake);
	}
};
