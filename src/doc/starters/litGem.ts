import { TAU, type TVec } from "#/lib/math";

import { newId } from "../ids";
import { ellipseShape, makeEdge, makePoint, newDoc, newShape } from "../makers";
import type { TDoc } from "../schema";
import type { TTrack } from "../schema/animation";
import { FacetsSchema } from "../schema/look";

const LOOP_SECONDS = 4;

/**
 * Facets, shown as plainly as they can be: a gem seen from above, in one colour, lit by a
 * lamp that is its light and goes once round it. Nothing of the gem is keyframed: move the
 * lamp anywhere and the gem is shaded from there.
 */
export const createLitGemDoc = (): TDoc => {
	const middle: TVec = [256, 256];
	const ringOf = (count: number, radius: number, turn = 0) =>
		Array.from({ length: count }, (_, i) => {
			const angle = (i / count + turn) * TAU;

			return makePoint([
				middle[0] + Math.cos(angle) * radius,
				middle[1] + Math.sin(angle) * radius,
			]);
		});
	// A round cut from above: a flat table in the middle, a ring of facets, then the rim.
	const table = ringOf(8, 62, 1 / 16);
	const crown = ringOf(8, 112);
	const rim = ringOf(16, 150);
	const edges = [
		...table.map((point, i) => makeEdge(point.id, table[(i + 1) % 8].id)),
		...rim.map((point, i) => makeEdge(point.id, rim[(i + 1) % 16].id)),
		// Each point of the crown reaches the two table corners beside it and three corners of the rim.
		...crown.flatMap((point, i) => [
			makeEdge(point.id, table[i].id),
			makeEdge(point.id, table[(i + 7) % 8].id),
			makeEdge(point.id, rim[(i * 2 + 15) % 16].id),
			makeEdge(point.id, rim[i * 2].id),
			makeEdge(point.id, rim[i * 2 + 1].id),
		]),
		...table.map((point, i) => makeEdge(point.id, rim[i * 2 + 1].id)),
	];
	const gem = newShape({
		name: "Gem",
		points: [...table, ...crown, ...rim],
		edges,
		origin: middle,
		fill: { kind: "solid", color: "#3d7dff" },
		stroke: {
			enabled: true,
			paint: { kind: "solid", color: "#0b1530" },
			width: 1.5,
			cap: "round",
			join: "round",
			dashLength: 0,
			dashGap: 0,
			dashOffset: 0,
			trimStart: 0,
			trimEnd: 1,
			widthProfile: [],
		},
	});

	// The lamp: a dot out to the right of the gem, turned round the gem's middle.
	const lamp = ellipseShape(middle[0] + 210, middle[1], 12, 12, {
		name: "Lamp",
		origin: middle,
		fill: { kind: "solid", color: "#ffe9a8" },
		stroke: { ...gem.stroke, enabled: false },
		glow: { enabled: true, color: "#ffc93d", radius: 22, strength: 1.6 },
	});

	// The lamp is the gem's light: the facets nearest it are the lightest, wherever it goes.
	gem.facets = FacetsSchema.parse({
		enabled: true,
		lightIds: [lamp.id],
		lightReach: 400,
		contrast: 0.75,
		variation: 0.2,
	});

	// The one thing that moves: the lamp, once round the gem in the loop.
	const onceRound: TTrack = {
		id: newId(),
		shapeId: lamp.id,
		property: "transform.rotation",
		keys: [
			{ id: newId(), time: 0, value: 0, ease: "linear" },
			{ id: newId(), time: LOOP_SECONDS, value: 360, ease: "linear" },
		],
	};

	return newDoc({
		name: "Lit Gem",
		width: 512,
		height: 512,
		background: {
			color: "#07080b",
			isTransparent: false,
			pattern: "none",
			patternColor: "#ffffff14",
			patternSize: 16,
			patternLineWidth: 1,
		},
		shapes: [gem, lamp],
		animation: {
			duration: LOOP_SECONDS,
			framesPerSecond: 24,
			tracks: [onceRound],
		},
		palette: ["#3d7dff", "#ffe9a8", "#ffc93d", "#0b1530", "#07080b"],
	});
};
