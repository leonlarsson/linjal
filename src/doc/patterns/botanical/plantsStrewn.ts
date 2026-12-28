import { clamp, degToRad, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import { wayAlong } from "../shared/growth";
import { atShareOf } from "../shared/outlines";
import { distanceAcross, heightOf, type IWrap, stepped, widthOf } from "../shared/wrap";

import {
	bareLeft,
	HAIR,
	leafGrown,
	planted,
	seedOf,
	sourceFor,
	sprigIn,
	stemBetween,
	tendrilGrown,
	twigTo,
	withEnd,
	withLeaves,
} from "./plantGrowing";
import { dealtFrom, dealtOrNone, dealtStems, MOST_THINGS } from "./plantsDealt";
import { type IGrowing, type IStem } from "./plantTypes";

const MOST_TRIES = 900;

/** Twigs into the widest bare places, the widest first, until none is wider than the fullness leaves. */
export const filled = (growing: IGrowing) => {
	const { own, room, unit, garden, isCut } = growing;
	const enough = unit * bareLeft(own.fullness);

	for (let tried = 0; tried < MOST_TRIES && garden.things.length < MOST_THINGS; tried++) {
		const { at, reach } = room.barest();

		if (reach < enough) {
			return;
		}

		// Thrown by the place, so what changes in one corner leaves the others as they were.
		const random = seededRandom(seedOf(growing, at));
		const here = { ...growing, random };
		const before = garden.things.length;
		const source = isCut ? null : sourceFor(growing, at, reach);

		if (isCut) {
			sprigIn(here, at, reach);
		} else if (source) {
			const { stem, spot, to } = source;
			const [x, y] = stem.spots[spot];
			const far = Math.hypot(to[0] - x, to[1] - y);
			const way = Math.atan2(to[1] - y, to[0] - x);
			const along = wayAlong(stem.spots, spot);
			const off = Math.atan2(Math.sin(way - along), Math.cos(way - along));
			const curl = dealtOrNone(stem.species.tendrils, random());

			if (
				curl &&
				reach < unit * 0.62 &&
				tendrilGrown(here, stem, spot, curl, off < 0 ? -1 : 1, {
					...{ stand: Math.abs(off) * 0.8, reach: Math.max(reach * 0.95, unit * 0.26) },
				})
			) {
			} else if (far < unit * 0.55 && reach < unit * 0.4) {
				const { leaves } = stem.species;

				if (leaves.length > 0) {
					const leaf = dealtFrom(leaves, random());
					leafGrown(here, stem, spot, {
						leaf,
						side: off < 0 ? -1 : 1,
						stand: Math.max(Math.abs(off), 0.02),
						length: Math.min(far + reach * 0.8, unit * stem.scale * leaf.sizeScale),
						least: 0.4,
					});
				}
			} else {
				const scale = stem.scale * clamp(reach / (unit * 0.62), 0.5, 1);
				const twig = planted(here, twigTo(here, stem, spot, to, { scale }));
				withEnd(here, twig, { radius: reach * 0.95, blooms: 0.5, isBud: random() < 0.4 });
				withLeaves(here, twig, 0.18, 0.86);
			}
		}

		// Whatever grew, the place isn't asked again: at the least it's as wide as it was.
		room.close(at, garden.things.length > before ? reach * 0.45 : reach * 0.8);
	}
};

/** How far apart the main stems run, as a share of a leaf. */
const TRAIL_ROOM = 3.3;

/** How large the flowers of a picture are beside each other, dealt out in turn. */
export const RANKS = [1.14, 0.66, 0.9, 0.56, 1, 0.74];

const entryOf = (spots: TVec[], { tile }: IWrap) => {
	const across = Math.abs(spots[spots.length - 1][0] - spots[0][0]) > HAIR;
	const [from, long, on] = across ? [tile.minX, widthOf(tile), 0] : [tile.minY, heightOf(tile), 1];
	const inside = spots.map((spot) => (((spot[on] - from + HAIR) % long) + long) % long);
	const isBack = spots[spots.length - 1][on] < spots[0][on];
	const best = isBack ? Math.max(...inside) : Math.min(...inside);

	return inside.indexOf(best) % (spots.length - 1);
};

export const trailing = (
	growing: IGrowing,
	{ room: asked = TRAIL_ROOM, swell: most = 0.34, hasBranches = true } = {},
) => {
	const { options, unit, random, round: wrap } = growing;
	const wanted = degToRad(options.angle);
	const ways = (
		[
			[1, 0],
			[0, 1],
			[1, 1],
			[1, -1],
		] as TVec[]
	).map((count) => ({ count, way: stepped(wrap, count[0], count[1]) }));
	const along = ways.reduce((best, one) => {
		const offOf = ({ way }: { way: TVec }) =>
			Math.abs(Math.sin(Math.atan2(way[1], way[0]) - wanted));

		return offOf(one) < offOf(best) - 1e-9 ? one : best;
	});
	// Run the way that's asked, not its opposite.
	const isBack = Math.cos(Math.atan2(along.way[1], along.way[0]) - wanted) < 0;
	const run: TVec = isBack ? [-along.way[0], -along.way[1]] : along.way;
	const other = along.count[0] === 0 ? stepped(wrap, 1, 0) : stepped(wrap, 0, 1);
	const long = Math.hypot(...run);
	const normal: TVec = [-run[1] / long, run[0] / long];
	const between = Math.abs(other[0] * normal[0] + other[1] * normal[1]);
	const count = Math.max(Math.round(between / (unit * asked)), 1);
	const room = between / count;
	const waves = Math.max(Math.round(long / (room * 2.15)), 1);
	const [startX, startY, phase] = [random(), random(), random()];
	const origin = atShareOf(wrap.tile, [startX, startY]);
	const stems: { stem: IStem; swing: (t: number) => number }[] = [];
	const dealt = dealtStems(growing, count);

	for (const [i, species] of dealt.entries()) {
		const [a, b, c] = [random(), random(), random()];
		const { stray } = options;
		const swell = room * lerp(0.1, most, species.arch);
		const swing = (t: number) =>
			swell *
			(Math.sin(TAU * (waves * t + phase + i * 0.5)) +
				stray * 0.3 * Math.sin(TAU * ((waves + 1) * t + a)) +
				stray * 0.24 * Math.sin(TAU * (Math.max(waves - 1, 1) * t + b)));
		const spotCount = Math.max(Math.ceil((long * 1.2) / (unit * 0.11)), 12);
		const from: TVec = [
			origin[0] + (other[0] * (i + (c - 0.5) * 0.16 * stray)) / count,
			origin[1] + (other[1] * (i + (c - 0.5) * 0.16 * stray)) / count,
		];
		const spots = Array.from({ length: spotCount + 1 }, (_, k): TVec => {
			const t = k / spotCount;
			const off = swing(t);

			return [from[0] + run[0] * t + normal[0] * off, from[1] + run[1] * t + normal[1] * off];
		});
		const width = unit * 0.05 * species.stemThickness;
		const time = { from: (i % 3) * 0.1, to: 0.9 + (i % 3) * 0.1, entry: entryOf(spots, wrap) };
		const stem = planted(growing, {
			...{ spots, species, width, taper: 1, parent: null, isEndless: true, scale: 1 },
			...time,
		});
		stems.push({ stem, swing });
	}

	// Into the hollow of each bend, a branch that leaves well before it and curls round.
	const branches: { twig: IStem; radius: number }[] = [];

	for (const [i, { stem }] of hasBranches ? stems.entries() : []) {
		const last = stem.spots.length - 1;

		for (let bend = 0; bend < waves * 2; bend++) {
			const crest = (bend + 0.5) / 2 / waves;
			const t = (((crest - phase - i * 0.5) % 1) + 1) % 1;
			const at = Math.round(t * last);
			const side = Math.sin(TAU * (waves * t + phase + i * 0.5)) > 0 ? 1 : -1;
			const [throwA, throwB] = [random(), random()];
			const back = Math.round((0.36 / waves) * last);
			const spot = Math.max(at - back, 1);
			const [x, y] = stem.spots[at];
			const reach = room * lerp(0.56, 0.7, throwA);
			const on = (room * lerp(0.02, 0.2, throwB)) / long;
			const to: TVec = [
				x - normal[0] * side * reach + run[0] * on,
				y - normal[1] * side * reach + run[1] * on,
			];
			branches.push({
				twig: planted(growing, twigTo(growing, stem, spot, to, { pull: 0.62, stand: 0.3 })),
				radius: room * 0.3,
			});
		}
	}

	const first = Math.floor(random() * RANKS.length);
	branches.forEach(({ twig, radius }, i) => {
		const rank = RANKS[(first + i) % RANKS.length];
		withEnd(growing, twig, { radius: radius * 1.12, rank, isLeading: rank > 0.8 });
	});

	for (const { twig } of branches) {
		withLeaves(growing, twig, 0.16, 0.84);
	}

	for (const { stem } of stems) {
		withLeaves(growing, stem, 0, 0.995);
	}
};

export type TLay = (growing: IGrowing) => void;

export const foliage: TLay = (growing) =>
	trailing(growing, { room: 1.75, swell: 0.55, hasBranches: false });

const strewnPlaces = ({ random, round, options: { box } }: IGrowing, count: number): TVec[] => {
	const places: TVec[] = [];

	for (let i = 0; i < count; i++) {
		let best: TVec = [0, 0];
		let most = -1;

		for (let tried = 0; tried < 14; tried++) {
			const at = atShareOf(box, [random(), random()]);
			const off = places.reduce(
				(least, one) => Math.min(least, distanceAcross(round, one, at)),
				Number.POSITIVE_INFINITY,
			);

			if (off > most) {
				most = off;
				best = at;
			}
		}

		places.push(best);
	}

	return places;
};

export const scattered: TLay = (growing) => {
	const { options, unit, random } = growing;
	const { box, stray } = options;
	const across = unit * 2.7;
	const count = clamp(Math.round((widthOf(box) * heightOf(box)) / across ** 2), 1, 400);
	const dealt = dealtStems(growing, count);
	const sprigs = strewnPlaces(growing, count).map(([x, y], i) => {
		const species = dealt[i];
		const [turn, long, bow] = [random(), random(), random()];
		const way = degToRad(options.angle) + (turn - 0.5) * TAU * stray;
		const reach = unit * lerp(1.05, 1.35, long);
		const [dx, dy] = [Math.cos(way) * reach, Math.sin(way) * reach];
		const arch = species.arch * (bow < 0.5 ? -1 : 1) * lerp(0.5, 1.2, Math.abs(bow - 0.5) * 2);

		return planted(
			growing,
			stemBetween(growing, [x - dx, y - dy], [x + dx * 0.8, y + dy * 0.8], arch, {
				species,
				scale: 0.86,
			}),
		);
	});
	const first = Math.floor(random() * RANKS.length);
	sprigs.forEach((sprig, i) => {
		const rank = RANKS[(first + i) % RANKS.length];
		withEnd(growing, sprig, { radius: unit * 0.75, rank, isLeading: rank > 0.8 });
	});

	for (const sprig of sprigs) {
		withLeaves(growing, sprig, 0.2, 0.86);
	}
};
