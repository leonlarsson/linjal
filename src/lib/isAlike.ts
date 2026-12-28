/** Whether two plain values hold the same all the way down. */
export const isAlike = (one: unknown, other: unknown) =>
	JSON.stringify(one) === JSON.stringify(other);
