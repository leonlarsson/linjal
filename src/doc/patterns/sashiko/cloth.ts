import { newShapeOf, rectShape } from "#/doc/makers";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { lightnessOf, shade, withAlpha } from "#/lib/color";
import { addTo } from "#/lib/maps";
import { clamp, distance, lerp, lerpVec, seededRandom, type TVec } from "#/lib/math";

import {
	areaOf,
	cornersOf,
	cutBy,
	middleOf,
	NO_STROKE,
	numberedIds,
	type TPatternOptions,
	throwOfId,
	tidyOutline,
	withinBox,
} from "../shared/parts";

import { MOTIF_IDS, type TMotifId } from "./motifs";

/**
 * The cloth Sashiko is sewn on: one piece, or many pieced together and mended with more, each
 * with what's dealt for it (its motif, its color, how faded it is), and what the cloth itself
 * is drawn as: its weave, its wear, and the shade along its seams.
 */

type TBox = TPatternOptions["box"];
type TSashiko = TPatternOptions["sashiko"];
type TStripes = TSashiko["stripes"][number];
type TMends = TSashiko["mends"][number];

/** A number from 0 to 1 for a few whole ones, the same every time: one stitch's own throw. */
export const noiseOf = (a: number, b: number, c: number, d: number) => {
	let hash = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
	hash = Math.imul(hash ^ (hash >>> 15), 0x7feb352d) ^ Math.imul(c + 0x3c6ef372, 0x165667b1);
	hash = Math.imul(hash ^ (hash >>> 13), 0x846ca68b) ^ Math.imul(d + 0x1b873593, 0x27d4eb2f);
	hash ^= hash >>> 16;
	hash = Math.imul(hash, 0x45d9f3b);
	hash ^= hash >>> 15;

	return (hash >>> 0) / 4294967296;
};

// ---- Lines and what keeps them in

/** A side of an outline: a place on it, which way is in, and how far in what's sewn has to stay. */
export interface ISide {
	on: TVec;
	inward: TVec;
	room: number;
}

/** What a stretch of a straight line has inside sides that all bulge outward, as shares of it. */
export const insideOf = (from: TVec, to: TVec, sides: ISide[]): [number, number] | null => {
	let [low, high] = [0, 1];

	for (const { on, inward, room } of sides) {
		const a = (from[0] - on[0]) * inward[0] + (from[1] - on[1]) * inward[1] - room;
		const b = (to[0] - on[0]) * inward[0] + (to[1] - on[1]) * inward[1] - room;

		if (a < 0 && b < 0) {
			return null;
		}

		if (a < 0) {
			low = Math.max(low, a / (a - b));
		} else if (b < 0) {
			high = Math.min(high, a / (a - b));
		}
	}

	return low < high ? [low, high] : null;
};

/** The sides of an outline, each with the room `roomOf` gives it. */
export const sidesOf = (outline: TVec[], roomOf: (from: TVec, to: TVec) => number): ISide[] => {
	const middle = middleOfOutline(outline);

	return outline.flatMap((from, i): ISide[] => {
		const to = outline[(i + 1) % outline.length];
		const length = distance(from, to);

		if (length < 1e-6) {
			return [];
		}

		const normal: TVec = [-(to[1] - from[1]) / length, (to[0] - from[0]) / length];
		const isIn = (middle[0] - from[0]) * normal[0] + (middle[1] - from[1]) * normal[1] > 0;

		return [{ on: from, inward: isIn ? normal : [-normal[0], -normal[1]], room: roomOf(from, to) }];
	});
};

/** What's left of stretches of a line with another taken out of them. */
export const without = (stretches: [number, number][], [from, to]: [number, number]) =>
	stretches.flatMap(([a, b]) => {
		const parts: [number, number][] = [
			[a, Math.min(b, from)],
			[Math.max(a, to), b],
		];

		return parts.filter(([low, high]) => high > low);
	});

const sidesOfBox = ({ minX, minY, maxX, maxY }: TBox): ISide[] => [
	{ on: [minX, minY], inward: [1, 0], room: 0 },
	{ on: [minX, minY], inward: [0, 1], room: 0 },
	{ on: [maxX, maxY], inward: [-1, 0], room: 0 },
	{ on: [maxX, maxY], inward: [0, -1], room: 0 },
];

/** A straight line as far as it's inside the box, or null when none of it is. */
export const insideBox = (from: TVec, to: TVec, box: TBox): [TVec, TVec] | null => {
	const isIn = ([x, y]: TVec) => x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY;

	if (isIn(from) && isIn(to)) {
		return [from, to];
	}

	const kept = insideOf(from, to, sidesOfBox(box));

	return kept && [lerpVec(from, to, kept[0]), lerpVec(from, to, kept[1])];
};

/** The corners of the box round an outline. */
const boxOf = (outline: TVec[]): [TVec, TVec] => {
	const xs = outline.map((at) => at[0]);
	const ys = outline.map((at) => at[1]);

	return [
		[Math.min(...xs), Math.min(...ys)],
		[Math.max(...xs), Math.max(...ys)],
	];
};

export const middleOfOutline = (outline: TVec[]): TVec => {
	const [low, high] = boxOf(outline);

	return [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2];
};

/** Lines gathered to be one shape: thousands of them are drawn as fast as one is. */
export interface ILines {
	points: TPoint[];
	edges: TEdge[];
	add: (from: TVec, to: TVec, more?: Partial<Pick<TEdge, "handleA" | "handleB" | "width">>) => void;
}

/** Finer than anything drawn, and a third as long in a document that holds thousands of them. */
const toThousandth = (value: number) => Math.round(value * 1000) / 1000 + 0;

/** Nothing yet; its points and edges are named by `idOf`. */
export const gatherLines = (idOf: () => string): ILines => {
	const points: TPoint[] = [];
	const edges: TEdge[] = [];
	const handleOf = (handle?: TVec | null): TVec | null =>
		handle ? [toThousandth(handle[0]), toThousandth(handle[1])] : null;
	const addPoint = ([x, y]: TVec) => {
		const id = idOf();
		points.push({ id, x: toThousandth(x), y: toThousandth(y), isDot: false, cornerRadius: null });

		return id;
	};

	return {
		points,
		edges,
		add: (from, to, { handleA, handleB, width = null } = {}) => {
			edges.push({
				id: idOf(),
				a: addPoint(from),
				b: addPoint(to),
				handleA: handleOf(handleA),
				handleB: handleOf(handleB),
				color: null,
				width,
				isHidden: false,
			});
		},
	};
};

/** Gathered lines as a shape. They go in as they are: checking thousands one by one is slow. */
export const linesShape = (
	name: string,
	groupId: string,
	{ points, edges }: Pick<ILines, "points" | "edges">,
	box: TBox,
	stroke: Partial<TShape["stroke"]>,
): TShape => ({
	...newShapeOf({ name, groupId, origin: middleOf(box), fill: null, stroke } as Partial<TShape>),
	points,
	edges,
});

// ---- The pieces

/** A piece of cloth: a patch of the pieced cloth, or a mend sewn on over it. */
export interface IPiece {
	/** Which it was made as: what's thrown for it goes by this, so another piece changes nothing. */
	index: number;
	outline: TVec[];
	isMend: boolean;
	/** How high it lies: the patches at 0, and each lot of mends over the one before. */
	layer: number;
	/** What it's sewn with, how large that is against the pattern's size, and how far it's turned. */
	motif: TMotifId;
	motifScale: number;
	motifTurn: number;
	/** Which of the motifs that is, for threads colored by them. */
	motifPlace: number;
	/** Which of the colors its cloth is, and how far that has faded (above 0) or is deeper. */
	clothColor: number;
	shadeStep: number;
	/** The striped cloths it's cut from: two of them make checks. */
	stripes: TStripes[];
	/** How far the loose threads at its edges reach. */
	frayLength: number;
	/** The colors that read as thread on its cloth, by their places. */
	threads: number[];
}

/** The line two pieces were cut apart along. */
export interface ISeam {
	from: TVec;
	to: TVec;
	/** The later of the two, by its place. */
	piece: number;
}

/** What's thrown for a piece, each by a number of its own. */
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

/** Whether two outlines lie along each other somewhere: the two pieces are sewn together there. */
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
	/** The pieces it lay along when it was cut, by their places. */
	near: number[];
}

/**
 * The patches' outlines: the box cut in two, then its largest piece, and on until there are as
 * many as asked. So one more patch is one of them cut, and the rest stay as they are. Which is
 * cut goes by how large each would be if every cut were through the middle, so that where the
 * cuts lie can change without another piece being chosen.
 */
const patchesOf = (options: TPatternOptions): { cuts: ICut[]; seams: ISeam[] } => {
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
		// Across its longer side, or either way where they're much alike.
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
 * A lot of mends' outlines, each going by those of the lot before it alone, so another lot changes
 * nothing about them; one there's no room for has none.
 */
const mendsOf = ({ id, count, size }: TMends, options: TPatternOptions): TVec[][] => {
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

/** How far apart in lightness a thread and its cloth have to be for the stitches to read, and read well. */
const READS_FROM = 0.26;
const READS_WELL_FROM = 0.36;

/**
 * The colors that read as thread on a cloth of one of them, by their places: those that read well
 * first, or the best there is where none does.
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
}: Pick<TPatternOptions, "seed" | "variant" | "sashiko">): TMotifId[] => {
	// As with any style, one that isn't among them is the first (settings start with none).
	const style = MOTIF_IDS.find((id) => id === variant) ?? MOTIF_IDS[0];
	const others = MOTIF_IDS.filter((id) => id !== style)
		.map((id, i) => ({ id, at: noiseOf(seed, i, 1, 19) }))
		.sort((a, b) => a.at - b.at)
		.map(({ id }) => id);

	return [style, ...others].slice(0, sashiko.motifCount);
};

/** Every piece of cloth with what it's cut from and sewn with, the mends after the rest. */
export const piecesOf = (options: TPatternOptions): { pieces: IPiece[]; seams: ISeam[] } => {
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
		// The first piece is the plain one: the style's own motif, on the first color as it is.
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

			// Each listed one draws for the piece and the highest has it, so taking one away changes
			// only the pieces that were sewn with it, and more of one takes from every other alike.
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

// ---- What the cloth is drawn as

/** Whether a color is dark cloth, which fades paler where pale cloth yellows. */
const isDarkCloth = (color: string) => lightnessOf(color) < 0.6;

/** A piece's cloth: its color, as faded or as deep as pieces are to differ. */
const clothColorOf = (piece: IPiece, { colors, sashiko }: TPatternOptions) => {
	const color = colors[piece.clothColor];
	const amount = piece.shadeStep * sashiko.shadeVariation;

	return amount === 0 ? color : shade(color, amount * (isDarkCloth(color) ? 0.055 : -0.032));
};

/** How the cloth's own threads lie, in px: from one to the next. */
const weavePitchOf = (size: number) => clamp(size * 0.022, 2, 8);

/** What's drawn of the cloth, in order: its pieces, what shows on them, and what covers it all. */
export const clothShapes = (
	options: TPatternOptions,
	pieces: IPiece[],
	{ size, thread }: { size: number; thread: number },
	groupId: string,
): TShape[] => {
	const { box, sashiko } = options;
	const patches = pieces.filter((piece) => !piece.isMend);
	const lots = sashiko.mends.map((_, i) => pieces.filter((piece) => piece.layer === i + 1));

	return [
		...(patches.length > 1
			? [
					...colorsOfCloth(patches, "Cloth", options, groupId),
					...stripesOf(patches, size, options, groupId),
					...seamShades(patches, "Seams", thread, options, groupId),
				]
			: []),
		...lots.flatMap((mends) => [
			...seamShades(mends, "Mends' shade", thread, options, groupId),
			...frayOf(mends, size, options, groupId),
			...colorsOfCloth(mends, "Mends", options, groupId),
			...stripesOf(mends, size, options, groupId),
		]),
		...(sashiko.weaveStrength > 0 ? weaveOf(size, options, groupId) : []),
		...(sashiko.fadeStrength > 0 ? [fadeOf(box, options, groupId)] : []),
	];
};

/**
 * Outlines as one shape, each with points of its own even where they touch: joined, a piece of
 * another color with these all round it would be a surface of theirs, and be filled like them.
 */
const outlinesApart = (
	name: string,
	groupId: string,
	outlines: TVec[][],
	box: TBox,
	look: Pick<Partial<TShape>, "fill"> & { stroke: object },
): TShape => {
	const idOf = numberedIds("c");
	const rings = outlines.map((outline) =>
		outline.map(([x, y]): TPoint => ({ id: idOf(), x, y, isDot: false, cornerRadius: null })),
	);

	return newShapeOf({
		name,
		groupId,
		origin: middleOf(box),
		points: rings.flat(),
		edges: rings.flatMap((ring) =>
			ring.map((point, i) => ({ id: idOf(), a: point.id, b: ring[(i + 1) % ring.length].id })),
		),
		...look,
	} as Partial<TShape>);
};

/**
 * An outline a hair smaller, so it has no place in common with the one beside it: a corner inside
 * that one would make it a hole there, and the piece would be missing.
 */
const pulledIn = (outline: TVec[]): TVec[] => {
	const middle = middleOfOutline(outline);

	return outline.map((at) => {
		const away = distance(at, middle);

		return away < 0.1 ? at : lerpVec(at, middle, 0.04 / away);
	});
};

/** The pieces filled, those of one color in one shape. */
const colorsOfCloth = (
	pieces: IPiece[],
	name: string,
	options: TPatternOptions,
	groupId: string,
): TShape[] => {
	const byColor = new Map<string, TVec[][]>();

	for (const piece of pieces) {
		const outline = withinBox(piece.outline, options.box);

		if (outline.length >= 3) {
			addTo(byColor, clothColorOf(piece, options), pulledIn(outline));
		}
	}

	return [...byColor].map(([color, outlines]) =>
		outlinesApart(name, groupId, outlines, options.box, {
			fill: { kind: "solid", color },
			// Over the hair between two pieces, where the cloth under them would show as a line.
			stroke: { enabled: true, paint: { kind: "solid", color }, width: 0.8, join: "miter" },
		}),
	);
};

/** The soft shade along pieces' edges, where one lies over another. */
const seamShades = (
	pieces: IPiece[],
	name: string,
	thread: number,
	{ box, sashiko }: TPatternOptions,
	groupId: string,
): TShape[] => {
	const outlines = pieces
		.map((piece) => withinBox(piece.outline, box))
		.filter((outline) => outline.length >= 3);

	if (outlines.length === 0 || sashiko.relief === 0) {
		return [];
	}

	return [
		{ width: thread * 2.6, strength: 0.12 },
		{ width: thread * 0.7, strength: 0.34 },
	].map(({ width, strength }) =>
		outlinesApart(name, groupId, outlines, box, {
			fill: null,
			stroke: {
				enabled: true,
				paint: {
					kind: "solid",
					color: withAlpha("#000000", strength * (0.35 + sashiko.relief * 0.65)),
				},
				width,
				join: "round",
			},
		}),
	);
};

/** The stripes of those pieces cut from striped cloth, each piece's its own. */
const stripesOf = (
	pieces: IPiece[],
	size: number,
	options: TPatternOptions,
	groupId: string,
): TShape[] =>
	pieces
		.flatMap((piece) => piece.stripes.map((own) => ({ piece, own })))
		.flatMap(({ piece, own: { id, direction, spacing, thickness } }) => {
			const cloth = clothColorOf(piece, options);
			const own = throwOfId(id) * THROWS_APART;
			const throwOf = (what: number) => noiseOf(options.seed, piece.index, own + what, 31);
			const isUpright = direction === "mixed" ? throwOf(1) < 0.7 : direction === "upright";
			const step = size * (0.09 + throwOf(2) * 0.13) * spacing;
			const [low, high] = boxOf(piece.outline);
			const [from, to] = isUpright ? [low[0], high[0]] : [low[1], high[1]];
			const [start, end] = isUpright ? [low[1] - 1, high[1] + 1] : [low[0] - 1, high[0] + 1];
			const sides = sidesOf(piece.outline, () => 0);
			const lines = gatherLines(numberedIds("l"));

			for (let at = from + step / 2; at < to; at += step) {
				const [a, b]: TVec[] = isUpright
					? [
							[at, start],
							[at, end],
						]
					: [
							[start, at],
							[end, at],
						];
				const kept = insideOf(a, b, sides);
				const seen = kept && insideBox(lerpVec(a, b, kept[0]), lerpVec(a, b, kept[1]), options.box);

				if (seen) {
					lines.add(...seen);
				}
			}

			return lines.edges.length === 0
				? []
				: [
						linesShape("Stripes", groupId, lines, options.box, {
							enabled: true,
							paint: { kind: "solid", color: shade(cloth, isDarkCloth(cloth) ? 0.075 : -0.07) },
							// Never so thick that they close up.
							width: step * Math.min((0.18 + throwOf(3) * 0.3) * thickness, 0.85),
							cap: "butt",
						}),
					];
		});

/** The loose threads at mends' raw edges: the cloth's own, run out past it. */
const frayOf = (
	mends: IPiece[],
	size: number,
	options: TPatternOptions,
	groupId: string,
): TShape[] => {
	const { box, seed } = options;
	const pitch = weavePitchOf(size) * 1.1;
	const byColor = new Map<string, ILines>();
	const idOf = numberedIds("f");

	for (const mend of mends.filter((one) => one.frayLength > 0)) {
		const color = clothColorOf(mend, options);
		const lines = byColor.get(color) ?? gatherLines(idOf);
		byColor.set(color, lines);
		const sides = sidesOf(mend.outline, () => 0);
		mend.outline.forEach((from, side) => {
			const to = mend.outline[(side + 1) % mend.outline.length];
			const length = distance(from, to);
			const { inward } = sides[side];
			const along: TVec = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];

			for (let i = 0; i < Math.floor(length / pitch); i++) {
				const throwOf = (what: number) => noiseOf(seed, mend.index * 8 + side, i, 60 + what);
				const at = lerpVec(from, to, ((i + 0.5) * pitch) / length);
				// Most are short, a few long.
				const reach = size * 0.1 * mend.frayLength * (0.25 + throwOf(1) ** 3);
				const lean = (throwOf(2) - 0.5) * reach * 0.7;
				const seen = insideBox(
					[at[0] + inward[0], at[1] + inward[1]],
					[
						at[0] - inward[0] * reach + along[0] * lean,
						at[1] - inward[1] * reach + along[1] * lean,
					],
					box,
				);

				if (seen) {
					lines.add(...seen);
				}
			}
		});
	}

	return [...byColor].map(([color, lines]) =>
		linesShape("Frayed threads", groupId, lines, box, {
			enabled: true,
			paint: { kind: "solid", color: shade(color, isDarkCloth(color) ? 0.12 : -0.04) },
			width: pitch * 0.4,
			cap: "round",
		}),
	);
};

/** The cloth's own threads, across and down, some paler and some deeper, as homespun is. */
const weaveOf = (size: number, options: TPatternOptions, groupId: string): TShape[] => {
	const { box, colors, sashiko, seed } = options;
	const pitch = weavePitchOf(size);
	const isDark = isDarkCloth(colors[0]);
	const looks = [
		{ ink: "#ffffff", alpha: isDark ? 0.1 : 0.4, width: 0.42, upTo: 0.45 },
		{ ink: "#ffffff", alpha: isDark ? 0.07 : 0.3, width: 0.7, upTo: 0.6 },
		{ ink: "#000000", alpha: isDark ? 0.17 : 0.09, width: 0.45, upTo: 1 },
	];

	return [true, false].flatMap((isAcross) => {
		const throwOf = (i: number, what: number) => noiseOf(seed, i, what + (isAcross ? 0 : 2), 53);
		const [low, high] = isAcross ? [box.minY, box.maxY] : [box.minX, box.maxX];
		const byLook = looks.map(() => gatherLines(numberedIds("w")));

		for (let i = 0; i < Math.floor((high - low) / pitch); i++) {
			const at = low + (i + 0.5 + (throwOf(i, 2) - 0.5) * 0.5) * pitch;
			const lines = byLook[looks.findIndex(({ upTo }) => throwOf(i, 1) < upTo)];

			if (isAcross) {
				lines.add([box.minX, at], [box.maxX, at]);
			} else {
				lines.add([at, box.minY], [at, box.maxY]);
			}
		}

		return byLook.flatMap((lines, i) =>
			lines.edges.length === 0
				? []
				: [
						linesShape(isAcross ? "Weft" : "Warp", groupId, lines, box, {
							enabled: true,
							paint: {
								kind: "solid",
								color: withAlpha(looks[i].ink, looks[i].alpha * sashiko.weaveStrength),
							},
							width: pitch * looks[i].width,
							cap: "butt",
						}),
					],
		);
	});
};

/** The cloth worn paler in one place, and left deeper far from it. */
const fadeOf = (box: TBox, { colors, sashiko, seed }: TPatternOptions, groupId: string): TShape => {
	const isDark = isDarkCloth(colors[0]);
	const strong = sashiko.fadeStrength;

	return rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: "Fade",
		groupId,
		fill: {
			kind: "radial",
			stops: [
				{ offset: 0, color: withAlpha("#ffffff", (isDark ? 0.16 : 0.3) * strong) },
				{ offset: 0.5, color: withAlpha("#ffffff", 0) },
				{ offset: 0.5, color: withAlpha("#000000", 0) },
				{ offset: 1, color: withAlpha("#000000", (isDark ? 0.42 : 0.16) * strong) },
			],
			gradientCenter: [0.2 + noiseOf(seed, 1, 1, 9) * 0.6, 0.15 + noiseOf(seed, 1, 2, 9) * 0.5],
			gradientRadius: 0.95,
			span: "shape",
		},
		stroke: NO_STROKE,
	} as Partial<TShape>);
};
