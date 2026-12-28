import { stopsOfProfile } from "#/doc/geometry/widthProfiles";
import {
	AMBER,
	CORNER,
	CYAN,
	corner,
	effect,
	GREEN,
	LEFT_WALL,
	PINK,
	RED,
	RIGHT_WALL,
	tube,
	VIOLET,
} from "#/doc/starters/street/streetPlan";
import type { TStreet } from "#/doc/starters/street/streetScene";
import { scaleAt } from "#/doc/starters/streetKit";
import { mixColors, withAlpha } from "#/lib/color";
import { type TVec } from "#/lib/math";

import type { TShape } from "../../schema/shape";
import {
	box,
	curves,
	flicker,
	glow,
	gradient,
	KANA_CHARACTERS,
	kanaStrokes,
	lettering,
	oval,
	parts,
	patch,
	solid,
	spot,
	stroke,
} from "../streetKit";
import { textOnLine } from "../textOnLine";

export const drawSigns = ({ tracks, put, bloom, reflect }: TStreet) => {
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
};

export const drawFarSigns = ({ random, pick, put, reflect }: TStreet) => {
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
		const count = Math.max(Math.min(Math.floor(long / (short * 0.8)), 4), 1);
		const size = Math.min(short * 0.62, (long * 0.86) / (count * 1.14));
		const words = Array.from({ length: count }, () => pick(KANA_CHARACTERS)).join("");
		const writing = kanaStrokes(words, [(x0 + x1) / 2, (y0 + y1) / 2], size, isTall);
		const reach = Math.max(18 * scaleAt(depth), 3);
		const name = `Sign ${i + 1}`;
		const shapes: TShape[] = [];

		if (i % 3 === 0) {
			shapes.push(
				patch(`${name} board`, box(x0, y0, x1, y1), solid("#0a0b18")),
				parts(`${name} tubes`, writing, false, {
					stroke: stroke("#ffffff", Math.max(size * 0.09, 0.8)),
					glow: glow(color, reach, 2.4),
				}),
			);
		} else {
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
};

export const drawSignpost = ({ tracks, put, bloom, reflect }: TStreet) => {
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
			{ stroke: stroke(withAlpha(PINK, 0.25), 1, { widthProfile: stopsOfProfile("taperBoth") }) },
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
};
