import { clamp, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import { smoothly } from "./patternCityLight";
import type { TPatternOptions } from "./patternParts";

/**
 * The plan of an Isometric city: where its streets run, how high it stands at each place, and
 * which blocks are parks or water. All of it is laid out in plots from the middle of the picture,
 * `i` down to the right and `j` down to the left, and every block and plot throws its own numbers
 * by where it is. So a wider picture shows more of the same city, and what someone puts in one
 * place changes nothing in another.
 */

export type TCity = TPatternOptions["city"];
export type TCityPlace = TCity["places"][number];
/** What a city's blocks are built up as. */
export type TCityStyle = Exclude<TCityPlace["style"], "city">;

/** A stretch of the plan, from one corner to the other. */
export interface IPlot {
	i0: number;
	j0: number;
	i1: number;
	j1: number;
}

/** What's laid along one way of the plan: a block, or the street after it. */
export interface ITrack {
	from: number;
	to: number;
	/** Which block it is, counted from the middle one, or the block before it. */
	index: number;
	isStreet: boolean;
	isAvenue: boolean;
}

/** How a city is seen: what a plot measures on the page. */
export interface ICityView {
	/** Half a plot's width and height on the page, and how far up one of its heights goes. */
	halfWidth: number;
	halfHeight: number;
	rise: number;
	middle: TVec;
	at: (i: number, j: number, z?: number) => TVec;
	/** Where on the plan a place on the page is, at the ground. */
	planAt: (x: number, y: number) => TVec;
}

export const cityViewOf = ({ box, size, city }: Pick<TPatternOptions, "box" | "size" | "city">) => {
	const halfWidth = size / 2;
	const halfHeight = halfWidth * city.tilt;
	// As high as a cube is that's a plot wide, seen from as far over it as the plots say.
	const rise = halfWidth * Math.sqrt(2 * (1 - city.tilt * city.tilt));
	const middle: TVec = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	const view: ICityView = {
		halfWidth,
		halfHeight,
		rise,
		middle,
		at: (i, j, z = 0) => [
			middle[0] + (i - j) * halfWidth,
			middle[1] + (i + j) * halfHeight - z * rise,
		],
		planAt: (x, y) => {
			const across = (x - middle[0]) / halfWidth;
			const down = (y - middle[1]) / halfHeight;

			return [(across + down) / 2, (down - across) / 2];
		},
	};

	return view;
};

/** How many plots high the highest tower someone can put down is. */
const TOWER = 13;

export interface ICitySize {
	width: number;
	height: number;
}

export interface ICityHeights {
	/** How far up the page one plot of height goes. */
	rise: number;
	/** How high the tallest houses stand and the highest thing of all, in plots. */
	tallest: number;
	highest: number;
	/** How high a tower someone put down stands. */
	towerHeight: (place: Pick<TCityPlace, "height" | "y">) => number;
	/** How high houses usually stand where the city has grown so far. */
	usualHeight: (growth: number) => number;
}

/** How high a city stands in a picture of a size: close up it's lower, so its top is still in it. */
export const cityHeightsOf = (
	{ city, height, size }: Pick<TPatternOptions, "city" | "height" | "size">,
	picture: ICitySize,
): ICityHeights => {
	const rise = (size / 2) * Math.sqrt(2 * (1 - city.tilt * city.tilt));
	const wanted = lerp(1.2, 20, height ** 1.25);
	const towerHeight = (place: Pick<TCityPlace, "height">) => 0.6 + Math.abs(place.height) * TOWER;
	const highest = Math.max(
		wanted + 2,
		...city.places.map((place) => (place.kind === "tower" ? towerHeight(place) + 1 : 0)),
	);
	const lowered = Math.min(1, (picture.height * 0.72) / rise / highest);
	const tallest = Math.max(wanted * lowered, 1);

	return {
		rise,
		tallest,
		highest: highest * lowered,
		// Its top stays in the picture too, wherever it stands, but for one at the very back.
		towerHeight: (place) =>
			Math.min(
				towerHeight(place) * lowered,
				Math.max(((place.y - 0.03) * picture.height) / rise, 2.5 * lowered),
			),
		usualHeight: (growth) => 0.42 + tallest * growth ** 1.7,
	};
};

/** A source of numbers of its own for each place of the plan, whatever else is drawn. */
export const ownRandom = (seed: number, a: number, b: number, salt: number) => {
	let hash = Math.imul(seed + 1, 0x9e3779b1) ^ Math.imul(a + 0x7f4a, 0x85ebca6b);
	hash = Math.imul(hash ^ (hash >>> 15), 0xc2b2ae35) ^ Math.imul(b + 0x3c6e, 0x27d4eb2f);
	hash = Math.imul(hash ^ (hash >>> 13), 0x165667b1) ^ Math.imul(salt + 17, 0x9e3779b1);

	return seededRandom((hash ^ (hash >>> 16)) >>> 0);
};

/** How many blocks it is from one avenue to the next. */
const AVENUE_EVERY = 3;

/** The blocks and streets along one way of the plan, as far as they reach between two places. */
export const tracksOf = (
	{ seed, city }: Pick<TPatternOptions, "seed" | "city">,
	way: number,
	from: number,
	to: number,
): ITrack[] => {
	const plotsOf = (index: number) => {
		const random = ownRandom(seed, index, way, 1);

		return Math.max(Math.round(city.blockSize * (0.7 + random() * 0.6)), 2);
	};
	const isAvenueAfter = (index: number) => (index + way + 300) % AVENUE_EVERY === 0;
	const streetAfter = (index: number) => city.streetWidth * (isAvenueAfter(index) ? 1.15 : 0.5);
	const pairAt = (index: number, at: number): ITrack[] => {
		const end = at + plotsOf(index);

		return [
			{ from: at, to: end, index, isStreet: false, isAvenue: false },
			{
				from: end,
				to: end + streetAfter(index),
				index,
				isStreet: true,
				isAvenue: isAvenueAfter(index),
			},
		];
	};
	const tracks: ITrack[] = [];
	// The middle block starts a little off the middle, so no city has a crossing in its very center.
	const start = -plotsOf(0) * (0.25 + ownRandom(seed, 0, way, 2)() * 0.5);

	for (let index = 0, at = start; at < to; index++) {
		const pair = pairAt(index, at);
		tracks.push(...pair);
		at = pair[1].to;
	}

	for (let index = -1, at = start; at > from; index--) {
		at -= plotsOf(index) + streetAfter(index);
		tracks.unshift(...pairAt(index, at));
	}

	return tracks.filter((track) => track.to > from && track.from < to);
};

/** Slow waves over the plan, from 0 to 1: where one quarter ends and the next begins. */
const quartersOf = (seed: number, salt: number) => {
	const random = seededRandom(seed * 7919 + salt * 101 + 3);
	const waves = Array.from({ length: 5 }, (_, k) => {
		const angle = random() * TAU;
		const pace = (0.12 + k * 0.07) * (0.8 + random() * 0.4);

		return { x: Math.cos(angle) * pace, y: Math.sin(angle) * pace, start: random() * TAU };
	});

	return (i: number, j: number) => {
		const sum = waves.reduce((all, { x, y, start }) => all + Math.sin(i * x + j * y + start), 0);

		return clamp(0.5 + sum * 0.19, 0, 1);
	};
};

/** A place of the list, where it lies on the plan. */
export interface ILaidPlace extends TCityPlace {
	i: number;
	j: number;
	/** How far it reaches, in plots. */
	plots: number;
}

export interface ICityPlan {
	view: ICityView;
	places: ILaidPlace[];
	/** The blocks and streets each way, as far as anything in them can be seen. */
	alongI: ITrack[];
	alongJ: ITrack[];
	/** How far the city has grown at a place, from 0, its edge, to about 1, the middle of a center. */
	growthAt: (i: number, j: number) => number;
	/** What sort of quarter a place is in, from 0 to 1, whatever stands there. */
	quarterAt: (i: number, j: number) => number;
	/** The style a block is built in where that's a center's own, or null where it's the city's. */
	styleOf: (across: ITrack, down: ITrack) => TCityStyle | null;
	/** The centers a block is round, near enough to have colors of theirs. */
	centersOf: (across: ITrack, down: ITrack) => ILaidPlace[];
	/** Which park or lake a block is part of, if it's of one. */
	greenOf: (across: ITrack, down: ITrack) => ILaidPlace | null;
}

/** How far out a center's own style and colors go, as a share of its reach. */
const OWN_REACH = 0.62;

/** How large on the page a reach of 1 is, in px: the picture's shorter side. */
const reachIn = ({ box }: Pick<TPatternOptions, "box">) =>
	Math.min(box.maxX - box.minX, box.maxY - box.minY);

/** The block a place on the plan is in, or the nearest to it where it's on a street. */
const blockAt = (tracks: ITrack[], at: number) =>
	tracks
		.filter((track) => !track.isStreet)
		.reduce<{ index: number; off: number } | null>((best, { from, to, index }) => {
			const off = Math.max(from - at, at - to, 0);

			return !best || off < best.off ? { index, off } : best;
		}, null)?.index ?? 0;

/** `tallest` is how high the highest of it stands, in plots, which says how far below the picture it's laid. */
export const cityPlanOf = (options: TPatternOptions, tallest: number): ICityPlan => {
	const { box, seed, city } = options;
	const view = cityViewOf(options);
	const places = city.places.map((place): ILaidPlace => {
		const [i, j] = view.planAt(
			box.minX + (box.maxX - box.minX) * place.x,
			box.minY + (box.maxY - box.minY) * place.y,
		);

		return {
			...place,
			i,
			j,
			// A step along the plan goes farthest across the page from corner to corner of a plot.
			plots: (place.reach * reachIn(options)) / (view.halfWidth * Math.SQRT2),
		};
	});
	const centers = places.filter((place) => place.kind === "center");
	const greens = places.filter((place) => place.kind === "park" || place.kind === "lake");
	const lowAt = quartersOf(seed, 1);
	const below = box.maxY + tallest * view.rise;
	// A block more on either side, where cars come from and go to.
	const beyond = city.blockSize * 1.3 + city.streetWidth * 1.15;
	const alongI = tracksOf(
		options,
		0,
		view.planAt(box.minX, box.minY)[0] - beyond,
		view.planAt(box.maxX, below)[0] + beyond,
	);
	const alongJ = tracksOf(
		options,
		1,
		view.planAt(box.maxX, box.minY)[1] - beyond,
		view.planAt(box.minX, below)[1] + beyond,
	);
	const homes = greens.map((place) => ({
		place,
		i: blockAt(alongI, place.i),
		j: blockAt(alongJ, place.j),
	}));
	/** How far a stretch of the plan is from a place, against how far that reaches. */
	const offOf = (place: ILaidPlace, { i0, i1, j0, j1 }: IPlot) =>
		Math.hypot(Math.max(i0 - place.i, place.i - i1, 0), Math.max(j0 - place.j, place.j - j1, 0)) /
		Math.max(place.plots, 0.5);

	return {
		view,
		places,
		styleOf: (across, down) => {
			const plot = { i0: across.from, i1: across.to, j0: down.from, j1: down.to };
			const own = centers
				.flatMap((place) =>
					place.style === "city" ? [] : [{ style: place.style, off: offOf(place, plot) }],
				)
				.filter(({ off }) => off < OWN_REACH)
				.sort((one, other) => one.off - other.off);

			return own[0]?.style ?? null;
		},
		centersOf: (across, down) => {
			const plot = { i0: across.from, i1: across.to, j0: down.from, j1: down.to };

			return centers.filter((place) => offOf(place, plot) < OWN_REACH);
		},
		alongI,
		alongJ,
		quarterAt: quartersOf(seed, 2),
		growthAt: (i, j) => {
			let left = 1 - 0.3 * lowAt(i, j);

			for (const center of centers) {
				const off = Math.hypot(center.i - i, center.j - j) / Math.max(center.plots, 0.5);
				const near = Math.exp(-off * off * 2.2);
				left =
					center.height >= 0
						? left * (1 - center.height * near)
						: left + (1 - left) * smoothly(0, 0.8, near) * -center.height;
			}

			return 1 - left;
		},
		greenOf: (across, down) => {
			const [ci, cj] = [(across.from + across.to) / 2, (down.from + down.to) / 2];
			let best: { place: ILaidPlace; off: number } | null = null;

			for (const { place, i, j } of homes) {
				// The block it's put on, and those whose middle it reaches.
				const isHome = across.index === i && down.index === j;
				const far = Math.max(Math.abs(place.i - ci), Math.abs(place.j - cj)) / place.plots;
				const off = isHome ? far * 0.01 : far;

				if ((isHome || off < 1) && (!best || off < best.off)) {
					best = { place, off };
				}
			}

			return best?.place ?? null;
		},
	};
};
