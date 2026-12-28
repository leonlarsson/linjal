import { clamp, degToRad, lerp, TAU, type TVec } from "#/lib/math";

import { archedTo, type IRound, lengthOfSpots, wayAlong } from "../shared/growth";

import { flowerLookOf, roomOfLook } from "./flowers";
import { type IRib, ribAt, tendrilSpots, widthsOf } from "./leaves";
import { dealtFrom, dealtOrNone, MOST_THINGS } from "./plantsDealt";
import {
	type IFlowerLook,
	type IGarden,
	type IGrowing,
	type IStem,
	type TFlower,
	type TGrown,
	type TLeaf,
	type TLie,
	type TSpecies,
	type TTendrils,
} from "./plantTypes";

/** How far along its growing a stem gets to one of its spots, as a share of all of it. */
export const shareOfSpot = ({ spots, entry = 0 }: IStem, spot: number) => {
	const last = spots.length - 1;

	return entry && spot !== entry + last ? ((spot - entry + last) % last) / last : spot / last;
};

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

/** The golden share: steps of it round a whole never come near where they've been. */
const GOLDEN = 0.6180339887;

/** Less than this between two decides nothing, so it's the first of two alike that's taken. */
export const HAIR = 1e-6;

const stemNumbers = ({ stems }: IGarden, stem: IStem) =>
	[stem, stem.parent?.stem].flatMap((one) => (one ? [-1 - stems.lastIndexOf(one)] : []));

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

export const planted = (growing: IGrowing, stem: IStem): IStem => {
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

const BANDS: Record<TGrown["kind"], number> = { tendril: 2, leaf: 3, berries: 4, flower: 5 };

/** The band stems are drawn in, and how many bands there are. */
export const [STEM_BAND, BAND_COUNT] = [1, 6];

export const bandOf = (thing: TGrown) =>
	thing.kind === "leaf" && thing.isBehind ? 0 : BANDS[thing.kind];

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
export const leafGrown = (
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
export const tendrilGrown = (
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
export const withLeaves = (growing: IGrowing, stem: IStem, from: number, to: number) => {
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
	press?: number;
}

export const withEnd = (growing: IGrowing, stem: IStem, ending: IEnding) => {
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

export const twigTo = (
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
	const heading = way + Math.sign(off || 1) * Math.min(Math.abs(off), stand);

	return twigAlong(growing, parent, spot, archedTo(at, heading, to, pull, growing.unit * 0.11), {
		...{ scale, thickness },
	});
};

/** A twig from a spot of a stem along so many spots. */
export const twigAlong = (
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

export const sourceFor = (growing: IGrowing, at: TVec, reach: number) => {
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

export const sprigIn = (growing: IGrowing, at: TVec, reach: number) => {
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

export const seedOf = ({ options: { seed }, unit }: IGrowing, [x, y]: TVec) =>
	Math.round((x / unit) * 900) * 73856093 + Math.round((y / unit) * 900) * 19349663 + seed * 7919;

/**
 * How wide a bare place may stay, as a share of a leaf, by how full it is.
 * Even the emptiest has something wherever a whole plant would fit, or a large one leaves holes.
 */
export const bareLeft = (fullness: number) =>
	fullness < 0.6 ? 0.8 * (0.406 / 0.8) ** (fullness / 0.6) : 1.5 * (0.17 / 1.5) ** fullness;

export const stemBetween = (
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
