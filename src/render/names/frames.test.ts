import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { INamePlan } from "#/editor/names/doc";

import { createNameFrames, type INameHand, NAME_FRAME_RATE } from "./frames";
import type { INameReply, INameRequest } from "./maker";
import type { IPackedList } from "./pack";

const planOf = (name: string): INamePlan => ({
	name,
	width: 100,
	height: 100,
	ground: "#000000",
	duration: 1,
	layers: [],
	wordBox: null,
	clearest: [],
});

/** A frame whose one outline takes `numbers` numbers, its width saying which frame it is. */
const listOf = (frame: number, numbers: number): IPackedList => ({
	width: frame,
	height: 100,
	backdrop: [{ path: frame + 1, matrix: [1, 0, 0, 1, 0, 0] }],
	groups: [],
	outlines: [[frame + 1, { kinds: "", numbers: new Float32Array(numbers), marks: [] }]],
});

/** Hands that do as they're asked only when told to. */
const heldHands = ({ numbers = 2, took = 1 } = {}) => {
	const waiting: { request: INameRequest; hand: INameHand }[] = [];
	const asked: INameRequest[] = [];
	const createHand = () => {
		const hand: INameHand = {
			ask: (request) => {
				asked.push(request);
				waiting.push({ request, hand });
			},
			onReply: () => {},
			stop: () => {},
		};
		return hand;
	};
	const answer = (list?: INameReply["list"]) => {
		const next = waiting.shift();
		if (!next) {
			return false;
		}
		const { picture, frame } = next.request;
		next.hand.onReply({
			picture,
			frame,
			took,
			list: list === undefined ? listOf(frame, numbers) : list,
		});
		return true;
	};
	const answerAll = () => {
		while (answer()) {
			// Each answer may ask for the next.
		}
	};
	return { createHand, asked, waiting, answer, answerAll };
};

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

describe("the frames of a word's picture", () => {
	it("begin with the first, and nothing shows before it's there", () => {
		const hands = heldHands();
		const onChange = vi.fn();
		const frames = createNameFrames({ onChange, createHand: hands.createHand, hands: 2 });
		frames.show(planOf("A"));
		expect(frames.at(0)).toBeNull();
		expect(hands.asked).toMatchObject([{ frame: 0, plan: { name: "A" } }]);
		hands.answer();
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(frames.shownPlan()?.name).toBe("A");
		expect(frames.at(0)).toMatchObject({ plan: { name: "A" }, isBehind: false });
	});

	it("keep the picture that's up until the next has one, passing over those typed through", () => {
		const hands = heldHands();
		const frames = createNameFrames({
			onChange: () => {},
			createHand: hands.createHand,
			hands: 2,
		});
		frames.show(planOf("A"));
		hands.answer();
		vi.advanceTimersByTime(1000);
		for (const name of ["An", "Ann", "Anna"]) {
			frames.show(planOf(name));
		}
		// One was in hand when the others were typed; of those only the last is ever made.
		hands.answerAll();
		expect(hands.asked.map((request) => request.plan?.name)).toEqual(["A", "An", "Anna"]);
		expect(frames.shownPlan()?.name).toBe("Anna");
	});

	it("leave a picture up for a moment, so typing fast doesn't flicker", () => {
		const hands = heldHands();
		const frames = createNameFrames({
			onChange: () => {},
			createHand: hands.createHand,
			hands: 1,
		});
		frames.show(planOf("A"));
		hands.answer();
		vi.advanceTimersByTime(100);
		frames.show(planOf("An"));
		hands.answer();
		expect(frames.shownPlan()?.name).toBe("A");
		vi.advanceTimersByTime(400);
		expect(frames.shownPlan()?.name).toBe("An");
	});

	it("are made once round, and then the loop plays from what's kept", () => {
		const hands = heldHands();
		const frames = createNameFrames({
			onChange: () => {},
			createHand: hands.createHand,
			hands: 3,
		});
		frames.show(planOf("A"));
		hands.answer();
		frames.run(true);
		hands.answerAll();
		expect(hands.asked).toHaveLength(NAME_FRAME_RATE);
		expect(new Set(hands.asked.map((request) => request.frame)).size).toBe(NAME_FRAME_RATE);
		for (let frame = 0; frame < NAME_FRAME_RATE * 2; frame++) {
			const shown = frames.at((frame / NAME_FRAME_RATE) % 1);
			expect(shown?.isBehind).toBe(false);
			expect(shown?.list.width).toBe(frame % NAME_FRAME_RATE);
		}
		expect(hands.asked).toHaveLength(NAME_FRAME_RATE);
	});

	it("come further apart when they take long to make, and say when they're late", () => {
		const hands = heldHands({ took: 90 });
		const frames = createNameFrames({
			onChange: () => {},
			createHand: hands.createHand,
			hands: 1,
		});
		frames.show(planOf("A"));
		hands.answer();
		frames.run(true);
		for (let made = 0; made < 6; made++) {
			hands.answer();
		}
		const later = hands.asked.slice(3).map((request) => request.frame);
		expect(later.every((frame) => frame % 4 === 0)).toBe(true);
		expect(frames.at(0)?.isBehind).toBe(false);
		expect(frames.at(0.9)?.isBehind).toBe(true);
	});

	it("are let go of when they take too much room, the ones coming up last", () => {
		// 4 MB a frame: 24 of them are all there's room for.
		const hands = heldHands({ numbers: 1024 * 1024 });
		const frames = createNameFrames({
			onChange: () => {},
			createHand: hands.createHand,
			hands: 1,
		});
		frames.show(planOf("A"));
		hands.answer();
		frames.run(true);
		for (let made = 0; made < 200 && hands.answer(); made++) {
			frames.at(0);
		}
		// It stops rather than make for ever what it has to throw away.
		expect(hands.waiting).toHaveLength(0);
		expect(hands.asked.length).toBeLessThan(NAME_FRAME_RATE * 2);
		expect(frames.at(0)?.isBehind).toBe(false);
		// Further on, the ones there are made as they come up.
		const before = hands.asked.length;
		frames.at(0.5);
		expect(hands.asked.length).toBeGreaterThan(before);
	});

	it("aren't asked for again when one couldn't be made", () => {
		const hands = heldHands();
		const frames = createNameFrames({
			onChange: () => {},
			createHand: hands.createHand,
			hands: 2,
		});
		frames.show(planOf("A"));
		hands.answer(null);
		frames.run(true);
		expect(hands.waiting).toHaveLength(0);
		frames.show(planOf("B"));
		hands.answer();
		expect(frames.shownPlan()?.name).toBe("B");
	});
});
