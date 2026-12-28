import { stopsOfProfile } from "#/doc/geometry/widthProfiles";
import {
	effect,
	INK,
	LEFT_WALL,
	m,
	PAPER,
	RIGHT_WALL,
	roofLeft,
	roofRight,
	STALL,
	sag,
	stall,
	stallBox,
	stallLeft,
	stallRight,
} from "#/doc/starters/street/streetPlan";
import type { TStreet } from "#/doc/starters/street/streetScene";
import { type TVec } from "#/lib/math";

import {
	box,
	curves,
	facing,
	glow,
	gradient,
	kanaStrokes,
	onRoad,
	onWall,
	oval,
	parts,
	patch,
	radial,
	solid,
	spot,
	stroke,
} from "../streetKit";

export const drawCables = ({ put }: TStreet) => {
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
};

export const drawStall = ({ between, put }: TStreet) => {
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
					widthProfile: stopsOfProfile("taperBoth"),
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
};

export const drawStallRoof = ({ scene, put, bloom, reflect }: TStreet) => {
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

	{
		const writing = scene[scene.length - 1].shape;
		const size = m * panelWidth * 0.5;
		const step = size * 1.14;

		for (const point of writing.points) {
			const index = Math.min(Math.max(Math.round((point.x - curtainX) / step + 1.5), 0), 3);
			point.x += (index - 1.5) * (m * panelWidth - step);
		}
	}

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
};

export const drawStallGuests = ({ put }: TStreet) => {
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
};
