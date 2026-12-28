/** Whether two rows hold the same numbers. */
export const isSameRow = (one: ArrayLike<number>, other: ArrayLike<number>) => {
	for (let i = 0; i < one.length; i++) {
		if (one[i] !== other[i]) {
			return false;
		}
	}

	return one.length === other.length;
};
