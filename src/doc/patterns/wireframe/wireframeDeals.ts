import type { TPattern } from "../patternSchema";
import { type TThrows, throwsOf } from "../shared/throws";

import {
	type TWireframeStyle,
	type TWireShape,
	type TWireThing,
	WireThingSchema,
} from "./wireframeSchema";

type TWanted = Partial<Omit<TWireThing, "id">>;
type TDeals = (throws: TThrows, wide: number) => TWanted[];

const SOLIDS = [
	"cube",
	"octahedron",
	"dodecahedron",
	"icosahedron",
	"crystal",
	"pyramid",
] as const satisfies TWireShape[];

/** A solid with as many lines as suits what it is. */
const someSolid = ({ pick, whole, between }: TThrows, most = 6): TWanted => {
	const shape = pick(SOLIDS);

	return {
		shape,
		lineCount:
			shape === "crystal" ? whole(5, 9) : shape === "pyramid" ? whole(3, 8) : whole(1, most),
		form: between(0.2, 0.7),
		tilt: between(-35, 35),
		turn: between(0, 360),
		roll: between(-25, 25),
	};
};

/** What a style is called, and how the seed lays one out in a picture `wide` times as wide as tall. */
export const WIREFRAME_SCENES: Record<TWireframeStyle, { label: string; deals: TDeals }> = {
	solid: {
		label: "Solid",
		deals: (throws) => {
			const { between, pick, whole, chance } = throws;
			const shape = pick([
				"icosahedron",
				"icosahedron",
				"dodecahedron",
				"octahedron",
				"cube",
				"crystal",
			]);

			return [
				{
					...someSolid(throws),
					shape: shape as TWireShape,
					lineCount: shape === "crystal" ? whole(6, 12) : pick([1, 2, 3, 4, 6, 9]),
					// Now and then so near that the picture can't hold it.
					...(chance(0.3)
						? { size: between(1.3, 1.9), x: between(0.25, 0.75), y: between(0.35, 0.8) }
						: { size: between(0.76, 0.9) }),
				},
			];
		},
	},
	nested: {
		label: "Nested",
		deals: (throws) => {
			const { between, whole } = throws;
			const many = whole(3, 5);

			return Array.from({ length: many }, (_, i) => ({
				...someSolid(throws, 2),
				size: 0.9 * (1 - i / many) ** 0.8 * between(0.94, 1.04),
				colorNumber: 2 + i,
				spin: i % 2 === 0 ? 1 : -1,
			}));
		},
	},
	swarm: {
		label: "Swarm",
		deals: (throws, wide) => {
			const { between, whole } = throws;
			const rows = whole(2, 4);
			const across = Math.max(Math.round(rows * wide), 2);

			return Array.from({ length: Math.min(rows * across, 50) }, (_, i) => ({
				...someSolid(throws, 3),
				x: ((i % across) + 0.5 + between(-0.28, 0.28)) / across,
				y: (Math.floor(i / across) + 0.5 + between(-0.28, 0.28)) / rows,
				size: (between(0.35, 0.95) / rows) * 0.92,
				nearness: between(-0.5, 0.2),
				colorNumber: whole(2, 6),
				spin: whole(0, 1) * 2 - 1,
			}));
		},
	},
	planet: {
		label: "Planet",
		deals: ({ between, whole, chance, pick }) => {
			const isNear = chance(0.35);
			const [x, y, size, tilt, roll] = [
				isNear ? between(0.2, 0.8) : between(0.42, 0.58),
				isNear ? between(0.6, 0.85) : 0.5,
				isNear ? between(0.8, 1.15) : between(0.46, 0.64),
				between(12, 26),
				between(-28, 28),
			];

			return [
				{ shape: "globe", x, y, size, tilt, roll, lineCount: whole(9, 18) * 2 },
				{
					shape: "disc",
					x,
					y,
					size: size * between(1.8, 2.3),
					tilt,
					roll,
					lineCount: whole(16, 36),
					form: between(0.58, 0.72),
					colorNumber: 3,
				},
				...(chance(0.7)
					? [
							{
								shape: pick(["globe", "icosahedron"] as const),
								x: x > 0.5 ? between(0.1, 0.2) : between(0.8, 0.9),
								y: between(0.16, 0.34),
								size: between(0.08, 0.17),
								lineCount: 4,
								colorNumber: 4,
								nearness: -0.4,
							},
						]
					: []),
			];
		},
	},
	ring: {
		label: "Ring",
		deals: ({ between, whole, chance }) => {
			const isPair = chance(0.45);
			const one: TWanted = {
				shape: "ring",
				size: isPair ? between(0.7, 0.8) : between(0.85, 1.05),
				tilt: between(25, 65),
				turn: between(0, 90),
				roll: between(-30, 30),
				lineCount: whole(16, 44),
				form: isPair ? between(0.2, 0.35) : between(0.35, 0.9),
			};

			// Two are linked, one through the other's hole.
			return isPair
				? [
						{ ...one, x: 0.41, tilt: 68, roll: 12 },
						{ ...one, x: 0.59, tilt: -22, roll: 12, colorNumber: 3, spin: -1 },
					]
				: [one];
		},
	},
	knot: {
		label: "Knot",
		deals: ({ between, whole, chance }) => [
			{
				shape: "knot",
				...(chance(0.3)
					? { size: between(1.5, 2.1), x: between(0.3, 0.7), y: between(0.4, 0.7) }
					: { size: between(0.92, 1.05) }),
				tilt: between(35, 80),
				turn: between(0, 360),
				lineCount: whole(16, 38),
				form: between(0.25, 0.85),
			},
		],
	},
	vase: {
		label: "Vase",
		deals: ({ between, whole }) => [
			{
				shape: "vase",
				size: between(0.8, 0.9),
				tilt: between(14, 32),
				lineCount: whole(16, 44),
				form: between(0.3, 0.6),
				twist: between(-0.3, 0.3),
			},
		],
	},
	shell: {
		label: "Shell",
		deals: ({ between, whole }) => [
			{
				shape: "shell",
				y: 0.54,
				size: between(1.1, 1.4),
				tilt: between(15, 60),
				turn: between(0, 360),
				roll: between(-25, 25),
				lineCount: whole(16, 30),
				form: between(0.3, 0.8),
			},
		],
	},
	land: {
		label: "Land",
		deals: ({ between, whole, chance }) => [
			{
				shape: "land",
				y: between(0.68, 0.8),
				size: between(0.8, 1.2),
				tilt: 0,
				turn: 0,
				lineCount: whole(22, 44),
				form: between(0.2, 0.75),
			},
			...(chance(0.75)
				? [
						{
							shape: chance(0.7) ? ("sun" as const) : ("globe" as const),
							x: between(0.36, 0.64),
							y: between(0.28, 0.4),
							size: between(4.6, 6) * 0.8,
							nearness: -8,
							tilt: 0,
							turn: 0,
							lineCount: whole(9, 18),
							colorNumber: 3,
						},
					]
				: []),
		],
	},
	ripples: {
		label: "Ripples",
		deals: ({ between, whole }) => [
			{
				shape: "ripples",
				y: 0.53,
				size: between(1.25, 1.7),
				tilt: between(26, 46),
				turn: between(20, 70),
				lineCount: whole(28, 48),
				form: between(0.35, 1),
				spin: 2,
			},
		],
	},
	well: {
		label: "Well",
		deals: ({ between, whole, chance }) => [
			{
				shape: "funnel",
				y: between(0.32, 0.42),
				size: between(1.4, 2),
				tilt: between(24, 44),
				lineCount: whole(24, 48),
				form: between(0.3, 0.7),
			},
			...(chance(0.6)
				? [
						{
							shape: "globe" as const,
							x: between(0.68, 0.8),
							y: between(0.2, 0.3),
							size: between(0.1, 0.2),
							lineCount: 12,
							nearness: 0.1,
							colorNumber: 3,
						},
					]
				: []),
		],
	},
	tunnel: {
		label: "Tunnel",
		deals: ({ between, whole, pick }) => [
			{
				shape: "tunnel",
				size: between(1.3, 2.2),
				tilt: 0,
				turn: between(0, 60),
				lineCount: pick([4, 6, 8, whole(12, 32), whole(16, 40)]),
				form: between(0, 0.8),
				twist: between(-0.3, 0.3),
			},
		],
	},
	city: {
		label: "City",
		deals: ({ between, whole }) => [
			{
				shape: "city",
				y: between(0.66, 0.72),
				size: between(1.05, 1.5),
				tilt: between(18, 40),
				turn: between(20, 70),
				lineCount: whole(9, 17),
				form: between(0.35, 0.7),
			},
		],
	},
	hypercube: {
		label: "Hypercube",
		deals: ({ between, whole }) => [
			{
				shape: "hypercube",
				size: between(0.95, 1.12),
				tilt: between(14, 30),
				turn: between(15, 40),
				lineCount: whole(1, 3),
				form: between(0, 1),
			},
		],
	},
	gyroscope: {
		label: "Gyroscope",
		deals: (throws) => {
			const { between, whole } = throws;
			const many = whole(3, 6);
			const lineCount = whole(14, 30);

			return [
				...Array.from({ length: many }, (_, i) => ({
					shape: "disc" as const,
					size: 0.94 - i * (0.56 / many),
					form: between(0.86, 0.93),
					lineCount,
					tilt: between(-80, 80),
					turn: between(0, 360),
					roll: between(-80, 80),
					colorNumber: 2 + (i % 3),
					spin: i % 2 === 0 ? 1 : -1,
				})),
				{ ...someSolid(throws, 3), size: between(0.18, 0.3), colorNumber: 3 },
			];
		},
	},
	spiral: {
		label: "Spiral",
		deals: ({ between, whole, chance }) => {
			const one: TWanted = {
				shape: "spiral",
				size: between(0.95, 1.5),
				tilt: between(-34, 34),
				turn: between(0, 360),
				roll: between(-40, 40),
				lineCount: whole(16, 40),
				form: between(0.5, 1),
				tallness: between(0.9, 1.5),
				twist: between(-0.6, 1),
			};

			// Two wind round each other.
			return chance(0.5) ? [one, { ...one, turn: (one.turn ?? 0) + 180, colorNumber: 3 }] : [one];
		},
	},
	rows: {
		label: "Rows",
		deals: (throws, wide) => {
			const { between, whole, pick } = throws;
			const rows = whole(2, 5);
			const across = Math.max(Math.round(rows * wide), 2);
			const one = someSolid(throws, 3);
			const [byPlace, byRow, bySize] = [between(4, 24), between(6, 30), pick([0, 0, 0.5])];

			// All alike, each turned a little further than the one before.
			return Array.from({ length: Math.min(rows * across, 60) }, (_, i) => {
				const [row, place] = [Math.floor(i / across), i % across];

				return {
					...one,
					x: (place + 0.5) / across,
					y: (row + 0.5) / rows,
					size: (0.78 / rows) * (1 - (bySize * place) / across),
					turn: (one.turn ?? 0) + place * byPlace,
					tilt: (one.tilt ?? 0) + row * byRow,
					colorNumber: 2 + (row % 3),
				};
			});
		},
	},
};

type TDealtBy = Pick<TPattern, "seed" | "variant" | "wireframe" | "box">;

/** The same turn, between a half one either way. */
const roundedTurn = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;

const dealtThings = ({ seed, variant, box }: Omit<TDealtBy, "wireframe">): TWireThing[] =>
	(WIREFRAME_SCENES[variant as TWireframeStyle] ?? WIREFRAME_SCENES.solid)
		.deals(throwsOf(seed * 4517 + 61), (box.maxX - box.minX) / (box.maxY - box.minY))
		.map((one, i) =>
			WireThingSchema.parse({
				id: `t${i + 1}`,
				...one,
				tilt: roundedTurn(one.tilt ?? 20),
				turn: roundedTurn(one.turn ?? 30),
			}),
		);

export const thingsIn = (settings: TDealtBy) =>
	settings.wireframe.dealsThings ? dealtThings(settings) : settings.wireframe.things;
