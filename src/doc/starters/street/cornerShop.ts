import { CORNER, corner, effect, front, GREEN, RIGHT_WALL } from "#/doc/starters/street/streetPlan";
import type { TStreet } from "#/doc/starters/street/streetScene";
import { type TVec } from "#/lib/math";

import {
	glow,
	gradient,
	lettering,
	metreAt,
	onRoad,
	onWall,
	oval,
	parts,
	patch,
	radial,
	solid,
	stroke,
} from "../streetKit";

export const drawCornerShop = ({ between, pick, put }: TStreet) => {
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
};

export const drawVendingMachines = ({ pick, put, bloom, reflect }: TStreet) => {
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

	put(CORNER - 0.02, patch("Bin", front(4.7, 4.92, 0, 0.62), gradient("#2a2f4a", "#12141f")));

	put(
		1.0,
		patch(
			"Shop light on the road",
			onRoad(0.6, 12, -0.2, CORNER),
			radial("#bfe2ff4d", "#bfe2ff00", [0.62, 0], 0.62),
		),
	);
};
