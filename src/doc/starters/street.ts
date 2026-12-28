import { mixColors, withAlpha } from "#/lib/color";
import { seededRandom, type TVec } from "#/lib/math";

import { newEffect } from "../animation/effects";
import { WIDTH_PROFILES } from "../geometry/widthProfile";
import { newId } from "../ids";
import { makeGroup, newDoc } from "../makers";
import { type TDoc, type TGroup } from "../schema";
import { type TEffect, type TEffectKind, type TTrack } from "../schema/animation";
import { type TShape } from "../schema/shape";

import {
	box,
	curves,
	facing,
	flicker,
	glow,
	gradient,
	HORIZON,
	KANA_CHARACTERS,
	kanaStrokes,
	lettering,
	metreAt,
	onRoad,
	onWall,
	oval,
	PAGE_HEIGHT,
	PAGE_WIDTH,
	parts,
	patch,
	radial,
	solid,
	spot,
	stroke,
	track,
} from "./streetKit";
import { textOnLine } from "./textOnLine";

const PINK = "#ff3d9a";
const CYAN = "#22e0ff";
const AMBER = "#ffb020";
const RED = "#ff3b30";
const VIOLET = "#9b6bff";
const GREEN = "#5dff8f";
const WARM = "#ffb15c";
const PAPER = "#fff1d6";
const INK = "#06070d";

/** The loop: long enough for a train to pass and the signs to misbehave now and then. */
const DURATION = 8;

const LEFT_WALL = -3.3;
const RIGHT_WALL = 2.63;
/** How deep the side street on the right is: the corner building's front faces us from here. */
const CORNER = 1.2;

/** A line's width along its length, by name: thinning to one end or both. */
const profile = (id: string) => WIDTH_PROFILES.find((each) => each.id === id)?.stops ?? [];

const effect = (kind: TEffectKind, rest: Partial<TEffect> = {}): TEffect => ({
	...newEffect(kind),
	...rest,
});

/**
 * A narrow street at night, in light rain: a noodle stall and its lanterns on the left, a
 * corner shop and its vending machines on the right, signs all the way down, a train crossing
 * at the far end. Everything is ordinary shapes, so every tube, window and raindrop can be
 * picked and changed.
 */
/**
 * The thing a shape is part of, going by its name: "Left 1 wall" and "Left 1 pipes" are both
 * of "Left 1", "Karaoke tubes" and "Karaoke halo" of "Karaoke", "Drop 3" is one of the "Drops".
 */
const thingOf = (name: string) => {
	const words = name.replace(/,|'s\b/g, "").split(" ");
	const isNumbered = /^\d+$/.test(words[1] ?? "");

	if (isNumbered) {
		return words.length === 2 ? `${words[0]}s` : `${words[0]} ${words[1]}`;
	}

	return THINGS[words[0]] ?? words[0];
};

/** What a thing's group is called: the part the others are named after, if there is one. */
const nameOfThing = (thing: string, parts: TShape[]) => {
	const whole = parts.find((part) => parts.every((other) => other.name.startsWith(part.name)));

	if (whole) {
		return whole.name;
	}

	return thing.replace(/^(Left|Right) (\d+)$/, "$1 building $2");
};

/** The street in stretches, each from a depth in metres to the stretch before it. */
const STRETCHES = [
	{ name: "Sky and skyline", fromDepth: 55 },
	{ name: "End of the street", fromDepth: 14 },
	{ name: "Far street", fromDepth: 5 },
	{ name: "Middle of the street", fromDepth: 2.7 },
	{ name: "Near street", fromDepth: 1.05 },
	{ name: "By the stall", fromDepth: 0 },
];

/** Things whose first word alone doesn't say what they are. */
const THINGS: Record<string, string> = {
	A: "A couple",
	Air: "Air conditioners",
	All: "All night",
	Standing: "Standing sign",
	Tail: "Tail lights",
	Tower: "Tower screen",
	Vending: "Vending machines",
};

export const createStreetDoc = (): TDoc => {
	const random = seededRandom(7);
	const between = (from: number, to: number) => from + (to - from) * random();
	const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)];

	/** Everything drawn, with how deep in the street it is: the furthest is drawn first. */
	const scene: { depth: number; shape: TShape }[] = [];
	const tracks: TTrack[] = [];
	const put = (depth: number, ...shapes: TShape[]) => {
		for (const shape of shapes) {
			scene.push({ depth, shape });
		}
	};

	const scaleShare = (depth: number) => 1 / (1 + depth);

	/** Glass tubes: a pale line with its colour glowing around it. */
	const tube = (name: string, lines: TVec[][], color: string, width: number, isClosed = false) =>
		parts(name, lines, isClosed, {
			stroke: stroke(mixColors(color, "#ffffff", 0.72), width),
			glow: glow(color, width * 4 + 5, 2.6),
		});

	/**
	 * The halo a bright sign has in wet air: wide, soft, and nothing to do with its outline. A
	 * long sign gets a row of them, since a halo is round. One that's given the moments its sign
	 * goes out dims with it.
	 */
	const bloom = (
		name: string,
		depth: number,
		at: TVec,
		rx: number,
		ry: number,
		color: string,
		share = 0.3,
		outages: [number, number][] = [],
	) => {
		const radius = Math.min(rx, ry);
		const reach = Math.max(rx, ry) - radius;
		const count = Math.max(Math.ceil(reach / (radius * 0.55)), 0) + 1;

		for (let i = 0; i < count; i++) {
			const along = count === 1 ? 0 : (i / (count - 1)) * 2 * reach - reach;
			const cx = at[0] + (rx > ry ? along : 0);
			const cy = at[1] + (rx > ry ? 0 : along);
			const halo = patch(
				`${name} halo`,
				oval(cx, cy, radius, radius, 20),
				radial(withAlpha(color, share / Math.sqrt(count)), withAlpha(color, 0), [0.5, 0.5], 0.5),
			);

			if (outages.length > 0) {
				tracks.push(flicker(halo, outages, 0.3));
			}

			put(depth + 0.004, halo);
		}
	};

	/** What a sign leaves on the wet road under it: a long smear of its colour that shimmers. */
	const reflect = (
		name: string,
		x: number,
		width: number,
		depth: number,
		color: string,
		reach = 1,
	) => {
		const [, top] = spot(0, 0, depth);
		const length = Math.min((PAGE_HEIGHT - top) * 0.9, 70 + 200 * scaleShare(depth)) * reach;
		const half = Math.max(width / 2, 3);
		const outline: TVec[] = [];
		const count = 6;

		for (let i = 0; i <= count; i++) {
			outline.push([x - half * (1 - (i / count) * 0.35), top + (length * i) / count]);
		}

		for (let i = count; i >= 0; i--) {
			outline.push([x + half * (1 - (i / count) * 0.35), top + (length * i) / count]);
		}

		put(
			depth + 0.3,
			// Mixed in as light: where two signs' smears cross, the road is brighter.
			patch(`${name} on the road`, outline, gradient(`${color}77`, `${color}00`), {
				blend: "screen",
				effects: [
					effect("wave", {
						amount: 1.6,
						cycleCount: 3,
						angle: 90,
						waveLength: 46,
						phase: random(),
					}),
				],
			}),
		);
	};

	// ---------------------------------------------------------------- sky and skyline

	put(
		100,
		patch("Sky", box(0, 0, PAGE_WIDTH, HORIZON + 8), gradient("#02030a", "#3b1446", 90, "#0d0a22")),
		patch("City glow", oval(640, HORIZON, 420, 280), radial("#ff4fa066", "#ff4fa000")),
	);

	const towers: [x: number, width: number, top: number, color: string, lit: string | null][] = [
		[452, 52, 280, "#0b0c1c", "#ffd9a055"],
		[498, 38, 180, "#0e1024", null],
		[530, 46, 120, "#0a0b1a", "#9fd8ff44"],
		[572, 30, 236, "#111330", "#ffd9a044"],
		[598, 44, 44, "#0c0d20", "#ff9ad544"],
		[640, 36, 196, "#101229", "#9fd8ff3a"],
		[672, 50, 140, "#0a0b1b", "#ffd9a04a"],
		[718, 34, 262, "#0f1127", null],
		[748, 48, 186, "#0b0c1d", "#ffd9a040"],
		[792, 40, 292, "#0d0f22", "#9fd8ff33"],
	];
	towers.forEach(([x, width, top, color, lit], i) => {
		put(
			60 - i * 0.01,
			patch(
				`Tower ${i + 1}`,
				box(x, top, x + width, HORIZON + 4),
				lit
					? {
							kind: "dots",
							color: lit,
							backgroundColor: color,
							dotSpacing: 5 + (i % 3),
							dotSizeShare: 0.36,
							dotSizeShareAtEnd: 0.3,
							fadeAngle: 90,
							gridAngle: 0,
							span: "shape",
						}
					: gradient(color, "#1c1436"),
			),
		);
	});
	// A screen on the tallest tower, changing colour, and the light that warns aircraft off it.
	const screen = patch("Tower screen", box(601, 82, 639, 144), gradient(CYAN, PINK, 60), {
		glow: glow(null, 10, 1.2),
		effects: [effect("hue", { amount: 1 }), effect("fade", { amount: 0.35, cycleCount: 5 })],
	});
	const screenLines = parts(
		"Tower screen lines",
		[88, 96, 104, 112, 120, 128, 136].map((y): TVec[] => [
			[603, y],
			[637, y],
		]),
		false,
		{ stroke: stroke("#05061099", 1.4), effects: [effect("float", { amount: 3, cycleCount: 4 })] },
	);
	const beacon = patch("Aircraft light", oval(620, 42, 2.4, 2.4, 8), solid("#ff5148"), {
		glow: glow(RED, 7, 2.4),
		effects: [effect("blink", { amount: 0.18, cycleCount: 6 })],
	});
	put(59, screen, screenLines, beacon);

	// ---------------------------------------------------------------- the road

	put(
		50,
		patch(
			"Road",
			box(0, HORIZON, PAGE_WIDTH, PAGE_HEIGHT),
			gradient("#2a1a3c", "#05060c", 90, "#0c0d18"),
		),
	);
	put(
		19,
		patch("Far haze", oval(640, HORIZON, 250, 96), radial("#ff6ab04d", "#ff6ab000")),
		patch("Street's end", box(604, HORIZON - 40, 676, HORIZON + 1), gradient("#141632", "#2a1c48")),
		parts(
			"Street's end windows",
			[
				box(610, HORIZON - 32, 616, HORIZON - 26),
				box(622, HORIZON - 20, 628, HORIZON - 14),
				box(640, HORIZON - 34, 646, HORIZON - 28),
				box(656, HORIZON - 22, 662, HORIZON - 16),
				box(664, HORIZON - 32, 669, HORIZON - 27),
			],
			true,
			{ fill: solid("#ffd9a0bb") },
		),
	);

	// The zebra crossing, worn, and the lines along the kerbs.
	const stripes: TVec[][] = [];

	for (let x = -2.5; x < 2.2; x += 0.74) {
		stripes.push(onRoad(x, x + 0.42, 1.55, 2.25));
	}

	put(
		18,
		parts("Crossing", stripes, true, { fill: gradient("#c9d2ff2e", "#c9d2ff12") }),
		parts(
			"Kerb lines",
			[
				[spot(-2.75, 0, 0), spot(-2.75, 0, 16)],
				[spot(2.2, 0, CORNER), spot(2.2, 0, 16)],
			],
			false,
			{ stroke: stroke("#c9d2ff26", 2.2) },
		),
	);

	// ---------------------------------------------------------------- buildings

	interface IBuilding {
		name: string;
		side: -1 | 1;
		x: number;
		near: number;
		far: number;
		roof: number;
		wall: string;
		/** The colour the street's lights give the foot of the wall. */
		tint: string;
	}

	const buildings: IBuilding[] = [
		{
			name: "Left 1",
			side: -1,
			x: -3.3,
			near: -0.4,
			far: 1.0,
			roof: 14,
			wall: "#090a16",
			tint: "#2a1226",
		},
		{
			name: "Left 2",
			side: -1,
			x: -3.1,
			near: 1.0,
			far: 2.4,
			roof: 7.6,
			wall: "#0d0f22",
			tint: "#2c1838",
		},
		{
			name: "Left 3",
			side: -1,
			x: -3.3,
			near: 2.4,
			far: 4.2,
			roof: 10.4,
			wall: "#090b1a",
			tint: "#1b2244",
		},
		{
			name: "Left 4",
			side: -1,
			x: -3.15,
			near: 4.2,
			far: 7,
			roof: 6.9,
			wall: "#101330",
			tint: "#3a1c4a",
		},
		{
			name: "Left 5",
			side: -1,
			x: -3.3,
			near: 7,
			far: 11,
			roof: 9.2,
			wall: "#0c0e24",
			tint: "#33204e",
		},
		{
			name: "Left 6",
			side: -1,
			x: -3.2,
			near: 11,
			far: 22,
			roof: 7.2,
			wall: "#15183a",
			tint: "#45245a",
		},
		{
			name: "Right 2",
			side: 1,
			x: 2.9,
			near: 2.6,
			far: 4.4,
			roof: 8.2,
			wall: "#0e1026",
			tint: "#2a1a44",
		},
		{
			name: "Right 3",
			side: 1,
			x: 2.7,
			near: 4.4,
			far: 7.5,
			roof: 11,
			wall: "#0a0c1d",
			tint: "#31204c",
		},
		{
			name: "Right 4",
			side: 1,
			x: 2.9,
			near: 7.5,
			far: 12,
			roof: 7.4,
			wall: "#121534",
			tint: "#3c2252",
		},
		{
			name: "Right 5",
			side: 1,
			x: 2.75,
			near: 12,
			far: 22,
			roof: 9.4,
			wall: "#161a3c",
			tint: "#48265c",
		},
	];

	const litColors = ["#ffd9a0", "#ffd9a0", "#ffe9c4", "#9fd8ff", "#ff9ad5", "#c4b5ff"];

	const build = (building: IBuilding, firstFloor = 3.3) => {
		const { name, side, x, near, far, roof, wall, tint } = building;
		const depth = far;
		// The end that faces us, where it stands proud of its neighbour or taller than it.
		put(
			depth + 0.02,
			patch(`${name} end`, facing(x, x + side * 14, 0, roof, near), gradient(wall, tint)),
		);
		put(depth + 0.01, patch(`${name} wall`, onWall(x, near, far, 0, roof), gradient(wall, tint)));

		const dark: TVec[][] = [];
		const lit = new Map<string, TVec[][]>();
		const ledges: TVec[][] = [];
		const step = 0.36;

		for (let floor = firstFloor; floor + 2 < roof; floor += 2.9) {
			ledges.push([spot(x, floor - 0.35, near), spot(x, floor - 0.35, far)]);

			for (let z = near + 0.1; z + step * 0.6 < far; z += step) {
				if (random() < 0.12) {
					continue;
				}

				const pane = onWall(x, z, z + step * 0.58, floor + 0.2, floor + 1.55);

				if (random() < 0.34) {
					const color = pick(litColors);
					lit.set(color, [...(lit.get(color) ?? []), pane]);
				} else {
					dark.push(pane);
				}
			}
		}

		put(
			depth,
			parts(`${name} windows`, dark, true, { fill: gradient("#1a1d3a", "#0b0c18") }),
			parts(`${name} ledges`, ledges, false, { stroke: stroke("#ffffff14", 1.2) }),
		);

		for (const [color, panes] of lit) {
			put(
				depth,
				parts(`${name} lit windows`, panes, true, { fill: gradient(`${color}ee`, `${color}77`) }),
			);
		}

		// A drainpipe, and the edge of the roof against the sky.
		const pipeAt = near + (far - near) * between(0.3, 0.8);
		put(
			depth,
			parts(
				`${name} pipes`,
				[
					[spot(x, 0, pipeAt), spot(x, roof, pipeAt)],
					[spot(x, roof, near), spot(x, roof, far)],
				],
				false,
				{ stroke: stroke("#ffffff1c", 1.4) },
			),
		);
	};

	for (const building of buildings) {
		build(building);
	}

	// Air conditioners, hung wherever there was room.
	const coolers: TVec[][] = [];
	const coolerFans: TVec[][] = [];

	for (const [x, z, y] of [
		[-3.3, 0.55, 2.75],
		[-3.1, 1.5, 3.0],
		[-3.1, 1.95, 5.6],
		[-3.3, 2.9, 3.1],
		[-3.3, 3.5, 5.9],
		[2.9, 3.1, 3.0],
		[2.9, 3.8, 5.6],
		[2.7, 5.2, 3.2],
	] as [number, number, number][]) {
		const toStreet = x < 0 ? 0.32 : -0.32;
		coolers.push(facing(x, x + toStreet, y, y + 0.55, z));
		coolers.push(onWall(x + toStreet, z, z + 0.2, y, y + 0.55));
		const [cx, cy] = spot(x + toStreet / 2, y + 0.28, z);
		coolerFans.push(oval(cx, cy, metreAt(z) * 0.11, metreAt(z) * 0.19, 10));
	}

	put(
		0.9,
		parts("Air conditioners", coolers, true, {
			fill: gradient("#3a3f5c", "#1a1c30"),
			stroke: stroke("#00000088", 0.8),
		}),
		parts("Air conditioner fans", coolerFans, true, { stroke: stroke("#0a0b14cc", 1.2) }),
	);

	// ---------------------------------------------------------------- the railway

	const railDepth = 5.2;
	const rail = (x: number, y: number) => spot(x, y, railDepth);
	put(
		railDepth,
		patch(
			"Viaduct",
			[rail(-6, 7.05), rail(6, 7.05), rail(6, 6.45), rail(-6, 6.45)],
			gradient("#1b1e3a", "#0b0c1a"),
		),
		parts(
			"Viaduct girders",
			Array.from({ length: 13 }, (_, i): TVec[] => [
				rail(-6 + i, 7.05),
				rail(-5.5 + i, 6.45),
				rail(-5 + i, 7.05),
			]),
			false,
			{ stroke: stroke("#ffffff1f", 1) },
		),
	);
	const carriages: TVec[][] = [];
	const trainWindows: TVec[][] = [];

	for (let i = 0; i < 5; i++) {
		const start = i * 4.1;
		carriages.push([
			rail(start, 9.2),
			rail(start + 3.95, 9.2),
			rail(start + 3.95, 7.1),
			rail(start, 7.1),
		]);

		for (let w = 0; w < 5; w++) {
			const wx = start + 0.35 + w * 0.7;
			trainWindows.push([
				rail(wx, 8.75),
				rail(wx + 0.5, 8.75),
				rail(wx + 0.5, 8.05),
				rail(wx, 8.05),
			]);
		}
	}

	const train = parts("Train", carriages, true, {
		fill: gradient("#3b4160", "#1c2036"),
		stroke: stroke("#8fa0d033", 1),
	});
	const trainLights = parts("Train windows", trainWindows, true, {
		fill: gradient("#fff3d0", "#ffc66e"),
		glow: glow("#ffb85c", 5, 1.2),
	});
	// It crosses from left to right once a loop, and is out of sight the rest of the time.
	const trainLength = metreAt(railDepth) * 20.5;

	for (const shape of [train, trainLights]) {
		shape.transform.x = -trainLength - 420;
		tracks.push(
			track(shape, "transform.x", [
				[0, -trainLength - 420, "hold"],
				[2, -trainLength - 420, "linear"],
				[6.2, 760, "hold"],
			]),
		);
	}

	put(railDepth + 0.05, train, trainLights);

	// ---------------------------------------------------------------- the corner building

	const front = (left: number, right: number, bottom: number, top: number) =>
		facing(left, right, bottom, top, CORNER);
	const corner = (x: number, y: number) => spot(x, y, CORNER);

	put(
		2.62,
		patch(
			"Corner side wall",
			onWall(RIGHT_WALL, CORNER, 2.6, 0, 16),
			gradient("#0a0b18", "#261538"),
		),
	);
	const sideWindows: TVec[][] = [];

	for (let floor = 3.5; floor < 8; floor += 2.9) {
		for (let z = CORNER + 0.12; z < 2.4; z += 0.36) {
			sideWindows.push(onWall(RIGHT_WALL, z, z + 0.2, floor, floor + 1.4));
		}
	}

	put(
		2.61,
		parts("Corner side windows", sideWindows, true, { fill: gradient("#1c1f3e", "#0b0c18") }),
	);

	put(
		CORNER + 0.05,
		patch(
			"Corner front",
			front(RIGHT_WALL, 8, 0, 16),
			gradient("#0c0d1c", "#1a1430", 90, "#10122a"),
		),
		// Tiles up to the shop's sign.
		patch("Corner tiles", front(RIGHT_WALL, 8, 0, 3.35), {
			kind: "hatch",
			color: "#ffffff0d",
			backgroundColor: "#141732",
			lineSpacing: 9,
			lineWidth: 0.8,
			hatchAngle: 0,
			isCrossed: true,
			span: "shape",
		}),
	);

	// Upstairs: windows, one with the television on, a balcony rail.
	const upstairs: TVec[][] = [];

	for (const x of [3.0, 4.15, 5.3]) {
		upstairs.push(front(x, x + 0.85, 4.95, 6.3));
	}

	const television = patch(
		"Television light",
		front(4.15, 5.0, 4.95, 6.3),
		gradient("#7fc8ffcc", "#4a6cff66"),
		{
			effects: [
				effect("fade", { amount: 0.55, cycleCount: 13 }),
				effect("hue", { amount: 0.08, cycleCount: 3 }),
			],
		},
	);
	put(
		CORNER + 0.04,
		parts("Upstairs windows", upstairs, true, {
			fill: gradient("#1c2040", "#0b0c18"),
			stroke: stroke("#2c3156", 1.5),
		}),
		television,
		patch("Curtain", front(4.15, 4.45, 4.95, 6.3), solid("#05060d99")),
		patch("Lit window", front(3.0, 3.85, 4.95, 6.3), gradient("#ffdca0", "#ff9a4a"), {
			glow: glow("#ff9a4a", 10, 0.6),
		}),
		// Someone at the window, watching the street.
		patch(
			"Someone at the window",
			[
				corner(3.2, 4.95),
				corner(3.22, 5.38),
				corner(3.36, 5.48),
				corner(3.35, 5.56),
				corner(3.33, 5.66),
				corner(3.37, 5.76),
				corner(3.45, 5.79),
				corner(3.53, 5.76),
				corner(3.57, 5.66),
				corner(3.55, 5.56),
				corner(3.54, 5.48),
				corner(3.68, 5.38),
				corner(3.7, 4.95),
			],
			solid("#1a0d10"),
			{ effects: [effect("float", { amount: 0.5, cycleCount: 2 })] },
		),
		patch("Blind", front(3.0, 3.85, 6.02, 6.3), solid("#3a1c14cc")),
		parts(
			"Window bars",
			[
				[corner(3.42, 4.95), corner(3.42, 6.3)],
				[corner(4.57, 4.95), corner(4.57, 6.3)],
				[corner(5.72, 4.95), corner(5.72, 6.3)],
				[corner(2.9, 4.78), corner(7, 4.78)],
			],
			false,
			{ stroke: stroke("#2c3156", 1.5) },
		),
	);

	// The shop: a lit window full of shelves, its door, the band of light over them.
	put(
		CORNER + 0.03,
		patch("Shop light", front(5.05, 8, 0.12, 2.55), gradient("#f4fbff", "#b9dcff"), {
			glow: glow("#9fd0ff", 18, 0.7),
			effects: [effect("fade", { amount: 0.06, cycleCount: 23 })],
		}),
	);
	const shelves: TVec[][] = [];
	const goods = new Map<string, TVec[][]>();

	for (let row = 0; row < 4; row++) {
		const y = 0.5 + row * 0.5;
		shelves.push([corner(5.7, y), corner(8, y)]);

		for (let x = 5.76; x < 6.9; x += 0.13) {
			const color = pick(["#ff6b8a", "#ffd24a", "#5ec8ff", "#7be08a", "#ffffff", "#ff9a4a"]);
			const tall = between(0.18, 0.36);
			goods.set(color, [...(goods.get(color) ?? []), front(x, x + 0.1, y + 0.02, y + tall)]);
		}
	}

	for (const [color, items] of goods) {
		put(CORNER + 0.02, parts("Goods on the shelves", items, true, { fill: solid(`${color}cc`) }));
	}

	put(
		CORNER + 0.02,
		parts("Shelves", shelves, false, { stroke: stroke("#6b86a8", 1.6) }),
		parts(
			"Shop door and frame",
			[
				[corner(5.05, 0.12), corner(5.05, 2.55), corner(5.68, 2.55), corner(5.68, 0.12)],
				[corner(5.36, 0.12), corner(5.36, 2.55)],
				[corner(5.3, 1.2), corner(5.3, 1.45)],
				[corner(5.42, 1.2), corner(5.42, 1.45)],
			],
			false,
			{ stroke: stroke("#22304a", 2.4, { cap: "butt", join: "miter" }) },
		),
		patch("Shop step", front(4.95, 8, 0, 0.12), solid("#232742")),
	);
	// The band over the shop: white light with two stripes and the name.
	const band = patch(
		"Shop sign",
		front(RIGHT_WALL + 0.12, 8, 2.68, 3.28),
		gradient("#ffffff", "#dff1ff"),
		{
			glow: glow("#bfe4ff", 14, 0.9),
		},
	);
	put(
		CORNER + 0.01,
		band,
		patch("Shop sign stripe", front(RIGHT_WALL + 0.12, 8, 2.68, 2.8), solid("#1fbf75")),
		patch("Shop sign stripe 2", front(RIGHT_WALL + 0.12, 8, 3.16, 3.28), solid("#2a6bff")),
		lettering(
			"Shop name",
			"NEO MART 24",
			corner(4.62, 2.98),
			metreAt(CORNER) * 0.24,
			{ fill: solid("#14306b") },
			{ font: "grotesk" },
		),
	);

	// Two vending machines beside the door, lit from inside.
	const machine = (left: number, body: string, light: string, name: string) => {
		const cans = new Map<string, TVec[][]>();

		for (let row = 0; row < 3; row++) {
			for (let i = 0; i < 6; i++) {
				const color = pick([
					"#ff4a5a",
					"#ffd24a",
					"#3aa0ff",
					"#39d98a",
					"#ffffff",
					"#ff8a3a",
					"#b07bff",
				]);
				const x = left + 0.1 + i * 0.135;
				const y = 1.02 + row * 0.27;
				cans.set(color, [...(cans.get(color) ?? []), front(x, x + 0.09, y, y + 0.19)]);
			}
		}

		put(
			CORNER - 0.01,
			patch(`${name}`, front(left, left + 1, 0.02, 1.86), gradient(body, "#1a1c30")),
			patch(
				`${name} window`,
				front(left + 0.06, left + 0.94, 0.95, 1.8),
				gradient("#ffffff", light),
				{
					glow: glow(light, 12, 0.9),
					effects: [effect("fade", { amount: 0.08, cycleCount: 17, phase: left })],
				},
			),
		);

		for (const [color, items] of cans) {
			put(CORNER - 0.012, parts(`${name} drinks`, items, true, { fill: solid(color) }));
		}

		put(
			CORNER - 0.013,
			parts(
				`${name} shelves`,
				[0.99, 1.26, 1.53].map((y): TVec[] => [corner(left + 0.06, y), corner(left + 0.94, y)]),
				false,
				{ stroke: stroke("#22304a", 1.6, { cap: "butt" }) },
			),
			parts(
				`${name} buttons`,
				Array.from({ length: 6 }, (_, i) => {
					const [bx, by] = corner(left + 0.145 + i * 0.135, 0.9);

					return oval(bx, by, 1.6, 1.6, 6);
				}),
				true,
				{ fill: solid("#7dffb0"), glow: glow(GREEN, 3, 1.4) },
			),
			patch(`${name} tray`, front(left + 0.2, left + 0.8, 0.14, 0.38), solid("#05060d")),
			patch(`${name} coin panel`, front(left + 0.72, left + 0.92, 0.5, 0.82), solid("#0b0d18")),
		);
	};
	machine(2.78, "#c9d3e8", "#bfe9ff", "Vending machine");
	machine(3.86, "#d8423c", "#ffe9b8", "Vending machine, red");
	reflect("Vending machine", corner(3.28, 0)[0], metreAt(CORNER) * 0.8, CORNER, "#bfe9ff", 1.2);
	reflect(
		"Vending machine, red",
		corner(4.36, 0)[0],
		metreAt(CORNER) * 0.8,
		CORNER,
		"#ffd9a0",
		1.2,
	);
	reflect("Shop door", corner(5.36, 0)[0], metreAt(CORNER) * 0.55, CORNER, "#dff1ff", 1.3);
	reflect("Shop window", corner(6.4, 0)[0], metreAt(CORNER) * 1.1, CORNER, "#dff1ff", 1.3);
	bloom("Shop", CORNER, corner(5.2, 2.2), 330, 170, "#9fd0ff", 0.2);

	// A bin, a bicycle's worth of clutter left out, and the light they all throw on the road.
	put(CORNER - 0.02, patch("Bin", front(4.7, 4.92, 0, 0.62), gradient("#2a2f4a", "#12141f")));
	put(
		1.0,
		patch(
			"Shop light on the road",
			onRoad(0.6, 12, -0.2, CORNER),
			radial("#bfe2ff4d", "#bfe2ff00", [0.62, 0], 0.62),
		),
	);

	// ---------------------------------------------------------------- signs

	/** A dark board hung off a wall, towards the street. Returns its box on the page. */
	const board = (
		name: string,
		side: -1 | 1,
		wallX: number,
		depth: number,
		bottom: number,
		top: number,
		width: number,
	) => {
		const inner = wallX - side * 0.12;
		const outer = wallX - side * (0.12 + width);
		const [left, right] = side < 0 ? [inner, outer] : [outer, inner];
		const [x0, y0] = spot(left, top, depth);
		const [x1, y1] = spot(right, bottom, depth);
		put(
			depth,
			parts(
				`${name} brackets`,
				[
					[spot(wallX, top - 0.15, depth), spot(inner, top - 0.15, depth)],
					[spot(wallX, bottom + 0.15, depth), spot(inner, bottom + 0.15, depth)],
				],
				false,
				{ stroke: stroke("#2a2d48", 2.5, { cap: "butt" }) },
			),
			patch(`${name} board`, box(x0, y0, x1, y1), gradient("#11132a", "#080912"), {
				stroke: stroke("#2a2d48", 1.2),
			}),
		);

		return {
			x0,
			y0,
			x1,
			y1,
			cx: (x0 + x1) / 2,
			cy: (y0 + y1) / 2,
			width: x1 - x0,
			height: y1 - y0,
		};
	};

	// Karaoke, down the wall of the first building: the nearest and the largest.
	{
		const sign = board("Karaoke", -1, LEFT_WALL, 0.22, 2.5, 4.12, 0.6);
		const letters = tube(
			"Karaoke tubes",
			kanaStrokes("カラオケ", [sign.cx, sign.cy], sign.width * 0.54, true),
			PINK,
			3.2,
		);
		const frame = tube(
			"Karaoke frame",
			[box(sign.x0 + 8, sign.y0 + 8, sign.x1 - 8, sign.y1 - 8)],
			CYAN,
			2,
			true,
		);
		tracks.push(
			flicker(
				letters,
				[
					[1.3, 0.06],
					[1.42, 0.05],
					[5.9, 0.08],
				],
				0.35,
			),
		);
		put(0.22, frame, letters);
		bloom("Karaoke", 0.22, [sign.cx, sign.cy], sign.width * 1.5, sign.height * 0.75, PINK, 0.3, [
			[1.3, 0.06],
			[1.42, 0.05],
			[5.9, 0.08],
		]);
	}
	// A bar upstairs: its name, and an arrow of running lights that points the way in.
	{
		const sign = board("Bar", -1, LEFT_WALL, 0.78, 2.75, 3.45, 1.2);
		const letters = tube(
			"Bar tubes",
			kanaStrokes("バー", [sign.cx - sign.width * 0.08, sign.cy - 4], sign.height * 0.56),
			AMBER,
			2.8,
		);
		const arrow = parts(
			"Bar arrow",
			[
				[
					[sign.x0 + 10, sign.y1 - 9],
					[sign.x1 - 12, sign.y1 - 9],
				],
			],
			false,
			{
				stroke: stroke("#ffffff", 3, { dashLength: 1, dashGap: 9 }),
				glow: glow(RED, 6, 2.2),
				effects: [effect("flow", { amount: -6 })],
			},
		);
		put(0.78, letters, arrow);
		bloom("Bar", 0.78, [sign.cx, sign.cy], sign.width * 0.8, sign.height * 1.2, AMBER, 0.24);
		reflect("Bar", sign.cx, sign.width * 0.5, 0.78, AMBER, 0.7);
	}
	// An arcade, its letters down the second building. One of them is on its way out.
	{
		const sign = board("Arcade", -1, -3.1, 1.06, 3.75, 5.95, 0.62);
		const all = "ARCADE";
		const step = (sign.height - 10) / all.length;
		const height = step / 1.32;
		const centre = (i: number): TVec => [sign.cx, sign.cy + (i - (all.length - 1) / 2) * step];
		const steady: TShape[] = [];
		[...all].forEach((letter, i) => {
			const shape = lettering(`Arcade ${letter}`, letter, centre(i), height, {
				stroke: stroke("#eaffff", 1.6),
				glow: glow(CYAN, 7, 2.2),
			});

			if (i === 3) {
				tracks.push(
					flicker(
						shape,
						[
							[0.4, 0.5],
							[1.1, 0.12],
							[1.5, 0.9],
							[2.9, 0.07],
							[3.4, 1.6],
							[5.3, 0.1],
							[6.2, 0.7],
							[7.3, 0.4],
						],
						0.08,
					),
				);
			}

			steady.push(shape);
		});
		put(1.06, ...steady);
		bloom("Arcade", 1.06, [sign.cx, sign.cy], sign.width * 1.6, sign.height * 0.7, CYAN, 0.24);
		reflect("Arcade", sign.cx, sign.width * 0.7, 1.06, CYAN);
	}
	// A light box: open all night.
	{
		const sign = board("All night", -1, -3.1, 1.7, 3.3, 3.95, 0.95);
		put(
			1.7,
			patch(
				"All night light",
				box(sign.x0 + 3, sign.y0 + 3, sign.x1 - 3, sign.y1 - 3),
				gradient("#fff6c9", "#ffcf4a"),
				{
					glow: glow(AMBER, 9, 1),
				},
			),
			lettering("All night letters", "24H", [sign.cx, sign.cy], sign.height * 0.5, {
				fill: solid("#2a1200"),
			}),
		);
		reflect("All night", sign.cx, sign.width * 0.6, 1.7, AMBER, 0.8);
	}
	{
		const sign = board("Sushi", -1, -3.1, 2.12, 4.35, 6.3, 0.6);
		put(
			2.12,
			patch(
				"Sushi light",
				box(sign.x0 + 2, sign.y0 + 2, sign.x1 - 2, sign.y1 - 2),
				gradient("#ff5a4a", "#c81e2e"),
				{
					glow: glow(RED, 8, 1.1),
				},
			),
			lettering(
				"Sushi letters",
				"SUSHI",
				[sign.cx, sign.cy],
				sign.width * 0.44,
				{ fill: solid("#fff1d6") },
				{ isVertical: true },
			),
		);
		reflect("Sushi", sign.cx, sign.width, 2.12, RED);
	}
	// The hotel on the corner: the tallest sign in the street.
	{
		const sign = board("Hotel", 1, RIGHT_WALL, CORNER - 0.02, 2.6, 5.6, 0.85);
		const letters = tube(
			"Hotel tubes",
			kanaStrokes("ホテル", [sign.cx, sign.cy - sign.height * 0.05], sign.width * 0.62, true),
			VIOLET,
			3,
		);
		const frame = tube(
			"Hotel frame",
			[box(sign.x0 + 6, sign.y0 + 6, sign.x1 - 6, sign.y1 - 6)],
			PINK,
			1.8,
			true,
		);
		tracks.push(
			flicker(
				frame,
				[
					[4.1, 0.05],
					[4.2, 0.04],
					[4.32, 0.3],
				],
				0.2,
			),
		);
		put(CORNER - 0.02, frame, letters);
		const small = lettering("Hotel, small", "HOTEL", [sign.cx, sign.y1 - 20], 13, {
			stroke: stroke("#ffffff", 1.2),
			glow: glow(VIOLET, 5, 2),
		});
		put(CORNER - 0.02, small);
		bloom(
			"Hotel",
			CORNER - 0.02,
			[sign.cx, sign.cy],
			sign.width * 1.7,
			sign.height * 0.72,
			VIOLET,
			0.34,
		);
		reflect("Hotel", sign.cx, sign.width * 0.6, CORNER, VIOLET, 1.1);
	}
	{
		const sign = board("Club", 1, RIGHT_WALL, 1.78, 3.2, 3.95, 1.5);
		const letters = lettering("Club tubes", "CLUB", [sign.cx, sign.cy], sign.height * 0.5, {
			stroke: stroke("#ffffff", 1.8),
			glow: glow(PINK, 8, 2.3),
		});
		tracks.push(
			flicker(
				letters,
				[
					[2.2, 0.08],
					[6.6, 0.05],
					[6.72, 0.06],
				],
				0.3,
			),
		);
		put(1.78, letters);
		bloom("Club", 1.78, [sign.cx, sign.cy], sign.width * 0.85, sign.height * 1.5, PINK, 0.3, [
			[2.2, 0.08],
			[6.6, 0.05],
			[6.72, 0.06],
		]);
		reflect("Club", sign.cx, sign.width * 0.6, 1.78, PINK);
	}
	{
		const sign = board("Live", 1, RIGHT_WALL, 2.35, 4.5, 6.3, 0.6);
		put(
			2.35,
			patch(
				"Live light",
				box(sign.x0 + 2, sign.y0 + 2, sign.x1 - 2, sign.y1 - 2),
				gradient("#9bffcf", "#1fbf75"),
				{
					glow: glow(GREEN, 7, 1.1),
				},
			),
			lettering(
				"Live letters",
				"LIVE",
				[sign.cx, sign.cy],
				sign.width * 0.46,
				{ fill: solid("#04301c") },
				{ isVertical: true },
			),
		);
		reflect("Live", sign.cx, sign.width, 2.35, GREEN);
	}

	// Further down, signs are only their colours.
	const farSigns: [
		side: -1 | 1,
		depth: number,
		bottom: number,
		height: number,
		width: number,
		color: string,
	][] = [
		[-1, 2.75, 2.5, 1.5, 0.45, CYAN],
		[-1, 3.2, 4.3, 0.55, 0.9, PINK],
		[-1, 3.5, 2.7, 0.6, 0.8, AMBER],
		[-1, 4.0, 3.6, 2.0, 0.45, PINK],
		[-1, 4.7, 2.7, 0.6, 0.85, GREEN],
		[-1, 5.5, 3.6, 1.7, 0.45, RED],
		[-1, 6.5, 2.7, 0.7, 0.9, CYAN],
		[-1, 7.8, 3.6, 1.8, 0.5, VIOLET],
		[-1, 9.2, 2.7, 0.8, 0.9, AMBER],
		[-1, 11.5, 3.4, 1.8, 0.6, PINK],
		[1, 3.0, 2.6, 0.6, 0.85, AMBER],
		[1, 3.5, 3.5, 1.9, 0.45, CYAN],
		[1, 4.2, 2.6, 0.6, 0.9, RED],
		[1, 4.9, 3.5, 1.8, 0.45, PINK],
		[1, 5.8, 2.7, 0.7, 0.85, VIOLET],
		[1, 6.8, 3.7, 1.9, 0.5, GREEN],
		[1, 8.2, 2.7, 0.8, 0.9, CYAN],
		[1, 10, 3.6, 1.8, 0.6, AMBER],
		[1, 13, 2.8, 1.6, 0.6, PINK],
	];
	farSigns.forEach(([side, depth, bottom, height, width, color], i) => {
		const wallX = side < 0 ? LEFT_WALL + 0.15 : 2.8;
		const inner = wallX - side * 0.1;
		const outer = inner - side * width;
		const [x0, y0] = spot(Math.min(inner, outer), bottom + height, depth);
		const [x1, y1] = spot(Math.max(inner, outer), bottom, depth);
		const isTall = y1 - y0 > x1 - x0;
		const short = Math.min(x1 - x0, y1 - y0);
		const long = Math.max(x1 - x0, y1 - y0);
		// Writing too far off to read: a few characters, as many as fit.
		const count = Math.max(Math.min(Math.floor(long / (short * 0.8)), 4), 1);
		const size = Math.min(short * 0.62, (long * 0.86) / (count * 1.14));
		const words = Array.from({ length: count }, () => pick(KANA_CHARACTERS)).join("");
		const writing = kanaStrokes(words, [(x0 + x1) / 2, (y0 + y1) / 2], size, isTall);
		const reach = Math.max(18 * scaleShare(depth), 3);
		const name = `Sign ${i + 1}`;
		const shapes: TShape[] = [];

		if (i % 3 === 0) {
			// Tubes on a dark board.
			shapes.push(
				patch(`${name} board`, box(x0, y0, x1, y1), solid("#0a0b18")),
				parts(`${name} tubes`, writing, false, {
					stroke: stroke("#ffffff", Math.max(size * 0.09, 0.8)),
					glow: glow(color, reach, 2.4),
				}),
			);
		} else {
			// A light box with dark writing.
			shapes.push(
				patch(`${name} light`, box(x0, y0, x1, y1), gradient("#ffffff", color, 90, color), {
					glow: glow(color, reach, 1.5),
				}),
				parts(`${name} writing`, writing, false, {
					stroke: stroke("#0a0b18cc", Math.max(size * 0.11, 0.8)),
				}),
			);
		}

		const lit = shapes[shapes.length - (i % 3 === 0 ? 1 : 2)];

		if (i % 4 === 1) {
			lit.effects = [effect("blink", { amount: 0.86, cycleCount: 2 + (i % 3), phase: random() })];
		}

		if (i % 5 === 2) {
			lit.effects = [effect("fade", { amount: 0.5, cycleCount: 3, phase: random() })];
		}

		put(depth, ...shapes);

		if (depth < 8) {
			reflect(name, (x0 + x1) / 2, x1 - x0, depth, color, 0.8);
		}
	});

	// The signal at the crossing: its green man blinks, as it does when time is nearly up.
	{
		const depth = 1.52;
		const at = (x: number, y: number) => spot(2.32 + x, y, depth);
		put(
			depth,
			parts("Signal post", [[at(0, 0), at(0, 3.05)]], false, {
				stroke: stroke("#1c1f36", 3.2, { cap: "butt" }),
			}),
			patch(
				"Signal",
				[at(-0.2, 2.35), at(0.2, 2.35), at(0.2, 3.15), at(-0.2, 3.15)],
				gradient("#1c1f36", "#0a0b14"),
				{
					stroke: stroke("#2c3156", 1),
				},
			),
			patch(
				"Signal hood",
				[at(-0.24, 3.15), at(0.24, 3.15), at(0.2, 3.22), at(-0.2, 3.22)],
				solid("#0a0b14"),
			),
			patch(
				"Signal, stop",
				[at(-0.13, 2.8), at(0.13, 2.8), at(0.13, 3.08), at(-0.13, 3.08)],
				solid("#3a1010"),
			),
			patch(
				"Signal, walk",
				[at(-0.13, 2.43), at(0.13, 2.43), at(0.13, 2.71), at(-0.13, 2.71)],
				solid("#7dffb0"),
				{
					glow: glow(GREEN, 8, 2.2),
					effects: [effect("blink", { amount: 0.5, cycleCount: 12 })],
				},
			),
		);
		reflect("Signal", at(0, 0)[0], 10, depth, GREEN, 0.6);
	}

	// A fish in tubes on the corner building, between the windows: the place does grilled eel.
	{
		const fish = (x: number, y: number) => corner(3.05 + x * 1.7, 4.02 + y * 0.9);
		const body = curves(
			"Fish",
			[
				[fish(0.02, 0), fish(0.2, 0.34), fish(0.5, 0.42), fish(0.76, 0.2), fish(0.98, -0.36)],
				[fish(0.02, 0), fish(0.2, -0.34), fish(0.5, -0.42), fish(0.76, -0.2), fish(0.98, 0.36)],
				[fish(0.98, -0.36), fish(0.9, 0), fish(0.98, 0.36)],
				[fish(0.36, 0.3), fish(0.42, 0), fish(0.36, -0.3)],
				[fish(0.52, 0.3), fish(0.58, 0), fish(0.52, -0.3)],
			],
			{ stroke: stroke("#ffffff", 2.2), glow: glow(PINK, 9, 2.3) },
		);
		const [ex, ey] = fish(0.17, 0.08);
		const eye = tube("Fish eye", [oval(ex, ey, 3, 3, 8)], CYAN, 1.6, true);
		tracks.push(
			flicker(
				body,
				[
					[3.05, 0.05],
					[3.16, 0.04],
					[7.5, 0.1],
				],
				0.25,
			),
		);
		// What the place sells, as a text set along a curve under the fish's belly (not its tail).
		const arc = curves(
			"Fish words' line",
			[
				[
					fish(-0.04, -0.5),
					fish(0.18, -0.61),
					fish(0.42, -0.65),
					fish(0.66, -0.61),
					fish(0.88, -0.5),
				],
			],
			{ stroke: stroke(withAlpha(PINK, 0.25), 1, { widthProfile: profile("taperBoth") }) },
		);
		const words = textOnLine(arc, {
			content: "GRILLED EEL",
			fontId: "grotesk",
			size: 10,
			letterSpacing: 0.3,
			fill: solid(mixColors(CYAN, "#ffffff", 0.6)),
			look: { glow: glow(CYAN, 6, 1.8) },
		});
		words.name = "Fish words";
		tracks.push(flicker(words, [[5.2, 0.06]], 0.3));
		put(CORNER - 0.005, body, eye, arc, words);
		bloom("Fish", CORNER - 0.005, fish(0.5, 0), 130, 80, PINK, 0.26, [
			[3.05, 0.05],
			[3.16, 0.04],
			[7.5, 0.1],
		]);
	}

	// ---------------------------------------------------------------- overhead

	// Cables from wall to wall, and a string of lanterns across the street.
	const sag = (from: TVec, to: TVec, drop: number, count = 8): TVec[] =>
		Array.from({ length: count + 1 }, (_, i): TVec => {
			const t = i / count;

			return [
				from[0] + (to[0] - from[0]) * t,
				from[1] + (to[1] - from[1]) * t + Math.sin(t * Math.PI) * drop,
			];
		});
	put(
		3.2,
		curves(
			"Cables, far",
			[
				sag(spot(LEFT_WALL, 6.2, 3.2), spot(2.9, 5.6, 3.2), 9),
				sag(spot(LEFT_WALL, 5.4, 4.6), spot(2.7, 6.0, 4.6), 7),
			],
			{ stroke: stroke("#05060dcc", 1.1) },
		),
	);
	const string = sag(spot(-3.1, 4.9, 2.0), spot(RIGHT_WALL, 4.6, 2.0), 22, 12);
	put(
		2.0,
		curves("Lantern string", [string], { stroke: stroke("#05060dee", 1.2) }),
		parts(
			"Lanterns on the string",
			string.slice(1, -1).map(([x, y]) => oval(x, y + 6, 3.6, 4.6, 8)),
			true,
			{
				fill: gradient("#fff0c0", "#ff7a3c"),
				glow: glow("#ff7a3c", 7, 1.7),
				effects: [
					effect("sway", { amount: 1.2, cycleCount: 2 }),
					effect("fade", { amount: 0.12, cycleCount: 9 }),
				],
			},
		),
	);
	put(
		0.5,
		curves(
			"Cables",
			[
				sag([1236, -10], spot(LEFT_WALL, 4.6, 1.4), 36),
				sag([1244, 30], spot(LEFT_WALL, 5.3, 0.6), 60),
				sag([1240, 64], spot(-3.1, 6.6, 2.2), 30),
				sag([1250, 6], spot(RIGHT_WALL, 6.9, 2.0), 14),
			],
			{ stroke: stroke("#04050bee", 1.6) },
		),
	);

	// ---------------------------------------------------------------- the noodle stall

	const STALL = 0.56;
	const stall = (x: number, y: number) => spot(x, y, STALL);
	const stallBox = (left: number, right: number, bottom: number, top: number) =>
		facing(left, right, bottom, top, STALL);
	const stallLeft = -3.02;
	const stallRight = -0.86;
	const m = metreAt(STALL);

	put(
		STALL + 0.3,
		patch(
			"Stall's light on the road",
			onRoad(stallLeft - 0.9, stallRight + 1.5, 0.05, 1.05),
			radial("#ffb45c59", "#ffb45c00", [0.45, 0.55], 0.62),
		),
		patch(
			"Stall's light on the wall",
			onWall(LEFT_WALL, 0.1, 1.0, 0, 3.2),
			radial("#ff9a4a40", "#ff9a4a00", [0.6, 0.75], 0.7),
		),
	);

	// Inside: the light itself, the shelf at the back, the cook and his pots.
	put(
		STALL + 0.06,
		patch(
			"Stall inside",
			stallBox(stallLeft + 0.06, stallRight - 0.06, 0.95, 2.08),
			radial("#fff0c4", "#ff9438", [0.5, 0.35], 0.75),
			{
				glow: glow("#ff8a2a", 20, 0.75),
				effects: [effect("fade", { amount: 0.05, cycleCount: 11 })],
			},
		),
	);
	const bottles: TVec[][] = [];

	for (let x = stallLeft + 0.2; x < stallRight - 0.25; x += 0.11) {
		const tall = between(0.12, 0.26);
		bottles.push(stallBox(x, x + 0.06, 1.72, 1.72 + tall));
	}

	put(
		STALL + 0.05,
		parts("Bottles", bottles, true, { fill: solid("#7a2e0c") }),
		parts("Stall shelf", [[stall(stallLeft + 0.12, 1.71), stall(stallRight - 0.12, 1.71)]], false, {
			stroke: stroke("#5a2408", 2.5, { cap: "butt" }),
		}),
		// The cook, bent over the pots.
		patch(
			"Cook",
			[
				stall(-1.82, 0.95),
				stall(-1.86, 1.34),
				stall(-1.76, 1.5),
				stall(-1.66, 1.54),
				stall(-1.67, 1.6),
				stall(-1.7, 1.69),
				stall(-1.64, 1.78),
				stall(-1.54, 1.8),
				stall(-1.46, 1.74),
				stall(-1.44, 1.64),
				stall(-1.48, 1.57),
				stall(-1.4, 1.52),
				stall(-1.28, 1.4),
				stall(-1.22, 0.95),
			],
			solid("#3a1606"),
		),
		patch(
			"Cook's headband",
			[stall(-1.7, 1.7), stall(-1.44, 1.7), stall(-1.44, 1.745), stall(-1.7, 1.745)],
			solid("#fff1d6"),
		),
		parts("Pots", [stallBox(-2.72, -2.32, 0.98, 1.3), stallBox(-2.22, -1.96, 0.98, 1.2)], true, {
			fill: gradient("#5a2a12", "#2a1206"),
		}),
	);
	// Steam off the pots, drifting up into the awning.
	const wisp = (x: number, from: number, to: number, lean: number): TVec[] =>
		Array.from(
			{ length: 6 },
			(_, i): TVec =>
				stall(x + lean * (i / 5) + Math.sin(i * 1.7) * 0.03, from + ((to - from) * i) / 5),
		);
	put(
		STALL + 0.045,
		curves(
			"Steam in the stall",
			[wisp(-2.6, 1.32, 1.95, 0.1), wisp(-2.45, 1.32, 2.0, -0.06), wisp(-2.1, 1.22, 1.85, 0.08)],
			{
				stroke: stroke("#fff6e0", 7, {
					widthProfile: profile("taperBoth"),
					paint: {
						kind: "linear",
						stops: [
							{ offset: 0, color: "#fff6e000" },
							{ offset: 0.45, color: "#fff6e066" },
							{ offset: 1, color: "#fff6e000" },
						],
						gradientAngle: 90,
						span: "shape",
					},
				}),
				effects: [
					effect("wave", { amount: 3.5, cycleCount: 2, angle: -90, waveLength: 70 }),
					effect("fade", { amount: 0.4, cycleCount: 3 }),
				],
			},
		),
	);

	// The counter, its posts and its wheels.
	const planks: TVec[][] = [];

	for (let x = stallLeft + 0.3; x < stallRight; x += 0.3) {
		planks.push([stall(x, 0.2), stall(x, 0.93)]);
	}

	put(
		STALL + 0.04,
		parts(
			"Stall wheels",
			[
				oval(...stall(stallLeft + 0.38, 0.2), m * 0.2, m * 0.2, 14),
				oval(...stall(stallRight - 0.38, 0.2), m * 0.2, m * 0.2, 14),
			],
			true,
			{ fill: solid("#07080e"), stroke: stroke("#3a2a22", 2) },
		),
		patch("Counter", stallBox(stallLeft, stallRight, 0.18, 1.0), gradient("#5a2c14", "#190b06")),
		parts("Counter planks", planks, false, { stroke: stroke("#00000055", 1.2, { cap: "butt" }) }),
		parts("Counter edge", [[stall(stallLeft - 0.04, 1.0), stall(stallRight + 0.04, 1.0)]], false, {
			stroke: stroke("#ffcf8a", 3, { cap: "butt" }),
		}),
		parts(
			"Menu slips",
			[
				stallBox(-2.86, -2.68, 0.52, 0.9),
				stallBox(-2.62, -2.44, 0.52, 0.9),
				stallBox(-2.38, -2.2, 0.52, 0.9),
			],
			true,
			{ fill: gradient("#fff1d6", "#d8b98a") },
		),
		parts(
			"Menu writing",
			[-2.77, -2.53, -2.29].flatMap((x): TVec[][] => [
				[stall(x, 0.84), stall(x, 0.6)],
				[stall(x - 0.045, 0.8), stall(x - 0.045, 0.66)],
			]),
			false,
			{ stroke: stroke("#3a1606", 1.6, { dashLength: 3, dashGap: 2, cap: "butt" }) },
		),
		parts(
			"Stall posts",
			[
				[stall(stallLeft + 0.03, 0.18), stall(stallLeft + 0.03, 2.12)],
				[stall(stallRight - 0.03, 0.18), stall(stallRight - 0.03, 2.12)],
			],
			false,
			{ stroke: stroke("#2a1208", 5, { cap: "butt" }) },
		),
		// Bowls left on the counter.
		parts(
			"Bowls",
			[
				[stall(-2.5, 1.02), stall(-2.26, 1.02), stall(-2.3, 1.12), stall(-2.46, 1.12)],
				[stall(-1.58, 1.02), stall(-1.34, 1.02), stall(-1.38, 1.12), stall(-1.54, 1.12)],
			],
			true,
			{ fill: gradient("#fff7ea", "#c9b39a") },
		),
	);

	// The roof and its striped edge, wet and catching the signs.
	const roofLeft = stallLeft - 0.18;
	const roofRight = stallRight + 0.18;
	const scallops: TVec[] = [];
	const scallopCount = 12;

	for (let i = 0; i <= scallopCount; i++) {
		const x = roofLeft + ((roofRight - roofLeft) * i) / scallopCount;
		scallops.push(stall(x, 2.08));

		if (i < scallopCount) {
			scallops.push(stall(x + (roofRight - roofLeft) / scallopCount / 2, 1.99));
		}
	}

	const stripeBands: TVec[][] = [];

	for (let i = 0; i < scallopCount; i += 2) {
		const x0 = roofLeft + ((roofRight - roofLeft) * i) / scallopCount;
		const x1 = roofLeft + ((roofRight - roofLeft) * (i + 1)) / scallopCount;
		stripeBands.push([
			stall(x0, 2.2),
			stall(x1, 2.2),
			stall(x1, 2.08),
			stall((x0 + x1) / 2, 1.99),
			stall(x0, 2.08),
		]);
	}

	put(
		STALL + 0.02,
		patch(
			"Stall roof",
			[
				stall(roofLeft + 0.1, 2.5),
				stall(roofRight - 0.1, 2.5),
				stall(roofRight, 2.2),
				stall(roofLeft, 2.2),
			],
			gradient("#3a1420", "#1c0a10"),
		),
		patch(
			"Awning",
			[stall(roofLeft, 2.2), stall(roofRight, 2.2), ...scallops.reverse()],
			solid("#b3202c"),
		),
		parts("Awning stripes", stripeBands, true, { fill: solid("#f6e7d0") }),
		parts(
			"Rain on the roof",
			[[stall(roofLeft + 0.12, 2.5), stall(roofRight - 0.12, 2.5)]],
			false,
			{ stroke: stroke("#8fe6ff99", 1.6) },
		),
	);

	// The curtain over the counter: noodles, one sound to a panel.
	const panels: TVec[][] = [];
	const curtainLeft = stallLeft + 0.2;
	const panelWidth = (stallRight - 0.2 - curtainLeft) / 4;

	for (let i = 0; i < 4; i++) {
		const x = curtainLeft + i * panelWidth;
		panels.push([
			stall(x + 0.015, 2.0),
			stall(x + panelWidth - 0.015, 2.0),
			stall(x + panelWidth - 0.015, 1.72),
			stall(x + panelWidth - 0.015, 1.47),
			stall(x + 0.015, 1.47),
			stall(x + 0.015, 1.72),
		]);
	}

	const sway = effect("wave", { amount: 1.6, cycleCount: 2, angle: 90, waveLength: 150 });
	const [curtainX, curtainY] = stall(curtainLeft + panelWidth * 2, 1.735);
	put(
		STALL + 0.01,
		parts("Curtain panels", panels, true, {
			fill: gradient("#27357f", "#141b4a"),
			effects: [sway],
		}),
		parts(
			"Curtain: noodles",
			kanaStrokes("ラーメン", [curtainX, curtainY], m * panelWidth * 0.5).map((line) => line),
			false,
			{
				stroke: stroke(PAPER, 3.2),
				effects: [{ ...sway }],
			},
		),
	);
	// Kana are laid out touching; on the curtain each one sits in the middle of its own panel.
	{
		const writing = scene[scene.length - 1].shape;
		const size = m * panelWidth * 0.5;
		const step = size * 1.14;

		for (const point of writing.points) {
			const index = Math.min(Math.max(Math.round((point.x - curtainX) / step + 1.5), 0), 3);
			point.x += (index - 1.5) * (m * panelWidth - step);
		}
	}

	// Two paper lanterns at the corners, swinging a little in the wet.
	for (const [x, phase] of [
		[roofLeft + 0.02, 0],
		[roofRight - 0.02, 0.4],
	] as [number, number][]) {
		const [lx, ly] = stall(x, 1.74);
		const lantern = patch(
			"Lantern",
			oval(lx, ly, m * 0.17, m * 0.23, 18),
			radial("#fff3c4", "#ff3a1c", [0.5, 0.5], 0.62),
			{
				glow: glow("#ff4a22", 16, 1.5),
				origin: stall(x, 2.06),
				effects: [
					effect("sway", { amount: 5, cycleCount: 2, phase }),
					effect("fade", { amount: 0.1, cycleCount: 7, phase }),
				],
			},
		);
		const ribs = parts(
			"Lantern ribs",
			[
				...[-0.13, -0.05, 0.04, 0.12].map((dy): TVec[] => {
					const half = m * 0.17 * Math.sqrt(1 - (dy / 0.23) ** 2);

					return [
						[lx - half, ly + m * dy],
						[lx + half, ly + m * dy],
					];
				}),
				[stall(x, 2.06), stall(x, 1.97)],
			],
			false,
			{
				stroke: stroke("#7a120688", 1.2, { cap: "butt" }),
				origin: stall(x, 2.06),
				effects: [effect("sway", { amount: 5, cycleCount: 2, phase })],
			},
		);
		const caps = parts(
			"Lantern caps",
			[
				box(lx - m * 0.08, ly - m * 0.26, lx + m * 0.08, ly - m * 0.21),
				box(lx - m * 0.08, ly + m * 0.21, lx + m * 0.08, ly + m * 0.26),
			],
			true,
			{
				fill: solid("#150a08"),
				origin: stall(x, 2.06),
				effects: [effect("sway", { amount: 5, cycleCount: 2, phase })],
			},
		);
		put(STALL, lantern, ribs, caps);
		bloom("Lantern", STALL, [lx, ly], m * 0.62, m * 0.62, "#ff5a2a", 0.34);
		reflect("Lantern", lx, m * 0.3, STALL, "#ff4a22", 0.9);
	}

	// Stools, and two people eating with their backs to the rain.
	const stools: TVec[][] = [];
	const stoolLegs: TVec[][] = [];

	for (const x of [-2.42, -1.92, -1.42]) {
		stools.push(facing(x - 0.17, x + 0.17, 0.58, 0.64, STALL - 0.1));
		stoolLegs.push(
			[spot(x - 0.13, 0.58, STALL - 0.1), spot(x - 0.17, 0, STALL - 0.1)],
			[spot(x + 0.13, 0.58, STALL - 0.1), spot(x + 0.17, 0, STALL - 0.1)],
			[spot(x - 0.15, 0.24, STALL - 0.1), spot(x + 0.15, 0.24, STALL - 0.1)],
		);
	}

	put(
		STALL - 0.1,
		parts("Stool legs", stoolLegs, false, { stroke: stroke("#0a0b12", 2.6) }),
		parts("Stools", stools, true, { fill: solid("#141622"), stroke: stroke("#ffb15c66", 1) }),
	);
	const seated = (x: number, lean: number, name: string, rim: string) => {
		const at = (dx: number, y: number) =>
			spot(x + dx + lean * Math.max(y - 0.62, 0), y, STALL - 0.1);
		const shape = patch(
			name,
			[
				at(-0.2, 0.1),
				at(-0.08, 0.1),
				at(-0.07, 0.6),
				at(0.07, 0.6),
				at(0.08, 0.1),
				at(0.2, 0.1),
				at(0.25, 0.66),
				at(0.27, 0.92),
				at(0.26, 1.22),
				at(0.11, 1.3),
				at(0.09, 1.36),
				at(0.115, 1.45),
				at(0.08, 1.54),
				at(0, 1.57),
				at(-0.08, 1.54),
				at(-0.115, 1.45),
				at(-0.09, 1.36),
				at(-0.11, 1.3),
				at(-0.26, 1.22),
				at(-0.27, 0.92),
				at(-0.25, 0.66),
			],
			gradient("#12131f", INK),
			{
				stroke: stroke(rim, 1.3),
				effects: [effect("float", { amount: 0.7, cycleCount: 3, phase: x })],
			},
		);
		put(STALL - 0.11, shape);
	};
	seated(-2.42, 0.03, "Someone eating", "#ffb15c99");
	seated(-1.42, -0.04, "Someone else eating", "#ffb15c99");
	// An umbrella leant on the counter, dripping.
	put(
		STALL - 0.12,
		parts(
			"Umbrella against the counter",
			[
				[
					spot(-0.98, 0.02, STALL - 0.1),
					spot(-0.9, 0.98, STALL - 0.1),
					spot(-0.86, 1.02, STALL - 0.1),
					spot(-0.82, 0.98, STALL - 0.1),
				],
			],
			false,
			{ stroke: stroke("#22e0ff88", 2.2) },
		),
	);

	// A standing light box by the stall, and crates stacked against the wall.
	{
		const depth = 0.42;
		const [x0, y0] = spot(-0.62, 1.32, depth);
		const [x1, y1] = spot(-0.22, 0.22, depth);
		put(
			depth,
			parts(
				"Standing sign feet",
				[
					[spot(-0.62, 0.02, depth), spot(-0.22, 0.02, depth)],
					[spot(-0.42, 0.02, depth), spot(-0.42, 0.24, depth)],
				],
				false,
				{
					stroke: stroke("#0a0b12", 3),
				},
			),
			patch("Standing sign", box(x0, y0, x1, y1), gradient("#fff6dc", "#ffd27a"), {
				glow: glow(WARM, 12, 0.9),
			}),
			lettering(
				"Standing sign letters",
				"RAMEN",
				[(x0 + x1) / 2, (y0 + y1) / 2],
				(x1 - x0) * 0.44,
				{ fill: solid("#b3202c") },
				{ isVertical: true },
			),
		);
		reflect("Standing sign", (x0 + x1) / 2, x1 - x0, depth, "#ffd27a", 1.2);
		const crates: TVec[][] = [];
		const crateLines: TVec[][] = [];

		for (const [x, y] of [
			[-3.26, 0],
			[-3.26, 0.34],
			[-3.26, 0.68],
			[-2.8, 0],
		] as [number, number][]) {
			crates.push(facing(x, x + 0.42, y, y + 0.32, 0.3));
			crateLines.push(
				[spot(x + 0.14, y, 0.3), spot(x + 0.14, y + 0.32, 0.3)],
				[spot(x + 0.28, y, 0.3), spot(x + 0.28, y + 0.32, 0.3)],
			);
		}

		put(
			0.3,
			parts("Crates", crates, true, {
				fill: gradient("#8f7424", "#352a0a"),
				stroke: stroke("#2a2006", 1.2),
			}),
			parts("Crate slats", crateLines, false, {
				stroke: stroke("#2a200688", 1.2, { cap: "butt" }),
			}),
		);
	}

	// ---------------------------------------------------------------- people

	/** Someone standing, seen from behind or in front: at this distance it's the same outline. */
	const person = (name: string, x: number, depth: number, rim: string, tall = 1.7) => {
		const k = tall / 1.78;
		const at = (dx: number, y: number) => spot(x + dx * k, y * k, depth);

		return patch(
			name,
			[
				at(-0.16, 0),
				at(-0.04, 0),
				at(-0.02, 0.82),
				at(0.02, 0.82),
				at(0.04, 0),
				at(0.16, 0),
				at(0.21, 0.86),
				at(0.25, 1.44),
				at(0.1, 1.52),
				at(0.09, 1.58),
				at(0.115, 1.67),
				at(0.075, 1.76),
				at(0, 1.79),
				at(-0.075, 1.76),
				at(-0.115, 1.67),
				at(-0.09, 1.58),
				at(-0.1, 1.52),
				at(-0.25, 1.44),
				at(-0.21, 0.86),
			],
			gradient("#141523", INK),
			{ stroke: stroke(rim, 1.2) },
		);
	};
	/** An umbrella over someone's head: clear plastic unless it's given a colour. */
	const umbrella = (
		name: string,
		x: number,
		depth: number,
		top: number,
		fill: string,
		rim: string,
	) => {
		const at = (dx: number, y: number) => spot(x + dx, y, depth);
		const canopy: TVec[] = [];
		const count = 10;

		for (let i = 0; i <= count; i++) {
			const turn = Math.PI - (i / count) * Math.PI;
			canopy.push(at(Math.cos(turn) * 0.56, top - 0.3 + Math.sin(turn) * 0.3));
		}

		for (let i = 3; i >= 1; i--) {
			canopy.push(at(-0.56 + (1.12 * (i - 0.5)) / 3.5 + 0.08, top - 0.26));
			canopy.push(at(-0.56 + (1.12 * (i - 1)) / 3.5 + 0.16, top - 0.3));
		}

		return [
			parts(`${name} handle`, [[at(0.02, top - 0.28), at(0.02, top - 0.92)]], false, {
				stroke: stroke("#0a0b12", 1.6),
			}),
			patch(name, canopy, gradient(fill, `${fill.slice(0, 7)}22`), { stroke: stroke(rim, 1.3) }),
		];
	};
	const walker = (
		name: string,
		x: number,
		depth: number,
		rim: string,
		canopy: string,
		canopyRim: string,
		tall = 1.7,
	) => {
		const bob = effect("float", { amount: 0.9, cycleCount: 4, phase: x });
		const body = person(name, x, depth, rim, tall);
		const cover = umbrella(`${name}'s umbrella`, x + 0.03, depth, tall + 0.5, canopy, canopyRim);

		for (const shape of [body, ...cover]) {
			shape.effects = [{ ...bob }];
		}

		put(depth, cover[0], body, cover[1]);
	};
	walker(
		"Someone at the machines",
		3.3,
		CORNER - 0.22,
		"#bfe9ffb3",
		"#dff3ff3d",
		"#dff3ffcc",
		1.66,
	);
	walker("Someone waiting to cross", 1.45, 1.5, "#ff3d9a99", "#1a1c2ee6", "#ff3d9a99", 1.74);
	walker("Someone walking off", -0.35, 2.5, "#22e0ff80", "#dff3ff33", "#dff3ffaa", 1.7);
	walker("A couple, one", 0.75, 4.3, "#ffb02080", "#b3202ccc", "#ffb02099", 1.68);
	walker("A couple, the other", 1.15, 4.3, "#ffb02080", "#b3202c00", "#ffb02000", 1.78);
	walker("Someone far off", -1.4, 6.8, "#ff3d9a66", "#1a1c2ee6", "#ff3d9a66", 1.7);
	walker("Someone further", 0.2, 9.5, "#22e0ff55", "#1a1c2ee6", "#22e0ff55", 1.7);

	// Someone crossing far down the street, from behind one wall to behind the other: their
	// group is moved by keyframes, set once the groups are made.
	const CROSSING = 5.6;
	walker("Passer-by", LEFT_WALL - 0.7, CROSSING, "#22e0ff88", "#ffb020cc", "#ffe9c4aa", 1.72);

	// A taxi waiting a way down, its tail lights smeared along the wet road.
	{
		const depth = 6.2;
		const car = (x: number, y: number) => spot(0.9 + x, y, depth);
		put(
			depth,
			patch(
				"Taxi",
				[
					car(-0.85, 0.2),
					car(-0.85, 0.95),
					car(-0.62, 1.42),
					car(0.62, 1.42),
					car(0.85, 0.95),
					car(0.85, 0.2),
				],
				gradient("#1c1f36", "#090a12"),
				{ stroke: stroke("#ffb02055", 1) },
			),
			patch(
				"Taxi window",
				[car(-0.58, 1.02), car(-0.46, 1.34), car(0.46, 1.34), car(0.58, 1.02)],
				gradient("#2a3a66", "#131a33"),
			),
			patch(
				"Taxi roof light",
				[car(-0.16, 1.44), car(-0.16, 1.58), car(0.16, 1.58), car(0.16, 1.44)],
				solid("#ffe08a"),
				{
					glow: glow(AMBER, 5, 1.6),
				},
			),
			parts(
				"Tail lights",
				[
					[car(-0.8, 0.62), car(-0.52, 0.62), car(-0.52, 0.78), car(-0.8, 0.78)],
					[car(0.52, 0.62), car(0.8, 0.62), car(0.8, 0.78), car(0.52, 0.78)],
				],
				true,
				{
					fill: solid("#ff6a5a"),
					glow: glow(RED, 7, 2.2),
					effects: [effect("fade", { amount: 0.25, cycleCount: 2 })],
				},
			),
		);
		reflect("Tail light", car(-0.66, 0)[0], 9, depth, RED, 1.3);
		reflect("Tail light, right", car(0.66, 0)[0], 9, depth, RED, 1.3);
	}

	// A cat on the crates, watching the stall.
	{
		const depth = 0.3;
		const cat = (x: number, y: number) => spot(-3.06 + x, 1.0 + y, depth);
		put(
			depth - 0.01,
			patch(
				"Cat",
				[
					cat(-0.12, 0),
					cat(-0.15, 0.2),
					cat(-0.1, 0.34),
					cat(-0.12, 0.44),
					cat(-0.11, 0.52),
					cat(-0.07, 0.46),
					cat(0, 0.46),
					cat(0.04, 0.52),
					cat(0.05, 0.42),
					cat(0.03, 0.34),
					cat(0.1, 0.2),
					cat(0.13, 0),
				],
				solid(INK),
				{ stroke: stroke("#ffb15c88", 1.2) },
			),
			curves("Cat's tail", [[cat(0.1, 0.03), cat(0.22, 0.02), cat(0.3, 0.1), cat(0.27, 0.22)]], {
				stroke: stroke(INK, 6.5, { cap: "round", widthProfile: profile("taperEnd") }),
				origin: cat(0.1, 0.03),
				effects: [effect("sway", { amount: 9, cycleCount: 3 })],
			}),
			parts(
				"Cat's eyes",
				[oval(...cat(-0.065, 0.39), 1.6, 1.6, 6), oval(...cat(-0.005, 0.39), 1.6, 1.6, 6)],
				true,
				{
					fill: solid("#d8ff7a"),
					glow: glow(GREEN, 3, 1.6),
					effects: [effect("blink", { amount: 0.96, cycleCount: 2, phase: 0.3 })],
				},
			),
		);
	}

	// ---------------------------------------------------------------- the wet road

	const puddles: [x: number, depth: number, wide: number, deep: number, color: string][] = [
		[-0.4, 0.34, 1.5, 0.11, "#ff3d9a"],
		[1.3, 0.72, 1.2, 0.1, "#bfe9ff"],
		[-1.5, 1.25, 1.1, 0.12, "#ffb020"],
		[0.5, 2.6, 1.3, 0.16, "#22e0ff"],
		[-0.9, 4.0, 1.2, 0.2, "#ff3d9a"],
	];
	puddles.forEach(([x, depth, wide, deep, color], i) => {
		const [cx, cy] = spot(x, 0, depth);
		const rx = (metreAt(depth) * wide) / 2;
		const ry = Math.max(rx * deep * 1.6, 2);
		put(
			12 - i * 0.01,
			patch(
				`Puddle ${i + 1}`,
				oval(cx, cy, rx, ry, 18),
				radial(`${color}30`, `${color}05`, [0.5, 0.5], 0.6),
				{
					effects: [effect("wiggle", { amount: 0.9, cycleCount: 2, phase: i * 0.2 })],
				},
			),
		);
	});

	// The road isn't a mirror: its roughness breaks every reflection into bars.
	{
		let depth = 0;

		for (let band = 0; band < 6; band++) {
			const lines: TVec[][] = [];

			for (let i = 0; i < 7; i++) {
				depth += 0.035 + depth * 0.09;
				const [, y] = spot(0, 0, depth);
				const start = between(-80, 0);
				lines.push([
					[start, y],
					[PAGE_WIDTH + 80, y],
				]);
			}

			put(
				depth + 0.001,
				parts(`Road's roughness ${band + 1}`, lines, false, {
					stroke: stroke("#05060c8c", Math.max(2.4 - band * 0.35, 0.7), {
						dashLength: 46 - band * 5,
						dashGap: 13 - band,
						cap: "butt",
					}),
				}),
			);
		}
	}

	// The damp in the air: what's further off is paler.
	for (const [depth, color] of [
		[2.56, "#ff5aa81a"],
		[4.45, "#ff6ab022"],
		[7.6, "#ff7ab82e"],
	] as [number, string][]) {
		put(
			depth,
			patch(
				"Damp in the air",
				box(0, HORIZON - 330, PAGE_WIDTH, HORIZON + 120),
				gradient(`${color.slice(0, 7)}00`, `${color.slice(0, 7)}00`, 90, color),
			),
		);
	}

	// Bills pasted on the near wall, and its pipe.
	put(
		0.05,
		patch("Bill", onWall(LEFT_WALL, 0.03, 0.13, 1.2, 2.05), gradient("#7a2a52", "#3a1430")),
		patch("Bill 2", onWall(LEFT_WALL, 0.14, 0.2, 1.45, 2.05), gradient("#2a5a6a", "#12303a")),
		parts(
			"Bills' writing",
			[
				[spot(LEFT_WALL, 1.9, 0.045), spot(LEFT_WALL, 1.9, 0.115)],
				[spot(LEFT_WALL, 1.75, 0.045), spot(LEFT_WALL, 1.75, 0.1)],
				[spot(LEFT_WALL, 1.4, 0.045), spot(LEFT_WALL, 1.4, 0.115)],
				[spot(LEFT_WALL, 1.9, 0.15), spot(LEFT_WALL, 1.9, 0.19)],
			],
			false,
			{ stroke: stroke("#ffffff40", 3, { cap: "butt" }) },
		),
		parts("Wall pipe", [[spot(LEFT_WALL, 0, 0.215), spot(LEFT_WALL, 2.45, 0.215)]], false, {
			stroke: stroke("#1c1f36", 5, { cap: "butt" }),
		}),
	);

	// Rings where drops land.
	for (let i = 0; i < 14; i++) {
		const depth = between(0.05, 3.2);
		const x = between(-2.4, 4.2);
		const [cx, cy] = spot(x, 0, depth);
		const rx = metreAt(depth) * 0.16;
		const ring = parts(`Drop ${i + 1}`, [oval(cx, cy, rx, rx * 0.3, 12)], true, {
			stroke: stroke("#cfe3ffaa", 1),
			opacity: 0,
		});
		ring.transform.scaleX = 0.1;
		ring.transform.scaleY = 0.1;
		const every = DURATION / (2 + (i % 3));
		const start = between(0, every - 0.7);
		const scales: [number, number, "easeOut" | "hold"][] = [[0, 0.1, "hold"]];
		const fades: [number, number, "easeOut" | "hold"][] = [[0, 0, "hold"]];

		for (let t = start; t + 0.65 < DURATION; t += every) {
			scales.push([t, 0.1, "easeOut"], [t + 0.6, 1, "hold"]);
			fades.push([t, 0.9, "easeOut"], [t + 0.6, 0, "hold"]);
		}

		tracks.push(
			track(ring, "transform.scaleX", scales),
			track(ring, "transform.scaleY", scales),
			track(ring, "opacity", fades),
		);
		put(11, ring);
	}

	// Steam from a grating in the road.
	{
		const [gx, gy] = spot(0.9, 0, 0.9);
		const g = metreAt(0.9);
		put(
			10,
			parts(
				"Grating",
				[
					oval(gx, gy, g * 0.3, g * 0.055, 14),
					...[-0.18, -0.06, 0.06, 0.18].map((dx): TVec[] => [
						[gx + g * dx, gy - g * 0.04],
						[gx + g * dx, gy + g * 0.04],
					]),
				],
				false,
				{ stroke: stroke("#8a93b466", 1.2) },
			),
		);
		const plume = (dx: number, lean: number): TVec[] =>
			Array.from(
				{ length: 7 },
				(_, i): TVec => [gx + g * (dx + lean * (i / 6) ** 1.4), gy - g * 0.18 * i],
			);
		put(
			0.85,
			curves("Steam from the grating", [plume(-0.1, -0.5), plume(0.02, 0.2), plume(0.14, 0.7)], {
				// Thin where it leaves the grating, spreading as it rises.
				stroke: stroke("#ffffff", 22, {
					cap: "round",
					widthProfile: profile("taperStart"),
					paint: {
						kind: "linear",
						stops: [
							{ offset: 0, color: "#e6ecff00" },
							{ offset: 0.6, color: "#e6ecff26" },
							{ offset: 1, color: "#e6ecff3d" },
						],
						gradientAngle: 90,
						span: "shape",
					},
				}),
				effects: [
					effect("wave", { amount: 6, cycleCount: 2, angle: -90, waveLength: 110 }),
					effect("fade", { amount: 0.45, cycleCount: 2 }),
				],
			}),
		);
	}

	// ---------------------------------------------------------------- the front of the picture

	// A pole at the corner where we stand: bands, a plate, the lamp far overhead lighting the rain.
	{
		const depth = 0.1;
		const pole = (x: number, y: number) => spot(3.3 + x, y, depth);
		put(
			depth,
			patch(
				"Pole",
				[pole(-0.14, 0), pole(-0.12, 5), pole(0.12, 5), pole(0.14, 0)],
				gradient("#262a44", "#0a0b14", 0),
				{
					stroke: stroke("#ffe9c433", 1),
				},
			),
			parts(
				"Pole bands",
				[
					[pole(-0.135, 0.9), pole(0.135, 0.9)],
					[pole(-0.13, 2.4), pole(0.13, 2.4)],
					[pole(-0.13, 2.52), pole(0.13, 2.52)],
				],
				false,
				{ stroke: stroke("#05060d", 3, { cap: "butt" }) },
			),
			patch(
				"Pole plate",
				[pole(-0.1, 1.5), pole(0.1, 1.5), pole(0.1, 2.15), pole(-0.1, 2.15)],
				gradient("#1fbf75", "#0e6b40"),
			),
			parts(
				"Pole plate writing",
				[
					[pole(-0.05, 2.05), pole(-0.05, 1.62)],
					[pole(0.03, 2.05), pole(0.03, 1.78)],
				],
				false,
				{ stroke: stroke("#eafff4", 3, { dashLength: 7, dashGap: 4, cap: "butt" }) },
			),
		);
	}

	// Rain: three sheets of it, the nearest the longest and the fastest.
	const rain = (
		name: string,
		count: number,
		dash: number,
		period: number,
		cycles: number,
		color: string,
		width: number,
	) => {
		const lines: TVec[][] = [];

		for (let i = 0; i < count; i++) {
			const x = between(-60, PAGE_WIDTH + 200);
			const top = between(-period, 0);
			lines.push([
				[x, top],
				[x - (PAGE_HEIGHT + 40 - top) * 0.16, PAGE_HEIGHT + 40],
			]);
		}

		return parts(name, lines, false, {
			stroke: stroke(color, width, { dashLength: dash, dashGap: period - dash, cap: "round" }),
			effects: [effect("flow", { amount: cycles })],
		});
	};
	put(3, rain("Rain, far off", 80, 7, 96, 58, "#9fb4ff2e", 0.8));
	put(0.95, rain("Rain", 64, 13, 170, 42, "#bcd0ff42", 1));
	put(0.02, rain("Rain, up close", 34, 26, 250, 37, "#dce8ff5c", 1.4));

	// Drips off the edge of the stall's roof.
	// Each in its own time, or they'd fall like a curtain.
	for (let group = 0; group < 3; group++) {
		put(
			STALL - 0.2,
			parts(
				"Drips off the roof",
				Array.from({ length: 3 }, (_, i): TVec[] => {
					const x = roofLeft + 0.1 + (i * 3 + group) * 0.29;

					return [spot(x, 1.99, STALL), spot(x, 0.02, STALL)];
				}),
				false,
				{
					stroke: stroke("#ffe9c499", 1.2, {
						dashLength: 5,
						dashGap: 150 + group * 37,
						dashOffset: group * 61,
					}),
					effects: [effect("flow", { amount: 7 + group * 2 })],
				},
			),
		);
	}

	// The edges of the picture fall away into the dark.
	put(
		-1,
		patch(
			"Dark at the edges",
			box(0, 0, PAGE_WIDTH, PAGE_HEIGHT),
			{
				kind: "radial",
				stops: [
					{ offset: 0, color: "#02030800" },
					{ offset: 0.6, color: "#02030800" },
					{ offset: 1, color: "#020308b3" },
				],
				gradientCenter: [0.5, 0.52],
				gradientRadius: 0.62,
				span: "shape",
				// Locked: it lies over the whole picture, and a click is meant for what's under it.
			},
			{ isLocked: true },
		),
	);

	scene.sort((a, b) => b.depth - a.depth);
	// Neighbours in the drawing order that are parts of one thing make a group, and the street
	// is kept in stretches from its far end to the front, so the layer list reads as the picture.
	const groups: TGroup[] = [];
	const stretches = STRETCHES.map((stretch) => ({ ...stretch, group: makeGroup(stretch.name) }));

	for (let from = 0; from < scene.length; ) {
		const thing = thingOf(scene[from].shape.name);
		let to = from + 1;

		while (to < scene.length && thingOf(scene[to].shape.name) === thing) {
			to += 1;
		}

		const parts = scene.slice(from, to).map((entry) => entry.shape);
		const stretch = stretches.find((one) => scene[from].depth >= one.fromDepth)?.group;

		if (parts.length > 1) {
			const group = makeGroup(nameOfThing(thing, parts), { parentId: stretch?.id ?? null });
			groups.push(group);

			for (const part of parts) {
				part.groupId = group.id;
			}
		} else if (stretch) {
			parts[0].groupId = stretch.id;
		}

		from = to;
	}

	groups.push(...stretches.map((stretch) => stretch.group));
	const passer = scene.find((entry) => entry.shape.name === "Passer-by")?.shape;

	if (passer?.groupId) {
		// Across in most of the loop, then out of sight until it starts over.
		const reach = (RIGHT_WALL + 0.7 - (LEFT_WALL - 0.7)) * metreAt(CROSSING);
		tracks.push({
			id: newId(),
			shapeId: passer.groupId,
			property: "transform.x",
			keys: [
				{ id: newId(), time: 0, value: 0, ease: "linear" },
				{ id: newId(), time: DURATION * 0.85, value: Math.round(reach), ease: "hold" },
			],
		});
	}

	return newDoc({
		name: "Neon Street",
		width: PAGE_WIDTH,
		height: PAGE_HEIGHT,
		background: {
			color: "#02030a",
			isTransparent: false,
			pattern: "none",
			patternColor: "#2ff0b426",
			patternSize: 16,
			patternLineWidth: 1,
		},
		shapes: scene.map((entry) => entry.shape),
		groups,
		animation: { duration: DURATION, framesPerSecond: 24, tracks },
		palette: [PINK, CYAN, AMBER, RED, VIOLET, GREEN, WARM, PAPER, "#141732", INK],
	});
};
