import { TAU, type TVec } from "#/lib/math";

import { newEffect } from "../animation/effects";
import { newId } from "../ids";
import {
	ellipseShape,
	makeEdge,
	makePoint,
	newDoc,
	newShape,
	polygonShape,
	polylineShape,
} from "../makers";
import { shadeFacets } from "../operations";
import { type TDoc } from "../schema";
import { type TTrack } from "../schema/animation";

const MINT = "#2ff0b4";
const AMBER = "#ffb224";
const VIOLET = "#8b5cff";

/** A cut gem turning in the light: surfaces shaded as facets, glows, effects and a few keyframes. */
export const createPrismDoc = (): TDoc => {
	const cx = 256;
	const cy = 236;
	const at = (x: number, y: number): TVec => [cx + x, cy + y];

	// The gem: a table on top, a girdle across the middle, a point below.
	const table = [-66, -22, 22, 66].map((x) => makePoint(at(x, -84)));
	const girdle = [-116, -60, 0, 60, 116].map((x) => makePoint(at(x, -30)));
	const culet = makePoint(at(0, 118));
	const edges = [
		makeEdge(table[0].id, table[1].id),
		makeEdge(table[1].id, table[2].id),
		makeEdge(table[2].id, table[3].id),
		makeEdge(girdle[0].id, table[0].id),
		makeEdge(table[3].id, girdle[4].id),
		...[0, 1, 2, 3].map((i) => makeEdge(girdle[i].id, girdle[i + 1].id)),
		makeEdge(table[0].id, girdle[1].id),
		makeEdge(table[1].id, girdle[1].id),
		makeEdge(table[1].id, girdle[2].id),
		makeEdge(table[2].id, girdle[2].id),
		makeEdge(table[2].id, girdle[3].id),
		makeEdge(table[3].id, girdle[3].id),
		...girdle.map((point) => makeEdge(point.id, culet.id)),
	];
	const gem = newShape({
		name: "Gem",
		points: [...table, ...girdle, culet],
		edges,
		origin: at(0, 10),
		stroke: {
			enabled: true,
			paint: { kind: "solid", color: "#b9fff0" },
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
		glow: { enabled: true, color: null, radius: 18, strength: 0.9 },
		effects: [
			{ ...newEffect("float"), amount: 5, angle: 90 },
			{ ...newEffect("hue"), amount: 1 },
		],
	});
	shadeFacets(gem, { color: "#12b88a", lightAngle: -120, contrast: 0.42, variation: 0.5 });

	// A ring of dashes turning behind it.
	const ring = ellipseShape(cx, cy + 10, 168, 168, {
		name: "Ring",
		stroke: {
			enabled: true,
			paint: { kind: "solid", color: `${VIOLET}cc` },
			width: 2,
			cap: "butt",
			join: "round",
			dashLength: 3,
			dashGap: 11,
			dashOffset: 0,
			trimStart: 0,
			trimEnd: 1,
			widthProfile: [],
		},
		glow: { enabled: true, color: null, radius: 8, strength: 0.8 },
		effects: [{ ...newEffect("flow"), amount: 4 }],
	});

	// A halftone disc: dots that shrink towards the top.
	const disc = ellipseShape(cx, cy + 10, 140, 140, {
		name: "Halftone",
		stroke: { ...ring.stroke, enabled: false },
		fill: {
			kind: "dots",
			color: `${VIOLET}66`,
			backgroundColor: null,
			dotSpacing: 9,
			dotSizeShare: 0.75,
			dotSizeShareAtEnd: 0,
			fadeAngle: -90,
			gridAngle: 45,
			span: "shape",
		},
	});

	// A line that keeps drawing itself under the gem.
	const wave: TVec[] = [];

	for (let i = 0; i <= 24; i++) {
		const x = 56 + (400 * i) / 24;
		const swell = Math.sin((i / 24) * Math.PI);
		wave.push([x, 420 + Math.sin((i / 24) * TAU * 3) * 22 * swell]);
	}

	const signal = polylineShape(wave, false, {
		name: "Signal",
		stroke: {
			enabled: true,
			paint: {
				kind: "linear",
				stops: [
					{ offset: 0, color: MINT },
					{ offset: 1, color: AMBER },
				],
				gradientAngle: 0,
				span: "shape",
			},
			width: 2.5,
			cap: "round",
			join: "round",
			dashLength: 0,
			dashGap: 0,
			dashOffset: 0,
			trimStart: 0,
			trimEnd: 1,
			widthProfile: [],
		},
		glow: { enabled: true, color: null, radius: 10, strength: 1 },
		dots: { enabled: true, placement: "lineEnds", shape: "circle", size: 7, color: AMBER },
		effects: [{ ...newEffect("travel"), amount: 0.45 }],
	});

	for (const point of signal.points) {
		// Smooth corners, the quick way: handles along the line through each point's neighbours.
		const i = signal.points.indexOf(point);
		const before = signal.points[i - 1];
		const after = signal.points[i + 1];

		if (!before || !after) {
			continue;
		}

		const along: TVec = [(after.x - before.x) / 6, (after.y - before.y) / 6];
		signal.edges[i - 1].handleB = [-along[0], -along[1]];
		signal.edges[i].handleA = along;
	}

	// Sparks that twinkle by keyframes, each at its own moment.
	const tracks: TTrack[] = [];
	const sparks = [
		{ x: -150, y: -110, size: 13, at: 0.2 },
		{ x: 158, y: -64, size: 9, at: 0.9 },
		{ x: 132, y: 96, size: 11, at: 1.5 },
		{ x: -128, y: 74, size: 7, at: 2.3 },
	].map(({ x, y, size, at: moment }, i) => {
		const spark = polygonShape(
			cx + x,
			cy + y,
			size,
			size,
			{ cornerCount: 4, innerRadiusShare: 0.28, hasSpokes: false },
			{
				name: `Spark ${i + 1}`,
				fill: { kind: "solid", color: "#ffffff" },
				stroke: { ...ring.stroke, enabled: false },
				glow: { enabled: true, color: AMBER, radius: 10, strength: 1.6 },
			},
		);

		for (const property of ["transform.scaleX", "transform.scaleY"]) {
			tracks.push({
				id: newId(),
				shapeId: spark.id,
				property,
				keys: [
					{ id: newId(), time: Math.max(moment - 0.35, 0), value: 0, ease: "backOut" },
					{ id: newId(), time: moment, value: 1, ease: "easeIn" },
					{ id: newId(), time: moment + 0.5, value: 0, ease: "linear" },
				],
			});
		}

		tracks.push({
			id: newId(),
			shapeId: spark.id,
			property: "transform.rotation",
			keys: [
				{ id: newId(), time: Math.max(moment - 0.35, 0), value: -45, ease: "easeOut" },
				{ id: newId(), time: moment + 0.5, value: 45, ease: "linear" },
			],
		});

		return spark;
	});

	return newDoc({
		name: "Prism",
		width: 512,
		height: 512,
		background: {
			color: "#07080b",
			isTransparent: false,
			pattern: "dots",
			patternColor: "#2ff0b426",
			patternSize: 16,
			patternLineWidth: 0.8,
		},
		shapes: [disc, ring, gem, signal, ...sparks],
		animation: { duration: 3, framesPerSecond: 24, tracks },
		palette: [MINT, "#12b88a", "#b9fff0", AMBER, VIOLET, "#ff4d3d", "#ffffff", "#07080b"],
	});
};
