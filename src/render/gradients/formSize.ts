/**
 * How large the picture of a second shape's rise and fall is, or null where the way they meet needs none.
 * It names nothing outside itself: a web page a gradient is saved as holds this function as it is.
 */
export const formSizeOf = (way: number, wide: number, high: number, unit: number) => {
	// So many of its pixels to a unit are plenty, as soft as it is.
	const by = Math.min(33 / unit, 1);

	return way > 1
		? null
		: {
				wide: Math.ceil(wide * by),
				high: Math.ceil(high * by),
				unit: (unit * Math.ceil(wide * by)) / wide,
			};
};
