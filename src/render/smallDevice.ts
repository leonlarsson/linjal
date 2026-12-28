/** A phone, a tablet, or a computer with little memory, where its browser says so. */
export const isSmallDevice = () => {
	const { deviceMemory = 8 } = navigator as Navigator & { deviceMemory?: number };

	return deviceMemory <= 4 || window.matchMedia("(pointer: coarse)").matches;
};

/**
 * How many workers may draw pictures at once. Each holds a hundred megabytes or more, so it goes by
 * the machine: three where there's plenty of memory and cores, two otherwise or where the browser
 * doesn't say, and one where there's next to none.
 */
export const workersFor = ({
	deviceMemory,
	hardwareConcurrency = 2,
}: {
	/** In GB, 8 at the most; not every browser tells. */
	deviceMemory?: number;
	hardwareConcurrency?: number;
}) => {
	if ((deviceMemory ?? 4) <= 2 || hardwareConcurrency <= 2) {
		return 1;
	}

	return (deviceMemory ?? 4) >= 8 && hardwareConcurrency > 4 ? 3 : 2;
};
