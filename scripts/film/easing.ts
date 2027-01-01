/** Slow at both ends. */
export const easeInOut = (share: number) =>
	share < 0.5 ? 4 * share ** 3 : 1 - (2 - 2 * share) ** 3 / 2;

/** Fast at first. */
export const easeOut = (share: number) => 1 - (1 - share) ** 3;
