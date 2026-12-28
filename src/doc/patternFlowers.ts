import { mixColors } from "#/lib/color";
import { clamp, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import {
	facesUs,
	facingAt,
	type IFacing,
	type IRib,
	leafDrawn,
	lineThrough,
	petalLoop,
	petalRoom,
	ribAt,
	roundLoop,
	straight,
	type TLine,
} from "./patternLeaves";
import type { ILoop } from "./patternOpArtFigures";
import { BODY, type IDrawing, INSIDE, type ISeat, LINES, UNDER } from "./patternPlantInks";
import type { IFlowerGrown, TFlower } from "./patternPlants";

/**
 * Botanical's flowers. Each is one thing seen from where it happens to be: rings of petals that
 * stand up from its foot as bowls in one another, turned toward us or away. Full face, from the
 * side, half open and from behind are all the same flower, and what's nearer hides what's not.
 */

/** How a flower happens to be: settled as it grows, since it takes its room by it. */
export interface IFlowerLook {
	/** How far it's turned from us, in radians: 0 is full face, a quarter turn from the side. */
	view: number;
	/** How far its petals stand up round its heart: 0 lies flat, 1 is all but closed, 2 a tall cup. */
	cup: number;
	/** Not open at all yet. */
	isBud: boolean;
	/** How much of the green leaves under it there is to be seen, where it's opening: all, if not given. */
	held?: number;
}

/** How far a flower is turned from us where the green leaves that hold it begin to show. */
const SHOWS_CALYX = 0.95;

/** How far a flower's own bowl goes from lying flat to closed. */
const riseOf = (cup: number) => 0.12 + cup * 0.42;
const curlOf = (cup: number) => (cup <= 1 ? cup * 1.5 : lerp(1.5, 0.95, cup - 1));

/** How one happens to be, from numbers thrown for it; a leading one is open. */
export const flowerLookOf = (
	flower: TFlower,
	throws: number[],
	isLeading: boolean,
): IFlowerLook => {
	const { tilt, closedShare, form } = flower;
	const cup = clamp(flower.cup + (throws[6] - 0.5) * 0.24, 0, 1);
	const isBehind = !isLeading && form === "open" && throws[0] < tilt * 0.16;
	const view = isBehind
		? lerp(2.2, 2.75, throws[1])
		: throws[1] ** lerp(2, 0.4, tilt) * Math.min(tilt * 2.7, 1.45);

	if (form === "cup") {
		// Always from the side, or it isn't a cup.
		return { view: lerp(1.2, 1.5, throws[1]), cup: lerp(1.35, 1.65, throws[6]), isBud: false };
	}

	const closed = closedShare * (isLeading ? 0.4 : 1);

	if (throws[7] < closed) {
		const isBud = !isLeading && throws[7] < closed * 0.55;

		return {
			view: lerp(0.95, 1.4, throws[1]),
			cup: Math.max(cup, lerp(0.7, 0.95, throws[6])),
			isBud,
		};
	}

	// Turned all the way to the side it's a flower held half up, not a plate seen edge on.
	const held = clamp((view - 0.8) / 0.5, 0, 1) * (isBehind ? 0 : 1);

	return { view, cup: Math.max(cup, held * lerp(0.46, 0.62, throws[6])), isBud: false };
};

/** How far one is turned from us as a bud: seen from the side, as it stands on its stem. */
const BUD_VIEW = 1.2;

/** A look part of the way to it from a bud's: closed, then opening and turning to where it looks. */
export const flowerOpening = (look: IFlowerLook, open: number): IFlowerLook => {
	if (open >= 1 || look.isBud) {
		return look;
	}

	const view = look.view > BUD_VIEW ? look.view : lerp(BUD_VIEW, look.view, open);
	const showing = clamp((view - SHOWS_CALYX) / (BUD_VIEW - SHOWS_CALYX), 0, 1);

	return {
		...look,
		view,
		cup: lerp(Math.max(1, look.cup), look.cup, open),
		held: look.view > SHOWS_CALYX ? 1 : showing,
	};
};

/** The room one takes, in shares of its radius: how far on from its stem its middle is, and how wide. */
export const roomOfLook = ({ view, cup, isBud }: IFlowerLook) => {
	if (isBud) {
		return { on: 0.1, r: 0.5 };
	}

	const facing: IFacing = {
		...{ at: [0, 0], heading: 0, view, reach: 1 },
		...{ rise: riseOf(cup), curl: curlOf(cup) },
	};
	const [far] = facingAt(facing, 0, 1);
	const [near] = facingAt(facing, Math.PI, 1);
	const wide = Math.abs(facingAt(facing, Math.PI / 2, 1)[1]);
	const [low, high] = [Math.min(far, near, -0.12), Math.max(far, near)];

	return { on: (low + high) / 2, r: Math.max(wide, (high - low) / 2) * 0.97 };
};

/** Levels for one stage of a flower: petals side by side lie on each other in three rows at most. */
const [EACH_ROW, EACH_STAGE] = [6, 18];

interface IPetal {
	angle: number;
	half: number;
	reach: number;
	/** Which row it's in: 0 under its neighbors, 1 over them. */
	row: number;
}

/** Where the stem comes in to a flower from as both grew, as an angle on the page. */
const cameFrom = ({ stem, spot, radius }: IFlowerGrown) => {
	const [at, tail] = [stem.spots[spot], stem.spots.slice(0, spot + 1)];
	const from =
		[...tail].reverse().find(([x, y]) => Math.hypot(x - at[0], y - at[1]) > radius * 0.85) ??
		tail[0];

	return Math.atan2(from[1] - at[1], from[0] - at[0]);
};

const turnBetween = (a: number, b: number) =>
	Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** The green leaves that hold a flower, and what they sit on. */
const drawCalyx = (
	{ inks, body, rim }: IDrawing,
	thing: IFlowerGrown,
	facing: IFacing,
	level: number,
	turned: number,
) => {
	const { stem } = thing;
	const radius = thing.radius * (thing.look.held ?? 1);
	const color = inks.of(stem.species.stemColorNumber);
	const isBehind = facing.view > Math.PI / 2;
	const own: IFacing = {
		...facing,
		rise: facing.rise * 0.8,
		reach: radius * (isBehind ? 0.46 : 0.36),
	};
	const angles = [0, 1, 2, 3, 4]
		.map((i) => turned + (i / 5) * TAU)
		.filter((angle) => facesUs(own, angle, 0.2) <= 0);
	const sepals = angles.map((angle) =>
		petalLoop(own, angle, 0.36, radius * 0.03, own.reach, "pointed"),
	);
	const [, across] = facingAt({ ...facing, at: [0, 0], heading: 0 }, Math.PI / 2, radius * 0.16);

	if (thing.flower.form !== "cup") {
		body(level + BODY, { color, rim: rim * 0.35 }, sepals);
	}

	body(level + EACH_ROW + BODY, { color }, [
		roundLoop(facing.at, Math.abs(across), isBehind ? 0.9 : 0.72, facing.heading),
	]);
};

/** A flower with its petals in rings, however it's turned and however far it's open. */
const drawRings = (drawing: IDrawing, thing: IFlowerGrown, { at, turn, grew, tail }: ISeat) => {
	const { options, inks, put, body, fine, rim, roomIn } = drawing;
	const { flower, throws, look, radius, stem } = thing;
	const { drawing: way, detail } = options.botanical;
	const isLine = way === "line";
	const { view, cup } = look;
	const heading = thing.heading + turn;
	const random = seededRandom(Math.floor(throws[5] * 1e9));
	// A small one has fewer rings: they'd be nothing but their edges.
	const isSmall = roomIn(radius) < 52;
	const rings = flower.petals.filter(
		(_, i, all) => !isSmall || all.length < 4 || i % 2 === 0 || i === all.length - 1,
	);
	const ownRim = Math.min(rim, radius * 0.05);
	const isCup = flower.form === "cup";
	const edgeWidth = Math.min(isSmall || isCup ? fine * 0.9 : fine * 1.5, radius * 0.03);
	const last = rings.length - 1;
	const from = cameFrom(thing);
	const isTurned = Math.sin(Math.min(view, Math.PI / 2));
	let turned = random() * TAU;
	const facingOf = (index: number, reach: number): IFacing => {
		// Each ring stands up steeper than the one round it.
		const standing = clamp(
			cup * 0.9 + (last > 0 ? (index / last) * 0.36 : 0),
			0,
			Math.max(cup, 1.05),
		);

		return { at, heading, view, rise: riseOf(standing), curl: curlOf(standing), reach };
	};
	rings.forEach((ring, index) => {
		const count = Math.max(
			ring.petalCount +
				(ring.petalCount > 4 && ring.form !== "narrow" ? Math.floor(random() * 3) - 1 : 0),
			3,
		);
		const reach = radius * ring.reach * lerp(0.95, 1.05, random());
		const room = petalRoom(count);
		const facing = facingOf(index, reach);
		const foot = radius * Math.max(flower.heartSize * 0.55, 0.05);
		// The more they stand up the less room there is, so they lie over each other sooner.
		const wide = ring.form === "narrow" ? ring.width : ring.width * (1 + Math.min(cup, 1) * 0.55);
		const isOverlapped = wide > 1.04;
		turned += ring.turn * room * 2 + room + (random() - 0.5) * room * 0.6;

		if (isCup) {
			// One petal in front, and the next ring's between them.
			turned = Math.PI + index * room + (throws[4] - 0.5) * 0.9;
		}

		const petals = Array.from({ length: count }, (_, i): IPetal => {
			const [a, b, c] = [random(), random(), random()];

			return {
				angle: turned + (i / count) * TAU + (a - 0.5) * room * 0.24,
				half: room * wide * (1 - 0.1 * b),
				reach: reach * (1 - (isOverlapped ? 0.17 : 0.1) * c),
				row: !isOverlapped ? 0 : i === count - 1 && count % 2 ? 2 : i % 2,
			};
		});
		const color = inks.of(ring.colorNumber);
		const deep = ring.footColorNumber ? inks.of(ring.footColorNumber) : inks.glow(color);
		// Inside the bowl it's in its own shade: more so further in, and as it's turned away.
		const isSame = index > 0 && rings[index - 1].colorNumber === ring.colorNumber;
		const asked = (isSame ? index * 0.16 : 0) + isTurned * (0.12 + Math.min(cup, 1) * 0.3);
		// One of a few shades, so flowers that differ a little are drawn together.
		const shade = clamp(Math.round(asked / 0.15) * 0.15, 0, 0.75);
		const inside = mixColors(color, deep, shade);
		const line = isLine ? color : mixColors(deep, inks.ground, 0.22);
		const isCovered = (rings[index + 1]?.reach ?? 0) > ring.reach * 0.62;
		const isWithin = (petal: IPetal) => facesUs(facing, petal.angle) > 0;
		// Seen all but edge on, a petal is a sliver: nothing shows in it, and its frills would be thorns.
		const isSliver = (petal: IPetal) =>
			Math.abs(facesUs(facing, petal.angle)) < (isSmall ? 0.5 : 0.34);
		const cut = (petal: IPetal, half: number, start: number, end: number, form = ring.form) => {
			const own = (isSliver(petal) || isSmall) && form === "frilled" ? "round" : form;

			return petalLoop(facing, petal.angle, petal.half * half, start, end, own);
		};

		if (index === 0 && !isLine && !isOverlapped && count < 7 && view < 1) {
			// The green leaves under it, seen between its petals.
			const between = petals.map((petal, i) => {
				const next = petals[(i + 1) % count].angle + (i === count - 1 ? TAU : 0);

				return petalLoop(
					facing,
					(petal.angle + next) / 2,
					room * 0.42,
					foot,
					reach * 0.62,
					"pointed",
				);
			});
			put(UNDER, { color: inks.of(stem.species.stemColorNumber) }, between);
		}

		for (const side of [true, false]) {
			const stage = side ? index : last * 2 + 2 - index;
			const [front, own] = side
				? [inside, petals.filter(isWithin)]
				: [color, petals.filter((one) => !isWithin(one))];

			for (const row of isOverlapped ? [0, 1, 2] : [0]) {
				const level = stage * EACH_STAGE + row * EACH_ROW;
				const here = own.filter((one) => one.row === row);
				const open = here.filter((one) => !isSliver(one));
				// Rings lie on each other in the flower's own shade, and on the rest in the ground's color,
				// but for the petals its stem goes in under, so that it does: those it goes in under as they
				// grew, or petals would gain and lose their edge as the breeze has the flower nod.
				const outer = here.filter((one) => {
					if (isSliver(one)) {
						return false;
					}

					const [x, y] = facingAt({ ...facing, at: [0, 0], heading: grew }, one.angle, reach);

					return index > 0 || turnBetween(Math.atan2(y, x), from) > 0.62 || view > 0.9;
				});
				const joined = here.filter((one) => !outer.includes(one));
				const isApart = isLine || (index === 0 && side);
				const rims = isApart ? { rim: ownRim } : { rim: edgeWidth, rimColor: deep };

				for (const [these, pen] of [
					[outer, rims],
					[joined, {}],
				] as const) {
					if (these.length > 0) {
						body(
							level + BODY,
							{ color: front, ...pen },
							these.map((one) => cut(one, 1, foot, one.reach)),
						);
					}
				}

				if (way === "shaded" && side && ring.footReach > 0.02 && open.length > 0) {
					put(
						level + INSIDE,
						{ color: mixColors(inside, deep, 0.8) },
						open.map((one) =>
							cut(one, 0.7, foot, foot + (one.reach - foot) * ring.footReach, "pointed"),
						),
					);
				}

				if (detail > 0.2 && roomIn(reach) > 40 && open.length > 0 && !(side && isCovered)) {
					const offs = ring.form === "narrow" ? [0] : side ? [-0.34, 0, 0.34] : [-0.42, 0, 0.42];
					put(
						level + LINES,
						{ color: line, lineWidth: fine },
						open.flatMap((one) =>
							offs.map((off) => {
								const [a, b] = side
									? [0.14, off === 0 ? 0.66 : 0.5]
									: [0.2, off === 0 ? 0.74 : 0.6];
								const spot = (t: number) =>
									facingAt(
										facing,
										one.angle + off * one.half * lerp(0.55, 1, t),
										foot + (one.reach - foot) * t,
									);

								return lineThrough([spot(a), spot((a + b) / 2), spot(b)]);
							}),
						),
					);
				}
			}
		}
	});
	const outermost = facingOf(0, radius);

	if (view < Math.PI / 2 - 0.05) {
		drawHeart(drawing, thing, facingOf(last, radius), (last + 1) * EACH_STAGE, random() * TAU);
	}

	const top = (last * 2 + 3) * EACH_STAGE;
	const calyxTurn = random() * TAU;

	if (view > SHOWS_CALYX) {
		drawCalyx(drawing, thing, outermost, top, calyxTurn);
	}

	if (view > Math.PI / 2) {
		// From behind its stem lies over it.
		// As much of it as was over the flower when both grew: the same spots however it's bent since.
		const [restX, restY] = stem.spots[thing.spot];
		const isOver = ([x, y]: TVec) => Math.hypot(x - restX, y - restY) < radius * 1.25;
		const over = tail.filter((_, i) => isOver(stem.spots[i]));
		const width = lerp(1, stem.taper, 0.85) * stem.width;
		put(
			top + EACH_ROW * 2 + LINES,
			{ color: inks.of(stem.species.stemColorNumber), lineWidth: width },
			over.length > 1 ? [lineThrough(over)] : [],
		);
	}
};

/** The heart of a flower and the threads that stand round it, each with its grain. */
const drawHeart = (
	{ options, inks, put, body, fine, rim, roomIn }: IDrawing,
	{ flower, radius }: IFlowerGrown,
	facing: IFacing,
	level: number,
	turned: number,
) => {
	const color = inks.of(flower.heartColorNumber);
	const heart = radius * flower.heartSize;
	const count = roomIn(radius) > 14 ? flower.stamenCount : 0;
	const own: IFacing = { ...facing, rise: 0.75, curl: 0.3, reach: radius };
	const squash = Math.max(Math.cos(facing.view), 0.5);
	const up = Math.sin(facing.view) * heart * 0.55;
	const middle: TVec = [
		facing.at[0] + Math.cos(facing.heading) * up,
		facing.at[1] + Math.sin(facing.heading) * up,
	];
	const threads = Array.from({ length: count }, (_, i) => {
		const angle = turned + ((i + 0.3 * (i % 3)) / count) * TAU;

		return { angle, far: heart * 1.25 + radius * [0.11, 0.2, 0.15][i % 3] };
	});

	if (options.botanical.detail > 0.2 && roomIn(radius) > 34 && heart > 0) {
		put(
			level + UNDER,
			{ color: mixColors(color, inks.ground, 0.35), lineWidth: fine * 0.8 },
			threads.map(({ angle, far }) =>
				straight(facingAt(own, angle, heart * 0.7), facingAt(own, angle, far)),
			),
		);
	}

	if (threads.length > 0) {
		const dot = Math.max(radius * 0.034, 0.8);

		// Neighbors on levels of their own: two that touch in one shape would cut each other out.
		for (const [i, on] of [BODY, INSIDE].entries()) {
			put(
				level + on,
				{ color },
				threads
					.filter((_, k) => k % 2 === i)
					.map(({ angle, far }) => roundLoop(facingAt(own, angle, far), dot)),
			);
		}
	}

	if (heart > 0) {
		body(level + EACH_ROW + BODY, { color, rim: rim * 0.5 }, [
			roundLoop(middle, heart, squash, facing.heading),
		]);
	}

	if (options.botanical.drawing !== "flat" && roomIn(heart) > 8) {
		// Its crown: strokes that run out from its middle.
		const [cos, sin] = [Math.cos(facing.heading), Math.sin(facing.heading)];
		const spot = (angle: number, far: number): TVec => {
			const [x, y] = [Math.cos(angle) * heart * far * squash, Math.sin(angle) * heart * far];

			return [middle[0] + x * cos - y * sin, middle[1] + x * sin + y * cos];
		};
		put(
			level + EACH_ROW + LINES,
			{ color: mixColors(color, inks.ground, 0.45), lineWidth: fine * 0.9 },
			Array.from({ length: 7 }, (_, i) => {
				const angle = turned + (i / 7) * TAU;

				return straight(spot(angle, 0.24), spot(angle, 0.66));
			}),
		);
	}
};

const PLAIN = { parts: 0, depth: 0, sharpness: 0, teeth: 0 } as const;

/** A flower not open yet: a drop of its color, held by its green leaves. */
const drawBud = (drawing: IDrawing, thing: IFlowerGrown, { at, turn }: ISeat) => {
	const { options, inks, body, put, fine, rim, roomIn } = drawing;
	const { flower, stem, throws } = thing;
	const radius = thing.radius * 0.66;
	const heading = thing.heading + turn;
	const lie = { turn: 0, shadeSide: 1, fold: 0, veins: -1, ribWidth: 0, roomIn } as const;
	const foot: TVec = [
		at[0] - Math.cos(heading) * radius * 0.35,
		at[1] - Math.sin(heading) * radius * 0.35,
	];
	const ribOf = (off: number, length: number): IRib => ({
		...{ base: foot, heading: heading + off, bend: -off * 1.3, length },
	});
	const drop = (off: number, half: number, length: number, tip: number) =>
		leafDrawn(ribOf(off, length), { form: "blade", half, belly: 0.42, tip, ...PLAIN }, lie).bodies;
	const color = inks.of(flower.petals[0]?.colorNumber ?? flower.heartColorNumber);
	const deep = inks.glow(color);
	const green = inks.of(stem.species.stemColorNumber);
	// Some have only begun to show their color, others are all but open.
	const showing = lerp(1.55, 2.05, throws[2]);
	const wide = lerp(0.3, 0.38, throws[3]);
	body(
		BODY,
		{ color: mixColors(color, deep, 0.45), rim },
		drop(-0.12, wide, radius * showing, 0.35),
	);
	const over = drop(0.14, wide * 0.78, radius * showing * 0.95, 0.4);
	body(EACH_ROW + BODY, { color, rim: fine * 1.5, rimColor: deep }, over);

	if (options.botanical.detail > 0.2 && roomIn(radius) > 30) {
		const rib = ribOf(0.14, radius * showing * 0.95);
		put(EACH_ROW + LINES, { color: mixColors(deep, inks.ground, 0.2), lineWidth: fine }, [
			lineThrough([0.45, 0.62, 0.8].map((t) => ribAt(rib, t))),
		]);
	}

	const sepals = [-0.62, 0.62].flatMap((off) =>
		drop(off, 0.2, radius * lerp(1.05, 1.3, throws[4]), 0.6),
	);
	body(EACH_STAGE + BODY, { color: green, rim: rim * 0.35 }, sepals);
	body(
		EACH_STAGE + EACH_ROW + BODY,
		{ color: green, rim: rim * 0.35 },
		drop(0.02, 0.24, radius * 0.95, 0.6),
	);
};

/** Small flowers up the end of a stem, or on spokes from it. */
const drawHead = (drawing: IDrawing, thing: IFlowerGrown, { at, turn }: ISeat) => {
	const { inks, put, body, fine, rim, roomIn } = drawing;
	const { flower, throws, stem, radius } = thing;
	const heading = thing.heading + turn;
	const green = inks.of(stem.species.stemColorNumber);
	const [ring] = flower.petals;
	const color = inks.of(ring?.colorNumber ?? flower.heartColorNumber);
	// Heads side by side lie in two rows, on levels of their own: in one they'd cut each other out.
	const rows: [ILoop[], ILoop[]] = [[], []];
	const hearts: [ILoop[], ILoop[]] = [[], []];

	if (flower.form === "spike") {
		const long = radius * lerp(1.9, 2.5, throws[2]);
		const rib: IRib = { base: at, heading, bend: (throws[3] - 0.5) * 0.7, length: long };
		const pairs = 7 + Math.floor(throws[4] * 4);

		for (let i = 0; i < pairs; i++) {
			const t = i / pairs;
			const base = ribAt(rib, lerp(0.02, 0.92, t));
			const way = heading + rib.bend * t;

			for (const side of [1, -1]) {
				const each = radius * lerp(0.5, 0.16, t);
				const own: IRib = {
					...{ base, heading: way + side * lerp(1.05, 0.5, t), bend: -side * 0.5, length: each },
				};
				const lie = { turn: 0, shadeSide: 1, fold: 0, veins: -1, ribWidth: 0, roomIn } as const;
				rows[0].push(
					...leafDrawn(own, { form: "blade", half: 0.24, belly: 0.62, tip: 0.15, ...PLAIN }, lie)
						.bodies,
				);
			}
		}

		rows[0].push(roundLoop(ribAt(rib, 0.97), radius * 0.07));
		put(UNDER, { color: green, lineWidth: Math.max(fine, radius * 0.05) }, [
			lineThrough([0, 0.35, 0.7, 1].map((t) => ribAt(rib, t))),
		]);
	} else {
		const spokes = 9 + Math.floor(throws[2] * 2) * 2;
		const spread = lerp(1.9, 2.5, throws[3]);
		const foot: TVec = [
			at[0] - Math.cos(heading) * radius * 0.45,
			at[1] - Math.sin(heading) * radius * 0.45,
		];
		const lines: TLine[] = [];

		for (let i = 0; i < spokes; i++) {
			const off = i / (spokes - 1) - 0.5;
			const way = heading + off * spread;
			// Every other one is shorter, and stands before the rest.
			const row = i % 2;
			const reach = lerp(1.32, 1.05, Math.abs(off) * 2) * (row ? 0.8 : 1);
			const far = radius * reach * lerp(0.95, 1.05, throws[i % 8]);
			const own: IRib = { base: foot, heading: way - off * 0.7, bend: off * 1.4, length: far };
			lines.push(lineThrough([0, 0.33, 0.66, 1].map((t) => ribAt(own, t))));
			const tip = ribAt(own, 1);
			const each = radius * 0.075;
			hearts[row].push(roundLoop(tip, each));

			for (let k = 0; k < 6; k++) {
				const round = way + (k / 6) * TAU;
				const [x, y] = [Math.cos(round) * each * 2.1, Math.sin(round) * each * 2.1];
				rows[row].push(roundLoop([tip[0] + x, tip[1] + y], each * 0.92));
			}
		}

		put(UNDER, { color: green, lineWidth: Math.max(fine, radius * 0.035) }, lines);
	}

	rows.forEach((loops, row) => {
		body(row * EACH_ROW + BODY, { color, rim: rim * 0.4 }, loops);
		put(row * EACH_ROW + INSIDE, { color: inks.of(flower.heartColorNumber) }, hearts[row]);
	});
};

export const drawFlower = (drawing: IDrawing, thing: IFlowerGrown, seat: ISeat) => {
	const { form, petals } = thing.flower;

	if (form === "spike" || form === "umbel") {
		drawHead(drawing, thing, seat);
	} else if (thing.look.isBud || petals.length === 0) {
		drawBud(drawing, thing, seat);
	} else {
		drawRings(drawing, thing, seat);
	}
};
