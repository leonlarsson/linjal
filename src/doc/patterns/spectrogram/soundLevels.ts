import type { TShape } from "#/doc/schema/shape";
import { clamp, TAU } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { voicesIn } from "./spectrogramLook";
import { loadOf, loudnessIn, type TSpectrogramVoice } from "./spectrogramSound";

export type TOptions = Pick<TPattern, "box" | "colors" | "seed" | "size" | "variant"> & {
	spectrogram: TPattern["spectrogram"];
};

/** The most cells a picture has: past that they're drawn larger. */
export const MOST_SOUND_CELLS = 150_000;

const MOST_SOUND_MARKS = 42_000;

const MOST_SOUND_GRID = 800_000;

/** The most cells gone through to lay the voices, all their lines together (`loadOf()`). */
const MOST_SOUND_WORK = 12_000_000;

/** The fewest rows a lane has, however low it is. */
export const FEWEST_SOUND_ROWS = 8;

/** Quieter than this share of the loudest is the ground's. */
const QUIET = 0.3;

export const LANE_GAP = 0.05;

/** Where the cells of a picture are, and how loud each is: from 0, the ground's, to `steps`. */
export interface ICells {
	columns: number;
	rows: number;
	left: number;
	top: number;
	cellWidth: number;
	cellHeight: number;
	levels: Uint8Array;
}

/** The voices that lie in one of the lanes, placed as if it were the whole picture. */
const voicesOfLane = (voices: TSpectrogramVoice[], lane: number, count: number) =>
	voices
		.filter(({ y }) => Math.min(Math.floor(y * count), count - 1) === lane)
		.map((voice) => ({ ...voice, y: voice.y * count - lane }));

export const levelsIn = (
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

export interface IMade {
	marks: TMarks[];
	goingBy: () => TMarks[];
	sizes: number[];
	isDots: boolean;
}

interface IArea {
	width: number;
	height: number;
}

type TSoundSettings = Pick<TOptions, "seed" | "variant" | "spectrogram">;

export const gridOf = (settings: TSoundSettings, area: IArea, cell: number) => {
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

/** The smallest cells there's room for, in px: a round one. */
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

export const cellSizeOf = (options: TOptions) => {
	const { minX, minY, maxX, maxY } = options.box;
	const finest = finestSoundSize(options, { width: maxX - minX, height: maxY - minY });

	return Math.max(options.size, finest);
};

export type TMarks = Pick<TShape, "points" | "edges">;
