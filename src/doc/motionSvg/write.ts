import { toHex } from "#/lib/color";
import { hashToUnit, invert, multiply, type TMatrix, type TVec } from "#/lib/math";

import { MITER_LIMIT } from "../display/drawList";
import { GRAIN_TILE, grainDataUrl } from "../look/grain";
import { conicWedges, type ISpecksPaint, type TResolvedPaint } from "../look/paint";
import { SPECK_TILE, speckUrl } from "../look/specks";
import { pictureUrl } from "../pixels/draw";
import type { TEaseCurve } from "../schema/animation";
import type { TBlend } from "../schema/look";
import { numberOf, shortColor } from "../svg/compactSvg";

import { withFewerPoints } from "./fewerPoints";
import {
	easedKeys,
	evenKeys,
	evenlySpacedKeys,
	type IKey,
	type IRows,
	isStill,
	looseKeys,
} from "./fit";
import {
	boxOfShot,
	eachRow,
	type Follower,
	hasRows,
	hasSeam,
	type IGroupTrack,
	type ILayerTrack,
	type IPathRun,
	type ISlot,
	isSameRow,
	PathTrack,
	Rows,
	type TNumbers,
} from "./follow";
import { type ILoopTrack, LoopFinder, type TApart } from "./loops";
import { areTiles, markBunchesOf } from "./marks";
import { bothMoves, fromFirst, isSameMove, mostScaleOf, moveOfPath, takenApart } from "./moves";
import {
	drawnOnce,
	filteredWhole,
	type INode,
	isMoving,
	movingOnes,
	node,
	nodeText,
	saidOnce,
} from "./nodes";
import { slidesAlong } from "./outline";
import { marksData, pathData } from "./pathWords";
import { joinedRuns, joiningWork } from "./stretches";
import { WholeCells } from "./wholeCells";

/**
 * Tracks written as an SVG that moves by itself. Each thing is there once, and what changes of it
 * is said as keyframes, as few as say the same within what can be seen: a place, a color, the
 * points of a path. Only a path that's made of other pieces from one moment to the next is there
 * a frame at a time, and then that path alone.
 *
 * The keyframes are SVG's own (`<animate>`), not a stylesheet's: they reach what CSS can't in
 * every browser (a path's points in Safari, a gradient's ends anywhere), and everything in the
 * file keeps one clock, so no two parts can drift apart.
 */

export interface IMotionSvgOptions {
	/** The picture's size in pixels is the document's times this. */
	scale?: number;
	title?: string;
	/** What it does at its end: starts over, comes home the way it went, or stops there. */
	playback?: "loop" | "backAndForth" | "once";
}

const BLEND_CSS: Record<TBlend, string> = {
	normal: "normal",
	add: "plus-lighter",
	screen: "screen",
	multiply: "multiply",
	overlay: "overlay",
};

/**
 * How far from where it is something may be drawn, in px of the document: a share of its size,
 * since a small one is shown larger, and never more than an eighth of a pixel or so.
 */
const toleranceFor = (width: number, height: number) =>
	Math.min(Math.max(width, height) / 8000, 0.12);

/** How far off a color's channels may be, of 255. */
const COLOR_TOLERANCE = 1.5;
/** How far off a share may be: how see-through something is, where a stop lies. */
const SHARE_TOLERANCE = 0.005;

/** How many decimals say a length well enough where it may be off by `tolerance`. */
const decimalsFor = (tolerance: number) =>
	Math.min(Math.max(Math.ceil(-Math.log10(tolerance * 1.001)), 0), 6);

/** How many decimals a path that moves is written with: each number half a step off at most. */
const pathDecimalsFor = (tolerance: number) =>
	Math.min(Math.max(Math.ceil(-Math.log10(tolerance * 1.6)), 0), 6);

/** Of a path's allowance, what its keyframes may use; rounding its numbers takes the rest. */
const FITTED = 0.6;

/** Some of the numbers of each row, as rows of their own. */
const columnsOf = (rows: Rows, columns: number[]): Rows =>
	eachRow(rows, columns.length, (row) => columns.map((column) => row[column]));

/** Something worked out a bit at a time, all in one go. */
const finished = <TResult>(work: TWork<TResult>): TResult => {
	let step = work.next();

	while (!step.done) {
		step = work.next();
	}

	return step.value;
};

const asStored = ({ size, stored, data }: Rows): IRows => ({ size, count: stored, data });

/** Rows of numbers and when they are, a jump between two moments made as sudden as it is. */
interface ITimed {
	rows: IRows;
	times: Float64Array;
	isUnseen: (at: number) => boolean;
}

/** A keyframe as it's written. */
interface ISaid {
	time: number;
	text: string;
	curve: TEaseCurve | null;
}

/** What something is at first, and what changes it. */
interface IWritten {
	first: string;
	motion: string;
}

/** A path's data as it was worked out once, for whatever else is drawn by the same path. */
interface IKnownPath {
	isMarks: boolean;
	isUnseen: (at: number) => boolean;
	tolerance: number;
	written: IWritten;
}

/** Something worked out a bit at a time. */
type TWork<TResult> = Generator<undefined, TResult>;

/** Something that moves as one with whatever is moved as it is. */
interface IUnit {
	/** Where it goes from where it's drawn; null when it stays. */
	move: Rows | null;
	from: number;
	/** The corners of what's drawn, on the page as it's first seen. */
	places: TVec[];
	isSeen: Uint8Array;
	/** It blends with what's under it, so it mustn't be put in a group that moves. */
	staysOut: boolean;
	/** Draws it, letting go now and then so whoever asked can do something else. */
	build: () => TWork<INode[]>;
}

/** A path that's drawn, before it's painted. */
interface IDrawnPath {
	drawn: INode;
	/** How wide its marks are, when it's drawn as dots of a line's width. */
	size: Rows | null;
}

const IDENTITY_ROW = [1, 0, 0, 1, 0, 0];

export class MotionWriter {
	private readonly follower: Follower;
	private readonly times: Float64Array;
	private readonly moments: number;
	private readonly tolerance: number;
	private readonly playback: "loop" | "backAndForth" | "once";
	private readonly timing: string;
	private readonly timeDecimals: number;
	private readonly options: IMotionSvgOptions;
	private readonly definitions = new Map<string, { id: string; node: INode }>();
	private readonly sights = new Map<string, (at: number) => boolean>();
	private readonly drawnPaths = new Map<PathTrack, IKnownPath[]>();
	private readonly takenApart = new Map<PathTrack, INode[] | null>();
	private readonly pathRuns = new Map<PathTrack, IPathRun[]>();
	private readonly clipIds = new Map<PathTrack, string>();
	private readonly prefix: string;
	/** How many more numbers may be tried on every kind of keyframe, for the shortest of them. */
	private fittingLeft = MOST_FITTED;
	/** How much more may be weighed up to join paths that change their make. */
	private joiningLeft = MOST_JOINING;
	private ids = 0;
	private builtCount = 0;

	constructor(follower: Follower, duration: number, options: IMotionSvgOptions) {
		follower.end();
		this.follower = follower;
		this.options = options;
		this.times = Float64Array.from(follower.times);
		this.moments = this.times.length;
		this.tolerance = toleranceFor(follower.width, follower.height);
		this.playback = options.playback ?? "loop";
		const seconds = numberOf(duration, 3);
		this.timing =
			this.playback === "once"
				? ` dur="${seconds}s" fill="freeze"`
				: ` dur="${seconds}s" repeatCount="indefinite"`;
		// To about a thousandth of a second.
		this.timeDecimals = Math.min(Math.max(Math.ceil(Math.log10(duration / 0.002)), 3), 6);
		// Names of its own, so two of them in one page don't take each other's gradients.
		this.prefix = String.fromCharCode(
			...[1, 2].map(
				(nth) =>
					97 + Math.floor(hashToUnit(`${options.title}${duration}${this.moments}${nth}`) * 26),
			),
		);
	}

	/** The whole file, a shape at a time: whoever asks can do other things between two of them. */
	*write(): Generator<number, string> {
		const n = (value: number) => numberOf(value, 3);
		const { width, height } = this.follower;
		const { groups } = this.follower;

		for (const group of groups) {
			if (group.frame) {
				const cells = new WholeCells(group, group.frame, this.moments).draw(width, height);

				while (!cells.next().done) {
					yield 0;
				}
			}
		}

		const units: IUnit[] = [];
		const parts = this.partsOf(groups, 0);
		const count = Math.max(
			groups.reduce((sum, group) => sum + group.slots.length, 0),
			1,
		);
		let read = 0;

		for (const part of parts) {
			units.push(...part.make());
			read += part.count;
			yield (read / count) * 0.3;
		}

		const work = this.allMoved(this.runsOf(units));
		let step = work.next();

		while (!step.done) {
			yield 0.3 + Math.min(this.builtCount / count, 1) * 0.7;
			step = work.next();
		}

		const body = step.value;
		// What reaches past the artboard is cut off, as in every other export: by a clip, since an
		// <svg> inside this one would keep a clock of its own.
		const artboard = this.define(
			node("clipPath", [], [node("path", [["d", `M0 0h${n(width)}v${n(height)}H0z`]])]),
		);
		const drawn = [node("g", [["clip-path", `url(#${artboard})`]], saidOnce(body))];
		const definitions = [...this.definitions.values()].map((one) => one.node);
		filteredWhole([...definitions, ...drawn], this.timing, movingOnes(definitions));
		definitions.unshift(...drawnOnce([...definitions, ...drawn], () => this.nextId()));
		const scale = this.options.scale ?? 1;
		const { title } = this.options;

		return [
			`<svg xmlns="http://www.w3.org/2000/svg" width="${n(width * scale)}" height="${n(height * scale)}" viewBox="0 0 ${n(width)} ${n(height)}" fill-rule="evenodd" clip-rule="evenodd">`,
			title ? `<title>${escapeText(title)}</title>` : "",
			definitions.length > 0 ? `<defs>${definitions.map(nodeText).join("")}</defs>` : "",
			...drawn.map(nodeText),
			"</svg>",
		].join("");
	}

	// Keyframes.

	/** Keeps something to be named by what uses it, once however many do. */
	private define(definition: INode) {
		const text = nodeText(definition);
		const known = this.definitions.get(text);

		if (known) {
			return known.id;
		}

		const id = this.nextId();
		definition.attributes = new Map([["id", id], ...definition.attributes]);
		this.definitions.set(text, { id, node: definition });

		return id;
	}

	private nextId() {
		return `${this.prefix}${(this.ids++).toString(36)}`;
	}

	/** Which moments something isn't seen at, counted from its first. The same answer for the same ones. */
	private sightOf(isSeen: Uint8Array, from: number) {
		const key = `${from} ${isSeen.join("")}`;
		let sight = this.sights.get(key);

		if (!sight) {
			sight = (at) => !isSeen[at + from];
			this.sights.set(key, sight);
		}

		return sight;
	}

	private timeText(time: number) {
		return numberOf(time, this.timeDecimals);
	}

	/** Keyframes as they play: there and back again, where that's what's asked for. */
	private played(keys: ISaid[], isStepped: boolean): ISaid[] {
		const all =
			keys[0].time > 0 ? [{ time: 0, text: keys[0].text, curve: null }, ...keys] : [...keys];

		if (this.playback !== "backAndForth") {
			return all;
		}

		const out = all.map((key) => ({ ...key, time: key.time / 2 }));
		// Homeward, what's held until the next was there is held from when that one goes.
		const home = isStepped
			? all.slice(0, -1).map((key, i) => ({ ...key, time: 1 - all[i + 1].time / 2 }))
			: all.slice(0, -1).map((key, i) => {
					const curve = all[i + 1].curve;

					return {
						time: 1 - key.time / 2,
						text: key.text,
						curve: curve
							? ([1 - curve[2], 1 - curve[3], 1 - curve[0], 1 - curve[1]].map(
									(value) => Math.round(value * 1000) / 1000,
								) as TEaseCurve)
							: null,
					};
				});

		return [...out, ...home.reverse()];
	}

	/** Keyframes written out, or nothing when they all say the same. `what` is the tag and what it moves. */
	private motion(what: string, given: ISaid[], isStepped = false): string {
		const [first] = given;

		if (!first || given.every((key) => key.text === first.text)) {
			return "";
		}

		// It stays as it came to be.
		const last = given[given.length - 1];
		const whole =
			isStepped || last.time >= 1 ? given : [...given, { time: 1, text: last.text, curve: null }];
		let keys = this.played(whole, isStepped);
		// One between two that say the same as it says nothing.
		keys = keys.filter(
			(key, i) =>
				i === 0 ||
				key.text !== keys[i - 1].text ||
				(!isStepped && (i === keys.length - 1 || key.text !== keys[i + 1].text)),
		);
		const steps = keys.length - 1;
		const values = keys.map((key) => key.text).join(";");
		const isSpaced = isStepped
			? keys.every((key, i) => Math.abs(key.time - i / (steps + 1)) < 2e-5)
			: keys.every((key, i) => Math.abs(key.time - i / steps) < 2e-5);
		const keyTimes = isSpaced
			? ""
			: ` keyTimes="${keys.map((key) => this.timeText(key.time)).join(";")}"`;
		const hasCurves = keys.some((key) => key.curve);
		const mode = isStepped
			? ' calcMode="discrete"'
			: hasCurves
				? ` calcMode="spline" keySplines="${keys
						.slice(1)
						.map(({ curve }) => (curve ?? [0, 0, 1, 1]).map((one) => numberOf(one, 3)).join(" "))
						.join(";")}"`
				: "";

		return `<${what} values="${values}"${keyTimes}${mode}${this.timing}/>`;
	}

	/**
	 * Rows with their times. Where something goes far between two moments and not before or
	 * after, it jumped there: it stays where it was until the moment it's elsewhere.
	 */
	private timed(
		rows: Rows,
		from: number,
		tolerance: number | number[],
		isUnseen: (at: number) => boolean,
		make?: string,
	): ITimed {
		const times = this.times.subarray(from);
		const { size, stored: count, data } = rows;
		const slides =
			make && typeof tolerance === "number"
				? slidesAlong(make, asStored(rows), tolerance)
				: undefined;
		const steps = new Float64Array(count);
		let widest = 0;

		for (let at = 1; at < count; at++) {
			let step = 0;

			for (let i = 0; i < size; i++) {
				const allowed = typeof tolerance === "number" ? tolerance : tolerance[i];
				const gone = data[at * size + i] - data[(at - 1) * size + i];

				if (Math.abs(gone) > Math.max(step, LEAST_JUMP) * allowed && slides) {
					// A corner that hops along its line goes nowhere anyone sees.
					const j = i ^ 1;
					const other = data[at * size + j] - data[(at - 1) * size + j];

					if (j > i ? slides(at, i, gone, other) : slides(at, j, other, gone)) {
						continue;
					}
				}

				step = Math.max(step, Math.abs(gone) / allowed);
			}

			steps[at] = isUnseen(at) || isUnseen(at - 1) ? 0 : step;
			widest = Math.max(widest, steps[at]);
		}

		const jumps: number[] = [];

		if (widest > LEAST_JUMP) {
			const speed = (at: number) => {
				const span = at > 0 && at < count ? times[at] - times[at - 1] : 0;

				return span > 1e-9 ? steps[at] / span : 0;
			};

			for (let at = 1; at < count; at++) {
				if (
					steps[at] > LEAST_JUMP &&
					times[at] > times[at - 1] &&
					speed(at) > 4 * Math.max(speed(at - 1), speed(at + 1))
				) {
					jumps.push(at);
				}
			}
		}

		if (jumps.length === 0) {
			return { rows: { size, count, data }, times, isUnseen };
		}

		const all = new Float64Array((count + jumps.length) * size);
		const allTimes = new Float64Array(count + jumps.length);
		const moments: number[] = [];
		let to = 0;
		let jump = 0;

		for (let at = 0; at < count; at++) {
			if (jumps[jump] === at) {
				all.set(rows.row(at - 1), to * size);
				allTimes[to++] = times[at];
				moments.push(at - 1);
				jump++;
			}

			all.set(rows.row(at), to * size);
			allTimes[to++] = times[at];
			moments.push(at);
		}

		return {
			rows: { size, count: to, data: all },
			times: allTimes,
			isUnseen: (at) => isUnseen(moments[at]),
		};
	}

	/** The shortest keyframes that say what rows do. `textsOf` writes them all alike. */
	private fitted(
		what: string,
		given: Rows,
		from: number,
		tolerance: number | number[],
		isUnseen: (at: number) => boolean,
		textsOf: (rows: ArrayLike<number>[]) => string[],
		/** What path they're the numbers of, if they are. */
		make?: string,
	): IWritten {
		if (given.isStill || isStill(asStored(given), { times: this.times, tolerance, isUnseen })) {
			return { first: textsOf([given.row(0)])[0], motion: "" };
		}

		const { rows, times, isUnseen: isHidden } = this.timed(given, from, tolerance, isUnseen, make);
		const slides =
			make && typeof tolerance === "number" ? slidesAlong(make, rows, tolerance) : undefined;
		const options = { times, tolerance, isUnseen: isHidden, slides };
		const even = evenKeys(rows, options);
		const ways: IKey[][] = [even];

		if (even.length > 3 && this.fittingLeft > 0) {
			this.fittingLeft -= rows.count * (rows.size + 20);
			const eased = easedKeys(rows, options);

			if (eased.length < even.length) {
				ways.push(eased);
			}

			const loose = looseKeys(rows, options, even.length);

			if (loose) {
				ways.push(loose);
			}

			// Without times, as many more as their times would take.
			const count = (loose ?? even).length;
			const [sample] = textsOf([even[0].row]);
			const spaced = evenlySpacedKeys(
				rows,
				options,
				count - 1,
				count * (1 + (this.timeDecimals + 2) / (sample.length + 1)),
			);

			if (spaced) {
				ways.push(spaced);
			}
		}

		const texts = ways.map((keys) => {
			const said = textsOf(keys.map(({ row }) => row));

			return {
				first: said[0],
				motion: this.motion(
					what,
					keys.map(({ time, curve }, i) => ({ time, text: said[i], curve })),
				),
			};
		});

		return texts.reduce((best, one) => (one.motion.length < best.motion.length ? one : best));
	}

	/** An attribute that's one number, put on a node with whatever it takes to change it. */
	private putNumber(
		onto: INode,
		name: string,
		rows: Rows,
		from: number,
		tolerance: number,
		isUnseen: (at: number) => boolean,
		usual?: string,
	) {
		const decimals = decimalsFor(tolerance);
		const { first, motion } = this.fitted(
			`animate attributeName="${name}"`,
			rows,
			from,
			tolerance * FITTED,
			isUnseen,
			(all) => all.map((row) => numberOf(row[0], decimals)),
		);

		if (motion) {
			onto.motions.push(motion);
		}

		if (first !== usual || motion) {
			onto.attributes.set(name, first);
		}
	}

	/** A color and how much of it shows, from four of a row's numbers. */
	private putColor(
		onto: INode,
		name: string,
		opacityName: string,
		rows: Rows,
		from: number,
		columns: number[],
		isUnseen: (at: number) => boolean,
	) {
		const { first, motion } = this.fitted(
			`animate attributeName="${name}"`,
			columnsOf(rows, columns.slice(0, 3)),
			from,
			COLOR_TOLERANCE,
			isUnseen,
			(all) => all.map((row) => shortColor(toHex({ r: row[0], g: row[1], b: row[2], a: 1 }))),
		);
		onto.attributes.set(name, first);

		if (motion) {
			onto.motions.push(motion);
		}

		this.putNumber(
			onto,
			opacityName,
			columnsOf(rows, columns.slice(3)),
			from,
			SHARE_TOLERANCE,
			isUnseen,
			"1",
		);
	}

	/** Out of sight while it isn't drawn. `isAsked` says when it matters. */
	private putPresence(onto: INode, isSeen: Uint8Array, isAsked?: Uint8Array) {
		const keys: ISaid[] = [];
		let last: string | null = null;

		for (let at = 0; at < this.moments; at++) {
			if (isAsked && !isAsked[at]) {
				continue;
			}

			const text = isSeen[at] ? "inline" : "none";

			if (text !== last) {
				keys.push({ time: at === 0 ? 0 : this.times[at], text, curve: null });
				last = text;
			}
		}

		if (keys.length === 0 || (keys.length === 1 && keys[0].text === "inline")) {
			return;
		}

		keys[0].time = 0;

		if (keys[0].text === "none") {
			onto.attributes.set("display", "none");
		}

		const motion = this.motion('animate attributeName="display"', keys, true);

		if (motion) {
			onto.motions.push(motion);
		}
	}

	// Paints.

	private gradientId(
		paint: Extract<TResolvedPaint, { stops: unknown }>,
		rows: Rows,
		from: number,
		tolerance: number,
		isUnseen: (at: number) => boolean,
	) {
		const names = paint.kind === "linear" ? ["x1", "y1", "x2", "y2"] : ["cx", "cy", "r"];
		const first = rows.row(0);
		const length =
			paint.kind === "linear"
				? Math.hypot(first[2] - first[0], first[3] - first[1])
				: Math.abs(first[2]);
		// A hair of a gradient's own length can't be seen, however fine the picture.
		const allowed = Math.max(tolerance, length / 600);
		const gradient = node(`${paint.kind}Gradient`, [["gradientUnits", "userSpaceOnUse"]]);
		names.forEach((name, column) => {
			this.putNumber(gradient, name, columnsOf(rows, [column]), from, allowed, isUnseen);
		});

		for (let at = names.length; at < rows.size; at += 5) {
			const stop = node("stop");
			this.putNumber(stop, "offset", columnsOf(rows, [at]), from, SHARE_TOLERANCE, isUnseen, "0");
			this.putColor(
				stop,
				"stop-color",
				"stop-opacity",
				rows,
				from,
				[at + 1, at + 2, at + 3, at + 4],
				isUnseen,
			);
			gradient.inside.push(stop);
		}

		return this.define(gradient);
	}

	/** Specks from a tile whose picture is written once. Thrown anew they're elsewhere, never on the way. */
	private specksId(
		paint: ISpecksPaint,
		places: Rows,
		from: number,
		isUnseen: (at: number) => boolean,
	) {
		const across = String(SPECK_TILE);
		const image = this.define(
			node("image", [
				["href", speckUrl(paint)],
				["width", across],
				["height", across],
			]),
		);
		const side = numberOf(SPECK_TILE * paint.size, 3);
		const pattern = node(
			"pattern",
			[
				["patternUnits", "userSpaceOnUse"],
				["width", side],
				["height", side],
			],
			[
				node("use", [
					["href", `#${image}`],
					["transform", `scale(${numberOf(paint.size, 5)})`],
				]),
			],
		);
		["x", "y"].forEach((name, column) => {
			const keys: ISaid[] = [];

			for (let at = 0; at < places.stored; at++) {
				if (!isUnseen(at) || places.isStill) {
					const time = this.times[from + at];
					keys.push({ time, text: numberOf(places.row(at)[column], 2), curve: null });
				}
			}

			pattern.attributes.set(name, keys[0]?.text ?? "0");
			const motion = this.motion(`animate attributeName="${name}"`, keys, true);

			if (motion) {
				pattern.motions.push(motion);
			}
		});

		return this.define(pattern);
	}

	private putPaint(
		onto: INode,
		name: "fill" | "stroke",
		paint: TResolvedPaint,
		rows: Rows,
		slot: ISlot,
		tolerance: number,
		isUnseen: (at: number) => boolean,
	) {
		if (paint.kind === "solid") {
			this.putColor(onto, name, `${name}-opacity`, rows, slot.from, [0, 1, 2, 3], isUnseen);

			return;
		}

		if (paint.kind === "grain") {
			// The same tile the canvas repeats, at the same size, smoothed between specks alike.
			const side = numberOf(GRAIN_TILE * paint.size, 3);
			const id = this.define(
				node(
					"pattern",
					[
						["patternUnits", "userSpaceOnUse"],
						["width", side],
						["height", side],
					],
					[
						node("image", [
							["href", grainDataUrl(paint)],
							["width", side],
							["height", side],
							["preserveAspectRatio", "none"],
						]),
					],
				),
			);
			onto.attributes.set(name, `url(#${id})`);

			return;
		}

		if (paint.kind === "pixels") {
			// One picture across the box it's laid in, its pixels kept as squares.
			const { x, y, width, height, picture } = paint;
			const box: [string, string][] = [
				["width", numberOf(width, 3)],
				["height", numberOf(height, 3)],
			];
			const id = this.define(
				node(
					"pattern",
					[
						["patternUnits", "userSpaceOnUse"],
						["x", numberOf(x, 3)],
						["y", numberOf(y, 3)],
						...box,
					],
					[
						node("image", [
							["href", pictureUrl(picture)],
							...box,
							["preserveAspectRatio", "none"],
							["style", "image-rendering:pixelated"],
						]),
					],
				),
			);
			onto.attributes.set(name, `url(#${id})`);

			return;
		}

		if (paint.kind === "specks") {
			onto.attributes.set(name, `url(#${this.specksId(paint, rows, slot.from, isUnseen)})`);

			return;
		}

		if (paint.kind === "conic") {
			// As a line's color, its first; a fill is drawn as wedges.
			this.putColor(onto, name, `${name}-opacity`, rows, slot.from, [5, 6, 7, 8], isUnseen);

			return;
		}

		onto.attributes.set(
			name,
			`url(#${this.gradientId(paint, rows, slot.from, tolerance, isUnseen)})`,
		);
	}

	// Paths.

	/**
	 * A path's data and what moves its points: from one keyframe to the next where it keeps its
	 * make, a frame at a time where it doesn't, whichever comes out shorter.
	 */
	private *pathOf(
		track: PathTrack,
		tolerance: number,
		isUnseen: (at: number) => boolean,
		isMarks = false,
	): TWork<IWritten> {
		// Copies are drawn by the one path: it's worked out for the first of them.
		const known = this.drawnPaths.get(track) ?? [];
		this.drawnPaths.set(track, known);
		const same = known.find(
			(one) =>
				one.isMarks === isMarks &&
				one.isUnseen === isUnseen &&
				Math.abs(one.tolerance - tolerance) < tolerance * 0.05,
		);

		if (same) {
			return same.written;
		}

		const written = yield* this.writtenPath(track, tolerance, isUnseen, (make, rows, decimals) => {
			if (isMarks) {
				return marksData(rows, decimals);
			}

			const less = withFewerPoints({ make, rows }, tolerance * LEFT_OUT);

			return pathData(less.make, less.rows, decimals);
		});
		known.push({ isMarks, isUnseen, tolerance, written });

		return written;
	}

	private *writtenPath(
		track: PathTrack,
		tolerance: number,
		isUnseen: (at: number) => boolean,
		dataOf: (make: string, rows: ArrayLike<number>[], decimals: number) => string[],
	): TWork<IWritten> {
		const isMoving = track.runs.length > 1 || !track.runs[0].rows.isStill;
		const decimals = isMoving ? pathDecimalsFor(tolerance) : decimalsFor(tolerance);
		const { from, runs } = track;
		const what = 'animate attributeName="d"';

		if (runs.length === 1) {
			const [{ make, rows }] = runs;
			const written = (all: ArrayLike<number>[]) => dataOf(make, all, decimals);

			return this.fitted(what, rows, from, tolerance * FITTED, isUnseen, written, make);
		}

		const inFrames = (make: string, row: ArrayLike<number>) => dataOf(make, [row], decimals)[0];
		// From one keyframe to the next within each run, held where it jumps to another.
		const joined = this.runsOfPath(track);

		if (!joined) {
			return yield* this.framesOfPath(track, isUnseen, inFrames);
		}

		if (joined.length === 1) {
			const [{ make, rows }] = joined;
			const written = (all: ArrayLike<number>[]) => dataOf(make, all, decimals);

			return this.fitted(what, rows, from, tolerance * FITTED, isUnseen, written, make);
		}

		const gliding = joined.reduce((sum, { rows }) => sum + rows.count - 1, 0);

		if (gliding < (this.moments - from) * LEAST_GLIDING && joined.length > 4) {
			return yield* this.framesOfPath(track, isUnseen, inFrames);
		}

		const keys: ISaid[] = [];
		joined.forEach((run, i) => {
			const next = joined[i + 1];
			const { rows } = run;
			const count = Math.min(rows.stored, next ? next.from - run.from + 1 : rows.stored);
			const said = (moment: number, text: string) => {
				keys.push({ time: this.times[moment], text, curve: null });
			};

			if (rows.isStill || count === 1) {
				const [text] = dataOf(run.make, [rows.row(0)], decimals);
				said(run.from, text);
				said(next ? next.from : this.moments - 1, text);

				return;
			}

			const seen = { size: rows.size, count, data: rows.data };
			const options = {
				times: this.times.subarray(run.from),
				tolerance: tolerance * FITTED,
				isUnseen: (at: number) => isUnseen(run.from + at - from),
				slides: slidesAlong(run.make, seen, tolerance * FITTED),
			};
			const even = evenKeys(seen, options);
			const fitted = (even.length > 3 && looseKeys(seen, options, even.length)) || even;
			const texts = dataOf(
				run.make,
				fitted.map(({ row }) => row),
				decimals,
			);
			fitted.forEach(({ time }, j) => {
				keys.push({ time, text: texts[j], curve: null });
			});

			if (next && run.from + count - 1 < next.from) {
				said(next.from, texts[texts.length - 1]);
			}
		});
		const glided = { first: keys[0].text, motion: this.motion(what, keys) };

		if (glided.motion.length > LONG_MOTION) {
			const stepped = yield* this.framesOfPath(track, isUnseen, inFrames);

			if (stepped.motion.length * WORTH_GLIDING < glided.motion.length) {
				return stepped;
			}
		}

		return glided;
	}

	/** How far a path's points may go in a moment and still be the same points. */
	private reach() {
		return Math.max(this.follower.width, this.follower.height) * MOST_TRAVELED;
	}

	/** A path's runs with those that go on into one another joined; null when it's too much work. */
	private runsOfPath(track: PathTrack) {
		const known = this.pathRuns.get(track);

		if (known) {
			return known;
		}

		if (track.runs.length > 1) {
			const work = joiningWork(track.runs, this.reach());

			if (work > this.joiningLeft) {
				return null;
			}

			this.joiningLeft -= work;
		}

		const joined = joinedRuns(track.runs, this.reach());
		this.pathRuns.set(track, joined);

		return joined;
	}

	/**
	 * A path of many loops as paths of their own, each with keyframes where it needs them. Those
	 * that keep time together are one. Null when that says no less than the one path does.
	 */
	private *loopNodes(
		track: PathTrack,
		tolerance: number,
		isUnseen: (at: number) => boolean,
		apart: TApart,
	): TWork<INode[] | null> {
		const isMoving = track.runs.length > 1 || !track.runs[0].rows.isStill;
		const loops = isMoving ? yield* new LoopFinder(track, this.moments, apart).found() : null;

		if (!loops) {
			return null;
		}

		const nodes: INode[] = [];
		const rest = yield* this.loopsMoved(loops, track.from, tolerance, isUnseen, nodes);
		const together = new Map<string, ILoopTrack[]>();

		for (const [i, loop] of rest.entries()) {
			const key = this.timingOf(loop, tolerance, track.from, isUnseen) ?? `by itself ${i}`;
			yield;
			const known = together.get(key);

			if (known) {
				known.push(loop);
			} else {
				together.set(key, [loop]);
			}
		}

		for (const alike of together.values()) {
			const [{ isThere, path }] = alike;
			const sight = this.sightOf(isThere, 0);
			const isHidden = (at: number) =>
				sight(at + path.from) || isUnseen(at + path.from - track.from);
			const whole = alike.length > 1 ? this.oneTrackOf(alike) : path;
			const { first, motion } = yield* this.pathOf(whole, tolerance, isHidden);
			const drawn = node("path", [["d", first]], [], motion ? [motion] : []);
			this.putPresence(drawn, isThere);
			nodes.push(drawn);
			yield;
		}

		return nodes;
	}

	/** At which moments a loop isn't seen, counted from its own first, as its path's are. */
	private hiddenLoop(
		{ path, isThere }: ILoopTrack,
		from: number,
		isUnseen: (at: number) => boolean,
	) {
		return (at: number) => !isThere[at + path.from] || isUnseen(at + path.from - from);
	}

	/**
	 * Draws the loops that only turn and slide as what they are, together where they go together,
	 * if that says them in less. Gives back the others.
	 */
	private *loopsMoved(
		loops: ILoopTrack[],
		from: number,
		tolerance: number,
		isUnseen: (at: number) => boolean,
		nodes: INode[],
	): TWork<ILoopTrack[]> {
		const bunches: { loops: ILoopTrack[]; move: Rows; isHidden: (at: number) => boolean }[] = [];
		const rest: ILoopTrack[] = [];

		for (const loop of loops) {
			const { path, isThere } = loop;
			const [run] = path.runs;
			const isHidden = this.hiddenLoop(loop, from, isUnseen);
			const move =
				path.runs.length === 1 && !run.rows.isStill && bunches.length < MOST_MOVED
					? moveOfPath(run, tolerance * FITTED, true, isHidden)
					: null;
			yield;

			if (!move) {
				rest.push(loop);
				continue;
			}

			const places = placesOf(stillTrack(path), IDENTITY_ROW, isHidden);
			const bunch = bunches.find(
				(one) =>
					one.loops[0].path.from === path.from &&
					isSameRow(one.loops[0].isThere, isThere) &&
					isSameMove(one.move, move, places, tolerance / 3, isHidden),
			);

			if (bunch) {
				bunch.loops.push(loop);
			} else {
				bunches.push({ loops: [loop], move, isHidden });
			}
		}

		for (const { loops: alike, move, isHidden } of bunches) {
			const whole = this.oneTrackOf(alike);
			const asPath = yield* this.pathOf(whole, tolerance, isHidden);

			// A straight slide is as short as that already.
			if (asPath.motion.length < SHORT_MOTION) {
				rest.push(...alike);
				continue;
			}

			const still = stillTrack(whole);
			const { first } = yield* this.pathOf(still, tolerance, isHidden);
			const drawn = node("path", [["d", first]]);
			this.putPresence(drawn, alike[0].isThere);
			const places = placesOf(still, IDENTITY_ROW, isHidden);
			const moved = yield* this.moved(move, whole.from, places, isHidden, [drawn]);
			const length = moved.reduce((sum, one) => sum + nodeText(one).length, 0);

			if (length < asPath.motion.length + asPath.first.length) {
				nodes.push(...moved);
			} else {
				rest.push(...alike);
			}
		}

		return rest;
	}

	/** When a loop comes, goes and has keyframes; null when it isn't one make all through. */
	private timingOf(
		loop: ILoopTrack,
		tolerance: number,
		from: number,
		isUnseen: (at: number) => boolean,
	): string | null {
		const { path, isThere } = loop;
		const joined = this.runsOfPath(path);

		if (joined?.length !== 1) {
			return null;
		}

		const turns = isThere.reduce<number[]>(
			(all, there, at) => (there === (all.length & 1) ? all : [...all, at]),
			[],
		);
		const [{ make, rows }] = joined;
		const stored = asStored(rows);
		const allowed = tolerance * FITTED;
		const keys = rows.isStill
			? []
			: evenKeys(stored, {
					times: this.times.subarray(path.from),
					tolerance: allowed,
					isUnseen: this.hiddenLoop(loop, from, isUnseen),
					slides: slidesAlong(make, stored, allowed),
				});

		return `${turns.join(" ")}:${keys.map(({ time }) => time).join(" ")}`;
	}

	/** Loops that keep time together, as one path. */
	private oneTrackOf(loops: ILoopTrack[]) {
		const [{ path }] = loops;
		const all = loops.map((loop) => (this.runsOfPath(loop.path) as IPathRun[])[0]);
		const rows = new Rows(all.reduce((sum, run) => sum + run.rows.size, 0));
		const stored = Math.max(...all.map((run) => run.rows.stored));
		const row = new Float64Array(rows.size);

		for (let at = 0; at < stored; at++) {
			let to = 0;

			for (const run of all) {
				row.set(run.rows.row(at), to);
				to += run.rows.size;
			}

			rows.push(row);
		}

		rows.holdTo(this.moments - path.from);
		const one = new PathTrack(path.from);
		one.runs.push({ from: path.from, make: all.map((run) => run.make).join(""), rows });

		return one;
	}

	/** A path that's made of other pieces from one moment to the next, a frame at a time. */
	private *framesOfPath(
		{ runs, from }: PathTrack,
		isUnseen: (at: number) => boolean,
		dataOf: (make: string, row: ArrayLike<number>) => string,
	): TWork<IWritten> {
		const frames: ISaid[] = [];
		let lastRun = -1;
		let lastRow: ArrayLike<number> = [];
		let nth = 0;

		for (let at = from; at < this.moments; at++) {
			while (runs[nth + 1] && runs[nth + 1].from <= at) {
				nth++;
			}

			// On the frames, and wherever it jumps between two.
			const isJump = at > 0 && this.times[at] === this.times[at - 1];

			if (isUnseen(at - from) || !(this.follower.isFrame[at] || isJump || lastRun < 0)) {
				continue;
			}

			const run = runs[nth];
			const row = run.rows.row(at - run.from);

			if (lastRun === nth && isSameRow(lastRow, row)) {
				continue;
			}

			lastRun = nth;
			lastRow = row;
			frames.push({ time: this.times[at], text: dataOf(run.make, row), curve: null });
			yield;
		}

		return frames.length === 0
			? { first: "", motion: "" }
			: {
					first: frames[0].text,
					motion: this.motion('animate attributeName="d"', frames, true),
				};
	}

	/** A slot's path as it's drawn: marks as dots of a line's width where they can be. */
	private *drawnPath(
		slot: ISlot,
		track: PathTrack,
		tolerance: number,
		isUnseen: (at: number) => boolean,
	): TWork<IDrawnPath> {
		const { fill, stroke } = slot.item;
		const isDotted =
			!!fill &&
			!stroke &&
			fill.paint.kind === "solid" &&
			track.runs.every(({ make }) => make === "Dcircle" || make === "Dsquare") &&
			track.runs.every(({ make }) => make === track.runs[0].make);

		if (!isDotted) {
			return { drawn: yield* this.loopedPath(slot, track, tolerance, isUnseen), size: null };
		}

		const isTiled = areTiles(track);
		const isSolid = !!slot.fill && isOpaque(fill?.paint, slot.fill);
		const bunches =
			isTiled && !isSolid
				? null
				: this.bunchNodes(track, tolerance, (row, decimals) => marksData([row], decimals));
		const drawn = yield* this.shorter(bunches, track, tolerance, isUnseen, true);
		// Squares side by side that aren't one path any more close the gap as surfaces do.
		const more = isTiled && drawn.tag === "g" ? SEAM_WIDTH : 0;
		const size = new Rows(1);

		for (const run of track.runs) {
			for (let i = 0; i < run.rows.stored; i++) {
				size.push([run.rows.row(i)[0] + more]);
			}

			size.holdTo(run.from + run.rows.count - track.from);
		}

		drawn.attributes.set("fill", "none");
		drawn.attributes.set("stroke-linecap", track.runs[0].make === "Dcircle" ? "round" : "square");

		return { drawn, size };
	}

	/** Marks that come and go where they are, each bunch that does it together a path of its own. */
	private bunchNodes(
		track: PathTrack,
		tolerance: number,
		dataOf: (row: number[], decimals: number) => string[],
	): INode[] | null {
		const isMoving = track.runs.length > 1 || !track.runs[0].rows.isStill;
		const bunches = isMoving ? markBunchesOf(track, this.moments) : null;

		if (!bunches) {
			return null;
		}

		const [size] = track.runs[0].rows.row(0);

		return bunches.map(({ places, turns }) => {
			const isThere = new Uint8Array(this.moments);

			for (let i = 0; i < turns.length; i += 2) {
				isThere.fill(1, turns[i], turns[i + 1]);
			}

			const [data] = dataOf([size, ...places], pathDecimalsFor(tolerance));
			const drawn = node("path", [["d", data]]);
			this.putPresence(drawn, isThere);

			return drawn;
		});
	}

	/** A path as the parts it was taken apart into, or as it is: whichever says it in less. */
	private *shorter(
		parts: INode[] | null,
		track: PathTrack,
		tolerance: number,
		isUnseen: (at: number) => boolean,
		isMarks = false,
	): TWork<INode> {
		const group = parts && node("g", [], saidOnce(parts));
		const length = group ? nodeText(group).length : Number.POSITIVE_INFINITY;
		const numbers = track.runs.reduce((sum, { rows }) => sum + rows.size * rows.stored, 0);
		const isPlain =
			numbers > QUICK_TO_WRITE &&
			length < numbers * (track.runs.length > 1 ? LESS_THAN_FRAMES : PLAINLY_LESS);

		if (group && isPlain) {
			return group;
		}

		const { first, motion } = yield* this.pathOf(track, tolerance, isUnseen, isMarks);
		const one = node("path", [["d", first]], [], motion ? [motion] : []);

		return group && length < nodeText(one).length ? group : one;
	}

	/** A path as one, or as a group of its loops where that says the same in less. */
	private *loopedPath(
		slot: ISlot,
		track: PathTrack,
		tolerance: number,
		isUnseen: (at: number) => boolean,
	): TWork<INode> {
		// One stroke over another can't be told from the two as one, unless they're see-through:
		// those of one color are drawn solid, and their group is what's see-through.
		const lined = slot.item.stroke?.paint;
		const isStroke =
			!slot.fill && !!slot.stroke && (lined?.kind === "solid" || isOpaque(lined, slot.stroke));
		const isFill = !!slot.fill && !slot.stroke;
		const filled = slot.item.fill;
		const isPlain = !!slot.fill && filled?.isNonzero && isOpaque(filled.paint, slot.fill);
		const apart = isStroke ? "always" : isPlain ? "alike" : "uncrossed";
		let parts = this.takenApart.get(track);

		if (parts === undefined) {
			const { make, rows } = track.runs[0];
			// Marks that aren't dots say their size in the path itself.
			const isMarks = make.startsWith("D") && track.runs.every((run) => run.make === make);
			const hasOneSize = track.runs.every((run) =>
				Array.from({ length: run.rows.stored }, (_, i) => run.rows.row(i)[0]).every(
					(size) => size === rows.row(0)[0],
				),
			);
			parts =
				isMarks && hasOneSize
					? this.bunchNodes(track, tolerance, (row, decimals) => pathData(make, [row], decimals))
					: isStroke || isFill
						? yield* this.loopNodes(track, tolerance, isUnseen, apart)
						: null;
			this.takenApart.set(track, parts);
		}

		return yield* this.shorter(parts, track, tolerance, isUnseen);
	}

	private clipIdOf(track: PathTrack, tolerance: number, isUnseen: (at: number) => boolean) {
		const known = this.clipIds.get(track);

		if (known) {
			return known;
		}

		const { first, motion } = finished(this.pathOf(track, tolerance, isUnseen));
		const id = this.define(
			node("clipPath", [], [node("path", [["d", first]], [], motion ? [motion] : [])]),
		);
		this.clipIds.set(track, id);

		return id;
	}

	// Things drawn.

	/** An item as a unit: what it looks like, and apart from it where it goes. */
	private unitOf(slot: ISlot, frame: Rows | null, isAsked: Uint8Array): IUnit {
		const isSeen = slot.shown.asked(this.moments);
		const isUnseen = this.sightOf(isSeen, slot.from);
		const page = frame ? inFrame(slot.matrix, frame, slot.from) : slot.matrix;
		let growth = 0;

		for (let at = 0; at < page.stored; at++) {
			if (!isUnseen(at) || page.isStill) {
				growth = Math.max(growth, mostScaleOf(page.row(at)));
			}
		}

		const tolerance = this.tolerance / Math.max(growth, 1e-3);
		// A path whose points all go the same way is one that's moved, and says no more than that.
		const [run] = slot.path.runs;
		const { fill, stroke } = slot.item;
		const isPlain = !slot.clip && (!fill || fill.paint.kind === "solid");
		const geometry =
			slot.path.runs.length === 1 && !run.rows.isStill && isPlain
				? moveOfPath(run, tolerance * FITTED, !!stroke, isUnseen)
				: null;
		const whole = bothMoves(page, geometry);
		const move = whole.isStill ? null : fromFirst(whole);
		const hasMove = whole.isStill || move !== null;
		const path = geometry && hasMove ? stillTrack(slot.path) : slot.path;
		const still = hasMove ? page.row(0).slice() : null;
		const places = placesOf(path, still ?? IDENTITY_ROW, isUnseen);
		const reach = (slot.line?.row(0)[0] ?? 0) / 2;

		return {
			move,
			from: slot.from,
			places: reach > 0 ? widened(places, reach * growth) : places,
			isSeen,
			staysOut: false,
			build: () =>
				this.drawnSlot(slot, path, still ?? page, places, tolerance, isUnseen, (holder) =>
					this.putPresence(holder, isSeen, isAsked),
				),
		};
	}

	private *drawnSlot(
		slot: ISlot,
		path: PathTrack,
		/** Where it is from its own space: for good, or at every moment. */
		where: TNumbers | Rows,
		places: TVec[],
		tolerance: number,
		isUnseen: (at: number) => boolean,
		hideUnseen: (holder: INode) => void,
	): TWork<INode[]> {
		yield;
		this.builtCount++;
		const drawn = yield* this.itemNodes(slot, path, tolerance, isUnseen);
		const [only] = drawn;
		const holder = drawn.length === 1 ? only : node("g", [], drawn);
		hideUnseen(holder);

		if (!(where instanceof Rows)) {
			const text = matrixText(where, this.tolerance, places);

			if (text) {
				holder.attributes.set("transform", text);
			}

			return [holder];
		}

		// It starts out with no size at all: from its own space to the page at every moment.
		const own = placesOf(path, IDENTITY_ROW, isUnseen);

		return yield* this.moved(where, slot.from, own, isUnseen, [holder]);
	}

	private *itemNodes(
		slot: ISlot,
		track: PathTrack,
		tolerance: number,
		isUnseen: (at: number) => boolean,
	): TWork<INode[]> {
		const { fill, stroke } = slot.item;

		if (fill?.paint.kind === "conic" && !stroke && slot.fill) {
			return this.wedges(slot, fill.paint, track, tolerance, isUnseen);
		}

		const { drawn, size } = yield* this.drawnPath(slot, track, tolerance, isUnseen);

		if (fill && slot.fill) {
			if (size) {
				this.putPaint(drawn, "stroke", fill.paint, slot.fill, slot, tolerance, isUnseen);
				this.putNumber(drawn, "stroke-width", size, slot.from, tolerance, isUnseen, "1");
			} else if (hasSeam(slot.item)) {
				// A hairline of the fill's own color closes the gaps between surfaces that share an
				// edge: both are the color the path says, once.
				this.putColor(drawn, "color", "opacity", slot.fill, slot.from, [0, 1, 2, 3], isUnseen);

				for (const [name, value] of SEAM) {
					drawn.attributes.set(name, value);
				}
			} else {
				this.putPaint(drawn, "fill", fill.paint, slot.fill, slot, tolerance, isUnseen);
			}

			if (fill.isNonzero && !size) {
				drawn.attributes.set("fill-rule", "nonzero");
			}
		} else {
			drawn.attributes.set("fill", "none");
		}

		if (stroke && slot.stroke && slot.line) {
			this.putPaint(drawn, "stroke", stroke.paint, slot.stroke, slot, tolerance, isUnseen);

			if (drawn.tag === "g") {
				fadeAsOne(drawn);
			}

			this.putNumber(
				drawn,
				"stroke-width",
				columnsOf(slot.line, [0]),
				slot.from,
				tolerance,
				isUnseen,
				"1",
			);

			if (stroke.cap !== "butt") {
				drawn.attributes.set("stroke-linecap", stroke.cap);
			}

			if (stroke.join === "miter") {
				drawn.attributes.set("stroke-miterlimit", String(MITER_LIMIT));
			} else {
				drawn.attributes.set("stroke-linejoin", stroke.join);
			}

			if (stroke.dash) {
				this.putDash(drawn, slot, slot.line, tolerance, isUnseen);
			}

			if (hasRows(slot.item)) {
				// Rows that move are paths of their own: with smooth edges, what's under them would show
				// between one and the next wherever the picture isn't shown at its own size.
				drawn.attributes.set("shape-rendering", "crispEdges");
			}
		}

		if (slot.clip) {
			drawn.attributes.set("clip-path", `url(#${this.clipIdOf(slot.clip, tolerance, isUnseen)})`);
		}

		return [drawn];
	}

	private putDash(
		onto: INode,
		slot: ISlot,
		line: Rows,
		tolerance: number,
		isUnseen: (at: number) => boolean,
	) {
		// Finer than the rest: a dash is a hair off again at every one after it.
		const { first, motion } = this.fitted(
			'animate attributeName="stroke-dasharray"',
			columnsOf(line, [1, 2]),
			slot.from,
			tolerance / 20,
			isUnseen,
			(all) => all.map((row) => `${numberOf(row[0], 3)} ${numberOf(row[1], 3)}`),
		);
		onto.attributes.set("stroke-dasharray", first);

		if (motion) {
			onto.motions.push(motion);
		}

		this.putNumber(
			onto,
			"stroke-dashoffset",
			columnsOf(line, [3]),
			slot.from,
			tolerance,
			isUnseen,
			"0",
		);
	}

	/**
	 * A path filled with a conic gradient, which SVG doesn't have: wedges of one color each,
	 * clipped to the path and drawn with crisp edges so no hairline shows between two of them.
	 */
	private wedges(
		slot: ISlot,
		paint: Extract<TResolvedPaint, { kind: "conic" }>,
		track: PathTrack,
		tolerance: number,
		isUnseen: (at: number) => boolean,
	): INode[] {
		const rows = slot.fill as Rows;
		const slots: ISlot[] = [];

		for (let at = 0; at < rows.stored; at++) {
			const row = rows.row(at);
			const stops = paint.stops.map((_, i) => {
				const [offset, r, g, b, a] = row.subarray(4 + i * 5, 9 + i * 5);

				return { offset, color: toHex({ r, g, b, a }) };
			});
			const [cx, cy, angle, far] = row;
			conicWedges({ kind: "conic", cx, cy, angle, far, stops }).forEach((wedge, i) => {
				slots[i] ??= {
					...slot,
					look: "s",
					item: {
						path: wedge.path,
						matrix: [1, 0, 0, 1, 0, 0],
						fill: { paint: { kind: "solid", color: wedge.color }, hasSeam: false },
					},
					path: new PathTrack(slot.from),
					clip: null,
					matrix: new Rows(6),
					fill: new Rows(4),
					stroke: null,
					line: null,
				};
				const one = slots[i];
				one.path.putPath(wedge.path, slot.from + at);
				one.matrix.push(IDENTITY_ROW);
				one.fill?.push(colorRowOf(wedge.color));
			});
		}

		for (const one of slots) {
			one.path.end(this.moments);
			one.matrix.holdTo(rows.count);
			one.fill?.holdTo(rows.count);
		}

		const isAsked = slot.shown.asked(this.moments);
		const inside = finished(
			this.allMoved(this.runsOf(slots.map((one) => this.unitOf(one, null, isAsked)))),
		);
		const clipped = node(
			"g",
			[
				["clip-path", `url(#${this.clipIdOf(track, tolerance, isUnseen)})`],
				["shape-rendering", "crispEdges"],
			],
			saidOnce(inside),
		);

		return slot.clip
			? [
					node(
						"g",
						[["clip-path", `url(#${this.clipIdOf(slot.clip, tolerance, isUnseen)})`]],
						[clipped],
					),
				]
			: [clipped];
	}

	// Moves.

	/** Units next to each other that move alike, as runs. */
	private runsOf(units: IUnit[]): IUnit[][] {
		const runs: IUnit[][] = [];

		for (const unit of units) {
			const run = runs[runs.length - 1];
			const lead = run?.[0];

			if (
				lead &&
				!lead.staysOut &&
				!unit.staysOut &&
				(lead.move && unit.move
					? lead.from === unit.from &&
						isSameMove(
							lead.move,
							unit.move,
							unit.places,
							this.tolerance / 3,
							(at) => !unit.isSeen[at + unit.from],
						)
					: lead.move === unit.move)
			) {
				run.push(unit);
			} else {
				runs.push([unit]);
			}
		}

		return runs;
	}

	private *allBuilt(units: IUnit[]): TWork<INode[]> {
		const all: INode[] = [];

		for (const unit of units) {
			all.push(...(yield* unit.build()));
		}

		return all;
	}

	private *allMoved(runs: IUnit[][]): TWork<INode[]> {
		const all: INode[] = [];

		for (const run of runs) {
			all.push(...(yield* this.movedTogether(run)));
		}

		return all;
	}

	private *movedTogether(run: IUnit[]): TWork<INode[]> {
		const [{ move, from }] = run;
		const inside = saidOnce(yield* this.allBuilt(run));

		if (!move) {
			return inside;
		}

		const isUnseen = (at: number) => run.every((unit) => !unit.isSeen[at + from]);

		return yield* this.moved(
			move,
			from,
			run.flatMap((unit) => unit.places),
			isUnseen,
			inside,
		);
	}

	/** What's drawn, in as many groups as it takes to put it where a move does. */
	private *moved(
		move: Rows,
		from: number,
		places: TVec[],
		isUnseen: (at: number) => boolean,
		inside: INode[],
	): TWork<INode[]> {
		const decimals = decimalsFor(this.tolerance);
		const turn = takenApart(move, isUnseen, decimals);
		const { pivot } = turn;
		const [px, py] = pivot;
		let most = 0;

		for (let at = 0; at < turn.sizes.stored; at++) {
			if (!isUnseen(at) || turn.sizes.isStill) {
				most = Math.max(most, ...turn.sizes.row(at).map(Math.abs));
			}
		}

		const reach = Math.max(...places.map(([x, y]) => Math.hypot(x - px, y - py)), 1);
		const times = { times: this.times, isUnseen };
		const grows = !isStillAt(turn.sizes, 1, {
			...times,
			tolerance: (this.tolerance * 0.2) / reach,
		});
		const angleTolerance =
			((this.tolerance * (grows ? 0.35 : 0.45)) / (reach * most)) * (180 / Math.PI);
		const turns = !isStillAt(turn.angles, 0, { ...times, tolerance: angleTolerance });
		const leans =
			turn.leans && !isStillAt(turn.leans, 0, { ...times, tolerance: angleTolerance })
				? turn.leans
				: null;
		// Round the pivot: what's inside is drawn from there, where a size or a lean needs it.
		const isFromPivot = grows || leans !== null;
		const pairText = (pair: ArrayLike<number>, digits: number) =>
			`${numberOf(pair[0], digits)} ${numberOf(pair[1], digits)}`;
		const angleDecimals = decimalsFor(angleTolerance);
		const center = isFromPivot || (px === 0 && py === 0) ? "" : ` ${pairText(pivot, decimals)}`;
		const ways: {
			type: string;
			usual: string;
			rows: Rows;
			tolerance: number;
			textOf: (row: ArrayLike<number>) => string;
		}[] = [];
		ways.push({
			type: "translate",
			usual: "0 0",
			rows: isFromPivot ? shifted(turn.places, pivot) : turn.places,
			tolerance: this.tolerance * (turns || grows || leans ? 0.45 : 0.7),
			textOf: (row) => pairText(row, decimals),
		});

		if (turns) {
			ways.push({
				type: "rotate",
				usual: `0${center}`,
				rows: turn.angles,
				tolerance: angleTolerance,
				textOf: (row) => `${numberOf(row[0], angleDecimals)}${center}`,
			});
		}

		if (leans) {
			ways.push({
				type: "skewX",
				usual: "0",
				rows: leans,
				tolerance: angleTolerance,
				textOf: (row) => numberOf(row[0], angleDecimals),
			});
		}

		if (grows) {
			const allowed = (this.tolerance * 0.35) / reach;
			const digits = decimalsFor(allowed);
			const isEven = everyRow(turn.sizes, (row) => Math.abs(row[0] - row[1]) < allowed / 4);
			ways.push({
				type: "scale",
				usual: "1",
				rows: turn.sizes,
				tolerance: allowed,
				textOf: (row) => (isEven ? numberOf(row[0], digits) : pairText(row, digits)),
			});
		}

		const steps: { type: string; usual: string; first: string; motion: string }[] = [];

		for (const { type, usual, rows, tolerance, textOf } of ways) {
			const what = `animateTransform attributeName="transform" type="${type}"`;
			const said = this.fitted(what, rows, from, tolerance, isUnseen, (all) => all.map(textOf));
			steps.push({ type, usual, ...said });
			yield;
		}

		let drawn = inside;

		if (isFromPivot && (px !== 0 || py !== 0)) {
			drawn = [node("g", [["transform", `translate(${pairText([-px, -py], decimals)})`]], inside)];
		}

		return steps
			.filter(({ motion, first, usual }) => motion || first !== usual)
			.reduceRight(
				(within, { type, usual, first, motion }) => [
					node(
						"g",
						first === usual ? [] : [["transform", `${type}(${first})`]],
						within,
						motion ? [motion] : [],
					),
				],
				drawn,
			);
	}

	// Shapes, and the groups they're drawn in.

	/** The shapes in order, neighbors in a group that fades or blends as one taken together. */
	private partsOf(groups: IGroupTrack[], depth: number) {
		const parts: { count: number; make: () => IUnit[] }[] = [];

		for (let at = 0; at < groups.length; ) {
			const id = groups[at].layerIds[depth];

			if (id === undefined) {
				const group = groups[at];
				parts.push({ count: group.slots.length, make: () => this.unitsOfGroup(group) });
				at++;
				continue;
			}

			let end = at + 1;

			while (end < groups.length && groups[end].layerIds[depth] === id) {
				end++;
			}

			const within = groups.slice(at, end);
			const count = within.reduce((sum, group) => sum + group.slots.length, 0);
			parts.push({ count, make: () => [this.unitOfLayer(id, within, depth)] });
			at = end;
		}

		return parts;
	}

	private unitOfLayer(id: string, groups: IGroupTrack[], depth: number): IUnit {
		const layer = this.follower.layers.get(id);
		const units = this.partsOf(groups, depth + 1).flatMap((part) => part.make());
		const isSeen = new Uint8Array(this.moments);

		for (const group of groups) {
			group.shown.asked(this.moments).forEach((one, at) => {
				isSeen[at] |= one;
			});
		}

		const opacity = new Rows(1);

		for (let at = 0; at < this.moments; at++) {
			// Nothing of it is drawn when it has faded out, and nothing is said of it when it's whole.
			opacity.push([layer?.opacity[at] ?? (isSeen[at] ? 1 : 0)]);
		}

		const runs = this.runsOf(units);
		// What it does to all that's in it, it does where it is on the page.
		const staysPut =
			layer !== undefined &&
			(layer.blend !== "normal" ||
				layer.clips.length > 0 ||
				layer.prints.length > 0 ||
				!everyRow(layer.blur, (row) => row[0] === 0));
		// A group that all moves as one can be moved with its neighbors.
		const isOne = runs.length === 1 && !staysPut && runs[0].every((unit) => !unit.staysOut);

		return {
			move: isOne ? runs[0][0].move : null,
			from: isOne ? runs[0][0].from : 0,
			places: units.flatMap((unit) => unit.places),
			isSeen,
			staysOut: staysPut,
			build: () => this.drawnLayer(runs, isOne, opacity, isSeen, staysPut ? layer : null),
		};
	}

	private *drawnLayer(
		runs: IUnit[][],
		isOne: boolean,
		opacity: Rows,
		isSeen: Uint8Array,
		/** What's done to it as one, where that's more than fading. */
		layer: ILayerTrack | null,
	): TWork<INode[]> {
		const inside = saidOnce(yield* isOne ? this.allBuilt(runs[0]) : this.allMoved(runs));
		const held = (what: INode[]) => {
			const holder = node("g", [], what);
			this.putNumber(holder, "opacity", opacity, 0, SHARE_TOLERANCE, () => false, "1");

			return holder;
		};

		if (!layer) {
			return [held(inside)];
		}

		const { from, blend, blur, clips, prints } = layer;
		const isUnseen = this.sightOf(isSeen, from);
		// Its clip is on the very group that blends: one around it would leave nothing to blend with.
		const [cut, ...cuts] = clips.map(
			(clip) => `url(#${this.clipIdOf(clip, this.tolerance, isUnseen)})`,
		);
		const drawn = (what: INode[]) => {
			const holder = held(
				cuts.reduce((within, by) => [node("g", [["clip-path", by]], within)], what),
			);

			if (blend !== "normal") {
				// A group that blends is kept apart from the page first, so only the whole of it does.
				holder.attributes.set("style", `mix-blend-mode:${BLEND_CSS[blend]};isolation:isolate`);
			}

			if (!everyRow(blur, (row) => row[0] === 0)) {
				holder.attributes.set("filter", `url(#${this.blurId(blur, from, isUnseen)})`);
			}

			if (cut) {
				holder.attributes.set("clip-path", cut);
			}

			return holder;
		};

		if (prints.length === 0) {
			return [drawn(inside)];
		}

		// The picture is written once, and each print of it refers to that. One that moves is written
		// out in each: referred to, a group with something moving in it now and then stands still in
		// Safari, from when the file is opened, and the prints of it come apart.
		const moving = movingOnes([...this.definitions.values()].map((one) => one.node));
		const picture = inside.some((one) => isMoving(one, moving))
			? null
			: this.define(node("g", [], inside));
		const { width, height } = this.follower;
		const corners: TVec[] = [
			[0, 0],
			[width, 0],
			[width, height],
			[0, height],
		];
		const all: INode[] = [];

		for (const { matrix, curves } of prints) {
			// The filter isn't on what refers to the picture: moved by itself, that stops at a moment in Safari.
			const print = node(
				"g",
				[["filter", `url(#${this.curvesId(curves, from, isUnseen)})`]],
				picture ? [node("use", [["href", `#${picture}`]])] : structuredClone(inside),
			);

			if (matrix.isStill) {
				const place = matrixText(matrix.row(0), this.tolerance, corners);

				if (place) {
					print.attributes.set("transform", place);
				}
			}

			all.push(
				drawn(
					matrix.isStill ? [print] : yield* this.moved(matrix, from, corners, isUnseen, [print]),
				),
			);
		}

		return all;
	}

	/** A filter for the whole page and so far past its edges. */
	private filterId(reach: number, pieces: INode[]) {
		const { width, height } = this.follower;
		const n = (value: number) => numberOf(value, 1);

		return this.define(
			node(
				"filter",
				[
					["filterUnits", "userSpaceOnUse"],
					["x", n(-reach)],
					["y", n(-reach)],
					["width", n(width + reach * 2)],
					["height", n(height + reach * 2)],
					["color-interpolation-filters", "sRGB"],
				],
				pieces,
			),
		);
	}

	/** What blurs by half of a radius, as a glow and a group drawn as one say theirs. */
	private blurOf(radii: Rows, from: number, isUnseen: (at: number) => boolean) {
		const widest = largestOf(radii);
		const blur = node("feGaussianBlur");
		const half = eachRow(radii, 1, ([radius]) => [radius / 2]);
		this.putNumber(blur, "stdDeviation", half, from, Math.max(widest / 200, 0.01), isUnseen);

		return { blur, widest };
	}

	private blurId(radii: Rows, from: number, isUnseen: (at: number) => boolean) {
		const { blur, widest } = this.blurOf(radii, from, isUnseen);

		return this.filterId(widest * 2, [blur]);
	}

	/** What brings a print's colors out: a curve each for red, green and blue. */
	private curvesId(curves: Rows[], from: number, isUnseen: (at: number) => boolean) {
		const { width, height } = this.follower;
		const channels = curves.map((rows, i) => {
			const { first, motion } = this.fitted(
				'animate attributeName="tableValues"',
				rows,
				from,
				SHARE_TOLERANCE,
				isUnseen,
				(all) => all.map((row) => Array.from(row, (value) => numberOf(value, 3)).join(" ")),
			);

			return node(
				`feFunc${"RGB"[i]}`,
				[
					["type", "table"],
					["tableValues", first],
				],
				[],
				motion ? [motion] : [],
			);
		});

		// A tenth of the picture past its edges, for what's printed out of place.
		return this.filterId(Math.max(width, height) * 0.1, [
			node("feComponentTransfer", [], channels),
		]);
	}

	/** A shape: its items as they are where nothing's done to it as a whole, else a group round them. */
	private unitsOfGroup(group: IGroupTrack): IUnit[] {
		const isSeen = group.shown.asked(this.moments);
		const isUnseen = this.sightOf(isSeen, group.from);
		const always = new Uint8Array(this.moments).fill(1);
		const isWhole = group.opacity.isStill && group.opacity.row(0)[0] >= 1;

		if (isWhole && !group.glow && group.blend === "normal" && group.clips.length === 0) {
			return group.slots.map((slot) => this.unitOf(slot, null, always));
		}

		// What a mask cuts off moves with the mask, where the mask keeps its shape.
		const [clip] = group.clips;
		const clipMove =
			clip && clip.runs.length === 1 && !clip.runs[0].rows.isStill && !group.glow
				? moveOfPath(clip.runs[0], this.tolerance * 0.3, false, isUnseen)
				: null;
		const frame =
			clipMove && group.clips.every((one) => one === clip) && group.blend === "normal"
				? clipMove
				: null;
		const units = group.slots.map((slot) => this.unitOf(slot, frame, isSeen));
		const runs = this.runsOf(units);
		const isOne = runs.length === 1 && !group.glow && group.clips.length === 0;
		const isAlone = group.blend !== "normal";

		return [
			{
				move: frame ?? (isOne && !isAlone ? runs[0][0].move : null),
				from: isOne ? runs[0][0].from : group.from,
				places: units.flatMap((unit) => unit.places),
				isSeen,
				staysOut: isAlone,
				build: () => this.drawnGroup(group, runs, isOne && !isAlone, frame !== null, isSeen),
			},
		];
	}

	private *drawnGroup(
		group: IGroupTrack,
		runs: IUnit[][],
		/** All of it goes where whatever holds it takes it. */
		isOne: boolean,
		/** So do its masks. */
		isFramed: boolean,
		isSeen: Uint8Array,
	): TWork<INode[]> {
		const isUnseen = this.sightOf(isSeen, group.from);
		const inside = yield* isOne ? this.allBuilt(runs[0]) : this.allMoved(runs);
		let holder = node("g", [], saidOnce(inside));
		this.putFade(holder, group, isSeen);

		if (group.glow) {
			holder.attributes.set("filter", `url(#${this.glowId(group, group.glow, isUnseen)})`);
		}

		// Masks go around the whole of it, so its glow is cut off with it.
		for (const one of new Set(group.clips)) {
			const track = isFramed ? stillTrack(one) : one;
			const id = this.clipIdOf(track, this.tolerance, isUnseen);
			holder = node("g", [["clip-path", `url(#${id})`]], [holder]);
		}

		// The outermost blends: a mask around it would leave it nothing to blend with.
		if (group.blend !== "normal") {
			holder.attributes.set("style", `mix-blend-mode:${BLEND_CSS[group.blend]}`);
		}

		return [holder];
	}

	/** How much of a shape shows. One that fades out altogether isn't drawn at all then. */
	private putFade(onto: INode, group: IGroupTrack, isSeen: Uint8Array) {
		if (group.glow) {
			// A shape that glows fades in its filter.
			this.putPresence(onto, isSeen);

			return;
		}

		if (group.opacity.isStill) {
			this.putNumber(onto, "opacity", group.opacity, group.from, SHARE_TOLERANCE, () => false, "1");
			this.putPresence(onto, isSeen);

			return;
		}

		const opacity = new Rows(1);

		for (let at = 0; at < this.moments; at++) {
			opacity.push([isSeen[at] ? group.opacity.row(at - group.from)[0] : 0]);
		}

		this.putNumber(onto, "opacity", opacity, 0, SHARE_TOLERANCE, () => false, "1");
	}

	/**
	 * A glow as the canvas draws it: as many times over as it's strong, then the shape over it, each
	 * as see-through as the shape. Fading the two as one would show less of both.
	 */
	private glowId(group: IGroupTrack, glow: Rows, isUnseen: (at: number) => boolean) {
		const { from, opacity } = group;
		const { blur, widest } = this.blurOf(columnsOf(glow, [4]), from, isUnseen);
		blur.attributes = new Map([["in", "SourceGraphic"], ...blur.attributes, ["result", "blur"]]);
		const pieces = [blur];

		if (group.hasGlowColor) {
			const flood = node("feFlood");
			this.putColor(flood, "flood-color", "flood-opacity", glow, from, [0, 1, 2, 3], isUnseen);
			pieces.push(
				flood,
				node("feComposite", [
					["in2", "blur"],
					["operator", "in"],
					["result", "blur"],
				]),
			);
		}

		const merged: string[] = [];
		const addFaded = (source: string, name: string, shares: Rows) => {
			const share = node("feFuncA", [["type", "linear"]]);
			this.putNumber(share, "slope", shares, from, SHARE_TOLERANCE, isUnseen);
			const faded: [string, string][] = [
				["in", source],
				["result", name],
			];
			pieces.push(node("feComponentTransfer", faded, [share]));
			merged.push(name);
		};
		// How much of it there is in all, moment by moment, and the first or the next whole one's part.
		const stored = Math.max(glow.stored, opacity.stored);
		const partOf = (nth: number) => {
			const shares = new Rows(1);

			for (let at = 0; at < stored; at++) {
				const whole = glow.row(at)[5] * opacity.row(at)[0];
				shares.push([Math.min(Math.max(whole - nth, 0), 1)]);
			}

			shares.holdTo(glow.count);

			return shares;
		};

		for (let nth = 0; ; nth++) {
			const shares = partOf(nth);

			if (largestOf(shares) <= LEAST_GLOW) {
				break;
			}

			addFaded("blur", `glow${nth}`, shares);
		}

		if (everyRow(opacity, (row) => row[0] >= 1)) {
			merged.push("SourceGraphic");
		} else {
			addFaded("SourceGraphic", "own", opacity);
		}

		const names = merged.map((name) => node("feMergeNode", [["in", name]]));

		return this.filterId(widest * 3, [...pieces, node("feMerge", [], names)]);
	}
}

/** So little of a glow isn't seen. */
const LEAST_GLOW = 0.01;

/** Of a path's allowance, how far off it may be for leaving points out. */
const LEFT_OUT = 0.4;

/**
 * How many ways of matching pieces may be weighed up in all, over every change of every path's
 * make: past that it takes many seconds, and paths are drawn frame by frame instead.
 */
const MOST_JOINING = 400_000_000;

/** Past so many ways of going, a path's loops aren't looked at for turning and sliding. */
const MOST_MOVED = 100;

/** Keyframes of a path as short as this are left as they are. */
const SHORT_MOTION = 300;

/** A path of so few numbers, over all its moments, is written both ways to see. */
const QUICK_TO_WRITE = 200_000;

/** So few characters for each of a path's numbers at every moment, and nothing says it shorter. */
const PLAINLY_LESS = 0.4;

/** The same for one that's likely to be drawn frame by frame: two characters each at the least. */
const LESS_THAN_FRAMES = 1.5;

/**
 * How many numbers, over all their moments, keyframes of every kind are tried for: some seconds'
 * work. What's left after that is said by straight ones, which are quick to find.
 */
const MOST_FITTED = 40_000_000;

/** A path that jumps for more than the rest of its moments has no motion to speak of. */
const LEAST_GLIDING = 0.5;

/** A path's motion longer than this is written frame by frame too, to see if that's shorter. */
const LONG_MOTION = 40_000;

/** How many times longer than frame by frame it may be, for gliding. */
const WORTH_GLIDING = 2;

/** How far a path's points may go in a moment and still be the same path's, by the picture's size. */
const MOST_TRAVELED = 0.08;

/** How far something goes between two moments, in tolerances, before it can be a jump. */
const LEAST_JUMP = 40;

/** How wide the hairline is that closes the gap between two surfaces, in px. */
const SEAM_WIDTH = 0.4;

/** What a surface with a hairline round it is painted with: its own color, both. */
const SEAM: [string, string][] = [
	["fill", "currentColor"],
	["stroke", "currentColor"],
	["stroke-width", numberOf(SEAM_WIDTH)],
	["stroke-linejoin", "round"],
];

const escapeText = (text: string) =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const colorRowOf = (color: string) => {
	const value = Number.parseInt(color.slice(1).padEnd(8, "f"), 16);

	return [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, (value & 255) / 255];
};

const everyRow = (rows: Rows, holds: (row: ArrayLike<number>) => boolean) => {
	for (let at = 0; at < rows.stored; at++) {
		if (!holds(rows.row(at))) {
			return false;
		}
	}

	return true;
};

/** The largest there is in rows of one number. */
const largestOf = (rows: Rows) => {
	let most = Number.NEGATIVE_INFINITY;

	for (let at = 0; at < rows.stored; at++) {
		most = Math.max(most, rows.row(at)[0]);
	}

	return most;
};

/** Whether rows stay at a value all along, as near as can be seen. */
const isStillAt = (
	rows: Rows,
	value: number,
	{ tolerance, isUnseen }: { tolerance: number; isUnseen: (at: number) => boolean },
) => {
	for (let at = 0; at < rows.stored; at++) {
		if (
			!(isUnseen(at) && !rows.isStill) &&
			rows.row(at).some((one) => Math.abs(one - value) > tolerance)
		) {
			return false;
		}
	}

	return true;
};

const shifted = (rows: Rows, [dx, dy]: TVec) => eachRow(rows, 2, ([x, y]) => [x + dx, y + dy]);

/** Where things go as seen from something that moves itself. */
const inFrame = (matrices: Rows, frame: Rows, from: number) => {
	const seen = new Rows(6);

	for (let at = 0; at < Math.max(matrices.stored, frame.stored - from); at++) {
		const back = invert(frame.row(at + from) as unknown as TMatrix);
		seen.push(multiply(back, matrices.row(at) as unknown as TMatrix));
	}

	seen.holdTo(matrices.count);

	return seen;
};

/** A path as it is at its first moment, for good. */
/** Lines that are see-through, see-through as a group: where two cross, it shows no more. */
const fadeAsOne = (group: INode) => {
	const share = group.attributes.get("stroke-opacity");

	if (share !== undefined) {
		group.attributes.delete("stroke-opacity");
		group.attributes.set("opacity", share);
	}

	group.motions = group.motions.map((motion) =>
		motion.replace('attributeName="stroke-opacity"', 'attributeName="opacity"'),
	);
};

/** Whether a paint hides whatever is under it, all along. */
const isOpaque = (paint: TResolvedPaint | undefined, rows: Rows) => {
	const first = paint?.kind === "solid" ? 3 : paint?.kind === "linear" ? 8 : 7;

	if (paint?.kind !== "solid" && paint?.kind !== "linear" && paint?.kind !== "radial") {
		return false;
	}

	for (let at = 0; at < rows.stored; at++) {
		const row = rows.row(at);

		for (let i = first; i < row.length; i += 5) {
			if (row[i] < 0.999) {
				return false;
			}
		}
	}

	return true;
};

const stillTrack = (track: PathTrack) => {
	const [{ make, rows }] = track.runs;
	const still = new PathTrack(track.from);
	const only = new Rows(rows.size);
	only.push(rows.row(0));
	only.holdTo(rows.count);
	still.runs.push({ from: track.from, make, rows: only });

	return still;
};

/** The corners of the box a path is in at any moment, through a matrix. */
const placesOf = (
	track: PathTrack,
	matrix: ArrayLike<number>,
	isUnseen: (at: number) => boolean,
): TVec[] => {
	let [minX, minY, maxX, maxY] = [
		Number.POSITIVE_INFINITY,
		Number.POSITIVE_INFINITY,
		Number.NEGATIVE_INFINITY,
		Number.NEGATIVE_INFINITY,
	];

	for (const { from, make, rows } of track.runs) {
		for (let i = 0; i < rows.stored; i++) {
			if (!isUnseen(from + i - track.from) || rows.isStill) {
				const box = boxOfShot({ make, row: rows.row(i) });
				minX = Math.min(minX, box.minX);
				minY = Math.min(minY, box.minY);
				maxX = Math.max(maxX, box.maxX);
				maxY = Math.max(maxY, box.maxY);
			}
		}
	}

	if (minX > maxX) {
		return [];
	}

	const [a, b, c, d, e, f] = Array.from(matrix);

	return [
		[minX, minY],
		[maxX, minY],
		[maxX, maxY],
		[minX, maxY],
	].map(([x, y]): TVec => [a * x + c * y + e, b * x + d * y + f]);
};

const widened = (places: TVec[], by: number): TVec[] => {
	const [xs, ys] = [places.map(([x]) => x), places.map(([, y]) => y)];
	const [left, right] = [Math.min(...xs) - by, Math.max(...xs) + by];
	const [top, bottom] = [Math.min(...ys) - by, Math.max(...ys) + by];

	return places.length === 0
		? []
		: [
				[left, top],
				[right, top],
				[right, bottom],
				[left, bottom],
			];
};

/** A matrix in as few letters as it takes to put these places where it does; "" for none at all. */
const matrixText = (matrix: ArrayLike<number>, tolerance: number, places: TVec[]) => {
	const [a, b, c, d, e, f] = Array.from(matrix);
	const decimals = decimalsFor(tolerance) + 1;
	// Seen from its own space: how far out what's drawn is there.
	const back = invert([a, b, c, d, e, f]);
	const reach = Math.max(
		1,
		...places.map(([x, y]) =>
			Math.hypot(back[0] * x + back[2] * y + back[4], back[1] * x + back[3] * y + back[5]),
		),
	);
	const digits = Math.min(decimalsFor((tolerance * 0.2) / reach), 7);
	const [sa, sb, sc, sd] = [a, b, c, d].map((one) => numberOf(one, digits));
	const [se, sf] = [e, f].map((one) => numberOf(one, decimals));

	if (sb === "0" && sc === "0" && sa === "1" && sd === "1") {
		return se === "0" && sf === "0" ? "" : `translate(${se} ${sf})`;
	}

	return `matrix(${[sa, sb, sc, sd, se, sf].join(" ")})`;
};
