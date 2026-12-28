import { degToRad, seededRandom, type TVec } from "#/lib/math";

import { newEffect } from "../animation/effects";
import { newId } from "../ids";
import {
	ellipseShape,
	makeEdge,
	makeGroup,
	makePoint,
	newDoc,
	newShape,
	polylineShape,
} from "../makers";
import type { TDoc } from "../schema";
import type { TTrack } from "../schema/animation";
import { FacetsSchema } from "../schema/look";
import type { TPaint } from "../schema/paint";
import { FollowSchema, type TEdge, type TPoint, TrailSchema, type TShape } from "../schema/shape";

/** The loop in seconds, and how many times the light goes through in it. */
const DURATION = 4;
const LAPS = 2;
/** How much the front of the glass hides of what's inside it, as the last two digits of a color. */
const FRONT_ALPHA = "47";
const WIDTH = 768;
const HEIGHT = 432;
/** The colours white light comes apart into, from the least bent to the most. */
const BANDS = ["#ff3b4e", "#ff8a3d", "#ffd93d", "#3ddc84", "#3d9bff", "#9b5cff"];
/** How much the glass bends the least and the most bent colour: far more apart than real glass, to open the fan. */
const BEND = [1.36, 1.62];
const NAMES = ["Red", "Orange", "Yellow", "Green", "Blue", "Violet"];
/** How many rows of facets each glass has, and how large a cell of the wall behind is. */
const ROWS = 6;
const WALL_CELL = 56;

const add = (a: TVec, b: TVec, scale = 1): TVec => [a[0] + b[0] * scale, a[1] + b[1] * scale];
const between = (a: TVec, b: TVec, share: number): TVec =>
	add(a, [b[0] - a[0], b[1] - a[1]], share);
const unit = (v: TVec): TVec => {
	const length = Math.hypot(v[0], v[1]) || 1;

	return [v[0] / length, v[1] / length];
};
const distance = (a: TVec, b: TVec) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const dot = (a: TVec, b: TVec) => a[0] * b[0] + a[1] * b[1];

/** Which way light goes on after crossing into something that bends it `ratio` times as much: Snell's law. */
const refract = (going: TVec, normal: TVec, ratio: number): TVec => {
	// The normal is taken as facing the light.
	const facing: TVec = dot(going, normal) > 0 ? [-normal[0], -normal[1]] : normal;
	const cos = -dot(going, facing);
	const inside = 1 - ratio * ratio * (1 - cos * cos);

	return unit(
		add([going[0] * ratio, going[1] * ratio], facing, ratio * cos - Math.sqrt(Math.max(inside, 0))),
	);
};

/** Where a ray from `from` going `going` meets the line through `a` and `b`. */
const meet = (from: TVec, going: TVec, a: TVec, b: TVec): TVec => {
	const along: TVec = [b[0] - a[0], b[1] - a[1]];
	const cross = going[0] * along[1] - going[1] * along[0];
	const t = ((a[0] - from[0]) * along[1] - (a[1] - from[1]) * along[0]) / cross;

	return add(from, going, t);
};

const noStroke: TShape["stroke"] = {
	enabled: false,
	paint: { kind: "solid", color: "#ffffff" },
	width: 1,
	cap: "round",
	join: "round",
	dashLength: 0,
	dashGap: 0,
	dashOffset: 0,
	trimStart: 0,
	trimEnd: 1,
	widthProfile: [],
};

/** A colour that fades along a line across the shape's points: from `from` to `to`, as places on the page. */
const fading = (
	points: TVec[],
	from: TVec,
	to: TVec,
	color: string,
	alphas: [number, number],
): TPaint => {
	const xs = points.map((point) => point[0]);
	const ys = points.map((point) => point[1]);
	const [left, top] = [Math.min(...xs), Math.min(...ys)];
	const [width, height] = [Math.max(...xs) - left || 1, Math.max(...ys) - top || 1];
	const share = (point: TVec): TVec => [(point[0] - left) / width, (point[1] - top) / height];
	const hex = (alpha: number) =>
		Math.round(alpha * 255)
			.toString(16)
			.padStart(2, "0");

	return {
		kind: "linear",
		stops: [
			{ offset: 0, color: `${color}${hex(alphas[0])}` },
			{ offset: 1, color: `${color}${hex(alphas[1])}` },
		],
		gradientAngle: 0,
		gradientLine: [share(from), share(to)],
		span: "shape",
	};
};

/**
 * White light taken apart and put together again, as in the old experiment with two prisms.
 * A beam enters a block of facets, each colour is turned by its own amount going in and again
 * coming out (`refract()`, Snell's law), so the colours leave as one fan that starts exactly
 * on the glass; a second block, the first turned half round, gathers the fan into one white
 * beam that goes on the way the first came (the gathering is drawn, not worked out: a real
 * pair sends the colours on side by side). A spark
 * rides each stretch (white in, one per colour across, white out), handing over at the glass,
 * and every spark is a light of both blocks and of the faceted wall behind, which take its
 * colour as it passes. Only the sparks move, and fade where they are one light.
 */
export const createSpectrumDoc = (): TDoc => {
	// In the layers, what belongs together is kept together, the lights first of all.
	const groups = {
		lights: makeGroup("Lights"),
		paths: makeGroup("Paths of the lights"),
		glints: makeGroup("Glints"),
		inGlass: makeGroup("Light in the glass"),
		fronts: makeGroup("Front of the glass"),
		glass: makeGroup("Glass"),
		rainbow: makeGroup("Rainbow"),
		beams: makeGroup("Beams"),
	};
	const random = seededRandom(5);
	const strayed = (at: TVec, stray: number): TVec => [
		at[0] + (random() - 0.5) * 2 * stray,
		at[1] + (random() - 0.5) * 2 * stray,
	];
	const normalOf = (a: TVec, b: TVec): TVec => unit([b[1] - a[1], a[0] - b[0]]);

	/** A block of glass: a triangle cut into rows of small facets, and its edge. */
	const glassOf = (
		name: string,
		groupId: string,
		[a, b, c]: [TVec, TVec, TVec],
		lightIds: string[],
	) => {
		const grid: TPoint[][] = [];

		for (let i = 0; i <= ROWS; i++) {
			grid.push([]);

			for (let j = 0; j <= ROWS - i; j++) {
				const at = add(between(a, b, i / ROWS), [c[0] - a[0], c[1] - a[1]], j / ROWS);
				// Those inside stray a little, so the facets differ; the three faces stay straight.
				const isOnFace = i === 0 || j === 0 || i + j === ROWS;
				grid[i].push(makePoint(strayed(at, isOnFace ? 0 : 7)));
			}
		}

		const edges: TEdge[] = [];

		for (let i = 0; i < ROWS; i++) {
			for (let j = 0; j < ROWS - i; j++) {
				edges.push(
					makeEdge(grid[i][j].id, grid[i + 1][j].id),
					makeEdge(grid[i][j].id, grid[i][j + 1].id),
					makeEdge(grid[i + 1][j].id, grid[i][j + 1].id),
				);
			}
		}

		const middle: TVec = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
		const facets = newShape({
			name: `${name} facets`,
			groupId,
			points: grid.flat(),
			edges,
			origin: middle,
			fill: { kind: "solid", color: "#263352" },
			stroke: {
				...noStroke,
				enabled: true,
				paint: { kind: "solid", color: "#b8cbff3d" },
				width: 1,
			},
			facets: FacetsSchema.parse({
				enabled: true,
				lightIds,
				lightReach: 170,
				lightTint: 0.9,
				contrast: 0.42,
				variation: 0.34,
				focus: 0.2,
			}),
		});
		// The glass has a front too, drawn over the lights: the same facets as a see-through
		// tint, so a light crossing the glass is seen through it, dimmed and cut by the facets'
		// lines, and not as something passing over it.
		const front = newShape({
			name: `${name} front`,
			groupId: groups.fronts.id,
			// The same points and edges, by the same ids, so the two can't come apart.
			points: facets.points,
			edges: facets.edges,
			origin: middle,
			fill: { kind: "solid", color: `#263352${FRONT_ALPHA}` },
			stroke: facets.stroke,
		});
		const rim = polylineShape([a, b, c], true, {
			name: `${name} edge`,
			groupId: groups.fronts.id,
			stroke: { ...noStroke, enabled: true, paint: { kind: "solid", color: "#dfe8ff" }, width: 2 },
			glow: { enabled: true, color: "#8fb0ff", radius: 10, strength: 0.6 },
		});

		return { back: facets, front: [front, rim] };
	};

	// The first glass stands on its base, leaning a little; the second hangs point down.
	const pivot: TVec = [206, 250];
	const turned = (point: TVec): TVec => {
		const angle = degToRad(-6);
		const [x, y] = [point[0] - pivot[0], point[1] - pivot[1]];

		return [
			pivot[0] + x * Math.cos(angle) - y * Math.sin(angle),
			pivot[1] + x * Math.sin(angle) + y * Math.cos(angle),
		];
	};
	const top = turned([206, 96]);
	const left = turned([78, 330]);
	const right = turned([334, 330]);
	// The second is the first turned half round about a place between them, so each of its
	// faces lies parallel to one of the first's, as a matched pair is set.
	const halfRound = (point: TVec): TVec => [2 * 408 - point[0], 2 * 232 - point[1]];
	const second: [TVec, TVec, TVec] = [halfRound(right), halfRound(top), halfRound(left)];

	// The beam comes up from the lower left onto the left face, at the angle that sends it
	// across the glass and out through the middle of the right face.
	const entry = between(top, left, 0.5);
	const coming: TVec = [Math.cos(degToRad(-24)), Math.sin(degToRad(-24))];
	/** A colour's way on: where it leaves the first glass, and where it meets the second. */
	const through = (bend: number) => {
		const inGlass = refract(coming, normalOf(top, left), 1 / bend);
		const exit = meet(entry, inGlass, top, right);
		const leaving = refract(inGlass, normalOf(top, right), bend);

		return { exit, landing: meet(exit, leaving, second[0], second[1]) };
	};
	const bendAt = (share: number) => BEND[0] + (BEND[1] - BEND[0]) * share;
	// The fan is cut into bands that touch: band i lies between edges i and i + 1.
	const fanEdges = Array.from({ length: BANDS.length + 1 }, (_, i) =>
		through(bendAt(i / BANDS.length)),
	);
	// The second glass sends them all to one place on its far face, and on as one beam.
	// A matched pair sends the light on the way it came.
	const gathered = between(second[2], second[1], 0.55);
	const going = coming;
	// Light is slower in glass: each colour takes as long through a glass as across the gap
	// (`byPoints`), and the white light keeps the pace the colours have in the air, on ways
	// long enough for that which run off the page.
	const gap = distance(through(bendAt(0.5)).exit, through(bendAt(0.5)).landing);
	const source = add(entry, coming, -3 * gap);
	const end = add(gathered, going, 3 * gap);

	const strip = (
		name: string,
		from: TVec,
		to: TVec,
		alphas: [number, number],
		width = 7,
		glowStrength = 1.1,
	) => {
		const along = unit([to[0] - from[0], to[1] - from[1]]);
		const half: TVec = [(-along[1] * width) / 2, (along[0] * width) / 2];
		const corners = [add(from, half), add(to, half), add(to, half, -1), add(from, half, -1)];

		return polylineShape(corners, true, {
			name,
			groupId: groups.beams.id,
			fill: fading(corners, from, to, "#ffffff", alphas),
			stroke: noStroke,
			glow: { enabled: glowStrength > 0, color: "#ffffff", radius: 16, strength: glowStrength },
		});
	};
	const beamIn = strip("Beam in", source, entry, [1, 1]);
	const beamOut = strip("Beam out", gathered, end, [1, 1]);
	// Glass sends a little of the light back off its face, at the angle it came in by.
	const faceNormal = normalOf(top, left);
	const bounced = add(coming, faceNormal, -2 * dot(coming, faceNormal));
	const reflection = strip("Reflection", entry, add(entry, bounced, 150), [0.55, 0], 3, 0.5);

	/** Light inside a glass: a wedge between one place on a face and a stretch of another. */
	const wedge = (
		name: string,
		tip: TVec,
		a: TVec,
		b: TVec,
		color: string,
		alphas: [number, number],
	) => {
		const corners = [tip, a, b];

		return polylineShape(corners, true, {
			name,
			groupId: groups.inGlass.id,
			fill: fading(corners, tip, between(a, b, 0.5), color, alphas),
			stroke: noStroke,
			blend: "add",
		});
	};
	const inside = BANDS.flatMap((color, i) => {
		const [a, b] = [fanEdges[i], fanEdges[i + 1]];

		return [
			// Coming apart: its colour shows only towards where it leaves.
			wedge(`${NAMES[i]} splitting`, entry, a.exit, b.exit, color, [0, 0.75]),
			// Coming together: the colour where it lands, gone where they are one again.
			wedge(`${NAMES[i]} gathering`, gathered, a.landing, b.landing, color, [0, 0.7]),
		];
	});
	// The beam itself inside the first glass: as wide as it came in, measured along the face,
	// spreading to where the colours leave, and still white for most of the way.
	const alongFace = unit([left[0] - top[0], left[1] - top[1]]);
	const core = [
		add(entry, alongFace, -5),
		fanEdges[0].exit,
		fanEdges[BANDS.length].exit,
		add(entry, alongFace, 5),
	];
	const beamInGlass = polylineShape(core, true, {
		name: "Beam in the glass",
		groupId: groups.inGlass.id,
		fill: fading(core, entry, between(core[1], core[2], 0.5), "#ffffff", [0.75, 0.2]),
		stroke: noStroke,
		blend: "add",
	});
	const bands = BANDS.map((color, i) => {
		const [a, b] = [fanEdges[i], fanEdges[i + 1]];
		const corners = [a.exit, a.landing, b.landing, b.exit];

		return polylineShape(corners, true, {
			name: `${NAMES[i]} band`,
			groupId: groups.rainbow.id,
			// A fan thins as it widens: fainter where it lands than where it leaves.
			fill: fading(
				corners,
				between(a.exit, b.exit, 0.5),
				between(a.landing, b.landing, 0.5),
				color,
				[1, 0.6],
			),
			stroke: noStroke,
			glow: { enabled: true, color, radius: 12, strength: 0.6 },
		});
	});

	// What the sparks ride, not drawn: the beams, and each colour's way through both glasses.
	const pathOf = (name: string, ...along: TVec[]) =>
		polylineShape(along, false, {
			name,
			groupId: groups.paths.id,
			stroke: noStroke,
			isHidden: true,
		});
	const pathIn = pathOf("White path in", source, entry);
	const pathOut = pathOf("White path out", gathered, end);
	const middles = BANDS.map((_, i) => {
		const one = through(bendAt((i + 0.5) / BANDS.length));

		// Each colour's way starts where the white light goes in and ends where it comes out
		// whole, so the light is seen crossing both glasses instead of jumping over them.
		return pathOf(`${NAMES[i]} path`, entry, one.exit, one.landing, gathered);
	});
	const spark = (
		name: string,
		color: string,
		line: TShape,
		radius: number,
		pace: "even" | "byPoints",
	) =>
		ellipseShape(entry[0], entry[1], radius, radius, {
			name,
			groupId: groups.lights.id,
			fill: { kind: "solid", color },
			stroke: noStroke,
			glow: { enabled: true, color, radius: 18, strength: 1.8 },
			follow: FollowSchema.parse({
				lineId: line.id,
				lapCount: LAPS,
				pace,
				trail: TrailSchema.parse({
					enabled: true,
					length: 44,
					width: radius * 1.6,
					color,
					glowRadius: 8,
					blend: "add",
				}),
			}),
		});
	// All three stretches take the same time, so the white light reaches the first glass just
	// as the colours set off from that spot, and they meet again just as the white leaves.
	const sparks = [
		spark("White light in", "#ffffff", pathIn, 5, "even"),
		...middles.map((path, i) => spark(`${NAMES[i]} light`, BANDS[i], path, 4.5, "byPoints")),
		spark("White light out", "#ffffff", pathOut, 5, "even"),
	];
	const lightIds = sparks.map((one) => one.id);
	// Where the colours are still one light, at either end of their way, each gives a share of
	// it (a faded light shines that much less), so the light neither jumps as it comes apart
	// nor as it comes together: each grows to its own across the first glass and wanes across
	// the second.
	const share = 1 / BANDS.length;
	const lapSeconds = DURATION / LAPS;
	const tracks: TTrack[] = middles.map((_, i) => {
		const laps = Array.from({ length: LAPS }, (_, lap) => lap * lapSeconds);
		const key = (time: number, value: number) => ({
			id: newId(),
			time,
			value,
			ease: "linear" as const,
		});

		return {
			id: newId(),
			shapeId: sparks[i + 1].id,
			property: "opacity",
			keys: [
				...laps.flatMap((from) => [
					key(from, share),
					// A third of a lap in the first glass, a third across, a third in the second.
					key(from + lapSeconds / 3, 1),
					key(from + (lapSeconds * 2) / 3, 1),
				]),
				key(DURATION, share),
			],
		};
	});

	// The reflection flares as each white light strikes the glass and dies down after, so it
	// reads as light thrown back by that strike and not as a stray line.
	tracks.push({
		id: newId(),
		shapeId: reflection.id,
		property: "opacity",
		keys: [
			...Array.from({ length: LAPS }, (_, lap) => lap * lapSeconds).flatMap((from) => [
				{ id: newId(), time: from, value: 1, ease: "easeOut" as const },
				{ id: newId(), time: from + lapSeconds * 0.35, value: 0.15, ease: "linear" as const },
				{ id: newId(), time: from + lapSeconds * 0.93, value: 0.15, ease: "easeIn" as const },
			]),
			{ id: newId(), time: DURATION, value: 1, ease: "linear" as const },
		],
	});

	// A glint where the light goes in and where it comes out whole, beating with the sparks.
	const glints = [entry, gathered].map((at, i) =>
		ellipseShape(at[0], at[1], 5, 5, {
			name: i === 0 ? "Glint in" : "Glint out",
			groupId: groups.glints.id,
			fill: { kind: "solid", color: "#ffffff" },
			stroke: noStroke,
			glow: { enabled: true, color: "#ffffff", radius: 22, strength: 2 },
			// Only where the light goes in does it beat; where it leaves it's steady.
			effects: i === 0 ? [{ ...newEffect("pulse"), amount: 0.5, cycleCount: LAPS }] : [],
		}),
	);

	// The wall behind: facets too, nearly black until a spark passes.
	const columns = Math.ceil((WIDTH + 80) / WALL_CELL);
	const rows = Math.ceil((HEIGHT + 80) / WALL_CELL);
	const wallPoints: TPoint[][] = [];

	for (let row = 0; row <= rows; row++) {
		wallPoints.push([]);

		for (let column = 0; column <= columns; column++) {
			const isOnEdge = row % rows === 0 || column % columns === 0;
			// Every other row is shifted half a cell: triangles, not squares cut in two.
			const shift = row % 2 === 1 && !isOnEdge ? WALL_CELL / 2 : 0;
			wallPoints[row].push(
				makePoint(
					strayed(
						[-40 + column * WALL_CELL + shift, -40 + row * WALL_CELL],
						isOnEdge ? 0 : WALL_CELL * 0.24,
					),
				),
			);
		}
	}

	const wallEdges: TEdge[] = [];

	for (let row = 0; row <= rows; row++) {
		for (let column = 0; column <= columns; column++) {
			const here = wallPoints[row][column];

			if (column < columns) {
				wallEdges.push(makeEdge(here.id, wallPoints[row][column + 1].id));
			}

			if (row < rows) {
				wallEdges.push(makeEdge(here.id, wallPoints[row + 1][column].id));

				// The diagonal leans the way that row's shift leaves the shorter one.
				if (row % 2 === 0 && column < columns) {
					wallEdges.push(makeEdge(here.id, wallPoints[row + 1][column + 1].id));
				} else if (row % 2 === 1 && column > 0) {
					wallEdges.push(makeEdge(here.id, wallPoints[row + 1][column - 1].id));
				}
			}
		}
	}

	const wall = newShape({
		name: "Wall",
		points: wallPoints.flat(),
		edges: wallEdges,
		origin: [WIDTH / 2, HEIGHT / 2],
		fill: { kind: "solid", color: "#0d1120" },
		stroke: { ...noStroke, enabled: true, paint: { kind: "solid", color: "#05060a" }, width: 1 },
		isLocked: true,
		facets: FacetsSchema.parse({
			enabled: true,
			lightIds,
			lightReach: 150,
			lightTint: 0.8,
			contrast: 0.1,
			variation: 0.5,
			focus: 0.55,
		}),
	});

	const glasses = [
		glassOf("Glass", groups.glass.id, [top, left, right], lightIds),
		glassOf("Second glass", groups.glass.id, second, lightIds),
	];

	return newDoc({
		name: "Spectrum",
		width: WIDTH,
		height: HEIGHT,
		background: {
			color: "#05060a",
			isTransparent: false,
			pattern: "none",
			patternColor: "#ffffff14",
			patternSize: 16,
			patternLineWidth: 1,
		},
		shapes: [
			wall,
			beamIn,
			beamOut,
			reflection,
			...bands,
			...glasses.map((glass) => glass.back),
			...inside,
			beamInGlass,
			pathIn,
			pathOut,
			...middles,
			...sparks,
			...glasses.flatMap((glass) => glass.front),
			...glints,
		],
		groups: Object.values(groups),
		animation: { duration: DURATION, framesPerSecond: 24, tracks },
		palette: ["#263352", "#ffffff", ...BANDS, "#0d1120", "#05060a"],
	});
};
