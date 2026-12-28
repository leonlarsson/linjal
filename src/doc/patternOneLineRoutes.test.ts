import { describe, expect, it } from "vitest";

import { gridFor, type IRoute, type IStop, ROUTES, refinedRoute } from "./patternOneLineRoutes";

const STYLES = Object.keys(ROUTES);

/** The boxes tried: squares, screens either way up, banners and slivers. */
const BOXES: [number, number][] = [
	[1000, 1000],
	[1920, 1080],
	[1080, 1920],
	[1284, 2778],
	[3440, 1440],
	[1500, 500],
	[400, 640],
	[1000, 997],
	[1200, 90],
	[90, 1200],
	[210, 297],
	[733, 411],
];
const SIZES = [400, 90, 41, 23];

const routeIn = (
	style: string,
	[width, height]: [number, number],
	size: number,
	seed: number,
	stray: number,
) => {
	const count = 1 + (seed % 5);
	const grid = gridFor(width, height, size, ROUTES[style], count);
	const route = ROUTES[style].routeFor({ ...grid, seed, stray, count });

	return { grid, route };
};

/** What's wrong with a way through a grid of whole squares, or nothing. */
const faultOf = ({ stops, isClosed }: IRoute, columns: number, rows: number): string | null => {
	const seen = new Set(stops.map(({ x, y }) => `${x},${y}`));

	if (seen.size !== stops.length) {
		return "comes by a square twice";
	}

	if (stops.length !== columns * rows) {
		return `comes by ${stops.length} of ${columns * rows}`;
	}

	if (stops.some(({ x, y }) => x < 0 || y < 0 || x > columns || y > rows)) {
		return "leaves the grid";
	}

	const steps = isClosed ? [...stops, stops[0]] : stops;

	for (let i = 1; i < steps.length; i++) {
		const [a, b] = [steps[i - 1], steps[i]];

		// Squares side by side, one step at a time: such a line can't cross itself.
		if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1) {
			return `jumps from ${a.x},${a.y} to ${b.x},${b.y}`;
		}
	}

	return null;
};

describe("a line's way through a grid", () => {
	it.each(STYLES)("comes by every square once, in one piece: %s", (style) => {
		for (const box of BOXES) {
			for (const size of SIZES) {
				for (const [seed, stray] of [
					[1, 0],
					[2, 0.5],
					[3, 1],
				]) {
					const { grid, route } = routeIn(style, box, size, seed, stray);
					expect(
						faultOf(route, grid.columns, grid.rows),
						`${style} ${box} at ${size}, seed ${seed}, stray ${stray}`,
					).toBeNull();
				}
			}
		}
	});

	it.each(STYLES)("works out on every small grid its sides allow: %s", (style) => {
		const { sides, fewest, routeFor } = ROUTES[style];
		const fits = (side: number) =>
			side >= fewest && (sides === "any" || side % 2 === (sides === "even" ? 0 : 1));

		for (let columns = 1; columns <= 40; columns++) {
			for (let rows = 1; rows <= 40; rows++) {
				if (!fits(columns) || !fits(rows)) {
					continue;
				}

				for (const stray of [0, 0.7]) {
					const route = routeFor({
						columns,
						rows,
						seed: columns * 41 + rows,
						stray,
						count: 3,
					});
					expect(faultOf(route, columns, rows), `${columns} by ${rows}`).toBeNull();
				}
			}
		}
	});

	it("is another way for another seed, where the style leaves it to chance", () => {
		for (const style of ["folded", "wander", "switchback", "keys"]) {
			const ways = [1, 2, 3].map((seed) =>
				JSON.stringify(routeIn(style, [1920, 1080], 60, seed, 0.6).route.stops),
			);
			expect(new Set(ways).size, style).toBe(3);
		}
	});
});

/** Whether two pieces of a line cross or touch, their own shared end left out. */
const cross = (a: IStop, b: IStop, c: IStop, d: IStop) => {
	const side = (p: IStop, q: IStop, r: IStop) =>
		(q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);

	return (
		side(a, b, c) * side(a, b, d) <= 1e-12 &&
		side(c, d, a) * side(c, d, b) <= 1e-12 &&
		Math.max(a.x, b.x) >= Math.min(c.x, d.x) - 1e-9 &&
		Math.max(c.x, d.x) >= Math.min(a.x, b.x) - 1e-9 &&
		Math.max(a.y, b.y) >= Math.min(c.y, d.y) - 1e-9 &&
		Math.max(c.y, d.y) >= Math.min(a.y, b.y) - 1e-9
	);
};

describe("a way made finer in places", () => {
	/** Finer round a place, up to three times over. */
	const nearMiddle =
		(columns: number, rows: number) =>
		({ x, y }: IStop, level: number) =>
			Math.hypot(x - columns * 0.45, y - rows * 0.55) < (Math.min(columns, rows) * 0.42) / level;

	it.each(STYLES)("is still one line over all of the grid: %s", (style) => {
		for (const [box, seed] of [
			[[1920, 1080], 1],
			[[1080, 1920], 2],
			[[1000, 1000], 3],
			[[1500, 500], 4],
		] as [[number, number], number][]) {
			const { grid, route } = routeIn(style, box, 130, seed, 0.6);

			for (const depth of [1, 2, 3]) {
				const { stops, isClosed } = refinedRoute(
					route,
					depth,
					nearMiddle(grid.columns, grid.rows),
					seed,
				);
				const label = `${style} ${box}, ${depth} deep`;
				expect(stops.length, label).toBeGreaterThan(route.stops.length);
				// The squares take up the whole grid, none of them twice.
				expect(new Set(stops.map(({ x, y }) => `${x},${y}`)).size, label).toBe(stops.length);
				expect(
					stops.reduce((sum, { size }) => sum + size * size, 0),
					label,
				).toBeCloseTo(grid.columns * grid.rows, 6);
				const line = isClosed ? [...stops, stops[0]] : stops;

				for (let i = 1; i < line.length; i++) {
					const [a, b] = [line[i - 1], line[i]];
					const [dx, dy] = [Math.abs(a.x - b.x), Math.abs(a.y - b.y)];
					// Side by side: as far apart one way as half of both, and less than that the other.
					expect(Math.max(dx, dy), label).toBeCloseTo((a.size + b.size) / 2, 9);
					expect(Math.min(dx, dy), label).toBeLessThan((a.size + b.size) / 2 - 1e-9);
				}
			}
		}
	});

	it.each(STYLES)("never crosses itself where it changes from coarse to fine: %s", (style) => {
		const { grid, route } = routeIn(style, [1200, 800], 100, 5, 0.6);
		const { stops, isClosed } = refinedRoute(route, 3, nearMiddle(grid.columns, grid.rows));
		const line = isClosed ? [...stops, stops[0]] : stops;

		for (let i = 1; i < line.length; i++) {
			for (let j = i + 2; j < line.length; j++) {
				if (isClosed && i === 1 && j === line.length - 1) {
					continue;
				}

				if (cross(line[i - 1], line[i], line[j - 1], line[j])) {
					throw new Error(`${style}: piece ${i} crosses piece ${j}`);
				}
			}
		}
	});

	it("is twice as fine all over when everywhere is finer", () => {
		for (const style of STYLES) {
			const { grid, route } = routeIn(style, [900, 600], 70, 3, 0.5);
			const finer = refinedRoute(route, 1, () => true);
			const doubled: IRoute = {
				isClosed: finer.isClosed,
				stops: finer.stops.map(({ x, y }) => ({ x: x * 2, y: y * 2, size: 1 })),
			};
			expect(faultOf(doubled, grid.columns * 2, grid.rows * 2), style).toBeNull();
		}
	});
});
