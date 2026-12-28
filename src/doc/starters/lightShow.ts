import { seededRandom, type TVec } from "#/lib/math";

import { ellipseShape, makeEdge, makeGroup, makePoint, newDoc, newShape } from "../makers";
import type { TDoc } from "../schema";
import { FacetsSchema } from "../schema/look";
import { FollowSchema, type TEdge, type TPoint, TrailSchema } from "../schema/shape";

const MIDDLE: TVec = [256, 256];
/** How many rings of triangles the crystal has, and how long a triangle's side is. */
const RINGS = 5;
const SIDE = 36;

const LAMPS = [
	{ name: "Rose", color: "#ff3d81", turn: 28, lapCount: 1, startShare: 0 },
	{ name: "Ice", color: "#2fe0ff", turn: -32, lapCount: 2, startShare: 0.4 },
	{ name: "Amber", color: "#ffc53d", turn: 90, lapCount: 3, startShare: 0.7 },
];

/**
 * Several lights on one shape: a crystal of triangles in one slate colour, and three coloured
 * lamps that each ride an orbit of their own across it. Every lamp is a light of the crystal,
 * so the facets under each take its colour, and where two pass they mix. Nothing of the
 * crystal is animated: only the lamps move.
 */
export const createLightShowDoc = (): TDoc => {
	// A hexagon of triangles: points on a three-way grid, kept where they're within RINGS of the middle.
	const random = seededRandom(11);
	const points = new Map<string, TPoint>();
	const keyOf = (q: number, r: number) => `${q},${r}`;

	for (let q = -RINGS; q <= RINGS; q++) {
		for (let r = -RINGS; r <= RINGS; r++) {
			if (Math.abs(q + r) > RINGS) {
				continue;
			}

			// Those inside stray a little, so no two facets are alike; the rim stays a clean hexagon.
			const isOnRim = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === RINGS;
			const stray = isOnRim ? 0 : SIDE * 0.22;
			points.set(
				keyOf(q, r),
				makePoint([
					MIDDLE[0] + SIDE * (q + r / 2) + (random() - 0.5) * 2 * stray,
					MIDDLE[1] + SIDE * (Math.sqrt(3) / 2) * r + (random() - 0.5) * 2 * stray,
				]),
			);
		}
	}

	const edges: TEdge[] = [];

	for (const [key, point] of points) {
		const [q, r] = key.split(",").map(Number);

		// Each point to the three beside it one way round: every side once.
		for (const [dq, dr] of [
			[1, 0],
			[0, 1],
			[1, -1],
		]) {
			const other = points.get(keyOf(q + dq, r + dr));

			if (other) {
				edges.push(makeEdge(point.id, other.id));
			}
		}
	}

	// In the layers: the lights together, and the orbits they ride together.
	const lights = makeGroup("Lights");
	const paths = makeGroup("Orbits");
	const orbits = LAMPS.map((lamp) =>
		ellipseShape(MIDDLE[0], MIDDLE[1], 226, 92, {
			name: `${lamp.name} orbit`,
			groupId: paths.id,
			transform: { x: 0, y: 0, rotation: lamp.turn, scaleX: 1, scaleY: 1 },
			stroke: {
				enabled: true,
				paint: { kind: "solid", color: `${lamp.color}40` },
				width: 1,
				cap: "round",
				join: "round",
				dashLength: 2,
				dashGap: 7,
				dashOffset: 0,
				trimStart: 0,
				trimEnd: 1,
				widthProfile: [],
			},
		}),
	);
	const lamps = LAMPS.map((lamp, i) =>
		ellipseShape(MIDDLE[0], MIDDLE[1], 8, 8, {
			name: `${lamp.name} light`,
			groupId: lights.id,
			fill: { kind: "solid", color: lamp.color },
			stroke: { ...orbits[i].stroke, enabled: false },
			glow: { enabled: true, color: lamp.color, radius: 20, strength: 1.5 },
			follow: FollowSchema.parse({
				lineId: orbits[i].id,
				lapCount: lamp.lapCount,
				startShare: lamp.startShare,
				trail: TrailSchema.parse({
					enabled: true,
					length: 110,
					width: 5,
					color: lamp.color,
					glowRadius: 10,
					blend: "add",
				}),
			}),
		}),
	);

	const crystal = newShape({
		name: "Crystal",
		points: [...points.values()],
		edges,
		origin: MIDDLE,
		fill: { kind: "solid", color: "#3a4263" },
		stroke: {
			...orbits[0].stroke,
			paint: { kind: "solid", color: "#0a0d18" },
			width: 1.2,
			dashLength: 0,
			dashGap: 0,
		},
		facets: FacetsSchema.parse({
			enabled: true,
			lightIds: lamps.map((lamp) => lamp.id),
			lightReach: 190,
			lightTint: 0.85,
			contrast: 0.36,
			variation: 0.22,
			focus: 0.12,
		}),
	});

	return newDoc({
		name: "Light Show",
		width: 512,
		height: 512,
		background: {
			color: "#06070c",
			isTransparent: false,
			pattern: "none",
			patternColor: "#ffffff14",
			patternSize: 16,
			patternLineWidth: 1,
		},
		shapes: [crystal, ...orbits, ...lamps],
		groups: [paths, lights],
		animation: { duration: 6, framesPerSecond: 24, tracks: [] },
		palette: ["#3a4263", ...LAMPS.map((lamp) => lamp.color), "#0a0d18", "#06070c"],
	});
};
