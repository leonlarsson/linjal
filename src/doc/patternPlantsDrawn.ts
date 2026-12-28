import { clamp, lerp, type TVec } from "#/lib/math";

import { drawFlower } from "./patternFlowers";
import {
	type ILeafCut,
	type IRib,
	leafDrawn,
	lineBetween,
	lineThrough,
	roundLoop,
	tendrilSpots,
	wedge,
} from "./patternLeaves";
import type { ILoop } from "./patternOpArtFigures";
import {
	BODY,
	type IDrawing,
	INSIDE,
	type ISeat,
	LINES,
	OVER,
	TOP,
	UNDER,
} from "./patternPlantInks";
import type { IBerriesGrown, ILeafGrown, ITendrilGrown, TGrown } from "./patternPlants";
import { upTo } from "./patternPlantsMoved";

/**
 * How Botanical draws each thing that grew: a sure silhouette first, then a little inside it (the
 * half in shade, a rib and veins, an edge folded over). Flowers are in `patternFlowers.ts`.
 */

const cutOf = (leaf: ILeafGrown["leaf"]): ILeafCut => ({
	form: leaf.form,
	half: leaf.width / 2,
	belly: leaf.belly,
	tip: leaf.tip,
	parts: leaf.partCount,
	depth: leaf.cutDepth,
	sharpness: leaf.sharpness,
	teeth: leaf.teeth,
});

/** How wide a leaf's rib is where it starts, as a share of its length. */
const RIB = 0.03;
/**
 * How much of a leaf's width its rim takes at most, on either side: it's drawn over the leaf's own
 * edge, and would leave nothing of the leaflets of a small one.
 */
const MOST_RIM = 0.25;
/** How wide a leaf is, or one of the leaflets it's made of. */
const narrowestOf = ({ form, width, partCount, cutDepth }: ILeafGrown["leaf"], length: number) =>
	form === "frond" ? ((length * 0.7) / partCount) * lerp(0.92, 0.5, cutDepth) : length * width;
/** How much wider its stalk is where it leaves the stem. */
const STALK_FOOT = 1.5;

const drawLeaf = (drawing: IDrawing, thing: ILeafGrown, { at, turn, grew, way }: ISeat) => {
	const { options, inks, put, body, stalk, fine, rim, roomIn } = drawing;
	const { botanical: own } = options;
	const { leaf, throws, stem, length } = thing;
	const long = roomIn(length);
	const heading = thing.heading + turn;
	const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
	const rib: IRib = {
		base: [at[0] + cos * thing.stalk, at[1] + sin * thing.stalk],
		heading,
		bend: thing.bend,
		length,
	};
	const isLine = own.drawing === "line";
	const color = inks.of(leaf.colorNumber);
	const veins = Math.round(lerp(0, 8, own.detail) * clamp(long / 100, 0, 1.3));
	const drawn = leafDrawn(rib, cutOf(leaf), {
		turn: (throws[3] - 0.5) * 1.5,
		// The light comes from above, so the half further down is in shade: down as it grew, or a leaf
		// that the breeze swings past upright would change sides in the middle of its swing.
		shadeSide: Math.cos(grew + thing.bend / 2) >= 0 ? 1 : -1,
		fold: thing.lie === "folded" && long > 34 ? 0.45 + throws[5] * 0.4 : 0,
		isEdgeOn: thing.lie === "edge",
		veins: own.detail === 0 ? -1 : long < 40 ? 0 : veins,
		roomIn,
		ribWidth: Math.max(length * RIB, 1),
	});
	const isShaded = own.drawing === "shaded";
	const line = isLine ? color : inks.line(color);
	const back = leaf.backColorNumber ? inks.of(leaf.backColorNumber) : inks.back(color);
	const isTurned = drawn.near.length > 0;
	const ownRim = Math.min(rim, narrowestOf(leaf, length) * MOST_RIM);
	body(BODY, { color: isTurned && isShaded ? back : color, rim: ownRim }, drawn.bodies);

	if (isShaded && !isTurned) {
		const shade = leaf.shadeColorNumber ? inks.of(leaf.shadeColorNumber) : inks.shade(color);
		put(INSIDE, { color: shade }, drawn.halves);
	}

	if (isTurned) {
		(isLine ? body : put)(INSIDE, { color }, drawn.near);
	}

	put(LINES, { color: line, lineWidth: fine }, drawn.veins);
	// A frond hangs on its rib, so that one is as its stem is.
	const isHung = leaf.form === "frond" && !isLine;
	put(LINES, { color: isHung ? color : line }, drawn.ribs);

	if (drawn.folds.length > 0) {
		(isLine ? body : put)(OVER, { color: back }, drawn.folds);
	}

	// Its stalk grows out of the stem a little before it, and goes on over the leaf's rim to its rib.
	const green = inks.of(stem.species.stemColorNumber);
	// Never thicker than its stem is there.
	const share = thing.spot / (stem.spots.length - 1);
	const thin = Math.min(length * RIB * 1.1, stem.width * lerp(1, stem.taper, share) * 0.62);
	const far = thing.stalk;

	if (far > 0) {
		const behind = Math.min(far * 0.8, length * 0.1);
		const foot: TVec = [at[0] - Math.cos(way) * behind, at[1] - Math.sin(way) * behind];
		const out = (behind + far) * 0.5;
		stalk({ color: green, lineWidth: thin * STALK_FOOT, taper: 1 / STALK_FOOT }, [
			{
				start: foot,
				pieces: [
					{
						to: rib.base,
						handles: [
							[Math.cos(way) * out, Math.sin(way) * out],
							[-cos * far * 0.45, -sin * far * 0.45],
						],
					},
				],
			},
		]);
	}

	const over = Math.max(rim * 2, thin);
	put(TOP, { color: green }, [
		wedge(
			{
				base: [rib.base[0] - cos * over, rib.base[1] - sin * over],
				...{ heading, bend: 0, length: over + length * 0.07 },
			},
			0,
			1,
			thin * 1.5,
		),
	]);
};

const drawBerries = (drawing: IDrawing, thing: IBerriesGrown, { at, turn }: ISeat) => {
	const { options, inks, put, body, fine, rim, roomIn } = drawing;
	const { berries, stem, throws, radius } = thing;
	const color = inks.of(berries.colorNumber);
	const green = inks.of(stem.species.stemColorNumber);
	const count = berries.berryCount;
	const heading = thing.heading + turn;
	// As large as leaves each clear of the next, laid as they are.
	const room = 0.83 / Math.sqrt(count);
	const each = radius * (count === 1 ? 0.5 : room / (1 + room));
	const places = Array.from({ length: count }, (_, i): TVec => {
		if (count === 1) {
			return at;
		}

		// Round one another as seeds in a head are, so none lies on the next.
		const far = (radius - each) * Math.sqrt((i + 0.5) / count);
		const way = heading + i * 2.39996 + throws[0] * 3;

		return [at[0] + Math.cos(way) * far, at[1] + Math.sin(way) * far];
	});
	const back = (far: number): TVec => [
		at[0] - Math.cos(heading) * radius * far,
		at[1] - Math.sin(heading) * radius * far,
	];
	// Their stalks part from the stem one by one, each in a bow of its own.
	put(
		UNDER,
		{ color: green, lineWidth: Math.max(fine, radius * 0.06) },
		places.map((place) => lineBetween(back(1.15), back(0.25), place)),
	);
	const isLine = options.botanical.drawing === "line";
	const r = each * 0.9;
	const wayOf = ([x, y]: TVec) =>
		count === 1 ? heading : Math.atan2(y - back(0.6)[1], x - back(0.6)[0]);
	const drops = (half: number, long: number): ILoop[] =>
		places.flatMap((place) => {
			const way = wayOf(place);
			const base: TVec = [place[0] - Math.cos(way) * r, place[1] - Math.sin(way) * r];

			return leafDrawn(
				{ base, heading: way, bend: 0, length: r * long },
				{ form: "blade", half, belly: 0.44, tip: 0.3, parts: 0, depth: 0, sharpness: 0, teeth: 0 },
				{ turn: 0, shadeSide: 1, fold: 0, veins: -1, ribWidth: 0, roomIn },
			).bodies;
		});
	const loops =
		berries.form === "bud" ? drops(0.3, 2.3) : places.map((place) => roundLoop(place, r));
	body(BODY, { color, rim: rim * 0.6 }, loops);

	if (berries.form === "seed") {
		// A seed head wears a flat crown.
		const crowns = places.map((place): ILoop => {
			const way = wayOf(place);
			const on: TVec = [place[0] + Math.cos(way) * r, place[1] + Math.sin(way) * r];

			return roundLoop(on, r * 0.72, 0.36, way);
		});
		body(OVER, { color: inks.back(color), rim: Math.max(rim * 0.4, 0.6) }, crowns);
	} else if (!isLine && berries.form === "berry") {
		put(
			INSIDE,
			{ color: inks.back(color) },
			(roomIn(each) > 4 ? places : []).map(([x, y]) =>
				roundLoop([x - each * 0.3, y - each * 0.32], each * 0.2),
			),
		);
	}
};

const drawTendril = ({ inks, put }: IDrawing, thing: ITendrilGrown, { at, turn, grown }: ISeat) => {
	const { tendrils, side, stem, radius, throws } = thing;
	const color = inks.of(tendrils.colorNumber || stem.species.stemColorNumber);
	const lines = tendrilSpots(at, thing.heading + turn, side, radius, tendrils.turns, throws);
	const shown = grown > 0.02 ? lines.map((spots) => lineThrough(upTo(spots, grown))) : [];
	put(BODY, { color, lineWidth: radius * 0.075, taper: 0.4 }, shown);
};

export const drawThing = (drawing: IDrawing, thing: TGrown, seat: ISeat) => {
	switch (thing.kind) {
		case "leaf":
			drawLeaf(drawing, thing, seat);
			break;
		case "flower":
			drawFlower(drawing, thing, seat);
			break;
		case "berries":
			drawBerries(drawing, thing, seat);
			break;
		default:
			drawTendril(drawing, thing, seat);
	}
};
