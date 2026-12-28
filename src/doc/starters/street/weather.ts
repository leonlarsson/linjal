import { stopsOfProfile } from "#/doc/geometry/widthProfiles";
import { DURATION, effect, LEFT_WALL, roofLeft, STALL } from "#/doc/starters/street/streetPlan";
import type { TStreet } from "#/doc/starters/street/streetScene";
import { type TVec } from "#/lib/math";

import {
	box,
	curves,
	gradient,
	HORIZON,
	metreAt,
	onWall,
	oval,
	PAGE_HEIGHT,
	PAGE_WIDTH,
	parts,
	patch,
	radial,
	spot,
	stroke,
	track,
} from "../streetKit";

export const drawPuddles = ({ between, put }: TStreet) => {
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
};

export const drawPosters = ({ between, tracks, put }: TStreet) => {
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
};

export const drawGrating = ({ put }: TStreet) => {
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
				stroke: stroke("#ffffff", 22, {
					cap: "round",
					widthProfile: stopsOfProfile("taperStart"),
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
};

export const drawPole = ({ put }: TStreet) => {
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
};

export const drawRain = ({ between, put }: TStreet) => {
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
			},
			{ isLocked: true },
		),
	);
};
