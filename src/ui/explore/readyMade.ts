import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import type { IMoodStep } from "#/doc/patterns/variations";
import {
	type IExploreStep,
	type ITrail,
	idAt,
	stepOf,
	type TSix,
	wallKeyOf,
} from "#/editor/explore/explore";
import wall from "#/editor/explore/exploreWall.json";
import { DEFAULT_GRID, type IPatternPicture, pictureOfHeld } from "#/editor/patterns/patternLink";
import type { IReadyMade } from "#/render/pictures/exploreStudio";

/**
 * What Explore opens on, by `scripts/bake-explore.mjs`: the first wall, which the server draws, and
 * the six round each of its patterns, which come once someone goes near one.
 */
const FILES = import.meta.glob<string>("./pictures/*/*.webp", { eager: true, import: "default" });

const fileOf = (path: string) => FILES[`./pictures/${path}.webp`];

const FALLBACK: IPatternPicture = {
	settings: DEFAULT_PATTERN,
	grid: DEFAULT_GRID,
	width: 1920,
	height: 1080,
};

const pictureOf = (held: unknown): IPatternPicture => pictureOfHeld(held, FALLBACK) ?? FALLBACK;

/** By `stepOf()`'s id for one of the wall, and `idAt()`'s for one round it on its first wall. */
const ON_WALL = /^wall-(\w+)$/;
const ROUND_ONE = /^wall-(\w+):1\/(\d)$/;

const [middle, ...round] = wall.map(({ id, held }) => stepOf(`wall-${id}`, pictureOf(held)));

/** The first wall, which isn't the six variations of its middle one but seven patterns of their own. */
const FIRST: IExploreStep = { ...middle, turn: 0 };

export const FIRST_TRAIL: ITrail = { steps: [FIRST], at: 0 };

/** How wide the first wall's pictures are saved, in pixels (`WALL_SIZES` in the script). */
const WIDTHS = [640, 1120, 1600, 2400];

/**
 * The pictures of one on the first wall, which the page is sent with: a small one, a large one, and
 * all of them for the browser to take the one that fits.
 */
export const wallPictureOf = ({ id }: IExploreStep) => {
	const name = ON_WALL.exec(id)?.[1];
	const files = WIDTHS.map((width) => fileOf(`wall/${name}-${width}`));

	return files[0]
		? {
				small: files[0],
				large: files[files.length - 1],
				srcSet: files.map((file, index) => `${file} ${WIDTHS[index]}w`).join(", "),
			}
		: null;
};

const sixOf = async (from: IExploreStep, name: string): Promise<TSix> => {
	const { default: relatives } = await import("#/editor/explore/exploreRelatives.json");
	const six: { change: string; mood?: object; held: unknown }[] =
		relatives[name as keyof typeof relatives];

	return six.map(({ change, mood, held }, place) => ({
		...stepOf(idAt(from, place), pictureOf(held)),
		change,
		mood: mood as IMoodStep | undefined,
	}));
};

export const READY_MADE: IReadyMade = {
	sixes: new Map([[wallKeyOf(FIRST), round]]),
	addressOf: (step, size) => {
		const [, name, place] = ROUND_ONE.exec(step.id) ?? [];

		return name
			? size === "small"
				? fileOf(`relatives/${name}-${place}`)
				: undefined
			: wallPictureOf(step)?.[size];
	},
	sixOf: (step) => {
		const name = ON_WALL.exec(step.id)?.[1];

		return name && step.turn === 1 && !step.differsIn ? sixOf(step, name) : null;
	},
};
