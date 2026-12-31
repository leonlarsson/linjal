/** How many steps of light the tints are worked out for. */
export const TINT_LENGTH = 64;

/**
 * Which of a gradient's colors a place would have that's so light, from none to more than white.
 * Dimmed or lit, a color goes on to the next of the gradient's own instead of to gray.
 * It names nothing outside itself: a web page a gradient is saved as holds this function as it is.
 */
export const tintsOf = (ramp: ArrayLike<number>, length: number) => {
	const tints = new Float32Array(length * 4).fill(1);
	const lightnessAt = (i: number) =>
		0.2126 * ramp[i * 4] + 0.7152 * ramp[i * 4 + 1] + 0.0722 * ramp[i * 4 + 2];
	const count = ramp.length / 4;

	for (let step = 0; step < length; step++) {
		const wanted = step / (length - 1);
		const sum = [0, 0, 0];

		for (let i = 0; i < count; i++) {
			const light = Math.max(lightnessAt(i), 0);
			const far = (light / (light + 0.22) - wanted) / 0.07;
			// Never none at all, or what's lighter than the lightest color would have no color.
			const share = (Math.exp(-far * far) + 1e-5 / (1 + far * far)) / (light + 0.004);

			for (const part of [0, 1, 2]) {
				sum[part] += ramp[i * 4 + part] * share;
			}
		}

		const all = Math.max(0.2126 * sum[0] + 0.7152 * sum[1] + 0.0722 * sum[2], 1e-9);

		for (const part of [0, 1, 2]) {
			tints[step * 4 + part] = sum[part] / all;
		}
	}

	return tints;
};
