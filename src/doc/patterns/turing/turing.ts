import { surfaceKeyOf } from "#/doc/geometry/topology";
import { makeGroup, makePoint, newShape } from "#/doc/makers";
import {
	type TTuring,
	type TTuringPlace,
	type TTuringStyle,
	TURING_STYLES,
	TuringPlaceSchema,
} from "#/doc/patterns/turing/turingSchema";
import { type TPaint } from "#/doc/schema/paint";
import { type TShape } from "#/doc/schema/shape";
import { mixColors } from "#/lib/color";
import { clamp, type IBounds, seededRandom, TAU, type TVec } from "#/lib/math";

import { contourLines, type IContourGrid, ownLinePaint, patternStrokeOf } from "../shared/marks";
import type { IPatternMade } from "../shared/parts";
import {
	areaOf,
	backdropOf,
	madeFromCorner,
	markColorsOf,
	middleOf,
	NO_STROKE,
	noiseField,
	numberedIds,
	rampOf,
	simplified,
	smoothLineParts,
	type TPatternOptions,
	throwAt,
} from "../shared/parts";

import {
	depthIn,
	finestWaveIn,
	type ICourse,
	levelFor,
	printWayAt,
	ringWayAt,
	turingField,
} from "./turingField";

/** What a style starts from. The settings of the same name go on from there. */
interface ITuringLook {
	label: string;
	ink: number;
	course?: Exclude<TTuring["course"], "auto">;
	along?: number;
	turns?: Exclude<TTuring["turns"], "auto">;
	layers?: number;
	hollow?: number;
	wear?: number;
	/** How far its ink runs out past where it grew, as the setting of that name. */
	bleed?: number;
	/** How much larger than other styles it grows. */
	coarse?: number;
	inkDrift?: number;
	sizeDrift?: number;
}

export const TURING: Record<TTuringStyle, ITuringLook> = {
	maze: { label: "Maze", ink: 0.5 },
	spots: { label: "Spots", ink: 0.19, bleed: 0.25 },
	holes: { label: "Holes", ink: 0.81, bleed: -0.25 },
	stripes: { label: "Stripes", ink: 0.52, course: "waves", along: 1 },
	fingerprint: { label: "Fingerprint", ink: 0.46, course: "print", along: 1.1 },
	rosettes: { label: "Rosettes", ink: 0.17, bleed: 0.65, hollow: 0.3, wear: 0.55, coarse: 1.7 },
	circuit: { label: "Corridors", ink: 0.5, turns: "square" },
	honey: { label: "Hex maze", ink: 0.46, turns: "hex" },
	rings: { label: "Rings", ink: 0.5, course: "rings", along: 1 },
	fade: { label: "Spots to holes", ink: 0.5, inkDrift: 0.62 },
	ridges: { label: "Ridges", ink: 0.6, layers: 4, coarse: 1.8 },
	scales: {
		label: "Stripes to spots",
		ink: 0.4,
		course: "straight",
		along: 0.9,
		sizeDrift: 0.4,
		inkDrift: -0.3,
	},
};

export const styleOfTuring = (variant: string) =>
	TURING[TURING_STYLES.find((one) => one === variant) ?? "maze"];

export const TURING_NAMES = TURING_STYLES.map((value) => ({
	value,
	label: TURING[value].label,
}));

const TURNS: Record<string, number> = { square: TAU / 4, hex: TAU / 6, octagon: TAU / 8 };

type TTuringOptions = Pick<
	TPatternOptions,
	"box" | "size" | "angle" | "seed" | "variant" | "turing"
>;

/** The finest its ridges get in a box: below this size it draws the same. */
export const finestTuring = ({ box, variant }: Pick<TPatternOptions, "box" | "variant">) =>
	finestWaveIn(box) / 2 / (styleOfTuring(variant).coarse ?? 1);

/** What the settings come to, everywhere in the picture, as it stands still. */
const wantsOf = (options: TTuringOptions) => {
	const { box, turing: own, seed } = options;
	const style = styleOfTuring(options.variant);
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const unit = Math.min(width, height);
	const middle = middleOf(box);
	const turn = (options.angle / 360) * TAU;
	const heading: TVec = [Math.cos(turn), Math.sin(turn)];
	const long = Math.abs(heading[0]) * width + Math.abs(heading[1]) * height;
	/** How far along the pattern's angle a place is, from 0 at one end to 1. */
	const shareAlong = ([x, y]: TVec) =>
		0.5 + ((x - middle[0]) * heading[0] + (y - middle[1]) * heading[1]) / long;
	const wave = Math.max(options.size * 2 * (style.coarse ?? 1), finestWaveIn(box));
	const ink = clamp(style.ink + own.ink - 0.5, 0.03, 0.97);
	const inkDrift = clamp((style.inkDrift ?? 0) + own.inkDrift, -1.2, 1.2);
	const sizeDrift = clamp((style.sizeDrift ?? 0) + own.sizeDrift, -1, 1);
	const course = own.course === "auto" ? (style.course ?? "none") : own.course;
	const along = (course === "none" ? 0 : (style.along ?? 1)) * own.courseStrength;
	const turns = own.turns === "auto" ? (style.turns ?? "free") : own.turns;

	const falloff = (at: TVec, place: TTuringPlace) => {
		const reach = place.size * unit * 0.5;
		const far = Math.hypot(at[0] - box.minX - place.x * width, at[1] - box.minY - place.y * height);
		const share = clamp(1 - far / Math.max(reach, 1), 0, 1);

		return share * share * (3 - 2 * share) * place.strength;
	};
	const placesOf = (...kinds: TTuringPlace["kind"][]) =>
		own.places.filter(({ kind }) => kinds.includes(kind));
	const [inked, sized, whorls] = [
		placesOf("ink", "bare"),
		placesOf("coarse", "fine"),
		placesOf("whorl"),
	];

	const inkAt = (at: TVec) =>
		inked.reduce(
			(sum, one) => sum + (one.kind === "ink" ? 0.45 : -0.45) * falloff(at, one),
			ink + inkDrift * (shareAlong(at) - 0.5),
		);
	const sizeAt = (at: TVec) =>
		2 **
		sized.reduce(
			(sum, one) => sum + (one.kind === "coarse" ? 1.1 : -1.1) * falloff(at, one),
			sizeDrift * (shareAlong(at) - 0.5) * 2,
		);

	const random = seededRandom(seed * 31 + 7);
	const inside = (): TVec => [
		box.minX + width * (0.12 + 0.76 * random()),
		box.minY + height * (0.12 + 0.76 * random()),
	];
	/** A place on the print, which is turned as a whole. */
	const turned = ([x, y]: TVec): TVec => [
		middle[0] + (x - middle[0]) * heading[0] - (y - middle[1]) * heading[1],
		middle[1] + (x - middle[0]) * heading[1] + (y - middle[1]) * heading[0],
	];
	const beside = () => random() - 0.5;
	const cores = [
		turned([middle[0] + beside() * unit * 0.1, middle[1] - unit * (0.04 + random() * 0.1)]),
		turned([middle[0] + beside() * unit * 0.25, middle[1] + unit * (0.05 + random() * 0.12)]),
	];
	const deltas = [-1, 1].map((side) =>
		turned([
			middle[0] + side * unit * (0.42 + random() * 0.2),
			middle[1] + unit * (0.34 + random() * 0.2),
		]),
	);
	const middles = Array.from({ length: 5 }, inside);
	const stray = noiseField(seed + 5, unit * 0.9, 0.2);
	const [bow, bend] = [0.5 + random() * 0.5, random() * TAU];
	const wayAt = (at: TVec) => {
		const lost = (stray(at[0], at[1]) - 0.5) * 2 * own.wander;

		switch (course) {
			case "print":
				return printWayAt(at, cores, deltas, turn) + lost * 0.6;
			case "rings":
				return ringWayAt(at, middles) + lost;
			case "waves":
				return (
					turn +
					TAU / 4 +
					Math.sin(((at[0] - box.minX) / width) * TAU * bow + bend) * 0.45 * own.wander +
					lost * 2.2
				);
			default:
				return turn + TAU / 4 + lost * 1.6;
		}
	};
	const courseAt =
		along === 0 && whorls.length === 0
			? null
			: (at: TVec): ICourse => {
					// Ways are the same turned by half, so they're added up at twice their angle.
					const way = wayAt(at) * 2;
					let [x, y] = [Math.cos(way) * along, Math.sin(way) * along];

					for (const one of whorls) {
						const by = falloff(at, one);
						const round =
							2 * ringWayAt(at, [[box.minX + one.x * width, box.minY + one.y * height]]);
						const kept = Math.max(1 - by, 0);
						// Close to its middle a ring is too tight to run along, unless it's asked for more.
						const from = Math.hypot(
							at[0] - box.minX - one.x * width,
							at[1] - box.minY - one.y * height,
						);
						const pull = Math.min(by * 1.2, (from / wave) * 0.45 * one.strength ** 4);
						x = x * kept + Math.cos(round) * pull;
						y = y * kept + Math.sin(round) * pull;
					}

					return { angle: Math.atan2(y, x) / 2, along: Math.min(Math.hypot(x, y), 2) };
				};
	const startAt = {
		noise: null,
		middle: (at: TVec) => Math.cos((Math.hypot(at[0] - middle[0], at[1] - middle[1]) / wave) * TAU),
		rows: (at: TVec) => Math.cos(((shareAlong(at) * long) / wave) * TAU),
		grid: ([x, y]: TVec) =>
			(Math.cos((((x - middle[0]) * heading[0] + (y - middle[1]) * heading[1]) / wave) * TAU) +
				Math.cos((((y - middle[1]) * heading[0] - (x - middle[0]) * heading[1]) / wave) * TAU)) /
			2,
		star: (at: TVec) => {
			const far = Math.hypot(at[0] - middle[0], at[1] - middle[1]);
			const round = Math.atan2(at[1] - middle[1], at[0] - middle[0]) - turn;

			return Math.cos((far / wave) * TAU + Math.cos(round * 6) * 2.2);
		},
	}[own.startsFrom];

	return {
		wave,
		unit,
		middle,
		inkAt,
		shareAlong,
		long,
		field: {
			box,
			wave,
			seed,
			age: own.age,
			inkAt,
			sizeAt,
			courseAt,
			turns: TURNS[turns] ? { by: TURNS[turns], from: turn } : null,
			startAt,
		},
	};
};

type TInkPaint = Parameters<typeof ownLinePaint>[1];

/** Rows of dots lie closer than dots in a row, each row half a step along. */
const ROW = Math.sqrt(3) / 2;
const DOT_SIZES = 7;

type TWants = ReturnType<typeof wantsOf>;

/** The islands of ink as a pattern stands still, each place's by its number; -1 for bare ground. */
const islandsOf = (
	{ columns, rows, stepX, stepY, values }: ReturnType<typeof turingField>,
	{ minX, minY }: IBounds,
	inkAt: TWants["inkAt"],
) => {
	const count = columns * rows;
	const islands = new Int32Array(count).fill(-1);
	const isInked = new Uint8Array(count);

	for (let i = 0; i < count; i++) {
		const at: TVec = [
			minX + ((i % columns) + 0.5) * stepX,
			minY + (Math.floor(i / columns) + 0.5) * stepY,
		];
		isInked[i] = values[i] > levelFor(inkAt(at)) ? 1 : 0;
	}

	const next: number[] = [];

	for (let first = 0; first < count; first++) {
		if (isInked[first] === 0 || islands[first] !== -1) {
			continue;
		}

		islands[first] = first;
		next.push(first);

		for (let i = next.pop(); i !== undefined; i = next.pop()) {
			const c = i % columns;

			for (const [other, isThere] of [
				[i - 1, c > 0],
				[i + 1, c < columns - 1],
				[i - columns, i >= columns],
				[i + columns, i < count - columns],
			] as const) {
				if (isThere && isInked[other] === 1 && islands[other] === -1) {
					islands[other] = first;
					next.push(other);
				}
			}
		}
	}

	return islands;
};

interface IGrown {
	key: string;
	field: ReturnType<typeof turingField>;
	islands: Int32Array;
	/** Which way each place it's read at sways and how far, by the grid it's read on. */
	swaying?: { key: string; ways: Float64Array; fars: Float64Array };
}

/** The last few that were grown: what moves is read off one, so a loop grows it once. */
const grown: IGrown[] = [];
const MOST_KEPT = 4;

const grownFor = (options: TTuringOptions, wants: TWants): IGrown => {
	const {
		swell: _a,
		swellLength: _b,
		sway: _c,
		layerCount: _d,
		hollow: _e,
		bleed: _f,
		wear: _g,
		drawnAs: _h,
		dotGap: _i,
		inkColoring: _j,
		mirror: _k,
		...own
	} = options.turing;
	const { box, size, angle, seed, variant } = options;
	const key = JSON.stringify([box, size, angle, seed, variant, own]);
	const known = grown.find((one) => one.key === key);

	if (known) {
		return known;
	}

	const field = turingField(wants.field);
	const made = { key, field, islands: islandsOf(field, box, wants.inkAt) };
	grown.unshift(made);
	grown.length = Math.min(grown.length, MOST_KEPT);

	return made;
};

interface ILoop {
	spots: TVec[];
	box: IBounds;
	/** How many others it lies in, and the one straight round it. */
	depth: number;
	parent: number;
}

const isIn = (outline: TVec[], [x, y]: TVec) => {
	let inside = false;

	for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
		const xi = outline[i][0];
		const yi = outline[i][1];
		const xj = outline[j][0];
		const yj = outline[j][1];

		if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
			inside = !inside;
		}
	}

	return inside;
};

/** Outlines, each knowing which it lies in. */
const nested = (outlines: TVec[][]): ILoop[] => {
	const loops = outlines
		.map((spots) => {
			const box = { minX: 1e9, minY: 1e9, maxX: -1e9, maxY: -1e9 };

			for (const [x, y] of spots) {
				box.minX = Math.min(box.minX, x);
				box.maxX = Math.max(box.maxX, x);
				box.minY = Math.min(box.minY, y);
				box.maxY = Math.max(box.maxY, y);
			}

			return { spots, box, depth: 0, parent: -1, area: areaOf(spots) };
		})
		.sort((a, b) => b.area - a.area);
	loops.forEach((one, i) => {
		const [x, y] = one.spots[0];

		// The smallest round it, which is the last: they're in order.
		for (let j = i - 1; j >= 0; j--) {
			const { box } = loops[j];

			if (
				x > box.minX &&
				x < box.maxX &&
				y > box.minY &&
				y < box.maxY &&
				isIn(loops[j].spots, one.spots[0])
			) {
				one.parent = j;
				one.depth = loops[j].depth + 1;
				break;
			}
		}
	});

	return loops;
};

/** An outline with the grid's small steps taken out of it; what's held stays where it is. */
const evened = (spots: TVec[], isHeld: (at: TVec) => boolean): TVec[] => {
	let now = spots;

	for (let pass = 0; pass < 4; pass++) {
		now = now.map((at, i) => {
			if (isHeld(at)) {
				return at;
			}

			const [before, after] = [now[(i + now.length - 1) % now.length], now[(i + 1) % now.length]];

			return [(before[0] + 2 * at[0] + after[0]) / 4, (before[1] + 2 * at[1] + after[1]) / 4];
		});
	}

	return now;
};

const grownPattern = (options: TPatternOptions): IPatternMade => {
	const { box, colors, turing: own, seed } = options;
	const style = styleOfTuring(options.variant);
	const group = makeGroup("Turing");
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const wants = wantsOf(options);
	const { wave, unit, middle, inkAt, shareAlong, long } = wants;
	const known = grownFor(options, wants);
	const { field, islands } = known;
	const [isSides, isEnds] = [
		own.mirror === "sides" || own.mirror === "four",
		own.mirror === "ends" || own.mirror === "four",
	];

	// What moves: waves that go through the ink, and a sway that takes every place round a circle.
	const time = options.flowShift - Math.floor(options.flowShift);
	const [whereTo, howFar] = [
		noiseField(seed + 11, unit * 0.8, 0.2),
		noiseField(seed + 12, unit * 0.6, 0.2),
	];
	const torn = noiseField(seed + 13, wave * 0.9, 0.6);
	const swayed = own.sway * wave * 0.55;
	const isRound = own.startsFrom === "middle" || own.startsFrom === "star";
	const swellWave = own.swellLength * unit * 0.6;
	const bleed = ((style.bleed ?? 0) + own.bleed) * 0.5;
	const wear = clamp((style.wear ?? 0) + own.wear, 0, 1.2);
	const mirrored = ([x, y]: TVec): TVec => [
		isSides && x > middle[0] ? 2 * middle[0] - x : x,
		isEnds && y > middle[1] ? 2 * middle[1] - y : y,
	];
	const swayedBy = ([x, y]: TVec, way: number, share: number): TVec => {
		const angle = (way * 3 + time) * TAU;
		const far = swayed * share;

		return [x + Math.cos(angle) * far, y + Math.sin(angle) * far];
	};
	const readAt = (spot: TVec) => {
		const from = mirrored(spot);

		return swayedBy(from, whereTo(from[0], from[1]), howFar(from[0], from[1]));
	};
	const inkNow = (at: TVec) => {
		const run = isRound ? Math.hypot(at[0] - middle[0], at[1] - middle[1]) : shareAlong(at) * long;
		const wash = Math.sin((run / swellWave - time) * TAU) * own.swell * 0.24;
		const worn = wear === 0 ? 0 : Math.max(torn(at[0], at[1]) - 0.62 + wear * 0.12, 0) * wear * 3.2;

		return clamp(inkAt(at) + bleed + wash - worn, 0, 1);
	};

	// Read closer than it was grown, so its outlines are smooth. One place past each side of the
	// box is bare ground, which closes every outline right along the side.
	const step = Math.max(wave / 9, Math.sqrt((width * height) / 150_000));
	const columns = Math.max(Math.round(width / step), 4);
	const rows = Math.max(Math.round(height / step), 4);
	const at = (c: number, r: number): TVec => [
		box.minX + clamp((c - 1) / columns, 0, 1) * width,
		box.minY + clamp((r - 1) / rows, 0, 1) * height,
	];
	const wide = columns + 3;
	const count = wide * (rows + 3);
	const [heights, inks] = [new Float64Array(count), new Float64Array(count)];
	const swayKey = [columns, rows, own.mirror].join();

	if (known.swaying?.key !== swayKey) {
		const [ways, fars] = [new Float64Array(count), new Float64Array(count)];

		for (let r = 1; r <= rows + 1; r++) {
			for (let c = 1; c <= columns + 1; c++) {
				const [x, y] = mirrored(at(c, r));
				ways[r * wide + c] = whereTo(x, y);
				fars[r * wide + c] = howFar(x, y);
			}
		}

		known.swaying = { key: swayKey, ways, fars };
	}

	const { ways, fars } = known.swaying;

	for (let r = 1; r <= rows + 1; r++) {
		for (let c = 1; c <= columns + 1; c++) {
			const i = r * wide + c;
			const spot = swayedBy(mirrored(at(c, r)), ways[i], fars[i]);
			heights[r * wide + c] = field.at(spot[0], spot[1]);
			inks[r * wide + c] = inkNow(spot);
		}
	}

	const isAtSide = ([x, y]: TVec) =>
		x === box.minX || x === box.maxX || y === box.minY || y === box.maxY;
	const outlinesAt = (share: number) => {
		const values = new Float64Array(count).fill(-1);

		for (let r = 1; r <= rows + 1; r++) {
			for (let c = 1; c <= columns + 1; c++) {
				const i = r * wide + c;
				const ink = inks[i];
				const level = levelFor(ink);
				// Layers go in from the ink's side towards the middle of each ridge.
				values[i] = heights[i] - (level + (1 - level) * (1 - share));
			}
		}

		const grid: IContourGrid = { columns: columns + 2, rows: rows + 2, values, at };

		return nested(
			contourLines(grid, 0)
				.filter(({ isClosed, spots }) => isClosed && areaOf(spots) > step * step * 1.5)
				.map(({ spots }) => simplified(evened(spots, isAtSide), step * 0.05))
				.filter(({ length }) => length > 2),
		);
	};

	const marks = markColorsOf(colors);
	const turnTo = (options.angle / 360) * TAU;
	const colorOfIsland = (spots: TVec[]) => {
		// A place just inside, as it lay before anything moved.
		const { columns: across, rows: down, stepX, stepY } = field;

		for (const spot of spots) {
			const [x, y] = readAt(spot);
			const c = clamp(Math.floor((x - box.minX) / stepX), 0, across - 1);
			const r = clamp(Math.floor((y - box.minY) / stepY), 0, down - 1);

			for (const [dx, dy] of [
				[0, 0],
				[1, 0],
				[-1, 0],
				[0, 1],
				[0, -1],
			]) {
				const [nc, nr] = [clamp(c + dx, 0, across - 1), clamp(r + dy, 0, down - 1)];
				const island = islands[nr * across + nc];

				if (island === -1) {
					continue;
				}

				if (own.inkColoring === "islands") {
					return Math.floor(
						throwAt(island % across, Math.floor(island / across), seed) * marks.length,
					);
				}

				const [ix, iy] = [(island % across) * stepX, Math.floor(island / across) * stepY];
				const near = noiseField(seed + 17, unit * 0.45, 0.1)(ix, iy);

				return clamp(Math.floor((near - 0.22) * 1.8 * marks.length), 0, marks.length - 1);
			}
		}

		return 0;
	};
	const across: TInkPaint =
		marks.length === 1
			? { kind: "solid", color: marks[0] }
			: ({
					kind: "linear",
					span: "shape",
					stops: marks.map((color, i) => ({ offset: i / (marks.length - 1), color })),
					gradientAngle: options.angle,
					gradientLine: [-0.5, 0.5].map((by) => [
						0.5 + (Math.cos(turnTo) * by * long) / width,
						0.5 + (Math.sin(turnTo) * by * long) / height,
					]),
				} as TInkPaint);

	const shapes: TShape[] = [];
	const add = (name: string, loops: ILoop[], paint: TInkPaint, isLine: boolean, isInk = true) => {
		const points: TShape["points"] = [];
		const edges: TShape["edges"] = [];
		const surfaces: Record<string, TPaint | null> = {};
		// Numbered, so that a surface is called the same each time the same pattern is made.
		const [pointId, edgeId] = [numberedIds("p"), numberedIds("e")];

		for (const { spots, depth } of loops) {
			const part = smoothLineParts(spots, true);

			for (const point of part.points) {
				point.id = pointId();
			}

			part.edges.forEach((edge, i) => {
				edge.id = edgeId();
				edge.a = part.points[i].id;
				edge.b = part.points[(i + 1) % spots.length].id;
				const [a, b] = [spots[i], spots[(i + 1) % spots.length]];
				// Along the picture's side an outline is straight, and no line is drawn there.
				edge.handleA = isAtSide(a) ? null : edge.handleA;
				edge.handleB = isAtSide(b) ? null : edge.handleB;
				edge.isHidden = isAtSide(a) && isAtSide(b);
			});
			points.push(...part.points);
			edges.push(...part.edges);

			if (depth % 2 === 1) {
				surfaces[surfaceKeyOf(part.edges.map(({ id }) => id))] = null;
			}
		}

		shapes.push(
			newShape({
				name,
				groupId: group.id,
				points,
				edges,
				surfaces,
				origin: middle,
				fill: isLine ? null : paint,
				stroke: isLine
					? patternStrokeOf(options, ownLinePaint(options, paint))
					: options.hasLines && isInk
						? patternStrokeOf(
								options,
								ownLinePaint(options, {
									kind: "solid",
									color: mixColors(marks[0], "#000000", 0.35),
								}),
							)
						: NO_STROKE,
			} as Partial<TShape>),
		);
	};

	/** The ink as dots, larger the deeper in it they are. */
	const dotsOf = () => {
		const gap = Math.max(wave * 0.46 * own.dotGap, Math.sqrt((width * height) / 24_000));
		const [cos, sin] = [Math.cos(turnTo), Math.sin(turnTo)];
		const reach = Math.hypot(width, height) / 2 + gap;
		const [acrossMost, downMost] = [Math.ceil(reach / gap), Math.ceil(reach / (gap * ROW))];
		const tones = own.inkColoring === "layers" || own.inkColoring === "across" ? 6 : marks.length;
		const spots: TVec[][] = Array.from({ length: tones * DOT_SIZES }, () => []);

		for (let r = -downMost; r <= downMost; r++) {
			for (let c = -acrossMost; c <= acrossMost; c++) {
				const [u, v] = [(c + (r % 2 === 0 ? 0 : 0.5)) * gap, r * gap * ROW];
				const spot: TVec = [middle[0] + u * cos - v * sin, middle[1] + u * sin + v * cos];
				const past = gap * 0.5;

				if (
					spot[0] < box.minX - past ||
					spot[0] > box.maxX + past ||
					spot[1] < box.minY - past ||
					spot[1] > box.maxY + past
				) {
					continue;
				}

				const read = readAt(spot);
				const ink = inkNow(read);
				const depth = depthIn(field.at(read[0], read[1]), ink);
				const size = Math.ceil(clamp(depth * 1.5, 0, 1) * DOT_SIZES) - 1;

				if (size < 0) {
					continue;
				}

				const tone =
					own.inkColoring === "across"
						? Math.floor(clamp(shareAlong(spot), 0, 0.999) * tones)
						: own.inkColoring === "layers"
							? Math.floor(clamp(depth, 0, 0.999) * tones)
							: colorOfIsland([spot]);
				spots[tone * DOT_SIZES + size].push(spot);
			}
		}

		return spots.map((at, i) => {
			const [tone, size] = [Math.floor(i / DOT_SIZES), (i % DOT_SIZES) + 1];
			const color =
				tones === marks.length && own.inkColoring !== "across" && own.inkColoring !== "layers"
					? marks[tone]
					: rampOf(marks, tone / (tones - 1));

			return newShape({
				name: `Dots ${i + 1}`,
				groupId: group.id,
				points: at.map((spot) => makePoint(spot)),
				edges: [],
				origin: middle,
				fill: null,
				stroke: NO_STROKE,
				dots: {
					enabled: true,
					placement: "everyPoint",
					shape: "circle",
					size: Math.max((gap * 0.94 * size) / DOT_SIZES, 0.5),
					color,
				},
			} as unknown as Partial<TShape>);
		});
	};

	const layers = own.layerCount || style.layers || 1;
	const hollow = own.hollow || style.hollow || 0;
	const isLine = own.drawnAs === "lines";

	if (own.drawnAs === "dots") {
		shapes.push(...dotsOf());
	} else {
		for (let k = 0; k < layers; k++) {
			const loops = outlinesAt(1 - k / layers);
			const isGround = !isLine && own.inkColoring !== "layers" && k % 2 === 1;
			const name = layers === 1 ? "Ink" : `Layer ${k + 1}`;

			if (isGround) {
				add(name, loops, { kind: "solid", color: colors[0] }, false, false);
			} else if (own.inkColoring === "layers" || own.inkColoring === "across") {
				const color = rampOf(marks, layers === 1 ? 0 : k / (layers - 1));
				add(name, loops, own.inkColoring === "across" ? across : { kind: "solid", color }, isLine);
			} else {
				const colorAt: number[] = [];
				loops.forEach((loop, i) => {
					colorAt[i] = loop.depth % 2 === 1 ? colorAt[loop.parent] : colorOfIsland(loop.spots);
				});
				marks.forEach((color, m) => {
					add(
						`${name}, color ${m + 2}`,
						loops.filter((_, i) => colorAt[i] === m),
						{ kind: "solid", color },
						isLine,
					);
				});
			}
		}

		if (hollow > 0) {
			add("Middles", outlinesAt(hollow), { kind: "solid", color: colors[0] }, isLine, false);
		}
	}

	return { shapes: [backdropOf(options, group.id), ...shapes], groups: [group] };
};

export const turing = (options: TPatternOptions): IPatternMade =>
	madeFromCorner(options, grownPattern);

export const TURING_PLACE_NAMES: Record<TTuringPlace["kind"], string> = {
	ink: "More ink",
	bare: "Less ink",
	coarse: "Coarser",
	fine: "Finer",
	whorl: "Whorl",
};

/** A new place of a kind, in the middle of the picture. */
export const newTuringPlace = (id: string, kind: TTuringPlace["kind"]): TTuringPlace =>
	TuringPlaceSchema.parse({ id, kind });

const rounded = (value: number) => Math.round(value * 1000) / 1000;

/** A random look of Turing: a style as it is most of the time, often with one odd thing more. */
export const turingLook = <T extends Omit<TPatternOptions, "box">>(
	thrown: T,
	sets: { name: string; colors: string[] }[],
	random: () => number,
): T => {
	const [kind, dealt, isOwn, large, odd, much, turned, more, washed, swayed, drawn, how, pressed] =
		Array.from({ length: 13 }, random);
	const variant = TURING_STYLES[Math.floor(kind * TURING_STYLES.length)];
	const colors = isOwn < 0.9 ? sets[Math.floor(dealt * sets.length)].colors : thrown.colors;
	const oddities: Partial<TTuring>[] = [
		{ mirror: much < 0.5 ? "sides" : "four" },
		{ mirror: "four" },
		{ startsFrom: "star" },
		{ startsFrom: "middle", sway: rounded(0.2 + much) },
		{ startsFrom: "grid" },
		{ sizeDrift: rounded(much < 0.5 ? 0.6 + much : 0.1 - much) },
		{ inkDrift: rounded(much < 0.5 ? 0.35 + much * 0.5 : -0.1 - much * 0.5) },
		{ swell: rounded(0.6 + much * 0.4), swellLength: rounded(0.5 + much) },
		{ layerCount: 3 + Math.floor(much * 4) },
		{ layerCount: 2, inkColoring: "layers" },
		{ wander: rounded(1 + much) },
		{ age: rounded(much * 0.3) },
		{ hollow: rounded(0.15 + much * 0.3) },
		{ turns: much < 0.5 ? "square" : "hex" },
		{ course: "print" },
		{ bleed: rounded(much < 0.5 ? -0.45 + much * 0.3 : much * 0.55) },
	];

	return {
		...thrown,
		variant,
		size: Math.round(14 + large ** 1.6 * 34),
		angle: turned < 0.55 ? 0 : [90, 45, 30, -30, -45, 60][Math.floor(turned * 997) % 6],
		hasLines: false,
		lineWidth: 3,
		lineStyle: "solid",
		colors,
		turing: {
			...thrown.turing,
			ink: rounded(0.44 + more * 0.12),
			bleed: rounded((pressed - 0.5) * 0.3),
			swell: rounded(0.1 + washed * 0.35),
			sway: rounded(0.15 + swayed * 0.5),
			inkColoring:
				colors.length > 2 && how < 0.45 ? (how < 0.27 ? "islands" : "patches") : "across",
			drawnAs: drawn < 0.12 ? "dots" : drawn < 0.2 ? "lines" : "filled",
			...(odd < 0.5 ? oddities[Math.floor((odd / 0.5) * oddities.length)] : {}),
		},
	};
};
