import { mixColors } from "#/lib/color";
import { type IBounds, lerp, TAU, type TVec } from "#/lib/math";

import { newId } from "./ids";
import { makeGroup, newShape, rectShape } from "./makers";
import {
	ringsOfRosette,
	stripsOfBand,
	stripsOfField,
	type TBorder,
	type TField,
	type TRibbon,
	type TRosette,
} from "./patternGuillocheDesigns";
import {
	edgeLine,
	type ILay,
	type ITracedLine,
	type IWoven,
	partsOfLines,
	ringLines,
	type TRing,
	tracedLines,
} from "./patternGuillocheLines";
import { ownLinePaint, patternStrokeOf } from "./patternMarks";
import {
	atShareOf,
	backdropOf,
	type IPatternMade,
	markColorsOf,
	middleOf,
	NO_STROKE,
	rampOf,
	type TPatternOptions,
} from "./patternParts";
import { GuillocheRingSchema, type TShape, type TStroke } from "./schema";
import { surfaceKeyOf } from "./topology";

/**
 * Guilloche: hair-thin lines woven as those of an engraver's lathe are. Fine fields behind,
 * ribbons, rosettes and borders over them, each a stack of rings (`patternGuillocheLines.ts`) laid
 * on a disk or along a band. Lines of one ink in one part are one shape.
 */

/** What every part of a guilloche has, whatever it's laid on. */
type TPart = TRosette | TBorder | TRibbon | TField;

const shorterOf = (box: IBounds) => Math.min(box.maxX - box.minX, box.maxY - box.minY);

const layOfRosette = ({ x, y, size, stretch, turn }: TRosette, box: IBounds): ILay => {
	const [cx, cy] = atShareOf(box, [x, y]);
	const reach = (size * shorterOf(box)) / 2;
	const [wide, tall] = [reach * Math.sqrt(stretch), reach / Math.sqrt(stretch)];
	const angle = (turn * TAU) / 360;
	const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
	return {
		at: (u, v) => {
			const round = TAU * u;
			const [px, py] = [Math.sin(round) * v * wide, -Math.cos(round) * v * tall];
			return [cx + px * cos - py * sin, cy + px * sin + py * cos];
		},
		isClosed: true,
		lengthAt: (v) => TAU * v * reach,
		width: reach,
	};
};

/** All round the picture, from the middle of its top on clockwise; `v` runs from its inside out. */
const layOfBorder = (border: TBorder, box: IBounds): ILay => {
	const shorter = shorterOf(box);
	const width = border.width * shorter;
	const inset = border.inset * shorter;
	const [cx, cy] = middleOf(box);
	// The line it runs along is the middle of the band.
	const halfWide = Math.max((box.maxX - box.minX) / 2 - inset - width / 2, 1);
	const halfTall = Math.max((box.maxY - box.minY) / 2 - inset - width / 2, 1);
	const least = Math.min(width * 0.75, halfWide, halfTall);
	const radius = lerp(least, Math.min(halfWide, halfTall), border.cornerRoundness);
	const [flatWide, flatTall] = [halfWide - radius, halfTall - radius];
	const arc = (TAU / 4) * radius;
	const quarter = flatWide + arc + flatTall;
	/** Where it is `s` px along the first quarter, from the middle of the top to that of the right, and which way is out. */
	const quarterAt = (s: number): [number, number, number, number] => {
		if (s <= flatWide) {
			return [s, -halfTall, 0, -1];
		}
		if (s >= flatWide + arc) {
			return [halfWide, -flatTall + (s - flatWide - arc), 1, 0];
		}
		const round = (s - flatWide) / radius;
		const [nx, ny] = [Math.sin(round), -Math.cos(round)];
		return [flatWide + nx * radius, -flatTall + ny * radius, nx, ny];
	};
	return {
		at: (u, v) => {
			const along = (((u % 1) + 1) % 1) * 4;
			const part = Math.floor(along);
			const s = (along - part) * quarter;
			const isBack = part % 2 === 1;
			const [x, y, nx, ny] = quarterAt(isBack ? quarter - s : s);
			const right = part < 2 ? 1 : -1;
			const down = part === 0 || part === 3 ? 1 : -1;
			const off = (v - 0.5) * width;
			return [cx + right * (x + nx * off), cy + down * (y + ny * off)];
		},
		isClosed: true,
		lengthAt: () => quarter * 4,
		width,
	};
};

/**
 * The corners of the cubic B-spline that runs exactly through some places. Each place is a sixth of
 * the corner before it, four of its own and one of the next, the ends their own: solved in one go
 * down the row and one back up.
 */
const throughPlaces = (places: TVec[]): TVec[] => {
	const corners = places.map(([x, y]): TVec => [x, y]);
	const last = places.length - 1;
	const shares: number[] = [0];
	for (let i = 1; i < last; i++) {
		const own = 4 - shares[i - 1];
		shares.push(1 / own);
		const before = corners[i - 1];
		corners[i] = [(places[i][0] * 6 - before[0]) / own, (places[i][1] * 6 - before[1]) / own];
	}
	for (let i = last - 1; i > 0; i--) {
		const after = corners[i + 1];
		corners[i] = [corners[i][0] - shares[i] * after[0], corners[i][1] - shares[i] * after[1]];
	}
	return corners;
};

/** Along a smooth line through a ribbon's places. */
const layOfRibbon = ({ points, width: share }: TRibbon, box: IBounds): ILay => {
	const spots = throughPlaces(points.map(({ x, y }) => atShareOf(box, [x, y])));
	const width = share * shorterOf(box);
	const [first, last] = [spots[0], spots[spots.length - 1]];
	const all = [
		[2 * first[0] - spots[1][0], 2 * first[1] - spots[1][1]] as TVec,
		...spots,
		[2 * last[0] - spots[spots.length - 2][0], 2 * last[1] - spots[spots.length - 2][1]] as TVec,
	];
	const pieces = spots.length - 1;
	// A uniform cubic B-spline bends evenly all along, with no sudden turn for the band to fold at.
	const splineAt = (t: number) => {
		const along = t * pieces;
		const i = Math.min(Math.max(Math.floor(along), 0), pieces - 1);
		const s = along - i;
		const r = 1 - s;
		const weights = [
			(r * r * r) / 6,
			(3 * s * s * s - 6 * s * s + 4) / 6,
			(-3 * s * s * s + 3 * s * s + 3 * s + 1) / 6,
			(s * s * s) / 6,
		];
		const slopes = [
			(-r * r) / 2,
			(3 * s * s - 4 * s) / 2,
			(-3 * s * s + 2 * s + 1) / 2,
			(s * s) / 2,
		];
		let [x, y, dx, dy] = [0, 0, 0, 0];
		for (let k = 0; k < 4; k++) {
			const [px, py] = all[i + k];
			x += px * weights[k];
			y += py * weights[k];
			dx += px * slopes[k];
			dy += py * slopes[k];
		}
		return [x, y, dx, dy];
	};
	// Even steps along it, by its length up to each of many places.
	const STEPS = 48 * pieces;
	const lengths = [0];
	const speeds: number[] = [];
	for (let i = 0; i <= STEPS; i++) {
		const [, , dx, dy] = splineAt(i / STEPS);
		speeds.push(Math.hypot(dx, dy) * pieces || 1);
		if (i > 0) {
			const [, , hx, hy] = splineAt((i - 0.5) / STEPS);
			const half = Math.hypot(hx, hy) * pieces;
			lengths.push(lengths[i - 1] + (speeds[i - 1] + 4 * half + speeds[i]) / 6 / STEPS);
		}
	}
	const whole = lengths[STEPS] || 1;
	const shareAt = (u: number) => {
		const wanted = u * whole;
		if (wanted <= 0 || wanted >= whole) {
			return wanted <= 0 ? wanted / speeds[0] : 1 + (wanted - whole) / speeds[STEPS];
		}
		let [low, high] = [0, STEPS];
		while (high - low > 1) {
			const half = (low + high) >> 1;
			if (lengths[half] <= wanted) {
				low = half;
			} else {
				high = half;
			}
		}
		// A curve between the two, as fast at each as it goes there, so nothing drawn along it has a kink.
		const room = lengths[high] - lengths[low];
		const s = (wanted - lengths[low]) / room;
		const r = 1 - s;
		const into = r * r * s * (room / speeds[low]) - r * s * s * (room / speeds[high]);
		return (low + s * s * (3 - 2 * s)) / STEPS + into;
	};
	return {
		at: (u, v) => {
			const [x, y, dx, dy] = splineAt(shareAt(u));
			const length = Math.hypot(dx, dy) || 1;
			const off = (v - 0.5) * width;
			return [x + (dy / length) * off, y - (dx / length) * off];
		},
		isClosed: false,
		lengthAt: () => whole,
		width,
	};
};

/** How far across a picture is, and how far down, for lines that run at an angle. */
const acrossAt = (angle: number, box: IBounds) => {
	const [wide, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const turn = (angle * TAU) / 360;
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	return {
		long: Math.abs(cos) * wide + Math.abs(sin) * tall,
		deep: Math.abs(sin) * wide + Math.abs(cos) * tall,
		cos,
		sin,
	};
};

/** Straight across the whole picture at an angle, `long` px, and past its edges. */
const layOfField = ({ angle }: TField, box: IBounds, long: number, past: number): ILay => {
	const [cx, cy] = middleOf(box);
	const { deep: inside, cos, sin } = acrossAt(angle, box);
	const deep = inside + past * 2;
	return {
		at: (u, v) => {
			const [px, py] = [(u - 0.5) * long, (v - 0.5) * deep];
			return [cx + px * cos - py * sin, cy + px * sin + py * cos];
		},
		isClosed: false,
		lengthAt: () => long,
		width: deep,
	};
};

/** The most points a guilloche is drawn with: past that its lines are laid further apart. */
export const MOST_POINTS = 90_000;

let plainShape: TShape | null = null;
/** A shape as they all start, made when it's first asked for: nothing with an id may be made as code loads. */
const plainShapeOf = () => {
	plainShape ??= newShape({ fill: null });
	return plainShape;
};

interface IMaking {
	options: TPatternOptions;
	groupId: string;
}

/** A part and where it's laid. */
interface ILaidPart {
	name: string;
	part: TPart;
	rings: TRing[];
	lay: ILay;
	/** Where its colors run out from, and how far. */
	from: TVec;
	reach: number;
}

const inksOf = (inks: { tone: number }[], marks: string[]) =>
	inks.length > 0 ? inks.map(({ tone }) => rampOf(marks, tone)) : marks;

/** Colors evenly along a gradient; one alone is there from end to end. */
const stopsOf = (colors: string[]) =>
	colors.length === 1
		? [
				{ offset: 0, color: colors[0] },
				{ offset: 1, color: colors[0] },
			]
		: colors.map((color, i) => ({ offset: i / (colors.length - 1), color }));

/** The inks of each of a part's rings, its own or the part's. */
const inksOfRing = ({ inks }: TRing, part: TPart, marks: string[]) =>
	inksOf(inks.length > 0 ? inks : part.inks, marks);

/** The lines of a part's rings, each as its formula, drawn `coarser` times as far apart as asked for. */
const wovenPart = (
	{ part, rings, lay }: ILaidPart,
	{ box, colors, size, lineWidth, flowShift, guilloche }: TPatternOptions,
	coarser: number,
): IWoven[][] =>
	rings.map((ring) =>
		ringLines(ring, lay, {
			spacing: (size * coarser) / part.density,
			lineWidth: lineWidth * part.lineScale,
			flow: flowShift,
			inkCount:
				part.coloring === "strands" ? inksOfRing(ring, part, markColorsOf(colors)).length : 1,
			loop: part.loop,
			swell: guilloche.swell,
			box,
		}),
	);

/** The rings of a part, drawn: what covers what's under it, then its lines, a shape to an ink. */
const partShapes = (
	{ name, part, rings, lay, from, reach }: ILaidPart,
	woven: IWoven[][],
	{ options, groupId }: IMaking,
): TShape[] => {
	const { box, colors, size, flowShift } = options;
	const marks = markColorsOf(colors);
	const [ground] = colors;
	const lineWidth = options.lineWidth * part.lineScale;
	const shapes: TShape[] = [];
	const isField = "angle" in part;
	if (part.isBacked && !isField && rings.length > 0) {
		const outermost = rings.reduce((one, other) => (other.outer.at > one.outer.at ? other : one));
		const innermost = rings.reduce((one, other) => (other.inner.at < one.inner.at ? other : one));
		const grown = size / lay.width;
		const outer = edgeLine(outermost, "outer", lay, flowShift, grown);
		const isDisk = "petalCount" in part;
		const loops = isDisk ? [outer] : [outer, edgeLine(innermost, "inner", lay, flowShift, -grown)];
		shapes.push(backingShape(`${name} ground`, loops, ground, groupId, box));
	}
	/** Lines that share an ink and a width, in the order they first come. */
	const byInk = new Map<string, { lines: ITracedLine[]; inks: string[]; width: number }>();
	rings.forEach((ring, r) => {
		const inks = inksOfRing(ring, part, marks);
		woven[r].forEach((weaving, w) => {
			const { weave } = weaving;
			const own = weave.inks.length > 0 ? inksOf(weave.inks, marks) : inks;
			const width = lineWidth * weave.lineScale;
			for (const line of tracedLines(weaving)) {
				const taken =
					part.coloring === "strands"
						? [own[(line.turn + w) % own.length]]
						: part.coloring === "rings"
							? [own[(r + w) % own.length]]
							: own;
				const key = `${taken.join()} ${width}`;
				const alike = byInk.get(key);
				if (alike) {
					alike.lines.push(line);
				} else {
					byInk.set(key, { lines: [line], inks: taken, width });
				}
			}
		});
	});
	let count = 0;
	for (const { lines, inks, width } of byInk.values()) {
		// Dashes are measured from where a line starts, so a dashed one stays whole.
		const seenIn = options.lineStyle === "solid" ? box : undefined;
		const { points, edges, bounds } = partsOfLines(lines, seenIn, width);
		if (edges.length === 0) {
			continue;
		}
		const printed = inks.map((ink) => mixColors(ground, ink, part.strength));
		count++;
		shapes.push({
			...plainShapeOf(),
			id: newId(),
			name: byInk.size > 1 ? `${name} ink ${count}` : name,
			groupId,
			points,
			edges,
			origin: middleOf(box),
			stroke: patternStrokeOf(
				{ ...options, lineWidth: width },
				ownLinePaint(options, paintOf(part.coloring, printed, bounds, box, from, reach)),
			),
		});
	}
	return shapes;
};

/** The ground over what's outside each border that clears it. */
const outsideShapes = (
	borders: TBorder[],
	{ box, colors, size }: TPatternOptions,
	groupId: string,
): TShape[] =>
	borders
		.filter(({ clearsOutside }) => clearsOutside)
		.map((border) => {
			const lay = layOfBorder(border, box);
			// Half as far out as the border's own ground, so the two overlap and no hairline shows between them.
			const sides: ITracedLine[] = [
				edgeLine(GuillocheRingSchema.parse({ id: "o" }), "outer", lay, 0, size / 2 / lay.width),
				boxLine(box),
			];
			return backingShape("Outside ground", sides.reverse(), colors[0], groupId, box);
		});

/** A box a little larger than the picture's, as a line round it. */
const boxLine = ({ minX, minY, maxX, maxY }: IBounds): ITracedLine => ({
	spots: Float64Array.from([
		...[minX - 2, minY - 2, 0, 0],
		...[maxX + 2, minY - 2, 0, 0],
		...[maxX + 2, maxY + 2, 0, 0],
		...[minX - 2, maxY + 2, 0, 0],
	]),
	shares: null,
	isClosed: true,
	turn: 0,
});

const backingShape = (
	name: string,
	loops: ITracedLine[],
	color: string,
	groupId: string,
	box: IBounds,
): TShape => {
	// A ribbon's two sides are one outline: down one and back up the other.
	const [outer, inner] = loops;
	const { points, edges } = partsOfLines(loops);
	if (inner && !outer.isClosed) {
		const count = outer.spots.length / 4;
		const ends: [number, number][] = [
			[0, count],
			[count - 1, points.length - 1],
		];
		ends.forEach(([a, b], i) => {
			edges.push({
				...{ id: `end${i}`, a: points[a].id, b: points[b].id, handleA: null, handleB: null },
				...{ color: null, width: null, isHidden: false },
			});
		});
	}
	const hole = inner?.isClosed ? edges.slice(outer.spots.length / 4).map(({ id }) => id) : null;
	return {
		...plainShapeOf(),
		id: newId(),
		name,
		groupId,
		points,
		edges,
		origin: middleOf(box),
		fill: { kind: "solid", color },
		surfaces: hole ? { [surfaceKeyOf(hole)]: null } : {},
		stroke: { ...plainShapeOf().stroke, enabled: false },
	};
};

/** The paint of lines that take several inks: out from a place, or from the picture's left to its right. */
const paintOf = (
	coloring: TPart["coloring"],
	inks: string[],
	bounds: IBounds,
	box: IBounds,
	from: TVec,
	reach: number,
): TStroke["paint"] => {
	if (inks.length === 1) {
		return { kind: "solid", color: inks[0] };
	}
	const [width, height] = [bounds.maxX - bounds.minX || 1, bounds.maxY - bounds.minY || 1];
	const share = ([x, y]: TVec): TVec => [(x - bounds.minX) / width, (y - bounds.minY) / height];
	if (coloring === "outward") {
		return {
			kind: "radial",
			stops: stopsOf(inks),
			gradientCenter: share(from),
			gradientRadius: Math.min(Math.max(reach / Math.max(width, height), 0.01), 4),
			span: "shape",
		};
	}
	const tilt = (box.maxY - box.minY) * 0.12;
	return {
		kind: "linear",
		stops: stopsOf(inks),
		gradientAngle: 0,
		gradientLine: [
			share([box.minX, middleOf(box)[1] - tilt]),
			share([box.maxX, middleOf(box)[1] + tilt]),
		],
		span: "shape",
	};
};

/** How many waves of a part's own length go once along it, none shorter than `finest`: a closed one's four quarters alike. */
const wavesAlong = (lay: ILay, waveLength: number, finest: number) => {
	const wanted = lay.lengthAt(0.5) / Math.max(waveLength, finest);
	return lay.isClosed ? Math.max(Math.round(wanted / 4), 1) * 4 : Math.max(Math.round(wanted), 1);
};

export const guillocheIn = (asked: TPatternOptions): IPatternMade => {
	// Once round is where it started, line for line.
	const options = { ...asked, flowShift: asked.flowShift - Math.floor(asked.flowShift) };
	const { box, guilloche, seed, size } = options;
	const group = makeGroup("Guilloche");
	const inside = makeGroup("Lines", { parentId: group.id, isClipped: true });
	const shorter = shorterOf(box);
	const middle = middleOf(box);
	const corner = Math.hypot(box.maxX - box.minX, box.maxY - box.minY) / 2;
	const nameOf = (name: string, i: number, all: unknown[]) =>
		all.length > 1 ? `${name} ${i + 1}` : name;
	/** What isn't a rosette has its colors run out from the picture's middle. */
	const outFromMiddle = { from: middle, reach: corner };
	const parts: ILaidPart[] = [
		...guilloche.fields.map((part, i, all) => {
			// A whole number of waves, each as long as asked for: past the picture's edges where they don't fit.
			const waveLength = Math.max(part.waveLength * shorter, size * 2);
			const waves = Math.ceil(acrossAt(part.angle, box).long / waveLength);
			const lay = layOfField(part, box, waves * waveLength, size * 8);
			const rings = stripsOfField(part, waves, lay.width / size);
			return { name: nameOf("Field", i, all), part, rings, lay, ...outFromMiddle };
		}),
		...guilloche.ribbons.map((part, i, all) => {
			const lay = layOfRibbon(part, box);
			const rings = stripsOfBand(part, wavesAlong(lay, part.waveLength * lay.width, size * 2));
			return { name: nameOf("Ribbon", i, all), part, rings, lay, ...outFromMiddle };
		}),
		...guilloche.borders.map((part, i, all) => {
			const lay = layOfBorder(part, box);
			const rings = stripsOfBand(part, wavesAlong(lay, part.waveLength * lay.width, size * 2));
			return { name: nameOf("Border", i, all), part, rings, lay, ...outFromMiddle };
		}),
		...guilloche.rosettes.map((part, i, all) => {
			const lay = layOfRosette(part, box);
			const from = atShareOf(box, [part.x, part.y]);
			const rings = ringsOfRosette(part, seed);
			return { name: nameOf("Rosette", i, all), part, rings, lay, from, reach: lay.width };
		}),
	];
	let woven = parts.map((part) => wovenPart(part, options, 1));
	const points = woven.flat(2).reduce((sum, { lines, count }) => sum + lines.length * count, 0);
	if (points > MOST_POINTS) {
		woven = parts.map((part) => wovenPart(part, options, points / MOST_POINTS));
	}
	const making: IMaking = { options, groupId: inside.id };
	const cleared = outsideShapes(guilloche.borders, options, inside.id);
	const shapes = parts.flatMap((part, i) => [
		// What a border clears round it comes just before the first of them, over the fields and ribbons.
		...(i === guilloche.fields.length + guilloche.ribbons.length ? cleared : []),
		...partShapes(part, woven[i], making),
	]);
	const edge = rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: "Edge",
		groupId: inside.id,
		fill: null,
		stroke: { ...NO_STROKE },
	} as Partial<TShape>);
	return { shapes: [backdropOf(options, group.id), edge, ...shapes], groups: [group, inside] };
};
