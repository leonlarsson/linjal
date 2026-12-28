import { applyMatrix, distance, type IBounds, type TMatrix, type TVec } from "#/lib/math";

import { polygonPath } from "../geometry/path";
import { areaOf, withinBox } from "../patterns/shared/parts";

import { type IGroupTrack, type ISlot, PathTrack, Presence, Rows } from "./follow";
import { cornersOf, isOneCell, STRAIGHT } from "./wholeMove";

/**
 * A tiling is cut by the box it fills, so a cell out at the edge has another outline every moment
 * as it all turns, and between two of them there'd be a gap at the edge. But all a cell is ever
 * seen as is a piece of the whole cell: drawn whole, and cut by the edge itself, it never changes.
 * That's only done to a cell where it's the same picture at every moment.
 */

/** How far apart two corners are that are one, in px: what reckoning in and out leaves. */
const SAME_CORNER = 0.03;

/**
 * How much of a cell may be there that wasn't drawn, or the other way about: in px², and in px
 * along its whole outline.
 */
const MOST_OFF = 4;
const MOST_OFF_ALONG = 0.01;

const turnOf = ([ax, ay]: TVec, [bx, by]: TVec, [cx, cy]: TVec) =>
	(bx - ax) * (cy - ay) - (by - ay) * (cx - ax);

/** The outline round some points, without the corners that aren't any. */
export const outlineRound = (points: TVec[]): TVec[] => {
	const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	const half = (all: TVec[]) => {
		const kept: TVec[] = [];

		for (const point of all) {
			while (kept.length > 1 && turnOf(kept[kept.length - 2], kept[kept.length - 1], point) <= 0) {
				kept.pop();
			}

			kept.push(point);
		}

		return kept.slice(0, -1);
	};
	const corners = [...half(sorted), ...half(sorted.reverse())];

	for (let i = 0; i < corners.length && corners.length > 3; ) {
		const before = corners[(i + corners.length - 1) % corners.length];
		const after = corners[(i + 1) % corners.length];
		const width = Math.hypot(after[0] - before[0], after[1] - before[1]);

		if (width < SAME_CORNER || turnOf(before, corners[i], after) / width < SAME_CORNER) {
			corners.splice(i, 1);
		} else {
			i++;
		}
	}

	return corners;
};

const boundsOf = (points: TVec[]): IBounds => ({
	minX: Math.min(...points.map(([x]) => x)),
	minY: Math.min(...points.map(([, y]) => y)),
	maxX: Math.max(...points.map(([x]) => x)),
	maxY: Math.max(...points.map(([, y]) => y)),
});

const isApart = (one: IBounds, other: IBounds) =>
	one.maxX <= other.minX ||
	other.maxX <= one.minX ||
	one.maxY <= other.minY ||
	other.maxY <= one.minY;

interface ICell {
	slots: ISlot[];
	outline: TVec[];
	bounds: IBounds;
}

/** What a slot's outline is at a moment, in the frame. */
const outlineAt = ({ path }: ISlot, at: number) => {
	const { runs } = path;
	let nth = runs.length - 1;

	while (nth > 0 && runs[nth].from > at) {
		nth--;
	}

	const run = runs[nth];

	return cornersOf(run.rows.row(at - run.from));
};

/** One outline of straight sides, which is all that a cell can be told of. */
const isPlainCell = ({ path }: ISlot) => path.runs.every(({ make }) => STRAIGHT.test(make));

/** Outlines by where they are, so that only near ones are asked about. */
class Near {
	private readonly size: number;
	private readonly byPlace = new Map<string, ICell[]>();
	readonly cells = new Set<ICell>();

	constructor(cells: ICell[]) {
		const sizes = cells.map(({ bounds: { minX, minY, maxX, maxY } }) =>
			Math.max(maxX - minX, maxY - minY),
		);
		this.size = Math.max(...sizes, 1);
	}

	private placesOf({ minX, minY, maxX, maxY }: IBounds) {
		const places: string[] = [];

		for (let x = Math.floor(minX / this.size); x <= Math.floor(maxX / this.size); x++) {
			for (let y = Math.floor(minY / this.size); y <= Math.floor(maxY / this.size); y++) {
				places.push(`${x} ${y}`);
			}
		}

		return places;
	}

	add(cell: ICell) {
		this.cells.add(cell);

		for (const place of this.placesOf(cell.bounds)) {
			const there = this.byPlace.get(place);

			if (there) {
				there.push(cell);
			} else {
				this.byPlace.set(place, [cell]);
			}
		}
	}

	remove(cell: ICell) {
		this.cells.delete(cell);
	}

	/** Those that may lie over an outline. */
	to({ bounds }: ICell) {
		const all = this.placesOf(bounds).flatMap((place) => this.byPlace.get(place) ?? []);

		return [...new Set(all)].filter(
			(cell) => this.cells.has(cell) && !isApart(cell.bounds, bounds),
		);
	}
}

/** Draws a group's cells whole where they all turn together, each once. */
export class WholeCells {
	private readonly group: IGroupTrack;
	private readonly moments: number;
	private readonly matrices: TMatrix[];
	private readonly shown = new Map<ISlot, Uint8Array>();
	/** What they're cut by: as far as any of them reaches on the page. */
	private readonly box: IBounds = { minX: 1 / 0, minY: 1 / 0, maxX: -1 / 0, maxY: -1 / 0 };

	constructor(group: IGroupTrack, frame: Rows, moments: number) {
		this.group = group;
		this.moments = moments;
		this.matrices = Array.from(
			{ length: moments - group.from },
			(_, i) => Array.from(frame.row(i)) as TMatrix,
		);
	}

	private isShown(slot: ISlot, at: number) {
		return this.shown.get(slot)?.[at] === 1;
	}

	private onPage(points: TVec[], at: number) {
		const matrix = this.matrices[at - this.group.from];

		return points.map((point) => applyMatrix(matrix, point));
	}

	/** Takes in how far a slot reaches, and gives all that's ever seen of it as one outline. */
	private cellOf(slot: ISlot): ICell {
		const { box } = this;
		const corners = new Map<string, TVec>();

		for (let at = this.group.from; at < this.moments; at++) {
			if (this.isShown(slot, at)) {
				const points = outlineAt(slot, at);

				for (const point of points) {
					corners.set(point.map((value) => Math.round(value / SAME_CORNER)).join(" "), point);
				}

				for (const [x, y] of this.onPage(points, at)) {
					box.minX = Math.min(box.minX, x);
					box.minY = Math.min(box.minY, y);
					box.maxX = Math.max(box.maxX, x);
					box.maxY = Math.max(box.maxY, y);
				}
			}
		}

		const outline = outlineRound([...corners.values()]);

		return { slots: [slot], outline, bounds: boundsOf(outline) };
	}

	/** Whether two were never drawn at once, and are pieces of one cell. */
	private isBackAgain(one: ICell, other: ICell) {
		return (
			one.slots[0].look === other.slots[0].look &&
			isOneCell(one.outline, other.outline) &&
			one.slots.every((slot) =>
				(this.shown.get(slot) as Uint8Array).every(
					(is, at) => !is || !other.slots.some((before) => this.isShown(before, at)),
				),
			)
		);
	}

	/** All there is of a cell: one that went and came back is another slot each time. */
	private joined(cell: ICell, near: Near) {
		let all = cell;

		for (;;) {
			const other = near.to(all).find((one) => this.isBackAgain(one, all));

			if (!other) {
				return all;
			}

			near.remove(other);
			const outline = outlineRound([...other.outline, ...all.outline]);
			all = { slots: [...other.slots, ...all.slots], outline, bounds: boundsOf(outline) };
		}
	}

	/** Whether a cell drawn whole at every moment, and cut by the box, is what was drawn. */
	private isSamePicture({ slots, outline }: ICell) {
		const { box } = this;
		const around = outline.reduce(
			(sum, corner, i) => sum + distance(corner, outline[(i + 1) % outline.length]),
			0,
		);
		const most = MOST_OFF + around * MOST_OFF_ALONG;

		for (let at = this.group.from; at < this.moments; at++) {
			const whole = this.onPage(outline, at);
			const slot = slots.find((one) => this.isShown(one, at));
			const drawn = slot ? areaOf(this.onPage(outlineAt(slot, at), at)) : 0;
			const isInside = whole.every(
				([x, y]) => x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY,
			);

			if (Math.abs(areaOf(isInside ? whole : withinBox(whole, box)) - drawn) > most) {
				return false;
			}
		}

		return true;
	}

	/** What a cell is painted with, by whichever of its slots is drawn at a moment. */
	private fillOf(slots: ISlot[]) {
		const { from } = this.group;
		const rows = new Rows((slots[0].fill as Rows).size);
		let now = slots.find((slot) => this.isShown(slot, from)) ?? slots[0];

		for (let at = from; at < this.moments; at++) {
			now = slots.find((slot) => this.isShown(slot, at)) ?? now;
			rows.push((now.fill as Rows).row(at - from));
		}

		return rows;
	}

	private putWhole({ slots, outline }: ICell) {
		const { from } = this.group;
		const [slot] = slots;
		slot.fill = this.fillOf(slots);
		slot.path = new PathTrack(from);
		slot.path.putPath(polygonPath(outline), from);
		slot.path.end(this.moments);
		slot.shown = new Presence();

		for (let at = from; at < this.moments; at++) {
			slot.shown.mark(at);
		}
	}

	/** To be asked for after the last moment. The page is what's cut off anyway. */
	*draw(width: number, height: number) {
		const { group, box, moments } = this;
		const isFilled = ({ fill, stroke, clip }: ISlot) => fill && !stroke && !clip;

		if (group.clips.length > 0 || !group.slots.every(isFilled)) {
			return;
		}

		const all: ICell[] = [];

		for (const slot of group.slots) {
			this.shown.set(slot, slot.shown.asked(moments));
			const cell = this.cellOf(slot);

			if (isPlainCell(slot)) {
				all.push(cell);
			}

			yield;
		}

		const near = new Near(all);

		for (const cell of all) {
			near.add(this.joined(cell, near));
			yield;
		}

		const gone = new Set<ISlot>();
		let isAnyWhole = false;

		for (const cell of near.cells) {
			if (cell.outline.length > 2 && this.isSamePicture(cell)) {
				this.putWhole(cell);
				isAnyWhole = true;

				for (const slot of cell.slots.slice(1)) {
					gone.add(slot);
				}
			}

			yield;
		}

		group.slots = group.slots.filter((slot) => !gone.has(slot));
		const isWholePage =
			box.minX < SAME_CORNER &&
			box.minY < SAME_CORNER &&
			box.maxX > width - SAME_CORNER &&
			box.maxY > height - SAME_CORNER;

		if (isAnyWhole && !isWholePage) {
			const { minX, minY, maxX, maxY } = box;
			const clip = new PathTrack(group.from);
			const corners: TVec[] = [
				[minX, minY],
				[maxX, minY],
				[maxX, maxY],
				[minX, maxY],
			];
			clip.putPath(polygonPath(corners), group.from);
			clip.end(moments);
			group.clips = [clip];
		}
	}
}
