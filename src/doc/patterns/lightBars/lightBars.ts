import { makeGroup, newShape, rectShape } from "#/doc/makers";
import { LightBarsSchema } from "#/doc/patterns/lightBars/lightBarSchema";
import { type TGradientStop } from "#/doc/schema/paint";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { lightnessOf, mixColors, withAlpha } from "#/lib/color";
import { clamp, lerp, type TVec } from "#/lib/math";

import {
	backdropOf,
	type IPatternMade,
	markColorsOf,
	NO_STROKE,
	rampOf,
	type TPatternOptions,
} from "../shared/parts";

import { copiesOf, lightRowsIn, type TLightRow, turnedInPicture } from "./lightLook";
import { outlinesOfLight } from "./lightShapes";

/**
 * Light bars: one shape many times over, each a step further on, and all of them light. Every copy
 * holds the same row of colors, slid a little further along than in the one before, so where they
 * overlap their colors add up and a glow runs slantwise through the row. On a pale ground they add
 * up as inks do.
 */

const TAU = Math.PI * 2;

/** One copy on the page: its foot, which way it points, how long and wide, and where in its row. */
interface ICopy {
	foot: TVec;
	/** Which way it points, in turns of the clock from straight up. */
	turn: number;
	long: number;
	wide: number;
	/** From 0 at the row's first to 1 at its last. */
	along: number;
	/** How many copies lie over each other about here. */
	overlap: number;
	/** How far on in the row its colors are, from -0.5 to 0.5. */
	slid: number;
	/** From 0 to 1, how much of its light it keeps so near the row's end. */
	kept: number;
}

const smooth = (t: number) => {
	const at = clamp(t, 0, 1);

	return at * at * (3 - 2 * at);
};

/** Where each copy of a row is. */
const copiesIn = (
	row: TLightRow,
	options: Pick<TPatternOptions, "box" | "count" | "angle" | "flowShift" | "lightBars">,
): ICopy[] => {
	const { box, count, angle, flowShift, lightBars: own } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const shorter = Math.min(width, height);
	const copies = copiesOf(row, count);
	const lean = ((row.angle + angle) / 360) * TAU;
	// The pattern's angle turns all of it round the picture's middle, so no row leaves it.
	const [across, down] = turnedInPicture([row.x, row.y], angle, { width, height });
	const middle: TVec = [box.minX + across * width, box.minY + down * height];
	const spread = row.spread * own.spread;
	const [fullLong, fullWide] = [row.length * own.length * shorter, row.width * own.width * shorter];
	/** How nearly a bloom goes all the way round, so its last meets its first: 1 when it does. */
	const closed = row.layout === "bloom" ? smooth(1 - Math.abs(spread - 2) / 0.4) : 0;
	/** From a place in the row's own room, up being -1, to the page. */
	const placed = (x: number, y: number): TVec => [
		middle[0] + x * Math.cos(lean) - y * Math.sin(lean),
		middle[1] + x * Math.sin(lean) + y * Math.cos(lean),
	];

	return Array.from({ length: copies }, (_, i): ICopy => {
		const along = copies === 1 ? 0.5 : i / lerp(copies - 1, copies, closed);
		const away = along - 0.5;
		const size = own.taper >= 0 ? 1 - own.taper * (1 - along) : 1 + own.taper * along;
		const wave = 0.5 - 0.5 * Math.cos((along * own.waveCount - flowShift) * TAU);
		let long = fullLong * size * (1 - own.waveDepth * wave);
		let wide = fullWide * size;
		// Its middle in the row's room, and which way it points there.
		let [x, y, turn] = [0, 0, 0];
		let overlap = 1;
		const out = row.inset * shorter + long / 2;

		switch (row.layout) {
			case "fan":
			case "bloom": {
				turn = away * spread * Math.PI;
				[x, y] = [Math.sin(turn) * out, -Math.cos(turn) * out];
				overlap = wide / Math.max((spread * Math.PI * out) / copies, 1);
				break;
			}
			case "nested": {
				const scale = lerp(1 - Math.min(spread, 1) * 0.96, 1, along);
				long *= scale;
				wide *= scale;
				overlap = copies * 0.85;
				break;
			}
			case "spiral": {
				// Each a golden angle on from the last, as seeds lie in a sunflower.
				turn = i * TAU * 0.381966;
				const from = Math.sqrt((i + 0.5) / copies) * row.inset * shorter * spread;
				const grown = 0.45 + 0.75 * Math.sqrt(along);
				long *= grown;
				wide *= grown;
				[x, y] = [Math.sin(turn) * (from + long / 2), -Math.cos(turn) * (from + long / 2)];
				const reach = row.inset * shorter * spread + long;
				overlap = (copies * wide * long * 0.55) / (Math.PI * reach ** 2);
				break;
			}
			default: {
				x = away * spread * shorter;
				y = row.layout === "wave" ? Math.sin(along * TAU * 1.25) * shorter * 0.2 : 0;
				overlap = wide / Math.max((spread * shorter) / Math.max(copies - 1, 1), 1);
			}
		}

		const push = (own.climb * away + own.stagger * (i % 2 ? 0.5 : -0.5)) * long;
		x += Math.sin(turn) * push;
		y -= Math.cos(turn) * push;
		const pointing = lean + turn + (own.twist / 360) * TAU * away;
		const [px, py] = placed(x, y);
		const fades = row.layout === "nested" || row.layout === "spiral" ? 0 : 1 - closed;

		return {
			foot: [px - (Math.sin(pointing) * long) / 2, py + (Math.cos(pointing) * long) / 2],
			turn: pointing,
			long,
			wide,
			along,
			overlap: Math.max(overlap, 1),
			// All the way round there's no first and last, so the colors slide out and back.
			slid: lerp(away, -Math.cos(along * TAU) / 2, closed),
			kept: lerp(
				1,
				smooth(Math.sin(clamp(along, 0, 1) * Math.PI) ** 0.9 + 0.04),
				own.sideFade * fades,
			),
		};
	});
};

/** From a copy's own room, its foot at 0 and up being -1, to the page. */
const placerOf = ({ foot, turn }: ICopy) => {
	const [sin, cos] = [Math.sin(turn), Math.cos(turn)];

	return ([x, y]: TVec): TVec => [foot[0] + x * cos - y * sin, foot[1] + x * sin + y * cos];
};

/** How finely a copy's colors are written out along it. */
const STOPS = 18;

/** How far into its turn something is, a whole turn being none, whatever its last digits. */
const turnShareOf = (turns: number) => {
	const at = Math.round((turns - Math.floor(turns)) * 1e6) / 1e6;

	return at === 1 ? 0 : at;
};

/** To a thousandth of a px, so that where the pattern lies changes no last digit. */
const fixed = (n: number) => Math.round(n * 1000) / 1000 + 0;

/** Whether colors add up as light here: on a dark ground, unless somebody has said. */
export const barsAddLight = ({
	lightBars,
	colors,
}: Pick<TPatternOptions, "lightBars" | "colors">) =>
	lightBars.mixing === "auto" ? lightnessOf(colors[0]) < 0.55 : lightBars.mixing === "light";

/** A few copies of a row by itself round 0, 0, a unit across, as path data: for its row in a list. */
export const sketchOfRow = (row: TLightRow): string[] => {
	const box = { minX: -0.55, minY: -0.55, maxX: 0.55, maxY: 0.55 };
	const own = LightBarsSchema.parse({});
	const y = row.layout === "fan" ? 0.95 : 0.5;
	const alone = { ...row, x: 0.5, y, countScale: 1 };

	return copiesIn(alone, { box, count: 7, angle: 0, flowShift: 0, lightBars: own }).map((copy) => {
		const placed = placerOf(copy);

		return outlinesOfLight(row.shape, copy.wide, copy.long)
			.map(
				(loop) =>
					`M${loop
						.map((at) =>
							placed(at)
								.map((n) => n.toFixed(3))
								.join(" "),
						)
						.join("L")}Z`,
			)
			.join("");
	});
};

export const lightBars = (options: TPatternOptions): IPatternMade => {
	const { box, colors, lightBars: own, flowShift, lineWidth } = options;
	const group = makeGroup("Light bars");
	const inside = makeGroup("Light", { parentId: group.id, isClipped: true });
	const lights = markColorsOf(colors);
	const isLight = barsAddLight(options);
	/** The light a share of the way round the colors: its color, and how much of it there is. */
	const lightAt = (share: number): [color: string, much: number] => {
		const at = turnShareOf(share);
		const dark = own.darkShare;
		const from = dark / 2;
		const lit = clamp((at - from) / (1 - dark), 0, 1);

		if (dark < 0.02) {
			// No dark between them: the last goes over to the first.
			return [rampOf([...lights, lights[0]], at), 1];
		}

		const edge = Math.min(0.2, dark + 0.05);
		const much = smooth(Math.min(at - from * 0.4, 1 - from * 0.4 - at) / edge);

		return [rampOf(lights, lit), much];
	};
	const shapes = lightRowsIn(options).flatMap((row, k): TShape[] => {
		const copies = copiesIn(row, options);

		return copies.flatMap((copy, i): TShape[] => {
			const placed = placerOf(copy);
			const outlines = outlinesOfLight(row.shape, copy.wide, copy.long).map((loop) =>
				loop.map(placed),
			);
			const points: TPoint[] = [];
			const edges: TEdge[] = [];

			for (const loop of outlines) {
				const first = points.length;

				for (const [x, y] of loop) {
					points.push({
						id: `p${points.length}`,
						x: fixed(x),
						y: fixed(y),
						isDot: false,
						cornerRadius: null,
					});
				}

				for (let n = 0; n < loop.length; n++) {
					edges.push({
						id: `e${edges.length}`,
						a: points[first + n].id,
						b: points[first + ((n + 1) % loop.length)].id,
						handleA: null,
						handleB: null,
						color: null,
						width: null,
						isHidden: false,
					});
				}
			}

			const slid = own.slide * copy.slid + row.colorShift + flowShift * row.pace;
			// So that a few that overlap come to full light, and many don't come to white.
			const each =
				((isLight ? 1.25 : 1.4) * own.brightness * row.strength * copy.kept) / copy.overlap ** 0.9;
			const pieces = own.cutShare > 0 ? own.cutCount * 14 : STOPS;
			/** How much of the light is left there by the bands cut out of it. */
			const uncut = (offset: number) => {
				if (own.cutShare === 0) {
					return 1;
				}

				const at = offset * own.cutCount + own.cutStep * copy.along - flowShift * row.pace;
				const from = Math.abs(turnShareOf(at) - 0.5) * 2;

				return clamp((1 - own.cutShare - from) * 7 + 0.5, 0, 1);
			};
			const stopsOf = (colorOf: (color: string) => string, strength: number): TGradientStop[] =>
				Array.from({ length: pieces + 1 }, (_, n) => {
					const offset = n / pieces;
					const [color, much] = lightAt(0.5 + (offset - 0.5) / own.colorSpan - slid);
					const near = Math.min(offset, 1 - offset) * 2;
					const ends = lerp(1, smooth(near / 0.9 + 0.02), own.endFade);

					return {
						offset,
						color: withAlpha(colorOf(color), clamp(much * ends * uncut(offset) * strength, 0, 1)),
					};
				});
			const xs = points.map(({ x }) => x);
			const ys = points.map(({ y }) => y);
			const [left, top] = [Math.min(...xs), Math.min(...ys)];
			const [wide, tall] = [Math.max(...xs) - left || 1, Math.max(...ys) - top || 1];
			const shareOf = ([x, y]: TVec): TVec => [(x - left) / wide, (y - top) / tall];
			const paintOf = (stops: TGradientStop[]) => ({
				kind: "linear" as const,
				stops,
				gradientAngle: 0,
				gradientLine: [shareOf(placed([0, 0])), shareOf(placed([0, -copy.long]))] as [TVec, TVec],
				span: "shape" as const,
			});
			const common = {
				groupId: inside.id,
				blend: isLight ? ("add" as const) : ("multiply" as const),
			};
			const name = `${k + 1}: ${i + 1}`;

			return [
				{
					...newShape({
						...common,
						name,
						fill: paintOf(stopsOf((color) => color, each)),
						stroke: NO_STROKE,
					} as unknown as Partial<TShape>),
					points,
					edges,
				},
				...(own.edgeStrength > 0
					? [
							{
								...newShape({
									...common,
									name: `${name} edge`,
									fill: null,
									stroke: {
										enabled: true,
										width: lineWidth,
										paint: paintOf(
											stopsOf(
												(color) => (isLight ? mixColors(color, "#ffffff", 0.35) : color),
												own.edgeStrength * copy.kept * Math.min(own.brightness, 1.5) * row.strength,
											),
										),
									},
								} as unknown as Partial<TShape>),
								points,
								edges,
							},
						]
					: []),
			];
		});
	});
	const across = [box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY] as const;
	const edge = rectShape(...across, {
		name: "Edge",
		groupId: inside.id,
		fill: null,
		stroke: NO_STROKE,
	} as unknown as Partial<TShape>);
	const grain = rectShape(...across, {
		name: "Grain",
		groupId: inside.id,
		fill: {
			kind: "grain",
			color: isLight ? "#ffffff" : "#1d1626",
			backgroundColor: null,
			grainSize: own.grainSize,
			grainStrength: own.grainStrength * 0.32,
			grainSeed: 1,
		},
		stroke: NO_STROKE,
		blend: isLight ? "add" : "multiply",
	} as unknown as Partial<TShape>);

	return {
		shapes: [
			backdropOf(options, group.id),
			edge,
			...shapes,
			...(own.grainStrength > 0 ? [grain] : []),
		],
		groups: [group, inside],
	};
};
