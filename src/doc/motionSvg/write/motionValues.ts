import { type TEaseCurve } from "#/doc/schema/animation";
import { shortColor } from "#/doc/svg/compact/shortLook";
import { numberOf } from "#/doc/svg/compact/shortPaths";
import { toHex } from "#/lib/color";
import { hashToUnit } from "#/lib/math";

import { easedKeys, evenKeys, evenlySpacedKeys, type IKey, isStill, looseKeys } from "../fit";
import { type Follower } from "../follow";
import { type INode, node, nodeText } from "../nodes";
import { slidesAlong } from "../outline";
import { eachRow, type IPathRun, type ISlot, PathTrack, Rows } from "../tracks";

import { COLOR_TOLERANCE, decimalsFor, FITTED, SHARE_TOLERANCE, toleranceFor } from "./precision";
import {
	asStored,
	columnsOf,
	type IKnownPath,
	type IMotionSvgOptions,
	type ISaid,
	type ITimed,
	type IWritten,
	largestOf,
} from "./written";

/** What moves, written as attributes and animations: numbers, colors, and whether a thing is there. */
export class MotionValues {
	protected readonly follower: Follower;

	protected readonly times: Float64Array;

	protected readonly moments: number;

	protected readonly tolerance: number;

	protected readonly playback: "loop" | "backAndForth" | "once";

	protected readonly timing: string;

	protected readonly timeDecimals: number;

	protected readonly options: IMotionSvgOptions;

	protected readonly definitions = new Map<string, { id: string; node: INode }>();

	protected readonly sights = new Map<string, (at: number) => boolean>();

	protected readonly drawnPaths = new Map<PathTrack, IKnownPath[]>();

	protected readonly takenApart = new Map<PathTrack, INode[] | null>();

	protected readonly pathRuns = new Map<PathTrack, IPathRun[]>();

	protected readonly clipIds = new Map<PathTrack, string>();

	protected readonly prefix: string;

	protected fittingLeft = MOST_FITTED;

	protected joiningLeft = MOST_JOINING;

	protected ids = 0;

	protected builtCount = 0;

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

	/** Keeps something to be named by what uses it, once however many do. */
	protected define(definition: INode) {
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

	protected nextId() {
		return `${this.prefix}${(this.ids++).toString(36)}`;
	}

	/** Which moments something isn't seen at, counted from its first. The same answer for the same ones. */
	protected sightOf(isSeen: Uint8Array, from: number) {
		const key = `${from} ${isSeen.join("")}`;
		let sight = this.sights.get(key);

		if (!sight) {
			sight = (at) => !isSeen[at + from];
			this.sights.set(key, sight);
		}

		return sight;
	}

	protected timeText(time: number) {
		return numberOf(time, this.timeDecimals);
	}

	protected played(keys: ISaid[], isStepped: boolean): ISaid[] {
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
	protected motion(what: string, given: ISaid[], isStepped = false): string {
		const [first] = given;

		if (!first || given.every((key) => key.text === first.text)) {
			return "";
		}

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
	 * Rows with their times.
	 * Where something goes far between two moments and not before or after, it jumped there.
	 * It stays where it was until the moment it's elsewhere.
	 */
	protected timed(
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
	protected fitted(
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

	protected putNumber(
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

	protected putColor(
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
	protected putPresence(onto: INode, isSeen: Uint8Array, isAsked?: Uint8Array) {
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

	protected putDash(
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

	/** A filter for the whole page and so far past its edges. */
	protected filterId(reach: number, pieces: INode[]) {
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

	protected blurOf(radii: Rows, from: number, isUnseen: (at: number) => boolean) {
		const widest = largestOf(radii);
		const blur = node("feGaussianBlur");
		const half = eachRow(radii, 1, ([radius]) => [radius / 2]);
		this.putNumber(blur, "stdDeviation", half, from, Math.max(widest / 200, 0.01), isUnseen);

		return { blur, widest };
	}

	protected blurId(radii: Rows, from: number, isUnseen: (at: number) => boolean) {
		const { blur, widest } = this.blurOf(radii, from, isUnseen);

		return this.filterId(widest * 2, [blur]);
	}
}

/**
 * How many ways of matching pieces may be weighed up in all, over every change of every path's make.
 * Past that it takes many seconds, and paths are drawn frame by frame instead.
 */
const MOST_JOINING = 400_000_000;

/**
 * How many numbers, over all their moments, keyframes of every kind are tried for: some seconds' work.
 * What's left after that is said by straight ones, which are quick to find.
 */
const MOST_FITTED = 40_000_000;

/** How far something goes between two moments, in tolerances, before it can be a jump. */
const LEAST_JUMP = 40;
