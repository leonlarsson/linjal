import {
	ellipseShape,
	makeEdge,
	makeGroup,
	makePoint,
	newShapeOf,
	polylineShape,
	rectShape,
} from "#/doc/makers";
import { OpArtWarpSchema } from "#/doc/patterns/opArt/opArtSchema";
import { type TPaint } from "#/doc/schema/paint";
import { type TShape } from "#/doc/schema/shape";
import { lightnessOf, mixColors, withAlpha } from "#/lib/color";
import { clamp, type IBounds, lerp, TAU, type TVec } from "#/lib/math";

import {
	atShareOf,
	backdropOf,
	type IPatternMade,
	markColorsOf,
	middleOf,
	NO_STROKE,
	numberedIds,
	rampOf,
	type TPatternOptions,
} from "../shared/parts";
import { holdOf, type IBend, nearnessTo, wayOf } from "../shared/warps";

import {
	checksIn,
	cubesIn,
	dotsIn,
	type IInked,
	type ILoop,
	isInBox,
	sheetOf,
	stripesIn,
	type TFigure,
} from "./opArtFigures";
import { tunnelIn } from "./opArtTunnel";

/**
 * Op art: a strict figure (a checkerboard, stripes, dots, cubes, a tunnel) in ink on a ground, bent in places so it
 * swells, sinks and turns. The figure is laid out flat and each of its outlines carried to where
 * the bends put it, as curves that start and end just as the bent sheet does there, so few of them
 * are true at any size. Only the ink is drawn: the ground between is the ground itself, and no
 * two cells share a side that a hairline could show along.
 */

export type TWarp = TPatternOptions["opArt"]["warps"][number];

/** The most a warp swells, as a power of e, and how far a twirl turns, both at full strength. */
const MOST_SWELL = 1.7;
const MOST_TURN = TAU * 0.75;
/** How far a wave swings at full strength, as a share of its length. */
const MOST_SWING = 0.34;
/** However many warps lie over each other, together they swell, turn and swing by no more. */
const SWELL_LIMIT = 2.3;
const TURN_LIMIT = 7;
const SWING_LIMIT = 1.6;
/** The largest a square or stripe may grow in a bulge, as a share of the bulge's reach. */
const LARGEST_IN_BULGE = 0.8;

/** Something that grows with `value` but never past `limit`, slowing down on the way. */
const held = (value: number, limit: number) => limit * Math.tanh(value / limit);

/** How wide a tunnel's twist is when it's alone, as a share of the picture's shorter side. */
const TWIST_SIZE = 2;

/** What bends the page: the warps, and round each tunnel the twirl that winds it. */
const warpsOf = ({ variant, opArt }: TPatternOptions): TWarp[] => {
	const { warps, tunnels } = opArt;

	return variant === "tunnel"
		? [
				...warps,
				...tunnels.map(({ id, x, y, twist, accentStrength, tone }) =>
					OpArtWarpSchema.parse({
						...{ id, kind: "twirl", x, y, strength: twist, rim: 0.2, accentStrength, tone },
						// Several share the picture out between them.
						size: TWIST_SIZE / tunnels.length ** 0.6,
					}),
				),
			]
		: warps;
};

/** The pattern's warps as they bend the page, those left out that would show nothing. */
const bendsOf = (options: TPatternOptions): { bend: IBend; warp: TWarp }[] => {
	const { box, opArt, size } = options;
	const shorter = Math.min(box.maxX - box.minX, box.maxY - box.minY);
	const asked = warpsOf(options).flatMap((warp, i) => {
		const { kind, rim } = warp;
		const strength = warp.strength * opArt.overallStrength;

		// A tunnel is there without a twist too, and so is the color round it.
		if (Math.abs(strength) < 1e-4 && i < opArt.warps.length) {
			return [];
		}

		const swells = kind === "bulge" || kind === "roll";
		const bend: IBend = {
			kind,
			at: atShareOf(box, [warp.x, warp.y]),
			reach: (warp.size * shorter) / 2,
			strength: strength * (swells ? MOST_SWELL : kind === "twirl" ? MOST_TURN : 1),
			// Pressed together at its rim a ball ends well; pulled apart there it would tear the eye.
			fall: swells && strength > 0 ? lerp(2.6, 1, rim) : lerp(3, 1.6, rim),
			along: wayOf(warp.angle),
			waves: warp.waveCount,
			run: warp.waveShift,
		};

		return [{ bend, warp }];
	});

	return asked.map(({ bend, warp }) => {
		const { kind, strength, reach } = bend;
		const isSwell = kind === "bulge" || kind === "roll";
		// What those like it do where it is, itself among them: it gives way so that all of them
		// together stay within the limit, or a few on one spot would swallow the figure.
		const there = asked.reduce((sum, { bend: other }) => {
			const isAlike = isSwell
				? other.kind === "bulge" || other.kind === "roll"
				: other.kind === kind;

			return isAlike ? sum + other.strength * holdOf(other, bend.at) : sum;
		}, 0);
		const total = Math.max(Math.abs(there), Math.abs(strength), 1e-9);
		const limit = isSwell
			? Math.min(
					// The finer the figure, the less it's pressed together: thinner than a px it would only
					// flicker. And no square grows as large as the bulge it's in, which would hide the bend.
					Math.max(strength < 0 ? Math.log(size / 2.5) : Math.log(size) / 2, 0.4),
					strength < 0 ? SWELL_LIMIT : Math.max(Math.log((reach * LARGEST_IN_BULGE) / size), 0.3),
					SWELL_LIMIT,
				)
			: kind === "twirl"
				? TURN_LIMIT
				: SWING_LIMIT;
		const kept = (strength * held(total, limit)) / total;
		const swing = (MOST_SWING * reach * 2) / warp.waveCount;

		return { bend: { ...bend, strength: kind === "wave" ? kept * swing : kept }, warp };
	});
};

const rounded = (value: number) => Math.round(value * 1000) / 1000 + 0;
const roundedVec = ([x, y]: TVec): TVec => [rounded(x), rounded(y)];

/** One shape of many outlines, all of one paint; an empty one is kept, so none comes and goes. */
const inkedShape = (name: string, loops: ILoop[], fill: TPaint, box: IBounds) => {
	const idOf = numberedIds("o");
	const points: TShape["points"] = [];
	const edges: TShape["edges"] = [];

	for (const { start, pieces } of loops) {
		const first = { ...makePoint(roundedVec(start)), id: idOf() };
		points.push(first);
		let from = first;
		pieces.forEach(({ to, handles }, i) => {
			const isLast = i === pieces.length - 1;
			const next = isLast ? first : { ...makePoint(roundedVec(to)), id: idOf() };

			if (!isLast) {
				points.push(next);
			}

			edges.push({
				...makeEdge(
					from.id,
					next.id,
					handles && roundedVec(handles[0]),
					handles && roundedVec(handles[1]),
				),
				id: idOf(),
			});
			from = next;
		});
	}

	return newShapeOf({
		name,
		points,
		edges,
		fill,
		stroke: NO_STROKE,
		origin: middleOf(box),
	} as Partial<TShape>);
};

interface IFigure {
	inkedIn: TFigure;
	/** Whether each part takes one color as a whole. */
	isInCells: boolean;
	/** What of it lies over the rest, if anything does: in its own color, or between that and the ground. */
	over?: "own" | "between";
}

const FIGURES: Record<string, IFigure> = {
	checks: { inkedIn: checksIn, isInCells: true },
	stripes: { inkedIn: stripesIn, isInCells: false },
	dots: { inkedIn: dotsIn, isInCells: true },
	cubes: { inkedIn: cubesIn, isInCells: true, over: "between" },
	tunnel: {
		inkedIn: (...given) => tunnelIn(...given) ?? checksIn(...given),
		isInCells: true,
		over: "own",
	},
};

const loopsOf = (parts: IInked[]) => parts.flatMap(({ loop }) => loop ?? []);

/** In how many steps an ink turns into the color that gathers in a warp. */
const ACCENT_STEPS = 14;
/** How far out from its middle that color reaches, as a share of the warp. */
const ACCENT_REACH = 0.78;

const smooth = (t: number) => t * t * (3 - 2 * t);

export const opArtIn = (options: TPatternOptions): IPatternMade => {
	const { box, opArt, colors } = options;
	const group = makeGroup("Op art");
	const inside = makeGroup("Figure", { parentId: group.id, isClipped: true });
	const all = bendsOf(options);
	const sheet = sheetOf(
		options,
		all.map(({ bend }) => bend),
	);
	const marks = markColorsOf(colors);
	const inks = opArt.inksBy === "turn" ? marks : marks.slice(0, 1);
	const { inkedIn, isInCells, over } = FIGURES[options.variant] ?? FIGURES.checks;
	const [ground] = colors;
	const inked = inkedIn(options, sheet, inks.length);
	const accents = all.flatMap(({ bend, warp }) => {
		const color = rampOf(marks, warp.tone);

		return warp.accentStrength > 0 && marks.length > 1
			? [{ bend, color, strength: warp.accentStrength }]
			: [];
	});
	const shapes: TShape[] = [];
	/** Over them all, so each covers where it meets the next cube. */
	const overShapes: TShape[] = [];
	inks.forEach((ink, turn) => {
		const own = inked.filter((one) => one.turn === turn);
		const name = inks.length > 1 ? `Ink ${turn + 1}` : "Ink";

		if (!isInCells) {
			shapes.push(inkedShape(name, loopsOf(own), { kind: "solid", color: ink }, box));

			return;
		}

		/** Its cells by which accent they lean to and how far, each color one shape. */
		const byStep = new Map<number, IInked[]>();

		for (const one of own) {
			const { middle } = one;
			let [best, step] = [0, 0];
			accents.forEach(({ bend, strength }, i) => {
				const near = clamp(1 - (1 - nearnessTo(bend, middle)) / ACCENT_REACH, 0, 1);
				const steps = Math.round(smooth(near) ** 0.8 * strength * ACCENT_STEPS);

				if (steps > step) {
					[best, step] = [i, steps];
				}
			});
			const key = step === 0 ? 0 : best * ACCENT_STEPS + step;
			const alike = byStep.get(key);

			if (alike) {
				alike.push(one);
			} else {
				byStep.set(key, [one]);
			}
		}

		for (let key = 0; key <= accents.length * ACCENT_STEPS; key++) {
			const step = key === 0 ? 0 : ((key - 1) % ACCENT_STEPS) + 1;
			const accent = accents[Math.floor((key - 1) / ACCENT_STEPS)];
			const color = step === 0 ? ink : mixColors(ink, accent.color, step / ACCENT_STEPS);
			const cells = byStep.get(key) ?? [];
			const called = step === 0 ? name : `${name} accent ${key}`;
			const fill: TPaint = { kind: "solid", color };
			shapes.push(inkedShape(called, loopsOf(cells), fill, box));

			if (over) {
				const paint: TPaint =
					over === "own" ? fill : { ...fill, color: mixColors(ground, color, opArt.inkShare) };
				const loops = cells.flatMap((cell) => cell.over ?? []);
				overShapes.push(inkedShape(`${called} over`, loops, paint, box));
			}
		}
	});

	if (!isInCells) {
		accents.forEach(({ bend, color, strength }, i) => {
			const loops = loopsOf(inked);
			shapes.push(accentOver(loops, bend, color, strength, `Accent ${i + 1}`, box));
		});
	}

	const edge = rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: "Edge",
		fill: null,
		stroke: { ...NO_STROKE },
	} as Partial<TShape>);

	return {
		shapes: [
			backdropOf(options, group.id),
			...[edge, ...shapes, ...overShapes, ...shadesOf(options, all)].map((shape) => ({
				...shape,
				groupId: inside.id,
			})),
		],
		groups: [group, inside],
	};
};

/** The figure's bands again, in a color that's all there in a warp's middle and gone at its rim. */
const accentOver = (
	loops: ILoop[],
	bend: IBend,
	color: string,
	strength: number,
	name: string,
	box: IBounds,
) => {
	const reach = bend.reach * ACCENT_REACH;
	const near: IBounds = {
		minX: bend.at[0] - reach,
		minY: bend.at[1] - reach,
		maxX: bend.at[0] + reach,
		maxY: bend.at[1] + reach,
	};
	const shape = inkedShape(
		name,
		loops.filter((loop) => isInBox(loop, near)),
		{ kind: "solid", color },
		box,
	);
	const reached = boundsOfPoints(shape);
	const [width, height] = [reached.maxX - reached.minX || 1, reached.maxY - reached.minY || 1];
	const share = ([x, y]: TVec): TVec => [(x - reached.minX) / width, (y - reached.minY) / height];
	const stopsOf = (places: number[]) =>
		places.map((offset) => ({
			offset,
			color: withAlpha(color, smooth(1 - offset) ** 0.8 * strength),
		}));
	const from = share([bend.at[0] - bend.along[0] * reach, bend.at[1] - bend.along[1] * reach]);
	const to = share([bend.at[0] + bend.along[0] * reach, bend.at[1] + bend.along[1] * reach]);
	const fill: TPaint =
		bend.kind === "roll"
			? {
					kind: "linear",
					stops: [
						...stopsOf([1, 0.8, 0.6, 0.4, 0.2]).map((stop) => ({
							...stop,
							offset: (1 - stop.offset) / 2,
						})),
						...stopsOf([0, 0.2, 0.4, 0.6, 0.8, 1]).map((stop) => ({
							...stop,
							offset: (1 + stop.offset) / 2,
						})),
					],
					gradientAngle: 0,
					gradientLine: [from, to],
					span: "shape",
				}
			: {
					kind: "radial",
					stops: stopsOf([0, 0.2, 0.4, 0.6, 0.8, 1]),
					gradientCenter: share(bend.at),
					gradientRadius: clamp(reach / Math.max(width, height), 0.01, 4),
					span: "shape",
				};

	return { ...shape, fill };
};

/** The box round a shape's curves, as a paint is laid across it. */
const boundsOfPoints = ({ points }: TShape): IBounds =>
	points.reduce(
		(box, { x, y }) => ({
			minX: Math.min(box.minX, x),
			minY: Math.min(box.minY, y),
			maxX: Math.max(box.maxX, x),
			maxY: Math.max(box.maxY, y),
		}),
		{
			minX: Number.POSITIVE_INFINITY,
			minY: Number.POSITIVE_INFINITY,
			maxX: Number.NEGATIVE_INFINITY,
			maxY: Number.NEGATIVE_INFINITY,
		},
	);

/** The shade each light leaves on each bulge and roll: a disk or a strip that darkens away from it. */
const shadesOf = (
	{ box, colors, opArt }: TPatternOptions,
	all: { bend: IBend; warp: TWarp }[],
): TShape[] => {
	const darkest = colors.reduce((one, other) =>
		lightnessOf(other) < lightnessOf(one) ? other : one,
	);
	const dark = mixColors(darkest, "#000000", 0.6);

	return opArt.lights.flatMap(({ angle, strength }) =>
		all.flatMap(({ bend, warp }) => {
			if (strength === 0 || bend.kind === "twirl" || bend.kind === "wave") {
				return [];
			}

			const isHollow = bend.strength < 0;
			// Towards the light; a hollow is dark on that side, and dark down in its middle.
			const way = wayOf(angle - 90 + (isHollow ? 180 : 0));
			const depth = strength * Math.min(Math.abs(bend.strength) / 1.1, 1) * lerp(0.35, 1, warp.rim);
			const { at, reach } = bend;
			const stopsOf = (shades: number[]) =>
				shades.map((shade, i) => ({
					offset: i / (shades.length - 1),
					color: withAlpha(dark, shade * depth),
				}));
			const stops =
				bend.kind === "roll" && isHollow
					? stopsOf([0, 0.06, 0.25, 0.6, 0.9, 0.7, 0.3, 0.08, 0])
					: stopsOf([0, 0.03, 0.12, 0.3, 0.55, 0.85]);
			const rest = { name: "Shade", stroke: NO_STROKE } as Partial<TShape>;

			if (bend.kind === "bulge" && isHollow) {
				return [
					ellipseShape(at[0], at[1], reach, reach, {
						...rest,
						fill: {
							kind: "radial",
							stops: stopsOf([1, 0.72, 0.42, 0.2, 0.06, 0]),
							gradientCenter: [0.5 - way[0] * 0.05, 0.5 - way[1] * 0.05],
							gradientRadius: 0.45,
							span: "shape",
						},
					}),
				];
			}

			if (bend.kind === "bulge") {
				const lit = 0.42;

				return [
					ellipseShape(at[0], at[1], reach, reach, {
						...rest,
						fill: {
							kind: "radial",
							stops,
							gradientCenter: [0.5 + (way[0] * lit) / 2, 0.5 + (way[1] * lit) / 2],
							gradientRadius: (1 + lit) / 2,
							span: "shape",
						},
					}),
				];
			}

			// A strip across the whole picture, dark on one side.
			const long = Math.hypot(box.maxX - box.minX, box.maxY - box.minY) * 2;
			const [ax, ay] = bend.along;
			const corners: TVec[] = [
				[-1, -1],
				[1, -1],
				[1, 1],
				[-1, 1],
			].map(([a, b]) => [
				at[0] + ax * a * reach - ay * b * long,
				at[1] + ay * a * reach + ax * b * long,
			]);
			const side = way[0] * ax + way[1] * ay < 0 ? 1 : -1;
			const strip = polylineShape(corners, true, rest);
			const reached = boundsOfPoints(strip);
			const shareAt = (off: number): TVec => [
				(at[0] + ax * off * reach - reached.minX) / (reached.maxX - reached.minX),
				(at[1] + ay * off * reach - reached.minY) / (reached.maxY - reached.minY),
			];

			return [
				{
					...strip,
					fill: {
						kind: "linear",
						stops,
						gradientAngle: 0,
						gradientLine: [shareAt(-side), shareAt(side)],
						span: "shape",
					},
				},
			];
		}),
	);
};
