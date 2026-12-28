import { ellipseShape, makeGroup, newShapeOf, rectShape } from "#/doc/makers";
import { type TShape, type TTransform } from "#/doc/schema/shape";
import { withAlpha } from "#/lib/color";
import { clamp, lerp, mod, TAU, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import {
	backdropOf,
	type IPatternMade,
	middleOf,
	NO_STROKE,
	numberedIds,
	rampOf,
} from "../shared/parts";

import { voicesIn } from "./spectrogramLook";
import { loadOf, loudnessIn, type TSpectrogramVoice } from "./spectrogramSound";

/**
 * Spectrogram: a picture of a sound, time along it and pitch up it, the louder the brighter. It's
 * made as a grid of loudness (`patternSpectrogramSound.ts`) and drawn as a shape to a color, each
 * holding every place at least that loud, so thousands of cells are a dozen shapes.
 *
 * Nothing in it is made again as it moves. Going by, the whole of it slides in a group, with
 * itself after it; a sweep is a gradient laid over it.
 */

type TOptions = Pick<TPattern, "box" | "colors" | "seed" | "size" | "variant"> & {
	spectrogram: TPattern["spectrogram"];
};

/** The most cells a picture has: past that they're drawn larger. */
export const MOST_SOUND_CELLS = 150_000;
/** As many when each is a mark of its own. */
const MOST_SOUND_MARKS = 42_000;
/** The most cells of the sound itself: a picture that's hardly any height has as many as it's wide. */
const MOST_SOUND_GRID = 800_000;
/** The most cells gone through to lay the voices, all their lines together (`loadOf()`). */
const MOST_SOUND_WORK = 12_000_000;
/** The fewest rows a lane has, however low it is. */
const FEWEST_SOUND_ROWS = 8;
/** The most stretches of cells drawn, all the steps together: noise all over has very many. */
const MOST_SOUND_RUNS = 200_000;

/** Quieter than this share of the loudest is the ground's. */
const QUIET = 0.3;
/** How much of the height is left between two recordings over each other. */
const LANE_GAP = 0.05;

/** Where the cells of a picture are, and how loud each is: from 0, the ground's, to `steps`. */
interface ICells {
	columns: number;
	rows: number;
	left: number;
	top: number;
	cellWidth: number;
	cellHeight: number;
	/** A row at a time from the top. */
	levels: Uint8Array;
}

/** The lines or dots of one step of loudness. */
type TMarks = Pick<TShape, "points" | "edges">;

/** The voices that lie in one of the lanes, placed as if it were the whole picture. */
const voicesOfLane = (voices: TSpectrogramVoice[], lane: number, count: number) =>
	voices
		.filter(({ y }) => Math.min(Math.floor(y * count), count - 1) === lane)
		.map((voice) => ({ ...voice, y: voice.y * count - lane }));

/** How loud it is in every cell of a grid whose lanes lie under each other, as steps. */
const levelsIn = (
	options: TOptions,
	columns: number,
	rowsOfLane: number,
	aspect: number,
): Uint8Array => {
	const { spectrogram, seed } = options;
	const { laneCount, colorSteps } = spectrogram;
	const voices = voicesIn(options);
	const levels = new Uint8Array(columns * rowsOfLane * laneCount);

	for (let lane = 0; lane < laneCount; lane++) {
		const loudness = loudnessIn(
			voicesOfLane(voices, lane, laneCount),
			{ columns, rows: rowsOfLane, aspect },
			spectrogram,
			seed + lane * 71,
		);

		for (let r = 0; r < rowsOfLane; r++) {
			const to = (lane * rowsOfLane + rowsOfLane - 1 - r) * columns;

			for (let c = 0; c < columns; c++) {
				const share = (loudness[r * columns + c] - QUIET) / (1 - QUIET);
				levels[to + c] = clamp(Math.floor(share * colorSteps + 0.5), 0, colorSteps);
			}
		}
	}

	return levels;
};

/** The names of points and lines, each made once. */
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
 * The stretches of each row at least as loud as each step, as level lines. Where time goes round
 * (`goesOn`) they run on into the first column once more, so that nothing shows between a picture
 * that goes by and itself after it.
 */
const rowsOf = (cells: ICells, steps: number, goesOn = false): TMarks[] => {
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

/** How many stretches a grid of steps is drawn as, along its rows or, for rays, down its columns. */
const runsIn = (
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

interface IMade {
	marks: TMarks[];
	/** The marks of one that goes by, which run on into itself; the same where they needn't. */
	goingBy: () => TMarks[];
	/** How thick each step's lines are, or how large its dots. */
	sizes: number[];
	isDots: boolean;
}

interface IArea {
	width: number;
	height: number;
}

type TSoundSettings = Pick<TOptions, "seed" | "variant" | "spectrogram">;

/**
 * How many cells of the sound there are across and up in each lane, with cells this large: fewer
 * where there would be very many, or very many voices of very many lines, which take long to lay.
 */
const gridOf = (settings: TSoundSettings, area: IArea, cell: number) => {
	const { spectrogram } = settings;
	const { layout, laneCount, cellStretch } = spectrogram;
	const voices = voicesIn(settings);
	const isRound = layout === "round";
	const outer = (Math.min(area.width, area.height) / 2) * spectrogram.roundSize;
	const [along, up] = isRound
		? [TAU * outer * 0.8, outer * (1 - spectrogram.holeSize)]
		: [area.width, area.height];
	const least = isRound ? 24 : 8;
	const wanted = Math.round(along / (cell * cellStretch));
	let columns = Math.max(isRound ? Math.min(wanted, 1600) : wanted, least);
	let rows = Math.max(Math.round(up / laneCount / cell), FEWEST_SOUND_ROWS);

	// Fewer rows make each line reach over more of them, so it's asked again.
	for (let i = 0; i < 6; i++) {
		// Each voice is in one lane alone.
		const work = columns * rows * loadOf(voices, { columns, rows }, spectrogram);
		const over = Math.max((columns * rows * laneCount) / MOST_SOUND_GRID, work / MOST_SOUND_WORK);

		if (over <= 1) {
			break;
		}

		const fewer = Math.max(Math.floor(rows / Math.sqrt(over)), FEWEST_SOUND_ROWS);
		columns = Math.max(Math.floor((columns * rows) / fewer / over), least);
		rows = fewer;
	}

	return { columns, rows };
};

/**
 * The smallest cells there's room for, in px: a round one, which takes less room, goes finer, and
 * very many voices of very many lines not as fine.
 */
export const finestSoundSize = (settings: TSoundSettings, { width, height }: IArea) => {
	const { drawnAs, layout, roundSize, cellStretch } = settings.spectrogram;
	const across = Math.min(width, height) * roundSize;
	const isRound = layout === "round";
	const area = isRound ? Math.min(width * height, across * across) : width * height;
	const most = drawnAs === "cells" ? MOST_SOUND_CELLS : MOST_SOUND_MARKS;
	// Round, what's drawn is as wide as it's tall whatever a cell of the sound is, but for rays.
	const wide = isRound && drawnAs !== "lines" ? 1 : cellStretch;
	const cell = Math.max(Math.sqrt(area / (most * wide)), 1);

	if (isRound) {
		return cell;
	}

	const wanted = Math.round(width / (cell * cellStretch));
	const { columns } = gridOf(settings, { width, height }, cell);

	return columns < wanted ? width / (columns * cellStretch) : cell;
};

const cellSizeOf = (options: TOptions) => {
	const { minX, minY, maxX, maxY } = options.box;
	const finest = finestSoundSize(options, { width: maxX - minX, height: maxY - minY });

	return Math.max(options.size, finest);
};

/** A straight one's cells: lanes under each other, with a little ground between them. */
const straightCells = (options: TOptions, cell: number): ICells => {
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
const roundSound = (options: TOptions, cell: number) => {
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

/** A round one's cells: a square grid that takes from the sound what's at each place in it. */
const roundCells = (options: TOptions, cell: number): ICells => {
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

const dotsOf = (options: TOptions, cell: number): TMarks[] => {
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

/** Lines out from the middle, for a round one: each angle's stretches at least as loud as a step. */
const raysOf = (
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

/** What the settings that say where every mark is come to; colors, flow and sweeps aren't theirs. */
const keyOf = ({ box, seed, size, variant, spectrogram }: TOptions) =>
	JSON.stringify([box, seed, size, variant, { ...spectrogram, sweeps: null }]);

/** The last few made: one that's moving, a tile beside it and a small picture don't push each other out. */
const LAST_KEPT = 4;
const lastMade = new Map<string, IMade>();

const madeOf = (options: TOptions): IMade => {
	const key = keyOf(options);
	const known = lastMade.get(key);

	if (known) {
		return known;
	}

	const { drawnAs, layout, laneCount, colorSteps: steps } = options.spectrogram;
	const isRound = layout === "round";
	const make = (): IMade => {
		const finest = cellSizeOf(options);
		// How much of its cell a mark fills, from a hairline to more than all of it.
		const sizesOf = (cell: number, least: number, most: number) =>
			Array.from({ length: steps }, (_, i) => cell * lerp(least, most, (i + 1) / steps));

		if (drawnAs === "dots") {
			const marks = dotsOf(options, finest);

			return { marks, goingBy: () => marks, sizes: sizesOf(finest, 0.16, 1.08), isDots: true };
		}

		const isRays = drawnAs === "lines" && isRound;
		/** A sound in cells with no more to draw than there's room for, and how large they are. */
		const fitted = <T extends ICells | ReturnType<typeof roundSound>>(at: (cell: number) => T) => {
			const sound = at(finest);
			const over = runsIn(sound, isRays) / MOST_SOUND_RUNS;

			if (over <= 1) {
				return { sound, cell: finest };
			}

			// With no fewer rows to be had, there are fewer columns alone.
			const isLow = !isRound && sound.rows <= FEWEST_SOUND_ROWS * laneCount;
			const cell = finest * (isLow ? over : Math.sqrt(over));

			return { sound: at(cell), cell };
		};

		if (isRays) {
			const { sound, cell } = fitted((size) => roundSound(options, size));
			const marks = raysOf(sound, steps);

			return { marks, goingBy: () => marks, sizes: sizesOf(cell, 0.1, 0.9), isDots: false };
		}

		const { sound, cell } = fitted((size) => (isRound ? roundCells : straightCells)(options, size));
		const marks = rowsOf(sound, steps);
		let goingBy = isRound ? marks : null;

		return {
			marks,
			goingBy: () => {
				goingBy ??= rowsOf(sound, steps, true);

				return goingBy;
			},
			sizes:
				drawnAs === "lines"
					? sizesOf(cell, 0.1, 0.9)
					: Array.from({ length: steps }, () => sound.cellHeight),
			isDots: false,
		};
	};
	const made = make();
	const oldest = lastMade.keys().next().value;

	if (lastMade.size >= LAST_KEPT && oldest !== undefined) {
		lastMade.delete(oldest);
	}

	lastMade.set(key, made);

	return made;
};

/** How far into its turn a setting is, from 0 to just under 1: a whole turn is none at all. */
const turnOf = (shift: number) => {
	const turn = mod(shift, 1);

	return turn > 1 - 1e-7 || turn < 1e-7 ? 0 : turn;
};

/**
 * The shapes of a sound in a group, one to a step of loudness, the quietest under the rest. The
 * same points and lines go into every one of them, wherever they are, so they're traced once.
 */
const shapesOf = (
	{ sizes, isDots }: Pick<IMade, "sizes" | "isDots">,
	marks: TMarks[],
	{ box, colors }: TOptions,
	groupId: string,
	transform: Partial<TTransform> = {},
): TShape[] =>
	marks.map(({ points, edges }, i) => {
		const color = rampOf(colors, (i + 1) / marks.length);
		// Its thousands of points are known to be right, so they're not looked through one by one.
		const shape = newShapeOf({
			name: `Loudness ${i + 1}`,
			groupId,
			origin: middleOf(box),
			transform,
			fill: null,
			...(isDots
				? {
						stroke: NO_STROKE,
						dots: {
							enabled: true,
							placement: "everyPoint",
							shape: "circle",
							size: sizes[i],
							color,
						},
					}
				: {
						stroke: {
							enabled: true,
							paint: { kind: "solid", color },
							width: sizes[i],
							cap: "butt",
							join: "miter",
						},
					}),
		} as unknown as Partial<TShape>);

		return { ...shape, points, edges };
	});

const AT_REST: TTransform = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };

/** A plain area with no line round it. */
const areaOf = (shape: TShape, rest: Partial<TShape>): TShape => ({
	...shape,
	stroke: { ...shape.stroke, enabled: false },
	...rest,
});

/** How see-through what has faded is, from right ahead of a sweep to where it's whole again. */
const FADES = [0.96, 0.86, 0.6, 0.25, 0];

/** Of a round one, how much of its way a sweep takes to come and to go. */
const COMES_IN = 0.08;

/**
 * A sweep: a line, and ahead of it what it lit the last time round, fading. It comes in from beside
 * the picture and goes out at the other side; round a middle, where there's no beside, it appears.
 */
const sweepShapes = (
	options: TOptions,
	{ at, fade, strength }: TOptions["spectrogram"]["sweeps"][number],
	groupId: string,
): TShape[] => {
	const { box, colors, spectrogram } = options;
	const part = turnOf(at);

	if (part === 0) {
		return [];
	}

	const [ground, light] = [colors[0], colors.at(-1) ?? colors[0]];
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const thick = Math.max(Math.min(width, height) * 0.0022, 1);
	const stopsOf = (alphas: number[], color: string, share: number) =>
		alphas.map((alpha, i) => ({
			offset: (i / (alphas.length - 1)) * share,
			color: withAlpha(color, alpha),
		}));
	const line = {
		name: "Sweep",
		fill: { kind: "solid", color: withAlpha(light, strength) },
	} as const;
	const acrossOf = (stops: { offset: number; color: string }[]) =>
		({ kind: "linear", gradientAngle: 0, span: "surface", stops }) as const;

	if (spectrogram.layout === "round") {
		const { middle, outer, inner } = ringOf(options);
		const opacity = Math.min(part / COMES_IN, (1 - part) / COMES_IN, 1);
		const transform = { ...AT_REST, rotation: part * 360 };
		const rest = { groupId, origin: middle, opacity, transform };
		const out = outer + thick * 2;
		const turned = [
			...stopsOf(FADES, ground, Math.max(fade, 0.001)),
			{ offset: 1, color: withAlpha(ground, 0) },
		];

		return [
			areaOf(ellipseShape(middle[0], middle[1], out, out), {
				...rest,
				name: "Faded",
				fill: {
					kind: "conic",
					gradientCenter: [0.5, 0.5],
					gradientAngle: -90,
					gradientTurns: 0,
					gradientRadius: 0.6,
					span: "surface",
					stops: turned,
				},
			}),
			areaOf(rectShape(middle[0] - thick / 2, middle[1] - out, thick, out - inner), {
				...rest,
				...line,
			}),
		];
	}

	const long = fade * width;
	const shine = width * 0.03;
	// Where the line is, from beside the picture on the left to beside it on the right.
	const transform = { ...AT_REST, x: lerp(-long - thick, width + shine, part) };
	const rest = { groupId, origin: middleOf(box), transform };
	const faded = areaOf(rectShape(box.minX, box.minY, Math.max(long, thick), height), {
		...rest,
		name: "Faded",
		fill: acrossOf(stopsOf(FADES, ground, 1)),
	});
	const glow = areaOf(rectShape(box.minX - shine, box.minY, shine, height), {
		...rest,
		name: "Sweep glow",
		fill: acrossOf(
			stopsOf(
				[0, 0.06, 0.22].map((alpha) => alpha * strength),
				light,
				1,
			),
		),
	});

	return [
		...(long > 0 ? [faded] : []),
		glow,
		areaOf(rectShape(box.minX, box.minY, thick, height), { ...rest, ...line }),
	];
};

export const spectrogramIn = (options: TPattern): IPatternMade => {
	const { box, flowShift, spectrogram } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const group = makeGroup("Spectrogram");
	const inside = makeGroup("Sound", { parentId: group.id, isClipped: true });
	const edge = areaOf(rectShape(box.minX, box.minY, width, height), {
		name: "Edge",
		groupId: inside.id,
		fill: null,
	});
	const made = madeOf(options);
	const gone = turnOf(flowShift);
	const marks = gone === 0 ? made.marks : made.goingBy();
	// Gone by, it's followed by itself; round a middle it only turns.
	const places: Partial<TTransform>[] =
		gone === 0
			? [{}]
			: spectrogram.layout === "round"
				? [{ rotation: -gone * 360 }]
				: [{ x: -gone * width }, { x: (1 - gone) * width }];
	const copies = places.map((place) => shapesOf(made, marks, options, inside.id, place));

	return {
		shapes: [
			backdropOf(options, group.id),
			edge,
			// Step by step, so where one copy ends and the next begins each step lies on its own color.
			...marks.flatMap((_, step) => copies.map((copy) => copy[step])),
			...spectrogram.sweeps.flatMap((sweep) => sweepShapes(options, sweep, inside.id)),
		],
		groups: [group, inside],
	};
};
