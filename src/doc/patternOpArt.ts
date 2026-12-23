import { lightnessOf, mixColors, withAlpha } from "#/lib/color";
import { clamp, degToRad, type IBounds, lerp, mod, TAU, type TVec } from "#/lib/math";

import {
	ellipseShape,
	makeEdge,
	makeGroup,
	makePoint,
	newShape,
	polylineShape,
	rectShape,
} from "./makers";
import {
	atShareOf,
	backdropOf,
	type IPatternMade,
	markColorsOf,
	middleOf,
	NO_STROKE,
	numberedIds,
	rampOf,
	sizeFor,
	type TPatternOptions,
} from "./patternParts";
import { bentPlace, holdOf, type IBend, nearnessTo, sheetShown, wayOf } from "./patternWarps";
import { OpArtWarpSchema, type TPaint, type TShape } from "./schema";

/**
 * Op art: a strict figure (a checkerboard, stripes) in ink on a ground, bent in places so it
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

type TWarpName = "Bulge" | "Pinch" | "Twirl" | "Roll" | "Fold" | "Wave";

/** What a warp is called, by its kind and which way it goes. */
export const warpNameOf = ({ kind, strength }: Pick<TWarp, "kind" | "strength">): TWarpName => {
	const names: Record<TWarp["kind"], TWarpName> = {
		bulge: strength < 0 ? "Pinch" : "Bulge",
		twirl: "Twirl",
		roll: strength < 0 ? "Fold" : "Roll",
		wave: "Wave",
	};
	return names[kind];
};

/** Something that grows with `value` but never past `limit`, slowing down on the way. */
const held = (value: number, limit: number) => limit * Math.tanh(value / limit);

/** The pattern's warps as they bend the page, those too weak to see left out. */
const bendsOf = ({ box, opArt, size }: TPatternOptions): { bend: IBend; warp: TWarp }[] => {
	const shorter = Math.min(box.maxX - box.minX, box.maxY - box.minY);
	const asked = opArt.warps.flatMap((warp) => {
		const { kind, rim } = warp;
		const strength = warp.strength * opArt.overallStrength;
		if (Math.abs(strength) < 1e-4) {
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
		const total = Math.max(Math.abs(there), Math.abs(strength));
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

/** The flat sheet the figure is on, and how it comes to lie on the page. */
interface ISheet {
	bends: IBend[];
	box: IBounds;
	/** The part of it that shows. */
	shown: IBounds;
	spotAt: (u: number, v: number) => ISpot;
}

/** A place on the sheet, where it is on the page and what becomes of a step from it. */
interface ISpot {
	u: number;
	v: number;
	at: TVec;
	/** Whether the page is flat there. */
	isFlat: boolean;
	stepOf: (du: number, dv: number) => TVec;
}

const sheetOf = (options: TPatternOptions, bends: IBend[]): ISheet => {
	const { box, angle } = options;
	const middle = middleOf(box);
	const turn = degToRad(angle);
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	return {
		bends,
		box,
		shown: sheetShown(bends, box, middle, turn),
		spotAt: (u, v) => {
			const flat: TVec = [middle[0] + u * cos - v * sin, middle[1] + u * sin + v * cos];
			const [x, y, xu, yu, xv, yv] = bentPlace(bends, flat[0], flat[1]);
			return {
				u,
				v,
				at: [x, y],
				isFlat: x === flat[0] && y === flat[1],
				stepOf: (du, dv) => {
					const [dx, dy] = [du * cos - dv * sin, du * sin + dv * cos];
					return [xu * dx + xv * dy, yu * dx + yv * dy];
				},
			};
		},
	};
};

/** A piece of an outline: where it goes, and its curve's two handles, none where it's straight. */
interface IPiece {
	to: TVec;
	handles: [TVec, TVec] | null;
}

/** An outline on the page, back round to where it starts. */
interface ILoop {
	start: TVec;
	pieces: IPiece[];
}

/** How far a curve may lie from the true one, in px: under half of one at four times the size. */
const CLOSE_ENOUGH = 0.1;
/** Into how many halves of halves a side is cut at most to come that close. */
const MOST_HALVINGS = 5;

const rounded = (value: number) => Math.round(value * 1000) / 1000 + 0;
const roundedVec = ([x, y]: TVec): TVec => [rounded(x), rounded(y)];

/** A straight side on the sheet, from one place to another, as curves on the page. */
const sideBetween = (sheet: ISheet, from: ISpot, to: ISpot, halvings = MOST_HALVINGS): IPiece[] => {
	const [du, dv] = [to.u - from.u, to.v - from.v];
	const middle = sheet.spotAt(from.u + du / 2, from.v + dv / 2);
	if (from.isFlat && to.isFlat && middle.isFlat) {
		return [{ to: to.at, handles: null }];
	}
	const [out, into] = [from.stepOf(du / 3, dv / 3), to.stepOf(-du / 3, -dv / 3)];
	const onCurve = (axis: 0 | 1) =>
		(from.at[axis] + to.at[axis]) / 2 + ((out[axis] + into[axis]) * 3) / 8;
	const off = Math.hypot(onCurve(0) - middle.at[0], onCurve(1) - middle.at[1]);
	// One that turns back on itself is cut whatever its middle says, which could be right by chance.
	const turnsBack = out[0] * into[0] + out[1] * into[1] >= 0;
	return halvings === 0 || (off < CLOSE_ENOUGH && !turnsBack)
		? [{ to: to.at, handles: [out, into] }]
		: [
				...sideBetween(sheet, from, middle, halvings - 1),
				...sideBetween(sheet, middle, to, halvings - 1),
			];
};

/** Whether anything of an outline can show in the box. */
const isInBox = ({ start, pieces }: ILoop, { minX, minY, maxX, maxY }: IBounds) => {
	let [left, top, right, bottom] = [start[0], start[1], start[0], start[1]];
	let from = start;
	const take = (x: number, y: number) => {
		left = Math.min(left, x);
		right = Math.max(right, x);
		top = Math.min(top, y);
		bottom = Math.max(bottom, y);
	};
	for (const { to, handles } of pieces) {
		if (handles) {
			take(from[0] + handles[0][0], from[1] + handles[0][1]);
			take(to[0] + handles[1][0], to[1] + handles[1][1]);
		}
		take(to[0], to[1]);
		from = to;
	}
	return right > minX && left < maxX && bottom > minY && top < maxY;
};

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
	return newShape({
		name,
		points,
		edges,
		fill,
		stroke: NO_STROKE,
		origin: middleOf(box),
	} as Partial<TShape>);
};

/** A part of the figure in ink: its outline, and which ink in turn it's in. */
interface IInked {
	loop: ILoop;
	turn: number;
	/** The middle of it, on the page. */
	middle: TVec;
}

/** Squares in every other place, their corners meeting. With more ink than ground, every other row is wider. */
const checksIn = (options: TPatternOptions, sheet: ISheet, turns: number): IInked[] => {
	const { opArt, flowShift } = options;
	const size = sizeFor(options.box, options.size, 0.5);
	const { shown } = sheet;
	// With less ink the squares shrink round their middles; with more, wide and narrow rows take turns.
	const small = Math.sqrt(Math.min(opArt.inkShare * 2, 1));
	const wide = opArt.inkShare > 0.5 ? (1 + Math.sqrt(2 * opArt.inkShare - 1)) / 2 : 0.5;
	// Once round is as many steps down the diagonal as there are inks, after which it's the same.
	const gone = (flowShift - Math.floor(flowShift)) * turns;
	const lineAt = (k: number) => (Math.floor(k / 2) * 2 + mod(k, 2) * wide * 2) * size;
	const offset = gone * 2 * size - size / 2;
	const spots = new Map<number, ISpot>();
	const spotAt = (i: number, j: number) => {
		const key = (i + 32768) * 65536 + j + 32768;
		const known = spots.get(key);
		if (known) {
			return known;
		}
		const made = sheet.spotAt(lineAt(i) + offset, lineAt(j) + offset);
		spots.set(key, made);
		return made;
	};
	const firstOf = (from: number) => Math.floor((from - offset) / size) - 2;
	const lastOf = (to: number) => Math.ceil((to - offset) / size) + 2;
	const inset = ((1 - small) * size) / 2;
	const inked: IInked[] = [];
	for (let j = firstOf(shown.minY); j <= lastOf(shown.maxY); j++) {
		for (let i = firstOf(shown.minX); i <= lastOf(shown.maxX); i++) {
			if (mod(i + j, 2) === 1) {
				continue;
			}
			const corners =
				inset > 0
					? [
							[i, j, 1, 1],
							[i + 1, j, -1, 1],
							[i + 1, j + 1, -1, -1],
							[i, j + 1, 1, -1],
						].map(([a, b, x, y]) =>
							sheet.spotAt(lineAt(a) + offset + x * inset, lineAt(b) + offset + y * inset),
						)
					: [spotAt(i, j), spotAt(i + 1, j), spotAt(i + 1, j + 1), spotAt(i, j + 1)];
			const loop: ILoop = {
				start: corners[0].at,
				pieces: corners.flatMap((corner, k) => sideBetween(sheet, corner, corners[(k + 1) % 4])),
			};
			if (isInBox(loop, sheet.box)) {
				const middleOn = (axis: 0 | 1) =>
					corners.reduce((sum, { at }) => sum + at[axis], 0) / corners.length;
				inked.push({
					loop,
					turn: mod(Math.floor(j / 2) + Math.floor(i / 2), turns),
					middle: [middleOn(0), middleOn(1)],
				});
			}
		}
	}
	return inked;
};

/** How far apart a long line is first followed, in px, before it's looked at more closely. */
const STEP_ALONG = 48;

/** Bands of ink from edge to edge. */
const stripesIn = (options: TPatternOptions, sheet: ISheet, turns: number): IInked[] => {
	const { opArt, flowShift, size } = options;
	const { shown, box } = sheet;
	const apart = size * 2;
	const gone = (flowShift - Math.floor(flowShift)) * turns;
	const half = (opArt.inkShare * apart) / 2;
	const first = Math.floor(shown.minX / STEP_ALONG) - 1;
	const last = Math.ceil(shown.maxX / STEP_ALONG) + 1;
	const lineAt = (v: number): ISpot[] =>
		Array.from({ length: last - first + 1 }, (_, i) => sheet.spotAt((first + i) * STEP_ALONG, v));
	const inked: IInked[] = [];
	const from = Math.floor(shown.minY / apart - gone) - 1;
	const to = Math.ceil(shown.maxY / apart - gone) + 1;
	for (let k = from; k <= to; k++) {
		const v = (k + gone) * apart;
		const [upper, lower] = [lineAt(v - half), lineAt(v + half).reverse()];
		// Straight stretches as one, and nothing where both ends are far off.
		const corners = [...straightened(upper), ...straightened(lower)];
		const loop: ILoop = {
			start: corners[0].at,
			pieces: corners.flatMap((corner, i) => {
				const next = corners[(i + 1) % corners.length];
				return corner.u === next.u
					? [{ to: next.at, handles: null }]
					: sideBetween(sheet, corner, next);
			}),
		};
		if (isInBox(loop, box)) {
			inked.push({ loop, turn: mod(k, turns), middle: corners[0].at });
		}
	}
	return inked;
};

/** A line's places without those in the middle of a stretch the bends leave flat. */
const straightened = (spots: ISpot[]) =>
	spots.filter(
		(spot, i) =>
			i === 0 ||
			i === spots.length - 1 ||
			!spot.isFlat ||
			!spots[i - 1].isFlat ||
			!spots[i + 1].isFlat,
	);

const FIGURES: Record<
	string,
	{
		inkedIn: typeof checksIn /** Whether each part takes a color as a whole. */;
		isInCells: boolean;
	}
> = {
	checks: { inkedIn: checksIn, isInCells: true },
	stripes: { inkedIn: stripesIn, isInCells: false },
};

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
	const { inkedIn, isInCells } = FIGURES[options.variant] ?? FIGURES.checks;
	const inked = inkedIn(options, sheet, inks.length);
	const accents = all.flatMap(({ bend, warp }) => {
		const color = rampOf(marks, warp.tone);
		return warp.accentStrength > 0 && marks.length > 1
			? [{ bend, color, strength: warp.accentStrength }]
			: [];
	});
	const shapes: TShape[] = [];
	inks.forEach((ink, turn) => {
		const own = inked.filter((one) => one.turn === turn);
		const name = inks.length > 1 ? `Ink ${turn + 1}` : "Ink";
		if (!isInCells) {
			shapes.push(
				inkedShape(
					name,
					own.map(({ loop }) => loop),
					{ kind: "solid", color: ink },
					box,
				),
			);
			return;
		}
		/** Its cells by which accent they lean to and how far, each color one shape. */
		const byStep = new Map<number, ILoop[]>();
		for (const { loop, middle } of own) {
			let [best, step] = [0, 0];
			accents.forEach(({ bend, strength }, i) => {
				const near = clamp(1 - (1 - nearnessTo(bend, middle)) / ACCENT_REACH, 0, 1);
				const steps = Math.round(smooth(near) ** 0.8 * strength * ACCENT_STEPS);
				if (steps > step) {
					[best, step] = [i, steps];
				}
			});
			const key = step === 0 ? 0 : best * ACCENT_STEPS + step;
			byStep.set(key, [...(byStep.get(key) ?? []), loop]);
		}
		for (let key = 0; key <= accents.length * ACCENT_STEPS; key++) {
			const step = key === 0 ? 0 : ((key - 1) % ACCENT_STEPS) + 1;
			const accent = accents[Math.floor((key - 1) / ACCENT_STEPS)];
			const color = step === 0 ? ink : mixColors(ink, accent.color, step / ACCENT_STEPS);
			shapes.push(
				inkedShape(
					step === 0 ? name : `${name} accent ${key}`,
					byStep.get(key) ?? [],
					{ kind: "solid", color },
					box,
				),
			);
		}
	});
	if (!isInCells) {
		accents.forEach(({ bend, color, strength }, i) => {
			const loops = inked.map(({ loop }) => loop);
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
			...[edge, ...shapes, ...shadesOf(options, all)].map((shape) => ({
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

/** Where another warp goes when it isn't put anywhere, the first with room for it. */
const NEXT_PLACES: TVec[] = [
	[0.35, 0.46],
	[0.76, 0.62],
	[0.7, 0.24],
	[0.18, 0.78],
	[0.5, 0.5],
	[0.5, 0.82],
	[0.12, 0.2],
	[0.9, 0.86],
];

/** What can be added to a figure, by what its button says. */
export const WARP_ADDS = [
	{ value: "bulge", label: "Bulge", hint: "Swells like a ball." },
	{ value: "pinch", label: "Pinch", hint: "Draws in to a point." },
	{ value: "twirl", label: "Twirl", hint: "Winds round its middle." },
	{ value: "roll", label: "Roll", hint: "Swells a strip across the picture." },
	{ value: "wave", label: "Wave", hint: "Swings from side to side." },
];

const hundredths = (value: number) => Math.round(value * 100) / 100;

/** Another warp of a kind, at a place or where the others leave room for it. */
export const newWarp = (
	{ variant, angle, opArt }: Pick<TPatternOptions, "variant" | "angle" | "opArt">,
	id: string,
	what = "bulge",
	at?: TVec,
): TWarp => {
	const { warps } = opArt;
	// Stripes show only what goes on across them.
	const isStriped = variant === "stripes";
	const turned = (by: number) => mod(angle + by + 180, 360) - 180;
	const roomAt = ([x, y]: TVec) =>
		Math.min(...warps.map((one) => Math.hypot(one.x - x, one.y - y)), 1);
	const [x, y] =
		at ?? NEXT_PLACES.reduce((best, place) => (roomAt(place) > roomAt(best) + 0.05 ? place : best));
	// Its middle takes a color as the others' do, and the first does.
	const strongest = warps.length > 0 ? Math.max(...warps.map((one) => one.accentStrength)) : 1;
	return OpArtWarpSchema.parse({
		id,
		x: rounded(x),
		y: rounded(y),
		isPlaced: true,
		...{
			bulge: { size: 0.8, strength: 0.7, accentStrength: strongest },
			pinch: { kind: "bulge", size: 0.8, strength: -0.65, rim: 0.3 },
			twirl: { kind: "twirl", size: 0.8, strength: 0.4 },
			roll: { kind: "roll", size: 0.7, strength: 0.6, angle: turned(isStriped ? 90 : 20) },
			wave: { kind: "wave", size: 1.6, strength: 0.4, angle: turned(isStriped ? 0 : 90) },
		}[what],
	});
};

/** How large it's drawn from its middle, as a share of its reach: where its handle is. */
const HANDLE_AT = 0.5;

/** Where a warp's handle for its size is, down a picture of a size: towards where there's room. */
export const warpTipIn = (
	{ y, size }: TWarp,
	{ width, height }: { width: number; height: number },
) => {
	const off = (HANDLE_AT * size * Math.min(width, height)) / 2 / height;
	return y < 0.5 ? y + off : y - off;
};

/** A warp whose handle was dragged there. */
export const withWarpTip = (
	warp: TWarp,
	{ width, height }: { width: number; height: number },
	tip: number,
): TWarp => {
	const reach = (Math.abs(tip - warp.y) * height) / HANDLE_AT;
	const size = clamp(hundredths((reach * 2) / Math.min(width, height)), 0.05, 3);
	return { ...warp, size, isPlaced: true };
};

type TThrown = Omit<TPatternOptions, "box">;

/** Which warps go together: each bends one part of the picture and leaves another calm. */
const LOOKS = ["ball", "ball", "pair", "pair", "pair", "balls", "twirl", "folds", "sea"] as const;

/** A throw with its warps, its colors and how it's inked all picked to go together. */
export const opArtLook = <T extends TThrown>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const share = (low: number, high: number) => hundredths(low + random() * (high - low));
	const often = (chance: number) => random() < chance;
	const pick = <TItem>(items: readonly TItem[]) => items[Math.floor(random() * items.length)];
	const look = pick(LOOKS);
	const variant = often(0.55) ? "checks" : "stripes";
	// Any other colors go lightest on darkest, or the other way round: the figure lives by contrast.
	const byLight = [...thrown.colors].sort((a, b) => lightnessOf(a) - lightnessOf(b));
	const ends = [byLight[0], byLight[byLight.length - 1]];
	const others = [...(often(0.5) ? ends : ends.reverse()), ...byLight.slice(1, -1)];
	const colors = often(0.9) && sets.length > 0 ? pick(sets).colors : others;
	const isMirrored = often(0.5);
	const across = (x: number) => hundredths(isMirrored ? 1 - x : x);
	const accentStrength = colors.length > 2 && often(0.75) ? 1 : 0;
	const warp = (id: string, rest: Partial<TWarp>) =>
		OpArtWarpSchema.parse({ id, accentStrength: 0, ...rest });
	const ball = (id: string, x: number, y: number, size: number) =>
		warp(id, {
			x: across(x),
			y,
			size,
			strength: share(0.6, 0.95),
			rim: share(0.6, 0.9),
			accentStrength,
		});
	const pinch = (id: string, x: number, y: number, size: number) =>
		warp(id, { x: across(x), y, size, strength: -share(0.5, 0.85), rim: 0.3 });
	const warps = {
		ball: () => [ball("w1", share(0.36, 0.64), share(0.44, 0.56), share(1.05, 1.5))],
		pair: () => [
			ball("w1", share(0.26, 0.38), share(0.38, 0.55), share(0.85, 1.15)),
			pinch("w2", share(0.7, 0.8), share(0.5, 0.72), share(0.75, 1)),
		],
		balls: () => [
			ball("w1", share(0.24, 0.32), share(0.4, 0.62), share(0.85, 1.05)),
			ball("w2", share(0.7, 0.78), share(0.22, 0.36), share(0.45, 0.6)),
			{ ...ball("w3", share(0.74, 0.86), share(0.74, 0.82), share(0.3, 0.42)), tone: 0 },
		],
		twirl: () => [
			warp("w1", {
				kind: "twirl",
				x: across(share(0.35, 0.65)),
				y: share(0.42, 0.58),
				size: share(1.1, 1.7),
				strength: (often(0.5) ? -1 : 1) * share(0.3, 0.6),
				rim: 0.3,
				accentStrength,
			}),
		],
		folds: () => {
			const angle = pick(variant === "checks" ? [20, -20, 35, -35] : [0, 20, -20, 35]);
			return [
				warp("w1", {
					kind: "roll",
					x: 0.3,
					size: share(0.7, 1),
					strength: share(0.6, 0.9),
					angle,
					accentStrength,
				}),
				warp("w2", {
					kind: "roll",
					x: 0.76,
					size: share(0.6, 0.9),
					strength: -share(0.5, 0.8),
					rim: 0.3,
					angle,
				}),
			];
		},
		sea: () => [
			warp("w1", {
				kind: "wave",
				size: 3,
				strength: share(0.3, 0.55),
				rim: 0,
				angle: variant === "stripes" ? pick([0, 0, 15, -15]) : pick([90, 0, 45]),
				waveCount: pick([3, 4, 5]),
			}),
			ball("w2", share(0.35, 0.6), share(0.42, 0.58), share(0.7, 1)),
		],
	}[look]();
	const isLit = often(0.3);
	const { opArt } = thrown;
	return {
		...thrown,
		variant,
		colors,
		size: Math.round(variant === "checks" ? share(28, 56) : share(10, 20)),
		// Rolls bend across their angle, which stripes that lie along it wouldn't show.
		angle:
			look === "folds" && variant === "stripes"
				? 90
				: look === "folds" || look === "sea"
					? 0
					: pick([0, 0, 0, 0, 45, -20, 90]),
		opArt: {
			...opArt,
			warps,
			inksBy: colors.length > 3 && accentStrength === 0 && often(0.5) ? "turn" : "one",
			lights: opArt.lights.map((light) => ({ ...light, strength: isLit ? share(0.35, 0.7) : 0 })),
		},
	};
};
