import { clamp, degToRad, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import {
	archedTo,
	type IRoom,
	type IRound,
	lengthOfSpots,
	roomIn,
	wayAlong,
} from "./patternGrowth";
import { type IRib, ribAt, widthsOf } from "./patternLeaves";
import { atShareOf, middleOf, type TPatternOptions, throwOfId } from "./patternParts";
import { distanceAcross, heightOf, type IWrap, stepped, widthOf, wrapOf } from "./patternWrap";

/**
 * Botanical's plants, grown: a style lays its main stems, each sends out what its composition is
 * made of, leaves sit along all of them, and then the widest bare place left gets a twig from the
 * nearest stem, again and again, until it's as full as asked. So a fuller picture is the emptier
 * one with more grown into it.
 */

export type TBotanical = TPatternOptions["botanical"];
export type TSpecies = TBotanical["species"][number];
export type TLeaf = TSpecies["leaves"][number];
export type TFlower = TSpecies["flowers"][number];
export type TBerries = TSpecies["berries"][number];
export type TTendrils = TSpecies["tendrils"][number];

export interface IStem {
	spots: TVec[];
	species: TSpecies;
	/** How wide it is where it starts, in px. */
	width: number;
	/** How wide its end is, as a share of that. */
	taper: number;
	/** What it grows from, and at which of that one's spots. */
	parent: { stem: IStem; spot: number } | null;
	/** It goes on into its own copy, so it has no root to bend from. */
	isEndless: boolean;
	/** When it starts to grow and when it's done, in steps of its own. */
	from: number;
	to: number;
	/** How large what's on it is, as a share of the rest. */
	scale: number;
}

interface IThingAt {
	stem: IStem;
	/** Which of the stem's spots it sits at. */
	spot: number;
	/** Which way it goes, in radians. */
	heading: number;
	/** What lies under it: 0 for nothing. */
	layer: number;
	rounds: IRound[];
	/** A number from 0 to 1 for each thing about it that's thrown. */
	throws: number[];
}

export interface ILeafGrown extends IThingAt {
	kind: "leaf";
	leaf: TLeaf;
	length: number;
	bend: number;
	stalk: number;
	side: 1 | -1;
}

export interface IFlowerGrown extends IThingAt {
	kind: "flower";
	flower: TFlower;
	radius: number;
}

export interface IBerriesGrown extends IThingAt {
	kind: "berries";
	berries: TBerries;
	radius: number;
}

export interface ITendrilGrown extends IThingAt {
	kind: "tendril";
	tendrils: TTendrils;
	radius: number;
	side: 1 | -1;
}

export type TGrown = ILeafGrown | IFlowerGrown | IBerriesGrown | ITendrilGrown;

export interface IGarden {
	stems: IStem[];
	things: TGrown[];
}

/** One of a list by how often each comes up; `roll` is from 0 to 1. */
const dealtFrom = <T extends { share: number }>(list: T[], roll: number): T => {
	const whole = list.reduce((sum, { share }) => sum + share, 0);
	let left = roll * whole;
	for (const one of list) {
		left -= one.share;
		if (left < 0) {
			return one;
		}
	}
	return list[list.length - 1];
};

/** One of a list, or none as often as their shares leave over. */
const dealtOrNone = <T extends { share: number }>(list: T[], roll: number): T | null => {
	const whole = Math.max(
		list.reduce((sum, { share }) => sum + share, 0),
		1,
	);
	let left = roll * whole;
	for (const one of list) {
		left -= one.share;
		if (left < 0) {
			return one;
		}
	}
	return null;
};

/** So many of a list, dealt so that each comes up as evenly as its share allows. */
const dealtInTurn = <T extends { share: number }>(list: T[], count: number, roll: number): T[] => {
	const whole = list.reduce((sum, { share }) => sum + share, 0) || 1;
	const owed = list.map(({ share }, i) => (share / whole) * (i === 0 ? roll : 1 - roll));
	return Array.from({ length: count }, () => {
		let next = 0;
		list.forEach(({ share }, i) => {
			owed[i] += share / whole;
			if (owed[i] > owed[next] + 1e-9) {
				next = i;
			}
		});
		owed[next] -= 1;
		return list[next];
	});
};

/** The most things a picture is grown of. */
const MOST_THINGS = 3600;

/** The rounds a leaf stands in: a little slimmer than it is to press with, and all of it to cover. */
const roundsOfLeaf = (rib: IRib, leaf: TLeaf): IRound[] => {
	const half = Math.max(rib.length * leaf.width * 0.5, 1);
	if (leaf.form === "palm") {
		return [{ at: ribAt(rib, 0.42), r: rib.length * 0.42, cover: rib.length * 0.8 }];
	}
	const widths = widthsOf(leaf.belly, leaf.tip);
	const count = clamp(Math.round(rib.length / (half * 1.7)), 3, 8);
	const [from, to] = [0.1, 0.94];
	const between = (rib.length * (to - from)) / (count - 1) / 2;
	return Array.from({ length: count }, (_, i) => {
		const t = lerp(from, to, i / (count - 1));
		// Lobes and leaflets lean forward, so they reach on past how wide it is there.
		const wide = half * Math.max(widths(t), leaf.form === "blade" ? 0.1 : 0.4);
		return {
			at: ribAt(rib, t),
			r: Math.max(wide * 0.9, rib.length * 0.012),
			cover: Math.hypot(wide, between) * 1.05,
		};
	});
};

interface IGrowing {
	options: TPatternOptions;
	own: TBotanical;
	room: IRoom;
	/** The longest leaf, in px. */
	unit: number;
	garden: IGarden;
	random: () => number;
	/** The tile it goes round on, or the picture as if it were one. */
	round: IWrap;
	/** Bare places get cut sprigs of their own, not twigs from what's there. */
	isCut: boolean;
	lushness: number;
}

/** A stem's number in the room and that of the one it grows from: what sits on it may touch both. */
const stemNumbers = ({ stems }: IGarden, stem: IStem) =>
	[stem, stem.parent?.stem].flatMap((one) => (one ? [-1 - stems.lastIndexOf(one)] : []));

/** The room a flower takes: a round, or several up a spike. */
const roundsOfFlower = ({ form }: TFlower, at: TVec, heading: number, radius: number): IRound[] => {
	const on = (far: number): TVec => [
		at[0] + Math.cos(heading) * radius * far,
		at[1] + Math.sin(heading) * radius * far,
	];
	if (form === "spike") {
		return [0.1, 0.75, 1.4, 1.95].map((far, i) => ({ at: on(far), r: radius * (0.42 - i * 0.07) }));
	}
	return form === "open" ? [{ at, r: radius }] : [{ at: on(0.35), r: radius * 0.86 }];
};

/** Puts a stem in the garden, and in the room it takes. */
const planted = (growing: IGrowing, stem: IStem): IStem => {
	const { garden, room } = growing;
	garden.stems.push(stem);
	const r = Math.max(stem.width / 2, 0.5);
	const spots = stem.spots.map((_, i) => i).filter((i) => i > 0 || !stem.parent);
	room.add(
		spots.map((i) => ({ at: stem.spots[i], r })),
		-garden.stems.length,
		spots,
	);
	return stem;
};

/** How hard rounds would press on what's there, as a share of the smaller of two: 1 is wholly over it. */
const pressOf = ({ room }: IGrowing, rounds: IRound[], stems: number[]) => {
	let worst = 0;
	for (const { at, r } of rounds) {
		room.near(at, r, (stood, off) => {
			if (off >= r) {
				return;
			}
			if (stood.owner < 0) {
				if (!stems.includes(stood.owner)) {
					worst = Math.max(worst, ((r - off) / (r + stood.r)) * 0.42);
				}
				return;
			}
			worst = Math.max(worst, (r - off) / (2 * Math.min(r, stood.r)));
		});
	}
	return worst;
};

/** Which band something is drawn in, those above over those below: leaves, then berries, then flowers. */
export const BANDS: Record<TGrown["kind"], number> = { tendril: 0, leaf: 1, berries: 2, flower: 3 };

/** Adds something to the garden, over whatever of its own band it lies on. */
const added = (growing: IGrowing, thing: TGrown) => {
	const { garden, room } = growing;
	const { things } = garden;
	const taken = new Set<number>();
	for (const { at, r, cover = r } of thing.rounds) {
		room.near(at, cover, ({ owner, r: thick, cover: wide }, off) => {
			const other = things[owner];
			if (other && off + thick < cover + wide && BANDS[other.kind] === BANDS[thing.kind]) {
				taken.add(other.layer);
			}
		});
	}
	// The lowest layer with nothing it lies on: a few of them do for a whole picture.
	let layer = 0;
	while (taken.has(layer)) {
		layer++;
	}
	things.push({ ...thing, layer });
	room.add(thing.rounds, things.length - 1);
};

const LEAF_SIZES = [1, 0.86, 0.72, 0.6, 0.48];
const LEAF_TURNS = [0, 0.22, -0.2, 0.42];

/** A leaf at a spot of a stem, as large as there's room for; none where there isn't. */
const leafGrown = (
	growing: IGrowing,
	stem: IStem,
	spot: number,
	{
		leaf,
		side,
		stand,
		length,
		press = growing.own.overlap * growing.lushness,
		least = 0.45,
	}: {
		leaf: TLeaf;
		side: 1 | -1;
		/** How far it stands out from the stem, in radians: 0 for one at its end. */
		stand: number;
		length: number;
		press?: number;
		least?: number;
	},
): boolean => {
	const throws = Array.from({ length: 6 }, growing.random);
	const { stray } = growing.options;
	const way = wayAlong(stem.spots, spot);
	const wanted = length * (1 + (throws[0] - 0.5) * 0.5 * stray);
	const off = (throws[1] - 0.5) * 0.5 * stray;
	const ownStems = stemNumbers(growing.garden, stem);
	for (const size of LEAF_SIZES.filter((one) => one >= least)) {
		for (const turn of stand === 0 ? [0] : LEAF_TURNS) {
			const heading = way + side * (stand + turn) + off;
			const long = wanted * size;
			const stalk = stand === 0 ? 0 : stem.width * 0.5 + long * 0.07;
			// Back towards the way the stem goes, or away from it.
			const bend = -side * leaf.arch * lerp(0.6, 1.25, throws[2]) * 1.1;
			const [x, y] = stem.spots[spot];
			const rib: IRib = {
				base: [x + Math.cos(heading) * stalk, y + Math.sin(heading) * stalk],
				heading,
				bend,
				length: long,
			};
			const rounds = roundsOfLeaf(rib, leaf);
			if (pressOf(growing, rounds, ownStems) <= press * 0.75) {
				const grown = { kind: "leaf", stem, spot, heading, layer: 0, rounds, throws } as const;
				added(growing, { ...grown, leaf, length: long, bend, stalk, side });
				return true;
			}
		}
	}
	return false;
};

/** A tendril at a spot of a stem, where there's room for it to curl. */
const tendrilGrown = (
	growing: IGrowing,
	stem: IStem,
	spot: number,
	tendrils: TTendrils,
	side: 1 | -1,
) => {
	const throws = Array.from({ length: 4 }, growing.random);
	const radius = growing.unit * 0.3 * stem.scale * tendrils.sizeScale * lerp(0.7, 1.1, throws[0]);
	const heading = wayAlong(stem.spots, spot) + side * lerp(0.5, 0.9, throws[1]);
	const [x, y] = stem.spots[spot];
	const rounds = [
		{
			at: [x + Math.cos(heading) * radius * 1.5, y + Math.sin(heading) * radius * 1.5] as TVec,
			r: radius * 0.7,
		},
	];
	if (pressOf(growing, rounds, stemNumbers(growing.garden, stem)) <= 0.2) {
		const thing = { stem, spot, heading, layer: 0, rounds, throws, side };
		added(growing, { ...thing, kind: "tendril", tendrils, radius });
	}
};

/** How far apart the leaves on a stem sit, in px. */
const leafStep = ({ unit, lushness }: IGrowing, { species, scale }: IStem, leaf: TLeaf) =>
	Math.max((unit * scale * leaf.sizeScale * species.leafSpacing) / lushness ** 0.4, unit * 0.05, 3);

/** Leaves along a stem, from a share of the way along it to another. */
const withLeaves = (growing: IGrowing, stem: IStem, from: number, to: number) => {
	const { species, spots } = stem;
	const whole = lengthOfSpots(spots);
	const stepOfSpots = whole / (spots.length - 1);
	const order = species.leafOrder;
	let side: 1 | -1 = growing.random() < 0.5 ? 1 : -1;
	let along = whole * from;
	while (along < whole * to && growing.garden.things.length < MOST_THINGS) {
		const leaf = dealtFrom(species.leaves, growing.random());
		const t = along / whole;
		const spot = clamp(Math.round(along / stepOfSpots), 0, spots.length - 1);
		// A little short at the foot, and shorter and shorter towards the end.
		const profile = stem.isEndless ? 1 : Math.min(0.74 + t * 1.6, 1) * lerp(1, 0.5, t ** 1.6);
		const stand = degToRad(species.leafAngle) * (stem.isEndless ? 1 : lerp(1.12, 0.62, t));
		const length = growing.unit * stem.scale * leaf.sizeScale * profile;
		leafGrown(growing, stem, spot, { leaf, side, stand, length });
		const curl = dealtOrNone(species.tendrils, growing.random());
		if (curl && t > 0.1) {
			tendrilGrown(growing, stem, spot, curl, side === 1 ? -1 : 1);
		}
		if (order !== "alternate") {
			leafGrown(growing, stem, spot, { leaf, side: side === 1 ? -1 : 1, stand, length });
		}
		if (order === "whorled") {
			leafGrown(growing, stem, spot, { leaf, side, stand: stand * 0.3, length: length * 0.8 });
		}
		side = side === 1 ? -1 : 1;
		along += leafStep(growing, stem, leaf) * lerp(0.72, 1.05, profile);
	}
};

/** What a stem ends in: a flower, berries or a leaf. */
const withEnd = (
	growing: IGrowing,
	stem: IStem,
	/** How often it's a flower, as a share of how often its kind of plant has one. */
	{ radius, blooms = 1 }: { radius: number; blooms?: number },
) => {
	const { species, spots } = stem;
	const { random, unit } = growing;
	const spot = spots.length - 1;
	const heading = wayAlong(spots, spot);
	const throws = Array.from({ length: 12 }, random);
	const at = spots[spot];
	const thing = { stem, spot, heading, layer: 0, throws };
	const ownStems = stemNumbers(growing.garden, stem);
	const bloom = throws[11] < blooms ? dealtOrNone(species.flowers, throws[8]) : null;
	if (bloom) {
		const wanted = Math.min(unit * 0.62 * stem.scale, radius) * bloom.sizeScale;
		for (const size of [1, 0.85, 0.7, 0.56]) {
			const rounds = roundsOfFlower(bloom, at, heading, wanted * size);
			if (pressOf(growing, rounds, ownStems) <= 0.12 + growing.own.overlap * 0.3) {
				added(growing, { ...thing, kind: "flower", flower: bloom, radius: wanted * size, rounds });
				return;
			}
		}
	}
	const berries = dealtOrNone(species.berries, throws[9]);
	if (berries) {
		const wanted = Math.min(unit * 0.3 * stem.scale * berries.sizeScale, radius);
		const rounds = [{ at, r: wanted }];
		if (pressOf(growing, rounds, ownStems) <= 0.25) {
			added(growing, { ...thing, kind: "berries", berries, radius: wanted, rounds });
			return;
		}
	}
	const leaf = dealtFrom(species.leaves, throws[10]);
	const length = Math.min(unit * stem.scale * leaf.sizeScale * 0.8, radius * 1.5);
	leafGrown(growing, stem, spot, { leaf, side: 1, stand: 0, length, least: 0.6 });
};

/** A twig from a stem to a place, and what it ends in. */
const twigTo = (
	growing: IGrowing,
	parent: IStem,
	spot: number,
	to: TVec,
	{ pull = 0.5, stand = 0.6, scale = parent.scale, thickness = 0.62 } = {},
): IStem => {
	const at = parent.spots[spot];
	const way = wayAlong(parent.spots, spot);
	const asked = Math.atan2(to[1] - at[1], to[0] - at[0]);
	const off = Math.atan2(Math.sin(asked - way), Math.cos(asked - way));
	// It sets out nearly the way the stem goes, then arches over to where it's going.
	const heading = way + Math.sign(off || 1) * Math.min(Math.abs(off), stand);
	const time = lerp(parent.from, parent.to, spot / (parent.spots.length - 1));
	const spots = archedTo(at, heading, to, pull, growing.unit * 0.11);
	return {
		spots,
		species: parent.species,
		width: Math.max(parent.width * thickness, growing.unit * 0.012),
		taper: 0.5,
		parent: { stem: parent, spot },
		isEndless: false,
		from: time,
		to: time + 0.25 + lengthOfSpots(spots) / (growing.unit * 14),
		scale,
	};
};

/** The nearest stem a twig can well come from to a bare place, and where along it. */
const sourceFor = (growing: IGrowing, at: TVec, reach: number) => {
	const { room, garden, unit } = growing;
	let best: { stem: IStem; spot: number; to: TVec } | null = null;
	let least = Number.POSITIVE_INFINITY;
	const most = reach + unit * 2.1;
	room.near(at, most, (stood, off, by) => {
		if (stood.owner >= 0 || off > most) {
			return;
		}
		const stem = garden.stems[-1 - stood.owner];
		const { spot } = stood;
		// Not from its very end, where something sits already, nor right at its root.
		if (!stem.isEndless && (spot < 1 || spot > stem.spots.length - 3)) {
			return;
		}
		// The room may hold a copy of the stem: the twig goes to this place from the stem itself.
		const own = stem.spots[spot];
		const to: TVec = [at[0] + by[0] - stood.at[0] + own[0], at[1] + by[1] - stood.at[1] + own[1]];
		const way = wayAlong(stem.spots, spot);
		const asked = Math.atan2(to[1] - own[1], to[0] - own[0]);
		const lean = Math.abs(Math.atan2(Math.sin(asked - way), Math.cos(asked - way)));
		const cost = (off + unit * 0.2) * (1 + Math.max(lean - 1, 0) * 1.1 + Math.max(0.35 - lean, 0));
		if (cost < least) {
			least = cost;
			best = { stem, spot, to };
		}
	});
	return best as { stem: IStem; spot: number; to: TVec } | null;
};

/** A small cut sprig, or a leaf or flower alone, to fit a bare place. */
const sprigIn = (growing: IGrowing, at: TVec, reach: number) => {
	const { options, own, unit, random } = growing;
	const species = dealtFrom(own.species, random());
	const [turn, bow] = [random(), random()];
	const way = degToRad(options.angle) + (turn - 0.5) * TAU * options.stray;
	const far = Math.min(reach, unit * 0.9) * (reach > unit * 0.34 ? 0.92 : 0.5);
	const [dx, dy] = [Math.cos(way) * far, Math.sin(way) * far];
	const scale = clamp((reach / unit) * 0.95, 0.12, 0.8);
	const arch = species.arch * (bow - 0.5) * 1.6;
	const stem = stemBetween(
		growing,
		[at[0] - dx, at[1] - dy],
		[at[0] + dx * 0.5, at[1] + dy * 0.5],
		arch,
		{
			...{ species, scale },
		},
	);
	planted(growing, stem);
	withEnd(growing, stem, { radius: reach * 0.8, blooms: 0.75 });
	if (reach > unit * 0.3) {
		withLeaves(growing, stem, 0.22, 0.82);
	}
};

/** A seed of a place's own, the same place in a picture made larger with all that's in it. */
const seedOf = ({ options: { seed }, unit }: IGrowing, [x, y]: TVec) =>
	Math.round((x / unit) * 900) * 73856093 + Math.round((y / unit) * 900) * 19349663 + seed * 7919;

/** How wide a bare place may stay, as a share of a leaf, from an empty picture to a full one. */
const BARE_LEFT: [number, number] = [1.5, 0.17];
const MOST_TRIES = 900;

/** Twigs into the widest bare places, the widest first, until none is wider than the fullness leaves. */
const filled = (growing: IGrowing) => {
	const { own, room, unit, garden, isCut } = growing;
	const enough = unit * BARE_LEFT[0] * (BARE_LEFT[1] / BARE_LEFT[0]) ** own.fullness;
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
			if (far < unit * 0.55 && reach < unit * 0.4) {
				// Near enough for a leaf of the stem's own.
				const leaf = dealtFrom(stem.species.leaves, random());
				const along = wayAlong(stem.spots, spot);
				const off = Math.atan2(Math.sin(way - along), Math.cos(way - along));
				leafGrown(here, stem, spot, {
					leaf,
					side: off < 0 ? -1 : 1,
					stand: Math.max(Math.abs(off), 0.02),
					length: Math.min(far + reach * 0.8, unit * stem.scale * leaf.sizeScale),
					least: 0.4,
				});
			} else {
				const scale = stem.scale * clamp(reach / (unit * 0.62), 0.5, 1);
				const twig = planted(here, twigTo(here, stem, spot, to, { scale }));
				withEnd(here, twig, { radius: reach * 0.95, blooms: 0.5 });
				withLeaves(here, twig, 0.18, 0.86);
			}
		}
		// Whatever grew, the place isn't asked again: at the least it's as wide as it was.
		room.close(at, garden.things.length > before ? reach * 0.45 : reach * 0.8);
	}
};

/** How far apart the main stems run, as a share of a leaf. */
const TRAIL_ROOM = 3.3;

/** Long stems that wind side by side over the edges, with a branch curling into every bend. */
const trailing = (
	growing: IGrowing,
	{ room: asked = TRAIL_ROOM, swell: most = 0.34, hasBranches = true } = {},
) => {
	const { options, own, unit, random, round: wrap } = growing;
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
	const dealt = dealtInTurn(own.species, count, random());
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
		const time = { from: 0, to: 0.9 };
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
			// Which side of its own middle line the stem is on there.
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
				twig: planted(growing, twigTo(growing, stem, spot, to, { pull: 0.62, stand: 0.35 })),
				radius: room * 0.3,
			});
		}
	}
	for (const { twig, radius } of branches) {
		withEnd(growing, twig, { radius });
	}
	for (const { twig } of branches) {
		withLeaves(growing, twig, 0.16, 0.84);
	}
	for (const { stem } of stems) {
		withLeaves(growing, stem, 0, 0.995);
	}
};

type TLay = (growing: IGrowing) => void;

/** A stem from a root to a tip, arching to one side on its way. */
const stemBetween = (
	growing: IGrowing,
	root: TVec,
	tip: TVec,
	arch: number,
	{ species, scale = 1, from = 0 }: { species: TSpecies; scale?: number; from?: number },
): IStem => {
	const { unit } = growing;
	const way = Math.atan2(tip[1] - root[1], tip[0] - root[0]);
	const spots = archedTo(root, way - arch * 1.15, tip, 0.55, unit * 0.11);
	return {
		spots,
		species,
		width: Math.max(unit * scale * 0.05 * species.stemThickness, 0.8),
		taper: 0.4,
		parent: null,
		isEndless: false,
		from,
		to: from + 0.3 + lengthOfSpots(spots) / (unit * 14),
		scale,
	};
};

/** Stems side by side in a bed, close enough for their leaves to lie over each other. */
const foliage: TLay = (growing) =>
	trailing(growing, { room: 1.75, swell: 0.55, hasBranches: false });

/** Places all over, thrown one at a time to where there's most room of a dozen. */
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

/** Cut sprigs lying about, each clear of the next, with small ones and single leaves between. */
const scattered: TLay = (growing) => {
	const { options, own, unit, random } = growing;
	const { box, stray } = options;
	const across = unit * 2.7;
	const count = clamp(Math.round((widthOf(box) * heightOf(box)) / across ** 2), 1, 400);
	const dealt = dealtInTurn(own.species, count, random());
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
	for (const sprig of sprigs) {
		withEnd(growing, sprig, { radius: unit * 0.75 });
	}
	for (const sprig of sprigs) {
		withLeaves(growing, sprig, 0.2, 0.86);
	}
};

/** Plants rising from the foot, the tall ones first, thinning out towards the sky. */
const meadow: TLay = (growing) => {
	const { options, own, unit, random } = growing;
	const { box, stray } = options;
	const [width, height] = [widthOf(box), heightOf(box)];
	const count = clamp(Math.round(width / (unit * 0.62)), 3, 160);
	const stems = Array.from({ length: count }, (_, i) => {
		const throws = Array.from({ length: 6 }, random);
		const species = dealtFrom(own.species, throws[0]);
		const x = box.minX + ((i + 0.5 + (throws[1] - 0.5) * stray) / count) * width;
		// Every third or so stands tall, the others fill in under it.
		const rank = [1, 0.5, 0.72][i % 3];
		const tall = height * lerp(0.3, 0.86, rank * lerp(1 - 0.5 * stray, 1, throws[2]));
		const lean = (throws[3] - 0.5) * tall * 0.5 * species.arch * (0.5 + stray);
		const root: TVec = [x, box.maxY + unit * 0.3];
		const tip: TVec = [x + lean, box.maxY - tall];
		const scale = lerp(0.62, 1, throws[4]) * lerp(0.85, 1, rank);
		const from = throws[5] * 0.4;
		return stemBetween(growing, root, tip, -Math.sign(lean) * species.arch * 0.35, {
			...{ species, scale, from },
		});
	});
	for (const stem of stems) {
		planted(growing, stem);
	}
	for (const stem of stems) {
		withEnd(growing, stem, { radius: unit * 0.7 });
	}
	for (const stem of stems) {
		withLeaves(growing, stem, 0.08, 0.84);
	}
};

/** Two stems from the foot of a round or a frame that climb its two sides and all but meet. */
const garland = (growing: IGrowing, at: (t: number) => TVec, long: number) => {
	const { own, unit, random } = growing;
	const species = dealtFrom(own.species, random());
	const count = Math.max(Math.ceil(long / (unit * 0.11)), 8);
	const sides = [1, -1].map((side) => {
		const spots = Array.from({ length: count + 1 }, (_, i) => at(side * (i / count) * 0.485));
		const time = { from: 0, to: 0.9 };
		return planted(growing, {
			...{ spots, species, width: unit * 0.045 * species.stemThickness, taper: 0.45 },
			...{ parent: null, isEndless: false, scale: 1, ...time },
		});
	});
	return sides;
};

const dressed = (growing: IGrowing, stems: IStem[]) => {
	const { unit, random, own } = growing;
	const sorts = dealtInTurn(own.species, 60, random());
	let twigs = 0;
	// Flowers on short twigs, to one side and the other, before the leaves close in.
	for (const stem of stems) {
		const long = lengthOfSpots(stem.spots);
		const count = Math.max(Math.round(long / (unit * 1.45)), 1);
		for (let i = 0; i < count; i++) {
			const spot = clamp(
				Math.round(((i + 0.2 + random() * 0.4) / count) * (stem.spots.length - 1)),
				1,
				stem.spots.length - 4,
			);
			const way = wayAlong(stem.spots, spot) + (i % 2 ? 0.75 : -0.75);
			const far = unit * lerp(0.35, 0.6, random());
			const [x, y] = stem.spots[spot];
			const to: TVec = [x + Math.cos(way) * far, y + Math.sin(way) * far];
			// The stem is of one plant all round, and what's bound in with it of each in turn.
			const species = sorts[twigs++ % sorts.length];
			const twig = planted(growing, { ...twigTo(growing, stem, spot, to), species });
			withEnd(growing, twig, { radius: unit * 0.62 });
			withLeaves(growing, twig, 0.25, 0.8);
		}
		withEnd(growing, stem, { radius: unit * 0.5 });
	}
	for (const stem of stems) {
		withLeaves(growing, stem, 0.02, 0.96);
	}
};

const wreath: TLay = (growing) => {
	const [middle, radius] = wreathOf(growing.options);
	const at = (t: number): TVec => {
		const way = Math.PI / 2 - t * TAU;
		return [middle[0] + Math.cos(way) * radius, middle[1] + Math.sin(way) * radius];
	};
	dressed(growing, garland(growing, at, radius * Math.PI));
};

const wreathOf = ({ box }: TPatternOptions): [TVec, number] => [
	middleOf(box),
	Math.min(widthOf(box), heightOf(box)) * 0.34,
];

/** A frame's middle line: how far in it runs, and how round its corners are. */
const frameOf = ({ box, size }: TPatternOptions) => {
	const shorter = Math.min(widthOf(box), heightOf(box));
	const inset = Math.min(size * 0.85, shorter * 0.2);
	const [halfWide, halfHigh] = [widthOf(box) / 2 - inset, heightOf(box) / 2 - inset];
	const corner = Math.min(halfWide, halfHigh, size) * 0.7;
	return { middle: middleOf(box), halfWide, halfHigh, corner };
};

const border: TLay = (growing) => {
	const { middle, halfWide, halfHigh, corner } = frameOf(growing.options);
	const [flatWide, flatHigh] = [(halfWide - corner) * 2, (halfHigh - corner) * 2];
	const round = (corner * Math.PI) / 2;
	const long = (flatWide + flatHigh + round * 2) * 2;
	// Round from the middle of the foot, to the right and up.
	const ahead = (off: number): TVec => {
		const turnAt = (from: number, x: number, y: number, start: number): TVec => {
			const way = start - (off - from) / corner;
			return [x + Math.cos(way) * corner, y + Math.sin(way) * corner];
		};
		const [a, b] = [flatWide / 2, flatHigh];
		if (off < a) {
			return [off, halfHigh];
		}
		if (off < a + round) {
			return turnAt(a, a, halfHigh - corner, Math.PI / 2);
		}
		if (off < a + round + b) {
			return [halfWide, halfHigh - corner - (off - a - round)];
		}
		if (off < a + round * 2 + b) {
			return turnAt(a + round + b, a, corner - halfHigh, 0);
		}
		return [a - (off - a - round * 2 - b), -halfHigh];
	};
	const at = (t: number): TVec => {
		const off = Math.abs(t) * long;
		const [x, y] = ahead(off);
		const wave =
			Math.sin((off / long) * TAU * Math.round(long / (growing.unit * 4.2))) * growing.unit;
		const inward = 1 - (wave * 0.16) / Math.max(halfHigh, 1);
		return [middle[0] + Math.sign(t || 1) * x * inward, middle[1] + y * inward];
	};
	dressed(growing, garland(growing, at, long / 2));
};

/** One plant alone, tall in the middle of its sheet. */
const pressed: TLay = (growing) => {
	const { options, own, unit, random } = growing;
	const { box } = options;
	const species = dealtFrom(own.species, random());
	const lean = (random() - 0.5) * 0.16;
	const root = atShareOf(box, [0.5 - lean, 0.95]);
	const tip = atShareOf(box, [0.5 + lean, 0.16]);
	const arch = (random() < 0.5 ? -1 : 1) * species.arch * 0.4;
	const stem = planted(growing, stemBetween(growing, root, tip, arch, { species }));
	const long = lengthOfSpots(stem.spots);
	const count = Math.max(Math.round(long / (unit * 1.05)), 2);
	const twigs = Array.from({ length: count }, (_, i) => {
		const t = lerp(0.2, 0.8, i / Math.max(count - 1, 1));
		const spot = Math.round(t * (stem.spots.length - 1));
		const side = i % 2 ? 1 : -1;
		const way = wayAlong(stem.spots, spot) + side * lerp(0.95, 0.55, t);
		const far = Math.min(long * 0.42, unit * 3.4) * lerp(1, 0.45, t) * lerp(0.85, 1.1, random());
		const [x, y] = stem.spots[spot];
		const to: TVec = [x + Math.cos(way) * far, y + Math.sin(way) * far];
		return planted(growing, twigTo(growing, stem, spot, to, { pull: 0.6, stand: 0.5 }));
	});
	for (const one of [stem, ...twigs]) {
		withEnd(growing, one, { radius: unit * 0.7 });
	}
	for (const one of [stem, ...twigs]) {
		withLeaves(growing, one, one === stem ? 0.12 : 0.2, 0.88);
	}
};

interface IStyle {
	lay: TLay;
	/** It goes round the picture's edges, so it can be a tile that repeats. */
	goesRound?: boolean;
	/** Bare places get cut sprigs of their own, not twigs from what's there. */
	isCut?: boolean;
	/** How much more than elsewhere its leaves may lie over each other, and how much closer they sit. */
	lushness?: number;
	/** How far a place is inside where its plants may grow, for one that leaves some of the picture free. */
	allowed?: (options: TPatternOptions, unit: number) => (at: TVec) => number;
}

const STYLES: Record<string, IStyle> = {
	trailing: { lay: (growing) => trailing(growing), goesRound: true },
	foliage: { lay: foliage, goesRound: true, lushness: 2.2 },
	scattered: { lay: scattered, goesRound: true, isCut: true },
	meadow: {
		lay: meadow,
		allowed: ({ box, seed }, unit) => {
			const high = heightOf(box);
			return ([x, y]) => {
				const along = (x - box.minX) / unit;
				const swell =
					Math.sin(along * 0.41 + seed) * 0.5 + Math.sin(along * 0.93 + seed * 1.7) * 0.5;
				return y - (box.maxY - high * (0.5 + swell * 0.16));
			};
		},
	},
	wreath: {
		lay: wreath,
		allowed: (options, unit) => {
			const [middle, radius] = wreathOf(options);
			const half = Math.min(unit * 0.85, radius * 0.5);
			return (at) => half - Math.abs(Math.hypot(at[0] - middle[0], at[1] - middle[1]) - radius);
		},
	},
	border: {
		lay: border,
		allowed: (options, unit) => {
			const { middle, halfWide, halfHigh, corner } = frameOf(options);
			return ([x, y]) => {
				const [dx, dy] = [
					Math.abs(x - middle[0]) - halfWide + corner,
					Math.abs(y - middle[1]) - halfHigh + corner,
				];
				const off = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);
				return unit * 0.8 - Math.abs(off - corner);
			};
		},
	},
	pressed: {
		lay: pressed,
		allowed: ({ box }, unit) => {
			const [x0, y0] = atShareOf(box, [0.5, 0.5]);
			const high = heightOf(box) * 0.42;
			const wide = Math.min(widthOf(box) * 0.4, Math.max(high * 0.75, unit * 1.5));
			return ([x, y]) =>
				(1 - Math.hypot((x - x0) / wide, (y - y0) / high)) * Math.min(wide, high) * 0.8;
		},
	},
};

/** Why a style can't be a tile that repeats, or null when it can. */
export const whyNoPlantRepeat = (variant: string) =>
	goesRound(variant)
		? null
		: "This style is one picture, from edge to edge. Pick Trailing, Foliage or Scattered.";

/** Whether a style's plants go on over the picture's edges, so that it can repeat. */
export const goesRound = (variant: string) =>
	(STYLES[variant] ?? STYLES.trailing).goesRound ?? false;

/** Grows them. */
const gardenGrown = (options: TPatternOptions, wrap: IWrap | undefined): IGarden => {
	const { box, botanical: own, size, seed } = options;
	const style = STYLES[options.variant] ?? STYLES.trailing;
	// Grown as if it repeated even where it doesn't: nothing then stops short at an edge.
	const round = wrap ?? wrapOf(box, "straight");
	const unit = Math.min(size, Math.min(widthOf(box), heightOf(box)) * 0.8);
	const garden: IGarden = { stems: [], things: [] };
	const growing: IGrowing = {
		options,
		own,
		unit,
		garden,
		round,
		isCut: style.isCut ?? false,
		lushness: style.lushness ?? 1,
		room: roomIn(box, unit, style.goesRound ? round : null, style.allowed?.(options, unit)),
		random: seededRandom(seed * 7919 + 101),
	};
	for (const plant of own.plants) {
		// By a throw of its own, so one more leaves the rest of the picture as it was.
		const alone = { ...growing, random: seededRandom(seed * 7919 + throwOfId(plant.id)) };
		const species = own.species.find(({ id }) => id === plant.speciesId) ?? own.species[0];
		const [root, tip] = [
			atShareOf(box, [plant.x, plant.y]),
			atShareOf(box, [plant.tipX, plant.tipY]),
		];
		const stem = stemBetween(growing, root, tip, plant.arch, { species, scale: plant.sizeScale });
		planted(alone, stem);
		withEnd(alone, stem, { radius: unit * plant.sizeScale, blooms: 9 });
		withLeaves(alone, stem, 0.1, 0.9);
	}
	style.lay(growing);
	filled(growing);
	return garden;
};

/** Gardens lately grown, by the settings they grew from: a color, a breeze or a line grows nothing. */
const lately = new Map<string, IGarden>();
const MOST_KEPT = 6;

/** Everything a Botanical pattern grows, as it stands with no breeze. */
export const gardenOf = (options: TPatternOptions, wrap: IWrap | undefined): IGarden => {
	const { box, size, stray, seed, angle, variant, botanical } = options;
	const { species, plants, fullness, overlap } = botanical;
	const own = { species, plants, fullness, overlap };
	const key = JSON.stringify([box, size, stray, seed, angle, variant, own, wrap?.steps]);
	const garden = lately.get(key) ?? gardenGrown(options, wrap);
	lately.delete(key);
	lately.set(key, garden);
	if (lately.size > MOST_KEPT) {
		lately.delete(lately.keys().next().value as string);
	}
	return garden;
};

/** What grows behind the rest: leaves alone, of the same plants, larger or smaller, by a throw of their own. */
export const shadowOf = (
	options: TPatternOptions,
	shadow: TBotanical["shadows"][number],
	wrap: IWrap | undefined,
) => {
	const { botanical: own } = options;
	return gardenOf(
		{
			...options,
			size: options.size * shadow.sizeScale,
			seed: options.seed + 1 + throwOfId(shadow.id),
			botanical: {
				...own,
				species: own.species.map((one) => ({ ...one, flowers: [], berries: [], tendrils: [] })),
				plants: [],
				fullness: shadow.fullness,
				overlap: 0.1,
			},
		},
		wrap,
	);
};
