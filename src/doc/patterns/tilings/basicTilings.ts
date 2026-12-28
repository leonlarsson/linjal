import { pairTable } from "#/lib/maps";
import { degToRad, seededRandom, TAU, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { shardsAcross } from "../shared/across";
import {
	areaOf,
	atShareOf,
	cornersOf,
	cutBy,
	joined,
	movedOffSide,
	rayTurnsOf,
	sharesOf,
	sizeFor,
	tidyOutline,
	withinBox,
} from "../shared/parts";
import { stripesAcross } from "../shared/repeats";
import { type IWrap, spotNames } from "../shared/wrap";

import { finestShard } from "./tilingKinds";
import { type IMesh, twistedRaysIn } from "./tilings";

/** Triangles between two rows of points that each run from left to right. */
const stripOf = (upper: TVec[], lower: TVec[]) => {
	const triangles: TVec[][] = [];
	let i = 0;
	let j = 0;

	while (i < upper.length - 1 || j < lower.length - 1) {
		// On along whichever row's next point comes first.
		const takesUpper =
			j >= lower.length - 1 || (i < upper.length - 1 && upper[i + 1][0] <= lower[j + 1][0]);

		if (takesUpper) {
			triangles.push([upper[i], upper[i + 1], lower[j]]);
			i++;
		} else {
			triangles.push([upper[i], lower[j + 1], lower[j]]);
			j++;
		}
	}

	return triangles;
};

export const trianglesIn = ({ box, size, stray, seed }: TPattern): IMesh => {
	const random = seededRandom(seed);
	const side = sizeFor(box, size, 2.3);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const columns = Math.max(Math.round(width / side), 1);
	const rows = Math.max(Math.round(height / ((side * Math.sqrt(3)) / 2)), 1);
	const reach = (Math.min(width / columns, height / rows) * stray * 0.42) / 1;
	const grid: TVec[][] = [];

	for (let row = 0; row <= rows; row++) {
		// Every other row is half a cell along, with a point at each end of the box as well.
		const xs =
			row % 2 === 0
				? Array.from({ length: columns + 1 }, (_, c) => (c * width) / columns)
				: [0, ...Array.from({ length: columns }, (_, c) => ((c + 0.5) * width) / columns), width];
		const isEdgeRow = row === 0 || row === rows;
		grid.push(
			xs.map((x, c): TVec => {
				const isEnd = c === 0 || c === xs.length - 1;

				// Points on the box's own edge stay on it.
				return [
					box.minX + x + (isEnd ? 0 : (random() - 0.5) * 2 * reach),
					box.minY + (row * height) / rows + (isEdgeRow ? 0 : (random() - 0.5) * 2 * reach),
				];
			}),
		);
	}

	const cells: TVec[][] = [];
	// Those with two corners on the row above point down.
	const pointsDown: boolean[] = [];

	for (let row = 0; row < rows; row++) {
		for (const triangle of stripOf(grid[row], grid[row + 1])) {
			cells.push(triangle);
			pointsDown.push(grid[row].includes(triangle[1]));
		}
	}

	return {
		cells,
		tilesOf: (colorCount) =>
			colorCount === 2 ? pointsDown.map((isDown) => (isDown ? 1 : 0)) : null,
		canFold: true,
	};
};

export const squaresIn = ({ box, size, stray, seed }: TPattern): IMesh => {
	const random = seededRandom(seed);
	const side = sizeFor(box, size);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const columns = Math.max(Math.round(width / side), 1);
	const rows = Math.max(Math.round(height / side), 1);
	const reach = Math.min(width / columns, height / rows) * stray * 0.4;
	const grid: TVec[][] = [];

	for (let row = 0; row <= rows; row++) {
		grid.push(
			Array.from({ length: columns + 1 }, (_, column): TVec => {
				const onSide = column === 0 || column === columns;
				const onEnd = row === 0 || row === rows;

				return [
					box.minX + (column * width) / columns + (onSide ? 0 : (random() - 0.5) * 2 * reach),
					box.minY + (row * height) / rows + (onEnd ? 0 : (random() - 0.5) * 2 * reach),
				];
			}),
		);
	}

	const cells: TVec[][] = [];
	const places: TVec[] = [];

	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			cells.push([
				grid[row][column],
				grid[row][column + 1],
				grid[row + 1][column + 1],
				grid[row + 1][column],
			]);
			places.push([column, row]);
		}
	}

	// Checks for two colours; for more, each row two along, so no neighbours are alike.
	return {
		cells,
		tilesOf: (colorCount) =>
			places.map(([column, row]) => (column + (colorCount === 2 ? 1 : 2) * row) % colorCount),
	};
};

export const hexagonsIn = ({ box, size }: TPattern): IMesh => {
	// `size` is a hexagon from flat side to flat side.
	const across = sizeFor(box, size, 1.2);
	const radius = across / Math.sqrt(3);
	const cells: TVec[][] = [];
	// Three colours, each hexagon's by where it is, keep every neighbour apart.
	const threes: number[] = [];

	for (let row = 0; box.minY + row * radius * 1.5 - radius < box.maxY; row++) {
		const shift = row % 2 === 0 ? 0 : across / 2;

		for (let column = 0; box.minX + column * across + shift - across / 2 < box.maxX; column++) {
			const middle: TVec = [box.minX + column * across + shift, box.minY + row * radius * 1.5];
			const outline = Array.from({ length: 6 }, (_, corner): TVec => {
				const angle = (TAU * (corner + 0.5)) / 6;

				return [middle[0] + Math.cos(angle) * radius, middle[1] + Math.sin(angle) * radius];
			});
			const kept = withinBox(outline, box);

			if (kept.length >= 3 && areaOf(kept) > 0.5) {
				cells.push(kept);
				threes.push((((column - Math.floor(row / 2) - row) % 3) + 3) % 3);
			}
		}
	}

	return {
		cells,
		tilesOf: (colorCount) => (colorCount >= 3 ? threes : null),
	};
};

export const stripesIn = (options: TPattern, wrap?: IWrap): IMesh => {
	if (wrap) {
		return stripesAcross(options, wrap);
	}

	const { box, size, stray, angle, seed } = options;
	const random = seededRandom(seed);
	const shares = sharesOf(options);
	const turn = degToRad(angle);
	// Stripes run along the angle; they follow one another across it.
	const across: TVec = [-Math.sin(turn), Math.cos(turn)];
	const spans = cornersOf(box).map((corner) => corner[0] * across[0] + corner[1] * across[1]);
	const [low, high] = [Math.min(...spans), Math.max(...spans)];
	const width = Math.max(size, (high - low) / 600, 2);
	const cells: TVec[][] = [];
	const bands: number[] = [];
	let from = low;

	// Each stripe as wide as its colour's share of a turn through them all, give or take.
	for (let band = 0; from < high - 1e-6; band++) {
		const own = width * shares.length * shares[band % shares.length];
		const to = Math.min(from + own * (1 + (random() - 0.5) * 1.6 * stray), high);
		const strip = cutBy(
			cutBy(cornersOf(box), [across[0] * to, across[1] * to], across),
			[across[0] * from, across[1] * from],
			[-across[0], -across[1]],
		);

		if (strip.length >= 3 && areaOf(strip) > 0.5) {
			cells.push(strip);
			bands.push(band);
		}

		from = to;
	}

	return { cells, tilesOf: (colorCount) => bands.map((band) => band % colorCount) };
};

export const raysIn = (options: TPattern): IMesh => {
	const { box, count, stray, seed, twist, center } = options;

	if (twist !== 0) {
		const { cells, rays } = twistedRaysIn(options, (ray) => ray);

		return { cells, tilesOf: (colorCount) => rays.map((ray) => ray % colorCount) };
	}

	const random = seededRandom(seed);
	const rays = Math.min(Math.max(Math.round(count), 3), 360);
	const middle = atShareOf(box, center);
	const turns = rayTurnsOf(rays, sharesOf(options), random, stray);
	const cells: TVec[][] = [];
	const kept: number[] = [];
	turns.forEach((from, i) => {
		const to = i === rays - 1 ? turns[0] + TAU : turns[i + 1];
		// Between two lines through the middle: the box cut by each.
		const wedge = cutBy(cutBy(cornersOf(box), middle, [Math.sin(from), -Math.cos(from)]), middle, [
			-Math.sin(to),
			Math.cos(to),
		]);

		if (wedge.length >= 3 && areaOf(wedge) > 0.5) {
			cells.push(tidyOutline(wedge));
			kept.push(i);
		}
	});

	return { cells, tilesOf: (colorCount) => kept.map((ray) => ray % colorCount) };
};

export const shardsIn = ({ box, size, stray, seed }: TPattern) => {
	const random = seededRandom(seed);
	const side = Math.max(sizeFor(box, size, 2), finestShard(box));
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const columns = Math.max(Math.round(width / side), 1);
	const rows = Math.max(Math.round(height / side), 1);
	const spots: TVec[] = [];
	/** Whether each point is on the box's edge, where it stays. */
	const fixed: boolean[] = [];
	// Never quite even: points in a row all on one circle can't be joined one right way.
	const reach = 0.12 + stray * 0.42;
	const cell = Math.min(width / columns, height / rows);
	// Points that land close together, or close to an edge, make slivers: a point is thrown
	// again until it keeps this far from the ones before it and from the box's edges.
	const apart = cell * 0.5;
	const fromEdge = cell * 0.4;
	const isInside = ([x, y]: TVec) =>
		x - box.minX >= fromEdge &&
		box.maxX - x >= fromEdge &&
		y - box.minY >= fromEdge &&
		box.maxY - y >= fromEdge;
	// The ones before it that can be near are the last of its own row and the row above.
	const isApart = ([x, y]: TVec) =>
		spots.slice(-(columns + 3)).every((spot) => Math.hypot(spot[0] - x, spot[1] - y) >= apart);

	for (let row = 0; row <= rows; row++) {
		for (let column = 0; column <= columns; column++) {
			const onSide = column === 0 || column === columns;
			const onEnd = row === 0 || row === rows;
			const thrown = (): TVec => [
				box.minX + ((column + (onSide ? 0 : (random() - 0.5) * 2 * reach)) * width) / columns,
				box.minY + ((row + (onEnd ? 0 : (random() - 0.5) * 2 * reach)) * height) / rows,
			];
			let spot = thrown();
			// A point on the box's edge slides along it, so it only has the others to keep from.
			const isClear = (one: TVec) => isApart(one) && (onSide || onEnd || isInside(one));

			for (let tries = 0; tries < 16 && !isClear(spot); tries++) {
				spot = thrown();
			}

			spots.push(spot);
			fixed.push(onSide || onEnd);
		}
	}

	// What's still a sliver after joining has a point all but on the side across from it:
	// that point is moved off the side, and the points are joined again.
	let triangles = joined(spots);

	for (let pass = 0; pass < 4; pass++) {
		let moved = false;

		for (const triangle of triangles) {
			const push = movedOffSide(triangle);

			if (!push) {
				continue;
			}

			const tip = triangle[push.tip];
			const index = spots.findIndex((spot) => spot[0] === tip[0] && spot[1] === tip[1]);

			if (index < 0 || fixed[index]) {
				continue;
			}

			const next: TVec = [tip[0] + push.by[0], tip[1] + push.by[1]];

			if (isInside(next)) {
				spots[index] = next;
				moved = true;
			}
		}

		if (!moved) {
			break;
		}

		triangles = joined(spots);
	}

	return triangles.filter((triangle) => areaOf(triangle) > 0.01);
};

/** How many shards a splinter is made of, at the fewest and the most. */
const SPLINTER_SHARDS = { fewest: 2, most: 7 };

/**
 * Large angular pieces with many corners, some of them bent inward: shards joined a few at
 * a time into one outline each, so hardly any is a triangle.
 */
export const splintersIn = (options: TPattern, wrap?: IWrap): TVec[][] => {
	// A splinter is several shards, so the shards under it are that much smaller.
	const smaller = { ...options, size: options.size * 0.5 };
	const sheet = wrap && shardsAcross(smaller, wrap);
	const shards = sheet ? sheet.around.map(({ shard }) => shard) : shardsIn(smaller);
	/** Which shard of the tile one is: where it repeats, its copies are the same one. */
	const numberOf = (index: number) => sheet?.around[index].number ?? index;
	const random = seededRandom(options.seed * 31 + 7);
	const nameOf = spotNames();
	// Each shard's corners and the sides from each to the next, as numbers: what's one corner or
	// one side of several shards has one number.
	const numbered = new Map<string, number>();
	const cornersOf = shards.map((shard) =>
		shard.map((spot) => {
			if (wrap) {
				return nameOf(spot);
			}

			const key = `${spot[0]},${spot[1]}`;
			const known = numbered.get(key) ?? numbered.size;
			numbered.set(key, known);

			return known;
		}),
	);
	const sideNumbers = pairTable();
	// Which shards lie on each side: two for a side inside the box, one for a side on its edge.
	const across: number[][] = [];
	const sidesOf = cornersOf.map((corners, index) =>
		corners.map((from, at) => {
			const to = corners[(at + 1) % corners.length];
			let side = sideNumbers.get(Math.min(from, to), Math.max(from, to));

			if (side === -1) {
				side = across.length;
				sideNumbers.set(Math.min(from, to), Math.max(from, to), side);
				across.push([]);
			}

			across[side].push(index);

			return side;
		}),
	);
	/** The outline round some shards as one loop of corners, or null when they don't make one. */
	const outlineOf = (members: number[]): TVec[] | null => {
		const counts = new Map<number, number>();

		for (const index of members) {
			for (const side of sidesOf[index]) {
				counts.set(side, (counts.get(side) ?? 0) + 1);
			}
		}

		// The sides on the outside, each as its shard walks it, by the corner it starts from: the
		// corner it goes to, as a number and as that shard has it.
		const next = new Map<number, { corner: number; spot: TVec }>();

		for (const index of members) {
			const corners = cornersOf[index];

			for (let at = 0; at < corners.length; at++) {
				if (counts.get(sidesOf[index][at]) === 1) {
					// A corner the outline passes twice means it pinches or has a hole: not one loop.
					if (next.has(corners[at])) {
						return null;
					}

					const to = (at + 1) % corners.length;
					next.set(corners[at], { corner: corners[to], spot: shards[index][to] });
				}
			}
		}

		const first = cornersOf[members[0]].findIndex((corner) => next.has(corner));

		if (first === -1) {
			return null;
		}

		const start = cornersOf[members[0]][first];
		const loop: TVec[] = [shards[members[0]][first]];
		let at = next.get(start);

		while (at && at.corner !== start && loop.length <= next.size) {
			loop.push(at.spot);
			at = next.get(at.corner);
		}

		return loop.length === next.size ? loop : null;
	};
	const taken = new Set<number>();
	const splinters: TVec[][] = [];
	// Fisher-Yates: sorting by a random comparison comes out differently from browser to browser.
	const order = sheet
		? sheet.around.flatMap(({ isOwn }, index) => (isOwn ? [index] : []))
		: shards.map((_, index) => index);

	for (let i = order.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[order[i], order[j]] = [order[j], order[i]];
	}

	for (const first of order) {
		if (taken.has(numberOf(first))) {
			continue;
		}

		taken.add(numberOf(first));
		const members = [first];
		let outline: TVec[] = shards[first];
		const wanted =
			SPLINTER_SHARDS.fewest +
			Math.floor(random() * (SPLINTER_SHARDS.most - SPLINTER_SHARDS.fewest + 1));

		while (members.length < wanted) {
			const beside = [
				...new Set(members.flatMap((index) => sidesOf[index].flatMap((side) => across[side]))),
			].filter((index) => !taken.has(numberOf(index)));

			if (beside.length === 0) {
				break;
			}

			const added = beside[Math.floor(random() * beside.length)];
			const grown = outlineOf([...members, added]);

			if (!grown) {
				break;
			}

			members.push(added);
			taken.add(numberOf(added));
			outline = grown;
		}

		splinters.push(outline);
	}

	return splinters;
};
