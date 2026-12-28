import { newEffect } from "#/doc/animation/effects";
import { newId } from "#/doc/ids";
import { ellipseShape, makeGroup, makePoint, newDoc, newShape } from "#/doc/makers";
import { type TDoc } from "#/doc/schema";
import { type TTrack } from "#/doc/schema/animation";
import { FollowSchema, type TShape } from "#/doc/schema/shape";
import {
	box,
	curves,
	glow,
	gradient,
	NO_STROKE,
	oval,
	parts,
	patch,
	radial,
	solid,
	stroke,
} from "#/doc/starters/streetKit";
import { seededRandom, type TVec } from "#/lib/math";

/**
 * A worked example for docs/drawing-documents.md: a lighthouse at night, small enough to read
 * in one go, using each of the building blocks once. Build and look at it with
 *
 *   pnpm doc:build docs/example-builder.ts /tmp/lighthouse.json
 *   pnpm doc:render /tmp/lighthouse.json /tmp/lighthouse.png --times 0,2,4,6
 */

const WIDTH = 960;
const HEIGHT = 540;
const LOOP = 8;
const SEA = 400;
/** Where the lamp is: the beam turns around it. */
const LAMP: TVec = [640, 196];

/** A track whose last keyframe is its first again, so the loop has no seam. */
const loopTrack = (shapeId: string, property: string, values: number[]): TTrack => ({
	id: newId(),
	shapeId,
	property,
	keys: [...values, values[0]].map((value, i) => ({
		id: newId(),
		time: (i / values.length) * LOOP,
		value,
		ease: "easeInOut",
	})),
});

export const build = (): TDoc => {
	const random = seededRandom(7);
	const shapes: TShape[] = [];
	const tracks: TTrack[] = [];

	// Bottom first. The sky is one rectangle with a gradient; the background colour under it
	// only shows if something is see-through.
	shapes.push(
		patch("Sky", box(0, 0, WIDTH, SEA), gradient("#070b1c", "#27345f", 90, "#131a3a"), {
			isLocked: true,
		}),
	);

	// Many alike things are ONE shape: points with dots on them, not a shape per star.
	const stars = newShape({
		name: "Stars",
		points: Array.from({ length: 90 }, () => makePoint([random() * WIDTH, random() * (SEA - 60)])),
		stroke: stroke("#dfe8ff", 1),
		dots: { enabled: true, placement: "everyPoint", shape: "circle", size: 2.2, color: "#dfe8ff" },
		effects: [{ ...newEffect("fade"), amount: 0.35, cycleCount: 4 }],
	});
	shapes.push(stars);

	// Light is a radial gradient that ends see-through, blended with Add, under the thing that
	// shines. It's cheaper and softer than a large glow.
	shapes.push(
		patch(
			"Moon halo",
			oval(180, 110, 120, 120, 24),
			radial("#b9c8ff55", "#b9c8ff00", [0.5, 0.5], 0.5),
			{
				blend: "add",
			},
		),
		ellipseShape(180, 110, 34, 34, {
			name: "Moon",
			fill: radial("#fffdf2", "#d9dcf5", [0.4, 0.4], 0.7),
			stroke: NO_STROKE,
			glow: glow("#cdd6ff", 18, 1.2),
		}),
	);

	// The sea: a gradient, and wave lines that are one shape with the Wave effect. An effect
	// loops by itself; nothing here needs a keyframe.
	shapes.push(patch("Sea", box(0, SEA, WIDTH, HEIGHT), gradient("#16224a", "#060a18", 90)));
	const waveLines = Array.from({ length: 7 }, (_, row): TVec[] => {
		const y = SEA + 14 + row * 19;
		const from = 40 + random() * 120;

		return Array.from({ length: 9 }, (_, i): TVec => [from + i * (60 + row * 8), y]);
	});
	shapes.push(
		curves("Waves", waveLines, {
			stroke: stroke("#7f9cff", 1.5, { dashLength: 46, dashGap: 30 }),
			opacity: 0.45,
			effects: [
				{ ...newEffect("wave"), amount: 3, angle: 0, waveLength: 180, cycleCount: 2 },
				{ ...newEffect("flow"), amount: 1 },
			],
		}),
	);

	// The lighthouse is a group: its parts move, hide and fold together in the layer list.
	const tower = makeGroup("Lighthouse");
	const inTower = { groupId: tower.id };
	shapes.push(
		patch(
			"Rock",
			[
				[520, 420],
				[560, 388],
				[628, 376],
				[700, 384],
				[760, 420],
			],
			solid("#0b0f22"),
			inTower,
		),
		patch(
			"Tower",
			[
				[610, 380],
				[624, 214],
				[656, 214],
				[670, 380],
			],
			gradient("#f2efe6", "#8c8fa8", 0),
			inTower,
		),
		// Stripes are their own shape on top, not cut into the tower.
		parts(
			"Stripes",
			[
				[
					[621, 250],
					[659, 250],
					[661, 280],
					[619, 280],
				],
				[
					[616, 315],
					[664, 315],
					[667, 345],
					[613, 345],
				],
			],
			true,
			{ fill: solid("#c43c3c"), ...inTower },
		),
		patch("Lamp room", box(626, 182, 654, 214), solid("#ffe9a0"), inTower),
		patch(
			"Roof",
			[
				[620, 182],
				[640, 160],
				[660, 182],
			],
			solid("#c43c3c"),
			inTower,
		),
	);

	// The beam: a triangle whose gradient ends see-through, turning around the lamp. `origin`
	// is the point a shape turns around, in its own space. Sway is an effect, so it loops.
	shapes.push(
		parts("Beam", [[LAMP, [LAMP[0] - 620, LAMP[1] - 70], [LAMP[0] - 620, LAMP[1] + 70]]], true, {
			origin: LAMP,
			fill: {
				kind: "linear",
				stops: [
					{ offset: 0, color: "#fff3b000" },
					{ offset: 1, color: "#fff3b0d0" },
				],
				gradientAngle: 0,
				span: "shape",
			},
			blend: "add",
			effects: [{ ...newEffect("sway"), amount: 16 }],
		}),
	);
	const lamp = ellipseShape(LAMP[0], LAMP[1], 9, 9, {
		name: "Lamp",
		fill: solid("#fff6c8"),
		stroke: NO_STROKE,
		glow: glow("#ffd76a", 26, 2),
	});
	shapes.push(lamp);
	// Keyframes: the lamp's glow swells and comes back to where it began.
	tracks.push(loopTrack(lamp.id, "glow.radius", [26, 44, 26, 44]));

	// Something that travels rides a line (`follow`): no keyframes, and the line can be
	// reshaped after. The line is a shape too; hidden, it still carries its rider.
	const course = curves(
		"Boat's course",
		[
			[
				[80, 452],
				[300, 470],
				[520, 458],
				[860, 474],
			],
		],
		{
			stroke: stroke("#ffffff", 1),
			isHidden: true,
		},
	);
	const boat = makeGroup("Boat", {
		// Parsing with the schema fills in every default; only what differs is written.
		follow: FollowSchema.parse({
			lineId: course.id,
			goesBackAndForth: true,
			ease: "easeInOut",
		}),
		effects: [{ ...newEffect("sway"), amount: 4, cycleCount: 4 }],
	});
	shapes.push(
		course,
		patch(
			"Hull",
			[
				[60, 446],
				[100, 446],
				[92, 458],
				[68, 458],
			],
			solid("#7a4b3a"),
			{ groupId: boat.id },
		),
		patch(
			"Sail",
			[
				[80, 446],
				[80, 414],
				[98, 442],
			],
			solid("#e9e4d4"),
			{ groupId: boat.id },
		),
	);

	// Paper grain over everything: white specks, Add blend, locked so clicks reach what's under.
	shapes.push(
		patch(
			"Grain",
			box(0, 0, WIDTH, HEIGHT),
			{
				kind: "grain",
				color: "#ffffff",
				backgroundColor: null,
				grainSize: 1.2,
				grainStrength: 0.035,
				grainSeed: 3,
			},
			{ blend: "add", isLocked: true },
		),
	);

	return newDoc({
		name: "Lighthouse",
		width: WIDTH,
		height: HEIGHT,
		background: {
			color: "#05070f",
			isTransparent: false,
			pattern: "none",
			patternColor: "#ffffff22",
			patternSize: 24,
			patternLineWidth: 1,
		},
		shapes,
		groups: [tower, boat],
		animation: { duration: LOOP, framesPerSecond: 24, tracks },
		palette: ["#070b1c", "#27345f", "#f2efe6", "#c43c3c", "#fff3b0", "#7f9cff"],
	});
};
