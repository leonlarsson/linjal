import { newEffect } from "#/doc/animation/effects";
import { matrixOfShape } from "#/doc/display/posed";
import { stopsOfProfile } from "#/doc/geometry/widthProfiles";
import { ellipseShape, makeEdge, makeGroup, makePoint, newShape } from "#/doc/makers";
import { type TGroup } from "#/doc/schema";
import { type TTrack } from "#/doc/schema/animation";
import { FollowSchema, type TFollow, type TShape } from "#/doc/schema/shape";
import { applyMatrix, boundsOf, hundredths, TAU, type TVec } from "#/lib/math";

import {
	along,
	CX,
	CY,
	cutOut,
	FROM_NEAREST,
	fading,
	type IOrbit,
	onOrbit,
	orbitPath,
	paceOnOrbit,
	TILT,
	turnedFromSun,
} from "../solarKit";
import { curves, glow, NO_STROKE, stroke } from "../streetKit";
import { textOnLine } from "../textOnLine";

import { CYAN, GOLD, INK } from "./colors";
import { COMET, caption, DWARFS, type IMade, type IWorld, SHADE, WORLDS } from "./worlds";

const pathAngles = (orbit: IOrbit) => (orbit.stretch ? FROM_NEAREST : undefined);

/**
 * How a group rides its orbit's path, `turnCount` times a loop, with `center` on the line.
 * It takes the same time between each pair of the path's four points: one speed around a round orbit.
 * On a stretched one each lap is eased too, so it hurries past the sun (`paceOnOrbit`).
 */
export const alongOrbit = (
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
		...(orbit.stretch
			? { pace: "byPoints", ease: "custom", ...paceOnOrbit(orbit, start), isReversed: false }
			: { pace: "byPoints", startShare: turns - Math.floor(turns), isReversed: true }),
		offset: [
			hundredths((box.minX + box.maxX) / 2 - center[0]),
			hundredths((box.minY + box.maxY) / 2 - center[1]),
		],
	});
};

export const rideOrbits = (made: IMade) => {
	for (const group of made.groups ?? []) {
		if (group.follow) {
			const path = made.shapes.find((shape) => shape.name === `${group.name}'s orbit`);
			group.follow = path ? { ...group.follow, lineId: path.id } : null;
		}
	}

	for (const shape of made.shapes) {
		if (shape.follow && shape.follow.lineId === "") {
			const owner = shape.name.split("'s ")[0];
			const path = made.shapes.find((other) => other.name === `${owner}'s orbit`);
			shape.follow = path ? { ...shape.follow, lineId: path.id } : null;
		}
	}

	return made;
};

export const worldOf = (world: IWorld): IMade => {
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

	const top = center[1] + world.radius + (world.nameDrop ?? 6) + 16;
	const isSmall = world.radius < 7;
	shapes.push(
		...caption(group.id, [center[0], top], world.name.toUpperCase(), isSmall ? 12 : 15, `${INK}e6`),
		...caption(group.id, [center[0], top + (isSmall ? 13 : 15)], world.note, 9, `${INK}88`),
	);
	group.follow = alongOrbit(world.orbit, world.start, world.turnCount, center, shapes);

	return { shapes, groups, tracks };
};

// ---------------------------------------------------------------- the plane the planets share

export const plane = (): IMade => {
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

	// A group turns around the middle of what's in it.
	// So every beam has one as long straight across from it: that keeps the middle on the sun.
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
						widthProfile: stopsOfProfile("taperStart"),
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
			stroke: stroke(`${INK}1f`, 1, { cap: "round", widthProfile: stopsOfProfile("taperBoth") }),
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
