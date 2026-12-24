/** A phone, a tablet, or a computer with little memory, where its browser says so. */
export const isSmallDevice = () => {
	const { deviceMemory = 8 } = navigator as Navigator & { deviceMemory?: number };
	return deviceMemory <= 4 || window.matchMedia("(pointer: coarse)").matches;
};
