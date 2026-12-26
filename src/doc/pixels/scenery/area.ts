import { clamp } from "../field";

import { layeredNoise } from "./sheet";

/** Where a piece of a landscape is: any shape at all, drawn by hand or made from a few settings. */
export interface IArea {
	/** Where its corner was when it was drawn: noise goes by that, so nothing in it moves as it grows. */
	left: number;
	top: number;
	width: number;
	height: number;
	/** 1 for each pixel that's in it. */
	at: Uint8Array;
}

/** An area as text: its place and size, then how many pixels are out, in, out … from its first on. */
export const textOfArea = ({ left, top, width, height, at }: IArea) => {
	const runs: string[] = [];
	let from = 0;
	let isIn = 0;
	for (let i = 0; i <= at.length; i++) {
		if (i === at.length || at[i] !== isIn) {
			runs.push((i - from).toString(36));
			from = i;
			isIn = 1 - isIn;
		}
	}
	return `${left},${top},${width},${height}:${runs.join(",")}`;
};

const PLACE = /^(-?\d{1,5}),(-?\d{1,5}),(\d{1,4}),(\d{1,4}):([0-9a-z,]*)$/;
const MOST_ACROSS = 1024;

/** Read back; null when it isn't one, or is larger than a picture can be. */
export const areaOfText = (text: unknown): IArea | null => {
	const [, left, top, across, down, runs = ""] =
		PLACE.exec(typeof text === "string" ? text : "") ?? [];
	const [width, height] = [Number(across), Number(down)];
	if (!(width > 0 && height > 0 && width <= MOST_ACROSS && height <= MOST_ACROSS)) {
		return null;
	}
	const at = new Uint8Array(width * height);
	let i = 0;
	let isIn = 0;
	for (const run of runs.split(",")) {
		const long = Number.parseInt(run, 36) || 0;
		if (isIn) {
			at.fill(1, i, i + long);
		}
		i += long;
		isIn = 1 - isIn;
	}
	return { left: Number(left), top: Number(top), width, height, at };
};

/** Everything under a line, down to the foot. */
export const areaUnder = (width: number, height: number, topAt: (x: number) => number): IArea => {
	const at = new Uint8Array(width * height);
	for (let x = 0; x < width; x++) {
		for (let y = clamp(Math.round(topAt(x)), 0, height); y < height; y++) {
			at[y * width + x] = 1;
		}
	}
	return { left: 0, top: 0, width, height, at };
};

export const isInArea = ({ width, height, at }: IArea, x: number, y: number) =>
	x >= 0 && y >= 0 && x < width && y < height && at[Math.floor(y) * width + Math.floor(x)] === 1;

/** The same with an edge as nature has it: pushed in and out by so many pixels. */
export const roughened = (area: IArea, seed: number, by: number) => (x: number, y: number) => {
	const [u, v] = [(x + area.left) / 9, (y + area.top) / 9];
	const across = (layeredNoise(u, v, seed, 3) - 0.5) * by * 2;
	const down = (layeredNoise(u, v, seed + 60, 3) - 0.5) * by * 2;
	return isInArea(area, clamp(x + across, 0, area.width - 1), clamp(y + down, 0, area.height - 1));
};

/** Its highest place in each column, and its lowest; none where it isn't. */
export const edgesOf = ({ width, height, at }: IArea) =>
	Array.from({ length: width }, (_, x) => {
		let [top, bottom] = [-1, -1];
		for (let y = 0; y < height; y++) {
			if (at[y * width + x]) {
				top = top < 0 ? y : top;
				bottom = y;
			}
		}
		return top < 0 ? null : { top, bottom };
	});
