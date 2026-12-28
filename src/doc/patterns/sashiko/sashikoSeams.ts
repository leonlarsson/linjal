import { distance, lerpVec, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { cutBy } from "../shared/outlines";
import { throwOfId } from "../shared/shares";

import { type ISide, insideOf, middleOfOutline, noiseOf, sidesOf } from "./clothOutlines";
import { type IPiece, type ISeam, THROWS_APART } from "./clothPieces";
import { type ISewing, type IWork, MOST_EDGE_STITCHES, mark, threadFor } from "./sashikoSewing";

/** Whether a line lies along the picture's own edge, `by` in from it. */
const isAlongEdge = (from: TVec, to: TVec, box: TPattern["box"], by: number) => {
	const isOn = (axis: 0 | 1, edge: number) =>
		Math.abs(from[axis] - edge) < 0.01 && Math.abs(to[axis] - edge) < 0.01;

	return (
		isOn(0, box.minX + by) ||
		isOn(0, box.maxX - by) ||
		isOn(1, box.minY + by) ||
		isOn(1, box.maxY - by)
	);
};

export const isOpen = (from: TVec, to: TVec, box: TPattern["box"]) => isAlongEdge(from, to, box, 0);

type THem = TPattern["sashiko"]["hems"][number];

type TSeam = TPattern["sashiko"]["seams"][number];

const hemRowsOf = (
	{ rowCount, inset, spacing }: THem,
	{ size, stitch, wide }: ISewing,
): { rows: number[]; inside: number } => {
	const step = stitch * 0.6 + wide * 1.4;
	const rows = Array.from(
		{ length: rowCount },
		(_, row) => (row * spacing + 0.8) * step + inset * size,
	);
	const inside = ((rows.length - 1) * spacing + 1 + 0.35) * step + inset * size;

	return { rows, inside: rows.length > 0 ? inside : 0 };
};

export const insideHems = ({ sashiko }: TPattern, sewing: ISewing) =>
	Math.max(0, ...sashiko.hems.map((hem) => hemRowsOf(hem, sewing).inside));

interface IEdgeLine {
	from: TVec;
	to: TVec;
	style: TSeam["style"];
	own: Pick<THem | TSeam, "stitchScale" | "threadOffset">;
	which: number;
}

/** How far on the lines are numbered of each hem or seam after the first, by its id. */
const LINES_APART = THROWS_APART * 10;

const ringOf = (corners: TVec[]) =>
	corners.map((from, i): [TVec, TVec] => [from, corners[(i + 1) % corners.length]]);

/** The lines `by` in from a piece's edges, or as far in as the hems where that's the picture's own. */
const linesInside = (piece: IPiece, by: number, { options, sewing }: IWork) => {
	const { box } = options;
	const { outline, isMend } = piece;
	const hem = insideHems(options, sewing);
	const inset = ringOf(outline).reduce((left, [from, to]) => {
		const isAtEdge = !isMend && isOpen(from, to, box);

		if (isAtEdge && hem === 0) {
			return left;
		}

		const [{ on, inward }] = sidesOf([from, to, middleOfOutline(outline)], () => 0);
		const room = isAtEdge ? hem : by;

		return cutBy(
			left,
			[on[0] + inward[0] * room, on[1] + inward[1] * room],
			[-inward[0], -inward[1]],
		);
	}, outline);

	return ringOf(inset).filter(([from, to]) => isMend || !isAlongEdge(from, to, box, hem));
};

const besideSeam = ({ size, stitch, thread }: ISewing, inset = 0) =>
	stitch * 0.42 + thread * 0.5 + inset * size;

/** What a piece has of the rows round the picture's own edge, each a ring that turns the corners. */
export const hemLinesOf = (piece: IPiece, isPieced: boolean, work: IWork): IEdgeLine[] => {
	const { options, sewing } = work;
	const { box, sashiko } = options;
	const hems = sashiko.hems.filter((hem) => hem.rowCount > 0);

	if (piece.isMend || hems.length === 0) {
		return [];
	}

	const sides = sidesOf(piece.outline, () => 0);
	const first = isPieced ? linesInside(piece, besideSeam(sewing), work).length : 0;

	return hems.flatMap((hem) => {
		const lines = hemRowsOf(hem, sewing).rows.flatMap((by) => {
			const [left, top, right, bottom] = [
				box.minX + by,
				box.minY + by,
				box.maxX - by,
				box.maxY - by,
			];

			if (right <= left || bottom <= top) {
				return [];
			}

			return ringOf([
				[left, top],
				[right, top],
				[right, bottom],
				[left, bottom],
			]).flatMap(([from, to]) => {
				const kept = insideOf(from, to, sides);

				return kept ? [{ from: lerpVec(from, to, kept[0]), to: lerpVec(from, to, kept[1]) }] : [];
			});
		});
		const which = first + throwOfId(hem.id) * LINES_APART;

		return lines.map((line, i) => ({ ...line, style: "running", own: hem, which: which + i }));
	});
};

export const seamLinesOf = (
	piece: IPiece,
	place: number,
	cuts: ISeam[],
	work: IWork,
): IEdgeLine[] => {
	const { options, sewing } = work;

	return options.sashiko.seams.flatMap((seam) => {
		const { id, style, inset } = seam;

		if (style === "none") {
			return [];
		}

		const lines =
			style === "running"
				? linesInside(piece, besideSeam(sewing, inset), work)
				: piece.isMend
					? ringOf(piece.outline)
					: cuts
							.filter((cut) => cut.piece === place)
							.map(({ from, to }): [TVec, TVec] => [from, to]);
		const which = throwOfId(id) * LINES_APART;

		return lines.map(([from, to], i) => ({ from, to, style, own: seam, which: which + i }));
	});
};

const edgeStitchOf = ({ style, own }: IEdgeLine, { stitch, gap, wide }: ISewing, longer = 1) => {
	const long = stitch * own.stitchScale * longer;

	return {
		stitch: long,
		gap: gap * longer,
		pitch: style === "running" ? long + gap * longer : Math.max(long * 0.95, wide * 2.4),
	};
};

/** How much longer the stitches along the edges are made so that there are never too many. */
export const longerFor = (lines: IEdgeLine[], sewing: ISewing, { sashiko }: TPattern) => {
	const count = lines.reduce((sum, line) => {
		const each = line.style === "cross" ? 2 : 1;

		return sum + (distance(line.from, line.to) / edgeStitchOf(line, sewing).pitch) * each;
	}, 0);

	return Math.max((count * sashiko.strandCount) / MOST_EDGE_STITCHES, 1);
};

/**
 * Sews along a piece's edges in stitches of their own length, out from the middle of each.
 * So it's alike at both ends.
 */
export const sewEdges = (piece: IPiece, lines: IEdgeLine[], longer: number, work: IWork) => {
	const {
		options,
		sewing,
		sewer: { sew },
		orderOf,
		sewnOf,
		lookOf,
	} = work;
	const { sashiko, seed } = options;

	for (const line of lines) {
		const { from: start, to: finish, style, own, which } = line;
		const { stitch, gap, pitch } = edgeStitchOf(line, sewing, longer);
		const length = distance(start, finish);

		if (length < stitch) {
			continue;
		}

		const isOverSeam = style !== "running";
		const along: TVec = [(finish[0] - start[0]) / length, (finish[1] - start[1]) / length];
		const room = (isOverSeam ? stitch : gap) * 0.5;
		const sides: ISide[] = [
			{ on: start, inward: along, room },
			{ on: finish, inward: [-along[0], -along[1]], room },
		];

		if (sashiko.chalkStrength > 0 && !isOverSeam) {
			mark(start, finish, piece, [], work);
		}

		// Shorter than the rest, they're in thread fine enough for it.
		const thread =
			own.stitchScale < 1 ? Math.min(sewing.thread, threadFor(stitch, sashiko)) : sewing.thread;
		const most = Math.ceil(length / 2 / pitch);

		for (let slot = -most; slot < most; slot++) {
			const throwOf = (what: number) =>
				noiseOf(seed ^ (what * 7919), slot, 90_000 + piece.index, which);
			const middle = lerpVec(start, finish, 0.5 + ((slot + 0.5) * pitch) / length);
			const order = orderOf(middle, 0.5);
			const uneven = 1 + (throwOf(4) - 0.5) * 0.4 * sashiko.lengthVariation;
			const ways: TVec[] = !isOverSeam
				? [[0.5, 0]]
				: style === "whip"
					? [[0.08, 0.46]]
					: [
							[0.36, 0.44],
							[-0.36, 0.44],
						];

			for (const [on, over] of ways) {
				const half: TVec = [
					(along[0] * on - along[1] * over) * stitch * uneven,
					(along[1] * on + along[0] * over) * stitch * uneven,
				];
				const from: TVec = [middle[0] - half[0], middle[1] - half[1]];
				const to: TVec = [middle[0] + half[0], middle[1] + half[1]];
				sew({
					from,
					to,
					whole: distance(from, to),
					sides,
					layer: piece.layer,
					thread,
					look: lookOf(piece, 0, middle, order, own.threadOffset),
					sewn: sewnOf(order),
					throwOf,
				});
			}
		}
	}
};
