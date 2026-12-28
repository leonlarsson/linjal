import { type TPattern } from "#/doc/patterns/patternSchema";
import { boundsOf, seededRandom, type TVec } from "#/lib/math";

import { sizeFor } from "../cellSizes";
import { joined, movedOffSide } from "../outlines";
import {
	fittedGrid,
	gridCell,
	type IWrap,
	movedBy,
	nearestWay,
	wayIntoTile,
	waysToShown,
} from "../wrap";

/** The tile's own shards, and the same ones all round them for what's joined of several. */
export interface IShardsAcross {
	own: TVec[][];
	around: { shard: TVec[]; number: number; isOwn: boolean }[];
}

/** Shards on a tile that repeats. */
export const shardsAcross = (options: TPattern, wrap: IWrap): IShardsAcross => {
	const { size, stray, seed } = options;
	const { tile } = wrap;
	const random = seededRandom(seed);
	const side = Math.max(sizeFor(tile, size, 2), sizeFor(tile, 2, 2) * 1.6);
	const { columns, rows, cell } = fittedGrid(wrap, [side, side]);
	const reach = 0.12 + stray * 0.42;
	const apart = Math.min(...cell) * 0.5;
	const spots: TVec[] = [];

	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			const thrown = (): TVec => [
				tile.minX + (column + (random() - 0.5) * 2 * reach) * cell[0],
				tile.minY + (row + (random() - 0.5) * 2 * reach) * cell[1],
			];
			// Those near it that are thrown already, its edges' other side among them.
			const near = [-2, -1, 0, 1, 2].flatMap((down) =>
				[-2, -1, 0, 1, 2].flatMap((across) => {
					const own = gridCell(wrap, columns, rows, column + across, row + down);
					const spot = spots[own.row * columns + own.column];

					return spot ? [spot] : [];
				}),
			);
			const isClear = (at: TVec) =>
				near.every((other) => Math.hypot(...nearestWay(wrap, at, other)) >= apart);
			let spot = thrown();

			for (let tries = 0; tries < 16 && !isClear(spot); tries++) {
				spot = thrown();
			}

			spots.push(spot);
		}
	}

	const home: IWrap = { ...wrap, shown: tile };
	const pad = Math.max(...cell) * 3;
	const joinedNow = () => {
		const sheet = spots.flatMap((at, spot) =>
			waysToShown(home, { minX: at[0], minY: at[1], maxX: at[0], maxY: at[1] }, pad).map(
				(by): { at: TVec; spot: number } => ({ at: [at[0] + by[0], at[1] + by[1]], spot }),
			),
		);
		// Leant over by a hair: points in even rows lie four to a circle.
		const leant = new Map<TVec, { at: TVec; spot: number }>();

		for (const one of sheet) {
			leant.set([one.at[0] + one.at[1] * 0.0017, one.at[1]], one);
		}

		return joined([...leant.keys()]).flatMap((triangle) => {
			const corners = triangle.map((corner) => leant.get(corner) as { at: TVec; spot: number });
			const [x, y] = [0, 1].map((axis) => corners.reduce((sum, { at }) => sum + at[axis] / 3, 0));
			const [dx, dy] = wayIntoTile(home, [x, y]);

			return dx === 0 && dy === 0 ? [corners] : [];
		});
	};
	let triangles = joinedNow();

	for (let pass = 0; pass < 4; pass++) {
		let moved = false;

		for (const corners of triangles) {
			const push = movedOffSide(corners.map(({ at }) => at));

			if (push) {
				const { spot } = corners[push.tip];
				spots[spot] = [spots[spot][0] + push.by[0], spots[spot][1] + push.by[1]];
				moved = true;
			}
		}

		if (!moved) {
			break;
		}

		triangles = joinedNow();
	}

	const own = triangles.map((corners) => corners.map(({ at }) => at));

	return {
		own,
		around: own.flatMap((shard, number) =>
			waysToShown(home, boundsOf(shard), side * 3).map((by) => ({
				shard: movedBy(shard, by),
				number,
				isOwn: by[0] === 0 && by[1] === 0,
			})),
		),
	};
};
