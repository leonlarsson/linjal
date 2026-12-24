import { describe, expect, it } from "vitest";

import type { TMatrix } from "#/lib/math";

import { buildDisplayList } from "../displayList";
import { easeAlongCurve } from "../easing";
import { newEffect } from "../effects";
import { newDoc, polygonShape } from "../makers";
import type { TPath } from "../path";
import { docMoves } from "../pose";
import type { TDoc } from "../schema";
import { STARTERS } from "../starters";

import { evenKeys, type IKey, type IRows, looseKeys } from "./fit";
import { type IMoment, type IMotionSvgOptions, momentsOf, startMotionSvg } from "./index";

/** What's written, all at once. */
const finished = (writing: Generator<number, string>) => {
	let step = writing.next();
	while (!step.done) {
		step = writing.next();
	}
	return step.value;
};

/** An animated SVG of a document as it is at some moments. */
const writtenSvg = (doc: TDoc, moments: IMoment[], options: IMotionSvgOptions = {}) => {
	const svg = startMotionSvg(doc.animation.duration, options);
	for (const moment of moments) {
		svg.add(buildDisplayList(doc, moment.time), moment);
	}
	return finished(svg.write());
};

/** A document's animated SVG, looked at so many times over its loop. */
const animatedSvgOf = (doc: TDoc, frames: number, options: IMotionSvgOptions = {}) =>
	writtenSvg(
		doc,
		momentsOf(doc, 0, doc.animation.duration, frames, options.playback === "once"),
		options,
	);

/** How far keyframes are from the rows they were made for, where they're farthest off. */
const farthestOff = (keys: IKey[], { size, count, data }: IRows, times: Float64Array) => {
	let most = 0;
	for (let at = 0; at < count; at++) {
		const next = Math.max(
			keys.findIndex((key) => key.time >= times[at] - 1e-12),
			1,
		);
		const [from, to] = [keys[next - 1], keys[next]];
		const gone = (times[at] - from.time) / (to.time - from.time);
		const share = to.curve ? easeAlongCurve(to.curve, gone) : gone;
		for (let i = 0; i < size; i++) {
			const said = from.row[i] + (to.row[i] - from.row[i]) * share;
			most = Math.max(most, Math.abs(said - data[at * size + i]));
		}
	}
	return most;
};

describe("fitting keyframes", () => {
	const count = 481;
	const times = Float64Array.from({ length: count }, (_, i) => i / (count - 1));
	const rowsOf = (numbers: (time: number) => number[]): IRows => {
		const rows = Array.from(times, numbers);
		return { size: rows[0].length, count, data: Float64Array.from(rows.flat()) };
	};

	it("says what goes evenly with its two ends", () => {
		const rows = rowsOf((time) => [time * 360, 5 - time * 80]);
		expect(evenKeys(rows, { times, tolerance: 0.01 })).toHaveLength(2);
	});

	it("never strays farther than it may, with far fewer keyframes than moments", () => {
		const rows = rowsOf((time) => [
			100 * Math.sin(time * Math.PI * 2),
			60 * Math.cos(time * Math.PI * 4),
		]);
		for (const tolerance of [0.1, 0.5, 2]) {
			const even = evenKeys(rows, { times, tolerance });
			expect(farthestOff(even, rows, times)).toBeLessThanOrEqual(tolerance + 1e-9);
			expect(even.length).toBeLessThan(count);
			const loose = looseKeys(rows, { times, tolerance }, even.length);
			if (loose) {
				expect(loose.length).toBeLessThan(even.length);
				expect(farthestOff(loose, rows, times)).toBeLessThanOrEqual(tolerance + 1e-9);
			}
		}
		expect(evenKeys(rows, { times, tolerance: 2 }).length).toBeLessThan(count / 3);
	});
});

describe("animated SVG", () => {
	const spinning = () => {
		const doc = newDoc();
		const five = { cornerCount: 5, innerRadiusShare: 1, hasSpokes: false };
		doc.shapes.push(
			polygonShape(200, 200, 80, 80, five, { effects: [newEffect("spin")] }),
			polygonShape(500, 200, 80, 80, five),
		);
		return doc;
	};

	it("writes what moves once, and a turn as a turn, however many frames there are", () => {
		const few = animatedSvgOf(spinning(), 24);
		const many = animatedSvgOf(spinning(), 240);
		expect(many.match(/<animate/g)).toHaveLength(1);
		expect(many).toMatch(/type="rotate" values="0 [\d. ]+;360 [\d. ]+" dur/);
		expect(Math.abs(many.length - few.length)).toBeLessThan(20);
	});

	it("goes on for good, there and back, or stays on its last frame", () => {
		const loop = animatedSvgOf(spinning(), 24);
		expect(loop).toContain('repeatCount="indefinite"');
		const both = animatedSvgOf(spinning(), 24, { playback: "backAndForth" });
		expect(both).toMatch(/values="0 [^;]+;360 [^;]+;0 [^;]+"/);
		const once = animatedSvgOf(spinning(), 24, { playback: "once" });
		expect(once).toContain('fill="freeze"');
		expect(once).not.toContain("repeatCount");
	});

	/** An animated SVG of one filled path, given at each of some moments. */
	const ofPaths = (paths: TPath[]) => {
		const svg = startMotionSvg(2);
		paths.forEach((path, i) => {
			const share = i / (paths.length - 1);
			const fill = { paint: { kind: "solid" as const, color: "#ff0000" }, hasSeam: false };
			const items = [{ path, matrix: [1, 0, 0, 1, 0, 0] as TMatrix, fill }];
			svg.add(
				{
					width: 400,
					height: 400,
					backdrop: [],
					groups: [{ shapeId: "one", opacity: 1, blend: "normal", glow: null, items }],
				},
				{ share, isFrame: true },
			);
		});
		return finished(svg.write());
	};

	it("writes what stays in a path once, when something else in it moves", () => {
		const squareAt = (x: number, y: number): TPath => [
			["M", x, y],
			["L", x + 20, y],
			["L", x + 20, y + 20],
			["L", x, y + 20],
			["Z"],
		];
		const still = Array.from({ length: 30 }, (_, i) => squareAt((i % 6) * 50, 100 + i * 9));
		const svg = ofPaths(
			Array.from({ length: 41 }, (_, i) => [
				...squareAt(40 + 90 * Math.sin((i / 40) * Math.PI * 2) + 60, 10),
				...still.flat(),
			]),
		);
		expect(svg.match(/<path d="m/g)).toHaveLength(2);
		expect(svg.match(/<animate/g)).toHaveLength(1);
	});

	it("says of dots that come and go when they do, and where they are once", () => {
		const svg = ofPaths(
			Array.from({ length: 41 }, (_, i) => {
				const places = Array.from({ length: 400 }, (_, at) => [(at % 20) * 20, (at / 20) | 0]);
				const there = places.filter((_, at) => at % 4 !== i >> 3 || at % 4 === 3);
				return [["D", "circle", 6, Float64Array.from(there.flat())]];
			}),
		);
		expect(svg).not.toContain('attributeName="d"');
		expect(svg).toContain('attributeName="display"');
	});

	for (const starter of STARTERS) {
		it(`writes ${starter.name} without a script, and with motion only if it moves`, () => {
			const doc = starter.create();
			const moments = [0, 0.4, 0.7].map((share) => ({
				time: share * doc.animation.duration,
				share,
				isFrame: true,
			}));
			const svg = writtenSvg(doc, moments);
			expect(svg.startsWith("<svg")).toBe(true);
			expect(svg).not.toMatch(/NaN|Infinity|undefined|<script/);
			expect(svg.includes("<animate")).toBe(docMoves(doc));
		}, 60_000);
	}
});
