import { newEffect } from "#/doc/animation/effects";
import { stopsOfProfile } from "#/doc/geometry/widthProfiles";
import { newId } from "#/doc/ids";
import { ellipseShape, makeEdge, makeGroup, makePoint, newShape, polygonShape } from "#/doc/makers";
import { type TGroup } from "#/doc/schema";
import { type TTrack } from "#/doc/schema/animation";
import { type TFollow, TrailSchema, type TShape, type TTrail } from "#/doc/schema/shape";
import { hundredths, TAU, type TVec } from "#/lib/math";

import { along, CX, CY, fading, HEIGHT, LOOP, onOrbit, WIDTH } from "../solarKit";
import { curves, glow, NO_STROKE, parts, stroke, track } from "../streetKit";

import { CORAL, CREAM, CYAN, GOLD, INK, ORANGE, VIOLET } from "./colors";
import { alongOrbit } from "./orbits";
import { COMET, caption, type IMade, marks, scatter } from "./worlds";

const COMET_START = 1.9;

export const sky = (): IMade => {
	const groups: TGroup[] = [];
	const shapes: TShape[] = [];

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

	const stars = makeGroup("Stars");
	groups.push(stars);
	// Most keep still: a shape that fades is drawn apart from the rest, at the size of all it covers.
	// So the ones that twinkle are small clusters, each in its own time.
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

export const sun = (): IMade => {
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
				widthProfile: stopsOfProfile("taperEnd"),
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
						...stroke(ORANGE, 4, { cap: "round", widthProfile: stopsOfProfile("taperBoth") }),
						paint: along([0, 0], [1, 1], CORAL, GOLD, CORAL),
					},
					effects: [{ ...newEffect("draw"), amount: 0.25, cycleCount: 5 + i, phase: i * 0.27 }],
				},
			),
		);
	});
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

export const comet = (): IMade => {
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
	// Its tails are trails: the stretch of its path just behind it, longer the faster it goes.
	// So they bend with the path around the tight turn at the sun.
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

export const meteors = (): IMade => {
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
				...stroke(CREAM, width, { cap: "round", widthProfile: stopsOfProfile("taperStart") }),
				paint: along([0, 0], [1, 1], `${colors[0]}00`, colors[0], colors[1]),
			},
			glow: glow(colors[0], 14, 1.4),
			effects: [{ ...newEffect("travel"), amount: 0.3, phase, cycleCount: turns }],
		});
	});

	return { shapes, groups: [group] };
};
