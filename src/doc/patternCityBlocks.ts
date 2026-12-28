import { clamp, lerp } from "#/lib/math";

import {
	buildingOn,
	hall,
	house,
	type IBrief,
	type ITree,
	type IVolume,
	insetBy,
	landmarkOn,
	type TStanding,
	type TWindows,
	volume,
} from "./patternCityBuildings";
import {
	type ICityPlan,
	type ILaidPlace,
	type IPlot,
	ownRandom,
	type TCity,
	type TCityStyle,
} from "./patternCityPlan";
import { dealtOf } from "./patternCityThings";

/**
 * How a city's blocks are built up. A block is one thing: a row of slabs, a yard with houses all
 * round it, two rows of small ones with a ridge, a few towers, a square. What stands in it is of
 * one sort and nearly one height, which is what makes a city look laid out and not thrown.
 */

/** What lies on a block's ground, under what stands there. */
export interface IPatch extends IPlot {
	kind: "lawn" | "path" | "water";
}

export interface IBuiltBlock {
	/** From the front to the back. */
	standing: TStanding[];
	patches: IPatch[];
	/** Its houses belong together, so they share what's thrown for their colors. */
	isAlike: boolean;
}

export interface IBlockSetting {
	style: TCityStyle;
	plan: ICityPlan;
	seed: number;
	city: TCity;
	/** How high they usually stand by how far it's grown there, and how much one differs from the next. */
	usualHeight: (growth: number) => number;
	/** How high a house on a plot can be and still have its top in the picture. */
	roomOver: (plot: IPlot) => number;
	stray: number;
	/** The shade of a building so tall at a place, from 0 to 1. */
	shadeOf: (height: number, quarter: number) => number;
	/** How high a tower put down by hand stands. */
	towerHeight: (place: ILaidPlace) => number;
	/** The towers put down by hand that stand in this block. */
	towers: { place: ILaidPlace; plot: IPlot }[];
	/** Its number each way, for its throws. */
	a: number;
	b: number;
}

/** How much wider and taller trees of a sort are than a round one. */
const TREES = {
	round: { wide: 1, tall: 0.34, more: 0.14 },
	pointed: { wide: 1, tall: 0.6, more: 0.35 },
	tall: { wide: 0.7, tall: 0.6, more: 0.32 },
} as const;

/** A tree of one of a city's sorts, or none where it has none: `large` is how large it's thrown. */
const treeOf = (
	{ trees }: TCity,
	sort: number,
	{ i, j, wide, large }: { i: number; j: number; wide: number; large: number },
): ITree[] => {
	const own = trees[sort];

	if (!own) {
		return [];
	}

	const { wide: across, tall, more } = TREES[own.kind];

	return [
		{
			kind: "tree",
			i,
			j,
			radius: wide * across * own.size,
			height: (tall + large * more) * own.size,
			sort,
		},
	];
};

/** The sort of tree that comes up for a number from 0 to 1. */
const treeSortAt = ({ trees }: TCity, at: number) => dealtOf(trees, ({ share }) => share, at);

const middleOf = ({ i0, j0, i1, j1 }: IPlot): [number, number] => [(i0 + i1) / 2, (j0 + j1) / 2];

/** A plot cut in two again and again, each part so many plots a side at most: the front one first. */
const partsOf = (plot: IPlot, most: number, random: () => number): IPlot[] => {
	const [length, depth] = [plot.i1 - plot.i0, plot.j1 - plot.j0];
	const longer = Math.max(length, depth);
	const [share, stops] = [random(), random()];

	if (longer <= 1.01 || (longer <= most + 0.01 && stops < 0.75)) {
		return [plot];
	}

	const cut = clamp(Math.round(longer * (0.3 + share * 0.4)), 1, Math.max(longer - 1, 1));
	const [front, back]: [IPlot, IPlot] =
		length >= depth
			? [
					{ ...plot, i0: plot.i0 + cut },
					{ ...plot, i1: plot.i0 + cut },
				]
			: [
					{ ...plot, j0: plot.j0 + cut },
					{ ...plot, j1: plot.j0 + cut },
				];

	return [...partsOf(front, most, random), ...partsOf(back, most, random)];
};

/** What's left of a plot round another inside it: before it and after it, from the front. */
const roundOf = (whole: IPlot, inner: IPlot) => {
	const across = { ...whole, i0: inner.i0, i1: inner.i1 };
	const isRoom = ({ i0, j0, i1, j1 }: IPlot) => i1 - i0 > 0.4 && j1 - j0 > 0.4;

	return {
		front: [
			{ ...whole, i0: inner.i1 },
			{ ...across, j0: inner.j1 },
		].filter(isRoom),
		back: [
			{ ...across, j1: inner.j0 },
			{ ...whole, i1: inner.i0 },
		].filter(isRoom),
	};
};

/** The room between houses in one block. */
const GAP = 0.07;

const WINDOWS: TWindows[] = ["grid", "grid", "bands", "strips", "few"];

export const builtBlock = (block: IPlot, setting: IBlockSetting): IBuiltBlock => {
	const { style, plan, seed, city, usualHeight, roomOver, stray, shadeOf, towers, towerHeight } =
		setting;
	const { a, b } = setting;
	const random = ownRandom(seed, a, b, 3);
	const thrown = {
		sort: random(),
		windows: random(),
		way: random(),
		isEmpty: random(),
		rhythm: random(),
	};
	// Trees of one sort stand together.
	const trees = treeSortAt(city, ownRandom(seed, a, b, 14)());
	let isAlike = false;
	const [ci, cj] = middleOf(block);
	const growth = plan.growthAt(ci, cj);
	const quarter = plan.quarterAt(ci, cj);
	const patches: IPatch[] = [];
	const heightAt = (plot: IPlot, share: number) => {
		const here = plan.growthAt(...middleOf(plot));
		const usual = usualHeight(here);
		// Where it's tall most houses stay under the few that rise over them, as a skyline does.
		const height = usual * lerp(1, lerp(0.7 + share * 0.6, 0.4 + share ** 1.6 * 1.25, here), stray);

		return Math.min(height, roomOver(plot) * lerp(0.86, 1, share));
	};
	const windows = style === "blocks" ? "few" : WINDOWS[Math.floor(thrown.windows * 5)];
	const briefFor = (plot: IPlot, salt: number, more: Partial<IBrief> = {}): IBrief => {
		const own = ownRandom(
			seed,
			a * 64 + Math.round(plot.i0 - block.i0) * 8,
			b * 64 + Math.round(plot.j0 - block.j0) * 8,
			salt,
		);
		const height = heightAt(plot, own());

		return {
			height,
			shade: shadeOf(height, quarter),
			windows,
			random: own,
			detail: style === "blocks" ? 0 : city.detail,
			salt: Math.floor(own() * 1e6),
			...more,
		};
	};
	const treesIn = (plot: IPlot, apart: number, share: number): TStanding[] => {
		const [length, depth] = [plot.i1 - plot.i0, plot.j1 - plot.j0];
		const [columns, rows] = [Math.floor(length / apart), Math.floor(depth / apart)];
		const grown: TStanding[] = [];

		// Taken from the front, along the way it's looked at.
		for (let away = 0; away <= columns + rows - 2; away++) {
			for (let k = Math.max(0, away - rows + 1); k <= Math.min(away, columns - 1); k++) {
				const [column, row] = [columns - 1 - k, rows - 1 - (away - k)];
				const own = ownRandom(seed, a * 97 + column, b * 89 + row, 5);
				const [isIn, x, y, large] = [own(), own(), own(), own()];

				if (isIn < share * city.greenery * 1.4) {
					grown.push(
						...treeOf(city, trees, {
							i: plot.i0 + ((column + 0.5 + (x - 0.5) * 0.5) * length) / columns,
							j: plot.j0 + ((row + 0.5 + (y - 0.5) * 0.5) * depth) / rows,
							wide: apart * (0.26 + large * 0.12),
							large,
						}),
					);
				}
			}
		}

		return grown;
	};
	const inside = insetBy(block, 0.14);

	const landmarkOf = ({ place, plot }: IBlockSetting["towers"][number]) =>
		landmarkOn(insetBy(plot, 0.1), place, {
			height: towerHeight(place),
			salt: Math.floor(ownRandom(seed, place.i * 10, place.j * 10, 9)() * 1e6),
		});

	/** A plot built up as its block is, round the towers someone put in it. */
	const fill = (plot: IPlot, left: IBlockSetting["towers"]): TStanding[] => {
		const [tower, ...rest] = left;

		if (tower) {
			const { front, back } = roundOf(plot, tower.plot);
			const isIn = (part: IPlot, one: IPlot) =>
				one.i0 >= part.i0 - 0.01 &&
				one.i1 <= part.i1 + 0.01 &&
				one.j0 >= part.j0 - 0.01 &&
				one.j1 <= part.j1 + 0.01;
			const build = (part: IPlot) =>
				fill(
					part,
					rest.filter((one) => isIn(part, one.plot)),
				);

			return [...front.flatMap(build), landmarkOf(tower), ...back.flatMap(build)];
		}

		return built(plot);
	};

	const built = (plot: IPlot): TStanding[] => {
		const [length, depth] = [plot.i1 - plot.i0, plot.j1 - plot.j0];
		const isTall = growth > 0.42;

		if (style === "blocks") {
			return partsOf(plot, 1.5, random).map((part) => {
				const brief = briefFor(part, 1);

				return volume(insetBy(part, GAP), 0, brief.height, {
					shade: brief.shade,
					windows: "few",
					salt: brief.salt,
				});
			});
		}

		if (style === "oldTown") {
			return townBlock(plot);
		}

		if (isTall) {
			return partsOf(plot, 2, random).map((part) =>
				buildingOn(insetBy(part, GAP), briefFor(part, 1)),
			);
		}

		const sort = thrown.sort;

		if (Math.min(length, depth) >= 2.6 && sort < 0.3) {
			return yardBlock(plot, 0.95);
		}

		if (sort < 0.55 && Math.max(length, depth) >= 2) {
			return slabs(plot);
		}

		if (growth < 0.2 && sort < 0.82) {
			return rows(plot);
		}

		if (growth < 0.26 && sort > 0.9) {
			patches.push({ ...plot, kind: "lawn" });

			return partsOf(plot, 2.4, random).map((part) => {
				const brief = briefFor(part, 1);

				return hall(insetBy(part, 0.12), { ...brief, height: 0.5 + brief.height * 0.12 });
			});
		}

		return partsOf(plot, 1.6, random).map((part) =>
			buildingOn(insetBy(part, GAP), briefFor(part, 1)),
		);
	};

	/** Houses along all four sides, one height and one look, and a garden in the middle. */
	const yardBlock = (plot: IPlot, wide: number): TStanding[] => {
		const yard = insetBy(plot, wide);
		isAlike = true;
		patches.push({ ...yard, kind: "lawn" });
		const { height, shade, salt, random: own } = briefFor(plot, 2);
		const low = clamp(height, 0.6, 2.2);
		const wing = (part: IPlot, k: number): IVolume => {
			const rises = own() < 0.3 ? 0.34 : 0;
			const brief = briefFor(part, 3 + k, {
				height: low + rises,
				shade: shade + rises * 0.12,
				windows,
				salt: salt + k,
			});

			return buildingOn(part, { ...brief, random: () => 0.99 });
		};
		const sides: IPlot[] = [
			{ ...plot, i0: yard.i1 },
			{ i0: plot.i0, i1: yard.i1 - 0.02, j0: yard.j1, j1: plot.j1 },
		];
		const backs: IPlot[] = [
			{ i0: yard.i0 + 0.02, i1: yard.i1 - 0.02, j0: plot.j0, j1: yard.j0 },
			{ i0: plot.i0, i1: yard.i0, j0: plot.j0, j1: yard.j1 - 0.02 },
		];

		return [
			...sides.map(wing),
			...treesIn(insetBy(yard, 0.05), 0.5, 0.75),
			...backs.map((part, k) => wing(part, k + 2)),
		];
	};

	/** Long houses side by side, all alike, with green between them. */
	const slabs = (plot: IPlot): TStanding[] => {
		const [length, depth] = [plot.i1 - plot.i0, plot.j1 - plot.j0];
		const isAlongI = thrown.way < 0.5;
		const across = isAlongI ? depth : length;
		const count = Math.max(Math.round(across / 1.35), 1);
		const step = across / count;
		isAlike = true;
		patches.push({ ...plot, kind: "lawn" });
		const { height, shade, random: own, salt } = briefFor(plot, 2);
		const climbs = (own() - 0.5) * stray * 0.7;

		return Array.from({ length: count }, (_, k) => count - 1 - k).flatMap((k) => {
			const from = k * step + 0.08;
			const to = from + step * 0.58;
			const part: IPlot = isAlongI
				? { ...plot, j0: plot.j0 + from, j1: plot.j0 + to }
				: { ...plot, i0: plot.i0 + from, i1: plot.i0 + to };
			const green: IPlot = isAlongI
				? { ...plot, j0: plot.j0 + to + 0.05, j1: plot.j0 + (k + 1) * step }
				: { ...plot, i0: plot.i0 + to + 0.05, i1: plot.i0 + (k + 1) * step };
			const tall = Math.max(height * (1 + climbs * (k - (count - 1) / 2)), 0.5);
			const brief = briefFor(part, 4 + k, {
				height: tall,
				shade: shadeOf(tall, quarter),
				salt: salt + k,
			});

			return [
				...treesIn(green, Math.min(step * 0.36, 0.48), 0.6),
				shade > 2 ? volume(part, 0, tall, {}) : buildingOn(part, { ...brief, random: () => 0.99 }),
			];
		});
	};

	/** Two rows of small houses with a ridge, back to back, their gardens between. */
	const rows = (plot: IPlot): TStanding[] => {
		const [length, depth] = [plot.i1 - plot.i0, plot.j1 - plot.j0];
		const isAlongI = length >= depth;
		const long = isAlongI ? length : depth;
		const count = Math.max(Math.round(long / 0.72), 2);
		const deep = Math.min((isAlongI ? depth : length) * 0.36, 1);
		patches.push({ ...plot, kind: "lawn" });
		const { height } = briefFor(plot, 2);
		const row = (isFront: boolean): IVolume[] =>
			Array.from({ length: count }, (_, k) => count - 1 - k).map((k) => {
				const [from, to] = [(k * long) / count + 0.05, ((k + 1) * long) / count - 0.05];
				const part: IPlot = isAlongI
					? {
							i0: plot.i0 + from,
							i1: plot.i0 + to,
							j0: isFront ? plot.j1 - deep : plot.j0,
							j1: isFront ? plot.j1 : plot.j0 + deep,
						}
					: {
							j0: plot.j0 + from,
							j1: plot.j0 + to,
							i0: isFront ? plot.i1 - deep : plot.i0,
							i1: isFront ? plot.i1 : plot.i0 + deep,
						};
				const own = ownRandom(seed, a * 31 + k, b * 37 + (isFront ? 1 : 0), 7);
				const tall = clamp(height * 0.7, 0.36, 0.8) + own() * 0.12 * stray;

				return house(
					part,
					{
						height: tall,
						shade: shadeOf(0.5, quarter),
						roofShade: clamp(shadeOf(0.5, quarter) + 0.26 + own() * 0.12, 0, 1),
						windows: "few",
						random: own,
						detail: city.detail,
						salt: Math.floor(own() * 1e6),
					},
					isAlongI ? "ridgeI" : "ridgeJ",
				);
			});
		const garden = isAlongI
			? { ...plot, j0: plot.j0 + deep + 0.05, j1: plot.j1 - deep - 0.05 }
			: { ...plot, i0: plot.i0 + deep + 0.05, i1: plot.i1 - deep - 0.05 };

		return [...row(true), ...treesIn(garden, 0.48, 0.6), ...row(false)];
	};

	/** An old town's block: houses wall to wall round its yards, every roof with a ridge. */
	const townBlock = (plot: IPlot): TStanding[] => {
		const yard = insetBy(plot, 0.86);
		const { height } = briefFor(plot, 2);
		const low = clamp(height, 0.55, 1.7);
		const wing = (part: IPlot, along: "ridgeI" | "ridgeJ", salt: number): IVolume[] => {
			const long = along === "ridgeI" ? part.i1 - part.i0 : part.j1 - part.j0;
			const houses: IVolume[] = [];
			const own = ownRandom(seed, a * 41 + salt, b * 43, 8);

			for (let from = long; from > 0.05; ) {
				let wide = 0.5 + own() * 0.65;

				if (from - wide < 0.45) {
					wide = from;
				}

				const place: IPlot =
					along === "ridgeI"
						? { ...part, i0: part.i0 + from - wide, i1: part.i0 + from }
						: { ...part, j0: part.j0 + from - wide, j1: part.j0 + from };
				const tall = low * lerp(1, 0.72 + own() * 0.6, stray);
				const shade = shadeOf(tall, quarter) * 0.62;
				houses.push(
					house(
						place,
						{
							height: tall,
							shade,
							roofShade: 0.72 + own() * 0.2,
							windows: "few",
							random: own,
							detail: city.detail,
							salt: Math.floor(own() * 1e6),
						},
						along,
					),
				);
				from -= wide;
			}

			return houses;
		};

		if (Math.min(yard.i1 - yard.i0, yard.j1 - yard.j0) < 0.3) {
			const isAlongI = plot.i1 - plot.i0 >= plot.j1 - plot.j0;

			return wing(plot, isAlongI ? "ridgeI" : "ridgeJ", 1);
		}

		patches.push({ ...yard, kind: "lawn" });

		return [
			...wing({ ...plot, i0: yard.i1 }, "ridgeJ", 1),
			...wing({ i0: plot.i0, i1: yard.i1, j0: yard.j1, j1: plot.j1 }, "ridgeI", 2),
			...treesIn(yard, 0.45, 0.7),
			...wing({ i0: yard.i0, i1: yard.i1, j0: plot.j0, j1: yard.j0 }, "ridgeI", 3),
			...wing({ i0: plot.i0, i1: yard.i0, j0: plot.j0, j1: yard.j1 }, "ridgeJ", 4),
		];
	};

	/** Trees in a row along the edges of a plot, from the front. */
	const treesRound = (plot: IPlot, apart: number): TStanding[] => {
		const [columns, rows] = [
			Math.max(Math.round((plot.i1 - plot.i0) / apart), 1),
			Math.max(Math.round((plot.j1 - plot.j0) / apart), 1),
		];
		const grown: ITree[] = [];

		for (let column = 0; column <= columns; column++) {
			for (let row = 0; row <= rows; row++) {
				if (column === 0 || row === 0 || column === columns || row === rows) {
					grown.push(
						...treeOf(city, trees, {
							i: lerp(plot.i0, plot.i1, column / columns),
							j: lerp(plot.j0, plot.j1, row / rows),
							wide: apart * 0.32,
							large: 0.5,
						}),
					);
				}
			}
		}

		return grown.sort((one, other) => other.i + other.j - one.i - one.j);
	};

	/** A field to play on, with its lines, and trees round it. */
	const pitch = (): TStanding[] => {
		patches.push({ ...inside, kind: "lawn" });
		const field = insetBy(inside, 0.55);
		const [long, wide] = [field.i1 - field.i0, field.j1 - field.j0];

		if (Math.min(long, wide) < 0.8) {
			return treesIn(inside, 0.62, 0.5);
		}

		const isAlongI = long >= wide;
		const line = 0.045;
		/** A line round part of the field, given along it and across it as shares. */
		const lineRound = (from: number, to: number, low: number, high: number) => {
			const [a0, a1] = [from, to].map((at) =>
				isAlongI ? lerp(field.i0, field.i1, at) : lerp(field.j0, field.j1, at),
			);
			const [b0, b1] = [low, high].map((at) =>
				isAlongI ? lerp(field.j0, field.j1, at) : lerp(field.i0, field.i1, at),
			);
			const across = (a: number): IPlot =>
				isAlongI
					? { i0: a - line, i1: a + line, j0: b0 - line, j1: b1 + line }
					: { i0: b0 - line, i1: b1 + line, j0: a - line, j1: a + line };
			const along = (b: number): IPlot =>
				isAlongI
					? { i0: a0 - line, i1: a1 + line, j0: b - line, j1: b + line }
					: { i0: b - line, i1: b + line, j0: a0 - line, j1: a1 + line };
			patches.push(
				...[across(a0), across(a1), along(b0), along(b1)].map((one) => ({
					...one,
					kind: "path" as const,
				})),
			);
		};
		lineRound(0, 0.5, 0, 1);
		lineRound(0.5, 1, 0, 1);
		lineRound(0, 0.17, 0.25, 0.75);
		lineRound(0.83, 1, 0.25, 0.75);

		return city.greenery > 0.08 ? treesRound(insetBy(inside, 0.2), 0.5) : [];
	};

	/** The square an old town keeps open round its towers, so they stand free of the roofs. */
	const squareRoundTowers = (): TStanding[] => {
		patches.push({ ...inside, kind: "lawn" });

		for (const { plot } of towers) {
			patches.push({ ...insetBy(plot, -0.3), kind: "path" });
		}

		// A fountain beside the first, where there's room for one.
		const { front, back } = roundOf(insetBy(inside, 0.4), insetBy(towers[0].plot, -0.3));
		const isFree = (one: IPlot) =>
			towers.every(
				({ plot }) =>
					one.i1 < plot.i0 - 0.3 ||
					one.i0 > plot.i1 + 0.3 ||
					one.j1 < plot.j0 - 0.3 ||
					one.j0 > plot.j1 + 0.3,
			);
		const fountains = [...front, ...back].flatMap((part) => {
			const [mi, mj] = middleOf(part);
			const half = Math.min(part.i1 - part.i0, part.j1 - part.j0, 1.8) * 0.3;
			const pool: IPlot = { i0: mi - half, i1: mi + half, j0: mj - half, j1: mj + half };

			return half > 0.3 && isFree(pool) ? [{ pool, half }] : [];
		});
		const [largest] = fountains.sort((one, other) => other.half - one.half);

		if (largest) {
			const { pool } = largest;
			patches.push({ ...insetBy(pool, -0.16), kind: "path" }, { ...pool, kind: "water" });
		}

		const border = city.greenery > 0.08 ? treesRound(insetBy(inside, 0.2), 0.42) : [];
		const isClear = (one: TStanding) =>
			!("sort" in one) ||
			towers.every(
				({ plot }) =>
					one.i < plot.i0 - 0.25 ||
					one.i > plot.i1 + 0.25 ||
					one.j < plot.j0 - 0.25 ||
					one.j > plot.j1 + 0.25,
			);

		return [
			...border
				.filter(isClear)
				.flatMap((one) => ("sort" in one ? [{ away: one.i + one.j, one: one as TStanding }] : [])),
			...towers.map((tower) => ({
				away: (tower.plot.i0 + tower.plot.i1 + tower.plot.j0 + tower.plot.j1) / 2,
				one: landmarkOf(tower) as TStanding,
			})),
		]
			.sort((one, other) => other.away - one.away)
			.map(({ one }) => one);
	};

	/** An open square: a grove, a field to play on, or a lawn or paving round a fountain. */
	const square = (): TStanding[] => {
		const { rhythm } = thrown;
		const hasTrees = city.greenery > 0.08;

		if (rhythm < 0.42) {
			patches.push({ ...inside, kind: "lawn" });

			return treesIn(inside, 0.62, 0.62);
		}

		if (rhythm < 0.62) {
			return pitch();
		}

		const [mi, mj] = middleOf(inside);
		const wide = Math.min(inside.i1 - inside.i0, inside.j1 - inside.j0);
		const pool: IPlot = {
			i0: mi - wide * 0.2,
			i1: mi + wide * 0.2,
			j0: mj - wide * 0.2,
			j1: mj + wide * 0.2,
		};

		if (rhythm < 0.82) {
			patches.push({ ...inside, kind: "lawn" });
			patches.push({ ...inside, i0: mi - 0.12, i1: mi + 0.12, kind: "path" });
			patches.push({ ...inside, j0: mj - 0.12, j1: mj + 0.12, kind: "path" });
		} else {
			patches.push({ ...insetBy(inside, 0.55), kind: "path" });
		}

		patches.push({ ...insetBy(pool, -0.14), kind: "path" }, { ...pool, kind: "water" });

		return hasTrees ? treesRound(insetBy(inside, 0.24), 0.52) : [];
	};

	// Blocks go one by one as the city empties, those left staying as they were.
	// The middle of it is the last to empty.
	const isBuilt = thrown.isEmpty < 0.1 + city.fullness * (0.88 + growth * 0.25);
	const isSquare = style === "oldTown" && towers.length > 0;
	const isFilled = towers.length > 0 || isBuilt;
	const standing = isSquare ? squareRoundTowers() : isFilled ? fill(inside, towers) : square();

	return { standing, patches, isAlike };
};

/** A park's block: trees in groves, paths across it and now and then a pond; or a lake's. */
export const greenBlock = (
	block: IPlot,
	place: ILaidPlace,
	{
		seed,
		city,
		towers,
		towerHeight,
		a,
		b,
	}: Pick<IBlockSetting, "seed" | "city" | "towers" | "towerHeight" | "a" | "b">,
): IBuiltBlock => {
	const patches: IPatch[] = [];
	const standing: { away: number; one: TStanding }[] = [];
	const random = ownRandom(seed, a, b, 11);
	const main = treeSortAt(city, random());
	const apart = 0.5;
	const columns = Math.floor((block.i1 - block.i0) / apart);
	const rows = Math.floor((block.j1 - block.j0) / apart);
	const pathI = lerp(block.i0, block.i1, 0.3 + random() * 0.4);
	const pathJ = lerp(block.j0, block.j1, 0.3 + random() * 0.4);
	const isLake = place.kind === "lake";
	const pond =
		!isLake && random() < 0.5 && Math.min(columns, rows) > 5
			? {
					i0: lerp(block.i0, pathI, 0.18),
					i1: lerp(block.i0, pathI, 0.82),
					j0: lerp(block.j0, pathJ, 0.18),
					j1: lerp(block.j0, pathJ, 0.82),
				}
			: null;

	if (!isLake) {
		patches.push(
			{ ...block, i0: pathI - 0.09, i1: pathI + 0.09, kind: "path" },
			{ ...block, j0: pathJ - 0.09, j1: pathJ + 0.09, kind: "path" },
		);
	}

	for (let column = 0; column < columns; column++) {
		for (let row = 0; row < rows; row++) {
			const own = ownRandom(seed, a * 97 + column, b * 89 + row, 12);
			const [isIn, x, y, large, isOther, other] = Array.from({ length: 6 }, () => own());
			const i = block.i0 + ((column + 0.5 + (x - 0.5) * 0.7) * (block.i1 - block.i0)) / columns;
			const j = block.j0 + ((row + 0.5 + (y - 0.5) * 0.7) * (block.j1 - block.j0)) / rows;
			const isOnPath =
				Math.min(Math.abs(i - pathI), Math.abs(j - pathJ)) < 0.24 ||
				(pond !== null &&
					i > pond.i0 - 0.2 &&
					i < pond.i1 + 0.2 &&
					j > pond.j0 - 0.2 &&
					j < pond.j1 + 0.2);
			const isInTower = towers.some(
				({ plot }) =>
					i > plot.i0 - 0.2 && i < plot.i1 + 0.2 && j > plot.j0 - 0.2 && j < plot.j1 + 0.2,
			);
			// Thick in some places and open in others.
			const grove = 0.5 + 0.5 * Math.sin(i * 1.3 + seed) * Math.cos(j * 1.1 - seed * 0.7);

			if (!isLake && !isOnPath && !isInTower && isIn < city.greenery * (0.25 + grove * 1.1)) {
				// Mostly of one sort, with a few others among them.
				const sort = isOther < 0.2 ? treeSortAt(city, other) : main;

				for (const one of treeOf(city, sort, { i, j, wide: 0.15 + large * 0.09, large })) {
					standing.push({ away: i + j, one });
				}
			}
		}
	}

	if (pond) {
		patches.push({ ...pond, kind: "water" });
	}

	for (const { place: tower, plot } of towers) {
		standing.push({
			away: plot.i1 + plot.j1,
			one: landmarkOn(insetBy(plot, 0.1), tower, {
				height: towerHeight(tower),
				salt: Math.floor(random() * 1e6),
			}),
		});
	}

	return {
		patches,
		isAlike: false,
		standing: standing.sort((one, other) => other.away - one.away).map(({ one }) => one),
	};
};
