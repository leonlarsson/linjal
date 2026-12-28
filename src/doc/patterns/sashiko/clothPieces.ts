import { lightnessOf } from "#/lib/color";
import { clamp, distance, lerp, seededRandom, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { areaOf, cornersOf, cutBy, tidyOutline } from "../shared/outlines";
import { throwOfId } from "../shared/shares";

import { boxOf, noiseOf } from "./clothOutlines";
import { MOTIF_IDS, type TMotifId } from "./motifs";

export type TSashiko = TPattern["sashiko"];

type TMends = TSashiko["mends"][number];

/** A piece of cloth: a patch of the pieced cloth, or a mend sewn on over it. */
export interface IPiece {
	/** Which it was made as: what's thrown for it goes by this, so another piece changes nothing. */
	index: number;
	outline: TVec[];
	isMend: boolean;
	/** How high it lies: the patches at 0, and each lot of mends over the one before. */
	layer: number;
	motif: TMotifId;
	motifScale: number;
	motifTurn: number;
	motifPlace: number;
	/** Which of the colors its cloth is, and how far that has faded (above 0) or is deeper. */
	clothColor: number;
	shadeStep: number;
	stripes: TStripes[];
	frayLength: number;
	threads: number[];
}

/** The line two pieces were cut apart along. */
export interface ISeam {
	from: TVec;
	to: TVec;
	piece: number;
}

const THROWS = {
	cut: 1,
	side: 2,
	lean: 3,
	motif: 4,
	quarter: 5,
	accent: 6,
	accentColor: 7,
	shade: 8,
	stripes: 9,
};

/** Mends are numbered from here, so another patch changes nothing about them. */
const MENDS_FROM = 500;

/** One of a list has its throws this far on for each it counts from the first, by its id. */
export const THROWS_APART = 100;

const areNeighbours = (one: TVec[], other: TVec[]) =>
	one.some((a, i) => {
		const b = one[(i + 1) % one.length];
		const length = distance(a, b);

		if (length < 1) {
			return false;
		}

		const along: TVec = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
		const measured = other.map((at) => ({
			on: (at[0] - a[0]) * along[0] + (at[1] - a[1]) * along[1],
			off: Math.abs((at[1] - a[1]) * along[0] - (at[0] - a[0]) * along[1]),
		}));

		return measured.some((from, j) => {
			const to = measured[(j + 1) % measured.length];
			const [low, high] = [Math.min(from.on, to.on), Math.max(from.on, to.on)];
			const lapped = Math.min(high, length) - Math.max(low, 0);

			return from.off < 0.5 && to.off < 0.5 && lapped > 1;
		});
	});

interface ICut {
	outline: TVec[];
	near: number[];
}

/**
 * The patches' outlines.
 * The box cut in two, then its largest piece, and on until there are as many as asked.
 * So one more patch is one of them cut, and the rest stay as they are.
 */
const patchesOf = (options: TPattern): { cuts: ICut[]; seams: ISeam[] } => {
	const { box, seed } = options;
	const { patchCount, patchVariation, crookedness } = options.sashiko;
	const cuts: ICut[] = [{ outline: cornersOf(box), near: [] }];
	const evenly = [{ wide: box.maxX - box.minX, tall: box.maxY - box.minY }];
	const seams: ISeam[] = [];

	for (let index = 1; index < patchCount; index++) {
		const throwOf = (what: number) => noiseOf(seed, index, what, 11);
		// Among those all but as large as each other, any.
		const weights = evenly.map(
			({ wide, tall }, i) => wide * tall * (1 + noiseOf(seed, i, THROWS.cut, index) * 0.1),
		);
		const chosen = weights.indexOf(Math.max(...weights));
		const { outline } = cuts[chosen];
		const { wide, tall } = evenly[chosen];
		const isNearSquare = Math.max(wide, tall) < Math.min(wide, tall) * 1.3;
		const isUpright =
			isNearSquare && patchVariation > 0 ? throwOf(THROWS.side) < 0.5 : wide >= tall;
		const share = 0.5 + (throwOf(THROWS.cut) - 0.5) * 0.62 * patchVariation;
		const lean = (throwOf(THROWS.lean) - 0.5) * 0.36 * crookedness;
		const [low, high] = boxOf(outline);
		// A straight cut lies on a whole px, where it's crisp.
		const crisp = (at: number) => (crookedness === 0 ? Math.round(at) : at);
		const on: TVec = isUpright
			? [crisp(lerp(low[0], high[0], share)), (low[1] + high[1]) / 2]
			: [(low[0] + high[0]) / 2, crisp(lerp(low[1], high[1], share))];
		const angle = (isUpright ? 0 : Math.PI / 2) + lean;
		const normal: TVec = [Math.cos(angle), Math.sin(angle)];
		const first = tidyOutline(cutBy(outline, on, normal), 0.5);
		const second = tidyOutline(cutBy(outline, on, [-normal[0], -normal[1]]), 0.5);

		if (first.length < 3 || second.length < 3 || Math.min(areaOf(first), areaOf(second)) < 1) {
			continue;
		}

		cuts[chosen] = { ...cuts[chosen], outline: first };
		const near = cuts.flatMap((other, i) => (areNeighbours(other.outline, second) ? i : []));
		cuts.push({ outline: second, near });
		const half = isUpright ? { wide: wide / 2, tall } : { wide, tall: tall / 2 };
		evenly[chosen] = half;
		evenly.push(half);
		const [from, to] = first.filter(
			(at) => Math.abs((at[0] - on[0]) * normal[0] + (at[1] - on[1]) * normal[1]) < 0.01,
		);

		if (from && to) {
			seams.push({ from, to, piece: cuts.length - 1 });
		}
	}

	return { cuts, seams };
};

/**
 * A lot of mends' outlines, each going by those of the lot before it alone.
 * So another lot changes nothing about them.
 * One there's no room for has none.
 */
const mendsOf = ({ id, count, size }: TMends, options: TPattern): TVec[][] => {
	const { box, seed } = options;
	const { crookedness } = options.sashiko;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const side = Math.min(width, height) * size;
	const placed: { at: TVec; reach: number }[] = [];
	const own = throwOfId(id) * THROWS_APART;

	return Array.from({ length: count }, (_, index) => {
		const random = seededRandom(Math.floor(noiseOf(seed, own + index, 23, 5) * 2 ** 31));
		const long = side * (0.8 + random() * 0.55);
		const short = long * (0.62 + random() * 0.38);
		const [w, h] = random() < 0.5 ? [long, short] : [short, long];
		const turn = (random() - 0.5) * 0.7 * crookedness;
		const reach = Math.hypot(w, h) / 2;
		// Of many places the one farthest from the others, however large they are.
		const places = Array.from(
			{ length: 16 },
			(): TVec => [
				box.minX + width * (0.08 + random() * 0.84),
				box.minY + height * (0.08 + random() * 0.84),
			],
		).map((at) => ({ at, far: Math.min(...placed.map((other) => distance(other.at, at))) }));
		const { at } = places.reduce((best, one) => (one.far > best.far ? one : best));
		// Where it would lie on another it's smaller, and at last not sewn on at all.
		const room = Math.min(...placed.map((other) => distance(other.at, at) - other.reach));
		const fits = clamp(room / reach, 0, 1);

		if (fits < 0.45) {
			return [];
		}

		placed.push({ at, reach: reach * fits });
		const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
		const corners: TVec[] = [
			[-w, -h],
			[w, -h],
			[w, h],
			[-w, h],
		];

		return corners.map(([x, y]): TVec => {
			const [dx, dy] = [(x / 2) * fits, (y / 2) * fits];

			return [at[0] + dx * cos - dy * sin, at[1] + dx * sin + dy * cos];
		});
	});
};

const READS_FROM = 0.26;

const READS_WELL_FROM = 0.36;

/**
 * The colors that read as thread on a cloth of one of them, by their places.
 * Those that read well first, or the best there is where none does.
 */
export const threadsOn = (colors: string[], cloth: number): number[] => {
	if (colors.length === 1) {
		return [0];
	}

	const own = lightnessOf(colors[cloth]);
	const apart = colors.map((color, i) => (i === cloth ? -1 : Math.abs(lightnessOf(color) - own)));
	// The first color, the cloth's, is a thread too on cloth of another, after the rest.
	const order = [...colors.keys()].filter((i) => i > 0 && i !== cloth);
	const reads = [...order, ...(cloth === 0 ? [] : [0])].filter((i) => apart[i] >= READS_FROM);
	const well = reads.filter((i) => apart[i] >= READS_WELL_FROM);

	return reads.length > 0
		? [...well, ...reads.filter((i) => !well.includes(i))]
		: [apart.indexOf(Math.max(...apart))];
};

/** The motifs listed to be sewn with, but for those that never come up. */
export const listedMotifs = ({ motifs }: Pick<TSashiko, "motifs">) =>
	motifs.filter((one) => one.share > 0);

/** The motifs dealt to the pieces where none are listed: the style's own, then others in an order of the seed's. */
export const dealtMotifs = ({
	seed,
	variant,
	sashiko,
}: Pick<TPattern, "seed" | "variant" | "sashiko">): TMotifId[] => {
	// As with any style, one that isn't among them is the first (settings start with none).
	const style = MOTIF_IDS.find((id) => id === variant) ?? MOTIF_IDS[0];
	const others = MOTIF_IDS.filter((id) => id !== style)
		.map((id, i) => ({ id, at: noiseOf(seed, i, 1, 19) }))
		.sort((a, b) => a.at - b.at)
		.map(({ id }) => id);

	return [style, ...others].slice(0, sashiko.motifCount);
};

/** Every piece of cloth with what it's cut from and sewn with, the mends after the rest. */
export const piecesOf = (options: TPattern): { pieces: IPiece[]; seams: ISeam[] } => {
	const { colors, seed, sashiko } = options;
	const { cuts, seams } = patchesOf(options);
	const dealt = dealtMotifs(options);
	const [style] = dealt;
	const listed = listedMotifs(sashiko);
	const pieces: IPiece[] = [];
	const add = (
		{ outline, near }: ICut,
		index: number,
		{ isMend, layer, frayLength }: Pick<IPiece, "isMend" | "layer" | "frayLength">,
	) => {
		const throwOf = (what: number) => noiseOf(seed, index, what, 3);
		const isFirst = index === 0;
		// Any other has another motif than those it was cut from beside, where there is one.
		const start = isFirst ? 0 : Math.floor(throwOf(THROWS.motif) * dealt.length);
		const inTurn = [...dealt.slice(start), ...dealt.slice(0, start)];
		const isBeside = (id: TMotifId) =>
			near.some((other) => pieces[other].motif === id) || (isMend && id === style);
		const turned = !isFirst && throwOf(THROWS.quarter) < sashiko.turnedShare ? 90 : 0;
		const motifIn = (): Pick<IPiece, "motif" | "motifScale" | "motifTurn" | "motifPlace"> => {
			if (listed.length === 0) {
				const motif = inTurn.find((id) => !isBeside(id)) ?? inTurn[0];
				const motifPlace = MOTIF_IDS.indexOf(motif) - MOTIF_IDS.indexOf(style);

				return { motif, motifScale: 1, motifTurn: turned, motifPlace };
			}

			const drawn = listed.map(({ id, share }) => {
				const own = throwOfId(id) * THROWS_APART;

				return throwOf(THROWS.motif + own) ** (1 / share);
			});
			const { id, motif, scale, turn } = listed[drawn.indexOf(Math.max(...drawn))];

			return { motif, motifScale: scale, motifTurn: turned + turn, motifPlace: throwOfId(id) };
		};
		const isAccent = !isFirst && colors.length > 1 && throwOf(THROWS.accent) < sashiko.accentShare;
		const clothColor = isAccent
			? 1 + Math.floor(throwOf(THROWS.accentColor) * (colors.length - 1))
			: 0;
		// Five steps from deep to faded; a mend is never the shade most of the cloth is.
		const step = Math.floor(throwOf(THROWS.shade) * 5) - 2;
		pieces.push({
			index,
			outline,
			isMend,
			layer,
			...motifIn(),
			clothColor,
			shadeStep: isFirst ? 0 : isMend && step === 0 ? 2 : step,
			stripes: sashiko.stripes.filter(
				({ id, share }) =>
					!isFirst && throwOf(THROWS.stripes + throwOfId(id) * THROWS_APART) < share,
			),
			frayLength,
			threads: threadsOn(colors, clothColor),
		});
	};
	cuts.forEach((cut, index) => {
		add(cut, index, { isMend: false, layer: 0, frayLength: 0 });
	});
	sashiko.mends.forEach((lot, i) => {
		const from = MENDS_FROM + throwOfId(lot.id) * THROWS_APART;
		mendsOf(lot, options).forEach((outline, index) => {
			if (outline.length > 0) {
				const { frayLength } = lot;
				add({ outline, near: [] }, from + index, { isMend: true, layer: i + 1, frayLength });
			}
		});
	});

	return { pieces, seams };
};

export type TStripes = TSashiko["stripes"][number];
