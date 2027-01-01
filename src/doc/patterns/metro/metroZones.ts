import { averageOf, mod, seededRandom, type TVec } from "#/lib/math";

import { HAIR, type IMetroGrid } from "./metroGrid";
import type { IMetroLayout } from "./metroLayout";
import type { IMetroOptions } from "./metroSchema";

/**
 * The zones of a Metro: a few large plates with straight sides that run the lattice's ways.
 * The innermost lies round the hubs, and each of the rest is wider on some sides than on others.
 */

/** The least of the picture the innermost zone takes up each way. */
const LEAST_SHARE = 0.36;

/** The shortest a side may be, in steps of the lattice. */
const SHORTEST = 2.5;

/** A side of a zone: which way is out of it, and how far out it lies. */
interface ISide {
	out: number;
	far: number;
}

const dotOf = ([ax, ay]: TVec, [bx, by]: TVec) => ax * bx + ay * by;

const outsOf = (grid: IMetroGrid) => {
	const [cx, cy] = grid.placeAt(0, 0);
	const ways = grid.lattice.steps.map(([x, y]): TVec => {
		const [px, py] = grid.placeAt(x, y);

		return [px - cx, py - cy];
	});

	return ways.map(([x, y]) => {
		const long = Math.sqrt(x * x + y * y);
		const out: TVec = [y / long, -x / long];
		const apart = ways.map((way) => Math.abs(dotOf(way, out))).filter((far) => far > 1e-6);

		return { out, row: Math.min(...apart) };
	});
};

const cornersOf = (sides: ISide[], outs: { out: TVec }[]) =>
	sides.map(({ out, far }, i): TVec => {
		const next = sides[(i + 1) % sides.length];
		const [[ax, ay], [bx, by]] = [outs[out].out, outs[next.out].out];
		const both = ax * by - ay * bx;

		return [(far * by - next.far * ay) / both, (next.far * ax - far * bx) / both];
	});

export const zoneCornersOf = (options: IMetroOptions, layout: IMetroLayout): TVec[][] => {
	const { metro, box, seed } = options;
	const { grid, hubs, lines } = layout;
	const { step } = grid;
	const outs = outsOf(grid);
	const many = outs.length;
	const middle = averageOf(hubs.map(({ place }) => grid.placeAt(...place)));
	const start = grid.placeAt(...grid.nearest(middle));
	const fromStart = ([x, y]: TVec): TVec => [x - start[0], y - start[1]];
	const loops = lines.filter(({ route }) => route.plan.isLoop);
	let inner = [
		...hubs.map(({ place }) => place),
		...loops.flatMap(({ route }) => route.places),
	].map((place) => fromStart(grid.placeAt(...place)));
	const [wide, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const zones: TVec[][] = [];

	for (let zone = 0; zone < metro.zoneCount; zone++) {
		const random = seededRandom(seed * 101 + zone * 37 + 23);
		const ring = metro.zoneStops * step * (zone === 0 ? 0.5 : 1);
		let sides = outs.map(({ out, row }, i): ISide => {
			const least =
				zone === 0 ? (Math.abs(out[0]) * wide + Math.abs(out[1]) * tall) * LEAST_SHARE * 0.5 : 0;
			const uneven = (random() ** 2 * 3.2 - 0.6) * metro.zoneVariety;
			const reach = Math.max(...inner.map((at) => dotOf(at, out)), least - ring);
			const far = reach + Math.max(ring * (1 + uneven), row * 0.9);

			// Halfway between two rows of places, so it lies along no line.
			return { out: i, far: (Math.floor(far / row + HAIR) + 0.5) * row };
		});

		for (;;) {
			const corners = cornersOf(sides, outs);
			const longs = sides.map(({ out }, i) => {
				const [[ax, ay], [bx, by]] = [corners[mod(i - 1, corners.length)], corners[i]];
				const [x, y] = outs[out].out;

				return (ax - bx) * y - (ay - by) * x;
			});
			// A side can only go where those beside it still meet.
			const [shortest] = longs
				.map((long, i) => ({ long, i }))
				.filter(({ i }) => {
					const [before, after] = [mod(i - 1, sides.length), (i + 1) % sides.length];

					return mod(sides[after].out - sides[before].out, many) < many / 2;
				})
				.sort((a, b) => (Math.abs(a.long - b.long) < HAIR ? a.i - b.i : a.long - b.long));

			if (!shortest || shortest.long >= SHORTEST * step - HAIR) {
				inner = corners;
				zones.push(corners.map(([x, y]): TVec => [x + start[0], y + start[1]]));
				break;
			}

			sides = sides.filter((_, i) => i !== shortest.i);
		}
	}

	return zones;
};
