import { type TMap, type TMapLand } from "#/doc/patterns/map/mapSchema";
import type { TLetterFace } from "#/doc/text/characters";
import { mixColors, withAlpha } from "#/lib/color";
import { clamp, lerp, mod, round, seededRandom, type TVec } from "#/lib/math";

import { turnOf } from "../coral/coralGrowth";
import type { TPattern } from "../patternSchema";
import { contourLines, type IContourGrid, isInsideOutline, patternStrokeOf } from "../shared/marks";
import { markColorsOf, simplified } from "../shared/parts";
import { type IPenLine, type IPenText, makePen, textWidth } from "../shared/pen";

import { type IMapLand, LAND_PIECES, landOf } from "./mapLand";
import { type IMapPlaces, placesOn } from "./mapPlaces";

/**
 * The sheet a map is drawn on: its land and places, its inks, and the ways of drawing that every
 * trade shares. It's measured in units of its own, a hundredth of the pattern's size, about its
 * middle, so a map drawn larger has larger letters and signs too.
 */

/** What a style draws its map with when nothing is turned up or down. */
export interface IMapLook {
	land: Exclude<TMapLand, "auto">;
	face: TLetterFace | "typewriter";
	/** How much there is of each part, from 0 to 1. */
	shares: Record<
		| "shading"
		| "heightColors"
		| "woods"
		| "rivers"
		| "towns"
		| "roads"
		| "railways"
		| "symbols"
		| "overprint"
		| "names"
		| "grid"
		| "travelers",
		number
	>;
}

export interface IMapInks {
	paper: string;
	relief: string;
	water: string;
	green: string;
	accent: string;
	ink: string;
	/** A second land color, where a set has one. */
	field: string;
	/** All but the paper, in order. */
	all: string[];
	isDark: boolean;
}

interface ILabel {
	color: string;
	size?: number;
	face?: TLetterFace | "typewriter";
	/** How far from its place it's set. */
	gap?: number;
	/** How many steps further out it may go for room. */
	steps?: number;
	halo?: string | null;
	isBold?: boolean;
	spacing?: number;
	/** A box round it, in its color, filled with this. */
	box?: string;
	/** Whether it's set right on its place, wherever others are. */
	isCentered?: boolean;
}

const far = ([ax, ay]: TVec, [bx, by]: TVec) =>
	Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));

export const lengthOf = (spots: TVec[]) =>
	spots.reduce((sum, spot, i) => (i === 0 ? 0 : sum + far(spots[i - 1], spot)), 0);

/** A loop with fewer points: thinned in two halves, since a line back to its own start has no length to go by. */
export const slimLoop = (spots: TVec[], tolerance: number): TVec[] => {
	const middle = Math.floor(spots.length / 2);

	return [
		...simplified(spots.slice(0, middle + 1), tolerance).slice(0, -1),
		...simplified([...spots.slice(middle), spots[0]], tolerance).slice(0, -1),
	];
};

/** Places in an order to visit them, each the nearest to the last, as long as none is too far off. */
export const chainOf = (spots: TVec[], most: number, reach = Number.POSITIVE_INFINITY): TVec[] => {
	const left = [...spots];
	const chain: TVec[] = left.splice(0, 1);

	while (left.length > 0 && chain.length < most) {
		const [x, y] = chain[chain.length - 1];
		const far = left.map((spot) => (spot[0] - x) ** 2 + (spot[1] - y) ** 2);
		const nearest = Math.min(...far);

		if (nearest > reach * reach) {
			break;
		}

		chain.push(...left.splice(far.indexOf(nearest), 1));
	}

	return chain;
};

/** The place a share of the way along a line, and the way it runs there. */
export const alongLine = (spots: TVec[], share: number): { at: TVec; way: TVec } => {
	let left = lengthOf(spots) * clamp(share, 0, 1);

	for (let i = 1; i < spots.length; i++) {
		const [a, b] = [spots[i - 1], spots[i]];
		const long = far(a, b);

		if (left <= long || i === spots.length - 1) {
			const t = long === 0 ? 0 : Math.min(left / long, 1);

			return {
				at: [lerp(a[0], b[0], t), lerp(a[1], b[1], t)],
				way: long === 0 ? [1, 0] : [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
			};
		}

		left -= long;
	}

	return { at: spots[0] ?? [0, 0], way: [1, 0] };
};

/** Places evenly along a line. */
export const spacedAlong = (spots: TVec[], apart: number) => {
	const all: { at: TVec; way: TVec }[] = [];
	let left = apart / 2;

	for (let i = 1; i < spots.length; i++) {
		const [a, b] = [spots[i - 1], spots[i]];
		const long = far(a, b);

		if (long === 0) {
			continue;
		}

		const way: TVec = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];

		while (left <= long) {
			all.push({ at: [a[0] + way[0] * left, a[1] + way[1] * left], way });
			left += apart;
		}

		left -= long;
	}

	return all;
};

/** A line made rounder by cutting its corners. */
export const rounder = (spots: TVec[], isClosed: boolean, passes = 2): TVec[] => {
	let now = spots;

	for (let pass = 0; pass < passes; pass++) {
		const count = isClosed ? now.length : now.length - 1;
		const cut = Array.from({ length: count }, (_, i): TVec[] => {
			const [[ax, ay], [bx, by]] = [now[i], now[(i + 1) % now.length]];

			return [
				[ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25],
				[ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75],
			];
		}).flat();
		now = isClosed ? cut : [now[0], ...cut, now[now.length - 1]];
	}

	return now;
};

export const ringOf = ([x, y]: TVec, radius: number, sides = 40): TVec[] =>
	Array.from({ length: sides }, (_, i) => {
		const [cos, sin] = turnOf(i / sides);

		return [x + cos * radius, y + sin * radius];
	});

/** An outline round a place that isn't quite a circle. */
export const blobOf = (
	[x, y]: TVec,
	radius: number,
	random: () => number,
	{ squash = 1, unevenness = 0.35, sides = 11 } = {},
): TVec[] =>
	rounder(
		Array.from({ length: sides }, (_, i): TVec => {
			const [cos, sin] = turnOf(i / sides);
			const out = radius * (1 + (random() - 0.5) * 2 * unevenness);

			return [x + cos * out, y + sin * out * squash];
		}),
		true,
	);

/** A grid with a rim of the lowest round it, so every area on it is closed. */
const rimmed = ({ columns, rows, values, at }: IContourGrid): IContourGrid => {
	const wide = columns + 3;
	const all = new Float64Array(wide * (rows + 3)).fill(-99);

	for (let r = 0; r <= rows; r++) {
		for (let c = 0; c <= columns; c++) {
			all[(r + 1) * wide + c + 1] = values[r * (columns + 1) + c];
		}
	}

	return { columns: columns + 2, rows: rows + 2, values: all, at: (c, r) => at(c - 1, r - 1) };
};

interface IRegions {
	outlines: TVec[][];
	holes: Set<number>;
}

/** How far apart contour lines can be, in meters. */
const INTERVALS = [5, 10, 20, 25, 50, 100, 200, 250, 500];

const MOST_LEVELS = 60;

export const makeSheet = (options: TPattern, look: IMapLook, groupId: string) => {
	const { box, seed, colors } = options;
	const own: TMap = options.map;
	const unit = Math.max(options.size, 8) / 100;
	const [width, height] = [(box.maxX - box.minX) / unit, (box.maxY - box.minY) / unit];
	const origin: TVec = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	const pen = makePen({ groupId, origin, glow: { strength: 0, radius: 0 } });

	const marks = markColorsOf(colors);
	const paper = colors[0];
	const isDark = isDarkColor(paper);
	const inks: IMapInks = {
		paper,
		relief: marks[0],
		water: marks[1 % marks.length],
		green: marks[2 % marks.length],
		accent: marks[3 % marks.length],
		ink: marks[Math.min(marks.length - 1, 4)],
		field: marks[5] ?? mixColors(marks[0], paper, 0.55),
		all: marks,
		isDark,
	};

	/** How much of a part there is: 1 is the style's own, and past that it goes on to all of it. */
	const share = (part: keyof IMapLook["shares"]) => {
		const [set, base] = [own[part], look.shares[part]];

		return set <= 1 ? base * set : lerp(base, 1, set - 1);
	};

	const shapes = own.pieces.filter(({ kind }) => LAND_PIECES.has(kind));
	const land: IMapLand = landOf({
		width: round(width, 2),
		height: round(height, 2),
		seed,
		land: own.land === "auto" ? look.land : own.land,
		rain: own.rain,
		roughness: own.roughness,
		swirl: own.swirl,
		terraces: own.terraces,
		mirror: own.mirror,
		past: own.lift > 0 ? 330 : 0,
		pieces: shapes,
	});
	const placeOf = ({ x, y }: { x: number; y: number }): TVec => [
		(x - 0.5) * width,
		(y - 0.5) * height,
	];
	let known: IMapPlaces | null = null;
	/** Towns, roads and the rest, worked out when they're first asked for. */
	const places = () => {
		known ??= placesOn(land, {
			width: round(width, 2),
			height: round(height, 2),
			seed,
			own: own.pieces.filter(({ kind }) => kind === "town").map(placeOf),
		});

		return known;
	};

	const sea = own.seaLevel;
	const { heightAt } = land;
	const isDry = ([x, y]: TVec) => heightAt(x, y) > sea + 0.004;
	const rise = own.lift * 300;

	/** How far an ink is printed out of its place. */
	const slips = new Map(
		marks.map((color, i): [string, TVec] => {
			const [cos, sin] = turnOf(0.13 + i * 0.382);

			return [color, [cos * own.misprint * 7, sin * own.misprint * 7]];
		}),
	);
	const NO_SLIP: TVec = [0, 0];
	/** Where a place on the map comes on the picture. */
	const put = ([x, y]: TVec, level?: number, slip = NO_SLIP): TVec => {
		const up = rise === 0 ? 0 : (level ?? Math.max(heightAt(x, y), sea)) * rise;

		return [origin[0] + (x + slip[0]) * unit, origin[1] + (y + slip[1] - up) * unit];
	};
	const slipOf = (color: string) =>
		own.misprint > 0 ? (slips.get(color.slice(0, 7)) ?? NO_SLIP) : NO_SLIP;

	const line = (spots: TVec[], { width: wide, level, ...rest }: IPenLine & { level?: number }) => {
		// None at all is asked for too, so what's empty for a moment is a shape all the same.
		if (spots.length !== 1) {
			const slip = slipOf(rest.color);
			pen.line(
				spots.map((spot) => put(spot, level, slip)),
				{ ...rest, width: wide * unit },
			);
		}
	};
	const area = (
		outlines: TVec[][],
		color: string,
		{
			name = "Area",
			holes = null,
			isSmooth = false,
			level,
			line: round_,
		}: {
			name?: string;
			holes?: ReadonlySet<number> | null;
			isSmooth?: boolean;
			level?: number;
			line?: { color: string; width: number };
		} = {},
	) => {
		const slip = slipOf(color);
		pen.area(
			outlines.map((outline) => outline.map((spot) => put(spot, level, slip))),
			color,
			name,
			holes,
			{ isSmooth, line: round_ && { ...round_, width: round_.width * unit } },
		);
	};
	const dots = (
		spots: TVec[],
		color: string,
		size: number,
		shape?: "circle" | "square" | "diamond" | "cross",
	) => {
		const slip = slipOf(color);
		pen.dots(
			spots.map((spot) => ({ at: put(spot, undefined, slip), share: 1 })),
			{ color, most: size * unit, shape },
		);
	};

	/** Areas over a level of a grid, with the hollows in them left out. */
	const regionsOf = (grid: IContourGrid) => {
		const closed = rimmed(grid);

		return (level: number, tolerance = 0.5): IRegions => {
			const outlines = contourLines(closed, level)
				.filter(({ isClosed, spots }) => isClosed && spots.length > 6)
				.map(({ spots }) => slimLoop(spots, tolerance))
				.filter((spots) => spots.length > 3);
			const boxes = outlines.map((outline) => {
				let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];

				for (const [x, y] of outline) {
					x0 = Math.min(x0, x);
					x1 = Math.max(x1, x);
					y0 = Math.min(y0, y);
					y1 = Math.max(y1, y);
				}

				return [x0, y0, x1, y1];
			});
			const holes = new Set<number>();
			outlines.forEach((outline, i) => {
				const [x, y] = outline[0];
				let over = 0;

				for (let j = 0; j < outlines.length; j++) {
					const [x0, y0, x1, y1] = boxes[j];

					if (
						j !== i &&
						x > x0 &&
						x < x1 &&
						y > y0 &&
						y < y1 &&
						isInsideOutline(outlines[j], outline[0])
					) {
						over++;
					}
				}

				if (over % 2 === 1) {
					holes.add(i);
				}
			});

			return { outlines, holes };
		};
	};
	const above = regionsOf(land.grid);
	const kept = new Map<number, IRegions>();
	const landAbove = (level: number) => {
		const key = Math.round(level * 1e6);
		const regions = kept.get(key) ?? above(level);
		kept.set(key, regions);

		return regions;
	};

	/** Fills the land over a level. */
	const fillAbove = (
		level: number,
		color: string,
		{
			name = "Height",
			line: round_,
		}: { name?: string; line?: { color: string; width: number } } = {},
	) => {
		const { outlines, holes } = landAbove(level);
		area(outlines, color, {
			name,
			holes,
			isSmooth: true,
			level: Math.max(level, sea),
			line: round_,
		});
	};

	/** A coarser grid of anything worked out from a place. */
	const gridOf = (valueAt: (x: number, y: number) => number, apart = 9): IContourGrid => {
		const tall = height + (own.lift > 0 ? 640 : 0);
		const [columns, rows] = [Math.ceil((width * 1.02) / apart), Math.ceil((tall * 1.02) / apart)];
		const at = (c: number, r: number): TVec => [
			(c / columns - 0.5) * width * 1.02,
			(r / rows - 0.5) * tall * 1.02,
		];
		const values = new Float64Array((columns + 1) * (rows + 1));

		for (let r = 0; r <= rows; r++) {
			for (let c = 0; c <= columns; c++) {
				values[r * (columns + 1) + c] = valueAt(...at(c, r));
			}
		}

		return { columns, rows, values, at };
	};

	/** Fills where something's over a level, over the land or through it. */
	const fillWhere = (grid: IContourGrid, level: number, color: string, name: string) => {
		const { outlines, holes } = regionsOf(grid)(level, 0.7);
		area(outlines, color, { name, holes, isSmooth: true });
	};

	// The angle says where the sun is, from the top left at 0.
	const [sunX, sunY] = turnOf(0.625 + options.angle / 360);
	/** How steeply a place faces the sun, below 0 where it's turned away. */
	const lightAt = (x: number, y: number) => {
		const by = 5;
		const [dx, dy] = [
			heightAt(x + by, y) - heightAt(x - by, y),
			heightAt(x, y + by) - heightAt(x, y - by),
		];

		return -(dx * sunX + dy * sunY) * 14;
	};
	const slopeAt = (x: number, y: number): TVec => {
		const by = 5;

		return [
			(heightAt(x + by, y) - heightAt(x - by, y)) * 14,
			(heightAt(x, y + by) - heightAt(x, y - by)) * 14,
		];
	};
	/** Shades the land by the sun: dark on the far sides, and a little light on the near. */
	const shade = (dark: string, light: string, strength = 1, steps = 5) => {
		const amount = share("shading") * strength;

		if (amount <= 0) {
			return;
		}

		const grid = gridOf((x, y) => (heightAt(x, y) > sea - 0.02 ? lightAt(x, y) : 0), 6.5);
		const away = { ...grid, values: grid.values.map((value) => -value) };

		for (let i = 0; i < steps; i++) {
			fillWhere(
				away,
				0.1 + (i * 0.85) / steps,
				withAlpha(dark, round((amount * 0.85) / steps)),
				"Shadow",
			);
		}

		const lit = Math.ceil(steps * 0.6);

		for (let i = 0; i < lit; i++) {
			fillWhere(
				grid,
				0.16 + (i * 0.72) / lit,
				withAlpha(light, round((amount * 0.51) / lit)),
				"Light",
			);
		}
	};

	// Contour lines climb by whole heavy ones a loop, so they end as they began.
	const heavy = Math.round(options.heavyLineEvery);
	const levels = clamp(Math.round(options.count), 1, MOST_LEVELS);
	const levelStep = 1 / (levels + 0.6);
	// The land is as high as makes each contour line a round number of meters, so that what's
	// written beside a top and what's written on the lines round it agree.
	const wanted = (780 + seededRandom(seed * 3 + 1)() * 2400) * levelStep;
	const interval = INTERVALS.find((meters) => meters >= wanted * 0.8) ?? 1000;
	const highest = interval / levelStep;
	const climb = mod(options.flowShift, 1) * own.climb * Math.max(heavy, 1);
	const contours = (
		color: string,
		{ sea: isSea = false, opacity = 1 }: { sea?: boolean; opacity?: number } = {},
	) => {
		if (!options.hasLines) {
			return [];
		}

		const all: { spots: TVec[]; level: number; isClosed: boolean }[] = [];
		const stroke = (isHeavy: boolean) =>
			patternStrokeOf(
				{ ...options, lineWidth: options.lineWidth * unit * (isHeavy ? 1.9 : 1) },
				{ kind: "solid", color: options.lineColor ?? withAlpha(color, opacity) },
			);
		const strokes = [stroke(false), stroke(true)];

		for (const [i, name] of ["thin", "heavy"].entries()) {
			line([], { color: name, width: 1, stroke: strokes[i] });
		}

		const [from, to] = isSea
			? [-Math.ceil(0.6 / levelStep), Math.ceil(Math.max(sea, 0) / levelStep)]
			: [1 - Math.ceil(climb), levels + 1];

		for (let k = from; k < to; k++) {
			// Where they lie on the land, whatever the water does: a tide goes over them.
			const level = (k + (isSea ? 0 : climb)) * levelStep;

			if (isSea ? level > sea - levelStep * 0.4 : level <= sea) {
				continue;
			}

			const isHeavy = !isSea && heavy > 0 && k % heavy === 0;

			for (const { spots, isClosed } of contourLines(land.grid, level)) {
				if (spots.length < 5) {
					continue;
				}

				const slim = isClosed ? slimLoop(spots, 0.4) : simplified(spots, 0.4);

				if (slim.length < 3) {
					continue;
				}

				line(slim, {
					color: isHeavy ? "heavy" : "thin",
					width: 1,
					isClosed,
					isSmooth: true,
					stroke: strokes[isHeavy ? 1 : 0],
					level,
				});

				if (isHeavy) {
					all.push({ spots, level, isClosed });
				}
			}
		}

		return all;
	};

	/** The land's tints, from the shore up. */
	const tint = (tints: { from: number; color: string }[], strength = 1) => {
		const amount = share("heightColors") * strength;

		for (const { from, color } of tints) {
			if (from > sea) {
				fillAbove(from, amount >= 1 ? color : mixColors(inks.paper, color, amount));
			}
		}
	};

	/** The sea over everything lower than it, in tints from the shore out to where it's deep. */
	const flood = (waters: string[], shore?: { color: string; width: number }) => {
		const grid = { ...land.grid, values: land.grid.values.map((value) => -value) };
		const regions = regionsOf(grid);
		waters.forEach((color, i) => {
			const { outlines, holes } = regions(-sea + i * 0.07);
			area(outlines, color, {
				name: "Water",
				holes,
				isSmooth: true,
				level: sea,
				line: i === 0 ? shore : undefined,
			});
		});
	};

	const woods = (color: string, level = 0.1) => {
		const amount = share("woods");

		if (amount <= 0) {
			return;
		}

		const { woodAt } = places();
		const grid = gridOf((x, y) => (heightAt(x, y) > sea + 0.006 ? woodAt(x, y) : -1), 7);
		fillWhere(grid, level + (0.6 - amount) * 0.9, color, "Woods");
	};

	/** The parts of a line that are on dry land. */
	const dryRuns = (spots: TVec[]) => {
		const runs: TVec[][] = [];
		let run: TVec[] = [];

		for (const spot of spots) {
			if (isDry(spot)) {
				run.push(spot);
			} else {
				runs.push(run);
				run = [];
			}
		}

		return [...runs, run].filter(({ length }) => length > 2);
	};

	const rivers = (color: string, strength = 1) => {
		const amount = share("rivers");

		if (amount <= 0) {
			return;
		}

		// More water shows smaller streams, and those already there grow.
		const least = lerp(16, 1.2, Math.sqrt(amount));

		for (const { spots, flows } of land.rivers) {
			const first = flows.findIndex((flow) => flow > least);

			if (first < 0 || spots.length - first < 5) {
				continue;
			}

			const most = Math.sqrt(flows[flows.length - 1]);
			const wide = clamp(0.3 + most * 0.3 * strength, 0.5, 6.5);

			for (const run of dryRuns(spots.slice(Math.max(first - 1, 0)))) {
				const [step, last] = [Math.max(Math.round(run.length / 22), 1), run.length - 1];
				const slim = run.filter((_, i) => i % step === 0 || i === last);
				line(slim, {
					color,
					width: round(Math.ceil(wide * 2) / 2),
					isRound: true,
					isSmooth: true,
					widthShares: slim.map((_, i) => 0.35 + (0.65 * i) / Math.max(slim.length - 1, 1)),
				});
			}
		}
	};

	/** The towns there are: how many goes by the setting, each where it was. */
	const towns = () => {
		const amount = share("towns");
		const placed = own.pieces.filter(({ kind }) => kind === "town").length;
		const all = places().towns;

		return all
			.slice(0, placed + Math.round((all.length - placed) * amount))
			.filter(({ at }) => isDry(at));
	};
	const roads = () => {
		const amount = share("roads");
		const all = places().roads;

		return all
			.slice(0, Math.ceil(all.length * amount))
			.flatMap(({ spots, isMain }) =>
				dryRuns(spots).map((run) => ({ spots: simplified(run, 0.7), isMain })),
			);
	};
	const railways = () => {
		const amount = share("railways");
		const all = places().railways;

		return all.slice(0, Math.ceil(all.length * amount)).flatMap(dryRuns);
	};

	// Whatever is written keeps off what's written already.
	const taken: [number, number, number, number][] = [];
	const [halfX, halfY] = [width / 2, height / 2];
	const edge = own.hasFrame ? 46 : 6;
	const isFree = (x0: number, y0: number, x1: number, y1: number) =>
		x0 > edge - halfX &&
		x1 < halfX - edge &&
		y0 > edge - halfY &&
		y1 < halfY - edge &&
		taken.every(([a, b, c, d]) => x1 <= a || x0 >= c || y1 <= b || y0 >= d);
	const keep = ([x, y]: TVec, reachX: number, reachY = reachX) => {
		taken.push([x - reachX, y - reachY, x + reachX, y + reachY]);
	};
	const hasRoom = ([x, y]: TVec, reachX: number, reachY = reachX) =>
		isFree(x - reachX, y - reachY, x + reachX, y + reachY);

	const faceOf = (wanted: TLetterFace | "typewriter" = look.face) => {
		const face = own.lettering === "auto" ? wanted : own.lettering;

		return face === "typewriter" ? undefined : face;
	};
	const write = (
		words: string,
		at: TVec,
		{
			face,
			halo,
			size,
			...rest
		}: Omit<IPenText, "face" | "halo"> & {
			face?: TLetterFace | "typewriter";
			halo?: string | null;
		},
	) => {
		pen.text(words, put(at), {
			...rest,
			size: size * unit * own.letterSize,
			face: faceOf(face),
			...(halo && { halo }),
		});
	};
	/** Has every character ready that words in a style may come to hold as the map moves. */
	const ready = (
		{ face, halo, size, ...rest }: Parameters<typeof write>[2],
		characters?: string,
	) => {
		pen.ready(
			{
				...rest,
				size: size * unit * own.letterSize,
				face: faceOf(face),
				...(halo && { halo }),
			},
			characters,
		);
	};
	const sizeOf = (
		lines: string[],
		size: number,
		face?: TLetterFace | "typewriter",
		spacing = 0,
	) => {
		const large = size * own.letterSize;

		return [
			Math.max(...lines.map((one) => textWidth(one, { size: large, face: faceOf(face), spacing }))),
			lines.length * large * 1.12,
		];
	};
	const names = share("names");
	let asked = 0;
	/**
	 * Words beside a place, wherever there's room for them; false if there's none. Each time one is
	 * asked for it's told whether it shows by how many names there are.
	 */
	const label = (at: TVec, lines: string[], wants: ILabel) => {
		const {
			color,
			size = 10,
			face,
			gap = 7,
			steps = 0,
			halo = inks.paper,
			box: filled,
			...rest
		} = wants;
		const [wide, tall] = sizeOf(lines, size, face, rest.spacing);
		const [w, h] = filled ? [wide + 7, tall + 5] : [wide, tall];
		const isShown = mod(asked++ * 0.618, 1) < names * 1.001;
		const besides = (gap: number): TVec[] => [
			[gap, -h / 2],
			[-gap - w, -h / 2],
			[-w / 2, gap],
			[-w / 2, -gap - h],
			[gap * 0.8, gap * 0.6],
			[gap * 0.8, -gap * 0.6 - h],
			[-gap * 0.8 - w, gap * 0.6],
			[-gap * 0.8 - w, -gap * 0.6 - h],
		];
		const spots: TVec[] = wants.isCentered
			? [[-w / 2, -h / 2]]
			: Array.from({ length: steps + 1 }, (_, i) => besides(gap + i * 5)).flat();

		for (const [dx, dy] of spots) {
			const [x, y] = [at[0] + dx, at[1] + dy];

			if (Math.abs(x + w / 2) + w / 2 > width / 2 || Math.abs(y + h / 2) + h / 2 > height / 2) {
				// Cut off by the edge, a word is only half of one.
				continue;
			}

			if (!wants.isCentered && !isFree(x - 1, y - 1, x + w + 1, y + h + 1)) {
				continue;
			}

			taken.push([x, y, x + w, y + h]);

			if (!isShown) {
				return true;
			}

			if (filled) {
				pen.lift();
				// Its box and letters stand together, however the land rises under them.
				const [px, py] = put([x, y], heightAt(at[0], at[1]));
				pen.area(
					[
						[
							[px, py],
							[px + w * unit, py],
							[px + w * unit, py + h * unit],
							[px, py + h * unit],
						],
					],
					filled,
					"Box",
					null,
					{ line: { color, width: 1.1 * unit } },
				);
			}

			const large = size * own.letterSize;
			lines.forEach((words, i) => {
				const left = x + (filled ? 3.5 : 0);
				const middle = y + (filled ? 2.5 : 0) + (i + 0.56) * large * 1.12;
				pen.text(words, put([left, middle], heightAt(at[0], at[1])), {
					color,
					size: large * unit,
					face: faceOf(face),
					...(rest.isBold && { isBold: true }),
					...(rest.spacing && { spacing: rest.spacing }),
					...(!filled && halo && { halo }),
				});
			});

			return true;
		}

		return false;
	};

	/** Places all over, no two near each other, in an order that never changes. */
	const strewn = (name: number, apart: number, most: number) => {
		const random = seededRandom(seed * 911 + name * 77 + 5);
		const spots: TVec[] = [];

		for (let i = 0; i < most * 5 && spots.length < most; i++) {
			const spot: TVec = [(random() - 0.5) * width, (random() - 0.5) * height];

			if (spots.every((other) => far(other, spot) > apart)) {
				spots.push(spot);
			}
		}

		return spots;
	};
	/** What goes along a line and comes round again, as it flows: where each is, and how it's turned. */
	const travelers = (lines: TVec[][], each = 1) => {
		const amount = share("travelers");
		const count = Math.round(lines.length * each * amount * 2);

		return Array.from({ length: Math.min(count, 60) }, (_, i) => {
			const own_ = lines[i % lines.length];
			const share_ = mod(i * 0.382 + 0.2 + options.flowShift, 1);
			const { at, way } = alongLine(own_, share_);

			// It grows from nothing at one end, and is gone at the other.
			return { at, way, size: clamp(Math.min(share_, 1 - share_) * 14, 0, 1) };
		});
	};
	/** The outline of a sign, turned to a way and put in its place. */
	const placed = (outline: TVec[], at: TVec, size: number, [cos, sin]: TVec = [1, 0]): TVec[] =>
		outline.map(([x, y]) => [
			at[0] + (x * cos - y * sin) * size,
			at[1] + (x * sin + y * cos) * size,
		]);

	return {
		options,
		own,
		pen,
		inks,
		unit,
		width,
		height,
		origin,
		land,
		places,
		placeOf,
		pieces: own.pieces,
		sea,
		flow: mod(options.flowShift, 1),
		share,
		put,
		line,
		area,
		dots,
		gridOf,
		fillAbove,
		fillWhere,
		landAbove,
		lightAt,
		slopeAt,
		shade,
		contours,
		levelStep,
		tint,
		flood,
		woods,
		rivers,
		towns,
		roads,
		railways,
		isDry,
		keep,
		hasRoom,
		write,
		ready,
		label,
		sizeOf,
		strewn,
		travelers,
		placed,
		dryRuns,
		/** How high a place is in meters, for what's written beside it. */
		metersAt: ([x, y]: TVec) => Math.max(Math.round(heightAt(x, y) * highest), 0),
		/** What's written on a contour line, always a round number, also while it climbs. */
		metersOf: (level: number) => Math.round(level / levelStep) * interval,
		random: (name: number) => seededRandom(seed * 577 + name * 131 + 17),
	};
};
export type TMapSheet = ReturnType<typeof makeSheet>;

/** Whether a paper is dark enough for light lines. */
export const isDarkColor = (color: string) => {
	const [r, g, b] = [1, 3, 5].map((from) => Number.parseInt(color.slice(from, from + 2), 16));

	return r * 0.3 + g * 0.59 + b * 0.11 < 110;
};
