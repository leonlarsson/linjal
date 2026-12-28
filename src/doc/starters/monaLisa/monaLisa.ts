import { newEffect } from "#/doc/animation/effects";
import { topologyOf } from "#/doc/geometry/topology/findSurfaces";
import { newId } from "#/doc/ids";
import {
	ellipseShape,
	makeEdge,
	makeGroup,
	makePoint,
	newDoc,
	newShape,
	polygonShape,
	polylineShape,
	rectShape,
} from "#/doc/makers";
import { type TDoc } from "#/doc/schema";
import { type TTrack } from "#/doc/schema/animation";
import { ShapeSchema, type TShape } from "#/doc/schema/shape";
import { type TVec } from "#/lib/math";

import { glassOf, HEIGHT, hexOf, ICE, LOOP, NIGHT, randomFrom, WIDTH, WIRE } from "./colors";
import { brightnessAt, EYES, FACE_MIDDLE } from "./likeness";
import { meshPoints, triangulate } from "./mesh";

const STROKE = ShapeSchema.shape.stroke.parse({});

const strokeOf = (color: string, width: number) => ({
	...STROKE,
	enabled: true,
	paint: { kind: "solid" as const, color },
	width,
	cap: "round" as const,
	join: "round" as const,
});

/** A portrait in light and glass. */
export const createMonaLisaDoc = (): TDoc => {
	const spots = meshPoints();
	const corners = triangulate(spots);
	const points = spots.map((spot) => makePoint(spot));
	const edgeIds = new Map<string, string>();
	const edges = [];

	for (const [a, b, c] of corners) {
		for (const [p, q] of [
			[a, b],
			[b, c],
			[c, a],
		]) {
			const key = p < q ? `${p},${q}` : `${q},${p}`;

			if (!edgeIds.has(key)) {
				const edge = makeEdge(points[p].id, points[q].id);
				edgeIds.set(key, edge.id);
				edges.push(edge);
			}
		}
	}

	const tremble = () => ({ ...newEffect("wiggle"), amount: 1.6 });
	const middle: TVec = [WIDTH / 2, HEIGHT / 2];

	const facets = newShape({
		name: "Facets",
		points,
		edges,
		origin: middle,
		stroke: { ...STROKE, enabled: false },
		effects: [tremble()],
	});
	const byId = new Map(points.map((point) => [point.id, point]));
	const light = randomFrom(77);

	for (const surface of topologyOf(facets).surfaces) {
		const around = surface.boundary.flatMap((half) => byId.get(half.from) ?? []);

		if (around.length === 0) {
			continue;
		}

		const cx = around.reduce((sum, point) => sum + point.x, 0) / around.length;
		const cy = around.reduce((sum, point) => sum + point.y, 0) / around.length;
		const samples = [[cx, cy], ...around.map((point) => [(point.x + cx) / 2, (point.y + cy) / 2])];
		const brightness =
			samples.reduce((sum, [x, y]) => sum + brightnessAt(x / WIDTH, y / HEIGHT), 0) /
			samples.length;
		// Cut glass: each facet a little lighter or darker than its neighbors.
		const glint = (light() - 0.5) * 0.07;
		const color = glassOf(brightness + glint);
		facets.surfaces[surface.key] = { kind: "solid", color: hexOf(color) };
	}

	const wires = newShape({
		name: "Wires",
		points: points.map((point) => ({ ...point })),
		edges: edges.map((edge) => ({ ...edge })),
		origin: middle,
		stroke: strokeOf(`${WIRE}59`, 0.9),
		glow: { enabled: true, color: null, radius: 6, strength: 0.7 },
		dots: { enabled: true, placement: "everyPoint", shape: "circle", size: 2.2, color: `${ICE}99` },
		effects: [tremble()],
	});

	const bandHeight = 220;
	const trail = 200;
	// From above the artboard to below it, the trail included, so the loop starts over unseen.
	const sweptFrom = -bandHeight - 40;
	const sweptTo = HEIGHT + trail + 20;
	const scanLight = (top: number) => ({
		kind: "linear" as const,
		stops: [
			{ offset: 0, color: `${ICE}00` },
			{ offset: 0.45, color: `${ICE}26` },
			{ offset: 0.8, color: `${ICE}99` },
			{ offset: 0.96, color: ICE },
			{ offset: 1, color: `${ICE}00` },
		],
		gradientAngle: 90,
		span: "shape" as const,
		// In shares of the mesh's box, which is the artboard: from the trail's top to the line.
		gradientLine: [
			[0.5, (top - trail) / HEIGHT],
			[0.5, (top + bandHeight) / HEIGHT],
		] as [TVec, TVec],
	});
	const litWires = newShape({
		name: "Lit wires",
		points: points.map((point) => ({ ...point })),
		edges: edges.map((edge) => ({ ...edge })),
		origin: middle,
		stroke: { ...strokeOf(ICE, 1.6), paint: scanLight(sweptFrom) },
		effects: [tremble()],
	});
	const glowBand = rectShape(0, 0, WIDTH, bandHeight, {
		name: "Scan glow",
		stroke: { ...STROKE, enabled: false },
		blend: "add",
		fill: {
			kind: "linear",
			stops: [
				{ offset: 0, color: "#3f9ad600" },
				{ offset: 0.85, color: "#3f9ad633" },
				{ offset: 1, color: "#86cdef66" },
			],
			gradientAngle: 90,
			span: "shape",
		},
	});
	const scanLine = rectShape(0, bandHeight - 2, WIDTH, 2, {
		name: "Scan line",
		stroke: { ...STROKE, enabled: false },
		fill: { kind: "solid", color: ICE },
		glow: { enabled: true, color: WIRE, radius: 16, strength: 1.6 },
	});
	const tracks: TTrack[] = [
		{
			id: newId(),
			shapeId: litWires.id,
			property: "stroke.paint",
			keys: [
				{ id: newId(), time: 0, value: scanLight(sweptFrom), ease: "linear" },
				{ id: newId(), time: LOOP, value: scanLight(sweptTo), ease: "linear" },
			],
		},
	];

	for (const swept of [glowBand, scanLine]) {
		tracks.push({
			id: newId(),
			shapeId: swept.id,
			property: "transform.y",
			keys: [
				{ id: newId(), time: 0, value: sweptFrom, ease: "linear" },
				{ id: newId(), time: LOOP, value: sweptTo, ease: "linear" },
			],
		});
	}

	const hud = makeGroup("Readout");
	const hudStroke = strokeOf(`${WIRE}aa`, 1.5);
	const inset = 44;
	const arm = 70;
	const brackets = [
		[
			[inset, inset + arm],
			[inset, inset],
			[inset + arm, inset],
		],
		[
			[WIDTH - inset - arm, inset],
			[WIDTH - inset, inset],
			[WIDTH - inset, inset + arm],
		],
		[
			[WIDTH - inset, HEIGHT - inset - arm],
			[WIDTH - inset, HEIGHT - inset],
			[WIDTH - inset - arm, HEIGHT - inset],
		],
		[
			[inset + arm, HEIGHT - inset],
			[inset, HEIGHT - inset],
			[inset, HEIGHT - inset - arm],
		],
	].map((spots, i) =>
		polylineShape(spots as TVec[], false, {
			name: `Corner ${i + 1}`,
			groupId: hud.id,
			stroke: hudStroke,
			glow: { enabled: true, color: null, radius: 6, strength: 0.8 },
		}),
	);
	const ticks = polylineShape(
		Array.from(
			{ length: 2 },
			(_, i): TVec => [inset - 16, inset + 120 + i * (HEIGHT - 2 * inset - 240)],
		),
		false,
		{
			name: "Scale",
			groupId: hud.id,
			stroke: { ...strokeOf(`${WIRE}66`, 8), cap: "butt", dashLength: 1.5, dashGap: 22 },
		},
	);
	const faceMiddle: TVec = [FACE_MIDDLE[0] * WIDTH, FACE_MIDDLE[1] * HEIGHT];
	const reticle = ellipseShape(faceMiddle[0], faceMiddle[1], 230, 230, {
		name: "Reticle",
		groupId: hud.id,
		stroke: { ...strokeOf(`${ICE}a6`, 2.2), dashLength: 22, dashGap: 16, cap: "butt" },
		glow: { enabled: true, color: null, radius: 8, strength: 0.7 },
		effects: [{ ...newEffect("flow"), amount: -2 }],
	});
	const reticleInner = ellipseShape(faceMiddle[0], faceMiddle[1], 252, 252, {
		name: "Reticle ring",
		groupId: hud.id,
		stroke: { ...strokeOf(`${WIRE}8c`, 1.5), dashLength: 2, dashGap: 10, cap: "butt" },
		effects: [{ ...newEffect("flow"), amount: 3 }],
	});
	const crosshairs = [
		[
			[faceMiddle[0] - 290, faceMiddle[1]],
			[faceMiddle[0] - 250, faceMiddle[1]],
		],
		[
			[faceMiddle[0] + 250, faceMiddle[1]],
			[faceMiddle[0] + 290, faceMiddle[1]],
		],
		[
			[faceMiddle[0], faceMiddle[1] - 290],
			[faceMiddle[0], faceMiddle[1] - 250],
		],
		[
			[faceMiddle[0], faceMiddle[1] + 250],
			[faceMiddle[0], faceMiddle[1] + 290],
		],
	].map((spots, i) =>
		polylineShape(spots as TVec[], false, {
			name: `Mark ${i + 1}`,
			groupId: hud.id,
			stroke: strokeOf(`${ICE}cc`, 2),
			glow: { enabled: true, color: WIRE, radius: 8, strength: 1 },
		}),
	);

	// Light caught in the eyes, and sparks on the mesh that flare one after another.
	const flare = (shape: TShape, moment: number, length: number) => {
		for (const property of ["transform.scaleX", "transform.scaleY"]) {
			tracks.push({
				id: newId(),
				shapeId: shape.id,
				property,
				keys: [
					{ id: newId(), time: Math.max(moment - 0.3, 0), value: 0, ease: "backOut" },
					{ id: newId(), time: moment, value: 1, ease: "easeIn" },
					{ id: newId(), time: Math.min(moment + length, LOOP), value: 0, ease: "linear" },
				],
			});
		}
	};
	const sparkAt = (at: TVec, size: number, name: string) =>
		polygonShape(
			at[0],
			at[1],
			size,
			size,
			{ cornerCount: 4, innerRadiusShare: 0.22, hasSpokes: false },
			{
				name,
				fill: { kind: "solid", color: "#ffffff" },
				stroke: { ...STROKE, enabled: false },
				glow: { enabled: true, color: WIRE, radius: 12, strength: 1.8 },
			},
		);
	const glints = EYES.map((eye, i) => {
		const glint = sparkAt(
			[(eye.cx + 0.006) * WIDTH, (eye.cy - 0.002) * HEIGHT],
			9,
			`Eye glint ${i + 1}`,
		);
		flare(glint, 1.6 + i * 0.12, 1.4);

		return glint;
	});
	const sparkle = randomFrom(31);
	const sparks = Array.from({ length: 9 }, (_, i) => {
		const point = points[Math.floor(sparkle() * points.length)];
		const spark = sparkAt([point.x, point.y], 10 + sparkle() * 8, `Spark ${i + 1}`);
		flare(spark, 0.4 + (i * (LOOP - 1)) / 9, 0.8);

		return spark;
	});

	const sparksGroup = makeGroup("Sparks");

	for (const spark of [...glints, ...sparks]) {
		spark.groupId = sparksGroup.id;
	}

	const portrait = makeGroup("Portrait");
	facets.groupId = portrait.id;
	wires.groupId = portrait.id;
	const scan = makeGroup("Scan");

	for (const part of [litWires, glowBand, scanLine]) {
		part.groupId = scan.id;
	}

	return newDoc({
		name: "Mona Lisa",
		width: WIDTH,
		height: HEIGHT,
		background: {
			color: NIGHT,
			isTransparent: false,
			pattern: "dots",
			patternColor: `${WIRE}1f`,
			patternSize: 24,
			patternLineWidth: 0.8,
		},
		shapes: [
			facets,
			wires,
			litWires,
			glowBand,
			scanLine,
			...brackets,
			ticks,
			reticleInner,
			reticle,
			...crosshairs,
			...glints,
			...sparks,
		],
		groups: [portrait, scan, hud, sparksGroup],
		animation: { duration: LOOP, framesPerSecond: 24, tracks },
		palette: [ICE, WIRE, "#3f9ad6", "#1f6aae", "#113e78", "#0a1d47", NIGHT, "#ffffff"],
	});
};
