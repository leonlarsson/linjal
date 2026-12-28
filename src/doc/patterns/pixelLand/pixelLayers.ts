import { clamp, lerp } from "#/lib/math";

import { type IMountain, outlineOf } from "./pixelMountains";
import { type IWood, lowSnowOf, paintMountain, paintWood } from "./pixelMountainWood";
import {
	fromRightAt,
	type ILayer,
	type IScene,
	inksAt,
	lightAt,
	mistOver,
	settled,
	type TPen,
} from "./pixelScene";
import { SKY, type TRamp } from "./pixelScreen";
import { bumpsField, bumpsOf, chanceOf, waveOf } from "./pixelSprites";
import { type TPixelThing } from "./pixelThings";
import { drifting, spellOf, stirred } from "./pixelTime";
import { mirroredTone, paintColoredWater, paintGlints, stillnessOf, swayAt } from "./pixelWater";

/** What a thing's own shape is thrown from: its id, so taking one away changes no other. */
export const seedOfThing = ({ seed }: IScene, { id }: TPixelThing) =>
	seed * 19 + [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 99991, 7);

interface IRange {
	high: number;
	depth: number;
	seed: number;
	look: IMountain["look"];
	/** How far it is from one summit to the next. */
	apart: number;
}

export const rangeLayer = (scene: IScene, { high, depth, seed, look, apart }: IRange): ILayer => {
	const { columns, horizon, options } = scene;
	const { snowCover } = options.pixelLand;
	const many = Math.max(Math.ceil(columns / apart) + 2, 2);
	const mountains = Array.from({ length: many }, (_, i): IMountain => {
		const tall = Math.max(high * (0.45 + chanceOf(seed, i, 1) * 0.6), 2);
		const wide = tall * (look === "round" ? 2.6 : 1.35) * (0.85 + chanceOf(seed, i, 2) * 0.5);

		return {
			x: Math.round((i - 0.5 + (chanceOf(seed, i, 3) - 0.5) * 0.7) * apart),
			peak: Math.round(horizon - tall),
			foot: horizon,
			left: wide,
			right: wide * (0.8 + chanceOf(seed, i, 4) * 0.4),
			seed: seed * 17 + i,
			look,
			roughness: options.stray,
			snow: Math.max(snowCover - 0.5, 0) * 2,
		};
	}).sort((a, b) => a.peak - b.peak);
	const top = new Int16Array(columns).fill(horizon);

	for (const { from, wide, tops } of mountains.map(outlineOf)) {
		for (let i = Math.max(-from, 0); i < wide && from + i < columns; i++) {
			top[from + i] = Math.min(top[from + i], tops[i]);
		}
	}

	return {
		top,
		paint: () => {
			for (const mountain of mountains) {
				paintMountain(scene, mountain, depth);
			}
		},
	};
};

interface IGround {
	topAt: (x: number) => number;
	depth: number;
	seed: number;
	grass?: number;
	wood?: IWood;
	/** Whether mist lies on it, before what stands nearer. */
	isMisty?: boolean;
}

export const groundLayer = (
	scene: IScene,
	{ topAt, depth, seed, grass = 0, wood, isMisty }: IGround,
): ILayer => {
	const { columns, rows, screen, options, unit } = scene;
	const top = Int16Array.from({ length: columns }, (_, x) => Math.round(topAt(x)));

	return {
		top,
		paint: () => {
			if (wood && wood.share > 0) {
				paintWood(scene, top, depth, seed, wood);
			}

			const inks = inksAt(scene, depth, wood && wood.share > 0 ? "tree" : "ground");
			const isWhite = lowSnowOf(options.pixelLand) > 0;

			for (let x = 0; x < columns; x++) {
				const isTuft = chanceOf(seed, x, 21) < 0.4;
				const tuft = isTuft ? Math.round(chanceOf(seed, x, 22) ** 2 * grass) : 0;

				for (let y = Math.max(top[x] - tuft, 0); y < rows; y++) {
					screen.set(
						x,
						y,
						...(isWhite && y >= top[x] ? (y < top[x] + 2 ? inks.snow : inks.snowDim) : inks.base),
					);
				}
			}

			const { mist } = options.pixelLand;

			if (!isMisty || mist === 0) {
				return;
			}

			const mistAt = mistOver(scene, depth, inks);
			const high = unit * 0.13;

			for (let x = 0; x < columns; x++) {
				const roll = stirred(scene.flow, 1, (again) => waveOf(seed + 3 + again, x / (unit * 0.3)));
				const drift = top[x] + (roll - 0.6) * high * 0.8;

				for (let y = Math.max(Math.round(drift - high), 0); y < rows; y++) {
					const t = Math.min((y - drift + high) / high, 1 - (y - drift) / (high * 1.4));

					if (t <= 0) {
						continue;
					}

					const veil = Math.round(t ** 1.6 * mist * (1.1 - depth) * 14) / 8;
					const tone = mistAt(x, y, veil);

					if (tone) {
						screen.set(x, y, ...tone);
					}
				}
			}
		},
	};
};

interface IDunes {
	base: number;
	high: number;
	depth: number;
	seed: number;
	long: number;
}

export const duneLayer = (scene: IScene, { base, high, depth, seed, long }: IDunes): ILayer => {
	const { columns, rows, screen, options, unit } = scene;
	const TURN = 0.68;
	const at = (x: number) => {
		const u = x / long + chanceOf(seed, 1) * 9 + (waveOf(seed + 2, x / (long * 1.7)) - 0.5) * 0.5;
		const i = Math.floor(u);
		const t = u - i;
		const size = 0.45 + chanceOf(seed, i, 3) * 0.55;
		const rise =
			t < TURN
				? Math.sin(((t / TURN) * Math.PI) / 2) ** 1.5
				: Math.cos((((t - TURN) / (1 - TURN)) * Math.PI) / 2) ** 1.6;

		return { rise: rise * size, t, i, crest: base - size * high };
	};
	const spots = Array.from({ length: columns }, (_, x) => at(x));
	const top = Int16Array.from(spots, ({ rise }) => Math.round(base - rise * high));
	const right = fromRightAt(scene, columns / 2);

	return {
		top,
		paint: () => {
			const inks = inksAt(scene, depth, "ground");

			for (let x = 0; x < columns; x++) {
				for (let y = Math.max(top[x], 0); y < rows; y++) {
					const down = (y - (base - high)) / Math.max(high, 1);
					const bend = Math.sin(down * 2.3 + chanceOf(seed, spots[x].i, 4) * 4) * long * 0.025;
					const { t, crest } = at(x + bend);
					const fall = clamp((y - crest) / Math.max((base - crest) * 1.15, 1), 0, 1);
					const isSlip = t > TURN + fall ** 2 * (1 - TURN);
					const isRipple =
						options.stray > 0.25 &&
						down > 0.7 &&
						(y + Math.round(waveOf(seed + 9, x / (unit * 0.09)) * 3)) % 4 === 0 &&
						waveOf(seed + 8, x / (unit * 0.05) + y * 3) > 0.72;
					const isFromLeft = right <= screen.threshold(x, y);
					const ink =
						isSlip === isFromLeft ? (isSlip ? "dark" : "base") : isRipple ? "base" : "lit";
					screen.set(x, y, ...inks[ink]);
				}
			}
		},
	};
};

export const skylineLayer = (scene: IScene, high: number, depth: number, seed: number): ILayer => {
	const { columns, horizon, screen, unit, hour, flow, day } = scene;
	const top = new Int16Array(columns).fill(horizon);
	const blocks: { from: number; to: number; roof: number; seed: number; crown: number }[] = [];
	const least = Math.max(Math.round(unit * 0.05), 3);
	const middle = columns * (0.3 + chanceOf(seed, 1, 99) * 0.4);

	for (let x = -Math.round(chanceOf(seed, 0) * least), n = 0; x < columns; n++) {
		const wide = least + Math.round(chanceOf(seed, n, 1) ** 1.4 * unit * 0.08);
		const town = Math.exp(-(((x - middle) / (unit * 0.55)) ** 2));
		const uneven = 0.4 + scene.options.stray * 1.2;
		const share =
			0.34 +
			uneven * 0.28 * (chanceOf(seed, n, 2) - 0.5) +
			town * (0.32 + uneven * (0.8 * chanceOf(seed, n, 3) ** 1.5 - 0.32));
		blocks.push({
			from: x,
			to: x + wide,
			roof: Math.round(horizon - high * share),
			seed: seed * 7 + n,
			crown: chanceOf(seed, n, 4),
		});
		x += wide + (chanceOf(seed, n, 5) < 0.25 ? Math.round(chanceOf(seed, n, 6) * least * 0.8) : 0);
	}

	for (const { from, to, roof } of blocks) {
		for (let x = Math.max(from, 0); x < Math.min(to, columns); x++) {
			top[x] = Math.min(top[x], roof);
		}
	}

	return {
		top,
		paint: () => {
			const inks = inksAt(scene, depth, "rock");

			for (const { from, to, roof, seed: own, crown } of blocks) {
				const wide = to - from;
				const light = lightAt(scene, from);
				const edge = depth > 0.35 && wide > 7 ? Math.max(Math.round(wide * 0.16), 1) : 0;
				const step = crown < 0.3 && wide > 6 ? Math.round(wide * 0.22) : 0;

				for (let y = Math.max(roof, 0); y < horizon; y++) {
					const inset = y < roof + (horizon - roof) * 0.14 ? step : 0;

					for (let x = from + inset; x < to - inset; x++) {
						const isEdge = light < 0 ? x < from + inset + edge : x >= to - inset - edge;
						screen.set(x, y, ...(isEdge ? inks.lit : inks.base));
					}
				}

				const cap = Math.round(lowSnowOf(scene.options.pixelLand) * unit * 0.014 * (0.6 + crown));

				for (let y = roof; y < roof + cap && y < horizon; y++) {
					const inset = step;

					for (let x = from + inset; x < to - inset; x++) {
						screen.set(x, y, ...(y === roof + cap - 1 && cap > 1 ? inks.snowDim : inks.snow));
					}
				}

				if (crown > 0.72 && wide > 4) {
					const mast = Math.round(unit * (0.02 + chanceOf(own, 1) * 0.045));

					for (let y = 1; y <= mast; y++) {
						screen.set(from + (wide >> 1), roof - y, ...inks.base);
					}
				}

				if (hour.lamps <= 0.1 || depth <= 0.15 || wide <= 4) {
					continue;
				}

				const gap = chanceOf(own, 2) < 0.5 ? 2 : 3;

				for (let y = roof + (step ? 3 : 2); y < horizon - 1; y += gap) {
					const share = chanceOf(own, y, 3) < 0.3 ? 0.6 : 0.16;

					for (let x = from + 1 + edge; x < to - 1; x += 2) {
						const luck = chanceOf(own, x, y + 9);
						const often = chanceOf(own, x, y + 13);
						// Lit one after another as it gets dark, and now and then somebody comes or goes.
						const isGone = often < 0.16 && spellOf(flow, 1, often / 0.16, 0.35) !== null;
						const isHome =
							luck < share * 1.25 && spellOf(flow, 1, (luck / share - 1) * 4, 0.35) !== null;

						if (
							hour.lamps > 0.12 + often * 0.85 * (day > 0 ? 1 : 0) &&
							(luck < share ? !isGone : isHome)
						) {
							const isDim = chanceOf(own, x, y + 5) < 0.35;
							screen.set(x, y, SKY, Math.max(screen.steps[SKY] - (isDim ? 1 : 0), 0));
						}
					}
				}
			}

			const { mist } = scene.options.pixelLand;
			const mistAt = mistOver(scene, depth, inks);
			const from = Math.round(horizon - high * 0.55);

			for (let y = Math.max(from, 0); mist > 0 && depth < 0.7 && y < horizon; y++) {
				const t = (y - from) / Math.max(horizon - from, 1);
				const veil = Math.round(t ** 1.4 * mist * (1 - depth) * 12) / 8;

				for (let x = 0; x < columns && veil > 0; x++) {
					const tone = y >= top[x] ? mistAt(x, y, veil) : null;

					if (tone) {
						screen.set(x, y, ...tone);
					}
				}
			}
		},
	};
};

const inSight = (
	{ screen, horizon, columns }: IScene,
	{ x, y: middle, r }: { x: number; y: number; r: number },
) => {
	let seen = 0;
	const last = Math.min(middle + r, horizon);

	for (let y = Math.max(middle - Math.floor(r), 0); x >= 0 && x < columns && y < last; y++) {
		const at = y * columns + x;
		seen += screen.ramp[at] === SKY && screen.level[at] >= screen.steps[SKY] - 1 ? 1 : 0;
	}

	return seen;
};

const paintGlitter = (scene: IScene, light: IScene["lights"][number]) => {
	const { screen, rows, horizon, seed, unit, options, flow, day } = scene;
	const { waterStir } = options.pixelLand;
	const steps = screen.steps[SKY];
	const deep = Math.max(rows - horizon, 1);
	const own = seed + light.restX;
	const thrown = (stroke: number, which: number) =>
		stirred(flow, 4, (again) => chanceOf(own + again, stroke, which));
	// It narrows to nothing as the last of the light goes down, once a day is going by.
	const seenShare = Math.min(inSight(scene, light) / Math.max(light.r * 0.5, 1), 1);
	const shown = lerp(1, seenShare, Math.min(Math.min(day, 1 - day) / 0.02, 1));
	const put = (from: number, to: number, y: number, level: number) => {
		for (let x = Math.round(from); x <= Math.round(to); x++) {
			screen.set(x, y, SKY, level);
		}
	};

	for (let y = horizon; y < rows; y++) {
		const near = (y - horizon) / deep;
		const thick = Math.max(Math.round(near * unit * 0.022), 1);
		const stroke = Math.floor((y - horizon) / thick);
		const push = (thrown(stroke, 83) - 0.5) * light.r * waterStir * (0.3 + near * 1.6);
		const luck = thrown(stroke, 84);
		const half =
			shown *
			light.r *
			lerp(0.95, 0.55, near) *
			lerp(1, 0.3 + luck * 0.95, Math.min(0.35 + waterStir, 1));

		if (stroke > 1 && luck < 0.1 + near * 0.6 * waterStir) {
			continue;
		}

		const x = light.x + push;
		put(x - half, x + half, y, Math.max(steps - 1, Math.min(1, steps)));
		put(x - half * 0.72, x + half * 0.72, y, steps);

		if (thrown(stroke, 85) < waterStir * 0.5 && near > 0.08) {
			const side = chanceOf(own, stroke, 86) < 0.5 ? -1 : 1;
			const off = x + side * half * (1.35 + chanceOf(own, stroke, 87) * 0.6);
			put(off - half * 0.16, off + half * 0.16, y, steps);
		}
	}
};

const paintColoredGlitter = (scene: IScene, light: IScene["lights"][number]) => {
	const { screen, columns, rows, horizon, seed, unit, options, flow, day, palette } = scene;
	const ramp = palette.rampOf("water", 0) ?? SKY;
	const steps = screen.steps[SKY];
	const deep = Math.max(rows - horizon, 1);
	const own = seed + light.restX;
	const thrown = (stroke: number, which: number) =>
		stirred(flow, 4, (again) => chanceOf(own + again, stroke, which));
	const seen = Math.min(inSight(scene, light) / Math.max(light.r * 0.5, 1), 1);
	const shown = lerp(1, seen, Math.min(Math.min(day, 1 - day) / 0.02, 1));
	const { waterStir } = options.pixelLand;

	for (let y = horizon + 1; y < rows; y++) {
		const near = (y - horizon) / deep;
		const spread = light.r * lerp(0.7, 1.5 + waterStir * 2, near ** 0.7) * shown;
		const thick = near * unit > 90 ? 2 : 1;
		const stroke = Math.floor((y - horizon) / thick) * 3;

		for (let i = 0; i < 2; i++) {
			const luck = thrown(stroke + i, 84);

			if (luck < lerp(0.2, 0.62, near) + i * 0.2) {
				continue;
			}

			const x = light.x + (thrown(stroke + i, 83) - 0.5) * spread * (i === 0 ? 0.7 : 1.9);
			const half = spread * lerp(0.12, 0.62, thrown(stroke + i, 85)) * (i === 0 ? 1 : 0.4);

			for (let px = Math.round(x - half); px <= Math.round(x + half); px++) {
				const at = y * columns + px;

				// What lies in the water, and the shallows near by, aren't lit by it.
				if (px < 0 || px >= columns || screen.ramp[at] !== ramp) {
					continue;
				}

				const isHeart = i === 0 && Math.abs(px - x) < half * 0.62 && luck > 0.55;
				screen.set(px, y, isHeart ? SKY : ramp, isHeart ? steps : 5);
			}
		}
	}
};

export const waterLayer = (scene: IScene): ILayer => {
	if (scene.palette.rampOf("water", 0) !== null) {
		return {
			top: new Int16Array(scene.columns).fill(scene.horizon),
			isWater: true,
			paint: () => {
				const seen = scene.lights.filter((light) => inSight(scene, light) > 0);
				paintColoredWater(scene, scene.shoals);
				paintGlints(scene);

				for (const light of seen) {
					paintColoredGlitter(scene, light);
				}
			},
		};
	}

	const { screen, columns, rows, horizon, options, seed, unit, lights, flow } = scene;

	return {
		top: new Int16Array(columns).fill(horizon),
		isWater: true,
		paint: () => {
			const { waterStir } = options.pixelLand;
			const { level, ramp } = screen;
			const steps = screen.steps[SKY];
			const deep = Math.max(rows - horizon, 1);
			const seen = lights.filter((light) => inSight(scene, light) > 0);

			for (let y = horizon; y < rows; y++) {
				const near = (y - horizon) / deep;
				const up = clamp(horizon - 1 - Math.floor((y - horizon) * 1.35), 0, rows - 1);
				const push = swayAt(scene, y);
				const long = unit * (0.08 + near * 0.2);

				for (let x = 0; x < columns; x++) {
					const from = clamp(x + push, 0, columns - 1);
					const at = up * columns + from;
					const of = ramp[at] as TRamp;
					// A sun's own picture is in pieces, so the sky behind it is what's mirrored here.
					const isSun =
						of === SKY &&
						level[at] >= steps - 1 &&
						lights.some((one) => Math.hypot(from - one.x, up - one.y) <= one.r + 1);
					// The water keeps some of the light to itself.
					let own =
						of === SKY
							? Math.max((isSun ? scene.bare[at] : level[at]) - 0.3 - near * 0.35, 0)
							: level[at];
					const wave =
						y > horizon + 1
							? stirred(flow, 2, (again) => bumpsOf(seed + 81 + again, x / long, y * 0.8))
							: 0.5;

					if (wave > 0.96 - waterStir * 0.16) {
						own = Math.min(Math.floor(own) + 1, screen.steps[of]);
					} else if (wave < 0.02 + waterStir * 0.12) {
						own = Math.max(Math.ceil(own) - 1, 0);
					}

					screen.set(x, y, of, own);
				}
			}

			const shine = scene.hour.low * steps;

			for (let x = 0; x < columns; x++) {
				if (waveOf(seed + 91, x / (unit * 0.12)) > 0.28) {
					screen.set(x, horizon, SKY, settled(scene, shine));
				}
			}

			for (const light of seen) {
				paintGlitter(scene, light);
			}
		},
	};
};

export const bankTop = (scene: IScene, side: number, high: number) => {
	const { columns, rows, unit, seed } = scene;

	return (x: number) => {
		const u = side < 0 ? x / columns : 1 - x / columns;
		const rise = clamp(1 - u / 0.52, 0, 1) ** 0.9;
		const bumps =
			(waveOf(seed + 43, x / (unit * 0.16)) - 0.5) * 0.36 +
			(waveOf(seed + 44, x / (unit * 0.05)) - 0.5) * 0.12;

		return rise === 0 ? rows + 1 : rows + 1 - unit * high * rise * (1 + bumps);
	};
};

/** Nothing but air: what's far off in an alpine lake is all things. */
export const airLayer = (scene: IScene): ILayer => ({
	top: new Int16Array(scene.columns),
	paint: () => {},
});

export const waterRampsOf = ({ palette }: IScene) =>
	new Set(
		(
			[
				["water", 0],
				["water", 1],
				["shoal", 0],
				["bottom", 0],
			] as const
		)
			.map(([paint, haze]) => palette.rampOf(paint, haze))
			.filter((ramp) => ramp !== null),
	);

export const mirrored = (scene: IScene, pen: TPen, foot: number | Int16Array, share = 1): TPen => {
	const { seed, options, flow } = scene;
	const { waterStir } = options.pixelLand;
	const { palette, screen, columns, rows } = scene;
	const water = waterRampsOf(scene);
	const still = stillnessOf(waterStir);
	const isMirror = still > 0.5;
	const first = typeof foot === "number" ? foot : foot.reduce((a, b) => Math.min(a, b));
	const ripples = bumpsField(seed + 95);
	/** How far aside each row of the picture is pushed, or null where the row is lost. */
	const pushes: (number | null)[] = [];
	/** Where a still water shows this by now, for what's nearer to go over. */
	const seen = new Set<number>();
	const pushAt = (row: number, down: number) => {
		if (isMirror) {
			const wave = stirred(flow, 1, (again) => waveOf(seed + 96 + again, row * 0.42));
			const lone = stirred(flow, 2, (again) => chanceOf(seed + 97 + again, row));
			const reach = Math.min(0.6 + (row - first) * 0.075, 5) * Math.max(scene.unit / 270, 0.6);

			return Math.round(((wave - 0.5) * 1.5 + (lone - 0.5) * 0.7) * 2 * reach);
		}

		const lost = (0.15 + waterStir * 0.6) * Math.min(down / 14, 1) * (1 - still * 0.96);
		const luck = stirred(flow, 3, (again) => chanceOf(seed + again, row, 93));

		return luck < lost ? null : swayAt(scene, row);
	};

	return (x, y, tone) => {
		pen(x, y, tone);
		const own = typeof foot === "number" ? foot : foot[clamp(x, 0, columns - 1)];
		const down = Math.floor((own - y) * share) + 1;

		if (down < 1) {
			return;
		}

		const row = own + down;

		if (pushes[row] === undefined) {
			// Along a shore a row is lost whole, however far under each column it is.
			pushes[row] = pushAt(row, typeof foot === "number" ? down : 14);
		}

		const push = pushes[row];

		if (push === null) {
			return;
		}

		const [ramp, level] = tone;
		const [px, py] = [x + push, row];

		if (water.size > 0) {
			const at = py * columns + px;

			// Only water mirrors, not the sand that comes up through it.
			if (px < 0 || px >= columns || py >= rows || !(water.has(screen.ramp[at]) || seen.has(at))) {
				return;
			}

			if (isMirror) {
				const streak = drifting(flow, scene.unit * 0.12, (by) =>
					ripples((px - by) / (scene.unit * 0.055), row * 0.83),
				);

				if (streak > 0.9 - Math.min((row - first) / scene.unit, 0.3) * 1.1) {
					return;
				}

				seen.add(at);
				pen(px, py, [ramp, Math.max(level - 1, 0)]);

				return;
			}

			const of = palette.ramps[ramp];
			const light = palette.lightness[of[clamp(Math.round(level), 0, of.length - 1)]];
			const isOwn = scene.thingRamps.has(ramp);
			const held = screen.ramp[py * columns + px];
			pen(px, py, isOwn ? [ramp, Math.max(level - 1, 0)] : [held, mirroredTone(light, still)]);

			return;
		}

		pen(px, py, [ramp, Math.max(level - 1, 0)]);
	};
};
