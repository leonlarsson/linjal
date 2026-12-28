import { describe, expect, it } from "vitest";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { type IDisplayList } from "#/doc/display/drawList";
import { type TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import { startingSettingsOf } from "#/doc/patterns/settings/simple";
import { DEFAULT_GRID, docOfPicture } from "#/editor/patterns/patternLink";

import { newListReceiver, newListSender, openedList, type TOutlinePool } from "./patternWire";

const listOf = (kind: TPatternKind, flowShift = 0, hour = 9) => {
	const settings = startingSettingsOf(kind);

	return buildDisplayList(
		docOfPicture({
			settings: { ...settings, flowShift, city: { ...settings.city, hour } },
			grid: DEFAULT_GRID,
			width: 640,
			height: 360,
		}),
		0,
	);
};

/** A worker and its place on the page: what's sent is copied as it is between the two. */
const newLine = (pool?: TOutlinePool) => {
	const send = newListSender();
	const receive = newListReceiver(pool);

	return (list: IDisplayList) => receive(structuredClone(send(list)));
};

const pathsOf = ({ groups }: IDisplayList) =>
	groups.flatMap(({ items }) => items.map((i) => i.path));

describe("handing lists from a worker to the page", () => {
	it("gives every list as it was made", () => {
		const hand = newLine();
		const lists = [
			listOf("isometricCity"),
			listOf("isometricCity", 0.2),
			listOf("dither"),
			listOf("contours"),
			listOf("isometricCity", 0.2, 21),
		];
		const kept = lists.map(hand);

		// Opened last, and out of turn: a loop's frames are kept as they came.
		for (const at of [3, 0, 4, 2, 1]) {
			expect(openedList(kept[at])).toEqual(lists[at]);
		}
	});

	it("gives a loop's frames in half the room, nowhere off by what could be seen", () => {
		const list = listOf("ridgelines");
		const [send, receive] = [newListSender(), newListReceiver()];
		const kept = receive(send(list, true));
		const numbers = (paths: ReturnType<typeof pathsOf>) =>
			paths.flat(2).filter((one) => typeof one === "number");
		const [sent, got] = [numbers(pathsOf(list)), numbers(pathsOf(openedList(kept)))];
		expect(got.length).toBe(sent.length);
		expect(Math.max(...got.map((one, i) => Math.abs(one - sent[i])))).toBeLessThan(1e-4);
		expect(kept.bytes).toBeLessThan(newListReceiver()(newListSender()(list)).bytes * 0.7);
	});

	it("gives what stands still as the same outlines in every frame, whichever worker made it", () => {
		const pool: TOutlinePool = new Map();
		const [one, other] = [newLine(pool), newLine(pool)];
		const kept = [
			one(listOf("isometricCity", 0)),
			other(listOf("isometricCity", 0.1)),
			one(listOf("isometricCity", 0.2)),
		];
		const [first, second, third] = kept.map((list) => new Set(pathsOf(openedList(list))));
		const still = [...third].filter((path) => first.has(path) && second.has(path));
		expect(still.length).toBeGreaterThan(third.size * 0.7);
		expect(still.length).toBeLessThan(third.size);
	});

	it("keeps outlines that are alike but not the same one apart, where that's asked", () => {
		const list = listOf("contours");
		const [group] = list.groups;
		const [item] = group.items;
		// The same outline twice, and another just like it.
		const twice = { ...list, groups: [{ ...group, items: [item, item, structuredClone(item)] }] };
		const pathsThrough = (pool?: TOutlinePool | null) =>
			pathsOf(openedList(newListReceiver(pool)(structuredClone(newListSender()(twice)))));
		const [first, second, alike] = pathsThrough(null);
		expect(second).toBe(first);
		expect(alike).not.toBe(first);
		expect(alike).toEqual(first);
		expect(new Set(pathsThrough()).size).toBe(1);
	});
});
