import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { READY_GRADIENTS } from "./readyGradients";
import { gradientToShow, START_GRADIENTS } from "./startGradients";

describe("the start page's gradients", () => {
	it.each(START_GRADIENTS)("$id is there by that name, with its picture", ({ id, name }) => {
		expect(READY_GRADIENTS.find((one) => one.id === id)?.name).toBe(name);
		expect(existsSync(`public/gradients/start/${id}.webp`)).toBe(true);
	});

	it("are each shown once before any comes back, the one seen longest ago first", () => {
		const shown: string[] = [];

		for (const _ of START_GRADIENTS) {
			shown.push(gradientToShow(START_GRADIENTS, shown).id);
		}

		expect(new Set(shown).size).toBe(START_GRADIENTS.length);
		expect(gradientToShow(START_GRADIENTS, shown).id).toBe(shown[0]);
	});
});
