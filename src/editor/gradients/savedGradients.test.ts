import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { gradientToLink } from "./gradientLink";
import { READY_GRADIENTS } from "./readyGradients";
import { READY_LOOPS } from "./readyLoops";
import { removeSaved, saveGradient, useSavedGradients } from "./savedGradients";

const KEY = "linjal:gradients-saved";
const kept = new Map<string, string>();
const saved = () => useSavedGradients.getState().saved;
const [one, other] = READY_GRADIENTS.map(({ gradient }) => gradient);

describe("saved gradients", () => {
	beforeEach(() => {
		kept.clear();
		vi.stubGlobal("window", {
			localStorage: {
				getItem: (key: string) => kept.get(key) ?? null,
				setItem: (key: string, value: string) => kept.set(key, value),
			},
		});
	});
	afterEach(() => vi.unstubAllGlobals());

	it("come back whole, the newest first, and each only once", () => {
		const { gradient: loop } = READY_LOOPS[0];
		expect([one, loop, one].map(saveGradient)).toEqual([true, true, true]);
		expect(saved().map(({ gradient }) => gradient)).toEqual([loop, one]);
	});

	it("are taken away one at a time, and one that can't be opened stays kept", () => {
		const unreadable = { id: "later", link: "from-a-later-version" };
		kept.set(KEY, JSON.stringify([unreadable]));
		saveGradient(one);
		saveGradient(other);
		expect(saved()).toHaveLength(2);
		removeSaved(saved()[0].id);
		expect(saved().map(({ link }) => link)).toEqual([gradientToLink(one)]);
		expect(JSON.parse(kept.get(KEY) ?? "")).toContainEqual(unreadable);
	});
});
