import {
	dashed,
	everywhere,
	filled,
	type ILightLayer,
	type IScreenView,
	layInto,
	stretched,
	type TScreenLight,
} from "#/doc/finishes/screenLight";
import type { TPattern } from "#/doc/patterns/patternSchema";
import { LETTERING } from "#/doc/starters/lettering";
import { flattenSubpath, parsePathData } from "#/doc/svg/svgPath";
import { clamp, degToRad, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";

/**
 * What can be on the screen of Scanlines: a sun with bars through it, a moon, a turning globe,
 * boxes of wire, a floor that runs to a horizon. Each is drawn as light, row by row
 * (`doc/finishes/screenLight.ts`), and moves by turns of its own that end where they began.
 */

export type TScanlinesPicture = TPattern["scanlines"]["pictures"][number];

/** A picture in the middle of being laid: where its own places are on the screen, in rows. */
interface IPlaced {
	view: IScreenView;
	picture: TScanlinesPicture;
	/** How far it's turned or gone by, in whole turns. */
	turn: number;
	/** Its own throw, for what's strewn in it. */
	seed: number;
	channels: number;
	middle: TVec;
	/** How wide and how tall it is, in rows. */
	wide: number;
	tall: number;
	/** From a place in it, a share of its size from its middle, to where that is on the screen. */
	at: (u: number, v: number) => TVec;
	/** And back. */
	from: (x: number, y: number) => TVec;
	/** Adds an area, or a line as thick as the picture's lines are. */
	area: (loops: TVec[][], light?: ILightLayer["lightAt"], shares?: number[]) => void;
	line: (a: TVec, b: TVec, light?: number) => void;
	field: (light: NonNullable<ILightLayer["lightAt"]>, from?: number, to?: number) => void;
	bands: (stretches: (y: number) => TVec[], from: number, to: number) => void;
	/** Hides what's behind an area, as a solid thing does. */
	hide: (loops: TVec[][]) => void;
}

const circle = (count = 72): TVec[] =>
	Array.from({ length: count }, (_, i) => {
		const angle = (i / count) * TAU;

		return [Math.cos(angle) / 2, Math.sin(angle) / 2];
	});

/** A shape of corners round a middle, every other one of them pulled in where it's a star. */
const cornered = (count: number, inner: number): TVec[] => {
	const isStar = inner < 1;
	const corners = isStar ? count * 2 : count;

	return Array.from({ length: corners }, (_, i) => {
		const angle = (i / corners) * TAU - TAU / 4;
		const reach = (isStar && i % 2 === 1 ? inner : 1) / 2;

		return [Math.cos(angle) * reach, Math.sin(angle) * reach];
	});
};

const heart = (): TVec[] =>
	Array.from({ length: 72 }, (_, i) => {
		const t = (i / 72) * TAU;
		const s = Math.sin(t);
		const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);

		return [(16 * s * s * s) / 33, -(y + 2.5) / 30];
	});

const crossed = (thickness: number): TVec[] => {
	const arm = lerp(0.05, 0.3, thickness) / 2;

	return [
		[-arm, -0.5],
		[arm, -0.5],
		[arm, -arm],
		[0.5, -arm],
		[0.5, arm],
		[arm, arm],
		[arm, 0.5],
		[-arm, 0.5],
		[-arm, arm],
		[-0.5, arm],
		[-0.5, -arm],
		[-arm, -arm],
	];
};

/** The outlines of a letter, as tall as 1 with its middle at 0. */
const lettered = (letter: string): TVec[][] => {
	const { capHeight, glyphs } = LETTERING.poster;
	const glyph = glyphs[letter] ?? glyphs.A;

	return parsePathData(glyph.d).map((subpath) =>
		flattenSubpath(subpath, 5).map(
			([x, y]): TVec => [(x - glyph.advance / 2) / capHeight, y / capHeight + 0.5],
		),
	);
};

/** What's seen of a flat thing that turns about its upright middle: how wide it still is. */
const facingOf = (turn: number) => {
	const facing = Math.cos(turn * TAU);

	return Math.abs(facing) < 0.03 ? 0.03 : facing;
};

const flat = (placed: IPlaced, loops: TVec[][]) => {
	const facing = facingOf(placed.turn);
	// It catches the light as it faces us.
	const lit = lerp(0.62, 1, Math.abs(facing));
	placed.area(
		loops.map((loop) => loop.map(([u, v]) => placed.at(u * facing, v))),
		() => lit,
	);
};

/** Lines from corner to corner, on round to the first where it's closed. */
const outlined = (placed: IPlaced, spots: TVec[], isClosed: boolean, light = 1) => {
	for (let i = isClosed ? 0 : 1; i < spots.length; i++) {
		placed.line(spots[(i + spots.length - 1) % spots.length], spots[i], light);
	}
};

/** How far apart a clock's digits are, next to how tall they are, and how often its colon blinks in a turn. */
const DIGIT_WIDE = 0.62;
const COLON_BLINKS = 8;

const CORNERS: TVec[] = [
	[-1, -1],
	[1, -1],
	[1, 1],
	[-1, 1],
];

/** A box on the ground: its middle and half its side in plots, and how tall it is. */
interface IBox {
	x: number;
	z: number;
	half: number;
	height: number;
	isFull: boolean;
}

const ONE_BOX: IBox = { x: 0, z: 0, half: 0.36, height: 1, isFull: false };

/** How many plots across the ground it stands on is, corner to corner. */
const sideOfTown = (count: number) => Math.ceil(Math.sqrt(count)) * 1.42;

/** So many boxes on the plots of a square, the tallest of them towards its middle. */
const townOf = (count: number, thickness: number, seed: number): IBox[] => {
	const random = seededRandom(seed);
	const across = Math.ceil(Math.sqrt(count));

	return Array.from({ length: across * across }, (_, i) => {
		const [x, z] = [(i % across) - (across - 1) / 2, Math.floor(i / across) - (across - 1) / 2];
		const out = Math.hypot(x, z) / Math.max(across * 0.7, 1);

		return {
			x,
			z,
			half: lerp(0.24, 0.42, random()) * lerp(0.8, 1.2, thickness),
			height: clamp(lerp(1.05, 0.12, out) * lerp(0.4, 1.1, random()), 0.07, 1),
			isFull: random() < 0.24,
			order: out + random() * 0.3,
		};
	})
		.sort((one, other) => one.order - other.order)
		.slice(0, count);
};

const smoothStep = (value: number, from: number, to: number) => {
	const t = clamp((value - from) / (to - from), 0, 1);

	return t * t * (3 - 2 * t);
};

const PICTURES: Record<TScanlinesPicture["picture"], (placed: IPlaced) => void> = {
	sun: (placed) => {
		const { picture, turn } = placed;
		const { count, thickness } = picture;
		placed.area([circle().map(([u, v]) => placed.at(u, v))], (x, y) => {
			const [, v] = placed.from(x, y);
			// The bars start under its middle, close and thin, and come wider apart and thicker.
			const down = (v + 0.06) / 0.56;

			if (down <= 0) {
				return 1;
			}

			const along = count * down ** 0.8 - turn;
			const gap = lerp(0.12, 0.72, down) * thickness * 1.6;

			return mod(along, 1) < gap ? 0 : 1;
		});
	},
	moon: (placed) => {
		// Lit from its right: thin at no thickness, whole at all of it, and through all its shapes
		// as it turns.
		const phase = lerp(0.06, 0.5, placed.picture.thickness) + placed.turn;
		const inner = Math.cos(phase * TAU);
		const side = mod(phase, 1) < 0.5 ? 1 : -1;
		const steps = 48;
		const spots: TVec[] = [];

		for (let i = 0; i <= steps; i++) {
			const angle = (i / steps - 0.5) * (TAU / 2);
			spots.push([(side * Math.cos(angle)) / 2, Math.sin(angle) / 2]);
		}

		for (let i = steps; i >= 0; i--) {
			const angle = (i / steps - 0.5) * (TAU / 2);
			spots.push([(side * inner * Math.cos(angle)) / 2, Math.sin(angle) / 2]);
		}

		placed.hide([circle().map(([u, v]) => placed.at(u, v))]);
		placed.area([spots.map(([u, v]) => placed.at(u, v))]);
	},
	ball: (placed) => {
		const around = placed.turn * TAU - 0.9;
		const light: TVec = [Math.cos(around) * 0.7, -0.52];
		const front = Math.sqrt(Math.max(1 - light[0] ** 2 - light[1] ** 2, 0));
		const dim = lerp(0.02, 0.3, placed.picture.thickness);
		placed.area([circle().map(([u, v]) => placed.at(u, v))], (x, y) => {
			const [u, v] = placed.from(x, y);
			const depth = Math.sqrt(Math.max(1 - 4 * (u * u + v * v), 0));
			const lit = u * 2 * light[0] + v * 2 * light[1] + depth * front;
			// A thin edge of light on the far side, so it stands off the dark.
			const rim = (1 - depth) ** 4 * 0.35;

			return Math.max(dim + (1 - dim) * Math.max(lit, 0) ** 1.4, rim);
		});
	},
	ring: (placed) => {
		const inner = lerp(0.94, 0.4, placed.picture.thickness);
		flat(placed, [circle(), circle().map(([u, v]): TVec => [u * inner, v * inner])]);
	},
	globe: (placed) => {
		const { picture, turn } = placed;
		const tilt = 0.38;
		const rim = circle();
		placed.hide([rim.map(([u, v]) => placed.at(u, v))]);
		const seen = (longitude: number, latitude: number): [TVec, number] => {
			const [x, z] = [
				Math.cos(latitude) * Math.sin(longitude),
				Math.cos(latitude) * Math.cos(longitude),
			];
			const y = -Math.sin(latitude);

			return [
				placed.at(x / 2, (y * Math.cos(tilt) + z * Math.sin(tilt)) / 2),
				z * Math.cos(tilt) - y * Math.sin(tilt),
			];
		};
		const run = (spots: [TVec, number][]) => {
			for (let i = 1; i < spots.length; i++) {
				const depth = Math.min(spots[i - 1][1], spots[i][1]);

				if (depth > 0) {
					placed.line(spots[i - 1][0], spots[i][0], lerp(0.55, 1, depth));
				}
			}
		};
		const lines = Math.max(picture.count, 2);

		for (let i = 0; i < lines * 2; i++) {
			const longitude = (i / (lines * 2) + turn) * TAU;
			run(Array.from({ length: 25 }, (_, j) => seen(longitude, (j / 24 - 0.5) * (TAU / 2))));
		}

		for (let i = 1; i < lines; i++) {
			const latitude = (i / lines - 0.5) * (TAU / 2);
			run(Array.from({ length: 49 }, (_, j) => seen((j / 48) * TAU, latitude)));
		}

		outlined(
			placed,
			rim.map(([u, v]) => placed.at(u, v)),
			true,
		);
	},
	cross: (placed) => flat(placed, [crossed(placed.picture.thickness)]),
	polygon: (placed) => {
		const corners = cornered(clamp(placed.picture.count, 3, 12), 1);
		const inner = 1 - placed.picture.thickness;
		// All of it at the most, and a frame below that.
		flat(
			placed,
			inner < 0.02 ? [corners] : [corners, corners.map(([u, v]): TVec => [u * inner, v * inner])],
		);
	},
	star: (placed) =>
		flat(placed, [
			cornered(clamp(placed.picture.count, 3, 24), lerp(0.12, 0.8, placed.picture.thickness)),
		]),
	heart: (placed) => flat(placed, [heart()]),
	letter: (placed) => flat(placed, lettered(placed.picture.letter)),
	spiral: (placed) => {
		const { picture, turn } = placed;
		const arms = clamp(picture.count, 1, 12);
		placed.area([circle().map(([u, v]) => placed.at(u, v))], (x, y) => {
			const [u, v] = placed.from(x, y);
			const out = Math.hypot(u, v) * 2;
			const wound = (Math.atan2(v, u) / TAU) * arms - Math.sqrt(out) * 4 + turn * arms;
			const wave = 0.5 + 0.5 * Math.cos(wound * TAU);
			const half = 1 - picture.thickness;

			return smoothStep(wave, half - 0.16, half + 0.16) * (1 - out ** 6);
		});
	},
	tunnel: (placed) => {
		const { picture, turn } = placed;
		const frames = clamp(picture.count, 2, 24);
		const twist = degToRad((picture.thickness - 0.5) * 60);

		for (let i = 0; i < frames; i++) {
			const near = (i + mod(turn, 1)) / frames;
			const reach = near ** 2.2;
			const spun = twist * (1 - near) * 2;
			const [c, s] = [Math.cos(spun) * reach, Math.sin(spun) * reach];
			const corners: TVec[] = [
				[-0.5, -0.5],
				[0.5, -0.5],
				[0.5, 0.5],
				[-0.5, 0.5],
			];
			// Far off they come out of the dark, and at the front they go by.
			const light = smoothStep(near, 0, 0.3) * (1 - smoothStep(near, 0.9, 1));

			if (reach * placed.tall > 1.5) {
				outlined(
					placed,
					corners.map(([u, v]) => placed.at(u * c - v * s, u * s + v * c)),
					true,
					light,
				);
			}
		}
	},
	boxes: (placed) => {
		const { picture, turn, seed } = placed;
		const isAlone = picture.count === 1;
		// A quarter of a turn and a box is the same again; a town of them goes all the way round.
		const angle = degToRad(picture.angle) + turn * (isAlone ? TAU / 4 : TAU);
		const [c, s] = [Math.cos(angle), Math.sin(angle)];
		const boxes = isAlone ? [ONE_BOX] : townOf(picture.count, picture.thickness, seed);
		const side = isAlone
			? placed.tall * 0.72
			: placed.wide / Math.max(sideOfTown(picture.count), 2);
		const footOf = placed.middle[1] + placed.tall * (isAlone ? 0.23 : 0.24);
		const deep = 0.42;
		const seen = boxes
			.map((box) => ({ ...box, depth: box.x * s + box.z * c }))
			.sort((one, other) => one.depth - other.depth);

		for (const { x, z, half, height, isFull } of seen) {
			const up = isAlone ? placed.tall * 0.46 : placed.tall * 0.72 * height;
			const corner = (i: number, rise: number): TVec => {
				const [cx, cz] = [x + CORNERS[i][0] * half, z + CORNERS[i][1] * half];

				return [
					placed.middle[0] + (cx * c - cz * s) * side,
					footOf + (cx * s + cz * c) * side * deep - rise * up,
				];
			};
			const top = [0, 1, 2, 3].map((i) => corner(i, 1));
			const foot = [0, 1, 2, 3].map((i) => corner(i, 0));
			const nearest = [0, 1, 2, 3].reduce((one, other) =>
				foot[other][1] > foot[one][1] ? other : one,
			);
			const [left, right] = [(nearest + 1) % 4, (nearest + 3) % 4];
			const faces: [TVec[], number][] = [
				[top, 1],
				[[top[left], top[nearest], foot[nearest], foot[left]], 0.62],
				[[top[right], top[nearest], foot[nearest], foot[right]], 0.34],
			];

			for (const [face, light] of faces) {
				if (isFull) {
					placed.area([face], () => light);
				} else {
					placed.hide([face]);
				}
			}

			if (!isFull) {
				outlined(placed, top, true);

				for (const i of [left, nearest, right]) {
					placed.line(top[i], foot[i]);
				}

				placed.line(foot[left], foot[nearest]);
				placed.line(foot[nearest], foot[right]);
			}
		}
	},
	clock: (placed) => {
		const { picture, turn } = placed;
		const two = (value: number) => String(value).padStart(2, "0");
		const digits = [...two(picture.hour), ...two(picture.minute)];
		digits.forEach((digit, i) => {
			const out = (i - 1.5) * DIGIT_WIDE + (i < 2 ? -0.1 : 0.1);
			placed.area(lettered(digit).map((loop) => loop.map(([u, v]) => placed.at(u + out, v))));
		});

		// Its colon goes on and off as time passes.
		if (mod(turn * COLON_BLINKS, 1) < 0.5) {
			for (const down of [-0.17, 0.17]) {
				const [u, v] = [0.065, 0.075];
				const spots: TVec[] = [
					[-u, down - v],
					[u, down - v],
					[u, down + v],
					[-u, down + v],
				];
				placed.area([spots.map(([x, y]) => placed.at(x, y))]);
			}
		}
	},
	grid: (placed) => {
		const { picture, turn } = placed;
		const lines = Math.max(picture.count, 1);
		const wide = Math.max(Math.round(lines * picture.stretch), 1);

		for (let i = 0; i <= wide; i++) {
			const u = (i + mod(turn, 1)) / wide - 0.5;

			if (u <= 0.5) {
				placed.line(placed.at(u, -0.5), placed.at(u, 0.5));
			}
		}

		for (let i = 0; i <= lines; i++) {
			const v = i / lines - 0.5;
			placed.line(placed.at(-0.5, v), placed.at(0.5, v));
		}
	},
	floor: (placed) => {
		const { view, picture, turn, middle } = placed;
		const [x, horizon] = middle;
		const deep = view.rows - horizon;

		if (deep < 1) {
			return;
		}

		const lines = Math.max(picture.count, 2);
		// What has sunk below the horizon is behind it.
		placed.hide([
			[
				[0, horizon],
				[view.width, horizon],
				[view.width, view.rows + 1],
				[0, view.rows + 1],
			],
		]);
		placed.line([0, horizon], [view.width, horizon]);

		for (let i = 0; i < lines; i++) {
			// Evenly far apart on the ground, so closer and closer towards the horizon.
			const near = (i + mod(turn, 1) + 0.02) / lines;
			const y = horizon + deep * 1.02 * (0.16 / (1.16 - near) - 0.16 / 1.16) * 1.16;
			placed.line([0, y], [view.width, y], lerp(0.4, 1, near));
		}

		const reach = Math.ceil(lines * 0.9);
		const spread = (placed.wide / lines) * 2;

		for (let i = -reach; i <= reach; i++) {
			const out = i * spread;
			placed.line([x + out * 0.13, horizon], [x + out * 1.6, view.rows]);
		}
	},
	hills: (placed) => {
		const { view, picture, turn, seed, middle, tall } = placed;
		const random = seededRandom(seed);
		const ranges = clamp(picture.count, 1, 8);

		for (let range = 0; range < ranges; range++) {
			const near = ranges === 1 ? 1 : range / (ranges - 1);
			const waves = Array.from({ length: 6 }, (_, i) => ({
				count: i + 1 + Math.floor(random() * 2),
				phase: random() * TAU,
				height: 1 / (i + 1.3),
			}));
			// Nearer ranges go by more often, each a whole number of times.
			const shift = turn * (range + 1) * TAU;
			// Moved across, it's another stretch of the same land.
			const along = (0.5 - picture.x) * TAU;
			const base = middle[1] + tall * (0.36 * near - 0.05);
			const steps = Math.min(Math.ceil(view.width * 1.5), 240);
			const ridge = Array.from({ length: steps + 1 }, (_, i): TVec => {
				const x = (i / steps) * view.width;
				const height = waves.reduce(
					(sum, wave) =>
						sum +
						Math.sin(((x / view.width) * TAU + shift + along) * wave.count + wave.phase) *
							wave.height,
					0,
				);

				return [x, base - (height * 0.16 + 0.12) * tall * lerp(1.1, 0.8, near)];
			});
			const loop: TVec[] = [...ridge, [view.width, view.rows + 1], [0, view.rows + 1]];
			placed.hide([loop]);
			const full = picture.thickness * lerp(0.75, 0.35, near);
			placed.area(
				[loop],
				(_, y) => full * (1 - smoothStep(y, base - tall * 0.2, base + tall * 0.7)),
			);
			outlined(placed, ridge, false, lerp(0.6, 1, near));
		}
	},
	trace: (placed) => {
		const { view, picture, turn, middle, tall, wide } = placed;
		const waves = picture.count;
		const heightAt = (x: number) => {
			const u = (x - middle[0]) / wide;
			const swell = Math.exp(-((u * 2.3) ** 2));
			const wave =
				Math.sin((u * waves - turn) * TAU) * 0.7 +
				Math.sin((u * waves * 2.17 + turn * 2) * TAU + 1) * 0.3;

			return middle[1] - (wave * swell * tall) / 2;
		};
		const steps = Math.min(Math.max(view.pixels, 60), 900);
		const spots = Array.from({ length: steps + 1 }, (_, i): TVec => {
			const x = (i / steps) * view.width;

			return [x, heightAt(x)];
		});
		outlined(placed, spots, false);
	},
	waves: (placed) => {
		const { picture, turn } = placed;
		const { count, thickness } = picture;
		const phase = turn * TAU;
		const edge = lerp(6, 0.7, thickness);
		placed.field((x, y) => {
			const [u, v] = placed.from(x, y);
			const bent =
				0.17 * Math.sin(u * 5.1 + phase) +
				0.1 * Math.sin(u * 9.7 - phase + 1.7) +
				0.05 * Math.sin(u * 17.3 + phase * 2 + 4.1);
			const wave = 0.5 + 0.5 * Math.sin((v + bent) * count * TAU * 0.5 + phase);

			return wave ** edge;
		});
	},
	ramp: (placed) => {
		const { picture, turn } = placed;
		const turned = Math.PI * picture.count;
		const power = lerp(3, 0.5, picture.thickness);
		placed.field((x, y) => {
			const [, v] = placed.from(x, y);

			return (0.5 - 0.5 * Math.cos((v + 0.5) * turned - turn * TAU)) ** power;
		});
	},
	bars: (placed) => {
		const { picture, turn } = placed;
		const count = clamp(picture.count, 1, 16);

		for (let i = 0; i < count; i++) {
			const from = mod(i / count + turn, 1) - 0.5;
			// White first and dark last, as they stand on a screen that's being set up.
			const bits = 7 - Math.floor((i * 8) / count);
			const shares =
				placed.channels === 3
					? [(bits & 2) / 2, (bits & 4) / 4, bits & 1]
					: Array.from({ length: placed.channels }, () => bits / 7);
			const wide = picture.thickness * 2;
			const pieces: TVec[] = [
				[from, Math.min(from + Math.min(wide, 1) / count, 0.5)],
				[-0.5, from + Math.min(wide, 1) / count - 1],
			];

			for (const [a, b] of pieces) {
				if (b > a) {
					placed.area(
						[[placed.at(a, -0.5), placed.at(b, -0.5), placed.at(b, 0.5), placed.at(a, 0.5)]],
						undefined,
						shares,
					);
				}
			}
		}
	},
	slashes: (placed) => {
		const { picture, turn, middle, wide, tall } = placed;
		const lean = Math.tan(degToRad(clamp(picture.angle, -80, 80)));
		const count = picture.count;
		const step = wide / count;
		const [top, foot] = [middle[1] - tall / 2, middle[1] + tall / 2];
		placed.bands(
			(y) => {
				const from = middle[0] - wide / 2 + (middle[1] - y) * lean;

				return Array.from({ length: count + 1 }, (_, i): TVec => {
					const at = from + (i - 1 + mod(turn, 1)) * step;
					const [a, b] = [at, at + step * lerp(0.06, 0.94, picture.thickness)];

					return [Math.max(a, from), Math.min(b, from + wide)];
				});
			},
			top,
			foot,
		);
	},
	stars: (placed) => {
		const { view, picture, turn, seed, middle, wide, tall } = placed;
		const random = seededRandom(seed);
		const count = picture.count * 12;

		for (let i = 0; i < count; i++) {
			const angle = random() * TAU;
			const start = random();
			const pace = random() < 0.35 ? 2 : 1;
			const out = mod(start + turn * pace, 1);
			const far = out ** 1.8 * 0.72;
			const [dx, dy] = [Math.cos(angle) * wide, Math.sin(angle) * tall];
			const at: TVec = [middle[0] + dx * far, middle[1] + dy * far];

			if (at[0] < 0 || at[0] > view.width || at[1] < 0 || at[1] >= view.rows) {
				continue;
			}

			const tail = Math.max(out - lerp(0.005, 0.09, picture.thickness), 0) ** 1.8 * 0.72;
			placed.line(
				[middle[0] + dx * tail, middle[1] + dy * tail],
				at,
				smoothStep(out, 0.02, 0.5) * (1 - smoothStep(out, 0.94, 1)),
			);
		}
	},
};

/** Pictures that are light all over their place, so what's behind them shows through. */
export const isSolid = (picture: TScanlinesPicture["picture"]) =>
	![
		...["waves", "ramp", "bars", "slashes", "stars", "trace", "floor", "tunnel", "spiral", "grid"],
	].includes(picture);

/** Pictures that `angle` leans by themselves, rather than being turned whole. */
export const TURNS_ITSELF: TScanlinesPicture["picture"][] = [
	"boxes",
	"slashes",
	"floor",
	"hills",
	"trace",
	"stars",
];

/**
 * Lays one picture into the light: `shares` is how much of each channel it's in, `offset` how
 * far from its place, in shares of the screen, and `turn` how far everything has flowed.
 */
export const layPicture = (
	light: TScreenLight,
	view: IScreenView,
	picture: TScanlinesPicture,
	{
		turn,
		seed,
		shares,
		strength = 1,
		offset = [0, 0],
	}: { turn: number; seed: number; shares: number[]; strength?: number; offset?: TVec },
) => {
	const { frame } = view;
	const [across, down] = [frame.maxX - frame.minX, frame.maxY - frame.minY];
	const tall = picture.size * Math.min(across, down);
	const wide = tall * picture.stretch;
	const middle: TVec = [
		frame.minX + (picture.x + offset[0]) * across,
		frame.minY + (picture.y + offset[1]) * down,
	];
	const leans = TURNS_ITSELF.includes(picture.picture) ? 0 : degToRad(picture.angle);
	const [c, s] = [Math.cos(leans), Math.sin(leans)];
	const at = (u: number, v: number): TVec => {
		const [x, y] = [u * wide, v * tall];

		return [middle[0] + x * c - y * s, middle[1] + x * s + y * c];
	};
	const from = (x: number, y: number): TVec => {
		const [dx, dy] = [x - middle[0], y - middle[1]];

		return [(dx * c + dy * s) / wide, (dy * c - dx * s) / tall];
	};
	const isOver = isSolid(picture.picture) && !picture.addsLight;
	const full = picture.strength * strength;
	/** How much light is left at a height in it, for one that fades. */
	const fadeAt = (y: number) => {
		const down = clamp((y - middle[1]) / tall + 0.5, 0, 1);

		return picture.fade >= 0 ? 1 - picture.fade * down : 1 + picture.fade * (1 - down);
	};
	const faded = (own?: ILightLayer["lightAt"]): ILightLayer["lightAt"] =>
		picture.fade === 0 ? own : (x, y) => (own ? own(x, y) : 1) * fadeAt(y);
	// Fine lines are one row high however large the picture is; thick ones are a row or more.
	const lineOf = lerp(0.5, 1.7, picture.thickness);
	const least = Math.max(view.isFine ? 0.85 * lineOf : lineOf, view.pixel);
	PICTURES[picture.picture]({
		view,
		picture,
		turn: turn * picture.pace,
		seed,
		channels: light.length,
		middle,
		wide,
		tall,
		at,
		from,
		area: (loops, own, ownShares) =>
			layInto(
				light,
				view,
				{ ...filled(view, loops), lightAt: faded(own), shares: ownShares, isOver },
				full,
				shares,
			),
		line: (a, b, own = 1) =>
			layInto(
				light,
				view,
				{ ...dashed(view, a, b, least), lightAt: faded(() => own), isOver: false },
				full,
				shares,
			),
		field: (own) =>
			layInto(light, view, { ...everywhere(view), lightAt: faded(own), isOver }, full, shares),
		bands: (stretches, top, foot) =>
			layInto(
				light,
				view,
				{ ...stretched(view, top, foot, stretches), lightAt: faded(), isOver },
				full,
				shares,
			),
		hide: (loops) => {
			if (full > 0 && !picture.addsLight) {
				layInto(
					light,
					view,
					{ ...filled(view, loops), isOver: true },
					0,
					shares.map(() => 0),
				);
			}
		},
	});
};
