import { lightnessOf } from "#/lib/color";
import { clamp, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import { makeGroup, newShape, rectShape } from "./makers";
import { lightBubblesIn, type TLightBubble } from "./patternLightFroth";
import {
	backdropOf,
	type IPatternMade,
	markColorsOf,
	NO_STROKE,
	QUARTER,
	type TPatternOptions,
	throwOfId,
} from "./patternParts";
import type { TEdge, TGradientStop, TPoint, TShape } from "./schema";

/**
 * Light in bubbles: dark bubbles lit along their rims, where the colors part as they do in soap
 * film and glass. A rim is so many fine rings of light, one inside the other, each in the color and
 * as strong as light is that far in, so nothing has to be blurred. Along a ring, the light falls off
 * from the side it comes from, and shows again on the far side.
 */

type TLight = [r: number, g: number, b: number];

const lightOf = (hex: string): TLight =>
	[1, 3, 5].map((k) => Number.parseInt(hex.slice(k, k + 2), 16) / 255) as TLight;

const hexOf = (light: TLight) =>
	`#${light
		.map((n) =>
			Math.round(clamp(n, 0, 1) * 255)
				.toString(16)
				.padStart(2, "0"),
		)
		.join("")}`;

/** Light as a color and how strong it is: more than there's room for burns towards white. */
const paintOfLight = (light: TLight, isLight: boolean): [color: string, strength: number] => {
	const most = Math.max(...light);
	if (most <= 0.002) {
		return ["#000000", 0];
	}
	const over = Math.max(most - 1, 0) * (isLight ? 0.3 : 0.12);
	const color = light.map((n) => n / most + over) as TLight;
	return [hexOf(color), Math.min(most, 1)];
};

const bump = (x: number, width: number) => Math.exp(-((x / width) ** 2));

/** Whether colors add up as light here: on a dark ground, unless the pattern says. */
export const bubblesAddLight = ({
	colors,
	lightBubbles,
}: Pick<TPatternOptions, "colors" | "lightBubbles">) =>
	lightBubbles.mixing === "auto" ? lightnessOf(colors[0]) < 0.55 : lightBubbles.mixing === "light";

const fixed = (n: number) => Math.round(n * 1000) / 1000 + 0;

type TOwn = TPatternOptions["lightBubbles"];

/** How far out the rim is, that way round from where the bubble's own angle points, round being 1. */
const reachOf = (own: TOwn, way: number) => {
	const slice = TAU / own.cornerCount;
	const from = (((way % slice) + slice) % slice) - slice / 2;
	const flat = (Math.cos(slice / 2) / Math.cos(from)) * (1 + 0.32 / (own.cornerCount - 1.4));
	return (
		lerp(1, flat, own.angularity) * (1 + own.wobbleDepth * Math.sin(way * own.wobbleCount + 0.6))
	);
};

/** A ring round a middle, as the pattern bends rings: a plain one is four curves. */
const ringOf = (own: TOwn, [x, y]: TVec, radius: number, turn: number) => {
	const isPlain = own.angularity === 0 && own.wobbleDepth === 0;
	const [across, down] = [Math.exp(own.squash * 0.55), Math.exp(-own.squash * 0.55)];
	const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
	const turned = (px: number, py: number): TVec => [
		px * across * cos - py * down * sin,
		px * across * sin + py * down * cos,
	];
	const steps = isPlain ? 4 : Math.ceil(72 / own.cornerCount) * own.cornerCount;
	const points: TPoint[] = [];
	const edges: TEdge[] = [];
	for (let i = 0; i < steps; i++) {
		const way = (i / steps) * TAU;
		const out = radius * (isPlain ? 1 : reachOf(own, way));
		const [px, py] = turned(Math.cos(way) * out, Math.sin(way) * out);
		points.push({
			id: `p${i}`,
			x: fixed(x + px),
			y: fixed(y + py),
			isDot: false,
			cornerRadius: null,
		});
		const next = way + TAU / steps;
		const k = radius * QUARTER;
		edges.push({
			id: `e${i}`,
			a: `p${i}`,
			b: `p${(i + 1) % steps}`,
			handleA: isPlain ? turned(-Math.sin(way) * k, Math.cos(way) * k) : null,
			handleB: isPlain ? turned(Math.sin(next) * k, -Math.cos(next) * k) : null,
			color: null,
			width: null,
			isHidden: false,
		});
	}
	return { points, edges };
};

/** A gradient that runs round a middle, on a shape. */
const roundPaint = (points: TPoint[], [x, y]: TVec, stops: TGradientStop[]) => {
	const xs = points.map((p) => p.x);
	const ys = points.map((p) => p.y);
	const [left, top] = [Math.min(...xs), Math.min(...ys)];
	return {
		kind: "conic" as const,
		stops,
		gradientCenter: [
			(x - left) / (Math.max(...xs) - left || 1),
			(y - top) / (Math.max(...ys) - top || 1),
		] as TVec,
		gradientAngle: 0,
		span: "shape" as const,
	};
};

/** Light that comes and goes on the way round: waves of its own from numbers thrown, about 0 to 1. */
const unevenly = (random: () => number, waves: number) => {
	const parts = Array.from({ length: waves }, (_, i) => ({
		often: i + 1,
		at: random() * TAU,
		much: (0.4 + random()) / (i + 1.5) ** 0.45,
	}));
	const all = Math.sqrt(parts.reduce((sum, { much }) => sum + (much * much) / 2, 0));
	return (way: number) =>
		0.5 +
		parts.reduce((sum, { often, at, much }) => sum + much * Math.cos(way * often + at), 0) /
			(all * 4.4);
};

/** A line of light round a bubble: where it lies, how it falls off and how bright it is there. */
interface IGleam {
	/** How far in from the rim, in radii, and how much further on one side than on the other. */
	deep: number;
	leans: number;
	towards: number;
	wide: number;
	/** How far its light runs inward past its own width, in widths. */
	soft: number;
	much: (way: number) => number;
	/** Which of the colors there are the most of, as shares of the way round them. */
	tint: (way: number) => number;
}

/** How many places on the way round light is worked out at once, for every ring to look up. */
const PLACES = 360;

/** What goes round a bubble, worked out once and then looked up, since every ring asks for it. */
const lookedUp = (at: (way: number) => number) => {
	const kept = Float64Array.from({ length: PLACES + 1 }, (_, i) => at((i / PLACES) * TAU));
	return (way: number) => {
		const place = mod(way / TAU, 1) * PLACES;
		const before = Math.floor(place);
		return kept[before] + (kept[before + 1] - kept[before]) * (place - before);
	};
};

/** How much of a color there is, by how far round the colors it is from where they start. */
const shareOfColor = lookedUp((turn) => 0.3 + 1.1 * (0.5 + 0.5 * Math.cos(turn)) ** 1.6);

/** How many stops a ring has on its way round. */
const ROUND = 72;

const STOPS = 12;

export const lightBubbles = (options: TPatternOptions): IPatternMade => {
	const { box, colors, lightBubbles: own, flowShift, angle, seed } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const shorter = Math.min(width, height);
	const isLight = bubblesAddLight(options);
	const group = makeGroup("Light in bubbles");
	const inside = makeGroup("Light", { parentId: group.id, isClipped: true });
	// Ink takes light away, so what's asked for is each color's own, laid on the ground.
	const lights = markColorsOf(colors).map(lightOf);
	const blend = isLight ? ("add" as const) : ("multiply" as const);
	const across: [number, number, number, number] = [box.minX, box.minY, width, height];
	const shapes: TShape[] = [];
	const push = (
		name: string,
		drawn: { points: TPoint[]; edges: TEdge[] },
		look: { fill?: object; stroke?: object },
	) =>
		shapes.push({
			...newShape({
				name,
				groupId: inside.id,
				blend,
				fill: look.fill ?? null,
				stroke: look.stroke ? { enabled: true, ...look.stroke } : NO_STROKE,
			} as unknown as Partial<TShape>),
			...drawn,
		});
	const stopOf = (offset: number, light: TLight): TGradientStop => {
		const [color, strength] = paintOfLight(light, isLight);
		const alpha = Math.round(strength * 255)
			.toString(16)
			.padStart(2, "0");
		return { offset: Math.round(clamp(offset, 0, 1) * 1e5) / 1e5, color: `${color}${alpha}` };
	};
	const stopsBy = (lightAt: (t: number) => TLight, count = STOPS): TGradientStop[] =>
		Array.from({ length: count + 1 }, (_, i) => stopOf(i / count, lightAt(i / count)));

	const strength = own.brightness * (isLight ? 1 : 1.7);
	const ownRandomOf = (id: string) => seededRandom(Math.floor(throwOfId(id) * 1e9) + seed * 977);

	const bubble = (one: TLightBubble, index: number) => {
		const random = ownRandomOf(one.id);
		const rolls = Array.from({ length: 40 }, random);
		const radius = (one.size * own.scale * shorter) / 2;
		const flow = flowShift * one.pace * TAU;
		const bob = own.drift * radius * 0.3;
		const phase = rolls[0] * TAU;
		const middle: TVec = [
			box.minX + one.x * width + (Math.cos(flow + phase) - Math.cos(phase)) * bob,
			box.minY + one.y * height + (Math.sin(flow + phase) - Math.sin(phase)) * bob,
		];
		// Light from up and to the left where nothing says otherwise.
		const from = ((angle + one.angle - 125) / 360) * TAU + flow;
		const bent = ((angle + one.angle) / 360) * TAU;
		const rim = clamp(own.rimWidth * one.rim, 0.02, 1);
		const n = lights.length;
		// Light comes from one side, and is seen again on the far one, where a bubble gathers it.
		const narrow = 0.6 + (1 - own.litShare) * 9;
		const lit = (way: number) =>
			((1 + Math.cos(way - from)) / 2) ** narrow +
			0.6 * ((1 - Math.cos(way - from - 0.35)) / 2) ** (narrow * 1.6) +
			own.litShare ** 3 * 0.6;
		const uneven = Array.from({ length: 16 }, (_, i) => unevenly(random, i % 4 === 3 ? 14 : 9));
		// What glints runs round as it flows, some of it each way.
		const spun = (i: number) => (way: number) =>
			uneven[i % uneven.length](way - flow * (i % 3 === 1 ? 1 : -2 + (i % 2) * 3));
		const glint = (i: number, sharp: number) => {
			const at = spun(i);
			return (way: number) => clamp(at(way) * 1.35, 0, 1.4) ** sharp;
		};
		const tintOf = (i: number) => {
			const at = spun(i + 5);
			return (way: number) => one.colorShift + rolls[i] + own.filmBands * (at(way) - 0.5);
		};
		const [first, second, third] = [glint(0, 2.4), glint(1, 3), glint(2, 2)];
		const gleams: IGleam[] = [
			{
				deep: 0.004,
				leans: 0,
				towards: from,
				wide: 0.0065,
				soft: 3,
				much: (way) => 0.07 + lit(way) * (0.3 + 2 * first(way)),
				tint: tintOf(0),
			},
			{
				deep: 0.05 * (0.4 + rim * 1.4),
				leans: own.lopsided * 0.8,
				towards: from,
				wide: 0.016 + rim * 0.03,
				soft: 1.6,
				much: (way) => lit(way + 0.7) * 1.05 * second(way) + 0.02,
				tint: tintOf(1),
			},
			{
				deep: 0,
				leans: 0,
				towards: from,
				wide: 0.012,
				soft: 6 + rim * 26,
				much: (way) => 0.03 + lit(way) * 0.42 * third(way),
				tint: tintOf(2),
			},
			// The rims seen again inside, off to one side and brightest there.
			...Array.from({ length: own.echoCount }, (_, e): IGleam => {
				const shine = glint(3 + e, 2.2);
				const towards = from + (rolls[4 + e] - 0.5) * 2.2 + (e % 2) * Math.PI;
				return {
					deep: (0.12 + ((e * 0.618 + rolls[3] * 0.5) % 1) * 0.42) * (0.4 + rim * 1.1),
					leans: own.lopsided * (0.7 + rolls[12 + e] * 0.25),
					towards,
					wide: (0.008 + rolls[20 + e] ** 2 * 0.045) * (0.6 + rim),
					soft: 1.4,
					much: (way) =>
						own.echoStrength *
						(0.05 + 1.2 * shine(way) * (0.15 + ((1 + Math.cos(way - towards - Math.PI)) / 2) ** 2)),
					tint: tintOf(3 + e),
				};
			}),
			// Slivers of light that got past it, bent as it is.
			...(own.sparkAmount > 0
				? [0, 1, 2].map((k): IGleam => {
						// Finer on a large one, whose own light is large enough.
						const fine = Math.min(1, 0.4 / (one.size * own.scale)) ** 0.7;
						const shine = glint(11 + k, 13 - own.sparkAmount * 8);
						return {
							deep: -(0.045 + k * 0.09 + rolls[28 + k] * 0.06) * fine,
							leans: 0.5 * (rolls[32 + k] - 0.5),
							towards: rolls[24 + k] * TAU,
							wide: (0.006 + rolls[36 + k] * 0.014) * fine,
							soft: 1.2,
							much: (way) => shine(way) * own.sparkAmount * (1.7 - k * 0.4),
							tint: tintOf(11 + k),
						};
					})
				: []),
		];
		const cloud = [lookedUp(unevenly(random, 4)), lookedUp(unevenly(random, 5))];
		const cloudTint = lookedUp(unevenly(random, 3));
		const litAt = lookedUp(lit);
		const film = clamp(own.film + one.film, 0, 1);

		/** How far from a gleam's own line its light can still be seen. */
		const reachOf = ({ wide, soft }: IGleam) => wide * (soft * 5 + 3) + own.split * 0.1;
		// Asked of where light can come at any time, never of what's lit now: a ring stays one shape
		// all through its flow.
		const isReached = (out: number) =>
			own.glow > 0 ||
			(film > 0 && out < 1) ||
			gleams.some((one) => {
				const strays = Math.abs(one.deep * one.leans);
				return Math.abs(out - 1 + one.deep) < reachOf(one) + strays;
			});

		const seen = gleams.map((one) => ({
			...one,
			reach: reachOf(one),
			much: lookedUp(one.much),
			tint: lookedUp(one.tint),
		}));

		/** The light that far out from the middle, 1 being the rim, and that way round. */
		const lightAt = (out: number, asked: number): TLight => {
			const way = asked + (own.swirl / 360) * TAU * (1 - out);
			const sum: TLight = [0, 0, 0];
			const add = (tint: number, much: number, k: number) => {
				const own = shareOfColor(tint * TAU + (k / n) * TAU) * much;
				const light = lights[k];
				sum[0] += light[0] * own;
				sum[1] += light[1] * own;
				sum[2] += light[2] * own;
			};
			for (const gleam of seen) {
				const there = gleam.much(way);
				if (there < 0.004) {
					continue;
				}
				const at = 1 - gleam.deep * (1 + gleam.leans * Math.cos(way - gleam.towards));
				if (Math.abs(out - at) > gleam.reach) {
					continue;
				}
				const tint = gleam.tint(way);
				for (let k = 0; k < n; k++) {
					// Each color bends by another amount, so a line of light opens into its colors.
					const aside = n < 2 ? 0 : (k / (n - 1) - 0.5) * own.split * (0.035 + gleam.wide * 1.6);
					const far = (out - at + aside) / gleam.wide;
					const falls =
						far > 0 ? bump(far, 1) : 0.6 * bump(far, 1) + 0.4 * Math.exp(far / gleam.soft);
					add(tint, there * falls, k);
				}
			}
			if (own.glow > 0) {
				const spread = Math.exp(-Math.abs(out - 1) / 0.11) * own.glow * 0.34 * (litAt(way) + 0.08);
				for (let k = 0; k < n; k++) {
					add(one.colorShift + 0.2, spread, k);
				}
			}
			if (film > 0 && out < 1) {
				// A film seen edge on is thicker, so it glows most at the rim.
				const edge = 0.32 + 0.68 * out ** 5;
				const patchy =
					0.25 +
					1.5 *
						clamp(
							lerp(0.55, cloud[0](way + out * 1.4) * 0.6 + cloud[1](way) * 0.4, out ** 1.5),
							0,
							1,
						) **
							1.7;
				const towards = 0.35 + 0.65 * ((1 + out * Math.cos(way - from)) / 2) ** 1.4;
				for (let k = 0; k < n; k++) {
					add(
						one.colorShift +
							lerp(0.5, cloudTint(way + out), out) * (0.6 + own.filmBands * 0.5) +
							out * 0.5,
						film * edge * patchy * towards * 0.62,
						k,
					);
				}
			}
			return sum;
		};

		const drawn = (at: TVec, size: number, faded: number, step: number) => {
			// Rings of light one in the other, closest at the rim, where the light changes fastest.
			const places: number[] = [1];
			const next = (away: number) =>
				Math.min(
					Math.max(0.004 * step + away * 0.085 * step, (1.3 * step) / size),
					// Never so wide that its rings can be told apart on a large one.
					Math.max(0.004, (8 * step) / size),
				);
			const inmost = film > 0 ? 0.02 : 0.25;
			for (let out = 1 - next(0); out > inmost; out -= next(1 - out)) {
				places.unshift(out);
			}
			const outmost = own.glow > 0 ? 1.5 : own.sparkAmount > 0 ? 1.32 : 1.03;
			for (let out = 1 + next(0); out < outmost; out += next(out - 1)) {
				places.push(out);
			}
			const isFilled = film > 0;
			const ringAt = (out: number, before: number, after: number) => {
				const lights = Array.from(
					{ length: ROUND },
					(_, k) =>
						lightAt(out, (k / ROUND) * TAU).map((c) => c * 0.5 * faded * strength) as TLight,
				);
				const ring = ringOf(own, at, (size * (before + after)) / 2, bent);
				push(`${index + 1}: light`, ring, {
					stroke: {
						width: fixed(clamp((after - before) * size, 0.4, 200)),
						paint: roundPaint(
							ring.points,
							at,
							Array.from({ length: ROUND + 1 }, (_, k) => stopOf(k / ROUND, lights[k % ROUND])),
						),
					},
				});
			};
			// Each reaches from the one before it to the one after, so that they run together: every
			// place is under two of them, the very middle too.
			if (isFilled) {
				ringAt(places[0], 0, places[0]);
			}
			places.forEach((out, i) => {
				if (isReached(out)) {
					const inner = isFilled ? 0 : out - next(1 - out);
					ringAt(out, places[i - 1] ?? inner, places[i + 1] ?? out + next(out - 1));
				}
			});
		};

		const back = from + Math.PI;
		for (let k = own.trailCount; k >= 1; k--) {
			const step = own.trailStep * radius * k;
			drawn(
				[middle[0] + Math.cos(back) * step, middle[1] + Math.sin(back) * step],
				radius * 0.93 ** k,
				one.strength * 0.6 ** k,
				2.4,
			);
		}
		drawn(middle, radius, one.strength, 1);
	};

	if (own.hazeStrength > 0) {
		const random = seededRandom(seed * 311 + 7);
		for (let k = 0; k < 3; k++) {
			const [x, y, size, tint] = Array.from({ length: 4 }, random);
			const color = lights[Math.floor(tint * lights.length) % lights.length];
			const way = flowShift * TAU * (k % 2 ? -1 : 1) + tint * TAU;
			shapes.push(
				rectShape(...across, {
					name: "Haze",
					groupId: inside.id,
					blend,
					stroke: NO_STROKE,
					fill: {
						kind: "radial",
						gradientCenter: [
							fixed(x + Math.cos(way) * 0.06 * own.drift),
							fixed(y + Math.sin(way) * 0.06 * own.drift),
						],
						gradientRadius: fixed(0.3 + size * 0.45),
						span: "shape",
						stops: stopsBy(
							(t) => color.map((c) => c * own.hazeStrength * 0.42 * (1 - t) ** 2.2) as TLight,
							8,
						),
					},
				} as unknown as Partial<TShape>),
			);
		}
	}
	lightBubblesIn(options).forEach(bubble);

	const grain = (name: string, color: string, much: number, k: number, mixed: string) =>
		rectShape(...across, {
			name,
			groupId: inside.id,
			blend: mixed,
			stroke: NO_STROKE,
			fill: {
				kind: "grain",
				color,
				backgroundColor: null,
				grainSize: own.grainSize,
				grainStrength: clamp(own.grainStrength * much, 0, 1),
				grainSeed: k,
			},
		} as unknown as Partial<TShape>);
	const edge = rectShape(...across, {
		name: "Edge",
		groupId: inside.id,
		fill: null,
		stroke: NO_STROKE,
	} as unknown as Partial<TShape>);
	return {
		shapes: [
			backdropOf(options, group.id),
			edge,
			...shapes,
			...(own.grainStrength > 0
				? isLight
					? [
							// Dark specks break up the light, and a few of each color lie over all of it.
							grain("Dark grain", colors[0], 0.95, 1, "normal"),
							...lights
								.slice(0, 3)
								.map((light, k) => grain("Grain", hexOf(light), 0.22, k + 2, "add")),
						]
					: [
							grain("Pale grain", colors[0], 0.8, 1, "normal"),
							grain("Grain", "#1d1626", 0.16, 2, "multiply"),
						]
				: []),
		],
		groups: [group, inside],
	};
};
