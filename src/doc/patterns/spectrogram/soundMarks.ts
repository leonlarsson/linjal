import type { TMarks } from "#/doc/patterns/spectrogram/soundLevels";
import { lerp, TAU, type TVec } from "#/lib/math";

import { middleOf } from "../shared/outlines";
import { numberedIds } from "../shared/outlinesShape";

import { gridOf, type ICells, LANE_GAP, levelsIn, type TOptions } from "./soundLevels";

export const MOST_SOUND_RUNS = 200_000;

const makeNames = () => {
	const names: string[] = [];
	const nextName = numberedIds("p");

	return (i: number) => {
		while (names.length <= i) {
			names.push(nextName());
		}

		return names[i];
	};
};

const LINE = { handleA: null, handleB: null, color: null, width: null, isHidden: false };

const lineBetween = (marks: TMarks, nameOf: (i: number) => string, from: TVec, to: TVec) => {
	const at = marks.edges.length * 3;
	const [a, b] = [nameOf(at), nameOf(at + 1)];
	marks.points.push(
		{ id: a, x: from[0], y: from[1], isDot: false, cornerRadius: null },
		{ id: b, x: to[0], y: to[1], isDot: false, cornerRadius: null },
	);
	marks.edges.push({ ...LINE, id: nameOf(at + 2), a, b });
};

/**
 * The stretches of each row at least as loud as each step, as level lines.
 * Where time goes round (`goesOn`) they run on into the first column once more.
 * So that nothing shows between a picture that goes by and itself after it.
 */
export const rowsOf = (cells: ICells, steps: number, goesOn = false): TMarks[] => {
	const { columns, rows, left, top, cellWidth, cellHeight, levels } = cells;
	const last = goesOn ? columns + 1 : columns;
	const nameOf = makeNames();
	const marks = Array.from({ length: steps }, (): TMarks => ({ points: [], edges: [] }));
	const from = new Int32Array(steps);

	for (let r = 0; r < rows; r++) {
		const y = top + (r + 0.5) * cellHeight;
		let before = 0;

		for (let c = 0; c <= last; c++) {
			const level = c < last ? levels[r * columns + (c % columns)] : 0;

			for (let step = before; step < level; step++) {
				from[step] = c;
			}

			for (let step = level; step < before; step++) {
				lineBetween(
					marks[step],
					nameOf,
					[left + from[step] * cellWidth, y],
					[left + c * cellWidth, y],
				);
			}

			before = level;
		}
	}

	for (const mark of marks) {
		if (mark.edges.length === 0) {
			// One of no length where nothing is that loud, so a loop always has the same shapes.
			lineBetween(mark, nameOf, [left, top], [left, top]);
		}
	}

	return marks;
};

export const runsIn = (
	{ levels, columns, rows }: Pick<ICells, "levels" | "columns" | "rows">,
	isDown: boolean,
) => {
	const [lines, length] = isDown ? [columns, rows] : [rows, columns];
	const [toNext, toLine] = isDown ? [columns, 1] : [1, columns];
	let runs = 0;

	for (let line = 0; line < lines; line++) {
		let before = 0;

		for (let i = 0; i < length; i++) {
			const level = levels[line * toLine + i * toNext];
			runs += level > before ? level - before : 0;
			before = level;
		}
	}

	return runs;
};

export const straightCells = (options: TOptions, cell: number): ICells => {
	const { box, spectrogram } = options;
	const { laneCount } = spectrogram;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const { columns, rows } = gridOf(options, { width, height }, cell);
	const cellHeight = height / (rows * laneCount);
	const levels = levelsIn(options, columns, rows, (width / height) * laneCount);

	if (laneCount > 1) {
		const gap = Math.max(Math.round(rows * LANE_GAP), 1);

		for (let lane = 1; lane < laneCount; lane++) {
			levels.fill(0, lane * rows * columns, (lane * rows + gap) * columns);
		}
	}

	return {
		columns,
		rows: rows * laneCount,
		left: box.minX,
		top: box.minY,
		cellWidth: width / columns,
		cellHeight,
		levels,
	};
};

/** Where a round one lies: its middle, how far out it goes and where its hole ends. */
export const ringOf = ({ box, spectrogram }: Pick<TOptions, "box" | "spectrogram">) => {
	const outer = (Math.min(box.maxX - box.minX, box.maxY - box.minY) / 2) * spectrogram.roundSize;

	return { middle: middleOf(box), outer, inner: outer * spectrogram.holeSize };
};

/** How far from its middle a round one is ever seen, however it's turned: past that nothing is made. */
const seenOut = ({ box }: TOptions, outer: number, cell: number) => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];

	return Math.min(Math.sqrt(width * width + height * height) / 2 + cell, outer);
};

/** The sound of a round one, a turn of it a row, and how loud it is somewhere on the page. */
export const roundSound = (options: TOptions, cell: number) => {
	const { box, spectrogram } = options;
	const { laneCount } = spectrogram;
	const { middle, outer, inner } = ringOf(options);
	const area = { width: box.maxX - box.minX, height: box.maxY - box.minY };
	const { columns, rows } = gridOf(options, area, cell);
	const levels = levelsIn(options, columns, rows, 2 * laneCount);
	const all = rows * laneCount;
	// What's never seen is silent.
	const unseen = (outer - seenOut(options, outer, cell)) / (outer - inner);
	levels.fill(0, 0, Math.floor(unseen * all) * columns);
	// Places right on an eighth of a turn or a ring's edge are many, and mustn't go by a last digit.
	const past = 1e-6;
	const levelAt = (turn: number, out: number) => {
		const r = Math.floor(((outer - out) / (outer - inner)) * all + past);

		if (r < 0 || r >= all) {
			return 0;
		}

		return levels[r * columns + (Math.floor(turn * columns + past) % columns)];
	};

	return { middle, outer, inner, columns, rows: all, levels, levelAt };
};

/** How far round a place is from the top, clockwise, in turns. */
export const turnAt = (x: number, y: number) => {
	const turn = Math.atan2(x, -y) / TAU;

	return turn < 0 ? turn + 1 : turn;
};

export const roundCells = (options: TOptions, cell: number): ICells => {
	const { middle, outer, levelAt } = roundSound(options, cell);
	const seen = seenOut(options, outer, cell);
	const side = Math.max(Math.ceil((seen * 2) / cell), 8);
	const levels = new Uint8Array(side * side);

	for (let r = 0; r < side; r++) {
		const y = (r + 0.5) * cell - (side * cell) / 2;

		for (let c = 0; c < side; c++) {
			const x = (c + 0.5) * cell - (side * cell) / 2;
			levels[r * side + c] = levelAt(turnAt(x, y), Math.sqrt(x * x + y * y));
		}
	}

	return {
		columns: side,
		rows: side,
		left: middle[0] - (side * cell) / 2,
		top: middle[1] - (side * cell) / 2,
		cellWidth: cell,
		cellHeight: cell,
		levels,
	};
};

const dotAt = (marks: TMarks[], nameOf: (i: number) => string, level: number, at: TVec) => {
	const { points } = marks[level - 1];
	points.push({ id: nameOf(points.length), x: at[0], y: at[1], isDot: false, cornerRadius: null });
};

export const dotsOf = (options: TOptions, cell: number): TMarks[] => {
	const { spectrogram } = options;
	const steps = spectrogram.colorSteps;
	const marks = Array.from({ length: steps }, (): TMarks => ({ points: [], edges: [] }));
	const nameOf = makeNames();

	if (spectrogram.layout === "round") {
		const { middle, outer, inner, levelAt } = roundSound(options, cell);
		const seen = seenOut(options, outer, cell);
		const rings = Math.max(Math.round((outer - inner) / cell), 4);

		for (let ring = 0; ring < rings; ring++) {
			const out = lerp(outer, inner, (ring + 0.5) / rings);

			if (out > seen) {
				continue;
			}

			const count = Math.max(Math.round((TAU * out) / cell), 6);

			for (let i = 0; i < count; i++) {
				const turn = (i + (ring % 2) / 2) / count;
				const level = levelAt(turn, out);

				if (level > 0) {
					const angle = turn * TAU;
					const at: TVec = [middle[0] + Math.sin(angle) * out, middle[1] - Math.cos(angle) * out];
					dotAt(marks, nameOf, level, at);
				}
			}
		}
	} else {
		const { columns, rows, left, top, cellWidth, cellHeight, levels } = straightCells(
			options,
			cell,
		);

		for (let r = 0; r < rows; r++) {
			for (let c = 0; c < columns; c++) {
				const level = levels[r * columns + c];

				if (level > 0) {
					dotAt(marks, nameOf, level, [left + (c + 0.5) * cellWidth, top + (r + 0.5) * cellHeight]);
				}
			}
		}
	}

	return marks;
};

export const raysOf = (
	{ middle, outer, inner, columns, rows, levels }: ReturnType<typeof roundSound>,
	steps: number,
): TMarks[] => {
	const nameOf = makeNames();
	const marks = Array.from({ length: steps }, (): TMarks => ({ points: [], edges: [] }));
	const from = new Int32Array(steps);

	for (let c = 0; c < columns; c++) {
		const angle = ((c + 0.5) / columns) * TAU;
		const [along, down] = [Math.sin(angle), -Math.cos(angle)];
		const at = (r: number): TVec => {
			const out = lerp(outer, inner, r / rows);

			return [middle[0] + along * out, middle[1] + down * out];
		};
		let last = 0;

		for (let r = 0; r <= rows; r++) {
			const level = r < rows ? levels[r * columns + c] : 0;

			for (let step = last; step < level; step++) {
				from[step] = r;
			}

			for (let step = level; step < last; step++) {
				lineBetween(marks[step], nameOf, at(from[step]), at(r));
			}

			last = level;
		}
	}

	return marks;
};
