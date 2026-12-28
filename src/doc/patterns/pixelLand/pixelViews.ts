import type { TPattern } from "#/doc/patterns/patternSchema";
import { labOf } from "#/lib/color";
import { lerp, thousandths } from "#/lib/math";

import { isMoonUp } from "./pixelHours";
import { chanceOf } from "./pixelSprites";
import { newThing, type TPixelThing, type TPixelThingSort } from "./pixelThings";

/**
 * The views a seed composes by a lake in the mountains. Each is put together as a painter would:
 * something near that stands to one side and leads in, a middle ground that comes in from the
 * other, the mountains far off with the light between them, and room left open for the eye.
 * Places are shares of the picture, told from the side what's near stands on.
 */

export type TViewSettings = Pick<TPattern, "seed" | "height" | "count" | "pixelLand">;

interface IView {
	/** Luck of its own for each question, from 0 to 1, or between two numbers. */
	at: (n: number) => number;
	between: (n: number, low: number, high: number) => number;
	/** Across the picture from the near side, down over the water, and up from the horizon. */
	across: (share: number) => number;
	down: (share: number) => number;
	up: (share: number) => number;
	put: (id: string, sort: TPixelThingSort, rest: Partial<TPixelThing>) => TPixelThing;
	/** Whether the near side is the right one. */
	isTurned: boolean;
	/** How high a mountain of a size is, with sky left over it. */
	risen: (size: number) => number;
	/** How high the hills are, about 1. */
	high: number;
	hasTrees: boolean;
	isNight: boolean;
	/** How many hills lie before the mountains. */
	count: number;
}

type TView = (view: IView) => TPixelThing[];

const EVERGREEN = "#4f7044";

const viewOf = ({ seed, height, count, pixelLand }: TViewSettings): IView => {
	const { horizon, growth, hour } = pixelLand;
	const at = (n: number) => chanceOf(seed + 131, n);
	// In autumn the needles stay green.
	const { treeColor } = pixelLand;
	const evergreen = treeColor && labOf(treeColor)[1] > 0.02 ? EVERGREEN : null;
	const isTurned = at(1) > 0.5;
	// Lower at night, so there's a sky for the moon.
	const isNight = isMoonUp(hour);
	const high = (0.62 + height * 0.76) * (isNight ? 0.72 : 1);

	return {
		at,
		between: (n, low, high) => lerp(low, high, at(n)),
		across: (share) => thousandths(isTurned ? 1 - share : share),
		down: (share) => thousandths(horizon + (1 - horizon) * share),
		up: (share) => thousandths(horizon - share),
		put: (id, sort, rest) =>
			newThing({
				id,
				sort,
				...rest,
				...(sort === "tree" && rest.look !== "broad" && { treeColor: evergreen }),
			}),
		isTurned,
		risen: (size) => thousandths(Math.min(size * high, horizon * 0.84)),
		high,
		hasTrees: growth > 0,
		isNight,
		count,
	};
};

/** Hills before the mountains, one to each layer, nearer and lower as they come. */
const hillsBefore = (view: IView, places: [x: number, size: number][]) =>
	Array.from({ length: view.count }, (_, i) => {
		const near = (i + 1) / view.count;
		const [x, size] = places[i % places.length];

		return view.put(`n${i + 1}`, "hills", {
			x: view.across(x + (view.at(40 + i) - 0.5) * 0.12),
			y: view.up(0.028 * (1 - near)),
			size: thousandths(size * (0.85 + view.at(50 + i) * 0.3) * view.high * lerp(1.25, 0.8, near)),
		});
	});

/** A long ridge, as often as not with cloud on its tops. */
const ridgeBehind = (view: IView, size: number, cloudy = 0.7) => {
	const { at, between, across, up, put, risen, isNight } = view;
	const tall = risen(size * between(7, 0.78, 1.06));

	return [
		put("r1", "range", {
			look: "even",
			x: across(between(2, 0.3, 0.7)),
			y: up(0.015),
			size: tall,
		}),
		...(at(3) < cloudy && !isNight
			? [
					put("c1", "cloud", {
						look: "crest",
						x: across(between(4, 0.3, 0.75)),
						y: up(tall * between(5, 0.56, 0.72)),
						size: thousandths(between(6, 0.8, 1.5)),
					}),
				]
			: []),
	];
};

/** One steep mountain, as often as not with a lower ridge behind it, or cloud over its shoulder. */
const summitBehind = (view: IView, x: number, size: number) => {
	const { at, between, across, up, put, risen, isNight } = view;
	const tall = risen(size * 1.12);
	const isFlipped = at(8) < 0.5;

	return [
		...(at(66) < 0.6
			? [
					put("r2", "range", {
						look: "even",
						x: across(0.5),
						y: up(0.02),
						size: thousandths(tall * between(67, 0.36, 0.52)),
					}),
				]
			: []),
		put("r1", "range", { look: "summit", x: across(x), y: up(0.012), size: tall, isFlipped }),
		...(at(3) < 0.4 && !isNight
			? [
					put("c1", "cloud", {
						look: "crest",
						x: thousandths(across(x) + (isFlipped ? -0.2 : 0.2)),
						y: up(tall * between(5, 0.34, 0.46)),
						size: thousandths(between(6, 0.6, 0.9)),
					}),
				]
			: []),
	];
};

/** What's in the sky over a view: a moon at night, where nothing's in its way, and some birds by day. */
const inTheSky = (
	{ at, between, across, put, risen, isNight }: IView,
	{ horizon }: TPattern["pixelLand"],
	things: TPixelThing[],
) => {
	if (isNight) {
		const tall = things.filter(({ look, size }) => look === "summit" || size > 0.45);
		const clearOf = (x: number) => Math.min(1, ...tall.map((one) => Math.abs(one.x - x)));
		const x = [0.4, 0.5, 0.6, 0.7, 0.32]
			.map(across)
			.reduce((best, one) => (clearOf(one) > clearOf(best) + 0.02 ? one : best));
		const y = thousandths(Math.max((horizon - risen(0.4)) * 0.6, 0.11));

		return [put("s1", "moon", { x, y, size: thousandths(between(61, 0.08, 0.13)) })];
	}

	return at(62) < 0.3
		? [
				put("f1", "birds", {
					x: across(between(63, 0.4, 0.7)),
					y: thousandths(horizon * between(64, 0.16, 0.4)),
					size: 0.12,
					count: 3 + Math.floor(at(65) * 4),
				}),
			]
		: [];
};

const canoe = (view: IView, x: number, down: number, size: number) =>
	view.put("b1", "boat", {
		look: "canoe",
		x: view.across(x),
		y: view.down(down),
		size,
		people: 1 + Math.floor(view.at(15) * 3),
		isFlipped: view.at(16) < 0.5,
		color: CANOES[Math.floor(view.at(17) * CANOES.length)],
	});

const CANOES = ["#cf3527", "#cf3527", "#d9792b", "#e0b43a"];

/** A cabin down by the water, at the end of the wood on a shore, with somebody home. */
const cabin = (view: IView, shore: TPixelThing, often: number, size = 0.085) =>
	view.at(25) < often
		? [
				view.put("h1", "house", {
					look: "cabin",
					x: thousandths(shore.x + (shore.x < 0.5 ? -0.55 : 0.55) * size),
					y: thousandths(shore.y + 0.012),
					size,
					groundColor: TIMBER[Math.floor(view.at(26) * TIMBER.length)],
				}),
			]
		: [];

const TIMBER = ["#a5673f", "#b04a35"];

/** A wooded shore on one side, an island, and a pine on the point across from it. */
const bay: TView = (view) => {
	const { at, between, across, down, put, hasTrees, isTurned } = view;
	const shore = put("w1", "shore", {
		x: across(between(10, 0.22, 0.32)),
		y: down(0.08),
		size: 0.32,
	});

	return [
		...ridgeBehind(view, 0.37),
		...hillsBefore(view, [
			[0.3, 0.13],
			[0.75, 0.11],
			[0.6, 0.06],
		]),
		shore,
		...cabin(view, shore, 0.8),
		...(at(11) < 0.75
			? [
					put("i1", "island", {
						look: "wooded",
						x: across(between(12, 0.58, 0.68)),
						y: down(0.07),
						size: 0.13,
					}),
				]
			: []),
		put("w2", "shore", { x: across(0.83), y: down(0.2), size: 0.1 }),
		...(hasTrees
			? [
					put("t1", "tree", {
						look: "tall",
						x: across(between(13, 0.89, 0.93)),
						y: down(0.17),
						size: 0.52,
					}),
				]
			: []),
		put("e1", "reeds", { x: across(0.75), y: down(0.24), size: 0.035, count: 3 }),
		put("g1", "bank", { x: across(between(14, 0.5, 0.66)), y: down(0.78), size: 0.42 }),
		at(18) < 0.5
			? put("k1", "rock", {
					look: "sharp",
					x: across(0.68),
					y: 0.97,
					size: thousandths(between(19, 0.2, 0.28)),
					isFlipped: !isTurned,
				})
			: put("k1", "rock", { look: "rocky", x: across(0.66), y: 0.95, size: 0.12, count: 3 }),
		...(at(20) < 0.6 ? [canoe(view, 0.22, 0.52, 0.08)] : []),
	];
};

/** Wide water under a long ridge, seen from beneath a pine that stands at the picture's edge. */
const calm: TView = (view) => {
	const { at, between, across, down, put, hasTrees } = view;

	return [
		...ridgeBehind(view, 0.42, 0.85),
		...hillsBefore(view, [
			[0.75, 0.1],
			[0.35, 0.07],
			[0.95, 0.07],
		]),
		put("w1", "shore", {
			look: "headland",
			x: across(between(10, 0.6, 0.72)),
			y: down(0.06),
			size: 0.26,
		}),
		put("g1", "bank", { look: "stony", x: across(0.06), y: down(0.8), size: 0.55 }),
		...(hasTrees
			? [
					put("t1", "tree", {
						look: "tall",
						x: across(between(12, 0.09, 0.13)),
						y: 0.93,
						size: 0.92,
					}),
					put("y1", "tree", { look: "young", x: across(0.25), y: 0.95, size: 0.2 }),
				]
			: []),
		put("k1", "rock", { look: "rocky", x: across(0.34), y: 0.95, size: 0.07, count: 3 }),
		put("e1", "reeds", { x: across(0.44), y: down(0.86), size: 0.05, count: 4 }),
		...(at(20) < 0.5 ? [canoe(view, between(21, 0.5, 0.62), 0.34, 0.055)] : []),
	];
};

/** One great mountain and its picture in the water, and young spruces on the stones close by. */
const summit: TView = (view) => {
	const { at, between, across, down, put, hasTrees } = view;

	return [
		...summitBehind(view, between(10, 0.58, 0.68), 0.62),
		...hillsBefore(view, [
			[0.12, 0.13],
			[1, 0.11],
			[0.4, 0.05],
		]),
		put("w1", "shore", {
			look: "headland",
			x: across(between(11, 0.2, 0.3)),
			y: down(0.05),
			size: 0.24,
		}),
		put("g1", "bank", { look: "stony", x: across(0.1), y: down(0.74), size: 0.5 }),
		...(hasTrees
			? [
					put("p1", "tree", { look: "spruce", x: across(0.07), y: 0.93, size: 0.62 }),
					put("y1", "tree", { look: "young", x: across(0.22), y: 0.92, size: 0.24, count: 2 }),
				]
			: []),
		put("k1", "rock", { look: "round", x: across(0.36), y: 0.93, size: 0.06, count: 3 }),
		put("k2", "rock", { look: "rocky", x: across(0.88), y: 0.97, size: 0.1, count: 2 }),
		...(at(20) < 0.45 ? [canoe(view, between(21, 0.55, 0.7), 0.4, 0.055)] : []),
	];
};

/** Two wooded slopes that come in from either side, and the light on the water between them. */
const narrows: TView = (view) => {
	const { at, between, across, down, put, hasTrees } = view;

	return [
		...(at(9) < 0.5 ? summitBehind(view, 0.52, 0.5) : ridgeBehind(view, 0.32)),
		...hillsBefore(view, [
			[0.62, 0.07],
			[0.4, 0.05],
		]),
		put("w1", "shore", {
			look: "headland",
			x: across(between(10, 0.62, 0.68)),
			y: down(0.04),
			size: 0.3,
		}),
		put("w2", "shore", {
			look: "headland",
			x: across(between(11, 0.34, 0.42)),
			y: down(0.16),
			size: 0.48,
		}),
		...(at(20) < 0.6 ? [canoe(view, between(12, 0.52, 0.6), 0.4, 0.06)] : []),
		put("g1", "bank", { look: "stony", x: across(0.92), y: down(0.84), size: 0.42 }),
		...(hasTrees
			? [put("y1", "tree", { look: "young", x: across(0.92), y: 0.95, size: 0.32, count: 3 })]
			: []),
		put("k1", "rock", { look: "rocky", x: across(0.72), y: 0.96, size: 0.08, count: 3 }),
		put("e1", "reeds", { x: across(0.6), y: down(0.92), size: 0.05, count: 3 }),
	];
};

/** An island with its pines, alone in the middle of the water. */
const island: TView = (view) => {
	const { at, between, across, down, put, hasTrees } = view;

	return [
		...(at(9) < 0.35 ? summitBehind(view, 0.7, 0.55) : ridgeBehind(view, 0.36)),
		...hillsBefore(view, [
			[0.2, 0.1],
			[0.85, 0.09],
			[0.5, 0.05],
		]),
		put("i1", "island", {
			look: "wooded",
			x: across(between(10, 0.56, 0.64)),
			y: down(0.2),
			size: 0.27,
		}),
		put("k3", "rock", { look: "rocky", x: across(0.3), y: down(0.3), size: 0.035, count: 3 }),
		put("g1", "bank", { x: across(0.12), y: down(0.76), size: 0.5 }),
		put("k1", "rock", {
			look: at(18) < 0.5 ? "sharp" : "rocky",
			x: across(0.2),
			y: 0.96,
			size: 0.22,
		}),
		...(hasTrees ? [put("p1", "tree", { look: "fir", x: across(0.05), y: 0.93, size: 0.7 })] : []),
		put("e1", "reeds", { x: across(0.42), y: down(0.84), size: 0.05, count: 4 }),
		...(at(20) < 0.6 ? [canoe(view, 0.36, 0.46, 0.06)] : []),
	];
};

/** From in under the trees: a spruce to one side, a beech and a mossy trunk to the other. */
const clearing: TView = (view) => {
	const { at, between, across, down, put, hasTrees } = view;

	return [
		...(at(9) < 0.6 ? summitBehind(view, 0.85, 0.5) : ridgeBehind(view, 0.38)),
		...hillsBefore(view, [
			[0.48, 0.06],
			[0.92, 0.1],
		]),
		put("w1", "shore", {
			look: "headland",
			x: across(between(10, 0.38, 0.46)),
			y: down(0.08),
			size: 0.44,
		}),
		put("g1", "bank", { look: "stony", x: across(0.2), y: down(0.36), size: 0.62 }),
		put("u1", "undergrowth", { x: across(0.95), y: 0.79, size: 0.13 }),
		...(hasTrees
			? [
					put("t2", "tree", {
						look: "broad",
						x: across(between(11, 0.6, 0.66)),
						y: 0.84,
						size: 0.94,
					}),
					put("p1", "tree", {
						look: "spruce",
						x: across(between(12, 0.06, 0.1)),
						y: 0.9,
						size: 0.8,
					}),
					put("y1", "tree", { look: "young", x: across(0.52), y: 0.89, size: 0.38 }),
					put("y2", "tree", { look: "young", x: across(0.8), y: 0.84, size: 0.36, count: 3 }),
					put("y3", "tree", { look: "young", x: across(0.3), y: 0.91, size: 0.28, count: 2 }),
					put("y4", "tree", { look: "young", x: across(0.42), y: 0.93, size: 0.17 }),
					put("k1", "trunk", { x: across(0.94), y: 0.97, size: 0.085 }),
					put("d1", "branch", { x: across(0.83), y: 0.09, size: 0.42 }),
				]
			: []),
		put("u2", "undergrowth", { x: across(0.8), y: 0.9, size: 0.15 }),
	];
};

/** Between two trunks, with leaves overhead: the lake is a bright window. */
const windowed: TView = (view) => {
	const { at, between, across, down, put, hasTrees, isTurned } = view;

	return [
		...ridgeBehind(view, 0.36),
		...hillsBefore(view, [
			[0.62, 0.09],
			[0.3, 0.07],
		]),
		put("w1", "shore", {
			look: "headland",
			x: across(between(10, 0.62, 0.7)),
			y: down(0.07),
			size: 0.32,
		}),
		put("u1", "undergrowth", { x: across(0.1), y: 0.85, size: 0.12 }),
		...(hasTrees
			? [
					put("k1", "trunk", { x: across(between(11, 0.09, 0.14)), y: 0.97, size: 0.12 }),
					put("k2", "trunk", {
						x: across(between(12, 0.82, 0.88)),
						y: 0.92,
						size: 0.06,
						isFlipped: !isTurned,
					}),
					put("d1", "branch", { x: across(0.2), y: 0.05, size: 0.5 }),
					put("d2", "branch", { x: across(0.84), y: 0.02, size: 0.36, isFlipped: true }),
					put("y1", "tree", { look: "young", x: across(0.7), y: 0.93, size: 0.26, count: 2 }),
					put("y2", "tree", { look: "young", x: across(0.27), y: 0.95, size: 0.2, count: 2 }),
				]
			: []),
		put("u2", "undergrowth", { x: across(0.9), y: 0.93, size: 0.14 }),
		...(at(20) < 0.5 ? [canoe(view, between(21, 0.42, 0.54), 0.36, 0.055)] : []),
	];
};

/** An old spruce by itself where the wood ends, and the whole lake beyond it. */
const outlook: TView = (view) => {
	const { at, between, across, down, put, hasTrees } = view;

	return [
		...(at(9) < 0.5 ? summitBehind(view, 0.68, 0.55) : ridgeBehind(view, 0.4)),
		...hillsBefore(view, [
			[0.85, 0.11],
			[0.4, 0.07],
		]),
		put("w1", "shore", {
			look: "headland",
			x: across(between(10, 0.76, 0.84)),
			y: down(0.07),
			size: 0.3,
		}),
		put("u1", "undergrowth", { x: across(0.1), y: 0.84, size: 0.12 }),
		...(hasTrees
			? [
					put("p1", "tree", {
						look: "spruce",
						x: across(between(11, 0.2, 0.28)),
						y: 0.92,
						size: 0.9,
					}),
					put("p2", "tree", { look: "spruce", x: across(0.05), y: 0.88, size: 0.6 }),
					put("y1", "tree", { look: "young", x: across(0.42), y: 0.94, size: 0.28, count: 2 }),
					put("y2", "tree", { look: "young", x: across(0.9), y: 0.97, size: 0.2, count: 3 }),
				]
			: []),
		put("u2", "undergrowth", { x: across(0.3), y: 0.94, size: 0.12 }),
		...(at(20) < 0.4 ? [canoe(view, between(21, 0.55, 0.65), 0.34, 0.05)] : []),
	];
};

/** A stony beach under a broad tree's leaves. */
const beach: TView = (view) => {
	const { at, between, across, down, put, hasTrees } = view;
	const shore = put("w1", "shore", { x: across(0.8), y: down(0.07), size: 0.26 });

	return [
		...ridgeBehind(view, 0.4),
		...hillsBefore(view, [
			[0.3, 0.12],
			[0.7, 0.07],
		]),
		shore,
		...cabin(view, shore, 0.5, 0.075),
		put("g1", "bank", { look: "stony", x: across(0.3), y: down(0.52), size: 0.75 }),
		...(hasTrees
			? [
					put("t2", "tree", {
						look: "broad",
						x: across(between(11, 0.13, 0.2)),
						y: 0.86,
						size: 0.95,
					}),
					put("y1", "tree", { look: "young", x: across(0.05), y: 0.9, size: 0.34, count: 2 }),
				]
			: []),
		put("k1", "rock", { look: "rocky", x: across(0.52), y: 0.9, size: 0.09, count: 3 }),
		put("k2", "rock", { look: "round", x: across(0.36), y: 0.94, size: 0.05, count: 2 }),
		put("e1", "reeds", { x: across(0.68), y: down(0.8), size: 0.06, count: 5 }),
		put("u1", "undergrowth", { x: across(0), y: 0.92, size: 0.13 }),
		...(at(20) < 0.7 ? [canoe(view, between(21, 0.6, 0.74), 0.4, 0.07)] : []),
	];
};

export const VIEWS = {
	alpine: [bay, calm, summit, narrows, island],
	shore: [clearing, windowed, outlook, beach],
} satisfies Record<string, TView[]>;

/** What's in a view of a lake: which view it is goes by the seed too. */
export const thingsInView = (settings: TViewSettings, style: keyof typeof VIEWS) => {
	const view = viewOf(settings);
	const views = VIEWS[style];
	const things = views[Math.floor(view.at(0) * views.length)](view);

	return [...inTheSky(view, settings.pixelLand, things), ...things];
};
