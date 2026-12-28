import { CORNER, CYAN, effect, PINK, RED } from "#/doc/starters/street/streetPlan";
import type { TStreet } from "#/doc/starters/street/streetScene";
import { type TVec } from "#/lib/math";

import {
	box,
	glow,
	gradient,
	HORIZON,
	onRoad,
	oval,
	PAGE_HEIGHT,
	PAGE_WIDTH,
	parts,
	patch,
	radial,
	solid,
	spot,
	stroke,
} from "../streetKit";

export const drawSkyline = ({ put }: TStreet) => {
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
};

export const drawRoad = ({ put }: TStreet) => {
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
};
