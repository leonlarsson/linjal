import { makeGroup, newShapeOf } from "#/doc/makers";
import { type TDotShape } from "#/doc/schema/look";
import { type TPoint, type TShape } from "#/doc/schema/shape";
import { clamp, degToRad, lerp, seededRandom, TAU } from "#/lib/math";

import {
	atShareOf,
	backdropOf,
	type IPatternMade,
	markColorsOf,
	middleOf,
	NO_STROKE,
	noiseField,
	numberedIds,
	type TPatternOptions,
} from "../shared/parts";

import { LARGE_MARKS, largeMarksIn } from "./ditherMarks";

/**
 * Dither: a soft picture (clouds, lit balls, ripples) in no more than its few colours, its
 * tones made by how many specks of the next colour lie among those of the last. A speck is a
 * point drawn as a dot, one shape to a colour, so thousands of them stay light and crisp.
 */

/** The most specks across the whole picture; smaller ones are drawn as small as this allows. */
const MOST_SPECKS = 36_000;

/** An ordered grid of thresholds twice as fine as the last, from the smallest up. */
export const bayerOf = (side: number): number[][] => {
	if (side === 1) {
		return [[0]];
	}

	const half = bayerOf(side / 2);
	const [a, b] = [half.length, half.length * 2];

	return Array.from({ length: b }, (_, y) =>
		Array.from({ length: b }, (_, x) => {
			const add = [
				[0, 2],
				[3, 1],
			][Math.floor(y / a)][Math.floor(x / a)];

			return half[y % a][x % a] * 4 + add;
		}),
	);
};

/** When a speck goes on as the tone at its place rises, from 0 to 1. */
const thresholdOf = (
	method: TPatternOptions["dither"]["method"],
	seed: number,
): ((column: number, row: number) => number) => {
	if (method === "bayer2" || method === "bayer4" || method === "bayer8") {
		const side = Number(method.slice(5));
		const grid = bayerOf(side);

		return (column, row) => (grid[row % side][column % side] + 0.5) / side ** 2;
	}

	if (method === "dots") {
		// Dots that grow from the middles of a grid laid at 45°, as a printed screen's do.
		return (column, row) => {
			const [u, v] = [((column + row) / 8) * TAU, ((column - row) / 8) * TAU];

			return clamp(0.5 - (Math.cos(u) + Math.cos(v)) / 4.2, 0.02, 0.98);
		};
	}

	if (method === "lines") {
		const order = [0, 2, 3, 1];

		return (column, row) => (order[row % 4] + 0.5 + ((column % 2) - 0.5) * 0.3) / 4;
	}

	if (method === "crosshatch") {
		// One pen's lines, then the other's across them, then both again between, then the rest:
		// each comes on as the tone reaches the share of the paper those before it cover.
		return (column, row) => {
			const [one, other] = [(column + row) % 6, (((column - row) % 6) + 6) % 6];
			const turns = [one === 0, other === 0, one === 3, other === 3, one % 2 === 0, true];

			return [1.5, 4, 6.5, 9, 12, 16][turns.indexOf(true)] / 18;
		};
	}

	const random = seededRandom(seed * 331 + 7);
	const SIDE = 128;
	// Noise less its own surroundings: evenly strewn, without the clumps plain noise has.
	const plain = Array.from({ length: SIDE * SIDE }, () => random());
	const at = (x: number, y: number) => plain[((y + SIDE) % SIDE) * SIDE + ((x + SIDE) % SIDE)];
	const sharp = plain.map((value, i) => {
		const [x, y] = [i % SIDE, Math.floor(i / SIDE)];
		let around = 0;

		for (let dy = -1; dy <= 1; dy++) {
			for (let dx = -1; dx <= 1; dx++) {
				around += at(x + dx, y + dy);
			}
		}

		return value - around / 9;
	});
	const ranked = sharp.map((_, i) => i).sort((one, other) => sharp[one] - sharp[other]);
	const ranks = new Float64Array(sharp.length);
	ranked.forEach((place, rank) => {
		ranks[place] = (rank + 0.5) / sharp.length;
	});

	return (column, row) => ranks[(row % SIDE) * SIDE + (column % SIDE)];
};

/** How a method passes a speck's error on: to which specks after it, and how much of it. */
const SPREADS: Partial<Record<TPatternOptions["dither"]["method"], [number, number, number][]>> = {
	smooth: [
		[1, 0, 7 / 16],
		[-1, 1, 3 / 16],
		[0, 1, 5 / 16],
		[1, 1, 1 / 16],
	],
	// Only three quarters is passed on, so lights and darks stay clean.
	crisp: [
		[1, 0, 1 / 8],
		[2, 0, 1 / 8],
		[-1, 1, 1 / 8],
		[0, 1, 1 / 8],
		[1, 1, 1 / 8],
		[0, 2, 1 / 8],
	],
};

/**
 * How light the picture is at a place, from 0 to 1: `x` and `y` from its middle, in shares of
 * the shorter side, already turned by the angle.
 */
const pictureOf = (options: TPatternOptions): ((x: number, y: number) => number) => {
	const { variant, seed, count, stray, flowShift, fieldShiftReach } = options;
	const drift = options.fieldShift - Math.round(options.fieldShift);
	const land = noiseField(seed + 47, 100, stray * 0.8, drift, fieldShiftReach);
	/** The land with its hills this far apart. */
	const hills = (x: number, y: number, apart: number) =>
		land((x / apart) * 100 + 5000, (y / apart) * 100 + 5000);
	const random = seededRandom(seed * 1543 + 9);
	const many = Math.max(Math.round(count), 1);
	const swirl = TAU * flowShift;

	switch (variant) {
		case "orbs": {
			// Soft lights that run together where they meet, each on a little round of its own.
			const orbs = Array.from({ length: many }, (_, i) => {
				const [x, y, size, turn] = [random(), random(), random(), random()];
				const pace = i % 2 === 0 ? 1 : -1;
				const angle = TAU * (turn + drift * pace);
				const reach = 0.1 + fieldShiftReach * 0.5;

				return {
					x: (x - 0.5) * 1.5 + reach * (Math.cos(angle) - Math.cos(TAU * turn)),
					y: (y - 0.5) * 0.95 + reach * (Math.sin(angle) - Math.sin(TAU * turn)),
					size: 0.1 + size ** 1.6 * 0.26,
				};
			});

			return (x, y) => {
				const sum = orbs.reduce(
					(all, orb) => all + orb.size ** 2 / ((x - orb.x) ** 2 + (y - orb.y) ** 2 + 0.002),
					0,
				);

				return 1 - Math.exp(-sum * 0.75) + (hills(x, y, 0.2) - 0.5) * stray * 0.35;
			};
		}
		case "balls": {
			// Balls lit from a side, the light going round them as it flows.
			const balls: { x: number; y: number; radius: number }[] = [];

			for (let tries = 0; balls.length < many && tries < many * 60; tries++) {
				const radius = (0.4 * (0.45 + random() * 0.75)) / Math.sqrt(many) ** 0.85;
				const [x, y] = [(random() - 0.5) * 1.7, (random() - 0.5) * 0.95];

				if (balls.every((one) => Math.hypot(one.x - x, one.y - y) > one.radius + radius * 0.95)) {
					balls.push({ x, y, radius });
				}
			}

			const light = [Math.cos(swirl - 2.3) * 0.75, Math.sin(swirl - 2.3) * 0.75, 0.62];

			return (x, y) => {
				for (const ball of balls) {
					const [u, v] = [(x - ball.x) / ball.radius, (y - ball.y) / ball.radius];
					const flat = u * u + v * v;

					if (flat <= 1) {
						const lit = u * light[0] + v * light[1] + Math.sqrt(1 - flat) * light[2];
						const rough = (hills(x, y, ball.radius * 0.5) - 0.5) * stray * 0.7;

						// A little light comes back round the dark side.
						return clamp(lit, 0, 1) * 0.95 + 0.12 * flat ** 3 + 0.05 + rough;
					}
				}

				return 0;
			};
		}
		case "ripples":
			return (x, y) => {
				const far = Math.hypot(x, y) + (hills(x, y, 0.5) - 0.5) * stray * 0.35;
				const wave = 0.5 + 0.5 * Math.cos(TAU * (far * many * 1.1 - flowShift));

				return wave * (1.05 - far * 0.45);
			};
		case "spiral":
			return (x, y) => {
				const far = Math.hypot(x, y);
				const turn = Math.atan2(y, x) / TAU;
				const arms = many;
				const bend = Math.log(far + 0.06) * 0.9 * (1 + stray);

				return (
					(0.5 + 0.5 * Math.cos(TAU * (turn * arms + bend * arms - flowShift))) *
					Math.min(far * 5, 1)
				);
			};
		case "marble":
			return (x, y) => {
				const pushX = hills(x, y, 0.55) - 0.5;
				const pushY = hills(x + 9, y + 4, 0.55) - 0.5;
				const vein = hills(x + pushX * 1.5, y + pushY * 1.5, 0.42);

				return 0.5 + 0.5 * Math.sin(TAU * (vein * many * 0.8 + x * 0.35 - flowShift));
			};
		case "ridges":
			return (x, y) => {
				// Peaks where the land crosses its middle height, as mountains seen from above.
				const high = 1 - Math.abs(hills(x, y, 0.5) - 0.5) * 5.2;

				return Math.max(high, 0) ** 1.4 * (0.45 + hills(x + 3, y - 6, 0.8));
			};
		case "sweep":
			return (x, y) => {
				// There and back, so a turn of it has no seam; one part is a single ramp across.
				const rough = (hills(x, y, 0.45) - 0.5) * stray * 0.7;
				const along = x * many * 0.28 + 0.25 + rough - flowShift;

				return 1 - Math.abs((((along % 1) + 1) % 1) * 2 - 1);
			};
		case "waves":
			return (x, y) =>
				0.5 +
				0.25 * Math.sin(TAU * (x * many * 0.45 + flowShift)) +
				0.25 *
					Math.sin(
						TAU * (y * many * 0.6 + Math.sin(TAU * x * 0.7) * 0.35 * (0.4 + stray) - flowShift),
					);
		default:
			return (x, y) => (hills(x, y, 0.55) - 0.5) * 2.1 + 0.5;
	}
};

/** The dots specks can be drawn as. */
const DOT_SHAPES: TDotShape[] = ["square", "circle", "diamond", "cross", "ring"];

export const ditherIn = (options: TPatternOptions): IPatternMade => {
	const { box, colors, dither, seed } = options;
	const group = makeGroup("Dither");
	const [width, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const wanted = Math.max(options.size, Math.sqrt((width * tall) / MOST_SPECKS), 1);
	// Whole specks across and down, square but for the hair that rows are apart to fill the box.
	const columns = Math.max(Math.round(width / wanted), 1);
	const cell = width / columns;
	const rows = Math.max(Math.round(tall / cell), 1);
	const rowTall = tall / rows;
	const [cx, cy] = atShareOf(box, options.center);
	const side = Math.min(width, tall) * dither.scale;
	const turn = degToRad(options.angle - 45);
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	const picture = pictureOf(options);
	const bent = noiseField(seed + 71, 100, 0.3);
	const marks = markColorsOf(colors);
	const levels = marks.length;
	/** Rows in stretches of a few, some pushed aside: how far each is, as a share of the width. */
	const pushesOf = (many: number) => {
		const random = seededRandom(seed * 727 + 13);
		const pushes: number[] = [];

		while (pushes.length < many) {
			const [long, off] = [1 + Math.floor(random() * 9), random() < 0.45 ? random() - 0.5 : 0];

			for (let i = 0; i < long; i++) {
				pushes.push(off * dither.glitch * 0.5);
			}
		}

		return pushes;
	};
	/** How light it is at a place given in shares of the box, or `aside` px from there. */
	const toneAt = (across: number, down: number, aside = 0) => {
		const px = box.minX + across * width + aside;
		const py = box.minY + down * tall;
		let [x, y] = [(px - cx) / side, (py - cy) / side];

		if (dither.warp > 0) {
			const [a, b] = [bent(x * 260 + 900, y * 260 + 900), bent(x * 260 + 4000, y * 260 + 2000)];
			x += (a - 0.5) * dither.warp * 1.4;
			y += (b - 0.5) * dither.warp * 1.4;
		}

		const raw = picture(x * cos + y * sin, y * cos - x * sin);
		let tone = clamp((raw - 0.5) * dither.contrast + 0.5 + dither.brightness, 0, 1);

		if (dither.inverts) {
			tone = 1 - tone;
		}

		if (dither.edgeFade > 0) {
			const out = clamp(
				(Math.hypot(across * 2 - 1, down * 2 - 1) - (1.25 - dither.edgeFade * 1.1)) / 0.65,
				0,
				1,
			);
			tone *= 1 - out * out * (3 - 2 * out);
		}

		return tone;
	};
	/** The color at each place of a grid, by how light it is there: 0 for the ground's. */
	const levelsOn = (across: number, down: number, tones: Float64Array) => {
		const made = new Uint8Array(across * down);
		const spread = SPREADS[dither.method];
		const threshold = spread ? null : thresholdOf(dither.method, seed);
		const errors = spread ? new Float64Array(across * (down + 2)) : null;

		for (let row = 0; row < down; row++) {
			for (let column = 0; column < across; column++) {
				const tone = tones[row * across + column];
				let level: number;

				if (errors && spread) {
					const wantedTone = tone * levels + errors[row * across + column] * dither.strength;
					level = clamp(Math.round(wantedTone), 0, levels);
					const left = clamp(wantedTone - level, -1, 1);

					for (const [dx, dy, share] of spread) {
						if (column + dx >= 0 && column + dx < across) {
							errors[(row + dy) * across + column + dx] += left * share;
						}
					}
				} else {
					const at = threshold?.(column, row) ?? 0.5;
					level = clamp(Math.floor(tone * levels + lerp(0.5, 1 - at, dither.strength)), 0, levels);

					// Nothing at all where the picture is black, everything where it's white.
					if (tone <= 0) {
						level = 0;
					}
				}

				made[row * across + column] = level;
			}
		}

		return made;
	};
	/** The darker half has no light to give, and each color's glow is drawn by itself. */
	const glowOf = (level: number) =>
		({
			enabled: dither.glowStrength > 0 && dither.glowReach > 0 && level > Math.floor(levels / 2),
			color: null,
			radius: dither.glowReach,
			strength: dither.glowStrength,
		}) as TShape["glow"];
	const large = LARGE_MARKS.find((one) => one === options.markShape);

	if (large) {
		const shapes = largeMarksIn(large, {
			options,
			groupId: group.id,
			marks,
			toneAt,
			levelsOn,
			pushesOf,
			glowOf,
		});

		return { shapes: [backdropOf(options, group.id), ...shapes], groups: [group] };
	}

	const pushes = pushesOf(rows).map((push) => Math.round(push * columns) * cell);
	const tones = new Float64Array(columns * rows);

	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			tones[row * columns + column] = toneAt(
				(column + 0.5) / columns,
				(row + 0.5) / rows,
				pushes[row],
			);
		}
	}

	const found = levelsOn(columns, rows, tones);
	const fades = dither.shrink > 0 ? 5 : 1;
	const byLook = Array.from({ length: levels * fades }, () => [] as TPoint[]);
	const idOf = numberedIds("d");
	found.forEach((level, i) => {
		if (level > 0) {
			const fade = Math.min(Math.floor(tones[i] * fades), fades - 1);
			byLook[(level - 1) * fades + fade].push({
				id: idOf(),
				x: box.minX + ((i % columns) + 0.5) * cell,
				y: box.minY + (Math.floor(i / columns) + 0.5) * rowTall,
				isDot: false,
				cornerRadius: null,
			});
		}
	});
	const shape = DOT_SHAPES.find((one) => one === options.markShape) ?? "square";
	const isTight = shape === "square" && options.cellGap === 0 && dither.shrink === 0;
	const overlap = isTight ? Math.min(cell * 0.06, 0.4) : 0;
	const shapes = byLook.flatMap((points, look) => {
		if (points.length === 0) {
			return [];
		}

		const [level, fade] = [Math.floor(look / fades), look % fades];
		const grown = fades > 1 ? lerp(1, 0.3 + (0.7 * fade) / (fades - 1), dither.shrink) : 1;

		return [
			newShapeOf({
				name: `Specks ${look + 1}`,
				groupId: group.id,
				points,
				edges: [],
				origin: middleOf(box),
				fill: null,
				stroke: NO_STROKE,
				dots: {
					enabled: true,
					placement: "everyPoint",
					shape,
					// Specks that touch lap a hair, so nothing shows between two colors.
					size: Math.max(Math.max(cell, rowTall) * (1 - options.cellGap) * grown + overlap, 0.5),
					color: marks[level],
				},
				glow: glowOf(level + 1),
			} as unknown as Partial<TShape>),
		];
	});

	return { shapes: [backdropOf(options, group.id), ...shapes], groups: [group] };
};
