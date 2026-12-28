import { splitAlpha } from "#/lib/color";
import { applyMatrix, type IBounds, IDENTITY, scaleOf, type TMatrix, type TVec } from "#/lib/math";

import {
	type IDisplayList,
	type IDrawGroup,
	type IDrawItem,
	MITER_LIMIT,
} from "../display/drawList";
import { boundsOfRun, type IRun, type ISide, QUARTER, runsOf } from "../geometry/pathRuns";
import { cutToBox, smallestRepeat } from "../geometry/smallestRepeat";
import type { TResolvedPaint } from "../look/paint";
import { simplified } from "../patterns/shared/parts";

/**
 * A display list written as the smallest SVG that draws the same: for a stylesheet, where every
 * byte is sent to everyone who opens the page. `doc/svg/svg.ts` writes SVG to be opened, taken apart
 * and drawn on in another app; this one is only ever looked at. Surfaces of one color are joined
 * into one outline, what's out of sight is left out, curves that are arcs are written as arcs,
 * and every number is rounded and counted from the one before it.
 */

/** Pictures it can't write (a glow, a blend, a conic gradient, grain), which `doc/svg/svg.ts` can. */
export class NotCompactError extends Error {}

/** Runs drawn alike, and how. */
interface IDrawn {
	runs: IRun[];
	/** Its attributes by name, fill first. */
	look: Map<string, string>;
	/** Runs may be joined, turned round and put in another order: a plain fill. */
	isArea: boolean;
	/** Its areas may show a hairline of what's under them where they meet the next look's. */
	hasSeam: boolean;
	/** How far from its line it reaches. */
	reach: number;
	opacity: number;
	/** The ids of its masks, the outermost first. */
	clips: string[];
}

/** Twice the area a run goes round, more than 0 one way round and less the other. */
const turnOf = ({ sides }: IRun) =>
	sides.reduce((sum, { from, to, handles }) => {
		const spots = handles ? [from, ...handles, to] : [from, to];

		return spots.slice(1).reduce((all, [x, y], i) => all + spots[i][0] * y - x * spots[i][1], sum);
	}, 0);

const reversed = ({ sides, isClosed }: IRun): IRun => ({
	isClosed,
	sides: sides
		.map(({ from, to, handles }) => ({
			from: to,
			to: from,
			handles: handles && ([handles[1], handles[0]] as [TVec, TVec]),
		}))
		.reverse(),
});

const holds = ({ sides }: IRun, [x, y]: TVec) =>
	sides.reduce((isIn, { from: [ax, ay], to: [bx, by] }) => {
		const isCrossed = ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax;

		return isCrossed ? !isIn : isIn;
	}, false);

/** Whether two sides of a run of straight ones cross: a cell folded over itself. */
const isFolded = ({ sides }: IRun) => {
	const across = (a: TVec, b: TVec, c: TVec) =>
		(b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

	return (
		sides.length > 3 &&
		sides.length < 40 &&
		sides.some((one, i) =>
			sides
				.slice(i + 2)
				.some(
					(other) =>
						across(one.from, one.to, other.from) * across(one.from, one.to, other.to) < -1e-6 &&
						across(other.from, other.to, one.from) * across(other.from, other.to, one.to) < -1e-6,
				),
		)
	);
};

/**
 * An area's outlines, each turned so that the nonzero rule fills what the even-odd one does: the
 * outer ones one way round and holes the other. Turned so, areas can lie over one another in one
 * path and none cuts a hole in the next.
 */
const turnedAlike = (runs: IRun[]): IRun[] =>
	runs.map((run) => {
		const [first] = run.sides;
		const depth = runs.filter((other) => other !== run && holds(other, first.from)).length;
		const isForward = turnOf(run) > 0;

		return isForward === (depth % 2 === 0) ? run : reversed(run);
	});

const placeKey = ([x, y]: TVec) => `${Math.round(x * 50)},${Math.round(y * 50)}`;
const sideKey = (from: TVec, to: TVec, handles: [TVec, TVec] | null) =>
	[from, ...(handles ?? []), to].map(placeKey).join();

const isStraightOn = (a: ISide, b: ISide) => {
	if (a.handles || b.handles) {
		return false;
	}

	const [one, two] = [a, b].map(({ from, to }): TVec => [to[0] - from[0], to[1] - from[1]]);
	const long = Math.hypot(two[0] + one[0], two[1] + one[1]) || 1;
	const off = Math.abs(one[0] * two[1] - one[1] * two[0]) / long;

	return off < 5e-3 && one[0] * two[0] + one[1] * two[1] > 0;
};

/** Sides that run straight on from the last one made one with it. */
const withoutBreaks = (run: IRun): IRun => {
	const sides: ISide[] = [];

	for (const side of run.sides) {
		const last = sides[sides.length - 1];

		if (last && isStraightOn(last, side)) {
			sides[sides.length - 1] = { ...last, to: side.to };
		} else {
			sides.push(side);
		}
	}

	const [first, last] = [sides[0], sides[sides.length - 1]];

	if (run.isClosed && sides.length > 3 && isStraightOn(last, first)) {
		sides[0] = { ...first, from: last.from };
		sides.pop();
	}

	return { ...run, sides };
};

/** A run of more sides than this is a curve drawn in short straight pieces. */
const MANY_SIDES = 12;

/** How far from where it was a line drawn in short pieces may be left with fewer of them, in px. */
const TOLERANCE = 0.05;

/** A curve in short straight pieces (a line that tapers) with only as many as it takes to look the same. */
const withFewerSides = (run: IRun): IRun => {
	const { sides } = run;

	if (sides.length <= MANY_SIDES || sides.some(({ handles }) => handles)) {
		return run;
	}

	const all = [...sides.map(({ from }) => from), sides[sides.length - 1].to];
	// One that comes back to where it began has no line from end to end to be held against, so
	// it's taken in two, out to its farthest place and home.
	const outFrom = all.map(([x, y]) => Math.hypot(x - all[0][0], y - all[0][1]));
	const farthest = outFrom.indexOf(Math.max(...outFrom));
	const spots = [
		...simplified(all.slice(0, farthest + 1), TOLERANCE),
		...simplified(all.slice(farthest), TOLERANCE).slice(1),
	];

	return {
		...run,
		sides: spots.slice(1).map((to, i) => ({ from: spots[i], to, handles: null })),
	};
};

/**
 * Areas of one color as one outline: a side two of them share is run along once each way, which
 * leaves the area whole without it. What's left is followed round, whichever way it's joined.
 */
const joinedAreas = (runs: IRun[]): IRun[] => {
	const left = new Map<string, ISide[]>();

	for (const side of runs.flatMap(({ sides }) => sides)) {
		const back = sideKey(side.to, side.from, side.handles && [side.handles[1], side.handles[0]]);
		const others = left.get(back);

		if (others?.length) {
			others.pop();
			continue;
		}

		const key = sideKey(side.from, side.to, side.handles);
		left.set(key, [...(left.get(key) ?? []), side]);
	}

	const onward = new Map<string, ISide[]>();

	for (const side of [...left.values()].flat()) {
		const key = placeKey(side.from);
		onward.set(key, [...(onward.get(key) ?? []), side]);
	}

	const joined: IRun[] = [];

	for (const waiting of onward.values()) {
		while (waiting.length > 0) {
			const sides = [waiting.pop() as ISide];

			for (;;) {
				const next = onward.get(placeKey(sides[sides.length - 1].to))?.pop();

				if (!next) {
					break;
				}

				sides.push(next);
			}

			joined.push(withoutBreaks({ sides, isClosed: true }));
		}
	}

	return joined;
};

const areBothNear = (one: TVec, other: TVec, within: number) =>
	Math.abs(one[0] - other[0]) < within && Math.abs(one[1] - other[1]) < within;

/** A curve that's a quarter of an upright ellipse: its two radii and which way round it goes. */
const quarterOf = ({ from, to, handles }: ISide) => {
	if (!handles) {
		return null;
	}

	const [dx, dy] = [to[0] - from[0], to[1] - from[1]];

	if (Math.abs(dx) < 0.05 || Math.abs(dy) < 0.05) {
		return null;
	}

	const out: TVec = [handles[0][0] - from[0], handles[0][1] - from[1]];
	const back: TVec = [handles[1][0] - to[0], handles[1][1] - to[1]];
	const within = 0.02;
	const isAcrossFirst =
		areBothNear(out, [dx * QUARTER, 0], within) && areBothNear(back, [0, -dy * QUARTER], within);
	const isDownFirst =
		areBothNear(out, [0, dy * QUARTER], within) && areBothNear(back, [-dx * QUARTER, 0], within);

	if (!isAcrossFirst && !isDownFirst) {
		return null;
	}

	return { rx: Math.abs(dx), ry: Math.abs(dy), isForward: dx * dy > 0 === isAcrossFirst };
};

/** Path data from numbers and letters, with no more between them than reading them back takes. */
class Pen {
	private text = "";
	private letter = "";
	private last = "";
	private x = 0;
	private y = 0;
	private readonly unit: number;

	constructor(decimals: number) {
		this.unit = 10 ** decimals;
	}

	/** A length in whole steps of the smallest number written, so nothing drifts. */
	private steps(value: number) {
		return Math.round(value * this.unit);
	}

	private write(letter: string, numbers: string[]) {
		if (letter !== this.letter) {
			this.text += letter;
			this.last = "";
		}

		for (const number of numbers) {
			// A minus, or a point after a number that has one, starts the next number by itself.
			const isApart =
				this.last === "" ||
				number.startsWith("-") ||
				(number.startsWith(".") && this.last.includes("."));
			this.text += isApart ? number : ` ${number}`;
			this.last = number;
		}

		// After a move, more pairs are lines.
		this.letter = letter === "m" ? "l" : letter;
	}

	private said(steps: number) {
		return String(steps / this.unit).replace(/^(-?)0\./, "$1.");
	}

	private way([x, y]: TVec): TVec {
		return [this.steps(x) - this.x, this.steps(y) - this.y];
	}

	private go([dx, dy]: TVec) {
		this.x += dx;
		this.y += dy;
	}

	move(to: TVec) {
		const way = this.way(to);
		this.letter = "";
		this.write(
			"m",
			way.map((steps) => this.said(steps)),
		);
		this.go(way);
	}

	line(to: TVec) {
		const [dx, dy] = this.way(to);

		if (dx === 0 && dy === 0) {
			return;
		}

		if (dy === 0) {
			this.write("h", [this.said(dx)]);
		} else if (dx === 0) {
			this.write("v", [this.said(dy)]);
		} else {
			this.write("l", [this.said(dx), this.said(dy)]);
		}

		this.go([dx, dy]);
	}

	curve(one: TVec, two: TVec, to: TVec, isSmooth: boolean) {
		const way = this.way(to);
		const ways = isSmooth ? [this.way(two), way] : [this.way(one), this.way(two), way];
		this.write(
			isSmooth ? "s" : "c",
			ways.flat().map((steps) => this.said(steps)),
		);
		this.go(way);
	}

	private writeArc([rx, ry]: TVec, flags: string, way: TVec) {
		const [dx, dy] = way.map((steps) => this.said(steps));
		// Its two flags are one figure each, so nothing has to part them from what follows.
		this.write("a", [this.said(rx), this.said(ry), "0", `${flags}${dx}`, dy]);
		this.go(way);
	}

	/** A quarter of an upright ellipse, its radii read off how far it really goes, once rounded. */
	quarter(to: TVec, isForward: boolean) {
		const way = this.way(to);
		this.writeArc([Math.abs(way[0]), Math.abs(way[1])], `0${isForward ? 1 : 0}`, way);
	}

	/** Half an upright ellipse, to straight across from here: a whole one is two of them. */
	half(to: TVec, isForward: boolean, radii: TVec) {
		const way = this.way(to);
		const along = Math.abs(way[0]) > Math.abs(way[1]) ? 0 : 1;
		const [rx, ry] = radii.map((radius, axis) =>
			axis === along ? Math.abs(way[axis]) / 2 : this.steps(radius),
		);
		this.writeArc([rx, ry], `1${isForward ? 1 : 0}`, way);
	}

	close(start: TVec) {
		this.text += "z";
		this.letter = "";
		this.last = "";
		this.go(this.way(start));
	}

	get data() {
		return this.text;
	}
}

/** Runs as path data. */
const pathDataOf = (runs: IRun[], decimals: number) => {
	const pen = new Pen(decimals);

	for (const { sides, isClosed } of runs) {
		const start = sides[0].from;
		pen.move(start);
		const quarters = sides.map(quarterOf);

		if (isClosed && sides.length === 4 && quarters.every(Boolean)) {
			// A whole ellipse, in two halves.
			const [{ rx, ry, isForward }] = quarters as { rx: number; ry: number; isForward: boolean }[];
			pen.half(sides[1].to, isForward, [rx, ry]);
			pen.half(start, isForward, [rx, ry]);
			pen.close(start);
			continue;
		}

		sides.forEach(({ from, to, handles }, i) => {
			const quarter = quarters[i];

			if (quarter) {
				pen.quarter(to, quarter.isForward);
			} else if (handles) {
				// A curve that leaves as the last one arrived says only where it arrives itself.
				const before = quarters[i - 1] ? null : sides[i - 1]?.handles;
				const isSmooth =
					!!before &&
					areBothNear(
						[handles[0][0] - from[0], handles[0][1] - from[1]],
						[from[0] - before[1][0], from[1] - before[1][1]],
						0.01,
					);
				pen.curve(...handles, to, isSmooth);
			} else if (!isClosed || i < sides.length - 1) {
				pen.line(to);
			}
		});

		if (isClosed) {
			pen.close(start);
		}
	}

	return pen.data;
};

const isWhole = (value: number) => Math.abs(value) < 5e-7;

export const numberOf = (value: number, decimals = 2) => {
	const rounded = Math.round(value * 10 ** decimals) / 10 ** decimals;

	return (isWhole(rounded) ? "0" : String(rounded)).replace(/^(-?)0\./, "$1.");
};

/** A color in as few letters as it takes: #abc, or with how see-through it is, #abcd. */
export const shortColor = (color: string) => {
	const { color: plain, alpha } = splitAlpha(color);
	const seen = Math.round(alpha * 255);
	const whole = (
		seen < 255 ? `${plain}${seen.toString(16).padStart(2, "0")}` : plain
	).toLowerCase();
	const pairs = whole.slice(1).match(/../g) ?? [];

	return pairs.every(([a, b]) => a === b) ? `#${pairs.map(([a]) => a).join("")}` : whole;
};

const isSeeThrough = (paint: TResolvedPaint) =>
	paint.kind === "solid"
		? splitAlpha(paint.color).alpha < 1
		: "stops" in paint && paint.stops.some((stop) => splitAlpha(stop.color).alpha < 1);

/** The gradients and masks a picture refers to, each written once under a name of a letter or two. */
class References {
	private readonly byText = new Map<string, string>();
	readonly written: string[] = [];

	add(textFor: (id: string) => string) {
		const text = textFor("");
		const known = this.byText.get(text);

		if (known) {
			return known;
		}

		const count = this.byText.size;
		const id = count < 26 ? String.fromCharCode(97 + count) : `a${count}`;
		this.byText.set(text, id);
		this.written.push(textFor(id));

		return id;
	}
}

/** `around`, the box of what's painted, when that's one thing alone. */
const paintOf = (
	paint: TResolvedPaint,
	matrix: TMatrix,
	references: References,
	around?: IBounds,
) => {
	if (paint.kind === "solid") {
		return shortColor(paint.color);
	}

	if (paint.kind !== "linear" && paint.kind !== "radial") {
		throw new NotCompactError(paint.kind);
	}

	const stops = [...paint.stops]
		.sort((a, b) => a.offset - b.offset)
		.map(({ offset, color }) => {
			const at = numberOf(offset, 3);

			return `<stop${at === "0" ? "" : ` offset='${at}'`} stop-color='${shortColor(color)}'/>`;
		})
		.join("");

	if (paint.kind === "linear") {
		const [x1, y1] = applyMatrix(matrix, [paint.x1, paint.y1]);
		const [x2, y2] = applyMatrix(matrix, [paint.x2, paint.y2]);
		const places = Object.entries({ x1, y1, x2, y2 })
			.map(([name, value]) => ` ${name}='${numberOf(value)}'`)
			.join("");

		return `url(#${references.add((id) => `<linearGradient id='${id}' gradientUnits='userSpaceOnUse'${places}>${stops}</linearGradient>`)})`;
	}

	const [cx, cy] = applyMatrix(matrix, [paint.cx, paint.cy]);
	const r = paint.r * scaleOf(matrix);
	// One that just fills the box it's in needn't say where it is, so all of its colors share it.
	const fillsBox =
		around &&
		[cx - r - around.minX, cx + r - around.maxX, cy - r - around.minY, cy + r - around.maxY].every(
			(off) => Math.abs(off) < 0.05,
		);

	if (fillsBox) {
		return `url(#${references.add((id) => `<radialGradient id='${id}'>${stops}</radialGradient>`)})`;
	}

	return `url(#${references.add((id) => `<radialGradient id='${id}' gradientUnits='userSpaceOnUse' cx='${numberOf(cx)}' cy='${numberOf(cy)}' r='${numberOf(r)}'>${stops}</radialGradient>`)})`;
};

/** Whether a matrix keeps shapes' shapes, so a line's width can be worked into it. */
const isEven = ([a, b, c, d]: TMatrix) =>
	Math.abs(a - d) < 1e-6 && Math.abs(b + c) < 1e-6 && Math.abs(a * d - b * c) > 1e-9;

const strokeLook = (
	stroke: NonNullable<IDrawItem["stroke"]>,
	matrix: TMatrix,
	references: References,
) => {
	const scale = scaleOf(matrix);
	const look = new Map([["stroke", paintOf(stroke.paint, matrix, references)]]);
	const width = numberOf(stroke.width * scale);

	if (width !== "1") {
		look.set("stroke-width", width);
	}

	if (stroke.cap !== "butt") {
		look.set("stroke-linecap", stroke.cap);
	}

	if (stroke.join === "miter") {
		look.set("stroke-miterlimit", String(MITER_LIMIT));
	} else {
		look.set("stroke-linejoin", stroke.join);
	}

	if (stroke.dash) {
		// Finer than the rest: a dash is a hair off again at every one after it.
		look.set("stroke-dasharray", stroke.dash.map((one) => numberOf(one * scale, 4)).join(" "));
		const offset = numberOf(stroke.dashOffset * scale, 3);

		if (offset !== "0") {
			look.set("stroke-dashoffset", offset);
		}
	}

	return look;
};

const isRectOver = (run: IRun, view: IBounds) => {
	if (run.sides.length !== 4) {
		return false;
	}

	const isUpright = run.sides.every(
		({ from, to, handles }) =>
			!handles && (Math.abs(from[0] - to[0]) < 1e-6 || Math.abs(from[1] - to[1]) < 1e-6),
	);
	const { minX, minY, maxX, maxY } = boundsOfRun(run);

	return (
		isUpright &&
		minX <= view.minX + 1e-6 &&
		minY <= view.minY + 1e-6 &&
		maxX >= view.maxX - 1e-6 &&
		maxY >= view.maxY - 1e-6
	);
};

const isInSight = (run: IRun, reach: number, view: IBounds) => {
	const { minX, minY, maxX, maxY } = boundsOfRun(run);

	return (
		maxX + reach > view.minX &&
		maxY + reach > view.minY &&
		minX - reach < view.maxX &&
		minY - reach < view.maxY
	);
};

const isSolidLook = ({ look, isArea, opacity, clips }: IDrawn) =>
	isArea && opacity === 1 && clips.length === 0 && /^#(...|......)$/.test(look.get("fill") ?? "");

/** Everything a display list draws in sight, the lowest first, joined where it's drawn alike. */
const drawnOf = (
	list: IDisplayList,
	folded: ReadonlySet<string>,
	view: IBounds,
	references: References,
) => {
	const drawn: IDrawn[] = [];
	const groups: Omit<IDrawGroup, "shapeId">[] & { shapeId?: string }[] = [
		{ opacity: 1, blend: "normal", glow: null, items: list.backdrop },
		...list.groups,
	];

	for (const group of groups) {
		if (group.glow || group.blend !== "normal" || group.layers?.length) {
			throw new NotCompactError("glow, blend or group");
		}

		const clips = (group.clips ?? [])
			.map((clip) => runsOf(clip, IDENTITY))
			// A mask that covers it all hides nothing.
			.filter((runs) => !(runs.length === 1 && isRectOver(runs[0], view)))
			.map((runs) => {
				const data = pathDataOf(turnedAlike(runs), 2);

				return references.add((id) => `<clipPath id='${id}'><path d='${data}'/></clipPath>`);
			});
		// Surfaces that can lie over one another are drawn in the order they come.
		const canJoin = group.opacity === 1 && !folded.has(group.shapeId ?? "");
		const byLook = new Map<string, IDrawn>();
		const put = (
			paint: TResolvedPaint,
			one: Omit<IDrawn, "opacity" | "clips" | "runs">,
			all: IRun[],
		) => {
			const runs = all.filter((run) => isInSight(run, one.reach, view));

			if (runs.length === 0) {
				return;
			}

			const key = JSON.stringify([...one.look, one.isArea]);
			const known = byLook.get(key);

			if (known) {
				known.runs.push(...runs);

				return;
			}

			const added = { ...one, runs, opacity: group.opacity, clips };
			drawn.push(added);

			if (canJoin && !isSeeThrough(paint)) {
				byLook.set(key, added);
			}
		};

		for (const { path, matrix, fill, stroke, clip } of group.items) {
			if (clip || (stroke && !isEven(matrix))) {
				throw new NotCompactError("pieces");
			}

			const runs = runsOf(path, matrix);

			if (fill && runs.some((run) => isInSight(run, 0, view))) {
				// Things that can be seen through are never joined, so each keeps its own box.
				const isAlone = runs.length === 1 && isSeeThrough(fill.paint);
				const around = isAlone ? boundsOfRun(runs[0]) : undefined;
				const look = new Map([["fill", paintOf(fill.paint, matrix, references, around)]]);
				// One that crosses itself is filled by the rule it was made for, by itself.
				const isArea = !fill.isNonzero && !runs.some(isFolded);

				if (!isArea && !fill.isNonzero) {
					look.set("fill-rule", "evenodd");
				}

				const hasSeam = fill.hasSeam && !stroke && !isSeeThrough(fill.paint);
				// Turned as they lie among all its outlines, in sight or not.
				put(fill.paint, { look, isArea, hasSeam, reach: 0 }, isArea ? turnedAlike(runs) : runs);
			}

			if (stroke) {
				const look = new Map([["fill", "none"], ...strokeLook(stroke, matrix, references)]);
				const reach = stroke.width * scaleOf(matrix) * (stroke.join === "miter" ? 5 : 0.75);
				put(stroke.paint, { look, isArea: false, hasSeam: false, reach }, runs);
			}
		}
	}

	return drawn;
};

const areaOf = (spots: TVec[]) =>
	Math.abs(
		spots.reduce((sum, [x, y], i) => {
			const [nextX, nextY] = spots[(i + 1) % spots.length];

			return sum + x * nextY - nextX * y;
		}, 0),
	) / 2;

/**
 * The looks that lie side by side over the whole of it and leave nothing between them, as a
 * tiling's cells do: how many from the first on, or 0 when something shows through or they lie
 * over one another.
 */
const tiledBy = (drawn: IDrawn[], view: IBounds) => {
	const whole = (view.maxX - view.minX) * (view.maxY - view.minY);
	let covered = 0;

	for (let at = 0; at < drawn.length && covered < whole * 1.001; at++) {
		const { runs, hasSeam } = drawn[at];

		if (
			!hasSeam ||
			!isSolidLook(drawn[at]) ||
			runs.some(({ sides }) => sides.some((side) => side.handles))
		) {
			return 0;
		}

		covered += runs.reduce((sum, run) => sum + areaOf(cutToBox(run, view)), 0);

		if (Math.abs(covered - whole) < whole * 1e-4) {
			return at + 1;
		}
	}

	return 0;
};

/** Which looks need a hairline of their own color under the next: those with a side in common. */
const withSeams = (drawn: IDrawn[]) => {
	const looksOf = new Map<string, Set<number>>();
	const keyOf = ({ from, to }: ISide) => [placeKey(from), placeKey(to)].sort().join();
	drawn.forEach(({ runs, hasSeam }, at) => {
		for (const side of hasSeam ? runs.flatMap(({ sides }) => sides) : []) {
			const key = keyOf(side);
			looksOf.set(key, (looksOf.get(key) ?? new Set()).add(at));
		}
	});
	const lower = new Set(
		[...looksOf.values()].flatMap((looks) => [...looks].sort((a, b) => a - b).slice(0, -1)),
	);

	return drawn.map((one, at) =>
		lower.has(at)
			? {
					...one,
					look: new Map([
						...one.look,
						["stroke", one.look.get("fill") ?? ""],
						["stroke-width", ".4"],
						["stroke-linejoin", "round"],
					]),
				}
			: one,
	);
};

const attributesOf = (look: Iterable<[string, string]>) =>
	[...look].map(([name, value]) => ` ${name}='${value}'`).join("");

/** What several looks have in common, to say once around them all. */
const sharedLook = (looks: Map<string, string>[]) => {
	const [first] = looks;

	return new Map(
		[...first].filter(([name, value]) => looks.every((one) => one.get(name) === value)),
	);
};

export interface ICompactSvg {
	/** The SVG, its attributes in single quotes so it can stand in double ones. */
	svg: string;
	width: number;
	height: number;
	/** The one color behind everything, when there is one: left out of the SVG, for a stylesheet to say. */
	backgroundColor: string | null;
}

interface ICompactOptions {
	/** The shapes whose surfaces can lie over one another, by id. */
	folded?: ReadonlySet<string>;
	/** It's a tile, laid side by side: the smallest part that makes the same is enough. */
	repeats?: boolean;
	decimals?: number;
}

/**
 * A display list as a small SVG. Throws `NotCompactError` for a picture with something in it
 * this doesn't write.
 */
export const compactSvg = (
	list: IDisplayList,
	{ folded = new Set<string>(), repeats = false, decimals = 1 }: ICompactOptions = {},
): ICompactSvg => {
	const references = new References();
	const whole: IBounds = { minX: 0, minY: 0, maxX: list.width, maxY: list.height };
	const all = drawnOf(list, folded, whole, references);
	// A gradient or a mask lies across all of it, so no part of it is like another.
	const [width, height] =
		repeats && references.written.length === 0
			? smallestRepeat(
					all.map(({ runs, look, isArea, reach, opacity }) => ({
						look: JSON.stringify([...look, opacity]),
						runs,
						isArea,
						reach,
						isDashed: look.has("stroke-dasharray"),
					})),
					list.width,
					list.height,
				)
			: [list.width, list.height];
	const view: IBounds = { minX: 0, minY: 0, maxX: width, maxY: height };
	const drawn = all
		.map((one) => ({ ...one, runs: one.runs.filter((run) => isInSight(run, one.reach, view)) }))
		.filter(({ runs }) => runs.length > 0);
	// Colors that cover everything: the last one that does is all that shows of them.
	let backgroundColor: string | null = null;

	while (
		drawn.length > 0 &&
		isSolidLook(drawn[0]) &&
		drawn[0].runs.some((run) => isRectOver(run, view))
	) {
		backgroundColor = drawn.shift()?.look.get("fill") ?? null;
	}

	// Of cells that cover everything, the color that takes the most to say needn't be drawn: it's
	// what shows where no other is.
	const datas = new Map(
		drawn.map((one) => [
			one,
			pathDataOf((one.isArea ? joinedAreas(one.runs) : one.runs).map(withFewerSides), decimals),
		]),
	);
	const lengthOf = (one: IDrawn) => datas.get(one)?.length ?? 0;
	const [longest] = drawn
		.slice(0, tiledBy(drawn, view))
		.sort((one, other) => lengthOf(other) - lengthOf(one));

	if (longest) {
		backgroundColor = longest.look.get("fill") ?? null;
	}

	const left = drawn.filter((one) => one !== longest);
	const looks = withSeams(left).map(({ look, ...one }, i) => ({
		...one,
		look,
		data: datas.get(left[i]) ?? "",
	}));
	const parts: string[] = [];

	for (let at = 0; at < looks.length; ) {
		// Neighbours masked and faded alike are said together, with what else they share.
		const { opacity, clips } = looks[at];
		const inCommon = (end: number) => sharedLook(looks.slice(at, end).map(({ look }) => look));
		let end = at + 1;

		while (
			end < looks.length &&
			opacity === 1 &&
			looks[end].opacity === 1 &&
			looks[end].clips.join() === clips.join() &&
			inCommon(end + 1).size >= Math.max(end - at > 1 ? inCommon(end).size : 1, 1)
		) {
			end++;
		}

		const shared = end - at > 1 ? inCommon(end) : new Map<string, string>();
		const inside = looks
			.slice(at, end)
			.filter(({ data }) => data !== "")
			.map(({ look, data }) => {
				const own = [...look].filter(([name]) => !shared.has(name));

				return `<path${attributesOf(own)} d='${data}'/>`;
			})
			.join("");
		const around: [string, string][] = [
			...clips.map((id): [string, string] => ["clip-path", `url(#${id})`]),
			...(opacity < 1 ? [["opacity", numberOf(opacity, 3)] as [string, string]] : []),
		];
		// Each mask in a group of its own, since a thing takes only one; the last holds the rest.
		const last = around.slice(-1);
		const said =
			last.length + shared.size > 0
				? `<g${attributesOf([...last, ...shared])}>${inside}</g>`
				: inside;
		parts.push(
			around
				.slice(0, -1)
				.reduceRight((drawnInside, one) => `<g${attributesOf([one])}>${drawnInside}</g>`, said),
		);
		at = end;
	}

	return {
		svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${numberOf(width, 3)} ${numberOf(height, 3)}'>${references.written.join("")}${parts.join("")}</svg>`,
		width,
		height,
		backgroundColor,
	};
};

/** An SVG as the address of itself, to stand in double quotes in a stylesheet. */
export const svgDataUri = (svg: string) =>
	`data:image/svg+xml,${svg
		.replace(/%/g, "%25")
		.replace(/#/g, "%23")
		.replace(/</g, "%3C")
		.replace(/>/g, "%3E")
		.replace(/"/g, "'")
		.replace(/\s+/g, " ")}`;
