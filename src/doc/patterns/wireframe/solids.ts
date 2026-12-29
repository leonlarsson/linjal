import { lerp, TAU } from "#/lib/math";
import { lerp3, type TVec3 } from "#/lib/vector3";

import { gridMesh, type IWireMesh, joinedMesh, weldedMesh } from "./mesh";

/** The golden ratio, which is all there is to a dodecahedron and an icosahedron. */
const GOLD = (1 + Math.sqrt(5)) / 2;

const onBall = (spot: TVec3, radius = 1): TVec3 => {
	const long = Math.hypot(...spot) / radius || 1;

	return [spot[0] / long, spot[1] / long, spot[2] / long];
};

/** A flat face of three corners, each of its sides in so many pieces. */
const triangleOf = ([a, b, c]: TVec3[], pieces: number): IWireMesh => {
	const spots: TVec3[] = [];
	const at = (row: number, place: number) => (row * (row + 1)) / 2 + place;

	for (let row = 0; row <= pieces; row++) {
		const [from, to] = [lerp3(a, b, row / pieces), lerp3(a, c, row / pieces)];

		for (let place = 0; place <= row; place++) {
			spots.push(row === 0 ? a : lerp3(from, to, place / row));
		}
	}

	const run = (long: number, of: (i: number) => number) =>
		Array.from({ length: long + 1 }, (_, i) => of(i));

	return {
		spots,
		ways: Array.from({ length: pieces }, (_, i) => [
			run(i + 1, (k) => at(i + 1, k)),
			run(pieces - i, (k) => at(i + k, i)),
			run(pieces - i, (k) => at(i + k, k)),
		]).flat(),
		faces: Array.from({ length: pieces }, (_, row) => [
			...Array.from({ length: row + 1 }, (_, k) => [
				at(row, k),
				at(row + 1, k),
				at(row + 1, k + 1),
			]),
			...Array.from({ length: row }, (_, k) => [at(row, k), at(row + 1, k + 1), at(row, k + 1)]),
		]).flat(),
		isClosed: true,
	};
};

/** A flat face of any number of corners, with so many smaller ones of its kind inside. */
const ringedFace = (corners: TVec3[], pieces: number): IWireMesh => {
	const middle = corners
		.reduce<TVec3>(([x, y, z], one) => [x + one[0], y + one[1], z + one[2]], [0, 0, 0])
		.map((one) => one / corners.length) as TVec3;
	const mesh = gridMesh(
		pieces - 1,
		corners.length,
		(row, place) => lerp3(corners[place], middle, row / pieces),
		{ wrapsAcross: true },
	);
	const last = (pieces - 1) * corners.length;

	return {
		...mesh,
		faces: [...mesh.faces, corners.map((_, i) => last + i)],
		isClosed: true,
	};
};

const solidOf = (faces: TVec3[][], pieces: number): IWireMesh =>
	weldedMesh(
		joinedMesh(
			faces.map((corners) =>
				corners.length === 3
					? triangleOf(corners, pieces)
					: corners.length === 4
						? {
								...gridMesh(pieces, pieces, (row, place) =>
									lerp3(
										lerp3(corners[0], corners[1], place / pieces),
										lerp3(corners[3], corners[2], place / pieces),
										row / pieces,
									),
								),
								isClosed: true,
							}
						: ringedFace(corners, pieces),
			),
		),
	);

const signs = [-1, 1];

/** The corners of a solid that lie on one side of it together, in order round each face. */
const facesOf = (corners: TVec3[], normals: TVec3[]) =>
	normals.map((normal) => {
		const heights = corners.map(
			(one) => one[0] * normal[0] + one[1] * normal[1] + one[2] * normal[2],
		);
		const top = Math.max(...heights);
		const on = corners.filter((_, i) => heights[i] > top - 1e-6);
		const long = Math.hypot(...normal);
		const up = normal.map((one) => one / long) as TVec3;
		const middle = up.map((one) => (one * top) / long) as TVec3;
		const first = onBall([on[0][0] - middle[0], on[0][1] - middle[1], on[0][2] - middle[2]]);
		const side: TVec3 = [
			up[1] * first[2] - up[2] * first[1],
			up[2] * first[0] - up[0] * first[2],
			up[0] * first[1] - up[1] * first[0],
		];
		const angleOf = (one: TVec3) => {
			const from = [one[0] - middle[0], one[1] - middle[1], one[2] - middle[2]];
			const along = (way: TVec3) => from[0] * way[0] + from[1] * way[1] + from[2] * way[2];

			return Math.atan2(along(side), along(first));
		};

		return on.sort((a, b) => angleOf(a) - angleOf(b));
	});

/** Two of three places on a circle of three, the third at 0. */
const turnedThrice = (one: TVec3): TVec3[] => [
	one,
	[one[1], one[2], one[0]],
	[one[2], one[0], one[1]],
];

const CUBE = signs.flatMap((x) => signs.flatMap((y) => signs.map((z): TVec3 => [x, y, z])));
const OCTAHEDRON = signs.flatMap((one) => turnedThrice([one, 0, 0]));
const ICOSAHEDRON = signs.flatMap((one) =>
	signs.flatMap((other) => turnedThrice([0, one, other * GOLD])),
);
const DODECAHEDRON = [
	...CUBE,
	...signs.flatMap((one) => signs.flatMap((other) => turnedThrice([0, one * GOLD, other / GOLD]))),
];

export const cube = (pieces: number) =>
	solidOf(
		facesOf(
			CUBE.map((one) => onBall(one)),
			OCTAHEDRON,
		),
		pieces,
	);
export const octahedron = (pieces: number) => solidOf(facesOf(OCTAHEDRON, CUBE), pieces);
export const icosahedron = (pieces: number) =>
	solidOf(
		facesOf(
			ICOSAHEDRON.map((one) => onBall(one)),
			DODECAHEDRON,
		),
		pieces,
	);
export const dodecahedron = (pieces: number) =>
	solidOf(
		facesOf(
			DODECAHEDRON.map((one) => onBall(one)),
			ICOSAHEDRON,
		),
		pieces,
	);

/** An outline turned about the axis, in so many sides: [how far out, how far down] from the top. */
export const turnedOutline = (outline: [number, number][], sides: number) => {
	const isShut = outline[0][0] === 0 && outline[outline.length - 1][0] === 0;

	return {
		...weldedMesh(
			gridMesh(
				outline.length - 1,
				sides,
				(row, place): TVec3 => {
					const angle = (place / sides) * TAU;
					const [out, down] = outline[row];

					return [Math.cos(angle) * out, down, Math.sin(angle) * out];
				},
				{ wrapsAcross: true },
			),
		),
		isClosed: isShut,
	};
};

export const pyramid = (sides: number) =>
	joinedMesh([
		weldedMesh(
			joinedMesh([
				turnedOutline(
					[
						[0, -0.95],
						[0.9, 0.65],
					],
					sides,
				),
				{
					spots: Array.from({ length: sides }, (_, i): TVec3 => {
						const angle = (-i / sides) * TAU;

						return [Math.cos(angle) * 0.9, 0.65, Math.sin(angle) * 0.9];
					}),
					ways: [],
					faces: [Array.from({ length: sides }, (_, i) => i)],
					isClosed: true,
				},
			]),
		),
	]);

/** A stone cut to a point at both ends; `form` is how long its waist is. */
export const crystal = (sides: number, form: number) => {
	const waist = form * 0.75;

	return turnedOutline(
		[
			[0, -1],
			...(waist > 0
				? ([
						[0.5, -waist],
						[0.5, waist],
					] as [number, number][])
				: ([[0.5, 0]] as [number, number][])),
			[0, 1],
		],
		sides,
	);
};

/** Lines round and lines from pole to pole; `form` squashes it. */
export const globe = (lines: number, form: number) => {
	const rows = Math.max(Math.round(lines / 2), 2);
	const flat = lerp(0.35, 1.65, form);

	return turnedOutline(
		Array.from({ length: rows + 1 }, (_, i): [number, number] => {
			const angle = (i / rows) * Math.PI;

			// The poles are at 0 to the last digit, or they'd be small holes.
			return [i === 0 || i === rows ? 0 : Math.sin(angle), -Math.cos(angle) * flat];
		}),
		Math.max(lines, 3),
	);
};
