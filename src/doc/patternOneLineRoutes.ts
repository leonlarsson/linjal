import { clamp, mod, seededRandom, type TVec } from "#/lib/math";

/**
 * Ways through a grid that come by every square once and never cross themselves, for a line
 * that fills a picture. Each is worked out for the very grid it's asked for, so nothing has to
 * be cut off at the edges, which would leave a line in pieces. Places are in squares: a stop's
 * middle, the grid's corner at 0, 0.
 */

/** One place the line comes by: a square's middle and how large the square is. */
export interface IStop {
	x: number;
	y: number;
	size: number;
}

export interface IRoute {
	stops: IStop[];
	/** Whether the last stop is beside the first, so the line comes back round. */
	isClosed: boolean;
}

/** What a grid's sides must be for a style's way through it to work out. */
export type TSides = "any" | "even" | "odd";

interface IAsked {
	columns: number;
	rows: number;
	seed: number;
	/** How far it strays from even, from 0 to 1: what that means is each style's own. */
	stray: number;
	/** How many keys lie side by side, for the style made of them. */
	count: number;
}

type TSquare = [number, number];

const stopsOf = (squares: TSquare[]): IStop[] =>
	squares.map(([column, row]) => ({ x: column + 0.5, y: row + 0.5, size: 1 }));

/**
 * The folding curve for a rectangle of even sides: each part is walked by three or two smaller
 * ones, the first and last of them turned on their side. `stray` moves where parts are split,
 * always by a whole even number, so every part can still be walked from corner to corner.
 */
const foldedRoute = ({ columns, rows, seed, stray }: IAsked): IRoute => {
	const random = seededRandom(seed * 7213 + 11);
	const squares: TSquare[] = [];
	/** An even share of a side, halfway unless it strays. */
	const splitOf = (side: number) => {
		const [throwOf, half] = [random() - 0.5, side / 2];
		const moved = half + throwOf * side * 0.72 * stray;

		return clamp(Math.round(moved / 2) * 2, 2, Math.max(Math.ceil(side / 2) * 2 - 2, 2));
	};
	/** Walks a part from a corner, `along` one side (its long way to go) by `across` the other. */
	const walk = (at: TSquare, along: TVec, across: TVec) => {
		const [long, wide] = [Math.abs(along[0] + along[1]), Math.abs(across[0] + across[1])];
		const [da, db]: TVec[] = [
			[Math.sign(along[0]), Math.sign(along[1])],
			[Math.sign(across[0]), Math.sign(across[1])],
		];

		if (wide === 1 || long === 1) {
			const [step, count] = wide === 1 ? [da, long] : [db, wide];

			for (let i = 0; i < count; i++) {
				squares.push([at[0] + step[0] * i, at[1] + step[1] * i]);
			}

			return;
		}

		if (long * 2 > wide * 3) {
			const first = splitOf(long);
			const rest = long - first;
			walk(at, [da[0] * first, da[1] * first], across);
			walk([at[0] + da[0] * first, at[1] + da[1] * first], [da[0] * rest, da[1] * rest], across);

			return;
		}

		const up = wide > 2 ? splitOf(wide) : 1;
		const near = Math.floor(long / 2);
		const far = long - near;
		walk(at, [db[0] * up, db[1] * up], [da[0] * near, da[1] * near]);
		walk([at[0] + db[0] * up, at[1] + db[1] * up], along, [
			db[0] * (wide - up),
			db[1] * (wide - up),
		]);
		walk(
			[
				at[0] + da[0] * (long - 1) + db[0] * (up - 1),
				at[1] + da[1] * (long - 1) + db[1] * (up - 1),
			],
			[-db[0] * up, -db[1] * up],
			[-da[0] * far, -da[1] * far],
		);
	};
	walk([0, 0], [columns, 0], [0, rows]);

	return { stops: stopsOf(squares), isClosed: false };
};

/**
 * Back and forth, in patches: one patch is plain rows, and as `stray` goes up the picture is
 * split into more and smaller ones, each its own way round, down to folds of three by three.
 * Every side is odd, so a patch walked either way ends at the corner across from its start,
 * where the next one begins.
 */
const switchbackRoute = ({ columns, rows, seed, stray }: IAsked): IRoute => {
	const random = seededRandom(seed * 5381 + 23);
	const squares: TSquare[] = [];
	const longest = Math.max(columns, rows);
	// From the whole picture down to a fold, by even steps of how many times smaller.
	const largest = stray <= 0 ? longest : 3 * (longest / 3) ** ((1 - stray) ** 1.35 * 0.8);
	/** Three odd parts of an odd side, near a third each. */
	const partsOf = (side: number): number[] => {
		const oddNear = (value: number, most: number) =>
			clamp(Math.round((value - 1) / 2) * 2 + 1, 1, most);
		const throwOf = () => 1 + (random() - 0.5) * 0.9 * Math.min(stray * 1.5, 1);
		const first = oddNear((side / 3) * throwOf(), side - 2);
		const second = oddNear(((side - first) / 2) * throwOf(), side - first - 1);

		return [first, second, side - first - second];
	};
	const walk = (from: TSquare, to: TSquare, isOnItsSide: boolean) => {
		const [wide, tall] = [Math.abs(to[0] - from[0]) + 1, Math.abs(to[1] - from[1]) + 1];
		const [dx, dy] = [to[0] >= from[0] ? 1 : -1, to[1] >= from[1] ? 1 : -1];
		const [limit, turned] = [largest * (0.75 + random() * 0.6), random()];
		const isSplitAcross = wide >= tall;
		const side = isSplitAcross ? wide : tall;

		if (side > Math.max(limit, 3) && stray > 0) {
			const [first, second] = partsOf(side);
			const ends = [0, first, first + second, side];

			for (let part = 0; part < 3; part++) {
				// Up one part and down the next: each starts beside where the last one ended.
				const isBack = part === 1;
				const [low, high] = [ends[part], ends[part + 1] - 1];
				const [a, b] = isBack ? [1, 0] : [0, 1];

				if (isSplitAcross) {
					const ys = [from[1], to[1]];
					walk([from[0] + dx * low, ys[a]], [from[0] + dx * high, ys[b]], !isOnItsSide);
				} else {
					const xs = [from[0], to[0]];
					walk([xs[a], from[1] + dy * low], [xs[b], from[1] + dy * high], !isOnItsSide);
				}
			}

			return;
		}

		// A narrow patch runs along itself oftener than not: long runs beside short ones.
		const isDown = stray > 0 && turned < (tall > wide ? 0.7 : wide > tall ? 0.3 : 0.5);
		const [lines, length] = isDown ? [wide, tall] : [tall, wide];

		for (let line = 0; line < lines; line++) {
			for (let i = 0; i < length; i++) {
				const along = line % 2 === 0 ? i : length - 1 - i;
				squares.push(
					isDown
						? [from[0] + dx * line, from[1] + dy * along]
						: [from[0] + dx * along, from[1] + dy * line],
				);
			}
		}
	};
	walk([0, 0], [columns - 1, rows - 1], false);

	return { stops: stopsOf(squares), isClosed: false };
};

/** Round and round from a corner in to the middle. */
const spiralRoute = ({ columns, rows }: IAsked): IRoute => {
	const squares: TSquare[] = [];
	let [left, top, right, bottom] = [0, 0, columns - 1, rows - 1];

	while (left <= right && top <= bottom) {
		for (let x = left; x <= right; x++) {
			squares.push([x, top]);
		}

		for (let y = top + 1; y <= bottom; y++) {
			squares.push([right, y]);
		}

		if (top < bottom) {
			for (let x = right - 1; x >= left; x--) {
				squares.push([x, bottom]);
			}
		}

		if (left < right) {
			for (let y = bottom - 1; y > top; y--) {
				squares.push([left, y]);
			}
		}

		left++;
		top++;
		right--;
		bottom--;
	}

	return { stops: stopsOf(squares), isClosed: false };
};

/** Which squares of a coarse grid are joined to the one on their right, and to the one below. */
interface ITree {
	columns: number;
	rows: number;
	toRight: Uint8Array;
	below: Uint8Array;
}

const emptyTree = (columns: number, rows: number): ITree => ({
	columns,
	rows,
	toRight: new Uint8Array(columns * rows),
	below: new Uint8Array(columns * rows),
});

const join = (tree: ITree, a: TSquare, b: TSquare) => {
	const [x, y] = [Math.min(a[0], b[0]), Math.min(a[1], b[1])];
	(a[1] === b[1] ? tree.toRight : tree.below)[y * tree.columns + x] = 1;
};

/**
 * The line round a tree that joins every square of a coarse grid: along one side of it and back
 * along the other, four times as many squares. A tree has no rings in it, so it's always one
 * line, and it ends where it began.
 */
const roundTree = ({ columns, toRight, below }: ITree): IRoute => {
	const squares: TSquare[] = [];
	const has = (list: Uint8Array, x: number, y: number) =>
		x >= 0 && y >= 0 && list[y * columns + x] === 1;
	let [x, y] = [0, 0];

	do {
		squares.push([x, y]);
		const [column, row] = [x >> 1, y >> 1];
		const [isRight, isLow] = [(x & 1) === 1, (y & 1) === 1];

		// With the tree on its right: out along a branch where there's one, else round the corner.
		if (!isRight && !isLow) {
			has(below, column, row - 1) ? y-- : x++;
		} else if (isRight && !isLow) {
			has(toRight, column, row) ? x++ : y++;
		} else if (isRight) {
			has(below, column, row) ? y++ : x--;
		} else {
			has(toRight, column - 1, row) ? x-- : y--;
		}
	} while (x !== 0 || y !== 0);

	return { stops: stopsOf(squares), isClosed: true };
};

const WAYS: TSquare[] = [
	[1, 0],
	[0, 1],
	[-1, 0],
	[0, -1],
];

/**
 * A line that wanders: round a tree grown at random. `stray` is how gladly it turns.
 */
const wanderRoute = ({ columns, rows, seed, stray }: IAsked): IRoute => {
	const random = seededRandom(seed * 9311 + 41);
	const [across, down] = [columns / 2, rows / 2];
	const tree = emptyTree(across, down);
	const seen = new Uint8Array(across * down);
	const first: TSquare = [Math.floor(random() * across), Math.floor(random() * down)];
	seen[first[1] * across + first[0]] = 1;
	// The squares it can still go on from, each with the way it came by.
	const open: { at: TSquare; way: number }[] = [{ at: first, way: Math.floor(random() * 4) }];
	const straightness = 14 ** (1 - stray * 1.6);

	while (open.length > 0) {
		// Now and then it leaves the way it's on for a place it has been.
		const [leaves, which, turns] = [random(), random(), random()];
		const index = leaves < 0.03 ? Math.floor(which * open.length) : open.length - 1;
		const { at, way } = open[index];
		const free = WAYS.flatMap(([dx, dy], next) => {
			const [x, y] = [at[0] + dx, at[1] + dy];
			const isFree = x >= 0 && y >= 0 && x < across && y < down && !seen[y * across + x];

			return isFree
				? [{ to: [x, y] as TSquare, next, weight: next === way ? straightness : 1 }]
				: [];
		});

		if (free.length === 0) {
			open.splice(index, 1);
			continue;
		}

		let left = turns * free.reduce((sum, one) => sum + one.weight, 0);
		const taken =
			free.find((one) => {
				left -= one.weight;

				return left < 0;
			}) ?? free[free.length - 1];
		seen[taken.to[1] * across + taken.to[0]] = 1;
		join(tree, at, taken.to);
		open.push({ at: taken.to, way: taken.next });
	}

	return roundTree(tree);
};

/** The fewest places of the tree a key is across: any smaller and nothing winds. */
const LEAST_KEY = 3;

/** How many keys lie side by side each way for `count` along the longer side, as square as fits. */
const keysIn = (across: number, down: number, count: number): [number, number] => {
	const isWide = across >= down;
	const [long, short] = isWide ? [across, down] : [down, across];
	const along = clamp(Math.round(count), 1, Math.max(Math.floor(long / LEAST_KEY), 1));
	const other = clamp(
		Math.round((along * short) / long),
		1,
		Math.max(Math.floor(short / LEAST_KEY), 1),
	);

	return isWide ? [along, other] : [other, along];
};

/**
 * Keys: the picture in blocks, the line winding in to the middle of each and out again beside
 * itself. `stray` is how many blocks wind their own way and are joined at random instead of in step.
 */
const keysRoute = ({ columns, rows, seed, stray, count }: IAsked): IRoute => {
	const random = seededRandom(seed * 6899 + 61);
	const [across, down] = [columns / 2, rows / 2];
	const tree = emptyTree(across, down);
	const [blocksAcross, blocksDown] = keysIn(across, down, count);
	const edgeOf = (block: number, blocks: number, side: number) =>
		Math.round((block * side) / blocks);
	const boxOf = (bx: number, by: number) => ({
		left: edgeOf(bx, blocksAcross, across),
		right: edgeOf(bx + 1, blocksAcross, across) - 1,
		top: edgeOf(by, blocksDown, down),
		bottom: edgeOf(by + 1, blocksDown, down) - 1,
	});

	for (let by = 0; by < blocksDown; by++) {
		for (let bx = 0; bx < blocksAcross; bx++) {
			const { left, right, top, bottom } = boxOf(bx, by);
			const [isOwn, flipsX, flipsY] = [random() < stray, random() < 0.5, random() < 0.5];
			// In step, every other one is mirrored, so neighbours wind towards each other.
			const [mirrorX, mirrorY] = isOwn ? [flipsX, flipsY] : [bx % 2 === 1, by % 2 === 1];
			const way = spiralRoute({
				columns: right - left + 1,
				rows: bottom - top + 1,
			} as IAsked).stops.map(({ x, y }): TSquare => {
				const [column, row] = [Math.floor(x), Math.floor(y)];

				return [mirrorX ? right - column : left + column, mirrorY ? bottom - row : top + row];
			});

			for (let i = 1; i < way.length; i++) {
				join(tree, way[i - 1], way[i]);
			}
		}
	}

	// The blocks joined into one tree of their own: a random one, those in step going first.
	const links: { a: TSquare; b: TSquare; order: number }[] = [];

	for (let by = 0; by < blocksDown; by++) {
		for (let bx = 0; bx < blocksAcross; bx++) {
			for (const [dx, dy] of WAYS.slice(0, 2)) {
				if (bx + dx >= blocksAcross || by + dy >= blocksDown) {
					continue;
				}

				const inStep = dx === 1 || bx === 0 ? 0 : 1;
				links.push({
					a: [bx, by],
					b: [bx + dx, by + dy],
					order: inStep * (1 - stray) + random() * Math.max(stray, 0.001),
				});
			}
		}
	}

	links.sort((one, two) => one.order - two.order);
	const groupOf = Array.from({ length: blocksAcross * blocksDown }, (_, block) => block);
	const rootOf = (block: number): number =>
		groupOf[block] === block ? block : rootOf(groupOf[block]);

	for (const { a, b } of links) {
		const [one, two] = [rootOf(a[1] * blocksAcross + a[0]), rootOf(b[1] * blocksAcross + b[0])];

		if (one === two) {
			continue;
		}

		groupOf[one] = two;
		const box = boxOf(a[0], a[1]);
		const [isOwn, place] = [random() < stray, random()];

		if (a[1] === b[1]) {
			const row = isOwn
				? box.top + Math.floor(place * (box.bottom - box.top + 1))
				: a[1] % 2 === 0
					? box.top
					: box.bottom;
			join(tree, [box.right, row], [box.right + 1, row]);
		} else {
			const column = isOwn
				? box.left + Math.floor(place * (box.right - box.left + 1))
				: a[0] % 2 === 0
					? box.left
					: box.right;
			join(tree, [column, box.bottom], [column, box.bottom + 1]);
		}
	}

	return roundTree(tree);
};

export interface IRouteStyle {
	sides: TSides;
	/** How many parts alike a side should come apart into, where the style is made of those. */
	partsFor?: (columns: number, rows: number, count: number) => [number, number];
	/** The fewest squares each way it can be drawn with. */
	fewest: number;
	routeFor: (asked: IAsked) => IRoute;
}

/** Each style's way, by the style's name. */
export const ROUTES: Record<string, IRouteStyle> = {
	folded: { sides: "even", fewest: 2, routeFor: foldedRoute },
	wander: { sides: "even", fewest: 2, routeFor: wanderRoute },
	switchback: { sides: "odd", fewest: 3, routeFor: switchbackRoute },
	keys: {
		sides: "even",
		fewest: 4,
		partsFor: (columns, rows, count) => keysIn(columns / 2, rows / 2, count),
		routeFor: keysRoute,
	},
	spiral: { sides: "any", fewest: 2, routeFor: spiralRoute },
};

/** The numbers of squares near a side's own that a style can take, the nearest among them. */
const sidesNear = (wanted: number, sides: TSides, fewest: number) => {
	const middle = Math.round(wanted);
	const found = Array.from({ length: 7 }, (_, i) => middle - 3 + i).filter(
		(side) => side >= fewest && (sides === "any" || side % 2 === (sides === "even" ? 0 : 1)),
	);

	return found.length > 0 ? found : [fewest + (sides === "odd" && fewest % 2 === 0 ? 1 : 0)];
};

/**
 * How many squares go across and down a box for squares about `size` large: whole ones that fill
 * it exactly, near enough to square, of the sides a style needs.
 */
export const gridFor = (
	width: number,
	height: number,
	size: number,
	{ sides, fewest, partsFor }: Pick<IRouteStyle, "sides" | "fewest" | "partsFor">,
	count = 1,
) => {
	if (partsFor) {
		// As many squares to each part as come nearest, so the parts are all alike.
		const [across, down] = partsFor(width / size, height / size, count);
		const sideOf = (side: number, parts: number) =>
			Math.max(Math.round(side / size / parts / 2), Math.ceil(fewest / 2 / parts)) * 2 * parts;

		return { columns: sideOf(width, across), rows: sideOf(height, down) };
	}

	let best = { columns: fewest, rows: fewest };
	let least = Number.POSITIVE_INFINITY;

	for (const columns of sidesNear(width / size, sides, fewest)) {
		for (const rows of sidesNear(height / size, sides, fewest)) {
			const [w, h] = [width / columns, height / rows];
			const off = 3 * Math.log(w / h) ** 2 + Math.log(Math.sqrt(w * h) / size) ** 2;

			if (off < least) {
				least = off;
				best = { columns, rows };
			}
		}
	}

	return best;
};

/** A route seen in a mirror, which the seed picks, or laid on its side. */
export const turnedRoute = (
	{ stops, isClosed }: IRoute,
	columns: number,
	rows: number,
	turn: { flipsX: boolean; flipsY: boolean; isOnItsSide: boolean },
): IRoute => ({
	isClosed,
	stops: stops.map(({ x, y, size }) => {
		const [across, down] = turn.isOnItsSide ? [y, x] : [x, y];

		return {
			x: turn.flipsX ? columns - across : across,
			y: turn.flipsY ? rows - down : down,
			size,
		};
	}),
});

/**
 * A route made twice as fine wherever `isFiner` says so, `depth` times over, still one line that
 * comes by every square once. A square split in four is walked from one of them to one beside
 * it. On a board of black and white, each such walk goes from one color to the other, and so
 * does the step into the next square: so which of a side's two places the line goes through is
 * settled for a whole run of split squares by where the run begins, and it always works out.
 */
export const refinedRoute = (
	route: IRoute,
	depth: number,
	isFiner: (stop: IStop, level: number) => boolean,
	seed = 0,
): IRoute => {
	let { stops } = route;

	for (let level = 1; level <= depth; level++) {
		const size = 2 ** (1 - level);
		const isSplit = stops.map((stop) => stop.size === size && isFiner(stop, level));

		if (!isSplit.some(Boolean)) {
			break;
		}

		stops = splitStops(stops, isSplit, route.isClosed, seed + level);
	}

	return { stops, isClosed: route.isClosed };
};

const splitStops = (given: IStop[], split: boolean[], isClosed: boolean, seed: number): IStop[] => {
	// A run that goes on past the end of a closed line starts before it: begin where none runs.
	const rest = isClosed ? split.indexOf(false) : 0;
	const turned = Math.max(rest, 0);
	const at = (i: number) => mod(i + turned, given.length);
	const next: IStop[] = [];
	const count = given.length;
	/** The color a run's squares are entered on. */
	let color = mod(seed, 2);

	for (let i = 0; i < count; i++) {
		const stop = given[at(i)];

		if (!split[at(i)]) {
			next.push(stop);
			continue;
		}

		const half = stop.size / 2;
		const before = i > 0 || isClosed ? given[at(i - 1)] : null;
		const after = i < count - 1 || isClosed ? given[at(i + 1)] : null;
		const isFirst = i === 0 || !split[at(i - 1)];
		const colorOf = (qx: number, qy: number) => {
			const [x, y] = [(stop.x - half) / half + qx, (stop.y - half) / half + qy];

			return mod(Math.round(x + y), 2);
		};
		/** Which side of the square a neighbour is on: the way there, one of the four. */
		const sideTo = (other: IStop | null): TSquare | null => {
			if (!other) {
				return null;
			}

			const [dx, dy] = [other.x - stop.x, other.y - stop.y];

			return Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
		};
		const quarters: TSquare[] = [
			[0, 0],
			[1, 0],
			[1, 1],
			[0, 1],
		];
		const isOn = ([qx, qy]: TSquare, side: TSquare | null) =>
			!side || (side[0] !== 0 ? qx === (side[0] > 0 ? 1 : 0) : qy === (side[1] > 0 ? 1 : 0));
		const [into, out] = [sideTo(before), sideTo(after)];

		if (isFirst && before) {
			// The place nearer to where the line comes from; both alike, the seed's.
			const places = quarters.filter((one) => isOn(one, into));
			const farOf = ([qx, qy]: TSquare) =>
				Math.hypot(stop.x + (qx - 0.5) * half - before.x, stop.y + (qy - 0.5) * half - before.y);
			const [a, b] = places;

			if (Math.abs(farOf(a) - farOf(b)) > 1e-6) {
				color = colorOf(...(farOf(a) < farOf(b) ? a : b));
			}
		}

		const start = quarters.findIndex((one) => isOn(one, into) && colorOf(...one) === color);
		const end = quarters.findIndex((one) => isOn(one, out) && colorOf(...one) !== color);
		// Round the four from the one to the other, the long way.
		const step = mod(end - start, 4) === 1 ? -1 : 1;

		for (let k = 0; k < 4; k++) {
			const [qx, qy] = quarters[mod(start + step * k, 4)];
			next.push({
				x: stop.x + (qx - 0.5) * half,
				y: stop.y + (qy - 0.5) * half,
				size: half,
			});
		}
	}

	return next;
};
