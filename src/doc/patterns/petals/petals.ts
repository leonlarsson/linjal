import { newId } from "#/doc/ids";
import { makeEdge, makeGroup, makePoint, newShape } from "#/doc/makers";
import type { TPaint } from "#/doc/schema/paint";
import type { TShape } from "#/doc/schema/shape";
import { shade } from "#/lib/color";
import { clamp, degToRad, mod, TAU, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { backdropOf, NO_STROKE } from "../shared/outlinesShape";
import type { IPatternMade } from "../shared/patternMade";
import { markColorsOf, rampOf } from "../shared/shares";

import type { TBloom, TPetalStyle } from "./petalsSchema";

/** More petals than this in one picture, and all of them are made larger. */
const MOST_PETALS = 2400;

interface IPetalLook {
	label: string;
	/** How long and how wide a petal is, next to how far petals are apart. */
	long: number;
	wide: number;
	/** How far along it's widest, from 0 at its foot to 1. */
	widest: number;
	/** How round its tip is, and its foot. */
	tip: number;
	foot: number;
	/** How far out of its place it starts, as a share of its length. */
	back: number;
	/** How far petals are apart, next to the setting. */
	apart?: number;
}

export const PETAL_LOOKS: Record<TPetalStyle, IPetalLook> = {
	dahlia: { label: "Dahlia", long: 2.7, wide: 1.6, widest: 0.66, tip: 0.85, foot: 0.4, back: 0.4 },
	lotus: {
		label: "Lotus",
		long: 2.9,
		wide: 2,
		widest: 0.56,
		tip: 0.12,
		foot: 0.8,
		back: 0.42,
		apart: 1.7,
	},
	pinecone: { label: "Pinecone", long: 2, wide: 1.75, widest: 0.6, tip: 0, foot: 0, back: 0.45 },
	sunflower: {
		label: "Sunflower",
		long: 1,
		wide: 0.8,
		widest: 0.5,
		tip: 0.4,
		foot: 0.6,
		back: 0.5,
	},
	quills: { label: "Quills", long: 5.2, wide: 0.62, widest: 0.75, tip: 0.6, foot: 0.2, back: 0.3 },
	beads: { label: "Beads", long: 0.94, wide: 0.94, widest: 0.5, tip: 1, foot: 1, back: 0.5 },
	mosaic: { label: "Mosaic", long: 1.24, wide: 1.02, widest: 0.5, tip: 0, foot: 0, back: 0.5 },
};

/** The rays round a sunflower's seeds. */
const RAYS: IPetalLook = { ...PETAL_LOOKS.lotus, long: 4.6, wide: 1.5, back: 0.3 };

const lookOf = (variant: string) => PETAL_LOOKS[variant as TPetalStyle] ?? PETAL_LOOKS.dahlia;

const smooth = (share: number) => {
	const t = clamp(share, 0, 1);

	return t * t * (3 - 2 * t);
};

/** Out and back again, so colors that come round never jump. */
const thereAndBack = (share: number) => {
	const at = ((share % 2) + 2) % 2;

	return at > 1 ? 2 - at : at;
};

type TPlacedAt = (along: number, aside: number) => TVec;

/** A petal's outline, or one half of it along its crease. */
const outlineOf = (
	at: TPlacedAt,
	{ long, wide, look, isHalf }: { long: number; wide: number; look: IPetalLook; isHalf?: boolean },
) => {
	const { widest, tip, foot } = look;
	const half = wide / 2;
	const middle = widest * long;
	const round = 0.5523;
	type TLocal = [number, number];
	const spots: TLocal[] = [
		[0, 0],
		[middle, half],
		[long, 0],
		[middle, -half],
	];
	const fromFoot: TLocal = [middle * 0.35 * (1 - foot), half * (0.25 + 0.3 * foot)];
	const intoSide: TLocal = [middle * (1 - round * (0.6 + 0.4 * foot)), half];
	const outOfSide: TLocal = [middle + (long - middle) * round * (0.55 + 0.45 * tip), half];
	const intoTip: TLocal = [long - (long - middle) * 0.3 * (1 - tip), half * (0.16 + 0.39 * tip)];
	const isSharp = tip === 0 && foot === 0;
	const mirrored = ([along, aside]: TLocal): TLocal => [along, -aside];
	const straight = ([a, b]: TLocal, [c, d]: TLocal): [TLocal, TLocal] => [
		[a + (c - a) / 3, b + (d - b) / 3],
		[c - (c - a) / 3, d - (d - b) / 3],
	];
	const curves: [number, number, TLocal, TLocal][] = isSharp
		? [
				[0, 1, ...straight(spots[0], spots[1])],
				[1, 2, ...straight(spots[1], spots[2])],
				[2, 3, ...straight(spots[2], spots[3])],
				[3, 0, ...straight(spots[3], spots[0])],
			]
		: [
				[0, 1, fromFoot, intoSide],
				[1, 2, outOfSide, intoTip],
				[2, 3, mirrored(intoTip), mirrored(outOfSide)],
				[3, 0, mirrored(intoSide), mirrored(fromFoot)],
			];
	const drawn = isHalf ? curves.slice(0, 2) : curves;
	const points = (isHalf ? spots.slice(0, 3) : spots).map((spot) => makePoint(at(...spot)));
	const all: typeof curves = isHalf ? [...drawn, [2, 0, ...straight(spots[2], spots[0])]] : drawn;

	return {
		points,
		edges: all.map(([from, to, out, into]) => {
			const [start, end, a, b] = [at(...spots[from]), at(...spots[to]), at(...out), at(...into)];

			return makeEdge(
				points[from].id,
				points[to].id,
				[a[0] - start[0], a[1] - start[1]],
				[b[0] - end[0], b[1] - end[1]],
			);
		}),
	};
};

interface IPetal {
	middle: TVec;
	/** How far it is from its bloom's middle, which way, and how far petals are apart there. */
	far: number;
	way: number;
	apart: number;
	color: string;
	scale: number;
	look: IPetalLook;
}

/** Each petal of a bloom, the outermost first, since the inner ones lie over them. */
const petalsOf = (options: TPattern, bloom: TBloom, sizeScale: number): IPetal[] => {
	const { box, colors, petals, variant, flowShift } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const shorter = Math.min(width, height);
	const middle: TVec = [box.minX + bloom.x * width, box.minY + bloom.y * height];
	const reach = (bloom.size * shorter) / 2;
	const look = lookOf(variant);
	const size = options.size * sizeScale * (look.apart ?? 1);
	const corner = Math.max(
		...[box.minX, box.maxX].flatMap((x) =>
			[box.minY, box.maxY].map((y) => Math.hypot(x - middle[0], y - middle[1])),
		),
	);
	const isWhole = reach >= corner;
	const power = 0.5 + petals.growth * 0.9;
	const known = Math.min(reach, shorter / 2);
	const many = TAU * power * (known / size) ** 2;
	const spread = known / many ** power;
	const farthest = Math.min(reach, corner + size * 6);
	const last = (farthest / spread) ** (1 / power);
	const turned = degToRad(petals.turnBetween);
	// A loop moves every petal on by as many places as there are arms, and turns it back by the rest.
	const moved = flowShift * petals.armCount;
	const rest = petals.armCount * turned;
	const spin = flowShift * (rest - Math.round(rest / TAU) * TAU);
	const inks = markColorsOf(colors);
	const seeds = variant === "sunflower" ? Math.min(reach, shorter) * 0.62 : 0;
	const colorReach = Math.min(farthest, corner);
	const found: IPetal[] = [];

	for (let index = Math.floor(last - moved); index + moved > 0.2; index--) {
		const place = index + moved;
		const far = spread * place ** power;
		const way = mod(index * turned + spin + degToRad(options.seed * 47), TAU);
		const apart = far * Math.sqrt((TAU * power) / place);
		const share = far / colorReach;
		const isRay = seeds > 0 && far > seeds;
		const own = isRay ? RAYS : look;
		const long = own.long * apart * petals.length * 1.2;

		if (share < petals.openMiddle || far > farthest) {
			continue;
		}

		const x = middle[0] + Math.cos(way) * far;
		const y = middle[1] + Math.sin(way) * far;

		if (x < box.minX - long || x > box.maxX + long || y < box.minY - long || y > box.maxY + long) {
			continue;
		}

		const arm = ((index % petals.armCount) + petals.armCount) % petals.armCount;
		const along =
			petals.colorsBy === "spirals"
				? (arm / petals.armCount) * 2 * petals.colorRounds
				: petals.colorsBy === "around"
					? ((way / TAU) % 1) * 2 * Math.max(Math.round(petals.colorRounds), 1)
					: share * petals.colorRounds;
		const closed = 1 - petals.bud * 0.75 * (1 - smooth(far / (known * 0.55)));
		const born = smooth(place / 3);
		const edge = isWhole ? 1 : 0.35 + 0.65 * smooth((farthest - far) / (apart * 0.9));
		const tide = 1 + petals.tide * 0.6 * Math.sin(share * petals.tideCount * TAU);

		found.push({
			middle: [x, y],
			far,
			way,
			apart,
			color: rampOf(inks, thereAndBack(along + bloom.colorShift)),
			scale: closed * born * edge * tide,
			look: own,
		});
	}

	return found;
};

/** The least far apart petals can be, for there to be no more of them than can be drawn. */
export const finestPetals = ({ box, petals: { blooms } }: Pick<TPattern, "box" | "petals">) => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const covered = blooms.reduce(
		(sum, { size }) =>
			sum + Math.min((TAU / 8) * (size * Math.min(width, height)) ** 2, width * height * 1.3),
		0,
	);

	return Math.sqrt(covered / MOST_PETALS);
};

/** Petals round a middle, each turned as far from the one before: a flower head, close up. */
export const petals = (options: TPattern): IPatternMade => {
	const { petals: own } = options;
	const group = makeGroup("Petals", { pattern: options });
	// The outer petals reach past the picture, so they lie in a group its box cuts off.
	const inside = makeGroup("Inside petals", { parentId: group.id, isClipped: true });
	const blank = newShape({ name: "Petal", groupId: inside.id, stroke: NO_STROKE } as never);
	const shapes: TShape[] = [
		backdropOf(options, group.id),
		{ ...backdropOf(options, inside.id), name: "Mask" },
	];
	const sizeScale = Math.max(finestPetals(options) / options.size, 1);
	const lit = degToRad(own.lightAngle);

	for (const bloom of own.blooms) {
		for (const petal of petalsOf(options, bloom, sizeScale)) {
			const { middle, way, apart, look, scale } = petal;
			const long = look.long * apart * own.length * scale;
			const wide = look.wide * apart * own.width * (0.45 + 0.55 * scale);
			const [cos, sin] = [Math.cos(way), Math.sin(way)];
			const at: TPlacedAt = (along, aside) => {
				const out = along - look.back * long;
				const off = aside + own.curl * 0.8 * ((along * along) / long);

				return [middle[0] + cos * out - sin * off, middle[1] + sin * out + cos * off];
			};
			const paintOf = (side: number): TPaint => {
				const facing = Math.cos(way + side * 0.9 - lit) * own.light * 0.17;
				const base = shade(petal.color, facing - (side > 0 ? own.crease * 0.16 : 0));

				return {
					kind: "linear",
					stops: [
						{ offset: 0, color: shade(base, -0.42 * own.depth) },
						{ offset: 0.55, color: shade(base, -0.1 * own.depth) },
						{ offset: 1, color: shade(base, 0.09 * own.depth) },
					],
					gradientAngle: (way * 180) / Math.PI,
					span: "surface",
				};
			};

			shapes.push({
				...blank,
				id: newId(),
				...outlineOf(at, { long, wide, look }),
				fill: paintOf(own.crease > 0 ? -1 : 0),
			});

			if (own.crease > 0) {
				shapes.push({
					...blank,
					id: newId(),
					name: "Crease",
					...outlineOf(at, { long, wide, look, isHalf: true }),
					fill: paintOf(1),
				});
			}
		}
	}

	return { shapes, groups: [group, inside] };
};
