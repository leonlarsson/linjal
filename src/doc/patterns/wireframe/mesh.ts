import { mod } from "#/lib/math";
import type { TVec3 } from "#/lib/vector3";

/**
 * A thing as corners in space, the lines between them and the faces they're round.
 * It's about two across, its middle at 0 and its axis up (y goes down, as in the picture; z comes nearer).
 */
export interface IWireMesh {
	spots: TVec3[];
	/** Lines, each by the corners it goes through; one that ends where it began is closed. */
	ways: number[][];
	/** Faces, by the corners round them. They hide what's behind them. */
	faces: number[][];
	/** Whether it has an inside nobody sees into, so only the faces turned this way hide anything. */
	isClosed: boolean;
	/** Where its rows come towards you: how many have gone by, and what they're made of. */
	rolls?: IRolls;
}

interface IRolls {
	gone: number;
	/** After so many rows it's the same again. */
	again: number;
	rows: number;
	across: number;
	/** Whether each line is round a face of its own. */
	isByFace?: boolean;
}

/**
 * What a line goes by whichever row it has come to, and where along it a place is.
 * `turn` is after how many places along it the line is the same again, if it moves along itself.
 */
export const nameOfLine = ({ rolls, ways }: IWireMesh, way: number, place: number) => {
	const still = { piece: place, along: place, turn: null, isEnd: false };

	if (!rolls) {
		return { ...still, line: way };
	}

	const { again, rows, across, isByFace } = rolls;
	const by = Math.floor(rolls.gone);
	// Once one has gone by, each row has the number of the one that was nearer.
	const nowAt = (row: number) => mod(row + by, again);
	const face = isByFace ? way % ways.length : way - ways.length;

	// What's at either end is always there, for the others to come out of and go into.
	if (!isByFace && (way === 0 || way === rows)) {
		return { ...still, line: 0, isEnd: true };
	}

	if (face >= 0) {
		const row = nowAt(Math.floor(face / across));

		return { ...still, line: ways.length + row * across + (face % across) };
	}

	return way <= rows
		? { ...still, line: nowAt(way) }
		: { line: way, piece: nowAt(place), along: nowAt(place), turn: again, isEnd: false };
};

/** Corners in rows, joined along the rows and across them, each row or the whole of it closed if asked. */
export const gridMesh = (
	rows: number,
	across: number,
	at: (row: number, place: number) => TVec3,
	{ wrapsRows = false, wrapsAcross = false }: { wrapsRows?: boolean; wrapsAcross?: boolean } = {},
): IWireMesh => {
	const [rowSpots, acrossSpots] = [wrapsRows ? rows : rows + 1, wrapsAcross ? across : across + 1];
	const spots = Array.from({ length: rowSpots * acrossSpots }, (_, i) =>
		at(Math.floor(i / acrossSpots), i % acrossSpots),
	);
	const spot = (row: number, place: number) =>
		(row % rowSpots) * acrossSpots + (place % acrossSpots);
	const run = (many: number, of: (i: number) => number) =>
		Array.from({ length: many + 1 }, (_, i) => of(i));

	return {
		spots,
		ways: [
			...Array.from({ length: rowSpots }, (_, row) => run(across, (i) => spot(row, i))),
			...Array.from({ length: acrossSpots }, (_, place) => run(rows, (i) => spot(i, place))),
		],
		faces: Array.from({ length: rows * across }, (_, i) => {
			const [row, place] = [Math.floor(i / across), i % across];

			return [
				spot(row, place),
				spot(row, place + 1),
				spot(row + 1, place + 1),
				spot(row + 1, place),
			];
		}),
		isClosed: wrapsRows && wrapsAcross,
	};
};

/** Several as one. */
export const joinedMesh = (meshes: IWireMesh[]): IWireMesh => {
	const made: IWireMesh = {
		spots: [],
		ways: [],
		faces: [],
		isClosed: meshes.every(({ isClosed }) => isClosed),
	};

	for (const { spots, ways, faces } of meshes) {
		const first = made.spots.length;
		const moved = (list: number[]) => list.map((i) => i + first);
		made.spots.push(...spots);
		made.ways.push(...ways.map(moved));
		made.faces.push(...faces.map(moved));
	}

	return made;
};

/** The same with corners in one place made one, and lines drawn twice drawn once. */
export const weldedMesh = ({ spots, ways, faces, isClosed }: IWireMesh): IWireMesh => {
	const known = new Map<string, number>();
	const kept: TVec3[] = [];
	const to = spots.map((spot) => {
		// Added to 0, or a corner at -0 would be another than one at 0.
		const key = spot.map((one) => Math.round(one * 1e5) + 0).join(" ");
		let i = known.get(key);

		if (i === undefined) {
			i = kept.length;
			known.set(key, i);
			kept.push(spot);
		}

		return i;
	});
	const without = (list: number[]) => list.filter((one, i) => i === 0 || one !== list[i - 1]);
	const drawn = new Set<string>();

	return {
		spots: kept,
		ways: ways.flatMap((way) => {
			const made: number[][] = [];
			let run: number[] = [];

			for (const i of without(way.map((one) => to[one]))) {
				const last = run.at(-1);

				if (last !== undefined) {
					const key = last < i ? `${last} ${i}` : `${i} ${last}`;

					if (drawn.has(key)) {
						made.push(run);
						run = [];
					}

					drawn.add(key);
				}

				run.push(i);
			}

			return [...made, run].filter((one) => one.length > 1);
		}),
		faces: faces
			.map((face) => {
				const made = without(face.map((one) => to[one]));

				return made.length > 1 && made[0] === made.at(-1) ? made.slice(0, -1) : made;
			})
			.filter((face) => face.length > 2),
		isClosed,
	};
};
