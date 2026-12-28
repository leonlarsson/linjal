import { newEffect } from "#/doc/animation/effects";
import { stopsOfProfile } from "#/doc/geometry/widthProfiles";
import { ellipseShape, makeEdge, makeGroup, makePoint, newShape } from "#/doc/makers";
import { type TGroup } from "#/doc/schema";
import { type TTrack } from "#/doc/schema/animation";
import { type TPaint } from "#/doc/schema/paint";
import { type TShape } from "#/doc/schema/shape";
import { hundredths, type TVec } from "#/lib/math";

import { along, ball, halfRing, type IOrbit, LOOP } from "../solarKit";
import { curves, glow, NO_STROKE, patch, stroke, track } from "../streetKit";
import { textOnLine } from "../textOnLine";

import { CREAM, INK } from "./colors";

export const SHADE = "#04030fe0";

export interface IMade {
	shapes: TShape[];
	groups?: TGroup[];
	tracks?: TTrack[];
}

/** Numbers from 0 to 1 that look scattered and are the same every time. */
export const scatter = (i: number, salt: number) => {
	const value = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;

	return value - Math.floor(value);
};

const bands = (
	center: TVec,
	radius: number,
	rows: { y: number; width: number; color: string }[],
	turn = -8,
) =>
	rows.map(({ y, width, color }, i) => {
		const spots: TVec[] = [];

		for (let step = 0; step <= 6; step++) {
			const x = -1.4 + (2.8 * step) / 6;
			const bow = 0.14 * (1 - (x / 1.4) ** 2) + Math.sin(step * 1.7 + i) * 0.03;
			spots.push([center[0] + x * radius, center[1] + (y + bow) * radius]);
		}

		return curves(`Band ${i + 1}`, [spots], {
			stroke: stroke(color, width * radius, {
				cap: "round",
				widthProfile: stopsOfProfile(i % 2 === 0 ? "pinch" : "lens"),
			}),
			transform: { x: 0, y: 0, rotation: turn, scaleX: 1, scaleY: 1 },
			origin: center,
			effects: [{ ...newEffect("float"), amount: radius * 0.16, angle: turn, phase: i * 0.27 }],
		});
	});

export const marks = (
	name: string,
	[cx, cy]: TVec,
	radius: number,
	spots: [x: number, y: number, size: number, color: string, rim?: string][],
	drift = 0,
) =>
	spots.map(([x, y, size, color, rim], i) =>
		ellipseShape(cx + x * radius, cy + y * radius, size * radius, size * radius * 0.78, {
			name: spots.length > 1 ? `${name} ${i + 1}` : name,
			stroke: rim ? stroke(rim, Math.max(radius * 0.035, 0.5)) : NO_STROKE,
			fill: { kind: "solid", color },
			effects:
				drift > 0
					? [{ ...newEffect("float"), amount: radius * drift, angle: 0, phase: i * 0.31 }]
					: [],
		}),
	);

const moonsOf = (
	name: string,
	parent: TGroup,
	center: TVec,
	reach: number,
	moons: { angle: number; radius: number; color: string }[],
	turnCount: number,
): IMade => {
	const group = makeGroup(name, { parentId: parent.id });
	// The path is part of the group, so the group's middle is the planet's.
	const path = ellipseShape(center[0], center[1], reach, reach, {
		name: `${name}: path`,
		groupId: group.id,
		stroke: stroke(`${CREAM}2b`, 0.8, { dashLength: 0.6, dashGap: 5, cap: "round" }),
	});
	const shapes = moons.map(({ angle, radius, color }, i) =>
		ellipseShape(
			center[0] + Math.cos(angle) * reach,
			center[1] + Math.sin(angle) * reach,
			radius,
			radius,
			{
				name: moons.length > 1 ? `${name} ${i + 1}` : name,
				groupId: group.id,
				stroke: NO_STROKE,
				fill: ball(CREAM, color),
			},
		),
	);

	return {
		groups: [group],
		shapes: [path, ...shapes],
		tracks: [
			{
				...track(path, "transform.rotation", [
					[0, 0, "linear"],
					[LOOP, -360 * turnCount, "linear"],
				]),
				shapeId: group.id,
			},
		],
	};
};

export const join = (...made: IMade[]): IMade => ({
	shapes: made.flatMap((each) => each.shapes),
	groups: made.flatMap((each) => each.groups ?? []),
	tracks: made.flatMap((each) => each.tracks ?? []),
});

/** A line of words under something, set along a line of its own so it goes where its group goes. */
export const caption = (
	groupId: string | null,
	[x, y]: TVec,
	words: string,
	size: number,
	color: string,
	look: Partial<TShape> = {},
): TShape[] => {
	const half = Math.max(words.length * size * 0.5, 20);
	const a = makePoint([x - half, y]);
	const b = makePoint([x + half, y]);
	const line = newShape({
		name: `${words}: line`,
		groupId,
		points: [a, b],
		edges: [makeEdge(a.id, b.id)],
		origin: [x, y],
		transform: { x: 0, y: size * 0.28, rotation: 0, scaleX: 1, scaleY: 1 },
		stroke: stroke(`${INK}26`, 1, { cap: "round", widthProfile: stopsOfProfile("taperBoth") }),
	});
	const text = textOnLine(line, {
		content: words,
		fontId: "grotesk",
		size,
		letterSpacing: 0.22,
		fill: { kind: "solid", color },
		look: { groupId, ...look },
	});
	text.name = words;

	return [line, text];
};

export interface IWorld {
	name: string;
	note: string;
	orbit: IOrbit;
	radius: number;
	/** Where on its orbit it starts, in radians, and how often it goes around in a loop. */
	start: number;
	turnCount: number;
	fill: TPaint;
	glowColor: string;
	nameDrop?: number;
	/** What's on the globe, drawn only inside it, around a middle. */
	surface?: (center: TVec, radius: number) => TShape[];
	behind?: (center: TVec, group: TGroup) => IMade;
	inFront?: (center: TVec, group: TGroup) => IMade;
}

const saturnRings = (center: TVec, isNear: boolean): TShape[] =>
	[
		{ name: "C ring", size: [41, 10.5] as TVec, width: 4, color: "#b98a4c", opacity: 0.55 },
		{ name: "B ring", size: [51, 13] as TVec, width: 9, color: CREAM, opacity: 1 },
		{ name: "A ring", size: [64, 16.5] as TVec, width: 6, color: "#ecc98a", opacity: 0.9 },
	].map(({ name, size, width, color, opacity }) =>
		halfRing(`${name}, ${isNear ? "near" : "far"} half`, center, size, -18, isNear, {
			stroke: {
				...stroke(color, isNear ? width : width * 0.85, { widthProfile: stopsOfProfile("lens") }),
				paint: along(
					[0, 0.5],
					[1, 0.5],
					`${color.slice(0, 7)}00`,
					color,
					CREAM,
					color,
					`${color.slice(0, 7)}00`,
				),
			},
			opacity: isNear ? opacity : opacity * 0.6,
		}),
	);

export const WORLDS: IWorld[] = [
	{
		name: "Mercury",
		note: "88 DAYS",
		orbit: { reach: 150 },
		radius: 7,
		start: 0.9,
		turnCount: 13,
		fill: ball("#efe8dc", "#9a8f86", "#4e4640"),
		glowColor: "#c9bfb4",
		surface: (center, radius) =>
			marks("Crater", center, radius, [
				[-0.3, -0.25, 0.26, "#6f665e", "#d8cfc3"],
				[0.35, 0.2, 0.2, "#6f665e", "#d8cfc3"],
				[-0.1, 0.45, 0.15, "#7a7068"],
			]),
	},
	{
		name: "Venus",
		note: "225 DAYS",
		orbit: { reach: 200 },
		radius: 13,
		start: 3.4,
		turnCount: 10,
		fill: ball("#fff4d2", "#f0b96a", "#a55f24"),
		glowColor: "#f0b96a",
		surface: (center, radius) =>
			bands(
				center,
				radius,
				[
					{ y: -0.55, width: 0.24, color: "#fff6dd66" },
					{ y: -0.12, width: 0.34, color: "#c8752e55" },
					{ y: 0.3, width: 0.26, color: "#fff6dd55" },
					{ y: 0.66, width: 0.24, color: "#a55f2466" },
				],
				22,
			),
	},
	{
		name: "Earth",
		note: "365 DAYS",
		orbit: { reach: 262 },
		radius: 15,
		start: 5.6,
		turnCount: 8,
		fill: ball("#b8f1ff", "#2f8cff", "#0f2a78"),
		glowColor: "#4aa8ff",
		nameDrop: 12,
		surface: ([x, y], r) => [
			// Land, as patches that drift across as the globe turns.
			...[
				[
					[-0.95, -0.5],
					[-0.35, -0.8],
					[0.1, -0.3],
					[-0.2, 0.2],
					[-0.75, 0],
				],
				[
					[0.15, 0.2],
					[0.7, 0.05],
					[0.85, 0.55],
					[0.35, 0.8],
				],
				[
					[0.45, -0.75],
					[0.9, -0.6],
					[0.75, -0.2],
					[0.4, -0.35],
				],
			].map((outline, i) =>
				patch(
					`Land ${i + 1}`,
					outline.map(([px, py]): TVec => [x + px * r, y + py * r]),
					along([0, 0], [1, 1], "#7be08f", "#2f9c5c"),
					{
						cornerRadius: r * 0.15,
						effects: [{ ...newEffect("float"), amount: r * 0.3, angle: 0, cycleCount: 4 }],
					},
				),
			),
			...marks("Ice cap", [x, y], r, [
				[0, -0.98, 0.5, "#f4fbff"],
				[0, 1.0, 0.42, "#f4fbff"],
			]),
			...bands(
				[x, y],
				r,
				[
					{ y: -0.3, width: 0.2, color: "#ffffff88" },
					{ y: 0.35, width: 0.16, color: "#ffffff66" },
				],
				14,
			),
		],
		behind: ([x, y]) => ({
			shapes: [
				ellipseShape(x, y, 17.5, 17.5, {
					name: "Air",
					stroke: stroke("#7fd4ff88", 2),
					glow: glow("#4aa8ff", 7, 1.1),
				}),
			],
		}),
		inFront: (center, group) =>
			moonsOf("Moon", group, center, 29, [{ angle: 0.6, radius: 4, color: "#9aa0b6" }], 16),
	},
	{
		name: "Mars",
		note: "687 DAYS",
		orbit: { reach: 325 },
		radius: 10,
		start: 1.9,
		turnCount: 6,
		fill: ball("#ffc9a8", "#e2583a", "#6e1f12"),
		glowColor: "#e2583a",
		nameDrop: 8,
		surface: (center, radius) => [
			...marks(
				"Dark plain",
				center,
				radius,
				[
					[-0.25, 0.1, 0.42, "#8a2a1877"],
					[0.4, -0.2, 0.3, "#8a2a1866"],
					[0.1, 0.55, 0.26, "#7a241466"],
				],
				0.3,
			),
			...marks("Ice cap", center, radius, [[0, -0.98, 0.42, "#fff1e8"]]),
		],
		inFront: (center, group) =>
			moonsOf(
				"Mars's moons",
				group,
				center,
				17,
				[
					{ angle: 1.1, radius: 1.6, color: "#b39a88" },
					{ angle: 4.0, radius: 1.3, color: "#a08c7c" },
				],
				22,
			),
	},
	{
		name: "Jupiter",
		note: "12 YEARS",
		orbit: { reach: 505 },
		radius: 38,
		start: 4.1,
		turnCount: 4,
		fill: ball("#fff2dc", "#e3b27e", "#7e5032"),
		glowColor: "#e3b27e",
		nameDrop: 22,
		surface: ([x, y], r) => [
			...bands([x, y], r, [
				{ y: -0.78, width: 0.14, color: "#8a5a3a88" },
				{ y: -0.56, width: 0.18, color: "#fff3e077" },
				{ y: -0.34, width: 0.2, color: "#a8643c99" },
				{ y: -0.1, width: 0.2, color: "#fff3e088" },
				{ y: 0.14, width: 0.22, color: "#9c5a34aa" },
				{ y: 0.4, width: 0.2, color: "#fff3e077" },
				{ y: 0.62, width: 0.16, color: "#a8643c88" },
				{ y: 0.82, width: 0.14, color: "#8a5a3a88" },
			]),
			...marks(
				"White oval",
				[x, y],
				r,
				[
					[-0.45, 0.5, 0.07, "#fff8ecdd"],
					[-0.2, 0.52, 0.06, "#fff8ecdd"],
					[0.5, -0.46, 0.06, "#fff8eccc"],
				],
				0.2,
			),
			ellipseShape(x + r * 0.3, y + r * 0.27, r * 0.23, r * 0.13, {
				name: "Great storm",
				stroke: stroke("#ffd9c088", 1),
				fill: ball("#ffa487", "#c8432e", "#8f2415"),
				transform: { x: 0, y: 0, rotation: -8, scaleX: 1, scaleY: 1 },
				effects: [
					{ ...newEffect("breathe"), amount: 0.1, cycleCount: 6 },
					{ ...newEffect("float"), amount: r * 0.12, angle: -8, cycleCount: 2 },
				],
			}),
		],
		// Its four large moons, the inner three keeping step: four turns, two turns, one.
		inFront: (center, group) =>
			join(
				moonsOf("Io", group, center, 50, [{ angle: 0.4, radius: 2.8, color: "#f0d878" }], 24),
				moonsOf("Europa", group, center, 60, [{ angle: 2.6, radius: 2.4, color: "#d6dcec" }], 12),
				moonsOf("Ganymede", group, center, 72, [{ angle: 4.4, radius: 3.6, color: "#b8a48c" }], 6),
				moonsOf("Callisto", group, center, 86, [{ angle: 1.7, radius: 3.2, color: "#8c8478" }], 3),
			),
	},
	{
		name: "Saturn",
		note: "29 YEARS",
		orbit: { reach: 680 },
		radius: 29,
		start: 0.97,
		turnCount: 3,
		fill: ball("#fff6d8", "#ecc98a", "#8f6a38"),
		glowColor: "#ecc98a",
		nameDrop: 26,
		surface: (center, radius) => [
			...bands(
				center,
				radius,
				[
					{ y: -0.62, width: 0.2, color: "#b98a4c77" },
					{ y: -0.3, width: 0.18, color: "#fff8e466" },
					{ y: 0.04, width: 0.2, color: "#c79a5a77" },
					{ y: 0.36, width: 0.18, color: "#fff8e455" },
					{ y: 0.66, width: 0.2, color: "#b98a4c77" },
				],
				-18,
			),
			halfRing("Ring shadow", [center[0], center[1] - 5], [34, 7], -18, false, {
				stroke: stroke("#3a240ea0", 4, { widthProfile: stopsOfProfile("lens") }),
			}),
		],
		behind: (center) => ({ shapes: saturnRings(center, false) }),
		inFront: (center, group) =>
			join(
				{ shapes: saturnRings(center, true) },
				moonsOf(
					"Saturn's moons",
					group,
					center,
					84,
					[
						{ angle: 0.9, radius: 3.8, color: "#e0a85a" },
						{ angle: 3.8, radius: 2, color: "#cfd4e0" },
					],
					7,
				),
			),
	},
	{
		name: "Uranus",
		note: "84 YEARS",
		orbit: { reach: 810 },
		radius: 21,
		start: 2.02,
		turnCount: 2,
		fill: ball("#effffe", "#8fe3e8", "#2a8793"),
		glowColor: "#8fe3e8",
		nameDrop: 14,
		surface: (center, radius) =>
			bands(center, radius, [{ y: 0.1, width: 0.3, color: "#ffffff33" }], 76),
		behind: (center) => ({
			shapes: [
				halfRing("Outer ring, far half", center, [35, 8], 76, false, {
					stroke: stroke("#d8ffff88", 1.4, { widthProfile: stopsOfProfile("lens") }),
				}),
				halfRing("Inner ring, far half", center, [29, 6], 76, false, {
					stroke: stroke("#d8ffff66", 1, { widthProfile: stopsOfProfile("lens") }),
				}),
			],
		}),
		inFront: (center, group) =>
			join(
				{
					shapes: [
						halfRing("Inner ring, near half", center, [29, 6], 76, true, {
							stroke: stroke("#eaffffaa", 1.2, { widthProfile: stopsOfProfile("lens") }),
						}),
						halfRing("Outer ring, near half", center, [35, 8], 76, true, {
							stroke: stroke("#eaffff", 2, { widthProfile: stopsOfProfile("lens") }),
						}),
					],
				},
				moonsOf(
					"Uranus's moons",
					group,
					center,
					46,
					[
						{ angle: 2.2, radius: 2.2, color: "#b8c4cc" },
						{ angle: 5.1, radius: 1.8, color: "#a4b0b8" },
					],
					9,
				),
			),
	},
	{
		name: "Neptune",
		note: "165 YEARS",
		orbit: { reach: 905 },
		radius: 20,
		start: 5.85,
		turnCount: 1,
		fill: ball("#c4d6ff", "#3c5cff", "#121a70"),
		glowColor: "#4f6cff",
		nameDrop: 12,
		surface: (center, radius) => [
			...bands(center, radius, [
				{ y: -0.4, width: 0.2, color: "#dfe8ff55" },
				{ y: 0.05, width: 0.16, color: "#8fa8ff44" },
				{ y: 0.5, width: 0.24, color: "#10186a77" },
			]),
			...marks("Dark spot", center, radius, [[-0.25, 0.22, 0.24, "#0d1560aa", "#8fa8ff66"]], 0.25),
			...marks("Bright cloud", center, radius, [[-0.05, 0.4, 0.1, "#ffffffcc"]], 0.25),
		],
		inFront: (center, group) => {
			const made = moonsOf(
				"Triton",
				group,
				center,
				34,
				[{ angle: 3.3, radius: 2.8, color: "#d8c8c0" }],
				5,
			);

			for (const key of made.tracks?.[0].keys ?? []) {
				key.value = hundredths(-(key.value as number));
			}

			return made;
		},
	},
];

export const COMET: IOrbit = { reach: 520, stretch: 0.8, turn: 3.6 };

export const DWARFS: IWorld[] = [
	{
		name: "Ceres",
		note: "DWARF PLANET",
		orbit: { reach: 402 },
		radius: 4,
		start: 3.0,
		turnCount: 5,
		fill: ball("#e6ded2", "#9c9186", "#544c44"),
		glowColor: "#c9bfb4",
	},
	{
		name: "Pluto",
		note: "248 YEARS",
		orbit: { reach: 800, stretch: 0.24, turn: 1.22 },
		radius: 6,
		start: 2.2,
		turnCount: 1,
		fill: ball("#f2dcc4", "#c49a78", "#6a4a38"),
		glowColor: "#c49a78",
		surface: (center, radius) =>
			marks("Bright plain", center, radius, [[0.15, 0.2, 0.5, "#fff1dfcc"]]),
		inFront: (center, group) =>
			moonsOf("Charon", group, center, 14, [{ angle: 0.3, radius: 2.6, color: "#a89a90" }], 6),
	},
];
