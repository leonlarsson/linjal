import { lerp } from "#/lib/math";

import type { TThrows } from "../shared/throws";

import type { TFilamentPart, TFilamentPartKind, TFilamentStyle } from "./filamentsSchema";

export type TWantedPart = { kind: TFilamentPartKind } & Partial<Omit<TFilamentPart, "id" | "kind">>;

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

interface IFilamentStyle {
	label: string;
	deals: (deal: IDeal) => TWantedPart[];
}

const round = { spread: 360, uneven: 0 };

export const FILAMENTS: Record<TFilamentStyle, IFilamentStyle> = {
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
	flare: {
		label: "Flare",
		deals: ({ between, chance, pick, at, near, inks: [a, b, c] }) => {
			// A small sun whole in the picture, or a large one whose edge alone is seen.
			const isWhole = chance(0.3);
			const from = pick([-90, -90, 90, 0, 180]);
			const far = isWhole ? between(0.2, 0.3) : between(0.6, 1.5);
			const turned = (from * Math.PI) / 180;
			const off = far - between(0.12, 0.3);
			const sun = isWhole
				? at
				: {
						x: 0.5 - Math.cos(turned) * (0.4 + (off * 9) / 16) + between(-0.15, 0.15),
						y: 0.5 - Math.sin(turned) * (0.45 + off),
					};
			const wide = isWhole ? 360 : between(50, 90) / Math.max(far, 0.8);
			const ink = { colorNumber: a, endColorNumber: b };

			return [
				{
					kind: "loops" as const,
					...sun,
					...ink,
					size: far,
					angle: from + between(-8, 8),
					spread: wide,
					turns: isWhole ? pick([5, 7, 9]) : pick([1, 2, 3, 4]),
					bend: between(-14, 14),
					hollow: between(0.05, 0.4),
					lines: pick([140, 220, 320]),
					uneven: between(0.4, 1),
					strength: 0.95,
				},
				{
					kind: "sweep" as const,
					...sun,
					size: far + between(0.15, 0.6) * near,
					hollow: far / (far + 0.5),
					angle: from,
					spread: isWhole ? 360 : wide * 2.4,
					bend: between(-30, 30),
					lines: 260,
					uneven: 1,
					colorNumber: b,
					endColorNumber: c,
					strength: 0.45,
				},
				{
					kind: "rings" as const,
					...sun,
					...round,
					size: far,
					hollow: 1 - between(0.05, 0.14) / Math.max(far, 0.4),
					lines: 22,
					colorNumber: b,
					endColorNumber: a,
					strength: 1.1,
				},
			];
		},
	},
	globe: {
		label: "Globe",
		deals: ({ between, chance, pick, at, near, inks: [a, b, c] }) => {
			const size = between(0.26, 0.46) * near;
			const tilt = between(-50, 50);

			return [
				{
					kind: "globe" as const,
					...at,
					size,
					angle: tilt,
					spread: between(10, 100),
					lines: pick([28, 48, 80, 130]),
					hollow: between(0, 1),
					uneven: between(0, 1),
					colorNumber: a,
					endColorNumber: b,
					strength: 1.7,
				},
				// The light round its edge, on the side its sun is.
				{
					kind: "rings" as const,
					...at,
					size: size * between(1.08, 1.35),
					hollow: 0.76,
					angle: between(-180, 180),
					spread: between(150, 360),
					lines: 40,
					uneven: 1,
					colorNumber: b,
					endColorNumber: c,
					strength: 1.1,
				},
				...Array.from({ length: pick([0, 1, 1, 2]) }, (_, i) => ({
					kind: "orbit" as const,
					...at,
					size: size * between(3.2, 4.4) * (1 + i * 0.5),
					angle: tilt + i * between(30, 80),
					spread: between(12, 50),
					lines: pick([48, 72, 12]),
					hollow: between(0.2, 0.9),
					uneven: 0.2,
					colorNumber: c,
					endColorNumber: a,
					strength: 0.8,
				})),
				...(chance(0.5)
					? [
							{
								kind: "streaks" as const,
								...at,
								size: 1.6,
								spread: 360,
								lines: 260,
								hollow: 0.3,
								colorNumber: b,
								endColorNumber: c,
								strength: 0.9,
							},
						]
					: []),
			];
		},
	},
	warp: {
		label: "Warp",
		deals: ({ between, pick, chance, at, way, inks: [a, b, c] }) => {
			const wound = chance(0.45) ? between(1, 6) : 0;

			return [
				{
					kind: "streaks" as const,
					...at,
					size: between(1.1, 1.7),
					spread: 360,
					turns: wound,
					hollow: between(0.02, 0.2),
					uneven: between(0.2, 1),
					lines: pick([420, 800, 1200]),
					colorNumber: a,
					endColorNumber: b,
					strength: 2,
				},
				{
					kind: chance(0.5) ? ("rings" as const) : ("sweep" as const),
					...at,
					...round,
					size: between(0.25, 1.4),
					hollow: between(0.05, 0.4),
					bend: way * between(0, 160),
					lines: pick([14, 40, 90]),
					colorNumber: c,
					endColorNumber: b,
					strength: 0.5,
				},
			];
		},
	},
};

/** What may come beside a picture's main thing, so that two of a style are seldom alike. */
export const extraOf = ({
	between,
	chance,
	pick,
	at,
	way,
	inks: [a, b, c],
}: IDeal): TWantedPart => {
	const quiet = { colorNumber: c, endColorNumber: pick([a, b, c]), strength: between(0.35, 0.6) };
	const isTorn = chance(0.25);
	const [from, to] = way === 1 ? [between(0.6, 0.85), 1] : [0, between(0.15, 0.4)];

	if (isTorn) {
		return {
			kind: "slab" as const,
			x: (from + to) / 2,
			size: to - from,
			angle: way === 1 ? 180 : 0,
			bend: between(-50, 50),
			lines: pick([40, 80, 150]),
			uneven: between(0.3, 1),
			hollow: between(0.2, 0.8),
			...quiet,
		};
	}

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
