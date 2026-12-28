import { TAU, type TVec } from "#/lib/math";

import { newEffect } from "../animation/effects";
import {
	ellipseShape,
	makeEdge,
	makeGroup,
	makePoint,
	newDoc,
	newShape,
	polygonShape,
} from "../makers";
import { type TDoc, type TGroup } from "../schema";
import { type TTrack } from "../schema/animation";
import { type TShape, type TSymmetry } from "../schema/shape";

import { along, fading, profile } from "./solarKit";
import { curves, glow, NO_STROKE, patch, stroke, track } from "./streetKit";

const SIZE = 512;
const MIDDLE = SIZE / 2;
const CENTER: TVec = [MIDDLE, MIDDLE];
const LOOP = 12;

const NIGHT = "#060509";
const CORAL = "#ff4d3d";
const AMBER = "#ffb224";
const MINT = "#2ff0b4";
const VIOLET = "#8b5cff";
const PINK = "#ff5fa8";
const WHITE = "#ffffff";

/** A spot this far from the middle, at an angle in degrees: 0 is straight up. */
const at = (reach: number, degrees = 0): TVec => {
	const angle = (degrees * TAU) / 360;

	return [MIDDLE + Math.sin(angle) * reach + 0, MIDDLE - Math.cos(angle) * reach + 0];
};

const around = (copyCount: number, isMirrored = false): TSymmetry => ({
	kind: "radial",
	copyCount,
	isMirrored,
});

/** A ring that draws nearly nothing: a group turns around the middle of what's in it, and this keeps that middle here. */
const hub = (name: string, groupId: string, reach: number) =>
	ellipseShape(MIDDLE, MIDDLE, reach, reach, {
		name,
		groupId,
		stroke: stroke(`${WHITE}14`, 1),
	});

/** One petal: two curves that part at the middle and meet at the tip, so it's a surface. */
const petal = (name: string, from: number, to: number, belly: number, look: Partial<TShape>) => {
	const root = makePoint(at(from));
	const tip = makePoint(at(to));
	const length = to - from;

	return newShape({
		name,
		points: [root, tip],
		edges: [
			makeEdge(root.id, tip.id, [belly, -length * 0.3], [belly * 0.6, length * 0.34]),
			makeEdge(root.id, tip.id, [-belly * 0.1, -length * 0.34], [-belly * 0.1, length * 0.34]),
		],
		origin: CENTER,
		...look,
	});
};

/**
 * A mandala out of a handful of drawn parts: each is one petal, shard or line, and symmetry
 * shows it all the way round. The rings are groups that turn against each other by keyframes,
 * the glass mixes in as light, and the middle is a window onto a pattern turning behind it.
 */
export const createKaleidoscopeDoc = (): TDoc => {
	const groups: TGroup[] = [];
	const shapes: TShape[] = [];
	const tracks: TTrack[] = [];
	/** A group turned by keyframes: a sixth of a turn at a time, easing in and out of each. */
	const turning = (group: TGroup, stepCount: number, degrees: number, anchor: TShape) => {
		tracks.push({
			...track(
				anchor,
				"transform.rotation",
				Array.from({ length: stepCount + 1 }, (_, i) => [(i / stepCount) * LOOP, i * degrees + 0]),
			),
			shapeId: group.id,
		});
	};

	shapes.push(
		ellipseShape(MIDDLE, MIDDLE, 300, 300, {
			name: "Backlight",
			stroke: NO_STROKE,
			fill: fading(`${VIOLET}4d`, `${CORAL}1f`, `${NIGHT}00`),
			effects: [{ ...newEffect("breathe"), amount: 0.06, cycleCount: 3 }],
		}),
	);

	// The rim: beads that run around it, ticks like a dial's, and tapered spikes.
	const rim = makeGroup("Rim");
	groups.push(rim);
	const rimHub = hub("Rim: circle", rim.id, 244);
	const tick = makePoint(at(232));
	const tickEnd = makePoint(at(220));
	const spike = makePoint(at(214));
	const spikeEnd = makePoint(at(184));
	shapes.push(
		rimHub,
		ellipseShape(MIDDLE, MIDDLE, 238, 238, {
			name: "Beads",
			groupId: rim.id,
			stroke: stroke(AMBER, 3.2, { cap: "round", dashLength: 0.4, dashGap: 12.06 }),
			effects: [{ ...newEffect("flow"), amount: 12 }],
		}),
		newShape({
			name: "Ticks",
			groupId: rim.id,
			points: [tick, tickEnd],
			edges: [makeEdge(tick.id, tickEnd.id)],
			origin: CENTER,
			stroke: stroke(`${WHITE}aa`, 1.4, { cap: "round" }),
			symmetry: around(48),
		}),
		newShape({
			name: "Spikes",
			groupId: rim.id,
			points: [spike, spikeEnd],
			edges: [makeEdge(spike.id, spikeEnd.id)],
			origin: CENTER,
			stroke: {
				...stroke(MINT, 7, { cap: "round", widthProfile: profile("taperEnd") }),
				paint: along([0.5, 0], [0.5, 1], MINT, `${MINT}00`),
			},
			symmetry: around(24),
			effects: [{ ...newEffect("fade"), amount: 0.6, cycleCount: 6 }],
		}),
	);
	turning(rim, 4, -15, rimHub);

	// The glass: see-through shards mixed in as light, so where two overlap they're brighter.
	// Every other copy is a mirror image, a twelfth of a turn on, so a shard drawn across the
	// upright fills the ring. The whole ring turns a sixth at a time.
	const glass = makeGroup("Glass", { blend: "screen" });
	groups.push(glass);
	const glassHub = hub("Glass: circle", glass.id, 212);
	const shards: [name: string, outline: TVec[], from: string, to: string, phase: number][] = [
		["Long shard", [at(60, -13), at(208, -9), at(170, 13)], VIOLET, PINK, 0],
		["Wide shard", [at(96, -5), at(196, -12), at(204, 9), at(128, 14)], MINT, VIOLET, 0.33],
		["Small shard", [at(150, 1), at(210, 5), at(184, 15)], PINK, AMBER, 0.66],
	];
	shapes.push(glassHub);

	for (const [name, outline, from, to, phase] of shards) {
		shapes.push(
			patch(name, outline, along([0.5, 1], [0.5, 0], `${from}22`, `${to}b0`), {
				groupId: glass.id,
				origin: CENTER,
				stroke: stroke(`${WHITE}55`, 0.8, { join: "round" }),
				symmetry: around(12, true),
				effects: [{ ...newEffect("fade"), amount: 0.45, cycleCount: 2, phase }],
			}),
		);
	}

	turning(glass, 6, 60, glassHub);

	// The flower: long petals with an outline that swells and thins, shorter ones between
	// them, and the whole flower growing and settling by keyframes.
	const flower = makeGroup("Flower");
	groups.push(flower);
	const flowerHub = hub("Flower: circle", flower.id, 176);
	const long = petal("Petals", 30, 172, 56, {
		groupId: flower.id,
		fill: along([0.5, 1], [0.5, 0], `${CORAL}00`, `${CORAL}d0`, `${AMBER}e6`),
		stroke: stroke(AMBER, 3, { cap: "round", join: "round", widthProfile: profile("lens") }),
		glow: glow(null, 8, 0.9),
		symmetry: around(12, true),
	});
	const short = petal("Inner petals", 26, 104, 34, {
		groupId: flower.id,
		fill: along([0.5, 1], [0.5, 0], `${VIOLET}00`, `${PINK}cc`),
		stroke: stroke(PINK, 2, { cap: "round", join: "round", widthProfile: profile("lens") }),
		symmetry: around(12, true),
		transform: { x: 0, y: 0, rotation: 15, scaleX: 1, scaleY: 1 },
	});
	shapes.push(flowerHub, long, short);

	for (const property of ["transform.scaleX", "transform.scaleY"]) {
		tracks.push({
			...track(flowerHub, property, [
				[0, 1],
				[LOOP * 0.25, 0.86],
				[LOOP * 0.5, 1.06],
				[LOOP * 0.75, 0.9],
				[LOOP, 1],
			]),
			shapeId: flower.id,
		});
	}

	turning(flower, 4, 15, flowerHub);

	// Lines that wave their way out, each a streak of light running along its path.
	const spots: TVec[] = [];

	for (let i = 0; i <= 10; i++) {
		spots.push([MIDDLE + Math.sin(i * 1.3) * 11 + 0, MIDDLE - 52 - i * 15.5]);
	}

	shapes.push(
		curves("Rays", [spots], {
			origin: CENTER,
			stroke: {
				...stroke(MINT, 4, { cap: "round", widthProfile: profile("taperBoth") }),
				paint: along([0.5, 1], [0.5, 0], WHITE, MINT, `${MINT}66`),
			},
			glow: glow(MINT, 8, 1.2),
			dots: { enabled: true, placement: "lineEnds", shape: "circle", size: 5, color: WHITE },
			symmetry: around(8),
			effects: [
				{ ...newEffect("wave"), amount: 5, angle: -90, waveLength: 90, cycleCount: 3 },
				{ ...newEffect("spin"), amount: -1 },
			],
		}),
	);

	// The eye: a window. Its first shape is the mask, and the pattern turning behind it shows
	// only inside.
	const eye = makeGroup("Eye", { isClipped: true });
	groups.push(eye);
	shapes.push(
		ellipseShape(MIDDLE, MIDDLE, 50, 50, {
			name: "Window",
			groupId: eye.id,
			stroke: NO_STROKE,
			fill: fading("#1a1030", NIGHT),
		}),
		ellipseShape(MIDDLE, MIDDLE, 70, 70, {
			name: "Weave",
			groupId: eye.id,
			stroke: NO_STROKE,
			fill: {
				kind: "hatch",
				color: `${VIOLET}88`,
				backgroundColor: null,
				lineSpacing: 7,
				lineWidth: 1.2,
				hatchAngle: 30,
				isCrossed: true,
				span: "shape",
			},
			effects: [{ ...newEffect("spin"), amount: 1 }],
		}),
		polygonShape(
			MIDDLE,
			MIDDLE,
			64,
			64,
			{ cornerCount: 8, innerRadiusShare: 0.42, hasSpokes: false },
			{
				name: "Star",
				groupId: eye.id,
				stroke: stroke(AMBER, 1.5, { join: "round" }),
				fill: fading(`${AMBER}cc`, `${CORAL}66`, `${CORAL}00`),
				effects: [
					{ ...newEffect("spin"), amount: -2 },
					{ ...newEffect("breathe"), amount: 0.12, cycleCount: 4 },
				],
			},
		),
	);
	shapes.push(
		ellipseShape(MIDDLE, MIDDLE, 50, 50, {
			name: "Eye's rim",
			stroke: {
				...stroke(WHITE, 2.5),
				paint: along([0, 0], [1, 1], MINT, WHITE, PINK),
			},
			glow: glow(MINT, 12, 1.4),
		}),
		polygonShape(
			MIDDLE,
			MIDDLE,
			20,
			20,
			{ cornerCount: 6, innerRadiusShare: null, hasSpokes: true },
			{
				name: "Core",
				fill: { kind: "solid", color: NIGHT },
				stroke: stroke(WHITE, 1.5, { join: "round" }),
				glow: glow(MINT, 12, 1.5),
				effects: [
					{ ...newEffect("pulse"), amount: 0.18, cycleCount: 6 },
					{ ...newEffect("spin"), amount: 1 },
				],
			},
		),
	);

	return newDoc({
		name: "Kaleidoscope",
		background: {
			color: NIGHT,
			isTransparent: false,
			pattern: "triangles",
			patternColor: `${VIOLET}1c`,
			patternSize: 32,
			patternLineWidth: 1,
		},
		groups,
		shapes,
		animation: { duration: LOOP, framesPerSecond: 24, tracks },
		palette: [MINT, AMBER, CORAL, PINK, VIOLET, WHITE, NIGHT],
	});
};
