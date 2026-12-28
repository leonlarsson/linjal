import { clamp, degToRad, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import { flowerLookOf, type IFlowerLook, roomOfLook } from "./patternFlowers";
import {
	archedTo,
	type IRoom,
	type IRound,
	lengthOfSpots,
	roomIn,
	voluteFrom,
	wayAlong,
} from "./patternGrowth";
import { type IRib, ribAt, tendrilSpots, widthsOf } from "./patternLeaves";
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
	/** The spot it grows from, for one that goes round: where it comes into the picture. */
	entry?: number;
	/** How large what's on it is, as a share of the rest. */
	scale: number;
	/** How small the leaves at its end are, as a share of its largest. */
	shrink?: number;
}

/** How far along its growing a stem gets to one of its spots, as a share of all of it. */
export const shareOfSpot = ({ spots, entry = 0 }: IStem, spot: number) => {
	const last = spots.length - 1;

	return entry && spot !== entry + last ? ((spot - entry + last) % last) / last : spot / last;
};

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
	/** It lies behind the stems, not over them. */
	isBehind: boolean;
	lie: TLie;
}

/** How a leaf lies: flat, seen edge on, curled round, or with an edge folded over. */
type TLie = "flat" | "edge" | "curled" | "folded";

export interface IFlowerGrown extends IThingAt {
	kind: "flower";
	flower: TFlower;
	radius: number;
	look: IFlowerLook;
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
	/** A number for each thing, another than that of any near it in its layer. */
	setsApart: () => number[];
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

/** Those of the species that flower, or all of them where none does. */
const flowering = (list: TSpecies[]) => {
	const some = list.filter(({ flowers }) => flowers.length > 0);

	return some.length > 0 ? some : list;
};

/** What grows on each of the main stems: of only a few, one flowers if anything does. */
const dealtStems = ({ own, random }: Pick<IGrowing, "own" | "random">, count: number) => {
	const dealt = dealtInTurn(own.species, count, random());
	const [first] = flowering(own.species);

	return dealt.some(({ flowers }) => flowers.length > 0) || count === 0
		? dealt
		: [first, ...dealt.slice(1)];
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
	/** How high up anything may reach, for plants that stand whole in the picture. */
	sky: number;
	/** How many flowers have opened, and where their views start from: each looks another way. */
	opened: { count: number; from: number };
}

/** The golden share: steps of it round a whole never come near where they've been. */
const GOLDEN = 0.6180339887;

/**
 * Less than this between two decides nothing, so it's the first of two alike that's taken, and not
 * the one a last digit favors, which browsers differ in.
 */
const HAIR = 1e-6;

/** A stem's number in the room and that of the one it grows from: what sits on it may touch both. */
const stemNumbers = ({ stems }: IGarden, stem: IStem) =>
	[stem, stem.parent?.stem].flatMap((one) => (one ? [-1 - stems.lastIndexOf(one)] : []));

/** The room a flower takes: a round where it's seen to be, or several up a spike. */
const roundsOfFlower = (
	{ form }: TFlower,
	look: IFlowerLook,
	at: TVec,
	heading: number,
	radius: number,
): IRound[] => {
	const on = (far: number): TVec => [
		at[0] + Math.cos(heading) * radius * far,
		at[1] + Math.sin(heading) * radius * far,
	];

	if (form === "spike") {
		return [0.1, 0.75, 1.4, 1.95].map((far, i) => ({ at: on(far), r: radius * (0.42 - i * 0.07) }));
	}

	if (form === "umbel") {
		return [{ at: on(0.35), r: radius * 0.86 }];
	}

	const room = roomOfLook(look);

	return [{ at: on(room.on), r: radius * room.r }];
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

/**
 * How hard rounds would press on what's there, as a share of the smaller of two: 1 is wholly over it.
 * It looks no further once that's more than `most`.
 */
const pressOf = (
	{ room }: IGrowing,
	rounds: IRound[],
	stems: number[],
	most = Number.POSITIVE_INFINITY,
) => {
	let worst = 0;

	for (const { at, r } of rounds) {
		if (worst > most) {
			break;
		}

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

/** Which band something is drawn in, those above over those below; some leaves lie behind the stems. */
const BANDS: Record<TGrown["kind"], number> = { tendril: 2, leaf: 3, berries: 4, flower: 5 };
/** The band stems are drawn in, and how many bands there are. */
export const [STEM_BAND, BAND_COUNT] = [1, 6];
export const bandOf = (thing: TGrown) =>
	thing.kind === "leaf" && thing.isBehind ? 0 : BANDS[thing.kind];

/** Adds something to the garden, over whatever of its own band it lies on. */
const added = (growing: IGrowing, thing: TGrown) => {
	const { garden, room } = growing;
	const { things } = garden;
	const taken = new Set<number>();

	for (const { at, r, cover = r } of thing.rounds) {
		room.near(at, cover, ({ owner, r: thick, cover: wide }, off) => {
			const other = things[owner];

			if (other && off + thick < cover + wide && bandOf(other) === bandOf(thing)) {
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
/** The least a leaf stands out from its stem, in radians: any less and it would lie along it. */
const LEAST_STAND = 0.36;

/** How one happens to lie, by its own throw: as many as its fold says aren't flat. */
const lieOf = ({ form, fold, teeth }: TLeaf, roll: number): TLie => {
	if (roll >= fold || form === "palm") {
		return "flat";
	}

	const share = roll / fold;
	const isPlain = form === "blade" && teeth <= 0.02;

	if (form === "frond") {
		return share < 0.4 ? "curled" : "flat";
	}

	return share < 0.4 ? "edge" : share < 0.66 ? "curled" : isPlain ? "folded" : "flat";
};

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
		crosses,
	}: {
		leaf: TLeaf;
		side: 1 | -1;
		/** How far it stands out from the stem, in radians: 0 for one at its end. */
		stand: number;
		length: number;
		press?: number;
		least?: number;
		/** It bends back across its own stem, over it or behind it. */
		crosses?: "over" | "behind";
	},
): boolean => {
	const throws = Array.from({ length: 6 }, growing.random);
	const { stray } = growing.options;
	const way = wayAlong(stem.spots, spot);
	const wanted = length * (1 + (throws[0] - 0.5) * 0.6 * stray);
	const off = (throws[1] - 0.5) * 0.5 * stray;
	const ownStems = stemNumbers(growing.garden, stem);
	const isEnd = stand === 0;
	const lie = lieOf(leaf, throws[4]);
	const curled = lie === "curled" ? lerp(1.9, 2.7, throws[5]) : 1;

	for (const size of LEAF_SIZES.filter((one) => one >= least)) {
		for (const turn of isEnd || crosses ? [0] : LEAF_TURNS) {
			const standing = isEnd ? 0 : Math.max(stand + turn + side * off, LEAST_STAND);
			const heading = way + side * standing + (isEnd ? off : 0);
			const long = wanted * size;
			// Clear of the stem by the rim of ground round it, however far it stands out.
			const clear = stem.width * 0.5 + growing.unit * 0.024;
			const stalk = isEnd
				? 0
				: Math.min(clear / Math.max(Math.sin(standing), 0.3) + long * 0.03, long * 0.34);
			// Back towards the way the stem goes as a rule, now and then away from it.
			const arch =
				Math.max(leaf.arch, 0.3 * (curled - 1)) * lerp(0.6, 1.35, (throws[2] * 7) % 1) * curled;
			const bend = crosses
				? -side * lerp(0.9, 1.3, throws[2])
				: throws[2] < 0.18
					? side * arch * 0.6
					: -side * arch;
			const [x, y] = stem.spots[spot];
			const rib: IRib = {
				base: [x + Math.cos(heading) * stalk, y + Math.sin(heading) * stalk],
				heading,
				bend,
				length: long,
			};
			const rounds = roundsOfLeaf(rib, leaf);

			if (pressOf(growing, rounds, ownStems, press * 0.75) <= press * 0.75) {
				const grown = { kind: "leaf", stem, spot, heading, layer: 0, rounds, throws } as const;
				const isBehind = crosses === "behind";
				added(growing, { ...grown, leaf, length: long, bend, stalk, side, isBehind, lie });

				return true;
			}
		}
	}

	return false;
};

/** A tendril at a spot of a stem, if there's room for it to curl. */
const tendrilGrown = (
	growing: IGrowing,
	stem: IStem,
	spot: number,
	tendrils: TTendrils,
	side: 1 | -1,
	{ stand, reach = growing.unit * 0.42 }: { stand?: number; reach?: number } = {},
): boolean => {
	const throws = Array.from({ length: 4 }, growing.random);
	const radius = reach * Math.min(stem.scale, 1) * tendrils.sizeScale * lerp(0.75, 1.1, throws[0]);
	const out = stand ?? lerp(0.45, 0.8, throws[1]);
	const heading = wayAlong(stem.spots, spot) + side * out;
	const [main] = tendrilSpots(stem.spots[spot], heading, side, radius, tendrils.turns, throws);
	const rounds = [0.4, 0.62, 0.86].map((t, i) => ({
		at: main[Math.round((main.length - 1) * t)],
		r: radius * [0.12, 0.2, 0.42][i],
	}));

	if (pressOf(growing, rounds, stemNumbers(growing.garden, stem)) > 0.24) {
		return false;
	}

	const thing = { stem, spot, heading, layer: 0, rounds, throws, side };
	added(growing, { ...thing, kind: "tendril", tendrils, radius });

	return true;
};

/** How far apart the leaves on a stem sit, in px. */
const leafStep = ({ unit, lushness }: IGrowing, { species, scale }: IStem, leaf: TLeaf) =>
	Math.max((unit * scale * leaf.sizeScale * species.leafSpacing) / lushness ** 0.4, unit * 0.05, 3);

/** Leaves along a stem, from a share of the way along it to another. */
const withLeaves = (growing: IGrowing, stem: IStem, from: number, to: number) => {
	const { species, spots } = stem;

	if (species.leaves.length === 0) {
		return;
	}

	const whole = lengthOfSpots(spots);
	const stepOfSpots = whole / (spots.length - 1);
	const order = species.leafOrder;
	let side: 1 | -1 = growing.random() < 0.5 ? 1 : -1;
	let along = whole * from;
	// Along a stem without an end they swell and shrink in slow waves, whole ones all the way.
	const swells = Math.max(Math.round(whole / (growing.unit * 4.4)), 1);
	const phase = growing.random();

	while (along < whole * to && growing.garden.things.length < MOST_THINGS) {
		const leaf = dealtFrom(species.leaves, growing.random());
		const t = along / whole;
		const spot = clamp(Math.round(along / stepOfSpots + HAIR), 0, spots.length - 1);
		// A little short at the foot, and shorter and shorter towards the end.
		const profile = stem.isEndless
			? 0.88 + 0.2 * Math.sin(TAU * (swells * t + phase))
			: Math.min(0.72 + t * 2, 1) * lerp(1, stem.shrink ?? 0.4, t ** 1.4);
		const stand = degToRad(species.leafAngle) * (stem.isEndless ? 1 : lerp(1.15, 0.62, t));
		const length = growing.unit * stem.scale * leaf.sizeScale * profile;
		const roll = growing.random();
		const crosses = roll < 0.07 ? "over" : roll < 0.16 ? "behind" : undefined;
		leafGrown(growing, stem, spot, {
			...{ leaf, side, length, crosses },
			stand: crosses ? LEAST_STAND : stand,
		});
		const curl = dealtOrNone(species.tendrils, growing.random() * 1.6);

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

interface IEnding {
	/** How much room there is for it, in px. */
	radius: number;
	/** How often it's a flower, as a share of how often its kind of plant has one. */
	blooms?: number;
	/** How large it is beside the rest: large, middling and small ones make a picture, not one size. */
	rank?: number;
	/** One of those the picture is about: open, and with a bud beside it if there's room. */
	isLeading?: boolean;
	/** It's still in bud. */
	isBud?: boolean;
	/** How hard a flower may press on what's there. */
	press?: number;
}

/** What a stem ends in: a flower, berries or a leaf. */
const withEnd = (growing: IGrowing, stem: IStem, ending: IEnding) => {
	const { radius, blooms = 1, rank = 1, isLeading = false, isBud = false } = ending;
	const press = ending.press ?? 0.12 + growing.own.overlap * 0.3;
	const { species, spots } = stem;
	const { random, unit } = growing;
	const spot = spots.length - 1;
	const heading = wayAlong(spots, spot);
	const throws = Array.from({ length: 12 }, random);
	const at = spots[spot];
	const thing = { stem, spot, heading, layer: 0, throws };
	const ownStems = stemNumbers(growing.garden, stem);
	// The first of a plant that flowers is always a flower.
	const blossoms = isLeading && species.flowers.length > 0;
	const bloom = blossoms
		? dealtFrom(species.flowers, throws[8])
		: throws[11] < blooms
			? dealtOrNone(species.flowers, throws[8])
			: null;

	if (bloom) {
		// Its view and how far it's open are dealt, not thrown, so no two near each other are alike.
		const { opened } = growing;
		throws[1] = (opened.from + opened.count * GOLDEN) % 1;
		throws[6] = (opened.from + opened.count * GOLDEN * 1.7) % 1;
		const look = flowerLookOf(bloom, throws, isLeading);
		const own = isBud && bloom.form === "open" ? { ...look, isBud: true } : look;
		const open = Math.min(unit * 0.62 * stem.scale * rank, radius) * bloom.sizeScale;
		const wanted = own.isBud ? open * 0.78 : open;

		for (const size of [1, 0.85, 0.7, 0.56]) {
			const rounds = roundsOfFlower(bloom, own, at, heading, wanted * size);

			if (pressOf(growing, rounds, ownStems) <= press) {
				const grown = { ...thing, flower: bloom, radius: wanted * size, look: own, rounds };
				added(growing, { ...grown, kind: "flower" });
				opened.count++;

				if (isLeading && bloom.form === "open" && throws[10] < 0.75) {
					withBud(growing, stem, rounds[0], throws[9] < 0.5 ? 1 : -1);
				}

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

	if (species.leaves.length === 0) {
		return;
	}

	const leaf = dealtFrom(species.leaves, throws[10]);
	const length = Math.min(unit * stem.scale * leaf.sizeScale * 0.7, radius * 1.5);
	leafGrown(growing, stem, spot, { leaf, side: 1, stand: 0, length, least: 0.6 });
};

/** A bud on a side stem of its own beside a flower, on whichever side there's room. */
const withBud = (growing: IGrowing, stem: IStem, { at, r }: IRound, side: 1 | -1) => {
	const { unit } = growing;
	const last = stem.spots.length - 1;
	const spot = Math.max(Math.round(last * 0.62), 1);
	const heading = wayAlong(stem.spots, last);
	const size = unit * 0.2;

	for (const one of [side, -side]) {
		const way = heading + one * 1.15;
		const far = r + size * 1.5;
		const to: TVec = [at[0] + Math.cos(way) * far, at[1] + Math.sin(way) * far];
		const isIn = to[1] - size * 1.4 > growing.sky;

		if (!isIn || pressOf(growing, [{ at: to, r: size }], []) > 0.1) {
			continue;
		}

		const twig = twigTo(growing, stem, spot, to, {
			pull: 0.6,
			stand: 0.5,
			scale: stem.scale * 0.6,
		});
		withEnd(growing, planted(growing, twig), { radius: unit * 0.4, blooms: 9, isBud: true });
		withLeaves(growing, twig, 0.3, 0.8);

		return;
	}
};

/** A twig from a stem to a place, and what it ends in. */
const twigTo = (
	growing: IGrowing,
	parent: IStem,
	spot: number,
	to: TVec,
	{ pull = 0.55, stand = 0.36, scale = parent.scale, thickness = 0.64 } = {},
): IStem => {
	const at = parent.spots[spot];
	const way = wayAlong(parent.spots, spot);
	const asked = Math.atan2(to[1] - at[1], to[0] - at[0]);
	const off = Math.atan2(Math.sin(asked - way), Math.cos(asked - way));
	// It sets out nearly the way the stem goes, then arches over to where it's going.
	const heading = way + Math.sign(off || 1) * Math.min(Math.abs(off), stand);

	return twigAlong(growing, parent, spot, archedTo(at, heading, to, pull, growing.unit * 0.11), {
		...{ scale, thickness },
	});
};

/** A twig from a spot of a stem along so many spots. */
const twigAlong = (
	growing: IGrowing,
	parent: IStem,
	spot: number,
	spots: TVec[],
	{ scale = parent.scale, thickness = 0.64 } = {},
): IStem => {
	const share = spot / (parent.spots.length - 1);
	const time = lerp(parent.from, parent.to, shareOfSpot(parent, spot));
	const wide = Math.max(parent.width * thickness, growing.unit * 0.014);

	return {
		spots,
		species: parent.species,
		// Never wider than what it grows from is there.
		width: Math.min(wide, parent.width * lerp(1, parent.taper, share) * 0.9),
		taper: 0.4,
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

		if (cost < least - HAIR) {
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
	withEnd(growing, stem, { radius: reach * 0.8, blooms: 0.75, isBud: reach < unit * 0.4 });

	if (reach > unit * 0.3) {
		withLeaves(growing, stem, 0.22, 0.82);
	}
};

/** A seed of a place's own, the same place in a picture made larger with all that's in it. */
const seedOf = ({ options: { seed }, unit }: IGrowing, [x, y]: TVec) =>
	Math.round((x / unit) * 900) * 73856093 + Math.round((y / unit) * 900) * 19349663 + seed * 7919;

/**
 * How wide a bare place may stay, as a share of a leaf, by how full it is. Even the emptiest has
 * something wherever a whole plant would fit, or a large one leaves holes.
 */
const bareLeft = (fullness: number) =>
	fullness < 0.6 ? 0.8 * (0.406 / 0.8) ** (fullness / 0.6) : 1.5 * (0.17 / 1.5) ** fullness;
const MOST_TRIES = 900;

/** Twigs into the widest bare places, the widest first, until none is wider than the fullness leaves. */
const filled = (growing: IGrowing) => {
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
				// A tendril has it.
			} else if (far < unit * 0.55 && reach < unit * 0.4) {
				// Near enough for a leaf of the stem's own.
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
const RANKS = [1.14, 0.66, 0.9, 0.56, 1, 0.74];

/** The spot at which a stem that goes round comes in over an edge of the picture. */
const entryOf = (spots: TVec[], { tile }: IWrap) => {
	const across = Math.abs(spots[spots.length - 1][0] - spots[0][0]) > HAIR;
	const [from, long, on] = across ? [tile.minX, widthOf(tile), 0] : [tile.minY, heightOf(tile), 1];
	const inside = spots.map((spot) => (((spot[on] - from + HAIR) % long) + long) % long);
	const isBack = spots[spots.length - 1][on] < spots[0][on];
	const best = isBack ? Math.max(...inside) : Math.min(...inside);

	return inside.indexOf(best) % (spots.length - 1);
};

/** Long stems that wind side by side over the edges, with a branch curling into every bend. */
const trailing = (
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

/**
 * How far what a stem ends in reaches past its tip, as a share of a leaf, for the largest it could
 * be: a spike or an umbel stands up from there, a flower lies round it.
 */
const headOf = ({ flowers }: TSpecies) =>
	Math.max(
		0.2,
		...flowers.map(
			({ form, sizeScale }) =>
				0.62 * sizeScale * (form === "spike" ? 2.3 : form === "umbel" ? 1.3 : 1.05),
		),
	);

/** How large what a stem ends in may be to stay in a picture with a sky, as `withEnd()` takes it. */
const roomOver = ({ sky, unit }: IGrowing, { spots, species }: IStem) =>
	Math.max(((spots[spots.length - 1][1] - sky) * 0.62) / headOf(species), unit * 0.3);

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
		const scale = lerp(0.62, 1, throws[4]) * lerp(0.85, 1, rank);
		// Low enough to keep its flower in the picture.
		const tall = Math.min(
			height * lerp(0.3, 0.86, rank * lerp(1 - 0.5 * stray, 1, throws[2])),
			height - unit * scale * 1.1 * headOf(species),
		);
		const lean = (throws[3] - 0.5) * tall * 0.5 * species.arch * (0.5 + stray);
		const root: TVec = [x, box.maxY + unit * 0.3];
		const tip: TVec = [x + lean, box.maxY - tall];
		const from = throws[5] * 0.4;

		return stemBetween(growing, root, tip, -Math.sign(lean) * species.arch * 0.35, {
			...{ species, scale, from },
		});
	});

	for (const stem of stems) {
		planted(growing, stem);
	}

	stems.forEach((stem, i) => {
		// The tall ones are the large ones.
		withEnd(growing, stem, {
			radius: unit * 0.7,
			rank: [1.1, 0.7, 0.86][i % 3],
			isLeading: i % 3 === 0,
		});
	});

	for (const stem of stems) {
		withLeaves(growing, stem, 0.08, 0.84);
	}
};

/**
 * Stems wound round each other that climb both sides of a round or a frame from its foot, and all
 * but meet. `at` gives a place so far round, from -0.5 to 0.5, and so far out from its middle line.
 */
const garland = (
	growing: IGrowing,
	at: (t: number, off: number) => TVec,
	long: number,
	strands: number,
) => {
	const { own, unit, random } = growing;
	const dealt = dealtInTurn(own.species, strands, random());
	const count = Math.max(Math.ceil(long / (unit * 0.11)), 8);
	const twists = Math.max(Math.round(long / (unit * 1.9)), 1);
	const [phase, wide] = [random(), unit * 0.15];

	return [1, -1].flatMap((side) =>
		dealt.map((species, strand) => {
			const spots = Array.from({ length: count + 1 }, (_, i) => {
				const t = i / count;
				const wound = Math.sin(TAU * ((twists * t) / 2 + phase + strand / strands));

				// They start from the foot a little apart, and end where the other side's do.
				return at(side * (0.012 * strand + t * (0.488 - 0.03 * strand)), wound * wide);
			});
			const time = { from: 0.05 * strand, to: 0.9 };

			return planted(growing, {
				...{ spots, species, width: unit * 0.045 * species.stemThickness, taper: 0.45 },
				...{ parent: null, isEndless: false, scale: 1, shrink: 0.75, ...time },
			});
		}),
	);
};

/** How the flowers of a cluster stand round the first: how far along, how far out, and how large. */
const CLUSTER: {
	along: number;
	out: number;
	rank: number;
	isLeading?: boolean;
	isBud?: boolean;
}[] = [
	{ along: 0, out: 0.05, rank: 1.16, isLeading: true },
	{ along: 1.18, out: -0.2, rank: 0.86, isLeading: true },
	{ along: -1.12, out: 0.24, rank: 0.76, isLeading: true },
	{ along: 0.62, out: 0.72, rank: 0.5 },
	{ along: -0.5, out: -0.7, rank: 0.56 },
	{ along: 2.02, out: 0.22, rank: 0.52 },
	{ along: -1.95, out: -0.12, rank: 0.46, isBud: true },
	{ along: 2.6, out: -0.24, rank: 0.4, isBud: true },
];

/** Flowers gathered in one place of a garland, the largest in the middle, buds to its ends. */
const cluster = (
	growing: IGrowing,
	stems: IStem[],
	at: (t: number, off: number) => TVec,
	long: number,
	{ t, count, scale }: { t: number; count: number; scale: number },
) => {
	const { own, unit, random } = growing;
	const sorts = dealtInTurn(flowering(own.species), count, 1);
	const middle = at(t, 0);
	const mirrored = random() < 0.5 ? 1 : -1;

	for (const [i, { along, out, ...ending }] of CLUSTER.slice(0, count).entries()) {
		const step = (unit * 0.78 * scale) / (long * 2);
		const place = at(t + mirrored * along * step, out * unit * 0.78 * scale);
		// From whichever stem comes nearest, a little before it.
		let best = { stem: stems[0], spot: 1, far: Number.POSITIVE_INFINITY };

		for (const stem of stems) {
			for (let spot = 2; spot < stem.spots.length - 3; spot++) {
				const far = Math.hypot(stem.spots[spot][0] - place[0], stem.spots[spot][1] - place[1]);

				if (far < best.far - HAIR) {
					best = { stem, spot, far };
				}
			}
		}

		const { stem } = best;
		const back = Math.max(best.spot - Math.round((unit * 0.5) / (unit * 0.11)), 1);
		const [x, y] = stem.spots[back];
		// It looks away from the middle of them, so they open out all round.
		const outwards = Math.atan2(place[1] - middle[1], place[0] - middle[0]);
		const heading = wayAlong(stem.spots, back);
		const far = Math.hypot(place[0] - x, place[1] - y);
		const to: TVec =
			i === 0
				? place
				: [place[0] - Math.cos(outwards) * unit * 0.1, place[1] - Math.sin(outwards) * unit * 0.1];
		const spots = archedTo([x, y], heading, to, clamp(0.5, 0, far), unit * 0.09);
		const twig = { ...twigAlong(growing, stem, back, spots, { scale }), species: sorts[i] };
		planted(growing, twig);
		withEnd(growing, twig, { radius: unit * 0.9 * scale, blooms: 9, press: 0.42, ...ending });
		withLeaves(growing, twig, 0.3, 0.7);
	}
};

/** A garland with its flowers gathered in one place or two, across from each other. */
const dressed = (
	growing: IGrowing,
	at: (t: number, off: number) => TVec,
	long: number,
	places: { t: number; count: number; scale: number }[],
	strands: number,
) => {
	const { unit, random, own } = growing;
	const stems = garland(growing, at, long, strands);

	for (const place of places) {
		cluster(growing, stems, at, long, place);
	}

	// Short twigs to one side and the other: berries, a bud, a spray of leaves.
	const sorts = dealtInTurn(own.species, 60, random());
	let twigs = 0;

	for (const stem of stems) {
		const count = Math.max(Math.round(lengthOfSpots(stem.spots) / (unit * 1.5)), 1);

		for (let i = 0; i < count; i++) {
			const last = stem.spots.length - 1;
			const spot = clamp(Math.round(((i + 0.2 + random() * 0.5) / count) * last), 1, last - 4);
			const way = wayAlong(stem.spots, spot) + (i % 2 ? 0.7 : -0.7);
			const far = unit * lerp(0.5, 0.85, random());
			const [x, y] = stem.spots[spot];
			const to: TVec = [x + Math.cos(way) * far, y + Math.sin(way) * far];
			const species = sorts[twigs++ % sorts.length];
			const twig = planted(growing, { ...twigTo(growing, stem, spot, to), species });
			withEnd(growing, twig, { radius: unit * 0.4, blooms: 0.3, isBud: true });
			withLeaves(growing, twig, 0.2, 0.86);
		}

		withEnd(growing, stem, { radius: unit * 0.4, blooms: 0 });
	}

	for (const stem of stems) {
		withLeaves(growing, stem, 0.02, 0.97);
	}
};

/** A wreath's middle line: round, and drawn out where the picture is wide or tall. */
const wreathOf = ({ box }: TPatternOptions, unit: number) => {
	const [wide, high] = [widthOf(box), heightOf(box)];
	const shorter = Math.min(wide, high);
	const radius = Math.max(shorter * 0.5 - Math.max(unit * 0.92, shorter * 0.12), shorter * 0.2);
	const drawn = radius * lerp(1, 1.42, clamp(Math.max(wide, high) / shorter - 1, 0, 0.8) / 0.8);

	return {
		middle: middleOf(box),
		across: wide > high ? drawn : radius,
		down: wide > high ? radius : drawn,
	};
};

const wreath: TLay = (growing) => {
	const { middle, across, down } = wreathOf(growing.options, growing.unit);
	const at = (t: number, off: number): TVec => {
		const way = Math.PI / 2 - t * TAU;

		return [middle[0] + Math.cos(way) * (across + off), middle[1] + Math.sin(way) * (down + off)];
	};
	const { random } = growing;
	const [side, turn] = [random() < 0.5 ? 1 : -1, random()];
	const long = ((across + down) / 2) * Math.PI;
	dressed(
		growing,
		at,
		long,
		[
			{ t: side * lerp(0.015, 0.09, turn), count: 8, scale: 1 },
			{ t: -side * lerp(0.42, 0.47, random()), count: 4, scale: 0.74 },
		],
		3,
	);
};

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
	const at = (t: number, out: number): TVec => {
		const off = Math.min(Math.abs(t), 0.5) * long;
		const [x, y] = ahead(off);
		const wave =
			Math.sin((off / long) * TAU * Math.round(long / (growing.unit * 4.2))) * growing.unit;
		const [acrossBy, downBy] = [halfWide, halfHigh].map(
			(half) => 1 + (out - wave * 0.12) / Math.max(half, 1),
		);

		return [middle[0] + Math.sign(t || 1) * x * acrossBy, middle[1] + y * downBy];
	};
	// Round to a lower corner on one side, and to the upper one across from it.
	const { random } = growing;
	const side = random() < 0.5 ? 1 : -1;
	const [low, high] = [
		(flatWide / 2 + round / 2) / long,
		(flatWide / 2 + round * 1.5 + flatHigh) / long,
	];
	dressed(
		growing,
		at,
		long / 2,
		[
			{ t: side * low, count: 8, scale: 0.92 },
			{ t: -side * high, count: 6, scale: 0.84 },
		],
		2,
	);
};

/** Roots, thin and wandering, down from the foot of a plant that was lifted whole. */
const rooted = (growing: IGrowing, stem: IStem, long: number) => {
	const { unit, random } = growing;
	const down = wayAlong(stem.spots, 0) + Math.PI;
	const count = 7;

	for (let i = 0; i < count; i++) {
		const [a, b, c] = [random(), random(), random()];
		const fan = i / (count - 1) - 0.5;
		const reach = long * lerp(1, 0.62, Math.abs(fan) * 2) * lerp(0.75, 1.1, a);
		const steps = 12;
		let way = down + fan * 1.9;
		const spots: TVec[] = [stem.spots[0]];

		for (let k = 0; k < steps; k++) {
			// They spread, then turn down again, wavering as they go.
			way += (down - way) * 0.09 + Math.sin(k * lerp(0.7, 1.2, b) + c * TAU) * 0.2;
			const [x, y] = spots[k];
			spots.push([x + (Math.cos(way) * reach) / steps, y + (Math.sin(way) * reach) / steps]);
		}

		planted(growing, {
			...{
				spots,
				species: stem.species,
				width: Math.max(stem.width * lerp(0.62, 0.34, Math.abs(fan) * 2), unit * 0.012),
			},
			...{ taper: 0.22, parent: null, isEndless: false, from: 0, to: 0.5, scale: stem.scale },
		});
	}
};

/** One plant whole on its sheet, root and all; with more species, one of each side by side. */
const pressed: TLay = (growing) => {
	const { options, own, unit, random } = growing;
	const { box } = options;
	const [wide, high] = [widthOf(box), heightOf(box)];
	const count = clamp(Math.floor(wide / (high * 0.5)), 1, own.species.length);
	const each = wide / (count + (count > 1 ? 0.6 : 0));
	// Large for its sheet, by half of what it would take to fill it.
	const scale = clamp(Math.sqrt((high * 0.34) / unit), 0.6, 2) * (count > 1 ? 0.8 : 1);
	const plants = own.species.slice(0, count).map((species, i) => {
		const middle = box.minX + wide / 2 + (i - (count - 1) / 2) * each;
		const [lean, bow] = [(random() - 0.5) * 0.12, random()];
		const foot = high * 0.13;
		const root: TVec = [middle - lean * high, box.maxY - foot - high * 0.04];
		const tip: TVec = [middle + lean * high, box.minY + high * lerp(0.25, 0.29, random())];
		const arch = (bow < 0.5 ? -1 : 1) * species.arch * 0.45;
		const stem = planted(growing, stemBetween(growing, root, tip, arch, { species, scale }));
		rooted(growing, stem, foot);

		return { stem, reach: Math.min(each * 0.46, high * 0.5) };
	});

	for (const { stem, reach } of plants) {
		withEnd(growing, stem, {
			radius: Math.min(unit * scale, roomOver(growing, stem)),
			rank: 1.1,
			blooms: 9,
			isLeading: true,
			press: 0.4,
		});
		const long = lengthOfSpots(stem.spots);
		const branches = Math.max(Math.round(long / (unit * scale * 0.95)), 2);
		const first = random() < 0.5 ? 1 : -1;
		const twigs = Array.from({ length: branches }, (_, i) => {
			const t = lerp(0.24, 0.72, i / Math.max(branches - 1, 1));
			const spot = Math.round(t * (stem.spots.length - 1));
			const side = i % 2 ? first : -first;
			const way = wayAlong(stem.spots, spot) + side * lerp(0.95, 0.6, t);
			const far = Math.min(long * 0.46, reach) * lerp(1, 0.55, t) * lerp(0.85, 1.05, random());
			const [x, y] = stem.spots[spot];
			const to: TVec = [x + Math.cos(way) * far, y + Math.sin(way) * far];
			const own = scale * lerp(0.9, 0.66, t);

			return planted(
				growing,
				twigTo(growing, stem, spot, to, { pull: 0.6, stand: 0.42, scale: own }),
			);
		});
		twigs.forEach((twig, i) => {
			const rank = [0.86, 0.62, 0.5, 0.7][i % 4];
			withEnd(growing, twig, { radius: unit * scale, rank, blooms: 1.2, isBud: i % 3 === 1 });
		});
		withLeaves(growing, stem, 0.06, 0.82);

		for (const twig of twigs) {
			withLeaves(growing, twig, 0.24, 0.86);
		}
	}
};

/** Vines that rise from the foot of the picture, with scrolls to either side that curl round a flower. */
const climbing: TLay = (growing) => {
	const { options, unit, random } = growing;
	const { box, stray } = options;
	const [wide, high] = [widthOf(box), heightOf(box)];
	const count = Math.max(Math.round(wide / clamp(unit * 5.2, high * 0.55, high * 1.3)), 1);
	const room = wide / count;
	const scrolls = Math.max(Math.round(high / (room * 0.44)), 2);
	const radius = Math.min(room * 0.235, (high / scrolls) * 0.62);
	const dealt = dealtStems(growing, count);
	const ends: { twig: IStem; rank: number }[] = [];
	const stems = dealt.map((species, i) => {
		const [a, b, c] = [random(), random(), random()];
		const middle = box.minX + (i + 0.5 + (a - 0.5) * 0.12 * stray) * room;
		const [from, to] = [box.maxY + unit * 0.2, box.minY - unit * 0.1];
		const first = b < 0.5 ? 1 : -1;
		const steps = Math.max(Math.ceil((from - to) / (unit * 0.11)), 12);
		// It leans away from each scroll it sends out.
		const swing = (t: number) =>
			first * Math.cos(Math.PI * scrolls * t) * radius * lerp(0.25, 0.42, c);
		const spots = Array.from({ length: steps + 1 }, (_, k): TVec => {
			const t = k / steps;

			return [middle + swing(t), lerp(from, to, t)];
		});
		const width = unit * 0.075 * species.stemThickness;
		const stem = planted(growing, {
			...{ spots, species, width, taper: 0.35, parent: null, isEndless: false, scale: 1 },
			...{ from: 0, to: 0.9 },
		});

		return { stem, first };
	});
	const start = Math.floor(random() * RANKS.length);

	for (const { stem, first } of stems) {
		const last = stem.spots.length - 1;

		for (let k = 0; k < scrolls; k++) {
			const [a, b] = [random(), random()];
			const side = (k % 2 ? first : -first) as 1 | -1;
			const spot = clamp(Math.round(((k + 0.12) / scrolls) * last), 2, last - 4);
			const own = radius * lerp(0.92, 1.1, a);
			const turn = Math.PI * lerp(1.12, 1.5, b);
			const spots = voluteFrom(
				stem.spots[spot],
				wayAlong(stem.spots, spot) + side * 0.12,
				side,
				own * 1.12,
				0.42,
				turn,
				unit * 0.1,
			);
			const twig = planted(growing, twigAlong(growing, stem, spot, spots, { thickness: 0.72 }));
			ends.push({ twig, rank: RANKS[(start + ends.length) % RANKS.length] });
		}
	}

	for (const { twig, rank } of ends) {
		withEnd(growing, twig, {
			radius: radius * 0.62,
			rank: Math.max(rank, 0.7),
			isLeading: rank > 0.6,
		});
	}

	for (const { twig } of ends) {
		withLeaves(growing, twig, 0.12, 0.8);
	}

	for (const { stem } of stems) {
		withLeaves(growing, stem, 0.03, 0.97);
	}
};

interface IStyle {
	lay: TLay;
	/** It goes round the picture's edges, so it can be a tile that repeats. */
	goesRound?: boolean;
	/** Bare places get cut sprigs of their own, not twigs from what's there. */
	isCut?: boolean;
	/** Its plants stand whole in the picture, none cut off by its upper edge. */
	isWhole?: boolean;
	/** How much more than elsewhere its leaves may lie over each other, and how much closer they sit. */
	lushness?: number;
	/** How far a place is inside where its plants may grow, for one that leaves some of the picture free. */
	allowed?: (options: TPatternOptions, unit: number) => (at: TVec) => number;
}

const STYLES: Record<string, IStyle> = {
	trailing: { lay: (growing) => trailing(growing), goesRound: true },
	foliage: { lay: foliage, goesRound: true, lushness: 2.2 },
	climbing: { lay: climbing },
	scattered: { lay: scattered, goesRound: true, isCut: true },
	meadow: {
		lay: meadow,
		isWhole: true,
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
		lushness: 1.6,
		allowed: (options, unit) => {
			const { middle, across, down } = wreathOf(options, unit);
			const half = Math.min(unit * 0.7, Math.min(across, down) * 0.45);

			return (at) => {
				const [x, y] = [at[0] - middle[0], at[1] - middle[1]];
				const out = Math.hypot(x / across, y / down);
				// Right in the middle there's no way out to measure along: it's as far as it gets.
				const off = out > 0 ? ((out - 1) * Math.hypot(x, y)) / out : Math.min(across, down);

				return half - Math.abs(off);
			};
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
		isWhole: true,
		// It stands alone: nothing is put in round it but what's its own.
		allowed: () => () => 0,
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

/** How near things in a layer may be to each other before they're drawn apart, as a share of a leaf. */
const APART = 0.2;

/** Sets for all that grew: two in a layer that a breeze or growing could bring onto each other get different ones. */
const setsApart = ({ garden: { things }, room, unit }: IGrowing) => {
	const sets: number[] = [];
	things.forEach((thing, index) => {
		const taken = new Set<number>();

		for (const { at, r, cover = r } of thing.rounds) {
			room.near(at, cover + unit * APART, ({ owner, r: thick, cover: wide }, off) => {
				const other = things[owner];

				if (
					other &&
					owner < index &&
					other.layer === thing.layer &&
					bandOf(other) === bandOf(thing) &&
					off + thick < cover + wide + unit * APART
				) {
					taken.add(sets[owner]);
				}
			});
		}

		let set = 0;

		while (taken.has(set)) {
			set++;
		}

		sets.push(set);
	});

	return sets;
};

/** Grows them. */
const gardenGrown = (options: TPatternOptions, wrap: IWrap | undefined): IGarden => {
	const { box, botanical: own, size, seed } = options;
	const style = STYLES[options.variant] ?? STYLES.trailing;
	// Grown as if it repeated even where it doesn't: nothing then stops short at an edge.
	const round = wrap ?? wrapOf(box, "straight");
	const unit = Math.min(size, Math.min(widthOf(box), heightOf(box)) * 0.8);
	const garden: IGarden = { stems: [], things: [], setsApart: () => [] };
	const growing: IGrowing = {
		options,
		own,
		unit,
		garden,
		round,
		isCut: style.isCut ?? false,
		lushness: style.lushness ?? 1,
		sky: style.isWhole ? box.minY : Number.NEGATIVE_INFINITY,
		opened: { count: 0, from: (seed * 0.377) % 1 },
		room: roomIn(box, unit, style.goesRound ? round : null, style.allowed?.(options, unit)),
		random: seededRandom(seed * 7919 + 101),
	};

	for (const plant of own.plants) {
		// By a throw of its own, so one more leaves the rest of the picture as it was.
		const thrown = seededRandom(seed * 7919 + throwOfId(plant.id));
		const alone = { ...growing, random: thrown, opened: { count: 0, from: thrown() } };
		const species = own.species.find(({ id }) => id === plant.speciesId) ?? own.species[0];
		const [root, tip] = [
			atShareOf(box, [plant.x, plant.y]),
			atShareOf(box, [plant.tipX, plant.tipY]),
		];
		const stem = stemBetween(growing, root, tip, plant.arch, { species, scale: plant.sizeScale });
		planted(alone, stem);
		// In a picture with a sky its flower stays in it: no larger than the room over its tip.
		const radius = Math.min(unit * plant.sizeScale, roomOver(growing, stem));
		withEnd(alone, stem, { radius, blooms: 9, isLeading: true });
		withLeaves(alone, stem, 0.1, 0.9);
	}

	style.lay(growing);
	filled(growing);
	let sets: number[] | null = null;
	garden.setsApart = () => {
		sets ??= setsApart(growing);

		return sets;
	};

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
