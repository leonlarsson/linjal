import { expect, it } from "vitest";

import { alps, peaksOf } from "./alps";

it("shows a low range's peaks whole, never cut off flat by its top", () => {
	for (const seed of [3, 8, 12]) {
		const peaks = peaksOf(5, seed);
		const { width, of } = alps({
			area: null,
			width: 400,
			height: 64,
			seed,
			scale: 1,
			peaks,
			haze: 0.2,
			snowline: 0.7,
		});
		const onTop = of.slice(0, width).filter((material) => material >= 0).length;
		expect(onTop).toBeLessThan(12);
	}
});
