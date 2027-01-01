import { afterEach, describe, expect, it, vi } from "vitest";

import { gazeOfTilt } from "#/doc/gradients/gradientGaze";

import { visitorHands } from "./playPageHands";

type THeard = Record<string, (event: object) => void>;

/** Hands over a picture of 1000 by 1000, and a way to send them what a visitor does. */
const handsOver = (scrolls: "picture" | "stir" | null) => {
	const heard: THeard = {};
	const target = {
		addEventListener: (name: string, run: (event: object) => void) => {
			heard[name] = run;
		},
	};
	vi.stubGlobal("window", target);
	vi.stubGlobal("document", { documentElement: target });
	vi.spyOn(performance, "now").mockReturnValue(0);
	const box = { left: 0, top: 0, width: 1000, height: 1000 };
	const canvas = { ...target, getBoundingClientRect: () => box } as unknown as HTMLCanvasElement;
	const what = { looks: false, reach: 0.36, needsPress: false, scrolls };
	const hands = visitorHands(canvas, what, gazeOfTilt, new AbortController().signal);
	const moveTo = (clientX: number) => heard.pointermove({ clientX, clientY: 500 });
	const scrollBy = (deltaY: number) =>
		heard.wheel({ deltaY, deltaMode: 0, ctrlKey: false, preventDefault: () => {} });

	return { hands, moveTo, scrollBy };
};

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("what a visitor's hands do to a gradient on a page", () => {
	it("follows the cursor however little it moves, with no step of it left out", () => {
		const { hands, moveTo } = handsOver(null);
		moveTo(500);
		hands.stirs(0);
		moveTo(504);
		const few = hands.stirs(16);
		expect(few).toHaveLength(8);
		expect(few[2]).toBeGreaterThan(0.002);
		moveTo(900);
		const many = hands.stirs(1000);
		expect(many.length).toBeGreaterThan(8 * 5);

		for (let i = 8; i < many.length; i += 8) {
			expect(many[i] - many[i - 8]).toBeLessThan(0.36 * 0.3 + 1e-6);
		}

		expect(many.at(-6)).toBeCloseTo((400 / 1000) * 2.6, 1);
	});

	it("settles once the cursor rests", () => {
		const { hands, moveTo } = handsOver(null);
		moveTo(500);
		hands.stirs(0);
		moveTo(600);
		hands.stirs(200);
		hands.stirs(400);
		expect(hands.isStirring()).toBe(true);
		expect(hands.stirs(9000)).toEqual([]);
		expect(hands.isStirring()).toBe(false);
	});

	it("sizes the picture as it's scrolled, without stirring it", () => {
		const { hands, moveTo, scrollBy } = handsOver("picture");
		moveTo(800);
		hands.sizeAt(0);
		hands.stirs(0);
		scrollBy(-300);
		const halfway = hands.sizeAt(60);
		expect(halfway).toBeGreaterThan(1);
		expect(hands.sizeAt(3000)).toBeCloseTo(Math.exp(0.48));
		expect(hands.stirs(3000)).toEqual([]);
		scrollBy(-99999);
		expect(hands.sizeAt(9000)).toBe(4);
	});

	it("sizes the stir alone where that's what scrolling does", () => {
		const { hands, moveTo, scrollBy } = handsOver("stir");
		scrollBy(-300);
		moveTo(500);
		hands.stirs(0);
		moveTo(520);
		expect(hands.stirs(50)[4]).toBeCloseTo(0.36 * Math.exp(0.48));
		expect(hands.sizeAt(3000)).toBe(1);
	});
});
