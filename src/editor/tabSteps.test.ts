import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { randomPattern } from "#/doc/patterns";

import { PATTERN_EXAMPLES } from "./patternExamples";
import { DEFAULT_GRID, type IPatternPicture } from "./patternLink";
import { type IPictureHistory, pageHistory, startHistory } from "./pictureHistory";
import {
	type ITabSteps,
	keepTabSteps,
	readTabSteps,
	stepsFromText,
	stepsToText,
	TAB_STEPS_KEY,
} from "./tabSteps";

const pictureOf = (seed: number): IPatternPicture => ({
	settings: randomPattern(seed),
	grid: DEFAULT_GRID,
	width: 640,
	height: 480,
});
const FALLBACK = pictureOf(1000);

const historyOf = (back: number, on: number): IPictureHistory => ({
	past: Array.from({ length: back }, (_, at) => pictureOf(at)),
	picture: pictureOf(back),
	future: Array.from({ length: on }, (_, at) => pictureOf(back + 1 + at)),
	step: { press: 3, changed: ["seed"] },
});

const stepsOf = (history: IPictureHistory, patch: Partial<ITabSteps> = {}): ITabSteps => ({
	history,
	isUntouched: false,
	linked: null,
	...patch,
});

const seedsOf = (pictures: IPatternPicture[]) => pictures.map(({ settings }) => settings.seed);

describe("the patterns page's steps, kept for the tab", () => {
	it("come back as they were, undo, redo and the link's pattern alike", () => {
		const moving = PATTERN_EXAMPLES.find((one) => one.seconds > 0);
		const history = historyOf(3, 2);
		const picture = { ...history.picture, motion: moving?.motion };
		const steps = stepsOf({ ...history, picture }, { isUntouched: true, linked: pictureOf(50) });
		expect(stepsFromText(stepsToText(steps), FALLBACK)).toEqual({
			...steps,
			// What's done next is a step of its own, not part of a drag from before.
			history: { ...steps.history, step: null },
		});
	});

	it("are the nearest where there isn't room for all, and always the one in hand", () => {
		const steps = stepsOf(historyOf(20, 20));
		const all = stepsToText(steps);
		const some = stepsFromText(stepsToText(steps, all.length / 4), FALLBACK);
		const back = seedsOf(some?.history.past ?? []);
		const on = seedsOf(some?.history.future ?? []);
		expect(back.length).toBeGreaterThan(1);
		expect(back.length).toBeLessThan(20);
		expect(Math.abs(back.length - on.length)).toBeLessThanOrEqual(1);
		expect(back).toEqual(seedsOf(steps.history.past).slice(-back.length));
		expect(on).toEqual(seedsOf(steps.history.future).slice(0, on.length));

		const none = stepsFromText(stepsToText(steps, 0), FALLBACK);
		expect(none?.history).toEqual(startHistory(steps.history.picture));
	});

	it("are read as any link is: a broken step is left out, and a broken text is none", () => {
		const kept = JSON.parse(stepsToText(stepsOf(historyOf(3, 1))));
		const [first, , last] = kept.past;
		const broken = { ...kept, past: [first, "bm90aGluZw", 7, last], future: "no", linked: 1 };
		const read = stepsFromText(JSON.stringify(broken), FALLBACK);
		expect(seedsOf(read?.history.past ?? [])).toEqual(seedsOf([pictureOf(0), pictureOf(2)]));
		expect(read?.history.future).toEqual([]);
		expect(read?.linked).toBeNull();
		for (const text of [JSON.stringify({ ...kept, picture: "x" }), "null", "[]", "{", "7"]) {
			expect(stepsFromText(text, FALLBACK)).toBeNull();
		}
	});
});

describe("keeping them in the browser", () => {
	const kept = new Map<string, string>();
	let room = Number.POSITIVE_INFINITY;
	beforeEach(() => {
		kept.clear();
		room = Number.POSITIVE_INFINITY;
		vi.stubGlobal("window", {
			sessionStorage: {
				getItem: (key: string) => kept.get(key) ?? null,
				setItem: (key: string, value: string) => {
					if (value.length > room) {
						throw new Error("QuotaExceededError");
					}
					kept.set(key, value);
				},
				removeItem: (key: string) => kept.delete(key),
			},
		});
		pageHistory.history = historyOf(80, 0);
	});
	afterEach(() => {
		vi.unstubAllGlobals();
		pageHistory.history = null;
		pageHistory.untouched = null;
	});

	it("says whether the one in hand was changed since a kind's page opened with it", () => {
		keepTabSteps();
		expect(readTabSteps(FALLBACK)?.isUntouched).toBe(false);
		pageHistory.untouched = pageHistory.history?.picture ?? null;
		keepTabSteps();
		expect(readTabSteps(FALLBACK)?.isUntouched).toBe(true);
	});

	it("keeps fewer in a full browser, and none from before where there's no room at all", () => {
		keepTabSteps();
		expect(readTabSteps(FALLBACK)?.history.past).toHaveLength(80);
		room = 60_000;
		keepTabSteps();
		const fewer = readTabSteps(FALLBACK)?.history.past.length ?? 0;
		expect(fewer).toBeGreaterThan(5);
		expect(fewer).toBeLessThan(80);
		room = 10;
		keepTabSteps();
		expect(kept.has(TAB_STEPS_KEY)).toBe(false);
		expect(readTabSteps(FALLBACK)).toBeNull();
	});

	it("does without a browser's storage that's refused", () => {
		vi.stubGlobal("window", {
			get sessionStorage() {
				throw new Error("SecurityError");
			},
		});
		expect(() => keepTabSteps()).not.toThrow();
		expect(readTabSteps(FALLBACK)).toBeNull();
	});
});
