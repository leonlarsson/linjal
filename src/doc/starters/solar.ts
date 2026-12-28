import { applyMatrix, boundsOf, hundredths, TAU, type TVec } from "#/lib/math";

import { newEffect } from "../animation/effects";
import { matrixOfShape } from "../display/posed";
import { newId } from "../ids";
import {
	ellipseShape,
	makeEdge,
	makeGroup,
	makePoint,
	newDoc,
	newShape,
	polygonShape,
} from "../makers";
import type { TDoc, TGroup } from "../schema";
import type { TTrack } from "../schema/animation";
import type { TPaint } from "../schema/paint";
import { FollowSchema, type TFollow, TrailSchema, type TShape, type TTrail } from "../schema/shape";

import {
	along,
	ball,
	CX,
	CY,
	cutOut,
	FROM_NEAREST,
	fading,
	HEIGHT,
	halfRing,
	type IOrbit,
	LOOP,
	onOrbit,
	orbitPath,
	paceOnOrbit,
	profile,
	TILT,
	turnedFromSun,
	WIDTH,
} from "./solarKit";
import { curves, glow, NO_STROKE, parts, patch, stroke, track } from "./streetKit";
import { textOnLine } from "./textOnLine";

const NIGHT = "#04050d";
const CREAM = "#fff3d6";
const GOLD = "#ffc857";
const ORANGE = "#ff8a3d";
const CORAL = "#ff6b5e";
const CYAN = "#5ee6ff";
const VIOLET = "#9d7bff";
const INK = "#dfe6ff";
const SHADE = "#04030fe0";

/** What a builder hands back: shapes in drawing order, with the groups and tracks they need. */
interface IMade {
	shapes: TShape[];
	groups?: TGroup[];
	tracks?: TTrack[];
}

/** Numbers from 0 to 1 that look scattered and are the same every time. */
const scatter = (i: number, salt: number) => {
	const value = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;

	return value - Math.floor(value);
};

// ---------------------------------------------------------------- parts of a planet

/** Bands of cloud across a globe: strokes that swell and thin, drifting sideways. */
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
			// Bowed like a line of latitude, with a little weather in it.
			const bow = 0.14 * (1 - (x / 1.4) ** 2) + Math.sin(step * 1.7 + i) * 0.03;
			spots.push([center[0] + x * radius, center[1] + (y + bow) * radius]);
		}

		return curves(`Band ${i + 1}`, [spots], {
			stroke: stroke(color, width * radius, {
				cap: "round",
				widthProfile: profile(i % 2 === 0 ? "pinch" : "lens"),
			}),
			transform: { x: 0, y: 0, rotation: turn, scaleX: 1, scaleY: 1 },
			origin: center,
			effects: [{ ...newEffect("float"), amount: radius * 0.16, angle: turn, phase: i * 0.27 }],
		});
	});

/** Round marks on a globe: craters, storms, spots. Each is where on the globe (in radii), how large, its colour. */
const marks = (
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

/** A moon system: a dotted path and the moons on it, turned around the planet by keyframes. */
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

const join = (...made: IMade[]): IMade => ({
	shapes: made.flatMap((each) => each.shapes),
	groups: made.flatMap((each) => each.groups ?? []),
	tracks: made.flatMap((each) => each.tracks ?? []),
});

/** A line of words under something, set along a line of its own so it goes where its group goes. */
const caption = (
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
		stroke: stroke(`${INK}26`, 1, { cap: "round", widthProfile: profile("taperBoth") }),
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

interface IWorld {
	name: string;
	/** What's said under its name: how long its year is. */
	note: string;
	orbit: IOrbit;
	radius: number;
	/** Where on its orbit it starts, in radians, and how often it goes around in a loop. */
	start: number;
	turnCount: number;
	fill: TPaint;
	glowColor: string;
	/** How far under it its name is, past its own edge. */
	nameDrop?: number;
	/** What's on the globe, drawn only inside it, around a middle. */
	surface?: (center: TVec, radius: number) => TShape[];
	/** What's behind and in front of the globe: rings, moons, air. */
	behind?: (center: TVec, group: TGroup) => IMade;
	inFront?: (center: TVec, group: TGroup) => IMade;
}

/** Saturn's rings: three bands with a gap between the outer two, each as a far half and a near half. */
const saturnRings = (center: TVec, isNear: boolean): TShape[] =>
	[
		{ name: "C ring", size: [41, 10.5] as TVec, width: 4, color: "#b98a4c", opacity: 0.55 },
		{ name: "B ring", size: [51, 13] as TVec, width: 9, color: CREAM, opacity: 1 },
		{ name: "A ring", size: [64, 16.5] as TVec, width: 6, color: "#ecc98a", opacity: 0.9 },
	].map(({ name, size, width, color, opacity }) =>
		halfRing(`${name}, ${isNear ? "near" : "far"} half`, center, size, -18, isNear, {
			stroke: {
				...stroke(color, isNear ? width : width * 0.85, { widthProfile: profile("lens") }),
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

const WORLDS: IWorld[] = [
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
				// Its air: a thin bright rim just outside the globe.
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
			// The storm.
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
			// The rings' shadow across the globe.
			halfRing("Ring shadow", [center[0], center[1] - 5], [34, 7], -18, false, {
				stroke: stroke("#3a240ea0", 4, { widthProfile: profile("lens") }),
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
		// It lies on its side: its rings stand nearly upright.
		behind: (center) => ({
			shapes: [
				halfRing("Outer ring, far half", center, [35, 8], 76, false, {
					stroke: stroke("#d8ffff88", 1.4, { widthProfile: profile("lens") }),
				}),
				halfRing("Inner ring, far half", center, [29, 6], 76, false, {
					stroke: stroke("#d8ffff66", 1, { widthProfile: profile("lens") }),
				}),
			],
		}),
		inFront: (center, group) =>
			join(
				{
					shapes: [
						halfRing("Inner ring, near half", center, [29, 6], 76, true, {
							stroke: stroke("#eaffffaa", 1.2, { widthProfile: profile("lens") }),
						}),
						halfRing("Outer ring, near half", center, [35, 8], 76, true, {
							stroke: stroke("#eaffff", 2, { widthProfile: profile("lens") }),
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
		// Its large moon goes around the wrong way.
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

/** The comet's orbit: long and thin, in close to the sun and far back out. And where on it it starts. */
const COMET: IOrbit = { reach: 520, stretch: 0.8, turn: 3.6 };
const COMET_START = 1.9;

/** The ones too small to count: a rock in the belt, and one far out on a long, leaning orbit. */
const DWARFS: IWorld[] = [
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

/** The angles an orbit's path has its points at: quarters, from nearest the sun when it's stretched. */
const pathAngles = (orbit: IOrbit) => (orbit.stretch ? FROM_NEAREST : undefined);

/**
 * How a group rides its orbit's path, `turnCount` times a loop, with `center` on the line. It
 * takes the same time between each pair of the path's four points: one speed around a round
 * orbit. On a stretched one each lap is eased too, so it hurries past the sun (`paceOnOrbit`).
 * Which path it is, is filled in once all are made (`rideOrbits`).
 */
const alongOrbit = (
	orbit: IOrbit,
	start: number,
	turnCount: number,
	center: TVec,
	members: TShape[],
): TFollow => {
	// A group is carried by the middle of everything in it, which isn't the globe's.
	const box = boundsOf(
		members.flatMap((shape) => {
			const matrix = matrixOfShape(shape);

			return shape.points.map((point) => applyMatrix(matrix, [point.x, point.y]));
		}),
	);
	const turns = start / TAU;

	return FollowSchema.parse({
		lineId: "",
		lapCount: turnCount,
		// A stretched orbit's path runs the way its rider goes; a round one's starts at the right
		// and runs the other way.
		...(orbit.stretch
			? { pace: "byPoints", ease: "custom", ...paceOnOrbit(orbit, start), isReversed: false }
			: { pace: "byPoints", startShare: turns - Math.floor(turns), isReversed: true }),
		offset: [
			hundredths((box.minX + box.maxX) / 2 - center[0]),
			hundredths((box.minY + box.maxY) / 2 - center[1]),
		],
	});
};

/** Gives each group that rides an orbit the path of that name: "Earth" rides "Earth's orbit". */
const rideOrbits = (made: IMade) => {
	for (const group of made.groups ?? []) {
		if (group.follow) {
			const path = made.shapes.find((shape) => shape.name === `${group.name}'s orbit`);
			group.follow = path ? { ...group.follow, lineId: path.id } : null;
		}
	}

	// And each shape that rides by itself: "Comet's dust" rides "Comet's orbit".
	for (const shape of made.shapes) {
		if (shape.follow && shape.follow.lineId === "") {
			const owner = shape.name.split("'s ")[0];
			const path = made.shapes.find((other) => other.name === `${owner}'s orbit`);
			shape.follow = path ? { ...shape.follow, lineId: path.id } : null;
		}
	}

	return made;
};

/** A world as a group that rides its orbit's path, with everything that goes with it. */
const worldOf = (world: IWorld): IMade => {
	const center = onOrbit(world.orbit, world.start);
	const group = makeGroup(world.name);
	const groups: TGroup[] = [group];
	const tracks: TTrack[] = [];
	const shapes: TShape[] = [];
	const take = (made: IMade | undefined) => {
		for (const shape of made?.shapes ?? []) {
			shape.groupId ??= group.id;
			shapes.push(shape);
		}

		groups.push(...(made?.groups ?? []));
		tracks.push(...(made?.tracks ?? []));
	};
	take(world.behind?.(center, group));

	// The globe is a clipping mask: its disc is the mask, and what's on it shows only inside.
	const globe = makeGroup(`${world.name}'s globe`, { parentId: group.id, isClipped: true });
	groups.push(globe);
	const disc = ellipseShape(center[0], center[1], world.radius, world.radius, {
		name: world.name,
		groupId: globe.id,
		stroke: NO_STROKE,
		fill: world.fill,
		glow: glow(world.glowColor, world.radius * 0.5 + 5, 0.9),
	});
	// The night side: the disc with a second disc cut out of it, kept turned from the sun.
	const reach = world.radius + 1.5;
	const night = cutOut(
		ellipseShape(center[0], center[1], reach, reach, {
			name: "Night side",
			groupId: globe.id,
			stroke: NO_STROKE,
			fill: along([0.3, 0.5], [1, 0.5], "#04030f00", SHADE),
		}),
		ellipseShape(center[0] - reach * 0.66, center[1], reach, reach),
	);
	night.origin = center;
	tracks.push(turnedFromSun(night, world.orbit, world.start, world.turnCount).track);
	const surface = world.surface?.(center, world.radius) ?? [];

	for (const shape of surface) {
		shape.groupId = globe.id;
	}

	shapes.push(disc, ...surface, night);
	take(world.inFront?.(center, group));

	// Its name and its year under it, set along lines of their own in the group.
	const top = center[1] + world.radius + (world.nameDrop ?? 6) + 16;
	const isSmall = world.radius < 7;
	shapes.push(
		...caption(group.id, [center[0], top], world.name.toUpperCase(), isSmall ? 12 : 15, `${INK}e6`),
		...caption(group.id, [center[0], top + (isSmall ? 13 : 15)], world.note, 9, `${INK}88`),
	);
	group.follow = alongOrbit(world.orbit, world.start, world.turnCount, center, shapes);

	return { shapes, groups, tracks };
};

// ---------------------------------------------------------------- the sky

const sky = (): IMade => {
	const groups: TGroup[] = [];
	const shapes: TShape[] = [];

	// Clouds of gas in the corners, mixed in as light.
	const nebula = makeGroup("Nebula");
	groups.push(nebula);
	const clouds: [x: number, y: number, rx: number, ry: number, turn: number, color: string][] = [
		[220, 900, 520, 260, -18, "#ff4fa8"],
		[420, 1010, 360, 150, 8, "#9d4bff"],
		[1700, 150, 540, 240, -22, "#2fd6c8"],
		[1500, 60, 380, 150, 10, "#3c6cff"],
		[150, 140, 330, 190, 30, "#5a3fd0"],
		[1780, 940, 300, 170, -30, "#ff8a3d"],
	];
	clouds.forEach(([x, y, rx, ry, turn, color], i) => {
		shapes.push(
			// A round cloud, flattened: its light fades to nothing all the way around.
			ellipseShape(x, y, rx, rx, {
				name: `Cloud ${i + 1}`,
				groupId: nebula.id,
				stroke: NO_STROKE,
				fill: fading(`${color}34`, `${color}14`, `${color}00`),
				transform: { x: 0, y: 0, rotation: turn, scaleX: 1, scaleY: hundredths(ry / rx) },
			}),
		);
	});
	// A halftone veil over the brightest cloud.
	shapes.push(
		ellipseShape(260, 930, 420, 190, {
			name: "Veil",
			groupId: nebula.id,
			stroke: NO_STROKE,
			fill: {
				kind: "dots",
				color: "#ff7ac42e",
				backgroundColor: null,
				dotSpacing: 11,
				dotSizeShare: 0.6,
				dotSizeShareAtEnd: 0,
				fadeAngle: -40,
				gridAngle: 30,
				span: "shape",
			},
			transform: { x: 0, y: 0, rotation: -18, scaleX: 1, scaleY: 1 },
		}),
	);

	// The galaxy's own band across the sky, and the stars thick along it.
	const band = makeGroup("Galaxy");
	groups.push(band);
	const lean = (-24 * TAU) / 360;
	shapes.push(
		ellipseShape(WIDTH / 2, HEIGHT / 2, 1250, 1250, {
			name: "Band of light",
			groupId: band.id,
			stroke: NO_STROKE,
			fill: fading("#b7a8ff24", "#6a58c812", "#04050d00"),
			transform: { x: 0, y: 0, rotation: -24, scaleX: 1, scaleY: 0.14 },
		}),
	);
	const dust: TVec[] = [];

	for (let i = 0; i < 260; i++) {
		// Thick near the band's middle line, thinning to its edges.
		const far = (scatter(i, 1) - 0.5) * 2300;
		const off = (scatter(i, 2) + scatter(i, 3) + scatter(i, 4) - 1.5) * 150;
		const x = WIDTH / 2 + far * Math.cos(lean) - off * Math.sin(lean);
		const y = HEIGHT / 2 + far * Math.sin(lean) + off * Math.cos(lean);

		if (x > 4 && x < WIDTH - 4 && y > 4 && y < HEIGHT - 4) {
			dust.push([x, y]);
		}
	}

	shapes.push(
		newShape({
			name: "Star dust",
			groupId: band.id,
			points: dust.map((at) => makePoint(at)),
			stroke: NO_STROKE,
			dots: {
				enabled: true,
				placement: "everyPoint",
				shape: "circle",
				size: 1.3,
				color: "#cfd4ff99",
			},
		}),
	);

	// The stars: a few shapes of many points, each twinkling in its own time.
	const stars = makeGroup("Stars");
	groups.push(stars);
	// Most keep still: a shape that fades is drawn apart from the rest, at the size of all it
	// covers, so the ones that twinkle are small clusters, each in its own time.
	const still: [count: number, size: number, color: string][] = [
		[170, 1.5, "#ffffffa8"],
		[110, 2.1, `${CREAM}c8`],
		[50, 2.8, "#ffffffe0"],
		[30, 2.6, `${CYAN}d0`],
		[26, 2.6, `${GOLD}d0`],
	];
	still.forEach(([count, size, color], kind) => {
		shapes.push(
			newShape({
				name: `Stars ${kind + 1}`,
				groupId: stars.id,
				points: Array.from({ length: count }, (_, i) =>
					makePoint([
						8 + scatter(i, 10 + kind * 3) * (WIDTH - 16),
						8 + scatter(i, 11 + kind * 3) * (HEIGHT - 16),
					]),
				),
				stroke: NO_STROKE,
				dots: { enabled: true, placement: "everyPoint", shape: "circle", size, color },
			}),
		);
	});

	for (let cluster = 0; cluster < 16; cluster++) {
		const x = 90 + scatter(cluster, 40) * (WIDTH - 180);
		const y = 70 + scatter(cluster, 41) * (HEIGHT - 140);
		shapes.push(
			newShape({
				name: `Twinkling stars ${cluster + 1}`,
				groupId: stars.id,
				points: Array.from({ length: 7 }, (_, i) =>
					makePoint([
						x + (scatter(i, 50 + cluster) - 0.5) * 170,
						y + (scatter(i, 90 + cluster) - 0.5) * 120,
					]),
				),
				stroke: NO_STROKE,
				dots: {
					enabled: true,
					placement: "everyPoint",
					shape: "circle",
					size: 2.4 + (cluster % 3) * 0.7,
					color: cluster % 4 === 0 ? CYAN : cluster % 5 === 0 ? GOLD : "#ffffff",
				},
				effects: [
					{
						...newEffect("fade"),
						amount: 0.85,
						cycleCount: 5 + (cluster % 7),
						phase: hundredths(scatter(cluster, 42)),
					},
				],
			}),
		);
	}

	// A few bright ones with points of light.
	const bright: [x: number, y: number, size: number, color: string][] = [
		[168, 232, 11, CREAM],
		[1722, 318, 9, CYAN],
		[1508, 962, 10, CREAM],
		[402, 742, 8, GOLD],
		[1196, 74, 9, "#ffffff"],
		[86, 596, 7, CYAN],
		[1856, 640, 8, GOLD],
	];
	bright.forEach(([x, y, size, color], i) => {
		shapes.push(
			polygonShape(
				x,
				y,
				size,
				size,
				{ cornerCount: 4, innerRadiusShare: 0.16, hasSpokes: false },
				{
					name: `Bright star ${i + 1}`,
					groupId: stars.id,
					stroke: NO_STROKE,
					fill: { kind: "solid", color },
					glow: glow(color, 8, 1.3),
					effects: [
						{ ...newEffect("pulse"), amount: 0.35, cycleCount: 4 + (i % 4), phase: i * 0.23 },
						{ ...newEffect("spin"), amount: i % 2 === 0 ? 1 : -1 },
					],
				},
			),
		);
	});

	// Star pictures, drawn on and wiped away in turn.
	const pictures = makeGroup("Constellations");
	groups.push(pictures);
	const figures: TVec[][] = [
		[
			[96, 96],
			[168, 78],
			[236, 104],
			[300, 92],
			[330, 150],
			[412, 164],
			[404, 96],
			[300, 92],
		],
		[
			[1560, 900],
			[1616, 968],
			[1680, 912],
			[1748, 980],
			[1814, 926],
		],
		[
			[1606, 96],
			[1668, 148],
			[1742, 122],
			[1668, 148],
			[1690, 226],
			[1790, 250],
		],
	];
	figures.forEach((figure, i) => {
		shapes.push(
			parts(`Constellation ${i + 1}`, [figure], false, {
				groupId: pictures.id,
				stroke: stroke(`${INK}55`, 1, { cap: "round", join: "round" }),
				dots: {
					enabled: true,
					placement: "everyPoint",
					shape: "circle",
					size: 4,
					color: `${INK}cc`,
				},
				effects: [{ ...newEffect("draw"), amount: 0.5, cycleCount: 2, phase: i * 0.33 }],
			}),
		);
	});

	return { shapes, groups };
};

// ---------------------------------------------------------------- the plane the planets share

const plane = (): IMade => {
	const groups: TGroup[] = [];
	const shapes: TShape[] = [];
	const tracks: TTrack[] = [];

	shapes.push(
		ellipseShape(CX, CY, 640, 640, {
			name: "Sunlight",
			stroke: NO_STROKE,
			fill: fading("#ffb24a5c", "#c0582a26", "#7a3fd018", "#04050d00"),
			transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 0.66 },
		}),
	);

	// Beams of light sweeping the plane: one group turns them, the group around it lays them flat.
	const flat = makeGroup("Light on the plane", {
		transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: TILT },
	});
	const sweep = makeGroup("Beams", {
		parentId: flat.id,
		effects: [{ ...newEffect("spin"), amount: -1 }],
	});
	groups.push(flat, sweep);

	// A group turns around the middle of what's in it, so every beam has one as long straight
	// across from it: that keeps the middle on the sun.
	for (let i = 0; i < 10; i++) {
		const angle = (i / 10) * TAU;
		const reach = i % 5 === 0 ? 820 : i % 5 === 2 ? 720 : 620;
		const a = makePoint([CX + Math.cos(angle) * 70, CY + Math.sin(angle) * 70]);
		const b = makePoint([CX + Math.cos(angle) * reach, CY + Math.sin(angle) * reach]);
		shapes.push(
			newShape({
				name: `Beam ${i + 1}`,
				groupId: sweep.id,
				points: [a, b],
				edges: [makeEdge(a.id, b.id)],
				origin: [a.x, a.y],
				stroke: {
					...stroke(GOLD, i % 5 === 0 ? 150 : 90, {
						cap: "butt",
						widthProfile: profile("taperStart"),
					}),
					paint: {
						kind: "radial",
						stops: [
							{ offset: 0, color: "#ffc85700" },
							{ offset: 0.12, color: "#ffc8571c" },
							{ offset: 1, color: "#ffc85700" },
						],
						gradientCenter: [0.5 - Math.cos(angle) * 0.5, 0.5 - Math.sin(angle) * 0.5],
						gradientRadius: 1,
						span: "shape",
					},
				},
			}),
		);
	}

	// The paths the planets keep to: fainter at the back, brighter in front.
	const paths = makeGroup("Orbits");
	groups.push(paths);

	for (const { name, orbit } of WORLDS) {
		shapes.push(
			orbitPath(`${name}'s orbit`, orbit, {
				groupId: paths.id,
				stroke: {
					...stroke("#8ea2ff", 1.2),
					paint: along([0.5, 0], [0.5, 1], "#8ea2ff1c", "#8ea2ff70"),
				},
			}),
		);
	}

	shapes.push(
		// Ceres keeps to the belt, which is drawn as rocks: its own path is there but not shown.
		orbitPath("Ceres's orbit", DWARFS[0].orbit, {
			groupId: paths.id,
			isHidden: true,
			stroke: stroke("#c9bfb466", 1),
		}),
		orbitPath(
			"Pluto's orbit",
			DWARFS[1].orbit,
			{
				groupId: paths.id,
				stroke: stroke("#c49a7866", 1.2, { dashLength: 7, dashGap: 7 }),
			},
			pathAngles(DWARFS[1].orbit),
		),
		orbitPath(
			"Comet's orbit",
			COMET,
			{
				groupId: paths.id,
				stroke: stroke(`${CYAN}40`, 1, { dashLength: 2, dashGap: 7, cap: "round" }),
			},
			pathAngles(COMET),
		),
	);

	// Rocks between Mars and Jupiter, and ice past Neptune: dashes short enough to be dots,
	// moved along their lines.
	const belt = makeGroup("Asteroid belt");
	const far = makeGroup("Kuiper belt");
	groups.push(belt, far);
	const rocks: [
		reach: number,
		width: number,
		gap: number,
		color: string,
		dashes: number,
		group: TGroup,
	][] = [
		[376, 1.8, 11, "#c9b79a99", -16, belt],
		[384, 2.8, 23, "#e8dcc4aa", -9, belt],
		[391, 1.5, 8, "#9aa0b488", -21, belt],
		[398, 2.3, 17, "#c9b79a99", -12, belt],
		[406, 3.2, 37, "#f0e6d0bb", -6, belt],
		[413, 1.6, 9, "#9aa0b488", -18, belt],
		[421, 2.4, 29, "#c9b79a88", -8, belt],
		[428, 1.4, 13, "#8a90a466", -14, belt],
		[936, 1.6, 12, "#a9c8ff55", -7, far],
		[948, 2.4, 31, "#cfe2ff66", -4, far],
		[960, 1.4, 9, "#8fb0e044", -9, far],
		[972, 2, 43, "#cfe2ff55", -3, far],
	];
	const inBelt = new Map<TGroup, TShape[]>([
		[belt, []],
		[far, []],
	]);
	rocks.forEach(([reach, width, gap, color, dashes, group], i) => {
		inBelt.get(group)?.push(
			orbitPath(
				`${group === belt ? "Rocks" : "Ice"} ${i + 1}`,
				{ reach },
				{
					groupId: group.id,
					stroke: stroke(color, width, { cap: "round", dashLength: 0.4, dashGap: gap }),
					effects: [{ ...newEffect("flow"), amount: dashes }],
				},
			),
		);
	});
	// Their names, set along their own curve.
	const arcs: [words: string, reach: number, group: TGroup][] = [
		["ASTEROID BELT", 450, belt],
		["KUIPER BELT", 992, far],
	];

	for (const [words, reach, group] of arcs) {
		const spots: TVec[] = [];

		for (let step = 0; step <= 12; step++) {
			spots.push(onOrbit({ reach }, ((246 + (48 * step) / 12) * TAU) / 360));
		}

		const arc = curves(`${words}: line`, [spots], {
			groupId: group.id,
			stroke: stroke(`${INK}1f`, 1, { cap: "round", widthProfile: profile("taperBoth") }),
		});
		const text = textOnLine(arc, {
			content: words,
			fontId: "grotesk",
			size: 11,
			letterSpacing: 0.9,
			fill: { kind: "solid", color: `${INK}77` },
			look: { groupId: group.id },
		});
		text.name = words;
		inBelt.get(group)?.push(arc, text);
	}

	shapes.push(...(inBelt.get(belt) ?? []), ...(inBelt.get(far) ?? []));

	return { shapes, groups, tracks };
};

// ---------------------------------------------------------------- the sun

const sun = (): IMade => {
	const groups: TGroup[] = [];
	const shapes: TShape[] = [];
	const tracks: TTrack[] = [];

	// Its rays are one group that mixes in as light, turns as one and swells by keyframes.
	const corona = makeGroup("Corona", { blend: "screen", effects: [newEffect("spin")] });
	groups.push(corona);
	const rays = Array.from({ length: 18 }, (_, i) => {
		const angle = (i / 18) * TAU;
		const from: TVec = [CX + Math.cos(angle) * 28, CY + Math.sin(angle) * 28];
		const length = i % 2 === 0 ? 56 : 45;
		const to: TVec = [CX + Math.cos(angle) * length, CY + Math.sin(angle) * length];
		const a = makePoint(from);
		const b = makePoint(to);

		return newShape({
			name: `Ray ${i + 1}`,
			groupId: corona.id,
			points: [a, b],
			edges: [makeEdge(a.id, b.id)],
			origin: from,
			stroke: stroke(i % 2 === 0 ? GOLD : ORANGE, i % 2 === 0 ? 10 : 7, {
				cap: "round",
				widthProfile: profile("taperEnd"),
			}),
		});
	});
	shapes.push(...rays);

	for (const property of ["transform.scaleX", "transform.scaleY"]) {
		tracks.push({
			...track(
				rays[0],
				property,
				Array.from({ length: 13 }, (_, i) => [(i / 12) * LOOP, i % 2 === 0 ? 1 : 1.1]),
			),
			shapeId: corona.id,
		});
	}

	// The globe is a clipping mask: grain, spots and a darker rim show only inside the disc.
	const globe = makeGroup("Sun", { isClipped: true });
	groups.push(globe);
	shapes.push(
		ellipseShape(CX, CY, 34, 34, {
			name: "Sun's disc",
			groupId: globe.id,
			stroke: NO_STROKE,
			fill: fading("#fffbe6", "#ffe08a", GOLD, ORANGE),
			glow: glow(ORANGE, 38, 2),
			effects: [{ ...newEffect("breathe"), amount: 0.04, cycleCount: 10 }],
		}),
		ellipseShape(CX, CY, 40, 40, {
			name: "Grain",
			groupId: globe.id,
			stroke: NO_STROKE,
			fill: {
				kind: "dots",
				color: "#fff8d066",
				backgroundColor: null,
				dotSpacing: 5,
				dotSizeShare: 0.55,
				dotSizeShareAtEnd: 0.2,
				fadeAngle: 120,
				gridAngle: 20,
				span: "shape",
			},
			effects: [{ ...newEffect("spin"), amount: 1 }],
		}),
		...marks(
			"Sunspot",
			[CX, CY],
			34,
			[
				[-0.35, 0.2, 0.13, "#b3480099", "#ff9a3d"],
				[0.3, -0.3, 0.09, "#b3480088"],
				[0.42, 0.34, 0.07, "#b3480088"],
			],
			0.5,
		).map((spot) => ({ ...spot, groupId: globe.id })),
		ellipseShape(CX, CY, 36, 36, {
			name: "Rim",
			groupId: globe.id,
			stroke: NO_STROKE,
			fill: fading("#ff5a1f00", "#ff5a1f00", "#ff5a1f22", "#e0401099"),
		}),
	);

	// Loops of fire leaving the edge and falling back.
	const flares = makeGroup("Flares", { blend: "add" });
	groups.push(flares);
	[0.5, 2.4, 4.3, 5.6].forEach((angle, i) => {
		const at = (turn: number, reach: number): TVec => [
			CX + Math.cos(angle + turn) * reach,
			CY + Math.sin(angle + turn) * reach,
		];
		shapes.push(
			curves(
				`Flare ${i + 1}`,
				[[at(-0.22, 32), at(-0.16, 47), at(0, 54), at(0.16, 47), at(0.22, 32)]],
				{
					groupId: flares.id,
					stroke: {
						...stroke(ORANGE, 4, { cap: "round", widthProfile: profile("taperBoth") }),
						paint: along([0, 0], [1, 1], CORAL, GOLD, CORAL),
					},
					effects: [{ ...newEffect("draw"), amount: 0.25, cycleCount: 5 + i, phase: i * 0.27 }],
				},
			),
		);
	});
	// The whole group dims and flares up again by keyframes.
	tracks.push({
		id: newId(),
		shapeId: flares.id,
		property: "opacity",
		keys: Array.from({ length: 7 }, (_, i) => ({
			id: newId(),
			time: (i / 6) * LOOP,
			value: i % 2 === 0 ? 1 : 0.35,
			ease: "easeInOut" as const,
		})),
	});

	return { shapes, groups, tracks };
};

// ---------------------------------------------------------------- the comet

const comet = (): IMade => {
	const start = COMET_START;
	const [x, y] = onOrbit(COMET, start);
	const group = makeGroup("Comet");
	const tracks: TTrack[] = [];
	const shapes = [
		ellipseShape(x, y, 13, 13, {
			name: "Coma",
			groupId: group.id,
			stroke: NO_STROKE,
			fill: fading("#ffffffcc", `${CYAN}66`, `${CYAN}00`),
		}),
		ellipseShape(x, y, 4, 4, {
			name: "Comet's head",
			groupId: group.id,
			stroke: NO_STROKE,
			fill: { kind: "solid", color: "#ffffff" },
			glow: glow(CYAN, 10, 1.6),
		}),
		...caption(group.id, [x, y + 34], "COMET", 12, `${INK}cc`),
	];
	group.follow = alongOrbit(COMET, start, 1, [x, y], shapes);
	// Its tails are trails: the stretch of its path just behind it, longer the faster it goes,
	// so they bend with the path around the tight turn at the sun. Each is left by a speck that
	// rides the same path under the comet's head: a wide faint one of dust, a thin bright one of gas.
	const speck = (name: string, color: string, trail: Partial<TTrail>) =>
		ellipseShape(x, y, 1.5, 1.5, {
			name,
			stroke: NO_STROKE,
			fill: { kind: "solid", color },
			follow: {
				...group.follow,
				lineId: "",
				offset: [0, 0],
				trail: TrailSchema.parse({
					enabled: true,
					stretchesWithSpeed: true,
					blend: "screen",
					...trail,
				}),
			} as TFollow,
		});
	const specks = [
		speck("Comet's dust tail", CREAM, {
			length: 105,
			width: 15,
			color: `${CREAM}70`,
			glowRadius: 6,
		}),
		speck("Comet's gas tail", CYAN, { length: 160, width: 5, color: "#c8f8ffee", glowRadius: 8 }),
	];

	return { shapes: [...specks, ...shapes], groups: [group], tracks };
};

// ---------------------------------------------------------------- shooting stars and the title

const meteors = (): IMade => {
	// Tapered lines, each run along its path.
	const group = makeGroup("Shooting stars");
	const streaks: [
		from: TVec,
		bend: TVec,
		to: TVec,
		width: number,
		colors: string[],
		phase: number,
		turns: number,
	][] = [
		[[90, 225], [450, 45], [840, 144], 10, [CYAN, CREAM], 0, 5],
		[[1875, 570], [1770, 840], [1440, 990], 9, [VIOLET, CYAN], 0.4, 4],
		[[60, 705], [135, 900], [375, 1035], 8, [CORAL, GOLD], 0.7, 3],
		[[1250, 30], [1500, 90], [1700, 260], 7, [CREAM, CYAN], 0.2, 7],
	];
	const shapes = streaks.map(([from, bend, to, width, colors, phase, turns], i) => {
		const a = makePoint(from);
		const b = makePoint(to);

		return newShape({
			name: `Shooting star ${i + 1}`,
			groupId: group.id,
			points: [a, b],
			edges: [
				makeEdge(
					a.id,
					b.id,
					[(bend[0] - from[0]) * 0.66, (bend[1] - from[1]) * 0.66],
					[(bend[0] - to[0]) * 0.66, (bend[1] - to[1]) * 0.66],
				),
			],
			origin: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2],
			stroke: {
				...stroke(CREAM, width, { cap: "round", widthProfile: profile("taperStart") }),
				paint: along([0, 0], [1, 1], `${colors[0]}00`, colors[0], colors[1]),
			},
			glow: glow(colors[0], 14, 1.4),
			effects: [{ ...newEffect("travel"), amount: 0.3, phase, cycleCount: turns }],
		});
	});

	return { shapes, groups: [group] };
};

/**
 * The sun and everything around it, seen at a slant: every planet is a group that keyframes
 * carry around its orbit, with its night side turned from the sun, its name riding along
 * under it, and whatever it has of bands, rings and moons.
 */
export const createSolarDoc = (): TDoc => {
	const made = rideOrbits(
		join(
			sky(),
			plane(),
			sun(),
			...WORLDS.slice(0, 4).map(worldOf),
			worldOf(DWARFS[0]),
			...WORLDS.slice(4).map(worldOf),
			worldOf(DWARFS[1]),
			comet(),
			meteors(),
		),
	);

	return newDoc({
		name: "Solar System",
		width: WIDTH,
		height: HEIGHT,
		background: {
			color: NIGHT,
			isTransparent: false,
			pattern: "none",
			patternColor: "#ffffff10",
			patternSize: 16,
			patternLineWidth: 1,
		},
		groups: made.groups,
		shapes: made.shapes,
		animation: { duration: LOOP, framesPerSecond: 24, tracks: made.tracks ?? [] },
		palette: [CREAM, GOLD, ORANGE, CORAL, CYAN, VIOLET, "#2f8cff", NIGHT],
	});
};
