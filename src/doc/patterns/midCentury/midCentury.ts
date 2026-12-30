import { flattenCurve, type TCurve } from "#/doc/geometry/bezier";
import { makeGroup, newShapeOf } from "#/doc/makers";
import { addTo } from "#/lib/maps";
import { hashToUnit, TAU, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { cornersOf, middleOf, turnedAbout } from "../shared/outlines";
import { NO_STROKE } from "../shared/outlinesShape";
import type { IPatternMade } from "../shared/patternMade";

import { cutCells, movedCurve } from "./cutCells";
import { insideTest } from "./insideTest";
import { blended, dealtColors } from "./midCenturyColors";
import { cutsIn, piecesIn } from "./midCenturyLayout";
import type { TMidCenturyPiece, TPieceShape } from "./midCenturySchema";
import { curvesOf, outlineOf } from "./pieceOutlines";

/** How far a piece floats at full drift, in the picture's shorter side, and sways, in degrees. */
const FLOATS = 0.07;
const SWAYS = 9;

/** What sways less than the rest: a long one's ends would fly about, and an arch stands. */
const SWAY_SHARES: Partial<Record<TPieceShape, number>> = { ribbon: 0.2, hill: 0.2, arch: 0.3 };

/** The most bands drawn in all of a picture. */
const MOST_BANDS = 90;

/** How many bands of another shape one of a ribbon takes as long to draw as. */
const RIBBON_COST = 3;

/** How many places along each side are looked at for the parts lines make of a picture. */
const STEPS = 48;

/** From one place to another and back over a loop, starting where it is. */
const roundTrip = (flow: number, start: number) =>
	Math.sin((flow + start) * TAU) - Math.sin(start * TAU);

const degrees = (turn: number) => (turn * Math.PI) / 180;

/**
 * To the nearest of steps far too fine to see, so where things cross never hangs on a last digit.
 * Steps of a power of two, since what's set in thousandths would lie halfway between decimal ones.
 */
const settled = (place: TVec): TVec => [
	Math.round(place[0] * 1024) / 1024,
	Math.round(place[1] * 1024) / 1024,
];

export const isMixing = (
	{ id, crossing }: Pick<TMidCenturyPiece, "id" | "crossing">,
	mixShare: number,
	seed: number,
) =>
	crossing === "auto"
		? mixShare > 0 && hashToUnit(`${seed} ${id} mixes`) <= mixShare
		: crossing === "mixes";

/** How many bands each piece has, no more of them in all than can be drawn. */
export const bandCountsOf = (
	pieces: Pick<TMidCenturyPiece, "bandCount" | "shape">[],
	common: number,
) => {
	const costOf = ({ shape }: Pick<TMidCenturyPiece, "shape">) =>
		shape === "ribbon" ? RIBBON_COST : 1;
	let left = MOST_BANDS - pieces.reduce((sum, piece) => sum + costOf(piece), 0);

	return pieces.map((piece) => {
		const wanted = (common || piece.bandCount || 1) - 1;
		const more = Math.min(wanted, Math.max(Math.floor(left / costOf(piece)), 0));
		left -= more * costOf(piece);

		return 1 + more;
	});
};

/** Moves places by the picture's own warps: a ripple through all of it, and a swirl round its middle. */
const warpOf = ({ box, midCentury: { ripple, rippleCount, swirl } }: TPattern) => {
	const middle = middleOf(box);
	const [wide, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const shorter = Math.min(wide, tall);
	const reach = Math.sqrt(wide * wide + tall * tall) / 2;
	const waves = (TAU * rippleCount) / (shorter * 1.6);
	const deep = (ripple * 0.42) / waves;

	return (place: TVec): TVec => {
		const [x, y] = place;
		const rippled: TVec =
			ripple === 0
				? place
				: [
						x + deep * Math.sin((y - middle[1]) * waves),
						y + deep * Math.sin((x - middle[0]) * waves),
					];

		if (swirl === 0) {
			return rippled;
		}

		const [dx, dy] = [rippled[0] - middle[0], rippled[1] - middle[1]];
		const near = Math.max(1 - Math.sqrt(dx * dx + dy * dy) / reach, 0);

		return turnedAbout(rippled, middle, degrees(swirl) * near * near);
	};
};

/** Which way a line turned so far runs, upright at 0. */
const wayOf = (turn: number): TVec => {
	const [x, y] = settled([-Math.sin(turn) * 2 ** 20, Math.cos(turn) * 2 ** 20]);

	return [x / 2 ** 20, y / 2 ** 20];
};

/** The lines that cut the picture, each with what's past it. */
interface ILine {
	/** A place on it, and which way it runs. */
	on: TVec;
	along: TVec;
	/** How far what's past it has slid. */
	slide: number;
}

const isPast = ({ on, along }: Pick<ILine, "on" | "along">, [x, y]: TVec) =>
	(x - on[0]) * -along[1] + (y - on[1]) * along[0] < 0;

const linesOf = (options: TPattern): ILine[] => {
	const { box, midCentury, angle } = options;
	const middle = middleOf(box);
	const [wide, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const shorter = Math.min(wide, tall);
	const cuts = cutsIn(options).map(({ x, y, turn, slide }): ILine => {
		const way = degrees(turn + angle);

		return {
			on: turnedAbout([box.minX + x * wide, box.minY + y * tall], middle, degrees(angle)),
			along: wayOf(way),
			slide: slide * shorter,
		};
	});
	const { stripCount, stripSlide, stripAngle } = midCentury;

	if (stripSlide === 0) {
		return cuts;
	}

	const way = degrees(stripAngle);
	const along = wayOf(way);
	const across = Math.abs(along[1]) * wide + Math.abs(along[0]) * tall;

	return [
		...cuts,
		...Array.from({ length: stripCount - 1 }, (_, i): ILine => {
			const off = ((i + 1) / stripCount - 0.5) * across;

			return {
				on: [middle[0] + along[1] * off, middle[1] - along[0] * off],
				along,
				slide: stripSlide * shorter * 0.5 * (i % 2 === 0 ? 1 : -1),
			};
		}),
	];
};

/** How many times it's cut anew when some of it is lost, and how far shapes are nudged each time. */
const TRIES = 6;
const MANY_EDGES = 1200;
const NUDGE = 0.0004;

const cutPicture = (options: TPattern, attempt: number) => {
	const { box, colors, seed, angle, flowShift: flow } = options;
	const own = options.midCentury;
	const middle = middleOf(box);
	const [wide, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const shorter = Math.min(wide, tall);
	const diagonal = Math.sqrt(wide * wide + tall * tall);
	const pieces = piecesIn(options);
	const cuts = cutsIn(options);
	const counts = bandCountsOf(pieces, own.bandCount);
	const shares = cuts.map(
		({ x, y, turn }): Pick<ILine, "on" | "along"> => ({
			on: [x * wide, y * tall],
			along: wayOf(degrees(turn)),
		}),
	);
	/** Which ground each piece's middle is on, before anything moves. */
	const groundOf = pieces.map(
		({ x, y }) => shares.map((line) => isPast(line, [x * wide, y * tall])).lastIndexOf(true) + 1,
	);
	const dealt = dealtColors({ pieces, bandCounts: counts, cuts, groundOf, seed }, colors.length);
	const warped = warpOf(options);
	const isBent = own.ripple !== 0 || own.swirl !== 0;
	const lines = linesOf(options);
	const mixes = pieces.map((piece) => isMixing(piece, own.mixShare, seed));

	/** Each piece's bands as closed curves, the outermost first. */
	const outlines = pieces.map((piece, i) => {
		const thrown = (what: string) => hashToUnit(`${seed} ${piece.id} ${what}`);
		const start = thrown("start");
		const size = piece.size * own.scale * shorter;
		const isWave = piece.shape === "ribbon";
		// An arch grows from its foot, so it never leaves the ground.
		const stands = piece.shape === "arch" ? (piece.size * shorter - size) / 2 : 0;
		// Those that reach across the picture travel; the others float and sway where they are.
		const travels = isWave ? flow * (thrown("way") < 0.5 ? -1 : 1) : 0;
		const float: TVec = [
			own.drift * FLOATS * shorter * roundTrip(flow, start) * (isWave ? 0 : 1),
			own.drift * FLOATS * shorter * roundTrip(flow, thrown("rise")) * (isWave ? 0.3 : 0.7),
		];
		const nudged = (way: string) =>
			attempt * NUDGE * shorter * (hashToUnit(`${piece.id} ${attempt} ${way}`) - 0.5);
		const at = turnedAbout(
			[
				middle[0] + (piece.x - 0.5) * own.spread * wide,
				middle[1] + (piece.y - 0.5) * own.spread * tall,
			],
			middle,
			degrees(angle),
		);
		const nudges = [nudged("across"), nudged("down")];
		const swayed = own.sway * SWAYS * roundTrip(flow, thrown("sway"));
		const turn = piece.turn + angle + swayed * (SWAY_SHARES[piece.shape] ?? 1);
		const rolls = [thrown("first"), thrown("second"), thrown("third")];
		const count = counts[i];
		const uneven = own.wobble * 0.035 * Math.min(size, shorter);
		const wobbled = ([x, y]: TVec): TVec => {
			if (uneven === 0) {
				return [x, y];
			}

			const by = TAU / Math.max(Math.min(size, shorter) * 0.62, 1);

			return [
				x +
					uneven * Math.sin(y * by * 1.13 + rolls[0] * TAU) +
					uneven * 0.5 * Math.sin(x * by * 2.1),
				y + uneven * Math.sin(x * by + rolls[1] * TAU) + uneven * 0.5 * Math.sin(y * by * 1.9),
			];
		};

		return Array.from({ length: count }, (_, band) => {
			const share = count === 1 ? 1 : 1 - ((1 - own.heart) * band) / (count - 1);
			const leant = own.lean * (1 - share) * size * 0.5;
			const lean: TVec = [leant * Math.cos(rolls[2] * TAU), leant * Math.sin(rolls[2] * TAU)];
			const turned = degrees(turn + own.bandTurn * band);
			const outline = outlineOf({ piece, size, share, rolls, phase: travels, diagonal });

			const curves = curvesOf(
				outline,
				(place) => {
					const [x, up] = wobbled(place);
					const y = up + stands;
					const [cos, sin] = [Math.cos(turned), Math.sin(turned)];

					return warped([
						at[0] + nudges[0] + float[0] + lean[0] + x * cos - y * sin,
						at[1] + nudges[1] + float[1] + lean[1] + x * sin + y * cos,
					]);
				},
				isBent || uneven > 0,
			);

			return curves.map((curve) => curve.map(settled) as TCurve);
		});
	});
	const areas = outlines.map((bands) =>
		bands.map((curves) => insideTest(curves.flatMap((curve) => flattenCurve(curve).slice(0, -1)))),
	);

	/** Which cuts a place is past, and how far what's there has slid. */
	const partAt = (place: TVec) => {
		const past = lines.map((line) => isPast(line, place));
		const slid: TVec = [0, 0];
		lines.forEach(({ along, slide }, i) => {
			if (past[i]) {
				slid[0] += along[0] * slide;
				slid[1] += along[1] * slide;
			}
		});

		return { past, slid };
	};

	// Areas are told apart by color alone, so no line is left between two of one color.
	const numbers = new Map<string, number>();
	const paints: string[] = [];
	const paintedAs = (name: number | string, color: string) => {
		const known = numbers.get(`${name}`);

		if (known !== undefined) {
			return known;
		}

		numbers.set(`${name}`, paints.length);
		paints.push(color);

		return paints.length - 1;
	};
	/** The two frontmost bands at a place, by their piece and which of its bands. */
	const layersAt = (at: TVec, part: number) => {
		const layers: [number, number][] = [];

		for (let i = pieces.length - 1; i >= 0 && layers.length < 2; i--) {
			const { partNumber } = pieces[i];

			if (cuts.length > 0 && partNumber > 0 && partNumber - 1 !== part) {
				continue;
			}

			let band = -1;

			while (band + 1 < counts[i] && areas[i][band + 1](at)) {
				band++;
			}

			if (band >= 0) {
				layers.push([i, band]);
			}
		}

		return layers;
	};
	const cellAt = (place: TVec) => {
		const [x, y] = place;

		if (x < box.minX || x > box.maxX || y < box.minY || y > box.maxY) {
			return -1;
		}

		const { past, slid } = partAt(place);
		const pastCuts = past.slice(0, cuts.length);
		const swap = own.swapsColors ? pastCuts.filter(Boolean).length : 0;
		const swapped = (number: number) => (number + swap) % colors.length;
		const painted = (number: number) => paintedAs(number, colors[number]);
		// Past several cuts, the last one's color is what's seen.
		const part = pastCuts.lastIndexOf(true) + 1;
		const ground = own.swapsColors ? swapped(0) : dealt.grounds[part];
		/** Over its own color a piece takes another, so it's never lost. */
		const colorOver = ([i, band]: [number, number], behind: number) => {
			const color = swapped(dealt.bands[i][band]);

			return band === 0 && color === behind ? dealt.instead(color) : color;
		};
		const [front, behind] = layersAt([x - slid[0], y - slid[1]], part);

		if (!front) {
			return painted(ground);
		}

		const under = behind ? colorOver(behind, ground) : ground;

		// Only a piece's innermost band lets another be seen.
		if (!behind || !mixes[front[0]] || front[1] < counts[front[0]] - 1) {
			return painted(colorOver(front, under));
		}

		const over = colorOver(front, ground);

		return own.crossings === "blend"
			? paintedAs(`${over} on ${under}`, blended(colors[over], colors[under]))
			: painted(dealt.crossing(front, behind, over, under));
	};

	// The parts the lines make of the picture, each with how far it has slid.
	const parts = new Map<string, ReturnType<typeof partAt>>();
	const steps = lines.length > 0 ? STEPS : 1;

	for (let i = 0; i < steps; i++) {
		for (let j = 0; j < steps; j++) {
			const part = partAt([
				box.minX + ((i + 0.5) / steps) * wide,
				box.minY + ((j + 0.5) / steps) * tall,
			]);
			parts.set(part.past.join(), part);
		}
	}

	/** Whether a curve could show in a part: it can't when it's all on the wrong side of a line. */
	const reaches = (curve: TCurve, past: boolean[]) =>
		lines.every((line, i) => curve.some((place) => isPast(line, place) === past[i]));
	const all = outlines.flat(2);
	const corners = cornersOf(box);
	const bySlide = new Map<string, ReturnType<typeof partAt>[]>();

	for (const part of parts.values()) {
		addTo(bySlide, part.slid.map((one) => one.toFixed(3)).join(" "), part);
	}

	const slidCurves = [...bySlide.values()].flatMap((alike) =>
		all.flatMap((curve) => {
			const moved = movedCurve(curve, settled(alike[0].slid));

			return alike.some(({ past }) => reaches(moved, past)) ? [moved] : [];
		}),
	);
	const straight = (from: TVec, to: TVec): TCurve => {
		const [start, end] = [settled(from), settled(to)];

		return [start, start, end, end];
	};
	const curves = [
		...corners.map((corner, i) => straight(corner, corners[(i + 1) % 4])),
		...lines.map(({ on, along }) =>
			straight(
				[on[0] - along[0] * diagonal * 2, on[1] - along[1] * diagonal * 2],
				[on[0] + along[0] * diagonal * 2, on[1] + along[1] * diagonal * 2],
			),
		),
		...slidCurves,
	].filter(
		(curve) =>
			curve.some(([x]) => x >= box.minX) &&
			curve.some(([x]) => x <= box.maxX) &&
			curve.some(([, y]) => y >= box.minY) &&
			curve.some(([, y]) => y <= box.maxY),
	);
	const cut = cutCells(curves, cellAt, shorter * 1e-4, `${seed.toString(36)}_`);

	return { ...cut, paints, isWhole: Math.abs(1 - cut.covered / (wide * tall)) < 2e-4 };
};

/**
 * One shape for all of it: its areas are cut out of each other, so none lies under another.
 * Where two outlines graze each other an area can get lost.
 * A nudge too small to see then parts them, and it's cut again.
 */
export const midCentury = (options: TPattern): IPatternMade => {
	let picture = cutPicture(options, 0);
	const tries = picture.edges.length > MANY_EDGES ? 2 : TRIES;

	for (let attempt = 1; attempt < tries && !picture.isWhole; attempt++) {
		const next = cutPicture(options, attempt);

		if (next.isWhole || next.covered > picture.covered) {
			picture = next;
		}
	}

	const { points, edges, cells, paints } = picture;
	const group = makeGroup("Mid-century");
	const shape = newShapeOf({
		name: "Mid-century",
		groupId: group.id,
		points,
		edges,
		origin: middleOf(options.box),
		fill: { kind: "solid", color: options.colors[0] },
		stroke: NO_STROKE,
	} as Parameters<typeof newShapeOf>[0]);

	for (const { key, cell } of cells) {
		if (cell >= 0) {
			shape.surfaces[key] = { kind: "solid", color: paints[cell] };
		}
	}

	return { shapes: [shape], groups: [group] };
};
