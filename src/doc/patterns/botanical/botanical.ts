import { makeGroup, newShape, rectShape } from "#/doc/makers";
import type { TStroke } from "#/doc/schema/look";
import { ShapeSchema, type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { mixColors } from "#/lib/color";
import { boundsOf, clamp, type IBounds, lerp, type TVec } from "#/lib/math";

import type { ILoop } from "../opArt/opArtFigures";
import type { TPattern } from "../patternSchema";
import { wayAlong } from "../shared/growth";
import { patternStrokeOf } from "../shared/marks";
import {
	backdropOf,
	type IPatternMade,
	middleOf,
	NO_STROKE,
	numberedIds,
	sizeFor,
} from "../shared/parts";
import { type IWrap, waysToShown, wrapOf } from "../shared/wrap";

import { lineThrough, type TLine } from "./leaves";
import { BODY, type IDrawing, type IPen, inksOf, roomAt, TOP } from "./plantInks";
import {
	BAND_COUNT,
	bandOf,
	gardenOf,
	goesRound,
	type IGarden,
	type IStem,
	STEM_BAND,
	shadowOf,
	type TGrown,
} from "./plants";
import { drawThing } from "./plantsDrawn";
import { BREEZE_REACH, blownBy, drawnIn, grownBy, openedTo, upTo } from "./plantsMoved";

/**
 * Botanical: plants drawn from what grew (`patternPlants.ts`), as a textile's are, flat and sure
 * (`patternPlantsDrawn.ts`). What lies in front has a thin rim of the ground round it. Things that
 * don't lie on each other share a layer, and in a layer all of one color is one shape, so hundreds
 * of leaves come to a few dozen shapes. A breeze and growing move what grew and never where it is:
 * no leaf changes places, layers or colors on the way.
 */

/** In hundredths, a hair up, so a place midway between two goes the same way in every browser. */
const rounded = (value: number) => Math.round(value * 100 + 1e-6) / 100 + 0;

/** A box moved along a way. */
const movedBy = ({ minX, minY, maxX, maxY }: IBounds, [x, y]: TVec): IBounds => ({
	minX: minX + x,
	minY: minY + y,
	maxX: maxX + x,
	maxY: maxY + y,
});

/** Whether a box comes within so far of another. */
const isNear = (one: IBounds, other: IBounds, pad: number) =>
	one.maxX > other.minX - pad &&
	one.minX < other.maxX + pad &&
	one.maxY > other.minY - pad &&
	one.minY < other.maxY + pad;

/** The box lines stay in, handles and all. */
const reachOf = (loops: ILoop[]): IBounds => {
	const box = { minX: 1e9, minY: 1e9, maxX: -1e9, maxY: -1e9 };
	const reach = (x: number, y: number) => {
		box.minX = Math.min(box.minX, x);
		box.minY = Math.min(box.minY, y);
		box.maxX = Math.max(box.maxX, x);
		box.maxY = Math.max(box.maxY, y);
	};

	for (const { start, pieces } of loops) {
		reach(start[0], start[1]);
		let from = start;

		for (const { to, handles } of pieces) {
			if (handles) {
				reach(from[0] + handles[0][0], from[1] + handles[0][1]);
				reach(to[0] + handles[1][0], to[1] + handles[1][1]);
			}

			reach(to[0], to[1]);
			from = to;
		}
	}

	return box;
};

/** Outlines or open lines as one shape's points and edges, each moved by its own way. */
const partsOf = (drawn: { loop: ILoop; by: TVec }[], isClosed: boolean, [left, top]: TVec) => {
	const idOf = numberedIds("o");
	const [points, edges]: [TPoint[], TEdge[]] = [[], []];
	// Made here and not by `makePoint()`, whose random ids would only be thrown away.
	const pointAt = ([x, y]: TVec): TPoint => ({
		...{ id: idOf(), x, y, isDot: false, cornerRadius: null },
	});
	const placed = ([x, y]: TVec, by: TVec): TVec => [
		rounded(rounded(x + by[0]) + left),
		rounded(rounded(y + by[1]) + top),
	];
	const handle = ([x, y]: TVec): TVec => [rounded(x), rounded(y)];

	for (const { loop, by } of drawn) {
		const first = pointAt(placed(loop.start, by));
		points.push(first);
		let from = first;
		loop.pieces.forEach(({ to, handles }, i) => {
			const isLast = isClosed && i === loop.pieces.length - 1;
			const next = isLast ? first : pointAt(placed(to, by));

			if (!isLast) {
				points.push(next);
			}

			edges.push({
				id: idOf(),
				a: from.id,
				b: next.id,
				handleA: handles ? handle(handles[0]) : null,
				handleB: handles ? handle(handles[1]) : null,
				color: null,
				width: null,
				isHidden: false,
			});
			from = next;
		});
	}

	return { points, edges };
};

/**
 * A width as one of a few, each a quarter more than the last, so what's drawn with them gathers. They
 * go by the size, so a larger picture gathers in the same way.
 */
const oneOfFew = (width: number, size: number) =>
	width > 0 ? size * Math.exp(Math.round(Math.log(width / size) / 0.24) * 0.24) : 0;

/** How many times half its width a line may reach past a sharp corner, as a leaf's tip is. */
const MITER = 10;

/** How much wider a side stem is where it grows out of another, and how far along that's gone. */
const FLARE = 1.5;
const flaredProfile = (taper: number) => [
	[0, 1],
	[0.06, 1.1 / FLARE],
	[0.16, 1 / FLARE],
	[1, taper / FLARE],
];

/** Whether a side stem has room to widen at its foot: never past what it grows from there. */
const flares = ({ width, parent }: IStem) =>
	!!parent &&
	width * FLARE <=
		parent.stem.width *
			lerp(1, parent.stem.taper, parent.spot / (parent.stem.spots.length - 1)) *
			1.05;

/** What's drawn at one level with one pen. */
interface ISheet {
	name: string;
	pen: IPen;
	/** Drawn as the pattern's own lines are, rather than as the pen is. */
	stroke?: TStroke;
	/** Which of its level's sets it's of: what might come to lie on each other is in different ones. */
	set?: number;
	drawn: { loop: ILoop; by: TVec }[];
}

/** A sheet and where it goes. */
interface IPlace {
	level: number;
	key: string;
	sheet: ISheet;
}

/** How far open flowers are looked at for the sheets they'll need on the way: each layer comes by one. */
const STAGES = Array.from({ length: 21 }, (_, i) => 1 - i / 20);

/**
 * The sheets a garden needs from bare ground to full bloom, for the look it was last drawn in: there
 * from the first frame, so none comes or goes as it grows.
 */
const placesToGrow = new WeakMap<IGarden, { look: string; places: IPlace[] }>();

/** Everything drawn, gathered by level, the lowest first, and by pen. */
const sheetsOf = (shown: IBounds, size: number) => {
	const levels = new Map<number, Map<string, ISheet>>();

	return {
		/** Every sheet there is so far, with nothing on it. */
		places: (): IPlace[] =>
			[...levels].flatMap(([level, there]) =>
				[...there].map(([key, sheet]) => ({ level, key, sheet: { ...sheet, drawn: [] } })),
			),
		open: (places: IPlace[]) => {
			for (const { level, key, sheet } of places) {
				const there = levels.get(level) ?? new Map<string, ISheet>();
				levels.set(level, there.set(key, { ...sheet, drawn: [] }));
			}
		},
		put: (level: number, sheet: Omit<ISheet, "drawn">, loops: ILoop[], ways: TVec[]) => {
			const there = levels.get(level) ?? new Map<string, ISheet>();
			levels.set(level, there);
			const { color, rimColor, taper, isFlared } = sheet.pen;
			const [lineWidth, rim] = [
				oneOfFew(sheet.pen.lineWidth ?? 0, size),
				oneOfFew(sheet.pen.rim ?? 0, size),
			];
			// A line any thinner wouldn't show.
			const seen = lineWidth && rounded(Math.max(lineWidth, 0.6));
			const pen = { ...sheet.pen, lineWidth: seen, rim: rounded(rim) };
			const { stroke, set = 0 } = sheet;
			const key = [color, lineWidth, rim, rimColor, taper, isFlared, !!stroke, set].join();
			const own = there.get(key) ?? { ...sheet, pen, drawn: [] };
			there.set(key, own);
			// Of what's grown only what reaches the picture is drawn: a line by itself, areas all together,
			// since petals meet at their foot and what they enclose there goes by every one of them.
			const pad = Math.max((sheet.stroke?.width ?? lineWidth) / 2, rim) * MITER;
			const apart = lineWidth > 0 ? loops.map((loop) => [loop]) : loops.length > 0 ? [loops] : [];

			for (const together of apart) {
				const bounds = reachOf(together);

				for (const by of ways) {
					if (isNear(movedBy(bounds, by), shown, pad)) {
						own.drawn.push(...together.map((loop) => ({ loop, by })));
					}
				}
			}
		},
		/** Those with nothing on them are kept while things move, so none comes and goes as they do. */
		shapes: (box: IBounds, ground: string, isStill: boolean): TShape[] => {
			const plain = ShapeSchema.shape.stroke.parse({});
			const strokeOf = (pen: IPen) => {
				const { color, lineWidth = 0, taper = 1, rim = 0, rimColor = ground, isFlared } = pen;

				return {
					...plain,
					paint: { kind: "solid" as const, color: lineWidth > 0 ? color : rimColor },
					enabled: lineWidth > 0 || rim > 0,
					width: lineWidth > 0 ? rounded(lineWidth * (isFlared ? FLARE : 1)) : rounded(rim * 2),
					widthProfile: (isFlared
						? flaredProfile(taper)
						: taper < 1
							? [
									[0, 1],
									[1, taper],
								]
							: []) as TStroke["widthProfile"],
				};
			};

			return [...levels]
				.sort(([a], [b]) => a - b)
				.flatMap(([, sheets]) => [...sheets.values()])
				.filter(({ drawn }) => !isStill || drawn.length > 0)
				.map(({ name, pen, stroke, drawn }) => {
					const isArea = !stroke && !pen.lineWidth;
					const shape = newShape({
						name,
						origin: middleOf(box),
						fill: isArea ? { kind: "solid", color: pen.color } : null,
						stroke: stroke ?? strokeOf(pen),
					} as Partial<TShape>);
					// Its thousands of points are whole as they're made: they needn't be read through.
					const parts = partsOf(drawn, isArea || !!stroke, [box.minX, box.minY]);

					return Object.assign(shape, parts);
				});
		},
	};
};

/** Every third spot of a stem, and its last: enough for a line as smooth as they are. */
const fewer = (spots: TVec[]) => spots.filter((_, i) => i % 3 === 0 || i === spots.length - 1);

const NAMES: Record<TGrown["kind"], string> = {
	leaf: "Leaves",
	flower: "Flowers",
	berries: "Berries",
	tendril: "Tendrils",
};

/** What it's drawn with in lines alone, where the pattern's own Outlines are off. */
const PLAIN_LINE = {
	lineStyle: "solid",
	lineOpacity: 1,
	lineEnds: "round",
} as const;

/** Above all a thing has in it, at each of its levels: the line round it. */
const ROUND_IT = 0.5;
/** Room for every layer of a band, and every level of a layer. */
const [EACH_BAND, EACH_LAYER] = [40000, 400];
const EACH_SHADOW = EACH_BAND * BAND_COUNT;

/** How much of its rim something has as it grows: a step at a time, each a sheet. */
const RIM_PARTS = [1, 0.5, 0];

/** How much of a thing there has to be for any of it to show, as a share of its size. */
const BARELY = 0.02;

/** How many things grow to a square of its size, counted for against the most cells there can be. */
export const PLANTS_PER_SQUARE = 10;

export const botanicalIn = (given: TPattern, wrap?: IWrap): IPatternMade => {
	// Grown at the page's corner and moved into place, so where it is changes nothing.
	const { minX: left, minY: top } = given.box;
	const box = movedBy(given.box, [-left, -top]);
	const options = { ...given, box, size: sizeFor(box, given.size, PLANTS_PER_SQUARE) };
	const own = wrap && {
		...wrap,
		tile: movedBy(wrap.tile, [-left, -top]),
		shown: movedBy(wrap.shown, [-left, -top]),
	};
	const { size, cellGap, botanical } = options;
	const group = makeGroup("Botanical");
	const inside = makeGroup("Plants", { parentId: group.id, isClipped: true });
	const round = own ?? wrapOf(box, "straight");
	const isRound = !!wrap || goesRound(options.variant);
	const inks = inksOf(options);
	const sheets = sheetsOf(round.shown, size);
	const fine = Math.max(size * 0.011, 0.6);
	const roomIn = roomAt(size);
	const rim = size * cellGap * 0.25;
	const isLine = botanical.drawing === "line";
	const hasLines = isLine || options.hasLines;
	const lineWidth = rounded(fine * 1.5);

	const waysOf = (bounds: IBounds, pad: number): TVec[] =>
		isRound ? waysToShown(round, bounds, pad) : isNear(bounds, box, pad) ? [[0, 0]] : [];
	// How far a rim or an outline reaches past what it goes round, at a sharp tip.
	const aroundIt = Math.max(rim, hasLines ? Math.max(options.lineWidth, lineWidth) / 2 : 0) * MITER;
	// How far the breeze can take something from where its copies are counted.
	const isBlown = botanical.breeze > 0 && options.flowShift % 1 !== 0;
	const sway = isBlown ? size * BREEZE_REACH * botanical.breeze : 0;
	const isWhole = botanical.growth >= 1;

	/**
	 * Draws all that grew in one garden, from a level up; in one color, it's only what it covers. For
	 * a stage nothing's drawn: it opens the sheets that takes, whole, half and without its rim.
	 */
	const drawGarden = (garden: IGarden, from: number, only: string | null, stage?: number) => {
		const blown = blownBy(garden, options, round);
		const grown = stage === undefined ? grownBy(garden, botanical.growth) : openedTo(stage);
		const gather: typeof sheets.put =
			stage === undefined
				? sheets.put
				: (level, sheet) => {
						const { rim = 0 } = sheet.pen;

						for (const part of rim > 0 ? RIM_PARTS : [1]) {
							sheets.put(level, { ...sheet, pen: { ...sheet.pen, rim: rim * part } }, [], []);
						}
					};
		// What moves can come to lie on what it only lay beside: in one shape they'd cut each other out.
		const apart = isBlown || !isWhole ? garden.setsApart() : [];
		const stems = from + STEM_BAND * EACH_BAND;

		for (const stem of (stage ?? 1) < 1 ? [] : garden.stems) {
			const { spots } = blown.stem(stem);
			const color = only ?? inks.of(stem.species.stemColorNumber);
			const lineWidth = stem.width;
			const lines: TLine[] = grown
				.stem(stem)
				.map(([start, end]) => fewer(upTo(spots, end, start)))
				.filter((run) => run.length > 1)
				.map(lineThrough);
			const ways = waysOf(boundsOf(stem.spots), lineWidth + sway);
			const pen = { color, lineWidth, taper: stem.taper, isFlared: flares(stem) };
			gather(stems, { name: "Stems", pen }, lines, ways);
		}

		for (const [index, whole] of garden.things.entries()) {
			const { size: share, thing } = grown.thing(whole);
			const set = apart[index] ?? 0;
			const rest = thing.stem.spots[thing.spot];
			const reach =
				(thing.kind === "leaf"
					? thing.stalk + thing.length * 1.4
					: thing.radius * (thing.kind === "tendril" ? 4 : 2.8)) +
				aroundIt +
				sway;
			const [minX, minY] = [rest[0] - reach, rest[1] - reach];
			const ways = waysOf({ minX, minY, maxX: rest[0] + reach, maxY: rest[1] + reach }, 0);

			if (ways.length === 0 || ((stage ?? 1) < 1 && thing.kind !== "flower")) {
				continue;
			}

			const { spots } = blown.stem(thing.stem);
			const at = spots[thing.spot];
			// Fine lines run out from where they start once there's room for them, and rims come with them.
			const fineShare = clamp((share - 0.3) / 0.5, 0, 1);
			const rimShare = RIM_PARTS[share < 0.35 ? 2 : share < 0.7 ? 1 : 0];
			const asGrown = (loop: ILoop, isFine: boolean) =>
				drawnIn(isFine ? drawnIn(loop, loop.start, fineShare) : loop, at, share);
			const level = from + bandOf(thing) * EACH_BAND + thing.layer * EACH_LAYER;
			const name = only ? "Shadow" : NAMES[thing.kind];
			const put = (on: number, pen: IPen, loops: ILoop[], stroke?: TStroke) => {
				if (loops.length === 0 || (only && on % 6 !== BODY && on !== TOP)) {
					return;
				}

				if (share >= 1 || thing.kind === "tendril") {
					gather(level + on, { name, pen, stroke, set }, loops, ways);

					return;
				}

				const isFine = !!pen.lineWidth;
				const isBare = share < BARELY || ((isFine || stroke) && fineShare === 0);
				const drawn = isBare ? [] : loops.map((loop) => asGrown(loop, isFine));
				const own = pen.rim ? { ...pen, rim: pen.rim * rimShare } : pen;
				gather(level + on, { name, pen: own, stroke, set }, drawn, ways);
			};
			const drawing: IDrawing = {
				options,
				inks,
				fine,
				roomIn,
				rim,
				put: only
					? (on, { lineWidth, taper }, loops) => put(on, { color: only, lineWidth, taper }, loops)
					: put,
				stalk: (pen, loops) =>
					gather(
						stems,
						{ name: "Stems", pen: { ...pen, color: only ?? pen.color } },
						share < BARELY ? [] : share < 1 ? loops.map((loop) => drawnIn(loop, at, share)) : loops,
						ways,
					),
				body: (on, pen, loops) => {
					if (only) {
						put(on, { color: only }, loops);

						return;
					}

					put(on, isLine ? { ...pen, color: inks.ground, rimColor: undefined } : pen, loops);

					if (hasLines) {
						const color = options.lineColor ?? (isLine ? pen.color : inks.outline(pen.color));
						const lines = options.hasLines ? options : { ...options, ...PLAIN_LINE, lineWidth };
						const stroke = patternStrokeOf(lines, { kind: "solid", color });
						put(on + TOP - BODY - ROUND_IT, { color }, loops, stroke);
					}
				},
			};
			drawThing(drawing, thing, {
				at,
				grown: share,
				turn: blown.turnOf(whole),
				grew: whole.heading,
				way: wayAlong(spots, thing.spot),
				tail: spots.slice(0, thing.spot + 1),
			});
		}
	};
	const garden = gardenOf(options, own);
	const drawAll = (stage?: number) => {
		botanical.shadows.forEach((shadow, i) => {
			if (shadow.strength > 0) {
				const color = mixColors(inks.ground, inks.of(2), shadow.strength);
				const from = (i - botanical.shadows.length) * EACH_SHADOW;
				drawGarden(shadowOf(options, shadow, own), from, color, stage);
			}
		});
		drawGarden(garden, 0, null, stage);
	};

	if (!isWhole) {
		const look = JSON.stringify({
			...options,
			flowShift: isBlown,
			botanical: { ...botanical, growth: 0 },
		});
		const kept = placesToGrow.get(garden);

		if (kept?.look === look) {
			sheets.open(kept.places);
		} else {
			for (const stage of STAGES) {
				drawAll(stage);
			}

			placesToGrow.set(garden, { look, places: sheets.places() });
		}
	}

	drawAll();
	const edge = rectShape(left, top, box.maxX, box.maxY, {
		name: "Edge",
		fill: null,
		stroke: { ...NO_STROKE },
	} as Partial<TShape>);
	const isStill = given.botanical.growth === 1 && given.flowShift % 1 === 0;
	const shapes = sheets.shapes(given.box, inks.ground, isStill);
	const back = backdropOf(given, group.id, wrap);

	if (wrap) {
		// The tile's own clip cuts it off.
		return {
			shapes: [back, ...shapes.map((shape) => ({ ...shape, groupId: group.id }))],
			groups: [group],
		};
	}

	return {
		shapes: [back, ...[edge, ...shapes].map((shape) => ({ ...shape, groupId: inside.id }))],
		groups: [group, inside],
	};
};
