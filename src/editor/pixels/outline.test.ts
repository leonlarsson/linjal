import { expect, it } from "vitest";

import { sidesRound } from "./outline";

it("goes round pixels, a hole in them too, with those in a row as one side", () => {
	expect(sidesRound([[-1, 2]])).toHaveLength(4);
	const ring = [0, 1, 2].flatMap((x) => [0, 1, 2].map((y) => [x, y] as const));
	expect(sidesRound(ring)).toEqual(
		expect.arrayContaining([
			[0, 0, 3, 0],
			[0, 3, 3, 3],
			[0, 0, 0, 3],
			[3, 0, 3, 3],
		]),
	);
	expect(sidesRound(ring.filter(([x, y]) => x !== 1 || y !== 1))).toHaveLength(8);
	// Two that touch at a corner only.
	expect(
		sidesRound([
			[0, 0],
			[1, 1],
		]),
	).toHaveLength(8);
});
