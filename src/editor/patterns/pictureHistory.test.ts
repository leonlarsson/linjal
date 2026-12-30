import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";

import { DEFAULT_GRID, type IPatternPicture } from "./patternLink";
import {
	arrivedAt,
	changedBetween,
	croppedSince,
	historyFor,
	type IHand,
	type IPictureHistory,
	MOST_STEPS,
	nearStepsOf,
	redone,
	startHistory,
	stepped,
	undone,
	withPicture,
} from "./pictureHistory";

const START: IPatternPicture = {
	settings: DEFAULT_PATTERN,
	grid: DEFAULT_GRID,
	width: 1920,
	height: 1080,
};

const withSettings = (
	{ picture }: IPictureHistory,
	patch: Partial<IPatternPicture["settings"]>,
): IPatternPicture => ({ ...picture, settings: { ...picture.settings, ...patch } });

const click = (press: number): IHand => ({ press, isDown: false, isInField: false });
const drag = (press: number): IHand => ({ press, isDown: true, isInField: true });
const typing = (press: number): IHand => ({ press, isDown: false, isInField: true });

/** The history after a run of settings, each in the hands given. */
const changedBy = (...changes: [Partial<IPatternPicture["settings"]>, IHand][]) =>
	changes.reduce(
		(history, [patch, hand]) => withPicture(history, withSettings(history, patch), hand),
		startHistory(START),
	);

describe("undo on the patterns page", () => {
	it("names what changed between two pictures", () => {
		expect(changedBetween(START, START)).toEqual([]);
		expect(changedBetween(START, { ...START, width: 100, height: 200 })).toEqual(["size"]);
		expect(
			changedBetween(START, {
				...START,
				settings: { ...START.settings, colors: ["#000000"], size: 3 },
				grid: { ...START.grid, gap: 99 },
				motion: { duration: 2, tracks: [] },
			}).sort(),
		).toEqual(["grid.gap", "motion", "settings.colors", "settings.size"]);
	});

	it("goes back and forward one click at a time", () => {
		const shuffled = changedBy(
			[{ seed: 11 }, click(1)],
			[{ seed: 12 }, click(2)],
			[{ seed: 13 }, click(2)],
		);
		expect(shuffled.past).toHaveLength(3);
		const back = undone(undone(shuffled));
		expect(back.picture.settings.seed).toBe(11);
		expect(redone(back).picture.settings.seed).toBe(12);
		expect(redone(redone(redone(back)))).toMatchObject({ picture: shuffled.picture, future: [] });
		expect(undone(undone(back)).picture).toBe(START);
		// Another change from there leaves nothing to redo.
		expect(withPicture(back, withSettings(back, { seed: 40 }), click(3)).future).toEqual([]);
	});

	it("takes a drag, and what's typed in one field, as one step", () => {
		const dragged = changedBy(
			[{ size: 41 }, drag(1)],
			[{ size: 42 }, drag(1)],
			[{ size: 60 }, drag(1)],
		);
		expect(dragged.past).toEqual([START]);
		expect(undone(dragged).picture).toBe(START);
		expect(withPicture(dragged, withSettings(dragged, { size: 70 }), drag(2)).past).toHaveLength(2);
		const typed = changedBy(
			[{ size: 1 }, typing(1)],
			[{ size: 12 }, typing(1)],
			[{ margin: 5 }, typing(1)],
		);
		// Tab to the next field, with no press between, starts one of its own.
		expect(typed.past).toHaveLength(2);
	});

	it("keeps a field's last change apart from the drag that took the keyboard from it", () => {
		const left = changedBy(
			[{ size: 12 }, drag(2)],
			[{ margin: 5 }, drag(2)],
			[{ margin: 9 }, drag(2)],
		);
		expect(left.past).toHaveLength(2);
		expect(undone(left).picture.settings).toMatchObject({
			size: 12,
			margin: START.settings.margin,
		});
	});

	it("keeps the keys that move a slider apart from the click before them", () => {
		const remixed = changedBy(
			[{ size: 90, seed: 8 }, click(1)],
			[{ size: 91 }, typing(1)],
			[{ size: 92 }, typing(1)],
		);
		expect(remixed.past).toHaveLength(2);
		expect(undone(remixed).picture.settings).toMatchObject({ size: 90, seed: 8 });
	});

	it("takes all that one drag on the picture changes as one step", () => {
		const held = { ...drag(1), isOneStep: true };
		const pulled = changedBy([{ size: 60 }, held], [{ angle: 20 }, held], [{ size: 70 }, held]);
		expect(pulled.past).toEqual([START]);
	});

	it("takes no step where nothing changed, and keeps so many", () => {
		const same = changedBy([{ size: START.settings.size }, click(1)]);
		expect(same.past).toEqual([]);
		const many = changedBy(
			...Array.from({ length: MOST_STEPS + 20 }, (_, at): [{ seed: number }, IHand] => [
				{ seed: 1000 + at },
				click(at),
			]),
		);
		expect(many.past).toHaveLength(MOST_STEPS);
	});

	it("drops a step that ends where it began", () => {
		const back = changedBy(
			[{ seed: 7 }, click(1)],
			[{ size: 55 }, typing(2)],
			[{ size: START.settings.size }, typing(2)],
		);
		expect(back.past).toEqual([START]);
		expect(undone(back).picture).toBe(START);
	});

	it("is picked up again on the picture it led to, and another is a step from there", () => {
		const history = changedBy([{ seed: 7 }, click(1)]);
		expect(historyFor({ ...history.picture }, { history })).toBe(history);
		const other = withSettings(history, { seed: 8 });
		expect(historyFor(other, { history }).picture).toBe(other);
		expect(historyFor(other, { history }).past).toEqual([START, history.picture]);
		expect(historyFor(START, { history: null }).picture).toBe(START);
	});

	it("goes several steps at once, and no further than there are", () => {
		const history = changedBy(
			[{ seed: 7 }, click(1)],
			[{ seed: 8 }, click(2)],
			[{ seed: 9 }, click(3)],
		);
		const back = stepped(history, -2);
		expect(back.picture.settings.seed).toBe(7);
		expect(back.future).toHaveLength(2);
		expect(stepped(back, 2).picture).toBe(history.picture);
		expect(stepped(history, -9).picture).toBe(START);
		expect(stepped(history, 0)).toBe(history);
	});

	it("names the patterns nearest the one in hand, each way, but no grid and none twice", () => {
		const history = changedBy(
			[{ seed: 7 }, click(1)],
			[{ seed: 8 }, click(2)],
			[{ seed: 9 }, click(3)],
		);
		const back = undone(history);
		const near = nearStepsOf(back, 4);
		expect(near.earlier.map(({ picture, by }) => [picture.settings.seed, by])).toEqual([
			[7, -1],
			[START.settings.seed, -2],
		]);
		expect(near.later.map(({ picture, by }) => [picture.settings.seed, by])).toEqual([[9, 1]]);

		for (const { picture, by } of [...near.earlier, ...near.later]) {
			expect(stepped(back, by).picture).toBe(picture);
		}

		expect(nearStepsOf(history, 2).earlier).toHaveLength(2);
		// Started moving: it looks the same at rest, so there's nothing new to go back to.
		const moving = withPicture(
			history,
			{ ...history.picture, motion: { duration: 4, tracks: [] } },
			click(4),
		);
		expect(nearStepsOf(moving, 4).earlier.map(({ by }) => by)).toEqual([-2, -3, -4]);
		const grid = withPicture(
			history,
			{ ...history.picture, grid: { ...DEFAULT_GRID, enabled: true } },
			click(5),
		);
		const alone = withPicture(grid, withSettings(history, { seed: 10 }), click(6));
		expect(nearStepsOf(alone, 4).earlier).toEqual([]);
	});

	it("does nothing with nothing to undo or redo", () => {
		const start = startHistory(START);
		expect(undone(start)).toBe(start);
		expect(redone(start)).toBe(start);
	});
});

it("a pattern arrived at is a step of its own, even in the middle of a drag", () => {
	const dragged = withPicture(
		withPicture(startHistory(START), { ...START, width: 900 }, drag(1)),
		{ ...START, width: 800 },
		drag(1),
	);
	const arrived = arrivedAt(dragged, { ...START, height: 500 });
	expect(arrived.picture.height).toBe(500);
	expect(undone(arrived).picture).toBe(dragged.picture);
	expect(redone(undone(arrived)).picture).toBe(arrived.picture);
});

describe("a crop on the picture", () => {
	const crop = (zoom: number) => ({ crop: { zoom, x: 0.5, y: 0.5, rotation: 0 } });

	it("is one step once it's done, however many it took", () => {
		const dragged = changedBy([{ size: 50 }, click(1)], [crop(2), drag(2)], [crop(3), drag(3)]);
		const from = dragged.past[1];
		const done = croppedSince(dragged, from, true);
		expect(done?.picture).toBe(dragged.picture);
		expect(done?.past).toEqual([START, from]);
	});

	it("leaves nothing to undo once it's canceled, or where it ends as it began", () => {
		const dragged = changedBy([crop(2), drag(1)], [crop(3), drag(2)]);
		expect(croppedSince(dragged, START, false)).toEqual(startHistory(START));
		const back = withPicture(dragged, withSettings(dragged, { crop: START.settings.crop }), {
			...click(3),
		});
		expect(croppedSince(back, START, true)).toEqual(startHistory(START));
	});

	it("keeps the steps where something else was changed meanwhile", () => {
		const both = changedBy([crop(2), drag(1)], [{ size: 50 }, click(2)]);
		expect(croppedSince(both, START, true)).toBeNull();
		expect(croppedSince(both, START, false)).toBeNull();
	});
});
