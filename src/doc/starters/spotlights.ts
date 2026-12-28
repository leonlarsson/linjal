import { seededRandom, type TVec } from "#/lib/math";

import { newId } from "../ids";
import {
	ellipseShape,
	makeEdge,
	makeGroup,
	makePoint,
	newDoc,
	newShape,
	polylineShape,
	rectShape,
} from "../makers";
import { type TDoc } from "../schema";
import { type TKeyframe, type TKeyValue, type TTrack } from "../schema/animation";
import { FacetsSchema, LightSchema } from "../schema/look";
import { type TEdge, type TPoint, type TShape } from "../schema/shape";

const WIDTH = 800;
const HEIGHT = 450;
/** The loop in seconds, and the beats in it: the speakers, the crowd and the floor lights keep them. */
const DURATION = 8;
const BEATS = 16;
const BEAT = DURATION / BEATS;

/** Where the back wall meets the stage floor, and where the floor ends at the stage's front. */
const FLOOR_TOP = 318;
const FLOOR_BOTTOM = 372;
const STAGE_BOTTOM = 398;
/** The truss the lamps hang from: its two rails. */
const TRUSS_TOP = 10;
const TRUSS_BOTTOM = 30;
/** The height a lamp's head turns at, and how far below that its lens is. */
const PIVOT_Y = 56;
const LENS_DROP = 19;
/** How far a lamp's light reaches, and its beam with it. */
const REACH = 520;

const ROSE = "#ff3d81";
const ICE = "#2fe0ff";
const AMBER = "#ffc53d";
const VIOLET = "#9b5cff";
const MINT = "#3ddc84";

const DARK = "#07080e";
const METAL = "#141826";
const RIM = "#39415f";

/**
 * The lamps on the truss: where each hangs, the colours it goes through, how far it swings
 * to either side, how wide its cone opens at its narrowest and widest, how far into its
 * swing it is when the loop starts, and how many times it swings across in a loop (an even
 * number, so the loop ends where it began; the inner lamps swing more often, so the four
 * never line up for long).
 */
const LAMPS = [
	{
		name: "Left",
		x: 150,
		colors: [ROSE, VIOLET, ICE],
		swing: 32,
		widths: [20, 46],
		lead: 0,
		swings: 4,
	},
	{
		name: "Inner left",
		x: 316,
		colors: [ICE, MINT, AMBER],
		swing: -24,
		widths: [42, 18],
		lead: 2,
		swings: 6,
	},
	{
		name: "Inner right",
		x: 484,
		colors: [AMBER, ROSE, VIOLET],
		swing: 24,
		widths: [18, 42],
		lead: 1,
		swings: 6,
	},
	{
		name: "Right",
		x: 650,
		colors: [VIOLET, ICE, ROSE],
		swing: -32,
		widths: [46, 20],
		lead: 3,
		swings: 4,
	},
];

/** The lights on the floor, which shine up the wall and flash on the beat. */
const FLOOR_LIGHTS = [
	{ name: "Left", x: 226, lean: 14, colors: [VIOLET, AMBER, MINT, ROSE] },
	{ name: "Right", x: 574, lean: -14, colors: [MINT, ROSE, VIOLET, AMBER] },
];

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
const line = (color: string, width: number): TShape["stroke"] => ({
	...noStroke,
	enabled: true,
	paint: { kind: "solid", color },
	width,
});
const solid = (color: string) => ({ kind: "solid" as const, color });

/** Keyframes that step through `values` evenly over the loop and end where they began. */
const keysOf = <T extends TKeyValue>(
	values: T[],
	lead = 0,
	ease: TKeyframe["ease"] = "easeInOut",
): TTrack["keys"] =>
	Array.from({ length: values.length + 1 }, (_, i) => ({
		id: newId(),
		time: (i * DURATION) / values.length,
		// The loop starts `lead` steps in.
		value: values[(i + lead) % values.length],
		ease,
	}));

/** Keyframes that go to `high` on every beat and settle back to `low` before the next. */
const onTheBeat = (low: number, high: number, offset = 0): TTrack["keys"] =>
	Array.from({ length: BEATS + 1 }, (_, beat) => [
		{
			id: newId(),
			time: beat * BEAT,
			value: (beat + offset) % 2 === 0 ? high : low + (high - low) * 0.55,
			ease: "easeOut" as const,
		},
		...(beat < BEATS
			? [{ id: newId(), time: (beat + 0.6) * BEAT, value: low, ease: "easeIn" as const }]
			: []),
	]).flat();

/**
 * A mesh of triangles over a box: rows of points, every other row half a cell along, each
 * straying a little. Its top and bottom rows stay level; its sides are ragged, so the box is
 * given wider than what's to be covered.
 */
const meshOf = (
	box: { x: number; y: number; width: number; height: number },
	side: number,
	rowHeight: number,
	stray: number,
	random: () => number,
) => {
	const columns = Math.ceil(box.width / side) + 1;
	const rows = Math.max(Math.round(box.height / rowHeight), 1);
	const grid: TPoint[][] = [];

	for (let row = 0; row <= rows; row++) {
		grid.push([]);

		for (let column = 0; column <= columns; column++) {
			const x = (column - (row % 2 === 1 ? 0.5 : 0)) * side;
			const isEdge = row === 0 || row === rows;
			const at: TVec = [
				box.x + x + (random() - 0.5) * 2 * stray,
				box.y + (row * box.height) / rows + (isEdge ? 0 : (random() - 0.5) * 2 * stray * 0.6),
			];
			grid[row].push(makePoint(at));
		}
	}

	const edges: TEdge[] = [];

	for (let row = 0; row <= rows; row++) {
		for (let column = 0; column <= columns; column++) {
			const here = grid[row][column];

			if (column < columns) {
				edges.push(makeEdge(here.id, grid[row][column + 1].id));
			}

			if (row < rows) {
				edges.push(makeEdge(here.id, grid[row + 1][column].id));
				// The other way down: to the right under a row that isn't shifted, to the left under one that is.
				const beside = row % 2 === 0 ? column + 1 : column - 1;

				if (beside >= 0 && beside <= columns) {
					edges.push(makeEdge(here.id, grid[row + 1][beside].id));
				}
			}
		}
	}

	return { points: grid.flat(), edges };
};

/**
 * A row of a crowd as one outline: people side by side, each a pair of shoulders, a neck
 * and a head, some with an arm up. It runs off the bottom of the page.
 */
const crowdRow = (baseline: number, size: number, random: () => number): TVec[] => {
	const outline: TVec[] = [[-20, HEIGHT + 30]];
	let x = -20 - random() * size;

	while (x < WIDTH + 20) {
		const width = size * (0.9 + random() * 0.35);
		const tall = size * (0.1 + random() * 0.5);
		const shoulder = baseline - tall;
		const head = size * (0.27 + random() * 0.05);
		const middle = x + width / 2;
		const neck = head * 0.45;
		const top = shoulder - head * 2.1;
		outline.push([x, shoulder + size * 0.3], [x + width * 0.16, shoulder]);

		// An arm in the air, now and then, from the shoulder before the neck: it leans away
		// from the head, narrows to the wrist and ends in a hand.
		if (random() < 0.3) {
			const reach = size * (0.75 + random() * 0.45);
			const lean = -size * (0.14 + random() * 0.18);
			const from: TVec = [x + width * 0.26, shoulder];
			const far = Math.hypot(lean, reach);
			const along: TVec = [lean / far, -reach / far];
			const across: TVec = [-along[1], along[0]];
			const half = size * 0.065;
			const at = (up: number, side: number): TVec => [
				from[0] + along[0] * up + across[0] * side,
				from[1] + along[1] * up + across[1] * side,
			];
			outline.push(at(0, -half * 1.2), at(far * 0.82, -half * 0.8));

			for (let step = 0; step <= 5; step++) {
				const angle = (Math.PI * step) / 5;
				outline.push(at(far + Math.sin(angle) * half * 1.5, -Math.cos(angle) * half * 1.35));
			}

			outline.push(at(far * 0.82, half * 0.8), at(0, half * 1.2));
		}

		outline.push([middle - neck, shoulder - head * 0.1]);

		// The head, round from one side of the neck to the other.
		for (let step = 0; step <= 10; step++) {
			const angle = Math.PI * (0.72 + (1.56 * step) / 10);
			outline.push([middle + Math.cos(angle) * head, top + head - Math.sin(angle) * head * -1.08]);
		}

		outline.push([middle + neck, shoulder - head * 0.1], [x + width * 0.84, shoulder]);
		x += width;
	}

	outline.push([x, baseline + size * 0.3], [WIDTH + 20, HEIGHT + 30]);

	return outline;
};

/**
 * A night on stage: lamps on a truss sweep a faceted wall and the floor under it, over a
 * booth, two stacks of speakers and a crowd. Every lamp is a spotlight (`light.cone`) of
 * the wall and the floor. A lamp's head swings by keyframes of its rotation, which is what
 * turns its cone; the cone opens and narrows (`light.cone.width`), and the lens changes
 * colour (`fill`), which is the colour of its light and of its beam in the air
 * (`light.cone.beam`). The floor lights flash on the beat by their strength
 * (`light.strength`); the speakers and the crowd keep the same beat.
 */
export const createSpotlightsDoc = (): TDoc => {
	const random = seededRandom(11);
	const tracks: TTrack[] = [];
	const track = (shape: TShape, property: string, keys: TTrack["keys"]) =>
		tracks.push({ id: newId(), shapeId: shape.id, property, keys });
	const groups = {
		crowd: makeGroup("Crowd"),
		booth: makeGroup("Booth"),
		speakers: makeGroup("Speakers"),
		floorLights: makeGroup("Floor lights"),
		lamps: makeGroup("Lamps"),
		truss: makeGroup("Truss"),
		// What a group holds lies together in the order of the shapes, so the floor, far
		// below the stage's front, is by itself.
		stageFront: makeGroup("Stage front"),
	};
	const nested = [
		...LAMPS.map((lamp) => makeGroup(`${lamp.name} lamp`, { parentId: groups.lamps.id })),
		...FLOOR_LIGHTS.map((light) =>
			makeGroup(`${light.name} floor light`, { parentId: groups.floorLights.id }),
		),
		makeGroup("Left stack", { parentId: groups.speakers.id }),
		makeGroup("Right stack", { parentId: groups.speakers.id }),
	];
	const groupOf = (name: string) => nested.find((group) => group.name === name)?.id ?? null;

	// The lamps on the truss. Each is a clamp, a yoke that hangs from it, and a head that
	// turns in the yoke: a barrel, the dark mouth at its end, and the lens in the mouth,
	// which is the light. The three parts of the head turn about the same spot by the same keys.
	const lenses: TShape[] = [];
	const lampParts = LAMPS.flatMap((lamp) => {
		const groupId = groupOf(`${lamp.name} lamp`);
		const pivot: TVec = [lamp.x, PIVOT_Y];
		const lensY = PIVOT_Y + LENS_DROP;
		const clamp = rectShape(lamp.x - 7, TRUSS_BOTTOM - 2, 14, 8, {
			name: "Clamp",
			groupId,
			fill: solid(METAL),
			stroke: line(RIM, 1),
			cornerRadius: 2,
		});
		const yoke = polylineShape(
			[
				[lamp.x - 15, PIVOT_Y + 3],
				[lamp.x - 15, TRUSS_BOTTOM + 6],
				[lamp.x + 15, TRUSS_BOTTOM + 6],
				[lamp.x + 15, PIVOT_Y + 3],
			],
			false,
			{ name: "Yoke", groupId, stroke: { ...line(RIM, 4), join: "round" }, cornerRadius: 4 },
		);
		const barrel = polylineShape(
			[
				[lamp.x - 9, PIVOT_Y - 15],
				[lamp.x + 9, PIVOT_Y - 15],
				[lamp.x + 12, lensY],
				[lamp.x - 12, lensY],
			],
			true,
			{
				name: "Barrel",
				groupId,
				origin: pivot,
				fill: {
					kind: "linear",
					stops: [
						{ offset: 0, color: "#0c0f1a" },
						{ offset: 0.45, color: "#262d45" },
						{ offset: 1, color: "#0a0c15" },
					],
					gradientAngle: 0,
					span: "shape",
				},
				stroke: line(RIM, 1),
				cornerRadius: 4,
			},
		);
		const mouth = ellipseShape(lamp.x, lensY, 12, 4.5, {
			name: "Mouth",
			groupId,
			origin: pivot,
			fill: solid("#020308"),
			stroke: line("#4a5378", 1),
		});
		const lens = ellipseShape(lamp.x, lensY, 8.5, 2.8, {
			name: "Lens",
			groupId,
			origin: pivot,
			fill: solid(lamp.colors[0]),
			stroke: noStroke,
			glow: { enabled: true, color: lamp.colors[0], radius: 16, strength: 1.7 },
			light: LightSchema.parse({
				source: "middle",
				reach: REACH,
				// Down out of the barrel, on top of the head's own rotation.
				cone: { enabled: true, angle: 90, width: lamp.widths[0], beam: 0.5 },
			}),
		});
		const bolts = [-15, 15].map((side) =>
			ellipseShape(lamp.x + side, PIVOT_Y, 3, 3, {
				name: "Pivot",
				groupId,
				fill: solid("#4a5378"),
				stroke: noStroke,
			}),
		);
		const swings = Array.from({ length: lamp.swings }, (_, i) =>
			i % 2 === 0 ? lamp.swing : -lamp.swing,
		);

		for (const part of [barrel, mouth, lens]) {
			track(part, "transform.rotation", keysOf(swings, lamp.lead));
		}

		const widths = [lamp.widths[0], lamp.widths[1], lamp.widths[0], lamp.widths[1]];
		track(lens, "light.cone.width", keysOf(widths, lamp.lead + 1));
		track(lens, "fill", keysOf(lamp.colors.map(solid)));
		track(lens, "glow.color", keysOf(lamp.colors));
		lenses.push(lens);

		return [clamp, barrel, mouth, lens, yoke, ...bolts];
	});

	// The floor lights: a can on a foot at the back of the stage, shining up the wall. Their
	// colour steps on, and they flash with the beat.
	const floorLightParts = FLOOR_LIGHTS.flatMap((light, index) => {
		const groupId = groupOf(`${light.name} floor light`);
		const y = FLOOR_TOP + 4;
		const pivot: TVec = [light.x, y - 5];
		const foot = rectShape(light.x - 11, y, 22, 4, {
			name: "Foot",
			groupId,
			fill: solid(METAL),
			stroke: line(RIM, 1),
			cornerRadius: 1.5,
		});
		const can = polylineShape(
			[
				[light.x - 7, y - 1],
				[light.x + 7, y - 1],
				[light.x + 10, y - 17],
				[light.x - 10, y - 17],
			],
			true,
			{
				name: "Can",
				groupId,
				origin: pivot,
				fill: solid("#10131f"),
				stroke: line(RIM, 1),
				cornerRadius: 2,
			},
		);
		can.transform.rotation = light.lean;
		const lens = ellipseShape(light.x, y - 17, 8, 2.4, {
			name: "Lens",
			groupId,
			origin: pivot,
			fill: solid(light.colors[0]),
			stroke: noStroke,
			glow: { enabled: true, color: light.colors[0], radius: 12, strength: 1.4 },
			light: LightSchema.parse({
				source: "middle",
				reach: 330,
				// Up out of the can, which leans in towards the middle of the stage.
				cone: { enabled: true, angle: -90, width: 54, softness: 0.8, beam: 0.3 },
			}),
		});
		lens.transform.rotation = light.lean;
		track(lens, "light.strength", onTheBeat(0.3, 1, index));
		track(lens, "opacity", onTheBeat(0.55, 1, index));
		track(lens, "fill", keysOf(light.colors.map(solid), 0, "hold"));
		track(lens, "glow.color", keysOf(light.colors, 0, "hold"));
		lenses.push(lens);

		return [foot, can, lens];
	});
	const lightIds = lenses.map((lens) => lens.id);

	// The wall at the back: one mesh, nearly black until a lamp is on it.
	const wall = newShape({
		name: "Back wall",
		...meshOf({ x: -30, y: -8, width: WIDTH + 60, height: FLOOR_TOP + 8 }, 26, 22.5, 5, random),
		origin: [WIDTH / 2, FLOOR_TOP / 2],
		fill: solid("#1c2238"),
		stroke: line("#0a0d18", 1),
		isLocked: true,
		facets: FacetsSchema.parse({
			enabled: true,
			lightIds,
			lightTint: 0.92,
			contrast: 0.5,
			variation: 0.22,
			focus: 0.05,
		}),
	});
	// The floor: wider facets, seen from low down, which the lamps pool on.
	const floor = newShape({
		name: "Floor",
		...meshOf(
			{ x: -50, y: FLOOR_TOP, width: WIDTH + 100, height: FLOOR_BOTTOM - FLOOR_TOP },
			46,
			18,
			6,
			random,
		),
		origin: [WIDTH / 2, (FLOOR_TOP + FLOOR_BOTTOM) / 2],
		fill: solid("#262c44"),
		stroke: line("#0b0e19", 1),
		isLocked: true,
		facets: FacetsSchema.parse({
			enabled: true,
			lightIds,
			lightTint: 0.85,
			contrast: 0.42,
			variation: 0.3,
			focus: 0.2,
		}),
	});
	const stageFront = rectShape(-8, FLOOR_BOTTOM, WIDTH + 16, STAGE_BOTTOM - FLOOR_BOTTOM + 60, {
		name: "Front",
		groupId: groups.stageFront.id,
		fill: {
			kind: "linear",
			stops: [
				{ offset: 0, color: "#10131f" },
				{ offset: 0.3, color: "#05060a" },
			],
			gradientAngle: 90,
			span: "shape",
		},
		stroke: noStroke,
	});
	// A strip of light along the stage's edge, which changes colour with the lamps.
	const strip = rectShape(-8, FLOOR_BOTTOM, WIDTH + 16, 2.5, {
		name: "Edge light",
		groupId: groups.stageFront.id,
		fill: solid(ROSE),
		stroke: noStroke,
		glow: { enabled: true, color: ROSE, radius: 10, strength: 1.3 },
	});
	track(strip, "fill", keysOf([ROSE, ICE, AMBER, VIOLET].map(solid)));
	track(strip, "glow.color", keysOf([ROSE, ICE, AMBER, VIOLET]));
	track(strip, "opacity", onTheBeat(0.55, 1));

	// The truss: two rails and the bracing between them.
	const braces: TVec[] = [];

	for (let x = -10, i = 0; x <= WIDTH + 10; x += 20, i++) {
		braces.push([x, i % 2 === 0 ? TRUSS_BOTTOM : TRUSS_TOP]);
	}

	const truss = [
		polylineShape(braces, false, {
			name: "Bracing",
			groupId: groups.truss.id,
			stroke: line("#232a42", 1.5),
		}),
		...[TRUSS_TOP, TRUSS_BOTTOM].map((y, i) =>
			rectShape(-10, y - 1.5, WIDTH + 20, 3, {
				name: i === 0 ? "Top rail" : "Bottom rail",
				groupId: groups.truss.id,
				fill: solid("#2f3756"),
				stroke: noStroke,
			}),
		),
	];

	// The speakers: a stack at each side of the stage, their cones pushing out on the beat.
	const speakerParts = [
		{ name: "Left stack", x: 22 },
		{ name: "Right stack", x: WIDTH - 22 - 76 },
	].flatMap((stack) => {
		const groupId = groupOf(stack.name);
		const top = FLOOR_TOP - 118;
		const cabinets = [0, 1].map((level) =>
			rectShape(stack.x, top + level * 64, 76, 62, {
				name: level === 0 ? "Top cabinet" : "Bottom cabinet",
				groupId,
				fill: solid("#0b0d16"),
				stroke: line("#2a3150", 1),
				cornerRadius: 3,
			}),
		);
		const cones = [0, 1].flatMap((level) => {
			const middle: TVec = [stack.x + 38, top + level * 64 + 31];
			const rim = ellipseShape(middle[0], middle[1], 23, 23, {
				name: "Cone rim",
				groupId,
				fill: solid("#05060b"),
				stroke: line("#39415f", 1.5),
			});
			const cone = ellipseShape(middle[0], middle[1], 16, 16, {
				name: "Cone",
				groupId,
				fill: {
					kind: "radial",
					stops: [
						{ offset: 0, color: "#3a4263" },
						{ offset: 0.35, color: "#161a2a" },
						{ offset: 1, color: "#0a0c15" },
					],
					gradientCenter: [0.5, 0.5],
					gradientRadius: 0.5,
					span: "shape",
				},
				stroke: line("#232a42", 1),
			});

			for (const property of ["transform.scaleX", "transform.scaleY"]) {
				track(cone, property, onTheBeat(1, 1.16));
			}

			return [rim, cone];
		});

		return [...cabinets, ...cones];
	});

	// The booth in the middle of the stage, and who's playing behind it, one arm in the air.
	const middle = WIDTH / 2;
	const deckTop = FLOOR_TOP - 34;
	const player = polylineShape(
		[
			[middle - 26, deckTop + 6],
			[middle - 24, deckTop - 22],
			[middle - 15, deckTop - 31],
			[middle - 6, deckTop - 33],
			[middle - 5, deckTop - 38],
			[middle - 9, deckTop - 45],
			[middle - 7, deckTop - 55],
			[middle, deckTop - 59],
			[middle + 7, deckTop - 55],
			[middle + 9, deckTop - 45],
			[middle + 5, deckTop - 38],
			[middle + 6, deckTop - 33],
			[middle + 14, deckTop - 32],
			[middle + 30, deckTop - 58],
			[middle + 33, deckTop - 74],
			[middle + 40, deckTop - 75],
			[middle + 39, deckTop - 55],
			[middle + 25, deckTop - 20],
			[middle + 26, deckTop + 6],
		],
		true,
		{
			name: "Player",
			groupId: groups.booth.id,
			origin: [middle, deckTop],
			fill: solid(DARK),
			stroke: noStroke,
			cornerRadius: 3,
		},
	);
	track(player, "transform.y", onTheBeat(0, -2.5));
	const desk = polylineShape(
		[
			[middle - 66, deckTop],
			[middle + 66, deckTop],
			[middle + 58, FLOOR_TOP + 14],
			[middle - 58, FLOOR_TOP + 14],
		],
		true,
		{
			name: "Desk",
			groupId: groups.booth.id,
			fill: solid("#0a0c15"),
			stroke: line("#2a3150", 1),
			cornerRadius: 2,
		},
	);
	const deskLight = rectShape(middle - 52, deckTop + 12, 104, 2.5, {
		name: "Desk light",
		groupId: groups.booth.id,
		fill: solid(ICE),
		stroke: noStroke,
		glow: { enabled: true, color: ICE, radius: 8, strength: 1.3 },
	});
	track(deskLight, "fill", keysOf([ICE, AMBER, VIOLET, ROSE].map(solid)));
	track(deskLight, "glow.color", keysOf([ICE, AMBER, VIOLET, ROSE]));
	const decks = [-34, 34].map((side) =>
		ellipseShape(middle + side, deckTop - 1, 15, 3, {
			name: side < 0 ? "Left deck" : "Right deck",
			groupId: groups.booth.id,
			fill: solid("#05060b"),
			stroke: line("#39415f", 1),
		}),
	);

	// The crowd: three rows as outlines against the stage, the nearest largest and darkest,
	// each bobbing on the beat a little out of step with the others.
	const crowd = [
		{ name: "Back row", baseline: 404, size: 30, color: "#131729", lift: -2.5, offset: 0 },
		{ name: "Middle row", baseline: 426, size: 40, color: "#0a0c17", lift: -3.5, offset: 1 },
		{ name: "Front row", baseline: 452, size: 54, color: "#030408", lift: -4.5, offset: 0 },
	].map((row) => {
		const shape = polylineShape(crowdRow(row.baseline, row.size, random), true, {
			name: row.name,
			groupId: groups.crowd.id,
			fill: solid(row.color),
			stroke: noStroke,
			cornerRadius: row.size * 0.08,
			// Locked: they lie over the stage, and a click is meant for what's on it.
			isLocked: true,
		});
		track(shape, "transform.y", onTheBeat(0, row.lift, row.offset));

		return shape;
	});

	// The edges of the picture fall away into the dark.
	const vignette = rectShape(0, 0, WIDTH, HEIGHT, {
		name: "Dark at the edges",
		fill: {
			kind: "radial",
			stops: [
				{ offset: 0, color: "#03040800" },
				{ offset: 0.62, color: "#03040800" },
				{ offset: 1, color: "#030408cc" },
			],
			gradientCenter: [0.5, 0.45],
			gradientRadius: 0.72,
			span: "shape",
		},
		stroke: noStroke,
		// Locked: it lies over the whole picture, and a click is meant for what's under it.
		isLocked: true,
	});

	return newDoc({
		name: "Spotlights",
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
			floor,
			...truss,
			...lampParts,
			...floorLightParts,
			...speakerParts,
			player,
			desk,
			deskLight,
			...decks,
			stageFront,
			strip,
			...crowd,
			vignette,
		],
		groups: [...Object.values(groups), ...nested],
		animation: { duration: DURATION, framesPerSecond: 24, tracks },
		palette: [ROSE, ICE, AMBER, VIOLET, MINT, "#1c2238", "#05060a"],
	});
};
