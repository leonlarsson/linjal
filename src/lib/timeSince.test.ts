import { describe, expect, it } from "vitest";

import { timeSince } from "./timeSince";

describe("timeSince", () => {
	it("says how long ago in the largest unit that has gone by", () => {
		const minute = 60_000;
		const words = [0.5, 24, 60, 26 * 60, 3 * 24 * 60, 22 * 24 * 60].map((ago) =>
			timeSince(1e12 - ago * minute, 1e12),
		);
		expect(words).toEqual([
			"just now",
			"24 minutes ago",
			"1 hour ago",
			"yesterday",
			"3 days ago",
			"3 weeks ago",
		]);
	});
});
