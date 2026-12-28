import { describe, expect, it, vi } from "vitest";

/**
 * The Workers runtime lets nothing random be made while code loads, only while a request is
 * answered. One id made as a module loads and every page of the site answers with an error, which
 * neither the build nor the dev server says.
 */
describe("the code the server loads", () => {
	it("makes nothing random as it loads", async () => {
		vi.resetModules();
		const refuse = () => {
			throw new Error("made as the module loads: make it when it's first asked for");
		};
		const spies = [
			vi.spyOn(crypto, "randomUUID").mockImplementation(refuse),
			vi.spyOn(crypto, "getRandomValues").mockImplementation(refuse),
			vi.spyOn(Math, "random").mockImplementation(refuse),
		];

		try {
			const [starters, patterns] = await Promise.all([
				import("./starters"),
				import("./patterns/kinds/kinds"),
				import("./display/buildDisplayList"),
				import("../lib/agentGuide"),
				import("../editor/examples/exampleLinks"),
				import("../editor/patterns/patternsHome"),
				import("../editor/patterns/handpicked"),
				import("../editor/patterns/prints"),
				import("../editor/examples/shownExamples"),
			]);
			expect(starters.STARTERS.length).toBeGreaterThan(0);
			expect(patterns.PATTERN_KINDS.length).toBeGreaterThan(0);
		} finally {
			for (const spy of spies) {
				spy.mockRestore();
			}
		}
	}, 20_000);
});
