import { describe, expect, it } from "vitest";

import type { TVec } from "#/lib/math";

import { easeAlongCurve } from "../animation/easing";
import { newEffect } from "../animation/effects";
import { docMoves } from "../animation/pose";
import { buildDisplayList } from "../display/buildDisplayList";
import { type IDrawItem } from "../display/drawList";
import { FINISH_LOOKS } from "../finishes/finishLooks";
import { polygonPath, type TPath } from "../geometry/path";
import { newDoc, newShape, polygonShape, polylineParts, rectShape } from "../makers";
import { makePattern } from "../patterns/makePattern";
import { randomPattern } from "../patterns/random";
import { keptInBox, turnedAbout } from "../patterns/shared/parts";
import { DocSchema, GroupSchema, type TDoc } from "../schema";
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

/** A document with one setting that goes from value to value, evenly over the loop. */
const keyframed = (doc: TDoc, shapeId: string, property: string, values: number[]) => {
	const keys = values.map((value, i) => ({
		id: `k${i}`,
		time: (i / (values.length - 1)) * doc.animation.duration,
		value,
		ease: "linear",
	}));
	const tracks = [{ id: "t", shapeId, property, keys }];

	return DocSchema.parse({ ...doc, animation: { ...doc.animation, tracks } });
};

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

describe("a shape that blends inside a mask", () => {
	it("blends as the mask does, with what's under both", () => {
		const lit = { ...rectShape(20, 20, 200, 200), id: "lit", groupId: "g" };
		const doc = newDoc({
			width: 400,
			height: 300,
			shapes: [
				rectShape(0, 0, 400, 300),
				{ ...rectShape(50, 50, 100, 100), groupId: "g" },
				{ ...lit, blend: "screen" },
			],
			groups: [GroupSchema.parse({ id: "g", isClipped: true })],
		});
		const svg = animatedSvgOf(keyframed(doc, "lit", "transform.x", [0, 90]), 24);
		const [blending, ...others] = svg.match(/<g [^>]*mix-blend-mode[^>]*>/g) ?? [];
		expect(others).toEqual([]);
		expect(blending).toContain("clip-path=");
	});
});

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

	const itemOf = (path: TPath, color = "#ff0000"): IDrawItem => ({
		path,
		matrix: [1, 0, 0, 1, 0, 0],
		fill: { paint: { kind: "solid", color }, hasSeam: false },
	});

	/** An animated SVG of one shape, given as what's drawn of it at each of some moments. */
	const ofItems = (all: IDrawItem[][]) => {
		const svg = startMotionSvg(2);
		all.forEach((items, i) => {
			svg.add(
				{
					width: 400,
					height: 400,
					backdrop: [],
					groups: [{ shapeId: "one", opacity: 1, blend: "normal", glow: null, items }],
				},
				{ share: i / (all.length - 1), isFrame: true },
			);
		});

		return finished(svg.write());
	};

	const ofPaths = (paths: TPath[]) => ofItems(paths.map((path) => [itemOf(path)]));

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

	it("has a glow painted whole where something in it moves, and only there", () => {
		const doc = spinning();

		for (const shape of doc.shapes) {
			shape.glow.enabled = true;
		}

		const glows =
			animatedSvgOf(doc, 24).match(/<g[^>]*filter="[^>]*>(<animateTransform[^>]*>)?/g) ?? [];
		expect(glows.map((glow) => glow.includes('values="0;.001"'))).toEqual([true, false]);
	});

	it("turns a tiling as one, with its cells whole though the artboard's edge cuts them", () => {
		const page = { minX: 0, minY: 0, maxX: 300, maxY: 300 };
		const svg = ofItems(
			Array.from({ length: 41 }, (_, i) => {
				const turned = (x: number, y: number) =>
					turnedAbout([x * 40 - 90, y * 40 - 90], [150, 150], (i / 40) * Math.PI * 2);
				const cells = Array.from({ length: 144 }, (_, nth): [number, number] => [
					nth % 12,
					Math.floor(nth / 12),
				]);

				return cells.flatMap(([x, y]) => {
					const cell = [turned(x, y), turned(x + 1, y), turned(x + 1, y + 1), turned(x, y + 1)];
					const [kept] = keptInBox([cell], page);

					return kept ? [itemOf(polygonPath(kept), (x + y) % 2 ? "#ff0000" : "#0000ff")] : [];
				});
			}),
		);
		expect(svg).not.toContain('attributeName="d"');
		expect(svg).not.toContain('attributeName="display"');
		expect(svg.match(/<animate/g)).toHaveLength(1);
		expect(svg).toContain('type="rotate"');
	});

	it("turns stripes as one, though both ends of each are always cut", () => {
		const page = { minX: 0, minY: 0, maxX: 400, maxY: 400 };
		const svg = ofItems(
			Array.from({ length: 41 }, (_, i) =>
				Array.from({ length: 12 }, (_, nth) => {
					const corners: TVec[] = [
						[-400, nth * 50 - 100],
						[800, nth * 50 - 100],
						[800, nth * 50 - 50],
						[-400, nth * 50 - 50],
					];
					const stripe = corners.map((at) =>
						turnedAbout(at, [200, 200], (i / 40) * Math.PI * 2 + 0.2),
					);
					const [kept] = keptInBox([stripe], page);

					return kept ? [itemOf(polygonPath(kept), nth % 2 ? "#ff0000" : "#0000ff")] : [];
				}).flat(),
			),
		);
		expect(svg).not.toContain('attributeName="d"');
		expect(svg.match(/<animate/g)).toHaveLength(1);
		expect(svg).toContain('type="rotate"');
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

	it("plays few pieces, however many dots come and go each in its own time", () => {
		const count = 64;
		const dots = Array.from({ length: 1500 }, (_, i) => {
			const from = (i * 7) % (count - 8);

			return {
				x: (i % 50) * 8,
				y: Math.floor(i / 50) * 8,
				from,
				until: from + 5 + ((i * 11) % 40),
			};
		});
		const svg = ofPaths(
			Array.from({ length: count }, (_, at) => {
				const there = dots.filter(({ from, until }) => from <= at && at < until);

				return [["D", "circle", 6, Float64Array.from(there.flatMap(({ x, y }) => [x, y]))]];
			}),
		);
		expect(svg).toContain('attributeName="display"');
		expect((svg.match(/<animate/g) ?? []).length).toBeLessThan(count * 2);
	});

	it("writes rows of pixels as the lines they are, with nothing showing between them", () => {
		const doc = newDoc({ width: 200, height: 200 });
		const rows = Array.from({ length: 30 }, (_, i): [TVec, TVec] => [
			[20, 22 + i * 4],
			[60 + i, 22 + i * 4],
		]);
		const lines = rows.map((row) => polylineParts(row, false));
		const shape = newShape({
			points: lines.flatMap(({ points }) => points),
			edges: lines.flatMap(({ edges }) => edges),
			fill: null,
		});
		shape.stroke = {
			...shape.stroke,
			enabled: true,
			width: 4,
			cap: "butt",
			paint: { kind: "solid", color: "#336699" },
		};
		doc.shapes.push(shape);
		expect(buildDisplayList(doc, 0).groups[0].items[0].path[0][0]).toBe("R");
		const svg = animatedSvgOf(doc, 2);
		expect(svg).toContain('d="m20 22h40m-40 4h41m-41 4h42');
		expect(svg).toContain('shape-rendering="crispEdges"');
	});

	it("writes marks of several sizes in one path, each size with its own", () => {
		const svg = ofPaths(
			Array.from(
				{ length: 3 },
				(): TPath => [
					["D", "circle", 4, Float64Array.from([10, 10, 30, 10])],
					["D", "circle", 9, Float64Array.from([50, 10])],
				],
			),
		);
		expect(svg).toContain('stroke-width="4"');
		expect(svg).toContain('stroke-width="9"');
	});

	describe("of a shape that glows", () => {
		const glowing = (strength: number, opacities: number[]) => {
			const shape = rectShape(60, 60, 80, 80);
			shape.glow = { ...shape.glow, enabled: true, strength };

			return keyframed(
				newDoc({ width: 200, height: 200, shapes: [shape] }),
				shape.id,
				"opacity",
				opacities,
			);
		};

		it("fades the glow and the shape each by itself, as the canvas does", () => {
			const svg = animatedSvgOf(glowing(1.6, [0.5, 1, 0.5]), 24);
			// All of the glow there is, then what's over one of it, then the shape.
			expect(svg.match(/<feFuncA/g)).toHaveLength(3);
			expect(svg.match(/<animate attributeName="slope"/g)).toHaveLength(3);
			expect(svg).toMatch(/<feFuncA type="linear" slope="\.5">/);
			expect(svg).not.toMatch(/ opacity="/);
		});

		it("lays a glow under a shape that doesn't fade", () => {
			const svg = animatedSvgOf(glowing(1, [1, 1]), 2);
			expect(svg.match(/<feFuncA/g)).toHaveLength(1);
			expect(svg).toContain('<feMergeNode in="SourceGraphic"/>');
		});
	});

	describe("of a pattern with finishes", () => {
		const withFinishes = (look: string, property: string, values: [number, number]) => {
			const settings = {
				...randomPattern(21, "arches"),
				finishes: FINISH_LOOKS.find(({ id }) => id === look)?.finishes ?? [],
				box: { minX: 0, minY: 0, maxX: 240, maxY: 135 },
			};
			const { shapes, groups } = makePattern(settings);
			const doc = newDoc({ width: 240, height: 135, shapes, groups });
			const ownerId = groups.find(({ pattern }) => pattern)?.id ?? "";

			return keyframed(doc, ownerId, `pattern.finishes.${property}`, values);
		};

		it("writes specks once, elsewhere at each throw and never on the way there", () => {
			const svg = animatedSvgOf(withFinishes("matte", "grain1.shift", [0, 1]), 48);
			const images = svg.match(/<image /g) ?? [];
			expect(images.length).toBeGreaterThan(0);
			expect(images.length).toBeLessThan(5);
			const jumps = svg.match(/<animate attributeName="x" [^>]*>/g) ?? [];
			expect(jumps.length).toBeGreaterThan(0);

			for (const jump of jumps) {
				expect(jump).toContain('calcMode="discrete"');
			}
		});

		it("prints the picture once for each ink, by what each makes of its colors", () => {
			const svg = animatedSvgOf(withFinishes("inks", "misprint1.shift", [2, 14]), 24);
			const prints =
				svg.match(/<g [^>]*filter="url\(#\w+\)"[^>]*>(<animate[^>]*>)*<use [^>]*>/g) ?? [];
			expect(prints).toHaveLength(3);
			expect(new Set(prints.map((print) => /href="(#\w+)"/.exec(print)?.[1])).size).toBe(1);
			expect(svg).toMatch(/<feFuncR type="table" tableValues="[\d. ]+"/);
			// Each is cut off by the very group that blends, or it would have nothing to blend with.
			expect(svg.match(/<g style="mix-blend-mode:\w+;isolation:isolate" clip-path=/g)).toHaveLength(
				3,
			);
			expect(svg.match(/<animateTransform/g)).toHaveLength(3);
		});

		it("blurs what lies on it as one, as far as it's blurred at each moment", () => {
			const svg = animatedSvgOf(withFinishes("night", "glow1.reach", [20, 120]), 24);
			expect(svg).toMatch(/<animate attributeName="stdDeviation"/);
			expect(svg).toContain("mix-blend-mode:screen");
			expect(svg).not.toMatch(/NaN|Infinity|undefined/);
		});

		it("writes a picture that moves out in each print of it", () => {
			// A group with something moving in it may stand still in Safari where it's referred to.
			const doc = withFinishes("inks", "none", [0, 1]);
			const ownerId = doc.groups.find(({ pattern }) => pattern)?.id ?? "";
			const svg = animatedSvgOf(keyframed(doc, ownerId, "pattern.colorOffset", [0, 1]), 24);
			expect(svg.match(/<g [^>]*filter="url\(#\w+\)"/g)).toHaveLength(3);
			const definitions = /<defs>.*<\/defs>/s.exec(svg)?.[0] ?? "";
			const groups = new Set([...definitions.matchAll(/<g id="(\w+)"/g)].map(([, id]) => id));
			const referredTo = [...svg.matchAll(/<use [^>]*href="#(\w+)"/g)].map(([, id]) => id);
			expect(referredTo.filter((id) => groups.has(id))).toEqual([]);
		});

		it("has all of what's blurred or printed painted again where something in it moves", () => {
			const filtered = (svg: string) =>
				(svg.match(/<g [^>]*filter="[^>]*>(<animate[^>]*>)*/g) ?? []).map((one) =>
					one.includes('values="0;.001"'),
				);
			const still = (look: string) => {
				const doc = withFinishes(look, "none", [0, 1]);
				doc.animation.tracks = [];

				return doc;
			};
			const recolored = (look: string) => {
				const doc = still(look);
				const group = doc.groups.find(({ pattern }) => pattern);

				return keyframed(doc, group?.id ?? "", "pattern.colorOffset", [0, 1]);
			};

			for (const look of ["night", "inks"]) {
				const moved = filtered(animatedSvgOf(recolored(look), 12));
				expect(moved.length, look).toBeGreaterThan(0);
				expect(new Set(moved), look).toEqual(new Set([true]));
				const stood = filtered(animatedSvgOf(still(look), 12));
				expect(new Set(stood), look).toEqual(new Set([false]));
			}

			// Nothing in it moves, but how far it's blurred does.
			const wider = animatedSvgOf(withFinishes("night", "glow1.reach", [20, 120]), 12);
			expect(filtered(wider)).toContain(true);
		});

		for (const { id, name } of FINISH_LOOKS) {
			it(`writes ${name}`, () => {
				const svg = animatedSvgOf(withFinishes(id, "none", [0, 1]), 2);
				expect(svg).not.toMatch(/NaN|Infinity|undefined/);

				if (id === "glass") {
					// Glass takes a picture a frame, so what's behind it is written as it is.
					expect(svg).toContain("<path");
					expect(svg).not.toContain("<image");

					return;
				}

				// Pixels and characters are plain shapes, with nothing to blend with.
				expect(svg.includes("mix-blend-mode")).toBe(id !== "ascii" && id !== "pixels");
			});
		}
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
