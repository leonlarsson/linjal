import { describe, expect, it } from "vitest";

import { MOST_DEPTH, safeJson, UnsafeJsonError } from "./safeJson";

describe("untrusted JSON", () => {
	it("loses __proto__ keys at every depth, and keeps real data called constructor", () => {
		const input = JSON.parse(
			'{"a": {"__proto__": {"polluted": true}, "constructor": "kept"}, "__proto__": {"x": 1}}',
		);
		const safe = safeJson(input) as { a: Record<string, unknown> };
		expect(Object.hasOwn(safe, "__proto__")).toBe(false);
		expect(Object.hasOwn(safe.a, "__proto__")).toBe(false);
		expect(safe.a.constructor).toBe("kept");
		expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
	});

	it("refuses nesting deeper than any document", () => {
		let deep: unknown = 1;

		for (let i = 0; i <= MOST_DEPTH + 1; i++) {
			deep = [deep];
		}

		expect(() => safeJson(deep)).toThrow(UnsafeJsonError);
	});
});
