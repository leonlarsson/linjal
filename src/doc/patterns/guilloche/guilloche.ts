import { surfaceKeyOf } from "#/doc/geometry/topology";
import { newId } from "#/doc/ids";
import { makeGroup, newShape, rectShape } from "#/doc/makers";
import { GuillocheRingSchema } from "#/doc/patterns/guilloche/guillocheSchema";
import { type TPattern } from "#/doc/patterns/patternSchema";
import { type TStroke } from "#/doc/schema/look";
import { type TShape } from "#/doc/schema/shape";
import { lightnessOf, mixColors, parseColor, toHex } from "#/lib/color";
import {
	applyMatrix,
	type IBounds,
	lerp,
	mod,
	multiply,
	rotation,
	scaling,
	TAU,
	type TMatrix,
	type TVec,
	translation,
} from "#/lib/math";

import { ownLinePaint, patternStrokeOf } from "../shared/marks";
import {
	backdropOf,
	type IPatternMade,
	markColorsOf,
	middleOf,
	NO_STROKE,
	rampOf,
	type TPatternOptions,
} from "../shared/parts";

import {
	ringsOfRosette,
	stripsOfBand,
	stripsOfField,
	type TBorder,
	type TField,
	type TRibbon,
	type TRosette,
} from "./guillocheDesigns";
import {
	edgeLine,
	type ILay,
	type ITracedLine,
	type IWoven,
	laidLines,
	PER_POINT,
	partsOfLines,
	pointCountOf,
	ringLines,
	type TRing,
} from "./guillocheLines";
import { acrossOf, alongOf, fitOf, isTall } from "./guillochePlaces";

/**
 * Guilloche: hair-thin lines woven as those of an engraver's lathe are. Fine fields behind,
 * ribbons, rosettes and borders over them, each a stack of rings (`patternGuillocheLines.ts`) laid
 * on a disk or along a band. Lines of one ink in one part are one shape.
 */

/** What every part of a guilloche has, whatever it's laid on. */
type TPart = TRosette | TBorder | TRibbon | TField;
type TShine = TPattern["guilloche"]["shines"][number];

/** The picture as parts are laid in it: lying on its longer side, from 0, 0. */
interface IFrame {
	long: number;
	short: number;
	variant: string;
	/** How large parts are drawn in a picture of its shape, beside what they're set to. */
	fit: number;
	/** From there to the page: a tall picture is stood on end. */
	matrix: TMatrix;
	size: { width: number; height: number };
	key: string;
}

const frameOf = (box: IBounds, variant: string): IFrame => {
	const size = { width: box.maxX - box.minX, height: box.maxY - box.minY };
	const matrix: TMatrix = isTall(size)
		? [0, 1, 1, 0, box.minX, box.minY]
		: [1, 0, 0, 1, box.minX, box.minY];

	return {
		long: Math.max(size.width, size.height),
		short: Math.min(size.width, size.height),
		variant,
		fit: fitOf(variant, size),
		matrix,
		size,
		key: [variant, box.minX, box.minY, box.maxX, box.maxY].join(),
	};
};

/** Where a part's place is in the frame. */
const placeOf = ({ x, y }: { x: number; y: number }, { variant, size, short }: IFrame): TVec => [
	alongOf(variant, x, size) * short,
	acrossOf(variant, y, size) * short,
];

/** A band's lay put on the page. */
const onPage = (lay: ILay, { matrix: [a, b, c, d, e, f] }: IFrame): ILay => ({
	...lay,
	at: (u, v, spot) => {
		lay.at(u, v, spot);
		const x = spot[0];
		const y = spot[1];
		spot[0] = a * x + c * y + e;
		spot[1] = b * x + d * y + f;
	},
});

const layOfRosette = (rosette: TRosette, frame: IFrame): ILay => {
	const { size, stretch, turn } = rosette;
	const reach = (size * frame.fit * frame.short) / 2;
	const wide = Math.sqrt(stretch);

	return {
		at: (u, v, spot) => {
			const round = TAU * u;
			spot[0] = Math.sin(round) * v * reach;
			spot[1] = -Math.cos(round) * v * reach;
		},
		isClosed: true,
		lengthAt: (v) => TAU * v * reach,
		width: reach,
		matrix: [
			frame.matrix,
			translation(...placeOf(rosette, frame)),
			rotation((turn * TAU) / 360),
			scaling(wide, 1 / wide),
		].reduce(multiply),
		key: `${reach}`,
	};
};

/** All round the picture, from the middle of its top on clockwise; `v` runs from its inside out. */
const layOfBorder = (border: TBorder, frame: IFrame): ILay => {
	const { long, short } = frame;
	const width = border.width * short;
	const inset = border.inset * short;
	const [cx, cy] = [long / 2, short / 2];
	// The line it runs along is the middle of the band.
	const halfWide = Math.max(cx - inset - width / 2, 1);
	const halfTall = Math.max(cy - inset - width / 2, 1);
	const least = Math.min(width * 0.75, halfWide, halfTall);
	const radius = lerp(least, Math.min(halfWide, halfTall), border.cornerRoundness);
	const [flatWide, flatTall] = [halfWide - radius, halfTall - radius];
	const arc = (TAU / 4) * radius;
	const quarter = flatWide + arc + flatTall;
	const lay: ILay = {
		at: (u, v, spot) => {
			const along = (((u % 1) + 1) % 1) * 4;
			const part = Math.floor(along);
			const isBack = part % 2 === 1;
			// How far along the first quarter, from the middle of the top to that of the right.
			const s = (isBack ? 1 - along + part : along - part) * quarter;
			const right = part < 2 ? 1 : -1;
			const down = part === 0 || part === 3 ? 1 : -1;
			const off = (v - 0.5) * width;

			if (s <= flatWide) {
				spot[0] = cx + right * s;
				spot[1] = cy - down * (halfTall + off);

				return;
			}

			if (s >= flatWide + arc) {
				spot[0] = cx + right * (halfWide + off);
				spot[1] = cy + down * (s - flatWide - arc - flatTall);

				return;
			}

			const round = (s - flatWide) / radius;
			spot[0] = cx + right * (flatWide + Math.sin(round) * (radius + off));
			spot[1] = cy - down * (flatTall + Math.cos(round) * (radius + off));
		},
		isClosed: true,
		lengthAt: () => quarter * 4,
		width,
		key: `${frame.key} ${width} ${inset} ${radius}`,
	};

	return onPage(lay, frame);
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

/** Slower than this, in px, a line stands still: what's left of its speed is rounding. */
const STILL = 1e-6;

/** Along a smooth line through a ribbon's places. */
const layOfRibbon = ({ points, width: share }: TRibbon, frame: IFrame): ILay => {
	const spots = throughPlaces(points.map((point) => placeOf(point, frame)));
	const width = share * frame.fit * frame.short;
	const [first, last] = [spots[0], spots[spots.length - 1]];
	const all = [
		[2 * first[0] - spots[1][0], 2 * first[1] - spots[1][1]] as TVec,
		...spots,
		[2 * last[0] - spots[spots.length - 2][0], 2 * last[1] - spots[spots.length - 2][1]] as TVec,
	];
	const pieces = spots.length - 1;
	/** x, y and which way it runs there, of a uniform cubic B-spline: it bends evenly all along, with no sudden turn for the band to fold at. */
	const found = new Float64Array(4);
	const splineAt = (t: number) => {
		const along = t * pieces;
		const i = Math.min(Math.max(Math.floor(along), 0), pieces - 1);
		const s = along - i;
		const r = 1 - s;
		const p0 = all[i];
		const p1 = all[i + 1];
		const p2 = all[i + 2];
		const p3 = all[i + 3];
		const w0 = (r * r * r) / 6;
		const w1 = (3 * s * s * s - 6 * s * s + 4) / 6;
		const w2 = (-3 * s * s * s + 3 * s * s + 3 * s + 1) / 6;
		const w3 = (s * s * s) / 6;
		const d0 = (-r * r) / 2;
		const d1 = (3 * s * s - 4 * s) / 2;
		const d2 = (-3 * s * s + 2 * s + 1) / 2;
		const d3 = (s * s) / 2;
		found[0] = p0[0] * w0 + p1[0] * w1 + p2[0] * w2 + p3[0] * w3;
		found[1] = p0[1] * w0 + p1[1] * w1 + p2[1] * w2 + p3[1] * w3;
		found[2] = p0[0] * d0 + p1[0] * d1 + p2[0] * d2 + p3[0] * d3;
		found[3] = p0[1] * d0 + p1[1] * d1 + p2[1] * d2 + p3[1] * d3;
	};
	const speedAt = (t: number) => {
		splineAt(t);
		const speed = Math.hypot(found[2], found[3]) * pieces;

		return speed < STILL ? 0 : speed;
	};
	// Even steps along it, by its length up to each of many places.
	const STEPS = 48 * pieces;
	const lengths = [0];
	const speeds: number[] = [];

	for (let i = 0; i <= STEPS; i++) {
		speeds.push(speedAt(i / STEPS) || 1);

		if (i > 0) {
			const half = speedAt((i - 0.5) / STEPS);
			lengths.push(lengths[i - 1] + (speeds[i - 1] + 4 * half + speeds[i]) / 6 / STEPS);
		}
	}

	const whole = lengths[STEPS] || 1;
	const shareAt = (u: number) => {
		const wanted = u * whole;

		if (wanted <= 0 || wanted >= whole) {
			return wanted <= 0 ? wanted / speeds[0] : 1 + (wanted - whole) / speeds[STEPS];
		}

		let low = 0;
		let high = STEPS;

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
	const lay: ILay = {
		at: (u, v, spot) => {
			splineAt(shareAt(u));
			const dx = found[2];
			const dy = found[3];
			const speed = Math.sqrt(dx * dx + dy * dy);
			const off = speed < STILL ? 0 : ((v - 0.5) * width) / speed;
			spot[0] = found[0] + dy * off;
			spot[1] = found[1] - dx * off;
		},
		isClosed: false,
		lengthAt: () => whole,
		width,
		key: `${frame.key} ${width} ${points.map(({ x, y }) => `${x} ${y}`).join()}`,
	};

	return onPage(lay, frame);
};

/** How far along a picture is, and how far across, for lines that run at an angle. */
const acrossAt = (angle: number, { long, short }: IFrame) => {
	const turn = (angle * TAU) / 360;
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];

	return {
		long: Math.abs(cos) * long + Math.abs(sin) * short,
		deep: Math.abs(sin) * long + Math.abs(cos) * short,
		cos,
		sin,
	};
};

/** Straight across the whole picture at an angle, `long` px, and past its edges. */
const layOfField = ({ angle }: TField, frame: IFrame, long: number, past: number): ILay => {
	const [cx, cy] = [frame.long / 2, frame.short / 2];
	const { deep: inside, cos, sin } = acrossAt(angle, frame);
	const deep = inside + past * 2;
	const lay: ILay = {
		at: (u, v, spot) => {
			const px = (u - 0.5) * long;
			const py = (v - 0.5) * deep;
			spot[0] = cx + px * cos - py * sin;
			spot[1] = cy + px * sin + py * cos;
		},
		isClosed: false,
		lengthAt: () => long,
		width: deep,
		key: `${frame.key} ${angle} ${long} ${deep}`,
	};

	return onPage(lay, frame);
};

/** The most points a guilloche is drawn with: past that its lines are laid further apart. */
export const MOST_POINTS = 60_000;

let plainShape: TShape | null = null;
/** A shape as they all start, made when it's first asked for: nothing with an id may be made as code loads. */
const plainShapeOf = () => {
	plainShape ??= newShape({ fill: null });

	return plainShape;
};

interface IMaking {
	options: TPatternOptions;
	groupId: string;
	inks: IInks;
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

/** The pattern's colors as its parts take them, however far they've turned. */
interface IInks {
	ground: string;
	/** What a part's inks are, in turn or along a gradient, printed as strongly as it is. */
	printedOf: (inks: { tone: number }[], strength: number) => { offset: number; color: string }[];
	/** The one ink that comes `i`th in turn. */
	turnOf: (inks: { tone: number }[], strength: number, i: number) => string;
}

/** On a dark ground a color has to be this much stronger to look as faint as it does on paper. */
const FAINT_ON_DARK = 0.62;

const inksOf = (colors: string[], colorOffset: number): IInks => {
	const [ground] = colors;
	const marks = markColorsOf(colors);
	const isDark = lightnessOf(ground) < 0.5;
	const gone = mod(colorOffset, 1);
	const ownOf = (inks: { tone: number }[]) =>
		inks.length > 0 ? inks.map(({ tone }) => rampOf(marks, tone)) : marks;
	/** The colors as a loop, a whole number apart: what comes round `at` so far along it. */
	const roundOf = (own: string[], at: number) => {
		const place = mod(at, own.length);
		const i = Math.floor(place);

		return mixColors(own[i], own[(i + 1) % own.length], place - i);
	};
	const printed = (color: string, strength: number) =>
		mixColors(ground, color, isDark ? strength ** FAINT_ON_DARK : strength);
	/** One ink alone goes round among all of them, from its own place there. */
	const loopOf = (inks: { tone: number }[]): [string[], number] => {
		const own = ownOf(inks);

		return own.length === 1 && gone > 0 && inks.length === 1
			? [marks, inks[0].tone * (marks.length - 1) + gone * marks.length]
			: [own, gone * own.length];
	};

	return {
		ground,
		printedOf: (inks, strength) => {
			const [own, start] = loopOf(inks);
			const count = ownOf(inks).length;

			if (count === 1) {
				return [{ offset: 0, color: printed(roundOf(own, start), strength) }];
			}

			// A window as wide as they are at rest slides along the loop: a stop wherever a color is whole.
			const wide = count - 1;
			const first = Math.ceil(start + 1e-6);
			const whole = Array.from({ length: count }, (_, i) => first + i).filter(
				(at) => at < start + wide - 1e-6,
			);

			return [start, ...whole, start + wide].map((at) => ({
				offset: (at - start) / wide,
				color: printed(roundOf(own, at), strength),
			}));
		},
		turnOf: (inks, strength, i) => {
			const [own, start] = loopOf(inks);

			return printed(roundOf(own, start + i), strength);
		},
	};
};

/** The inks of one of a part's rings, its own or the part's. */
const inksOfRing = ({ inks }: TRing, part: TPart) => (inks.length > 0 ? inks : part.inks);

/** A dial is cut in metal: printed on paper its lines need this much more ink to be seen as well. */
const HEAVIER_ON_PAPER = 1.35;

/** How wide a part's lines are, in px. */
const lineWidthOf = (part: TPart, { lineWidth, colors }: TPatternOptions) =>
	lineWidth *
	part.lineScale *
	(part.design === "wheel" && lightnessOf(colors[0]) >= 0.5 ? HEAVIER_ON_PAPER : 1);

/** The lines of a part's rings, drawn `coarser` times as far apart as asked for. */
const wovenPart = (
	{ part, rings, lay }: ILaidPart,
	options: TPatternOptions,
	coarser: number,
): IWoven[][] => {
	const { colors, size, flowShift, guilloche } = options;

	return rings.map((ring) =>
		ringLines(ring, lay, {
			spacing: (size * coarser) / part.density,
			lineWidth: lineWidthOf(part, options),
			flow: flowShift,
			inkCount:
				part.coloring === "strands"
					? inksOfRing(ring, part).length || markColorsOf(colors).length
					: 1,
			loop: part.loop,
			swell: guilloche.swell,
			relief: guilloche.relief,
		}),
	);
};

/** The rings of a part, drawn: what covers what's under it, then its lines, a shape to an ink. */
const partShapes = (
	{ name, part, rings, lay, from, reach }: ILaidPart,
	woven: IWoven[][],
	{ options, groupId, inks }: IMaking,
): TShape[] => {
	const { box, size, guilloche } = options;
	const lineWidth = lineWidthOf(part, options);
	const shapes: TShape[] = [];
	const isField = "angle" in part;

	if (part.isBacked && !isField && rings.length > 0) {
		const outermost = rings.reduce((one, other) => (other.outer.at > one.outer.at ? other : one));
		const innermost = rings.reduce((one, other) => (other.inner.at < one.inner.at ? other : one));
		const grown = size / lay.width;
		/** An edge as it lies, gone as far along as the ring's lines. */
		const edgeOf = (ring: TRing, side: "inner" | "outer", by: number) => {
			const gone = woven[rings.indexOf(ring)][0]?.gone ?? 0;

			return edgeLine(ring, side, lay, { gone, relief: guilloche.relief }, by);
		};
		const outer = edgeOf(outermost, "outer", grown);
		const isDisk = "petalCount" in part;
		const loops = isDisk ? [outer] : [outer, edgeOf(innermost, "inner", -grown)];
		shapes.push(backingShape(`${name} ground`, loops, inks.ground, groupId, box));
	}

	/** Lines that share an ink and a width, in the order they first come. */
	const byInk = new Map<
		string,
		{ lines: ITracedLine[]; stops: { offset: number; color: string }[]; width: number }
	>();
	rings.forEach((ring, r) => {
		woven[r].forEach((weaving, w) => {
			const { weave } = weaving;
			const own = weave.inks.length > 0 ? weave.inks : inksOfRing(ring, part);
			const width = lineWidth * weave.lineScale;
			const single = (i: number) => [{ offset: 0, color: inks.turnOf(own, part.strength, i) }];

			for (const line of laidLines(weaving, lay)) {
				const stops =
					part.coloring === "strands"
						? single(line.turn + w)
						: part.coloring === "rings"
							? single(r + w)
							: inks.printedOf(own, part.strength);
				const key = `${stops.map(({ offset, color }) => `${offset} ${color}`).join()} ${width}`;
				const alike = byInk.get(key);

				if (alike) {
					alike.lines.push(line);
				} else {
					byInk.set(key, { lines: [line], stops, width });
				}
			}
		});
	});
	let count = 0;

	for (const { lines, stops, width } of byInk.values()) {
		// Dashes are measured from where a line starts, so a dashed one stays whole.
		const seenIn = options.lineStyle === "solid" ? box : undefined;
		const { points, edges, bounds } = partsOfLines(lines, seenIn, width);

		if (edges.length === 0) {
			continue;
		}

		count++;
		shapes.push({
			...plainShapeOf(),
			id: newId(),
			name: byInk.size > 1 ? `${name} ink ${count}` : name,
			groupId,
			points,
			edges,
			origin: middleOf(box),
			stroke: {
				...patternStrokeOf(
					{ ...options, lineWidth: width },
					ownLinePaint(options, paintOf(part.coloring, stops, bounds, box, from, reach)),
				),
				...(lines.some(({ shares }) => shares) && { hasCurvedOutline: true }),
			},
		});
	}

	return shapes;
};

/** The ground over what's outside each border that clears it. */
const outsideShapes = (
	borders: TBorder[],
	{ box, colors, size }: TPatternOptions,
	frame: IFrame,
	groupId: string,
): TShape[] =>
	borders
		.filter(({ clearsOutside }) => clearsOutside)
		.map((border) => {
			const lay = layOfBorder(border, frame);
			const ring = GuillocheRingSchema.parse({ id: "o" });
			// Half as far out as the border's own ground, so the two overlap and no hairline shows between them.
			const grown = size / 2 / lay.width;
			const side = edgeLine(ring, "outer", lay, { gone: 0, relief: 1 }, grown);

			return backingShape("Outside ground", [boxLine(box), side], colors[0], groupId, box);
		});

/** A box a little larger than the picture's, as a line round it. */
const boxLine = ({ minX, minY, maxX, maxY }: IBounds): ITracedLine => ({
	spots: Float64Array.from(
		[
			[minX - 2, minY - 2],
			[maxX + 2, minY - 2],
			[maxX + 2, maxY + 2],
			[minX - 2, maxY + 2],
		].flatMap(([x, y]) => [x, y, 0, 0, 0, 0]),
	),
	shares: null,
	isClosed: true,
	isStraight: true,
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
		const count = outer.spots.length / PER_POINT;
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

	const hole = inner?.isClosed
		? edges.slice(outer.spots.length / PER_POINT).map(({ id }) => id)
		: null;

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

/** The paint of lines that take several inks: out from a place, or along the picture's longer side. */
const paintOf = (
	coloring: TPart["coloring"],
	stops: { offset: number; color: string }[],
	bounds: IBounds,
	box: IBounds,
	from: TVec,
	reach: number,
): TStroke["paint"] => {
	if (stops.length === 1) {
		return { kind: "solid", color: stops[0].color };
	}

	const [width, height] = [bounds.maxX - bounds.minX || 1, bounds.maxY - bounds.minY || 1];
	const share = ([x, y]: TVec): TVec => [(x - bounds.minX) / width, (y - bounds.minY) / height];

	if (coloring === "outward") {
		return {
			kind: "radial",
			stops,
			gradientCenter: share(from),
			gradientRadius: Math.min(Math.max(reach / Math.max(width, height), 0.01), 4),
			span: "shape",
		};
	}

	const [cx, cy] = middleOf(box);
	const [wide, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const ends: [TVec, TVec] =
		tall > wide
			? [
					[cx - wide * 0.12, box.minY],
					[cx + wide * 0.12, box.maxY],
				]
			: [
					[box.minX, cy - tall * 0.12],
					[box.maxX, cy + tall * 0.12],
				];

	return {
		kind: "linear",
		stops,
		gradientAngle: 0,
		gradientLine: [share(ends[0]), share(ends[1])],
		span: "shape",
	};
};

/** In how many steps a light goes from nothing to its strongest. */
const SHINE_STEPS = 5;

/** How much of its strength a light has on paper, where it's the ink that pales under it. */
const SHINE_ON_PAPER = 0.8;

/** Shares of a box rounded, so a last digit, which browsers differ in, is never part of them. */
const millionths = (value: number) => Math.round(value * 1e6) / 1e6;

/**
 * A light across the picture. On a dark ground it's white that brightens what's bright and leaves
 * the dark nearly as it is, so the lines gleam as cut metal does; on paper it's the paper's own
 * color, which the ink pales into. As it leaves at one edge the next comes in at the other.
 */
const shineShape = (
	{ strength, width, angle, place }: TShine,
	{ box, flowShift, colors }: TPatternOptions,
	groupId: string,
): TShape => {
	const isOnPaper = lightnessOf(colors[0]) >= 0.5;
	const light = isOnPaper ? parseColor(colors[0]) : { r: 255, g: 255, b: 255 };
	const most = strength * (isOnPaper ? SHINE_ON_PAPER : 1);
	const turn = (angle * TAU) / 360;
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	const [wide, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const reach = Math.abs(cos) * wide + Math.abs(sin) * tall;
	const round = Math.max(1, width);
	const middle = mod(place + flowShift * round, round);
	const lightAt = (share: number) => {
		const away = Math.abs(mod(share - middle + round / 2, round) - round / 2) / (width / 2);

		return away < 1 ? most * (0.5 + 0.5 * Math.cos(away * Math.PI)) : 0;
	};
	const turns = [-round, 0, round].flatMap((lap) =>
		Array.from(
			{ length: SHINE_STEPS * 2 + 1 },
			(_, k) => middle + lap + (k / SHINE_STEPS / 2 - 0.5) * width,
		),
	);
	const offsets = [0, ...turns.filter((at) => at > 0 && at < 1), 1].sort((a, b) => a - b);

	return rectShape(box.minX, box.minY, wide, tall, {
		name: "Light",
		groupId,
		blend: isOnPaper ? "normal" : "overlay",
		fill: {
			kind: "linear",
			stops: offsets.map((offset) => ({
				offset,
				color: toHex({ ...light, a: lightAt(offset) }),
			})),
			gradientAngle: 0,
			gradientLine: [-1, 1].map((side) => [
				millionths(0.5 + (side * cos * reach) / wide / 2),
				millionths(0.5 + (side * sin * reach) / tall / 2),
			]),
			span: "shape",
		},
		stroke: { ...NO_STROKE },
	} as Partial<TShape>);
};

/** How many waves of a part's own length go once along it, none shorter than `finest`: a closed one's four quarters alike. */
const wavesAlong = (lay: ILay, waveLength: number, finest: number) => {
	const wanted = lay.lengthAt(0.5) / Math.max(waveLength, finest);

	return lay.isClosed ? Math.max(Math.round(wanted / 4), 1) * 4 : Math.max(Math.round(wanted), 1);
};

export const guillocheIn = (asked: TPatternOptions): IPatternMade => {
	// Once round is where it started, line for line.
	const options = { ...asked, flowShift: mod(asked.flowShift, 1) };
	const { box, guilloche, seed, size, variant } = options;
	const frame = frameOf(box, variant ?? "banknote");
	const group = makeGroup("Guilloche");
	const inside = makeGroup("Lines", { parentId: group.id, isClipped: true });
	const corner = Math.hypot(frame.long, frame.short) / 2;
	const nameOf = (name: string, i: number, all: unknown[]) =>
		all.length > 1 ? `${name} ${i + 1}` : name;
	/** What isn't a rosette has its colors run out from the picture's middle. */
	const outFromMiddle = { from: middleOf(box), reach: corner };
	const rosettes = guilloche.rosettes.map((part, i, all): ILaidPart => {
		const lay = layOfRosette(part, frame);
		const from = applyMatrix(frame.matrix, placeOf(part, frame));
		const rings = ringsOfRosette(part, seed);

		return { name: nameOf("Rosette", i, all), part, rings, lay, from, reach: lay.width };
	});
	const behind = rosettes.filter((_, i) => guilloche.rosettes[i].isBehind);
	const parts: ILaidPart[] = [
		...behind,
		...guilloche.fields.map((part, i, all) => {
			// A whole number of waves, each as long as asked for: past the picture's edges where they don't fit.
			const waveLength = Math.max(part.waveLength * frame.short, size * 2);
			const waves = Math.ceil(acrossAt(part.angle, frame).long / waveLength);
			const lay = layOfField(part, frame, waves * waveLength, size * 8);
			const rings = stripsOfField(part, waves, lay.width / size);

			return { name: nameOf("Field", i, all), part, rings, lay, ...outFromMiddle };
		}),
		...guilloche.ribbons.map((part, i, all) => {
			const lay = layOfRibbon(part, frame);
			const rings = stripsOfBand(part, wavesAlong(lay, part.waveLength * lay.width, size * 2));

			return { name: nameOf("Ribbon", i, all), part, rings, lay, ...outFromMiddle };
		}),
		...guilloche.borders.map((part, i, all) => {
			const lay = layOfBorder(part, frame);
			const rings = stripsOfBand(part, wavesAlong(lay, part.waveLength * lay.width, size * 2));

			return { name: nameOf("Border", i, all), part, rings, lay, ...outFromMiddle };
		}),
		...rosettes.filter((_, i) => !guilloche.rosettes[i].isBehind),
	];
	let woven = parts.map((part) => wovenPart(part, options, 1));
	const points = pointCountOf(woven.flat(2));

	if (points > MOST_POINTS) {
		woven = parts.map((part) => wovenPart(part, options, points / MOST_POINTS));
	}

	const making: IMaking = {
		options,
		groupId: inside.id,
		inks: inksOf(options.colors, options.colorOffset ?? 0),
	};
	const cleared = outsideShapes(guilloche.borders, options, frame, inside.id);
	const underBorders = behind.length + guilloche.fields.length + guilloche.ribbons.length;
	const shapes = parts.flatMap((part, i) => [
		// What a border clears round it comes just before the first of them, over all that's under it.
		...(i === underBorders ? cleared : []),
		...partShapes(part, woven[i], making),
	]);
	const edge = rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: "Edge",
		groupId: inside.id,
		fill: null,
		stroke: { ...NO_STROKE },
	} as Partial<TShape>);
	const lights = guilloche.shines
		.filter(({ strength }) => strength > 0)
		.map((one) => shineShape(one, options, group.id));

	return {
		shapes: [backdropOf(options, group.id), edge, ...shapes, ...lights],
		groups: [group, inside],
	};
};
