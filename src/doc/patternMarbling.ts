import { lightnessOf } from "#/lib/color";
import { clamp, type IBounds, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import { makeEdge, makeGroup, makePoint, newShape, rectShape } from "./makers";
import {
	dropAt,
	type IDropStep,
	type IInkLayer,
	layersOf,
	loopsInBox,
	marbled,
	NODE,
	type TInkStep,
	type TLoop,
} from "./patternMarblingBath";
import { ownLinePaint, patternStrokeOf } from "./patternMarks";
import {
	backdropOf,
	type IPatternMade,
	madeFromCorner,
	NO_STROKE,
	type TPatternOptions,
	throwAt,
	throwOfId,
} from "./patternParts";
import {
	DROP_LAYOUTS,
	InkTouchSchema,
	MARBLING_STYLES,
	type TEdge,
	type TInkTouch,
	type TMarbling,
	type TPoint,
	type TShape,
} from "./schema";

/**
 * Marbling, as it's done: ink is dropped on water, each drop pushing the others out of its way,
 * then combs, a stylus and swirls are drawn through it. A style is only which steps those are;
 * `patternMarblingBath.ts` works them out. The drops never change while the pattern flows, only
 * what's drawn through them, so the layers they're laid down in stay the same ones.
 */

export type TMarblingStyle = (typeof MARBLING_STYLES)[number];
type TDropLayout = Exclude<(typeof DROP_LAYOUTS)[number], "auto">;

interface IStyle {
	label: string;
	layout: TDropLayout;
	/** How many rings each drop has. */
	rings: number;
	/** How large its drops are next to the others'. */
	reach?: number;
	/** What's drawn through the ink, in order. */
	steps: (bath: IBath) => TInkStep[];
	/** What of the settings does nothing in it: it draws no comb, or has no sway. */
	leavesOut?: ("pull" | "combGap" | "grip" | "combSway" | "swirl")[];
}

/** What a style's steps are made from. */
interface IBath {
	box: IBounds;
	/** The picture's shorter side, and its middle. */
	unit: number;
	middle: TVec;
	own: TMarbling;
	/** Which way the combs go, in radians. */
	angle: number;
	/** From 0 to 1, how far round the loop it is. */
	time: number;
	/** Where the first drops of all fell, and how far each reaches with all its rings. */
	places: { at: TVec; reach: number }[];
	random: () => number;
}

const headingAt = (angle: number): TVec => [Math.cos(angle), Math.sin(angle)];

/**
 * A comb: `turn` further round than the pattern's own way, its teeth `gap` apart and drawn `pull`,
 * both in shorter sides. It passes `pace` teeth on while the pattern flows once.
 */
const comb = (
	{ unit, own, angle, time }: IBath,
	turn: number,
	gap: number,
	pull: number,
	grip: number,
	{ pace = 1, half = false, sway = 0, swayLength = 0.4 } = {},
): TInkStep => {
	const spacing = Math.max(gap * own.combGap * unit, 3);
	return {
		kind: "comb",
		along: headingAt(angle + turn),
		spacing,
		offset: (time * pace + (half ? 0.5 : 0)) * spacing,
		pull: pull * own.pull * unit,
		grip: grip * own.grip,
		sway: sway * own.combSway * unit,
		swayLength: Math.max(swayLength * own.combGap * unit, 4),
		swayShift: 0,
	};
};

/** A comb there and back: teeth halfway between the others are drawn the other way. */
const thereAndBack = (
	bath: IBath,
	turn: number,
	gap: number,
	pull: number,
	grip: number,
	more: Parameters<typeof comb>[5] = {},
) => [
	comb(bath, turn, gap, pull, grip, more),
	comb(bath, turn, gap, -pull, grip, { ...more, half: true }),
];

/** Rows of swirls, every other row turned the other way and moved half a step. */
const swirlRows = (bath: IBath, gap: number, turn: number): TInkStep[] => {
	const { box, unit, own, time, angle } = bath;
	const step = Math.max(gap * unit * Math.sqrt(own.swirlSize), unit * 0.05);
	const reach = gap * unit * own.swirlSize * 0.72;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const [along, across] = [headingAt(angle), headingAt(angle + Math.PI / 2)];
	const half = Math.ceil(Math.hypot(width, height) / step / 2) + 1;
	const steps: TInkStep[] = [];
	for (let row = -half; row <= half; row++) {
		for (let i = -half; i <= half; i++) {
			const [a, b] = [(i + (Math.abs(row) % 2) / 2) * step, row * step * 0.9];
			const at: TVec = [
				bath.middle[0] + along[0] * a + across[0] * b,
				bath.middle[1] + along[1] * a + across[1] * b,
			];
			if (
				at[0] < box.minX - reach ||
				at[0] > box.maxX + reach ||
				at[1] < box.minY - reach ||
				at[1] > box.maxY + reach
			) {
				continue;
			}
			const breath = 1 + 0.16 * Math.sin(TAU * (time + (i + row) * 0.13));
			steps.push({
				kind: "swirl",
				x: at[0],
				y: at[1],
				reach,
				turn: turn * own.swirlTurn * TAU * breath * (row % 2 === 0 ? 1 : -1),
			});
		}
	}
	return steps;
};

/** A stylus drawn in from round a drop to its middle, once for each petal, or out from it. */
const petals = (
	at: TVec,
	reach: number,
	count: number,
	turn: number,
	strength: number,
): TInkStep[] =>
	Array.from({ length: count }, (_, i) => {
		const [dx, dy] = headingAt(turn + (i / count) * TAU);
		const [from, to] = strength > 0 ? [1.25, 0.12] : [0.1, 1.2];
		const far = lerp(from, to, Math.min(Math.abs(strength), 1.4));
		return {
			kind: "stroke",
			places: [
				[at[0] + dx * reach * from, at[1] + dy * reach * from],
				[at[0] + dx * reach * far, at[1] + dy * reach * far],
			],
			reach: (reach * 0.34) / Math.sqrt(count / 5),
		};
	});

export const MARBLING: Record<TMarblingStyle, IStyle> = {
	nonpareil: {
		label: "Nonpareil",
		layout: "scattered",
		rings: 1,
		steps: (bath) => [
			...thereAndBack(bath, Math.PI / 2, 0.2, 0.2, 2.4, { pace: 0 }),
			comb(bath, 0, 0.052, 0.07, 1.6, { pace: 2 }),
		],
		leavesOut: ["combSway", "swirl"],
	},
	bouquet: {
		label: "Bouquet",
		layout: "scattered",
		rings: 1,
		steps: (bath) => [
			...thereAndBack(bath, Math.PI / 2, 0.24, 0.22, 2.2, { pace: 0 }),
			comb(bath, 0, 0.05, 0.07, 1.5, { pace: 0 }),
			comb(bath, 0, 0.26, -0.17, 3.2, { sway: 0.055, swayLength: 0.34 }),
			comb(bath, 0, 0.26, -0.17, 3.2, { sway: -0.055, swayLength: 0.34, half: true }),
		],
		leavesOut: ["swirl"],
	},
	combed: {
		label: "Combed",
		layout: "scattered",
		rings: 1,
		steps: (bath) => thereAndBack(bath, Math.PI / 2, 0.19, 0.3, 2.6),
		leavesOut: ["combSway", "swirl"],
	},
	feathers: {
		label: "Feathers",
		layout: "rows",
		rings: 1,
		steps: (bath) => [
			comb(bath, Math.PI / 2, 0.24, 0.2, 4.5, { pace: 1 }),
			comb(bath, Math.PI / 2, 0.24, -0.2, 4.5, { pace: 1, half: true }),
		],
		leavesOut: ["combSway", "swirl"],
	},
	chevrons: {
		label: "Chevrons",
		layout: "rows",
		rings: 1,
		steps: (bath) => [
			comb(bath, 0, 0.055, 0.05, 1.4, { pace: 0 }),
			...thereAndBack(bath, Math.PI / 2, 0.34, 0.19, 0.4),
		],
		leavesOut: ["combSway", "swirl"],
	},
	curls: {
		label: "Curls",
		layout: "scattered",
		rings: 1,
		steps: (bath) => [
			...thereAndBack(bath, Math.PI / 2, 0.22, 0.2, 2.2, { pace: 0 }),
			comb(bath, 0, 0.05, 0.06, 1.5, { pace: 0 }),
			...swirlRows(bath, 0.3, 0.95),
		],
		leavesOut: ["combSway"],
	},
	stones: {
		label: "Stones",
		layout: "scattered",
		rings: 1,
		steps: () => [],
		leavesOut: ["pull", "combGap", "grip", "combSway", "swirl"],
	},
	rings: {
		label: "Rings on water",
		layout: "rings",
		rings: 22,
		steps: ({ unit, time, random, own, angle }) =>
			Array.from({ length: 4 }, (_, i) => {
				const length = unit * (1.1 / (i + 1)) * own.stirLength;
				return {
					kind: "ripple",
					along: headingAt(angle + random() * TAU),
					height: (unit * 0.075 * own.pull) / (i + 1) ** 0.8,
					length,
					shift: random() + time * (i % 2 === 0 ? 1 : -1),
				};
			}),
		leavesOut: ["combGap", "grip", "combSway", "swirl"],
	},
	agate: {
		label: "Agate",
		layout: "ring",
		rings: 26,
		steps: ({ unit, time, random, own, angle }) =>
			Array.from({ length: 6 }, (_, i) => ({
				kind: "ripple",
				along: headingAt(angle + i * 1.1 + random()),
				height: (unit * 0.06 * own.pull) / (i + 1) ** 0.75,
				length: unit * (0.95 / (1 + i * 0.7)) * own.stirLength,
				shift: random() + time * (i % 2 === 0 ? 1 : -1),
			})),
		leavesOut: ["combGap", "grip", "combSway", "swirl"],
	},
	flames: {
		label: "Flames",
		layout: "rows",
		rings: 2,
		steps: (bath) => [
			comb(bath, -Math.PI / 2, 0.17, 0.62, 5.5, { sway: 0.035, swayLength: 0.8 }),
			comb(bath, -Math.PI / 2, 0.17, 0.16, 2, { half: true, sway: -0.03, swayLength: 0.5 }),
		],
		leavesOut: ["swirl"],
	},
	waves: {
		label: "Waves",
		layout: "rows",
		rings: 1,
		steps: (bath) => {
			const { unit, own, angle, time } = bath;
			return [
				comb(bath, Math.PI / 2, 0.3, 0.1, 1.2, { pace: 0 }),
				{
					kind: "ripple",
					along: headingAt(angle + Math.PI / 2),
					height: unit * 0.075 * own.pull,
					length: unit * 0.55 * own.combGap,
					shift: time,
				},
				{
					kind: "ripple",
					along: headingAt(angle + Math.PI / 2 + 0.5),
					height: unit * 0.035 * own.pull,
					length: unit * 0.31 * own.combGap,
					shift: 0.3 - time,
				},
			];
		},
		leavesOut: ["combSway", "swirl"],
	},
	whirl: {
		label: "Whirl",
		layout: "rows",
		rings: 1,
		steps: (bath) => {
			const { middle, unit, own, time, box } = bath;
			const wide = Math.hypot(box.maxX - box.minX, box.maxY - box.minY);
			return [
				...thereAndBack(bath, Math.PI / 2, 0.3, 0.1, 1.5, { pace: 0 }),
				{
					kind: "swirl",
					x: middle[0],
					y: middle[1],
					reach: Math.min(wide * 0.62, unit * 1.2) * own.swirlSize,
					turn: TAU * 2.1 * own.swirlTurn * (1 + 0.12 * Math.sin(TAU * time)),
				},
			];
		},
		leavesOut: ["combSway"],
	},
	hearts: {
		label: "Hearts",
		layout: "grid",
		rings: 4,
		steps: ({ places, own, angle }) =>
			places.map(({ at, reach }): TInkStep => {
				const [dx, dy] = headingAt(angle + Math.PI / 2);
				return {
					kind: "stroke",
					places: [
						[at[0] - dx * reach * 1.35, at[1] - dy * reach * 1.35],
						[at[0] + dx * reach * (0.95 * own.pull), at[1] + dy * reach * (0.95 * own.pull)],
					],
					reach: reach * 0.36 * own.strokeWidth,
				};
			}),
		leavesOut: ["combGap", "grip", "combSway", "swirl"],
	},
	blooms: {
		label: "Blooms",
		layout: "grid",
		rings: 5,
		steps: ({ places, own, angle, random, time }) =>
			places.flatMap(({ at, reach }) => {
				const count = 5 + Math.floor(random() * 4);
				const from = random() * TAU;
				return [
					...petals(at, reach, count, angle + from, own.pull),
					{
						kind: "swirl" as const,
						x: at[0],
						y: at[1],
						reach: reach * 1.3,
						turn: 0.5 * own.swirlTurn * Math.sin(TAU * (time + from)),
					},
				];
			}),
		leavesOut: ["combGap", "grip", "combSway"],
	},
};

export const styleOfMarbling = (variant: string) =>
	MARBLING[variant as TMarblingStyle] ?? MARBLING.nonpareil;

const MOST_DROPS = 700;

/** Where drops fall, in the order they do, from the middle outward or anyhow. */
const placesIn = (
	layout: TDropLayout,
	count: number,
	{ box, unit, middle, random, angle }: Omit<IBath, "places">,
): TVec[] => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const past = layout === "rings" ? unit * -0.08 : unit * 0.22;
	const [wide, high] = [width + past * 2, height + past * 2];
	if (layout === "ring") {
		// One place, a little off the middle, and others that crowd round it.
		return Array.from({ length: count }, (_, i): TVec => {
			const far = i === 0 ? 0.1 : 0.4 + random() * 0.25;
			const [dx, dy] = headingAt(random() * TAU);
			return [middle[0] + dx * far * width * 0.9, middle[1] + dy * far * height * 0.9];
		});
	}
	if (layout === "grid") {
		const step = Math.sqrt((width * height) / Math.max(count, 1) / 0.88);
		const columns = Math.max(Math.round(width / step), 1);
		const rows = Math.max(Math.round(height / (step * 0.88)), 1);
		const places: TVec[] = [];
		for (let row = 0; row < rows; row++) {
			for (let i = 0; i < columns + (row % 2); i++) {
				places.push([
					box.minX + ((i + (row % 2 === 0 ? 0.5 : 0)) / columns) * width,
					box.minY + ((row + 0.5) / rows) * height,
				]);
			}
		}
		return places;
	}
	if (layout === "rows") {
		// Rows across the way it's combed, each row's drops side by side.
		const rows = Math.max(Math.round(Math.sqrt(count) * 0.8), 2);
		const long = Math.hypot(wide, high);
		const [along, across] = [headingAt(angle), headingAt(angle + Math.PI / 2)];
		return Array.from({ length: count }, (_, i): TVec => {
			const row = i % rows;
			const a = ((Math.floor(i / rows) + random()) / Math.ceil(count / rows) - 0.5) * long;
			const b = ((row + 0.5 + (random() - 0.5) * 0.3) / rows - 0.5) * long;
			return [middle[0] + along[0] * a + across[0] * b, middle[1] + along[1] * a + across[1] * b];
		});
	}
	// Each where there's most room, of a few places tried.
	const places: TVec[] = [];
	for (let i = 0; i < count; i++) {
		let best: TVec = middle;
		let room = -1;
		for (let k = 0; k < (layout === "rings" ? 12 : 4); k++) {
			const at: TVec = [box.minX - past + random() * wide, box.minY - past + random() * high];
			const recent = layout === "rings" ? places : places.slice(-24);
			const near = Math.min(...recent.map(([x, y]) => Math.hypot(x - at[0], y - at[1])), 1e6);
			if (near > room) {
				[best, room] = [at, near];
			}
		}
		places.push(best);
	}
	return places;
};

type TBathOptions = Pick<
	TPatternOptions,
	"box" | "size" | "count" | "angle" | "seed" | "flowShift" | "colors" | "variant" | "marbling"
>;

/** Every step of a sheet: the drops, what's drawn through them, and which come last of all. */
const stepsOf = (options: TBathOptions) => {
	const { box, marbling: own, colors } = options;
	const style = styleOfMarbling(options.variant);
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const unit = Math.min(width, height);
	const random = seededRandom(options.seed);
	const inks = Math.max(colors.length, 1);
	const layout = own.dropLayout === "auto" ? style.layout : own.dropLayout;
	const rings = own.ringCount === 0 ? style.rings : own.ringCount;
	const drops = clamp(Math.round(options.count), 1, MOST_DROPS);
	const centers = Math.max(Math.round(drops / rings), 1);
	const rough: Omit<IBath, "places"> = {
		box,
		unit,
		middle: [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2],
		own,
		angle: (options.angle / 180) * Math.PI,
		// Every step goes a whole number of times round, so a whole turn is no turn.
		time: options.flowShift - Math.floor(options.flowShift),
		random,
	};
	const spots = placesIn(layout, centers, rough);
	const apart = Math.sqrt((width * height) / spots.length);
	const steps: TInkStep[] = [];
	let last = 0;
	const nextInk = (chance: number) => {
		// The water's own color as often as asked, and never the same ink twice running.
		if (inks === 1) {
			return 0;
		}
		// With one ink, half of them, or there would be nothing but ink.
		if (last !== 0 && chance < (inks === 2 ? 0.35 + own.bareShare : own.bareShare)) {
			last = 0;
			return 0;
		}
		const other = 1 + (Math.floor(random() * 997) % (inks - 1));
		last = other === last && inks > 2 ? 1 + (other % (inks - 1)) : other;
		return last;
	};
	const places = spots.map((at, i) => {
		const varied = lerp(1, 0.45 + random() * 1.5, own.dropVariation);
		// Drops that lie apart from each other go by the room there is, the others by their size.
		const reach =
			layout === "grid"
				? apart * 0.4 * (options.size / 90) * lerp(1, 0.75 + random() * 0.4, own.dropVariation)
				: options.size *
					Math.sqrt(rings) *
					(layout === "ring" ? (i === 0 ? 2.3 : 0.8 * varied) : varied);
		return { at, reach };
	});
	if (layout === "grid") {
		// Each falls where the ones after it will push it from, so they end up on the grid.
		for (let i = places.length - 2; i >= 0; i--) {
			let [x, y] = places[i].at;
			for (let k = places.length - 1; k > i; k--) {
				const { at, reach } = places[k];
				const [dx, dy] = [x - at[0], y - at[1]];
				const left = Math.sqrt(Math.max(1 - reach ** 2 / (dx * dx + dy * dy), 0.05));
				[x, y] = [at[0] + dx * left, at[1] + dy * left];
			}
			places[i] = { ...places[i], at: [x, y] };
		}
	}
	// What's drawn through them is drawn where they lie in the end.
	const bath: IBath = {
		...rough,
		places: places.map(({ reach }, i) => ({ at: spots[i], reach })),
	};
	const isRinged = rings > 3;
	const starts = places.map(() => Math.floor(random() * 97));
	const dropped = (place: number, ring: number) => {
		const { at, reach } = places[place];
		const chance = random();
		// Rings take turns, water and ink; single drops are dealt.
		const ink = isRinged
			? inks === 1
				? 0
				: ring % 2 === (style.layout === "grid" ? 1 : 0)
					? 1 + ((starts[place] + Math.floor(ring / 2)) % (inks - 1))
					: inks > 2 && chance > own.bareShare * 5
						? 1 + ((starts[place] + Math.floor(ring / 2) + 1) % (inks - 1))
						: 0
			: nextInk(chance);
		const share = lerp(1, 0.35 + random() * 1.3, own.dropVariation * (rings > 1 ? 1 : 0));
		steps.push({
			kind: "drop",
			x: at[0] + (isRinged ? (random() - 0.5) * reach * 0.05 : 0),
			y: at[1] + (isRinged ? (random() - 0.5) * reach * 0.05 : 0),
			radius: Math.max((reach / Math.sqrt(rings)) * Math.sqrt(share), 0.5),
			ink,
		});
	};
	if (rings > 1 && layout !== "grid") {
		// Each place gets its next ring in turn, so none has only pushed the others away.
		for (let ring = 0; ring < rings; ring++) {
			places.forEach((_, place) => {
				dropped(place, ring);
			});
		}
	} else {
		places.forEach((_, place) => {
			for (let ring = 0; ring < rings; ring++) {
				dropped(place, ring);
			}
		});
	}
	// The first drops end up as hairs between the later ones, once those cover the sheet a few times
	// over. Later ones feel nothing of them, so they're left out.
	const room = (width + unit * 0.44) * (height + unit * 0.44);
	let covered = 0;
	let kept = steps.length;
	while (kept > 0 && covered < room * 4) {
		kept--;
		covered += Math.PI * (steps[kept] as IDropStep).radius ** 2;
	}
	if (rings <= 3) {
		steps.splice(0, kept);
	}
	steps.push(...style.steps(bath));
	if (own.crossPull !== 0) {
		steps.push(comb({ ...bath, own: { ...own, pull: own.crossPull } }, 0, 0.13, 0.1, 2.2));
	}
	const { time } = bath;
	for (let i = 0; i < own.strokeCount; i++) {
		const [side, from, to, bent] = [0, 1, 2, 3].map((k) => throwAt(i, k, options.seed + 71));
		const [dx, dy] = headingAt(side * TAU);
		const long = Math.hypot(width, height) * 0.62;
		const off = (from - 0.5) * unit * 1.1;
		const sway = (bent - 0.5) * unit * 0.4 * (1 + 0.5 * Math.sin(TAU * (time + to)));
		steps.push({
			kind: "stroke",
			places: Array.from({ length: 9 }, (_, k): TVec => {
				const along = (k / 8 - 0.5) * 2 * long;
				const aside = off + Math.sin((k / 8) * Math.PI) * sway;
				return [bath.middle[0] + dx * along - dy * aside, bath.middle[1] + dy * along + dx * aside];
			}),
			reach: unit * 0.028 * own.strokeWidth,
		});
	}
	for (let i = 0; i < own.swirlCount; i++) {
		const [x, y, large, way] = [0, 1, 2, 3].map((k) => throwAt(i, k, options.seed + 37));
		steps.push({
			kind: "swirl",
			x: box.minX + x * width,
			y: box.minY + y * height,
			reach: unit * lerp(0.1, 0.3, large) * own.swirlSize,
			turn:
				TAU *
				own.swirlTurn *
				lerp(0.6, 1.3, large) *
				(way < 0.5 ? -1 : 1) *
				(1 + 0.14 * Math.sin(TAU * (time + way))),
		});
	}
	if (own.stir > 0) {
		for (let i = 0; i < 3; i++) {
			const [way, from] = [throwAt(i, 1, options.seed + 11), throwAt(i, 2, options.seed + 11)];
			steps.push({
				kind: "ripple",
				along: headingAt(way * TAU),
				height: (unit * 0.055 * own.stir) / (i + 1) ** 0.7,
				length: (unit * 0.9 * own.stirLength) / (1 + i * 0.65),
				shift: from + time * (i % 2 === 0 ? 1 : -1),
			});
		}
	}
	const firstLate = steps.length;
	for (let i = 0; i < own.speckCount; i++) {
		const [x, y, large, chance] = [0, 1, 2, 3].map((k) => throwAt(i, k, options.seed + 53));
		const spread = clamp(own.speckSpread, 0.02, 2);
		const near = (share: number) => 0.5 + (share - 0.5) * spread;
		steps.push({
			kind: "drop",
			x: box.minX + near(x) * width,
			y: box.minY + near(y) * height,
			radius: Math.max(unit * 0.007 * own.speckSize * (0.4 + large * large * 2), 0.4),
			ink: inks === 1 ? 0 : Math.floor(chance * inks),
		});
	}
	for (const touch of own.touches) {
		const at: TVec = [box.minX + touch.x * width, box.minY + touch.y * height];
		const reach = touch.size * unit;
		const breath = 1 + touch.unrest * Math.sin(TAU * (time + throwOfId(touch.id)));
		const way = headingAt((touch.angle / 180) * Math.PI);
		if (touch.kind === "swirl") {
			steps.push({
				kind: "swirl",
				x: at[0],
				y: at[1],
				reach,
				turn: touch.strength * TAU * breath,
			});
		} else if (touch.kind === "stroke") {
			const far = unit * touch.strength * breath;
			steps.push({
				kind: "stroke",
				places: [at, [at[0] + way[0] * far, at[1] + way[1] * far]],
				reach: reach * 0.2,
			});
		} else if (touch.kind === "ripple") {
			steps.push({
				kind: "ripple",
				along: way,
				height: reach * 0.25 * touch.strength,
				length: Math.max(reach, 4),
				shift: (way[0] * at[1] - way[1] * at[0]) / Math.max(reach, 4) + time,
			});
		} else {
			const isBloom = touch.kind === "bloom";
			const parts = isBloom ? 4 : touch.parts;
			for (let ring = 0; ring < parts; ring++) {
				steps.push({
					kind: "drop",
					x: at[0],
					y: at[1],
					radius: Math.max((reach * 0.5) / Math.sqrt(parts), 0.4),
					ink: (touch.colorShift + ring) % inks,
				});
			}
			if (isBloom) {
				steps.push(
					...petals(
						at,
						reach * 0.5,
						touch.parts,
						(touch.angle / 180) * Math.PI,
						touch.strength * 1.6,
					),
				);
			}
		}
	}
	return { steps, firstLate };
};

/** The shape a layer of ink makes: its loops as they are, curves the whole way. */
const loopShape = (name: string, groupId: string, loops: TLoop[], box: IBounds) => {
	const points: TPoint[] = [];
	const edges: TEdge[] = [];
	const isAtSide = (x: number, y: number, toX: number, toY: number) =>
		(x === toX && (x === box.minX || x === box.maxX)) ||
		(y === toY && (y === box.minY || y === box.maxY));
	for (const loop of loops) {
		const count = loop.length / NODE;
		if (count < 2) {
			continue;
		}
		const first = points.length;
		for (let i = 0; i < count; i++) {
			points.push(makePoint([loop[i * NODE], loop[i * NODE + 1]]));
		}
		for (let i = 0; i < count; i++) {
			const [a, b] = [i * NODE, ((i + 1) % count) * NODE];
			const [outX, outY, inX, inY] = [loop[a + 4], loop[a + 5], loop[b + 2], loop[b + 3]];
			const isStraight = outX === 0 && outY === 0 && inX === 0 && inY === 0;
			edges.push({
				...makeEdge(
					points[first + i].id,
					points[first + ((i + 1) % count)].id,
					isStraight ? null : [outX, outY],
					isStraight ? null : [inX, inY],
				),
				// Along the picture's edge there's no line: the ink goes on past it.
				isHidden: isStraight && isAtSide(loop[a], loop[a + 1], loop[b], loop[b + 1]),
			});
		}
	}
	return newShape({
		name,
		groupId,
		points,
		edges,
		origin: [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2],
		stroke: NO_STROKE,
	} as Partial<TShape>);
};

/** A loop cut roughly, as with a knife: straight from place to place, few of them. */
const cutRoughly = (loop: TLoop, step: number): TLoop => {
	const out: TLoop = [];
	let [lastX, lastY] = [Number.NaN, Number.NaN];
	for (let i = 0; i < loop.length; i += NODE) {
		if (!(Math.hypot(loop[i] - lastX, loop[i + 1] - lastY) < step)) {
			[lastX, lastY] = [loop[i], loop[i + 1]];
			out.push(lastX, lastY, 0, 0, 0, 0);
		}
	}
	return out.length >= NODE * 3 ? out : [];
};

/** A loop with everything moved, or turned over a line down or across the box. */
const placedLoop = (
	loop: TLoop,
	[dx, dy]: TVec,
	over: { x: number | null; y: number | null } = { x: null, y: null },
): TLoop => {
	const [sx, sy] = [over.x === null ? 1 : -1, over.y === null ? 1 : -1];
	const [ox, oy] = [over.x === null ? dx : over.x * 2 + dx, over.y === null ? dy : over.y * 2 + dy];
	return loop.map((value, i) => {
		const place = i % NODE;
		return place === 0
			? value * sx + ox
			: place === 1
				? value * sy + oy
				: value * (place % 2 === 0 ? sx : sy);
	});
};

/** The strips the picture is cut in, each with how far it has slid. */
const stripsOf = (box: IBounds, own: TMarbling, seed: number) => {
	if (own.sliced === 0) {
		return [{ strip: box, by: 0 }];
	}
	const high = (box.maxY - box.minY) / own.sliceCount;
	return Array.from({ length: own.sliceCount }, (_, i) => ({
		strip: {
			...box,
			minY: box.minY + i * high,
			maxY: i === own.sliceCount - 1 ? box.maxY : box.minY + (i + 1) * high,
		},
		by: (throwAt(i, 3, seed + 5) - 0.5) * 2 * own.sliced * (box.maxX - box.minX) * 0.25,
	}));
};

const alphaHex = (share: number) =>
	Math.round(clamp(share, 0, 1) * 255)
		.toString(16)
		.padStart(2, "0");

const marbledSheet = (options: TPatternOptions): IPatternMade => {
	const { box, colors, marbling: own, seed } = options;
	const group = makeGroup("Marbling");
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const unit = Math.min(width, height);
	const middle: TVec = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	const { steps, firstLate } = stepsOf(options);

	// Only the part that's drawn is worked out: the rest of a folded sheet is that turned over.
	const [isSides, isEnds] = [
		own.mirror === "sides" || own.mirror === "four",
		own.mirror === "ends" || own.mirror === "four",
	];
	const slid = own.sliced * width * 0.25;
	const drawn: IBounds = {
		minX: box.minX - slid,
		minY: box.minY,
		maxX: isSides ? middle[0] : box.maxX + slid,
		maxY: isEnds ? middle[1] : box.maxY,
	};
	const inks = marbled(steps, drawn, unit * (0.00008 + own.cut * 0.006));
	const early = inks.filter(({ step }) => step < firstLate);
	// What falls last lies in the other inks as they are then: it goes over all of them, in as many
	// layers as it needs by itself, so those are the same however the ink under it has moved.
	const late = inks.slice(early.length);
	const lateSteps = steps.slice(firstLate);
	const lateDrops = lateSteps.filter((step): step is IDropStep => step.kind === "drop");
	const lateLayers = layersOf(
		late.map((one, i) => {
			const { x, y } = lateDrops[i];
			const inside = dropAt([x, y], lateSteps, one.step - firstLate);
			return { ...one, inside: late.findIndex(({ step }) => step === inside + firstLate) };
		}),
		-1,
	);
	const layers: IInkLayer[] = [...layersOf(early, 0), ...lateLayers];

	const strips = stripsOf(box, own, seed);
	const copies = [
		{ x: null, y: null },
		...(isSides ? [{ x: middle[0], y: null }] : []),
		...(isEnds ? [{ x: null, y: middle[1] }] : []),
		...(isSides && isEnds ? [{ x: middle[0], y: middle[1] }] : []),
	];
	const isLight = lightnessOf(colors[0]) < 0.5;
	const shapes = layers.flatMap(({ ink, loops }, layer) => {
		const slip = own.slip * unit * 0.03;
		const [slipX, slipY] = headingAt(throwAt(ink, 7, 3) * TAU);
		const isHollow = own.hollowShare > 0 && throwAt(ink, 5, seed + 19) < own.hollowShare;
		return copies.map((over) => {
			const laid = loops.flatMap((loop) => {
				const cut = own.cut > 0 ? cutRoughly(loop, own.cut * unit * 0.045) : loop;
				if (cut.length === 0) {
					return [];
				}
				// The half that's drawn goes a hair past the fold, so no line of the ground shows there.
				const past = 0.5;
				const half: IBounds = {
					minX: drawn.minX,
					minY: drawn.minY,
					maxX: isSides ? drawn.maxX + past : drawn.maxX,
					maxY: isEnds ? drawn.maxY + past : drawn.maxY,
				};
				const kept = isSides || isEnds ? loopsInBox(cut, half) : [cut];
				return kept.flatMap((one) => {
					const placed = placedLoop(one, [slipX * slip, slipY * slip], over);
					return strips.flatMap(({ strip, by }) =>
						loopsInBox(by === 0 ? placed : placedLoop(placed, [by, 0]), strip),
					);
				});
			});
			const shape = loopShape(
				`Ink ${layer + 1}${over.x === null && over.y === null ? "" : " folded over"}`,
				group.id,
				laid,
				box,
			);
			return {
				...shape,
				fill: isHollow ? null : { kind: "solid" as const, color: colors[ink % colors.length] },
				opacity: own.inkOpacity,
				...(own.inkOpacity < 1 && !isLight ? { blend: "multiply" as const } : {}),
				...(isHollow && {
					stroke: patternStrokeOf(
						options,
						ownLinePaint(options, { kind: "solid", color: colors[ink % colors.length] }),
					),
				}),
			};
		});
	});

	const over: TShape[] = [];
	const whole = (name: string, rest: Partial<TShape>) =>
		rectShape(box.minX, box.minY, width, height, {
			name,
			groupId: group.id,
			stroke: NO_STROKE,
			...rest,
		} as Partial<TShape>);
	if (own.foldStrength > 0) {
		// The sheet laid down in little jerks: a soft dark fold where it stopped each time.
		const turn = options.angle + 90;
		const [dx, dy] = headingAt((turn / 180) * Math.PI);
		const long = Math.abs(dx) * width + Math.abs(dy) * height;
		const from: TVec = [middle[0] - (dx * long) / 2, middle[1] - (dy * long) / 2];
		const shareOf = ([x, y]: TVec): TVec => [(x - box.minX) / width, (y - box.minY) / height];
		const stops = Array.from({ length: own.foldCount }, (_, i) => i).flatMap((i) => {
			const wide = 1 / own.foldCount;
			const strong = own.foldStrength * (0.3 + 0.35 * throwAt(i, 9, seed));
			const at = i * wide;
			return [
				{ offset: at, color: `#1a1020${alphaHex(strong)}` },
				{ offset: at + wide * 0.55, color: "#1a102000" },
				{ offset: at + wide * 0.98, color: `#1a1020${alphaHex(strong * 0.12)}` },
			];
		});
		over.push(
			whole("Folds", {
				fill: {
					kind: "linear",
					stops,
					gradientAngle: turn,
					gradientLine: [shareOf(from), shareOf([from[0] + dx * long, from[1] + dy * long])],
				},
			} as Partial<TShape>),
		);
	}
	if (own.grainStrength > 0) {
		over.push(
			whole("Grain", {
				fill: {
					kind: "grain",
					color: isLight ? "#ffffff" : "#2a1d14",
					backgroundColor: null,
					grainSize: Math.max(unit / 700, 1),
					grainStrength: own.grainStrength * 0.4,
					grainSeed: 1,
				},
				blend: isLight ? "add" : "multiply",
			} as Partial<TShape>),
		);
	}
	return { shapes: [backdropOf(options, group.id), ...shapes, ...over], groups: [group] };
};

/** Why turning a Marbling changes nothing, or null when it does: drops alone lie any way. */
export const whyNoMarblingAngle = ({
	variant,
	marbling: own,
}: Pick<TBathOptions, "variant" | "marbling">) =>
	variant === "stones" && own.crossPull === 0 && own.dropLayout !== "rows"
		? "Drops alone have no direction: turn up Second comb, or pick a style that's combed."
		: null;

export const MARBLING_NAMES = MARBLING_STYLES.map((value) => ({
	value,
	label: MARBLING[value].label,
}));

/** Worked out from its own corner, so where the pattern is changes nothing about it. */
export const marbling = (options: TPatternOptions): IPatternMade =>
	madeFromCorner(options, marbledSheet);

/** A new touch of a kind, in the middle of the picture. */
export const newInkTouch = (id: string, kind: TInkTouch["kind"]): TInkTouch =>
	InkTouchSchema.parse({
		id,
		kind,
		...(kind === "stroke" && { size: 0.2, strength: 0.35 }),
		...(kind === "bloom" && { size: 0.4, parts: 6 }),
	});

export const INK_TOUCH_NAMES: Record<TInkTouch["kind"], string> = {
	swirl: "Swirl",
	stroke: "Stroke",
	drop: "Drop",
	bloom: "Flower",
	ripple: "Ripple",
};

const rounded = (value: number) => Math.round(value * 1000) / 1000;

/** A random look of Marbling: a style as it is most of the time, now and then with something odd. */
export const marblingLook = <T extends Omit<TPatternOptions, "box">>(
	thrown: T,
	sets: { name: string; colors: string[] }[],
	random: () => number,
): T => {
	const [kind, dealt, isOwn, large, many, bare, pulled, gap, odd, much, turned, unlike, stirred] =
		Array.from({ length: 13 }, random);
	const variant = MARBLING_STYLES[Math.floor(kind * MARBLING_STYLES.length)];
	const { layout, rings } = MARBLING[variant];
	const oddities: Partial<TMarbling>[] = [
		{ mirror: much < 0.5 ? "sides" : "four" },
		{ mirror: "four", swirlCount: 3 },
		{ foldStrength: rounded(0.35 + much * 0.5), foldCount: 6 + Math.floor(much * 16) },
		{ sliced: rounded(0.1 + much * 0.4), sliceCount: 5 + Math.floor(much * 24) },
		{ cut: rounded(0.25 + much * 0.6) },
		{ inkOpacity: rounded(0.45 + much * 0.35) },
		{ hollowShare: rounded(0.3 + much * 0.4) },
		{ speckCount: 40 + Math.floor(much * 160), speckSize: rounded(0.6 + much) },
		{ swirlCount: 2 + Math.floor(much * 5), swirlSize: rounded(0.8 + much) },
		{ strokeCount: 2 + Math.floor(much * 5) },
		{ crossPull: rounded(0.7 + much) },
		{ slip: rounded(0.3 + much * 0.5) },
	];
	const isFew = layout === "ring" || layout === "rings";
	return {
		...thrown,
		variant,
		count: isFew
			? Math.round(rings * (layout === "ring" ? 1 + many * 3 : 4 + many * 7))
			: layout === "grid"
				? Math.round(rings * (6 + many * 30))
				: Math.round(110 + many * 170),
		size: isFew ? Math.round(34 + large * 26) : Math.round(64 + large * 50),
		angle: turned < 0.75 ? 0 : [90, 45, 30, -30, -45][Math.floor(turned * 997) % 5],
		hasLines: false,
		lineWidth: 3,
		colors: isOwn < 0.9 ? sets[Math.floor(dealt * sets.length)].colors : thrown.colors,
		marbling: {
			...thrown.marbling,
			bareShare: rounded(0.08 + bare * 0.35),
			pull: rounded(0.75 + pulled * 0.6),
			combGap: rounded(0.7 + gap * 0.9),
			dropVariation: rounded(0.25 + unlike * 0.6),
			stir: rounded(stirred * 0.6),
			...(odd < 0.4 ? oddities[Math.floor((odd / 0.4) * oddities.length)] : {}),
		},
	};
};
