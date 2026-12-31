import { existsSync } from "node:fs";
import { expect, it } from "vitest";

import { READY_GRADIENTS, SMOOTH_GRADIENTS } from "./readyGradients";
import { readyBeside, readyLike, readyOf, wordsOfReadyPage } from "./readyPages";

it("every gradient's page has words of its own, a picture and others like it", () => {
	const titles = new Set<string>();

	for (const ready of READY_GRADIENTS) {
		const { title, description, image } = wordsOfReadyPage(ready);
		titles.add(title);
		expect(description, ready.id).toMatch(/^[A-Z][\w ]+ gradient in [a-z]/);
		expect(existsSync(`public${image.path}`), ready.id).toBe(true);
		expect(readyOf(ready.id.toUpperCase())).toBe(ready);
	}

	expect(titles.size).toBe(READY_GRADIENTS.length);
	const [some] = SMOOTH_GRADIENTS;
	expect(readyLike(some, 8)).toHaveLength(8);
	expect(readyLike(some, 8)).not.toContain(some);
});

it("the arrows go round those it was found among, or all of its kind", () => {
	const [first, second, third] = SMOOTH_GRADIENTS;
	expect(readyBeside(first, [first, third])).toEqual({ previous: third, next: third });
	expect(readyBeside(first, [])).toEqual({ previous: SMOOTH_GRADIENTS.at(-1), next: second });
	const extra = READY_GRADIENTS.find(({ isExtra }) => isExtra);
	expect(extra && readyBeside(extra, SMOOTH_GRADIENTS).next.isExtra).toBe(true);
});
