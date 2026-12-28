import { clamp, lerp, TAU, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { archedTo, lengthOfSpots, voluteFrom, wayAlong } from "../shared/growth";
import { middleOf } from "../shared/outlines";
import { heightOf, widthOf } from "../shared/wrap";

import { HAIR, planted, stemBetween, twigAlong, twigTo, withEnd, withLeaves } from "./plantGrowing";
import { dealtFrom, dealtInTurn, dealtStems, flowering } from "./plantsDealt";
import { RANKS, type TLay } from "./plantsStrewn";
import { type IGrowing, type IStem, type TSpecies } from "./plantTypes";

const headOf = ({ flowers }: TSpecies) =>
	Math.max(
		0.2,
		...flowers.map(
			({ form, sizeScale }) =>
				0.62 * sizeScale * (form === "spike" ? 2.3 : form === "umbel" ? 1.3 : 1.05),
		),
	);

/** How large what a stem ends in may be to stay in a picture with a sky, as `withEnd()` takes it. */
export const roomOver = ({ sky, unit }: IGrowing, { spots, species }: IStem) =>
	Math.max(((spots[spots.length - 1][1] - sky) * 0.62) / headOf(species), unit * 0.3);

export const meadow: TLay = (growing) => {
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
 * Stems wound round each other that climb both sides of a round or a frame from its foot.
 * `at` gives a place so far round, from -0.5 to 0.5, and so far out from its middle line.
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

export const wreathOf = ({ box }: TPattern, unit: number) => {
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

export const wreath: TLay = (growing) => {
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

export const frameOf = ({ box, size }: TPattern) => {
	const shorter = Math.min(widthOf(box), heightOf(box));
	const inset = Math.min(size * 0.85, shorter * 0.2);
	const [halfWide, halfHigh] = [widthOf(box) / 2 - inset, heightOf(box) / 2 - inset];
	const corner = Math.min(halfWide, halfHigh, size) * 0.7;

	return { middle: middleOf(box), halfWide, halfHigh, corner };
};

export const border: TLay = (growing) => {
	const { middle, halfWide, halfHigh, corner } = frameOf(growing.options);
	const [flatWide, flatHigh] = [(halfWide - corner) * 2, (halfHigh - corner) * 2];
	const round = (corner * Math.PI) / 2;
	const long = (flatWide + flatHigh + round * 2) * 2;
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

export const pressed: TLay = (growing) => {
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

export const climbing: TLay = (growing) => {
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
