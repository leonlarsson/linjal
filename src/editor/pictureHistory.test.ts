import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "#/doc/patterns";

import { DEFAULT_GRID, type IPatternPicture } from "./patternLink";
import {
	changedBetween,
	historyFor,
	type IHand,
	type IPictureHistory,
	MOST_STEPS,
	redone,
	startHistory,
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
		// The next drag of the same slider is another.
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
		// Typed, then another slider pressed: the field gives its value as it's left, under that press.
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
		// Typed, then taken back with the field's own Ctrl+Z.
		const back = changedBy(
			[{ seed: 7 }, click(1)],
			[{ size: 55 }, typing(2)],
			[{ size: START.settings.size }, typing(2)],
		);
		expect(back.past).toEqual([START]);
		expect(undone(back).picture).toBe(START);
	});

	it("is picked up again on the picture it led to, and on no other", () => {
		const history = changedBy([{ seed: 7 }, click(1)]);
		expect(historyFor({ ...history.picture }, { history })).toBe(history);
		expect(historyFor(START, { history }).past).toEqual([]);
		expect(historyFor(START, { history: null }).picture).toBe(START);
	});

	it("does nothing with nothing to undo or redo", () => {
		const start = startHistory(START);
		expect(undone(start)).toBe(start);
		expect(redone(start)).toBe(start);
	});
});
