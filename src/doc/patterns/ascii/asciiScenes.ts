import { type ASCII_SCENES } from "#/doc/patterns/ascii/asciiSchema";
import { clamp, lerp, mod, seededRandom, TAU } from "#/lib/math";

import { noiseField } from "../shared/parts";

export type TSceneKind = (typeof ASCII_SCENES)[number];

/** What a place in a scene looks like. */
export interface ISeen {
	/** How bright, from 0 (nothing there) to 1. */
	tone: number;
	/** Whether it's of the scene's second thing (a planet's ring, a moon), which has colors of its own. */
	isSecond: boolean;
}

/** The grid the scene is typed in, in the scene's own measure, for what goes by lines and columns. */
export interface IGrid {
	/** How wide and how tall a character's place is. */
	wide: number;
	tall: number;
	/** How far down from the scene's middle the picture goes. */
	reach: number;
}

/** A scene: how bright it is at a place, `x` and `y` from its middle, 1 being half the picture's shorter side. */
type TScene = (x: number, y: number, grid: IGrid) => ISeen;

const NOTHING: ISeen = { tone: 0, isSecond: false };
const seen = (tone: number, isSecond = false): ISeen => ({ tone, isSecond });

const smooth = (from: number, to: number, value: number) => {
	const t = clamp((value - from) / (to - from), 0, 1);

	return t * t * (3 - 2 * t);
};

/**
 * Noise that comes round again: every `around` steps down for `y` and `across` for `x`, so what
 * scrolls by whole rounds is as it was.
 */
const loopingNoise = (seed: number, across: number, around: number) => {
	const random = seededRandom(seed);
	const values = Float32Array.from({ length: across * around }, () => random());
	const at = (x: number, y: number) => values[mod(y, around) * across + mod(x, across)];
	const ease = (t: number) => t * t * (3 - 2 * t);

	return (x: number, y: number) => {
		const [left, top] = [Math.floor(x), Math.floor(y)];
		const [tx, ty] = [ease(x - left), ease(y - top)];

		return lerp(
			lerp(at(left, top), at(left + 1, top), tx),
			lerp(at(left, top + 1), at(left + 1, top + 1), tx),
			ty,
		);
	};
};

type TPlace = [number, number, number];

/** A place turned round the upright axis and then tipped. */
const turned = ([x, y, z]: TPlace, yaw: number, pitch: number, roll: number): TPlace => {
	const [cr, sr] = [Math.cos(roll), Math.sin(roll)];
	const [x0, y0] = [x * cr + y * sr, y * cr - x * sr];
	const [cp, sp] = [Math.cos(pitch), Math.sin(pitch)];
	const [y1, z1] = [y0 * cp + z * sp, z * cp - y0 * sp];
	const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];

	return [x0 * cy + z1 * sy, y1, z1 * cy - x0 * sy];
};

/** How far a place is from a solid, below 0 inside it, and which of its parts is nearest. */
type TSolid = (place: TPlace) => [far: number, isSecond: boolean];

const donut = ([x, y, z]: TPlace, wide: number, thick: number) =>
	Math.hypot(Math.hypot(x, z) - wide, y) - thick;

const SOLIDS: Partial<Record<TSceneKind, TSolid>> = {
	donut: (place) => [donut(place, 0.6, 0.27), false],
	links: ([x, y, z]) => {
		const [one, other] = [donut([x + 0.3, y, z], 0.48, 0.13), donut([x - 0.3, z, y], 0.48, 0.13)];

		return [Math.min(one, other), other < one];
	},
	cube: ([x, y, z]) => {
		// A frame of twelve beams with a ball caught in it.
		const box = (a: number, b: number, c: number) =>
			Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0);
		const [ax, ay, az] = [Math.abs(x) - 0.52, Math.abs(y) - 0.52, Math.abs(z) - 0.52];
		const inner = (value: number) => Math.abs(value + 0.1) - 0.1;
		const [ix, iy, iz] = [inner(ax), inner(ay), inner(az)];
		const frame = Math.min(box(ax, iy, iz), box(ix, ay, iz), box(ix, iy, az));
		const ball = Math.hypot(x, y, z) - 0.24;

		return [Math.min(frame, ball), ball < frame];
	},
	gem: ([x, y, z]) => {
		// Eight sides that lean in to a point below, eight more to a flat table above.
		let far = -y - 0.42;

		for (let i = 0; i < 8; i++) {
			const [cos, sin] = [Math.cos((i / 8) * TAU), Math.sin((i / 8) * TAU)];
			const out = x * cos + z * sin;
			far = Math.max(far, out * 0.74 + y * 0.67 - 0.52, out * 0.72 - y * 0.69 - 0.62);
		}

		return [far, false];
	},
};

/** A solid seen from the front, lit from up at the left, turning whole times round. */
const solidScene = (solid: TSolid, seed: number, flow: number): TScene => {
	const random = seededRandom(seed * 331 + 5);
	const [yaw, pitch, roll] = [random() * TAU, 0.55 + random() * 0.5, (random() - 0.5) * 0.9];
	const at = (place: TPlace) =>
		solid(turned(place, yaw + TAU * flow, pitch, roll + Math.sin(TAU * flow) * 0.3));
	const step = 0.012;

	return (x, y) => {
		if (Math.hypot(x, y) > 1.05) {
			return NOTHING;
		}

		let z = -1.1;

		for (let i = 0; i < 40 && z < 1.1; i++) {
			const [far, isSecond] = at([x, y, z]);

			if (far < 0.006) {
				const normal = [
					at([x + step, y, z])[0] - far,
					at([x, y + step, z])[0] - far,
					at([x, y, z + step])[0] - far,
				];
				const long = Math.hypot(...normal) || 1;
				const lit = (normal[0] * -0.5 + normal[1] * -0.55 + normal[2] * -0.67) / long;
				const rim = 1 - Math.max(-normal[2] / long, 0);

				return seen(
					clamp(0.1 + Math.max(lit, 0) ** 1.15 * 0.86 + rim ** 4 * 0.22, 0.06, 1),
					isSecond,
				);
			}

			z += far * 0.85;
		}

		return NOTHING;
	};
};

/** Every scene, from its seed and how far round its loop it is, still at 0 and there again at 1. */
const SCENES: Record<TSceneKind, (seed: number, flow: number) => TScene> = {
	fire: (seed, flow) => {
		const lick = loopingNoise(seed * 17 + 3, 64, 6);
		const fine = loopingNoise(seed * 23 + 11, 64, 12);
		const tall = loopingNoise(seed * 29 + 1, 64, 3);
		const random = seededRandom(seed * 41 + 7);
		const heart = (random() - 0.5) * 0.7;
		const sparks = Array.from({ length: 26 }, () => ({
			x: heart + (random() - 0.5) * 2.4,
			from: random(),
			rises: 1 + Math.floor(random() * 2),
			sways: 0.03 + random() * 0.09,
		}));

		return (x, y) => {
			const up = clamp(1 - y, 0, 3);
			// The higher up, the more a tongue leans and curls.
			const sway = (lick(x * 1.4 + 9, y * 1.2 + flow * 6) - 0.5) * 0.9 * Math.min(up, 1.2);
			const at = x + sway;
			// Long tongues, thinner ones on them and flecks on those, each rising faster.
			const burn =
				0.52 * tall(at * 3.1 + 20, up * -0.8 + flow * 3) +
				0.3 * lick(at * 6.3 + 5, y * 1.9 + flow * 6) +
				0.18 * fine(at * 11 + 7, y * 4 + flow * 12);
			const high = 0.42 + 1.3 * Math.exp(-(((x - heart) / 0.85) ** 2));
			const left = 1 - up / high;
			// Torn more the higher it gets, till only tips are left.
			const tone = clamp(left * 0.95 + 0.12 + (burn - 0.53) * (1.1 + up * 1.7), 0, 1);

			if (tone < 0.05) {
				for (const { x: from, from: start, rises, sways } of sparks) {
					const gone = mod(start + flow * rises, 1);
					const sparkUp = 0.35 + gone * 1.65;
					const sparkX = from + Math.sin(gone * TAU * 1.5 + start * 9) * sways;

					if (Math.abs(up - sparkUp) < 0.018 && Math.abs(x - sparkX) < 0.012) {
						return seen(0.95 * (1 - gone) + 0.08);
					}
				}
			}

			return seen(clamp(tone, 0, 1));
		};
	},
	planet: (seed, flow) => {
		const random = seededRandom(seed * 13 + 2);
		const [tilt, bands, light] = [-0.42 + random() * 0.3, 13 + random() * 9, 0.5 + random() * 0.25];
		const land = loopingNoise(seed * 19 + 4, 12, 64);
		const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];

		return (x, y) => {
			const [across, down] = [x * cos + y * sin, y * cos - x * sin];
			const far = Math.hypot(x, y) / 0.58;
			const ring = Math.hypot(across, down / 0.2) / 0.58;

			if (ring > 1.3 && ring < 2.15 && !(ring > 1.72 && ring < 1.8) && (far > 1 || down > 0)) {
				const grooves = 0.72 + 0.28 * Math.sin(ring * 21);
				const way = Math.atan2(down / 0.2, across);
				// What's in the planet's shadow is dark; the rest brightens as it goes round.
				const lit = 0.66 + 0.34 * Math.cos(way - 2.7 - TAU * flow);

				return seen(clamp(lit * grooves + 0.08, 0.05, 1), true);
			}

			if (far >= 1) {
				return NOTHING;
			}

			const high = Math.sqrt(1 - far * far);
			const lit = Math.max((x * -light - y * 0.45) / 0.58 + high * 0.66, 0);
			const round = Math.atan2(across / 0.58, high) / TAU;
			const latitude = down / 0.58;
			const swirl = land((round + flow) * 12, latitude * 9 + 20);
			const band = 0.72 + 0.28 * Math.sin(latitude * bands + (swirl - 0.5) * 3.4);

			return seen(clamp(lit * band + 0.07, 0.05, 1));
		};
	},
	donut: (seed, flow) => solidScene(SOLIDS.donut as TSolid, seed, flow),
	links: (seed, flow) => solidScene(SOLIDS.links as TSolid, seed, flow),
	cube: (seed, flow) => solidScene(SOLIDS.cube as TSolid, seed, flow),
	gem: (seed, flow) => solidScene(SOLIDS.gem as TSolid, seed, flow),
	sea: (seed, flow) => {
		const random = seededRandom(seed * 37 + 1);
		const swells = Array.from({ length: 7 }, (_, i) => ({
			across: (random() - 0.5) * (3 + i * 2.2),
			away: 2.2 + i * 1.7 + random(),
			at: random() * TAU,
			much: 1 / (1 + i * 0.55),
			rounds: 1 + (i % 3),
		}));
		const moonX = (random() - 0.5) * 0.9;
		const horizon = -0.18;

		return (x, y) => {
			if (y < horizon) {
				const far = Math.hypot(x - moonX, y + 0.62);

				if (far < 0.24) {
					const shade = Math.hypot(x - moonX + 0.09, y + 0.68) / 0.36;

					return seen(clamp(1.05 - shade * 0.35, 0.3, 1), true);
				}

				return seen(0.2 * Math.exp(-(far - 0.24) * 5));
			}

			const away = 0.62 / (y - horizon + 0.07);
			const [px, pz] = [x * away, away];
			let high = 0;

			for (const { across, away: often, at, much, rounds } of swells) {
				high += much * Math.sin(px * across + pz * often + at + TAU * flow * rounds);
			}

			const crest = smooth(0.1, 2.3, high);
			const path = Math.exp(-(((x - moonX) / (0.07 + (y - horizon) * 0.42)) ** 2));
			const near = smooth(horizon, 1, y);
			const glint = path * smooth(-0.6, 1.4, high);

			return seen(clamp(0.05 + crest * (0.25 + near * 0.5) + glint * 0.85, 0, 1), glint > 0.42);
		};
	},
	tunnel: (seed, flow) => {
		const random = seededRandom(seed * 7 + 9);
		const [spokes, twist, bendX, bendY] = [
			6 + Math.floor(random() * 5) * 2,
			(random() - 0.5) * 2.6,
			(random() - 0.5) * 0.5,
			(random() - 0.5) * 0.4,
		];

		return (x, y) => {
			const out = Math.hypot(x, y);
			const near = clamp(1 - out / 1.4, 0, 1);
			const [dx, dy] = [x - bendX * near, y - bendY * near];
			const far = Math.max(Math.hypot(dx, dy), 0.02);
			const deep = 0.55 / far;
			const way = Math.atan2(dy, dx) / TAU + deep * twist * 0.12;
			const isLight = mod(Math.floor(way * spokes) + Math.floor(deep * 2.2 + flow * 2), 2) === 0;
			const lines = Math.max(
				smooth(0.42, 0.5, Math.abs(mod(way * spokes, 1) - 0.5)),
				smooth(0.42, 0.5, Math.abs(mod(deep * 2.2 + flow * 2, 1) - 0.5)),
			);
			const lit = smooth(0.03, 0.85, far);

			return seen(clamp((isLight ? 0.85 : 0.16) * lit + lines * 0.25 * lit, 0, 1), !isLight);
		};
	},
	rain:
		(seed, flow) =>
		(x, y, { wide, tall, reach }) => {
			const column = Math.floor(x / wide + 0.001);
			const rows = Math.ceil((reach * 2) / tall);
			const row = Math.floor((y + reach) / tall + 0.001);
			const random = seededRandom(seed * 977 + column * 131 + 40017);
			let tone = 0;

			// Two drops a column, each falling a whole number of times.
			for (let drop = 0; drop < 2; drop++) {
				const [from, long, falls, strong, comes] = [
					random(),
					0.12 + random() ** 2 * 0.7,
					1 + Math.floor(random() * 3),
					0.35 + random() * 0.65,
					random(),
				];

				if (drop === 1 && comes < 0.45) {
					continue;
				}

				const head = Math.floor(mod(from + flow * falls, 1) * (1 + long) * rows);
				const behind = (head - row) / rows;

				if (behind >= 0 && behind < long) {
					tone = Math.max(tone, head === row ? 1 : (1 - behind / long) ** 1.5 * 0.78 * strong);
				}
			}

			return seen(tone);
		},
	clouds: (seed, flow) => {
		const one = noiseField(seed + 3, 100, 0.75, flow - Math.round(flow), 0.9);
		const other = noiseField(seed + 51, 100, 0.5, flow - Math.round(flow), 0.7);

		return (x, y) => {
			const pushX = other(x * 70 + 900, y * 110 + 900) - 0.5;
			const pushY = other(x * 70 + 3000, y * 110 + 100) - 0.5;
			const thick = one(x * 95 + pushX * 210 + 5000, y * 190 + pushY * 260 + 5000);

			return seen(clamp((thick - 0.4) * 3, 0, 1) ** 1.15);
		};
	},
	galaxy: (seed, flow) => {
		const random = seededRandom(seed * 11 + 3);
		const [arms, wound, tilt, lean] = [
			2 + Math.floor(random() * 2),
			2 + random() * 1.4,
			0.42 + random() * 0.25,
			(random() - 0.5) * 1.1,
		];
		const dust = loopingNoise(seed * 31 + 8, 32, 32);
		const [cos, sin] = [Math.cos(lean), Math.sin(lean)];

		return (x, y) => {
			const [across, down] = [x * cos + y * sin, (y * cos - x * sin) / tilt];
			const far = Math.hypot(across, down);
			const way = Math.atan2(down, across);
			const wave = Math.cos(arms * way + wound * arms * Math.log(far + 0.05) + TAU * flow);
			const speckle = dust(across * 13 + 40, down * 13 + 40);
			const arm = ((1 + wave) / 2) ** 2.2 * Math.exp(-far * 1.35) * (0.55 + speckle * 0.95);
			const core = Math.exp(-((far / 0.17) ** 1.5));

			return seen(
				clamp(arm * 1.25 + core, 0, 1) * smooth(1.6, 1.1, far),
				core < 0.3 && wave > 0.55,
			);
		};
	},
	lava: (seed, flow) => {
		const random = seededRandom(seed * 53 + 6);
		const blobs = Array.from({ length: 9 }, (_, i) => ({
			x: (random() - 0.5) * 1.5,
			at: random() * TAU,
			swing: 0.45 + random() * 0.5,
			size: 0.1 + random() ** 1.5 * 0.2,
			rounds: 1 + (i % 2),
			sway: (random() - 0.5) * 0.3,
		}));

		return (x, y) => {
			let sum = 0;

			for (const { x: bx, at, swing, size, rounds, sway } of blobs) {
				const round = TAU * flow * rounds + at;
				const [dx, dy] = [x - bx - Math.sin(round) * sway, y - Math.cos(round) * swing];
				sum += (size * size) / (dx * dx + dy * dy + 0.001);
			}

			// The bottom and the top of the lamp hold a pool of it.
			sum += 0.03 / Math.max(1.12 - y, 0.03) + 0.018 / Math.max(1.12 + y, 0.03);

			return seen(sum < 0.62 ? 0 : clamp(0.16 + Math.log(sum + 0.45) * 0.5, 0.1, 1));
		};
	},
	mountains: (seed, flow) => {
		const random = seededRandom(seed * 61 + 5);
		const [moonX, moonY] = [(random() - 0.5) * 1.6, -0.55 - random() * 0.15];
		const layers = Array.from({ length: 5 }, (_, i) => ({
			land: loopingNoise(seed * 67 + i * 101, 24, 2),
			fine: loopingNoise(seed * 71 + i * 103, 96, 2),
			top: -0.32 + i * 0.27,
			tall: 0.62 - i * 0.07,
		}));

		return (x, y) => {
			for (let i = layers.length - 1; i >= 0; i--) {
				const { land, fine, top, tall } = layers[i];
				const along = x * (1.5 + i * 0.35) + 12 + flow * 24;
				const peak = 1 - Math.abs(land(along, 0) - 0.5) * 2;
				const edge = top + (0.55 - peak) * tall + (fine(along * 4, 0) - 0.5) * 0.12;

				if (y > edge) {
					const under = y - edge;
					// Snow on the tops, and each range fainter the farther off it is.
					const snow = Math.exp(-under * (9 + i * 2)) * (0.75 - i * 0.05);

					return seen(clamp(0.12 + (4 - i) * 0.05 + snow, 0.07, 1));
				}
			}

			const far = Math.hypot(x - moonX, y - moonY);

			return far < 0.2 ? seen(clamp(1 - far * 1.2, 0, 1), true) : NOTHING;
		};
	},
	heart: (seed, flow) => {
		const field = loopingNoise(seed * 73 + 2, 32, 16);
		// Two beats, one after the other, and a rest.
		const beat = (at: number) => Math.exp(-((mod(flow - at + 0.5, 1) - 0.5) ** 2) / 0.0016);
		const swell = 1 + 0.09 * (beat(0.25) + 0.6 * beat(0.4));

		return (x, y) => {
			const [u, v] = [(x / 0.7 / swell) * 1.15, (-(y - 0.06) / 0.7 / swell) * 1.15];
			const inside = (u * u + v * v - 1) ** 3 - u * u * v ** 3;

			if (inside > 0) {
				return NOTHING;
			}

			const lit = 0.52 - u * 0.32 + v * 0.26;
			const deep = field(u * 4 + 10, v * 4 + flow * 16) - 0.5;

			return seen(clamp(lit + deep * 0.4, 0.08, 1));
		};
	},
	eye: (seed, flow) => {
		const threads = loopingNoise(seed * 79 + 4, 48, 8);
		const [lookX, lookY] = [Math.sin(TAU * flow) * 0.24, Math.sin(TAU * flow * 2) * 0.05];
		// A blink at the end of the loop, open again as it starts over.
		const lid = 1 - Math.exp(-((mod(flow + 0.12, 1) - 0.05) ** 2) / 0.0006);

		return (x, y) => {
			const wide = 1 - (x / 1.05) ** 2;

			if (wide <= 0) {
				return NOTHING;
			}

			const open = 0.56 * wide ** 0.85 * lid;

			if (Math.abs(y) > open) {
				const crease = Math.abs(Math.abs(y) - open);

				return y < 0 && crease < 0.1 ? seen(0.5 * (1 - crease / 0.1) + 0.12) : NOTHING;
			}

			const [dx, dy] = [x - lookX, y - lookY];
			const far = Math.hypot(dx, dy) / 0.43;

			if (Math.hypot(dx + 0.13, dy + 0.15) < 0.055) {
				return seen(1);
			}

			if (far < 0.42) {
				return NOTHING;
			}

			if (far < 1) {
				const way = mod(Math.atan2(dy, dx) / TAU, 1) * 48;
				const thread = threads(way, far * 3);

				return seen(clamp(0.3 + thread * 0.75 - smooth(0.82, 1, far) * 0.5, 0.05, 1), true);
			}

			return seen(clamp(0.34 - Math.abs(x) * 0.22, 0.08, 1));
		};
	},
	ripples: (seed, flow) => {
		const random = seededRandom(seed * 83 + 3);
		const drops = Array.from({ length: 3 }, () => ({
			x: (random() - 0.5) * 2.4,
			y: (random() - 0.5) * 1.5,
			often: 1.7 + random() * 1.4,
			rounds: 2 + Math.floor(random() * 2),
		}));

		return (x, y) => {
			const sum = drops.reduce((all, drop) => {
				const far = Math.hypot(x - drop.x, y - drop.y);

				return all + Math.cos(TAU * (far * drop.often - flow * drop.rounds)) / (1 + far * 1.5);
			}, 0);

			return seen(clamp(0.2 + sum * 0.52, 0, 1));
		};
	},
	head: (seed, flow) => {
		// A stone head on its stand, turning a little to one side and back.
		const random = seededRandom(seed * 89 + 1);
		const look = Math.sin(TAU * flow) * 0.85 + (random() - 0.5) * 0.6;
		const ball = ([x, y, z]: TPlace, at: TPlace, wide: TPlace) => {
			const p = [(x - at[0]) / wide[0], (y - at[1]) / wide[1], (z - at[2]) / wide[2]];

			return (Math.hypot(...p) - 1) * Math.min(...wide);
		};
		const melt = (one: number, other: number, soft: number) => {
			const share = clamp(0.5 + (other - one) / (2 * soft), 0, 1);

			return lerp(other, one, share) - soft * share * (1 - share);
		};
		const solid: TSolid = (place) => {
			let far = ball(place, [0, -0.28, 0.04], [0.37, 0.45, 0.42]);
			far = melt(far, ball(place, [0, 0.02, -0.12], [0.24, 0.27, 0.26]), 0.14);
			far = melt(far, ball(place, [0, -0.16, -0.42], [0.055, 0.14, 0.1]), 0.07);
			far = melt(far, ball(place, [0, 0.055, -0.36], [0.1, 0.032, 0.06]), 0.035);
			far = melt(far, ball(place, [0, 0.42, 0.06], [0.17, 0.36, 0.17]), 0.12);
			far = melt(far, ball(place, [0, 0.9, 0.06], [0.72, 0.24, 0.3]), 0.16);

			for (const side of [-1, 1]) {
				far = -melt(-far, ball(place, [side * 0.145, -0.24, -0.41], [0.085, 0.05, 0.08]), 0.05);
				far = melt(far, ball(place, [side * 0.375, -0.2, 0.05], [0.04, 0.1, 0.07]), 0.03);
			}

			return [far * 0.8, false];
		};
		const at = ([x, y, z]: TPlace) => solid(turned([x, y, z], look, 0.06, 0));

		return (x, y) => {
			let z = -0.95;

			for (let i = 0; i < 46 && z < 0.8; i++) {
				const [far] = at([x, y, z]);

				if (far < 0.006) {
					const step = 0.014;
					const nx = at([x + step, y, z])[0] - far;
					const ny = at([x, y + step, z])[0] - far;
					const nz = at([x, y, z + step])[0] - far;
					const long = Math.hypot(nx, ny, nz) || 1;
					const lit = (nx * -0.72 + ny * -0.42 + nz * -0.55) / long;

					return seen(clamp(0.09 + Math.max(lit, 0) ** 1.2 * 0.95, 0.06, 1));
				}

				z += far;
			}

			return NOTHING;
		};
	},
};

/** A scene ready to be asked about any place. */
export const sceneOf = (kind: TSceneKind, seed: number, flow: number): TScene =>
	(SCENES[kind] ?? SCENES.planet)(seed, flow);
