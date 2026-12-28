import { lerp } from "#/lib/math";

import type { TThrows } from "../shared/throws";

import type { TFieldPart, TFieldPartKind, TFieldStyle } from "./fieldLinesSchema";

export type TWantedPart = { kind: TFieldPartKind } & Partial<Omit<TFieldPart, "id" | "kind">>;

/** What a seed deals a picture from. */
export interface IDeal extends TThrows {
	way: 1 | -1;
	/** Where the picture's main thing is: in the middle, off to a side, or half out of the picture. */
	at: { x: number; y: number };
	/** How close it's seen: 1 whole, 2 so near that it runs off every side. */
	near: number;
	/** The lights in an order of the seed's own, by their numbers. */
	inks: [number, number, number];
}

interface IFieldStyle {
	label: string;
	deals: (deal: IDeal) => TWantedPart[];
}

const round = { spread: 360, uneven: 0 };

export const FIELDS: Record<TFieldStyle, IFieldStyle> = {
	eclipse: {
		label: "Eclipse",
		deals: ({ between, chance, pick, at, near, inks: [a, b, c] }) => {
			const hole = between(0.17, 0.34) * near;
			const reach = between(0.3, 1.1) + hole;
			const isPart = chance(0.35);
			const half = { angle: between(-180, 180), spread: isPart ? between(120, 280) : 360 };
			const moon = hole * between(0.2, 0.45);

			return [
				{
					kind: "sweep" as const,
					...at,
					...half,
					uneven: 1,
					size: reach,
					hollow: hole / reach,
					bend: pick([0, 0, between(-50, 50), between(60, 150), between(-150, -60)]),
					lines: pick([90, 200, 420]),
					colorNumber: b,
					endColorNumber: pick([b, c]),
					strength: 0.85,
				},
				{
					kind: "sweep" as const,
					...at,
					...half,
					uneven: 1,
					size: hole * 1.6,
					hollow: 1 / 1.6,
					lines: 260,
					colorNumber: a,
					endColorNumber: a,
					strength: 0.6,
				},
				{
					kind: "rings" as const,
					...at,
					...half,
					uneven: isPart ? 1 : 0,
					size: hole * (isPart ? 1.25 : 1.1),
					hollow: isPart ? 0.8 : 0.9,
					lines: isPart ? 40 : 16,
					colorNumber: a,
					endColorNumber: b,
					strength: 1.3,
				},
				...(chance(0.3)
					? [
							{
								kind: "rings" as const,
								...round,
								x: at.x + between(0.2, 0.36) * (at.x > 0.5 ? -1 : 1),
								y: 1 - at.y,
								size: moon,
								hollow: 0.86,
								lines: 12,
								colorNumber: c,
								endColorNumber: a,
							},
						]
					: []),
			];
		},
	},
	whirlpool: {
		label: "Whirlpool",
		deals: ({ between, pick, at, near, way, inks }) => {
			const arms = pick([1, 2, 2, 3, 5]);
			const [turn, open] = [between(110, 380), between(0.4, 0.95)];

			return Array.from({ length: arms }, (_, arm) => ({
				kind: "sweep" as const,
				...at,
				size: between(1.5, 2) * near,
				hollow: between(0.01, 0.06),
				angle: arm * (360 / arms) + between(-20, 20),
				spread: (300 / arms) * open,
				bend: way * turn,
				lines: Math.round(480 / arms),
				uneven: between(0.1, 0.6),
				colorNumber: inks[arm % 3],
				endColorNumber: inks[(arm + 1) % 3],
				strength: 0.75,
			}));
		},
	},
	curtains: {
		label: "Curtains",
		deals: ({ between, pick, near, inks }) => {
			const sheets = pick([1, 2, 3, 4]);
			const [first, last] = [between(0.45, 0.75), between(0.8, 1.15)];

			return Array.from({ length: sheets }, (_, i) => ({
				kind: "curtain" as const,
				x: between(0.35, 0.65),
				y: lerp(first, last, i / Math.max(sheets - 1, 1)),
				size: between(0.35, 0.95) * near,
				spread: between(80, 130),
				turns: between(1, 6),
				lines: Math.round(between(200, 420)),
				bend: between(-60, 60),
				uneven: between(0.2, 0.9),
				colorNumber: inks[i % 3],
				endColorNumber: inks[(i + 1) % 3],
				strength: 0.7,
			}));
		},
	},
	net: {
		label: "Net",
		deals: ({ between, pick, chance, inks }) => {
			const corners = [
				[-0.05, 0],
				[1.05, 0],
				[1.05, 1],
				[-0.05, 1],
				[0.5, -0.1],
				[0.5, 1.1],
			];
			const first = pick([0, 1, 2, 3, 4, 5]);
			const step = pick([1, 2, 5]);

			return Array.from({ length: chance(0.6) ? 3 : 2 }, (_, i) => {
				const [x, y] = corners[(first + i * step) % corners.length];
				const [toX, toY] = [between(0.35, 0.65), between(0.35, 0.65)];
				const angle = (Math.atan2((toY - y) * 9, (toX - x) * 16) * 180) / Math.PI;

				return {
					kind: "sweep" as const,
					x,
					y,
					angle,
					size: 2.6,
					spread: between(28, 75),
					bend: between(-70, 70),
					lines: Math.round(between(110, 210)),
					uneven: 0.25,
					colorNumber: inks[i % 3],
					endColorNumber: inks[(i + 1) % 3],
					strength: 0.65,
				};
			});
		},
	},
	fountain: {
		label: "Fountain",
		deals: ({ between, chance, pick, near, inks }) => {
			// It springs from any side, straight in or leaning, as one plume or many.
			const from = pick([-90, -90, 90, 0, 180]);
			const [x, y] =
				{ "-90": [0.5, 0.96], 90: [0.5, 0.04], 0: [0.04, 0.5], 180: [0.96, 0.5] }[from] ?? [];
			const at = {
				x: (x ?? 0.5) + (Math.abs(from) === 90 ? between(-0.3, 0.3) : 0),
				y: (y ?? 0.5) + (Math.abs(from) === 90 ? between(-0.12, 0.12) : between(-0.3, 0.3)),
			};
			const plumes = pick([1, 2, 2, 3]);
			const [bend, lean, long] = [between(50, 190), between(10, 34), between(1.3, 2.2) * near];
			const isEven = chance(0.6);

			return Array.from({ length: plumes }, (_, i) => {
				const side = plumes === 1 ? pick([-1, 1]) : [-1, 1, 0][i];

				return {
					kind: "sweep" as const,
					...at,
					size: side === 0 ? long * 0.5 : long * (isEven ? 1 : between(0.5, 1)),
					angle: from + side * lean,
					spread: plumes === 1 ? between(40, 90) : between(16, 50),
					bend: side * bend * (isEven ? 1 : between(0.4, 1.3)),
					lines: plumes === 1 ? 360 : 200,
					uneven: between(0.3, 1),
					colorNumber: inks[(i + 1) % 3],
					endColorNumber: inks[i % 3],
					strength: 0.85,
				};
			});
		},
	},
	strings: {
		label: "Strings",
		deals: ({ between, pick, chance, inks: [a, b, c] }) => {
			const [many, lean] = [pick([1, 3, 5, 8, 11, 16]), pick([0, 0, 90, between(-40, 40)])];

			return [
				{
					kind: "strings" as const,
					size: 2.2,
					angle: lean,
					spread: many === 1 ? 60 : between(70, 130),
					turns: between(1, many > 6 ? 7 : 4),
					lines: many * 24,
					uneven: between(0, 1),
					colorNumber: b,
					endColorNumber: a,
					strength: 0.8,
				},
				...(chance(0.55)
					? [
							{
								kind: "strings" as const,
								size: 2,
								angle: lean + between(60, 120),
								spread: between(8, 60),
								turns: between(1, 4),
								lines: pick([24, 72, 120]),
								uneven: 0.6,
								colorNumber: c,
								endColorNumber: c,
								strength: 0.6,
							} as const,
						]
					: []),
			];
		},
	},
	knot: {
		label: "Knot",
		deals: ({ between, pick, chance, at, near, inks: [a, b, c] }) => {
			const knot = (size: number) => ({
				kind: "knot" as const,
				...at,
				size,
				angle: between(-90, 90),
				turns: pick([1, 1, 2, 3, 4]),
				bend: between(10, 170),
				hollow: between(0, 0.6),
				uneven: between(0, 1),
			});

			return [
				{
					...knot(between(0.9, 1.4) * near),
					lines: 130,
					colorNumber: b,
					endColorNumber: a,
					strength: 0.7,
				},
				...(chance(0.55)
					? [
							{
								...knot(between(1.5, 2.2)),
								lines: 60,
								colorNumber: c,
								endColorNumber: c,
								strength: 0.45,
							},
						]
					: []),
			];
		},
	},
	meeting: {
		label: "Meeting",
		deals: ({ between, pick, chance, inks }) => {
			const centers = pick([2, 2, 3]);
			const [turned, apart] = [between(0, Math.PI), between(0.1, 0.36)];
			const reach = between(1, 1.8);

			return Array.from({ length: centers }, (_, i): TWantedPart[] => {
				const angle = turned + (i / centers) * Math.PI * 2;
				const at = { x: 0.5 + Math.cos(angle) * apart, y: 0.5 + Math.sin(angle) * apart * 1.3 };
				const ink = { colorNumber: inks[(i + 1) % 3], endColorNumber: inks[(i + 1) % 3] };

				return [
					{
						kind: "rings" as const,
						...at,
						...round,
						size: reach,
						hollow: 0.02,
						lines: pick([26, 48, 90, 150]),
						...ink,
						strength: 1,
					},
					...(chance(0.7)
						? [
								{
									kind: "sweep" as const,
									...at,
									size: between(0.15, 0.5),
									spread: 360,
									uneven: 1,
									lines: 130,
									colorNumber: inks[0],
									endColorNumber: inks[0],
									strength: 0.7,
								} as const,
							]
						: []),
				];
			}).flat();
		},
	},
	lantern: {
		label: "Lantern",
		deals: ({ between, pick, at, inks: [a, b, c] }) => {
			const beams = pick([1, 2, 2, 3]);
			const starts = between(0, 360);

			return [
				...Array.from({ length: beams }, (_, i) => ({
					kind: "beam" as const,
					...at,
					size: 2.4,
					angle: starts + (i * 360) / beams,
					spread: between(8, 40),
					lines: Math.round(between(60, 170)),
					uneven: between(0.2, 0.9),
					colorNumber: [a, c, b][i],
					endColorNumber: [b, c, a][i],
					strength: 0.8,
				})),
				{
					kind: "sweep" as const,
					...at,
					size: between(0.2, 0.55),
					spread: 360,
					uneven: 1,
					lines: 150,
					colorNumber: a,
					endColorNumber: b,
					strength: 0.6,
				},
			];
		},
	},
	broken: {
		label: "Broken",
		deals: ({ between, pick, chance, at, near, way, inks }) => {
			const cuts = [0, between(0.15, 0.35), between(0.42, 0.6), between(0.68, 0.88), 1];

			return cuts.slice(1).map((to, i): TWantedPart => {
				const from = cuts[i];
				const ink = { colorNumber: inks[i % 3], endColorNumber: inks[(i + 1) % 3], strength: 0.8 };

				return chance(0.3)
					? {
							kind: "slab" as const,
							x: (from + to) / 2,
							size: (to - from) * 0.9,
							angle: way === 1 ? 0 : 180,
							lines: pick([50, 90, 160]),
							uneven: between(0.4, 1),
							hollow: between(0.2, 0.7),
							...ink,
						}
					: {
							kind: pick(["rings", "sweep", "sweep", "knot", "magnet"] as const),
							x: at.x + between(-0.1, 0.1),
							y: at.y + between(-0.25, 0.25),
							spread: 360,
							size: between(0.9, 1.6) * near,
							bend: between(-160, 160),
							hollow: 0.04,
							lines: 260,
							uneven: 0.4,
							seenFrom: from,
							seenTo: to,
							...ink,
						};
			});
		},
	},
	magnet: {
		label: "Magnet",
		deals: ({ between, pick, near, inks }) =>
			Array.from({ length: pick([1, 2, 2, 3]) }, (_, i) => ({
				kind: "magnet" as const,
				x: [between(0.25, 0.6), between(0.7, 0.9), between(0.1, 0.5)][i],
				y: [between(0.3, 0.7), between(0.15, 0.85), between(0.8, 1)][i],
				angle: between(-180, 180),
				size: [between(0.45, 0.9) * near, between(0.18, 0.4), 0.3][i],
				turns: between(0, 3.4),
				lines: [180, 90, 60][i],
				uneven: between(0.2, 0.8),
				hollow: 0.2,
				colorNumber: inks[i],
				endColorNumber: inks[(i + 1) % 3],
				strength: 0.8,
			})),
	},
	halo: {
		label: "Halo",
		deals: ({ between, pick, at, near, inks: [a, b, c] }) => [
			{
				kind: "rings" as const,
				...at,
				...round,
				size: between(0.24, 0.5) * near,
				hollow: between(0.55, 0.9),
				lines: 34,
				colorNumber: b,
				endColorNumber: a,
				strength: 0.9,
			},
			{
				kind: "orbit" as const,
				...at,
				size: between(1, 1.9),
				angle: between(-90, 90),
				spread: between(15, 110),
				lines: pick([12, 36, 72]),
				uneven: between(0, 1),
				colorNumber: a,
				endColorNumber: a,
				strength: 0.7,
			},
			{
				kind: "signal" as const,
				...at,
				size: 2.1,
				angle: pick([0, 0, 90, between(-45, 45)]),
				spread: between(12, 50),
				turns: between(3, 14),
				lines: 40,
				uneven: 0.6,
				colorNumber: c,
				endColorNumber: b,
				strength: 0.6,
			},
		],
	},
};

/** What may come beside a picture's main thing, so that two of a style are seldom alike. */
export const extraOf = ({ between, pick, at, way, inks: [a, b, c] }: IDeal): TWantedPart => {
	const quiet = { colorNumber: c, endColorNumber: pick([a, b, c]), strength: between(0.35, 0.6) };
	const [from, to] = way === 1 ? [between(0.6, 0.85), 1] : [0, between(0.15, 0.4)];

	return pick<() => TWantedPart>([
		() => ({
			kind: "rings" as const,
			...at,
			size: between(0.9, 1.7),
			hollow: between(0.3, 0.8),
			angle: between(-180, 180),
			spread: between(40, 200),
			lines: Math.round(between(12, 60)),
			uneven: 0.8,
			...quiet,
		}),
		() => ({
			kind: "slab" as const,
			x: (from + to) / 2,
			size: to - from,
			angle: way === 1 ? 180 : 0,
			bend: between(-50, 50),
			lines: pick([40, 80, 150]),
			uneven: between(0.3, 1),
			hollow: between(0.2, 0.8),
			...quiet,
		}),
		() => ({
			kind: "beam" as const,
			x: between(0, 1),
			y: pick([-0.05, 1.05]),
			size: between(1.2, 2.2),
			spread: between(6, 26),
			lines: 90,
			uneven: 0.6,
			angle: between(60, 120) * pick([1, -1]),
			...quiet,
		}),
		() => ({
			kind: "orbit" as const,
			...at,
			size: between(1, 2),
			angle: between(-90, 90),
			spread: between(10, 90),
			lines: pick([12, 24, 48]),
			uneven: 0.8,
			...quiet,
		}),
		() => ({
			kind: "signal" as const,
			x: 0.5,
			y: between(0.15, 0.85),
			size: 2.4,
			spread: between(6, 26),
			turns: between(6, 22),
			lines: 24,
			uneven: 0.7,
			...quiet,
		}),
		() => ({
			kind: "sweep" as const,
			x: way === 1 ? 1.1 : -0.1,
			y: between(0, 1),
			size: 2.6,
			angle: way === 1 ? 180 : 0,
			spread: between(30, 90),
			bend: between(-60, 60),
			lines: 110,
			uneven: 0.4,
			...quiet,
		}),
	])();
};
